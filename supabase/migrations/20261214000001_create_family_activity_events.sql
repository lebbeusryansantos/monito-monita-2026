-- ==============================================================================
-- Monito Monita 2026 - Public-Safe Family Activity Events Log
-- Migration: 20261214000001_create_family_activity_events.sql
-- Description:
--   1. Creates a minimal, strictly public-safe `public.family_activity_events` table
--      that records EVERY confirmed wishlist submission and EVERY confirmed wishlist
--      edit as a separate immutable event (with per-participant `edit_number`).
--   2. Contains ZERO gift names, prices, quantities, specifications, organizer notes,
--      drafts, or email addresses.
--   3. Enforces strict RLS and column-level grants:
--      - `anon` / `authenticated` have SELECT ONLY on (id, participant_name, action,
--        occurred_at, edit_number) and ZERO insert/update/delete permissions.
--      - Only `service_role` (verified Server Actions after confirmed DB writes) may
--        insert activity events.
--   4. Non-destructively backfills existing approved wishlist submissions and
--      participant-confirmed edits without duplicating existing records.
-- ==============================================================================

-- 1. CREATE MINIMAL IMMUTABLE ACTIVITY TABLE
CREATE TABLE IF NOT EXISTS public.family_activity_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id TEXT NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    participant_name TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('submitted', 'edited')),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    edit_number INTEGER NOT NULL DEFAULT 0 CHECK (edit_number >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.family_activity_events IS
    'Minimal public-safe log of confirmed wishlist submissions and participant edits. Never stores gift details, prices, organizer notes, drafts, or emails.';

-- 2. INDEXES FOR FAST LATEST-5 FEED & EDIT-COUNT LOOKUPS
CREATE INDEX IF NOT EXISTS idx_family_activity_events_occurred_at
    ON public.family_activity_events (occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_family_activity_events_participant_action
    ON public.family_activity_events (participant_id, action);

-- Prevent accidental duplicate backfill rows for the exact same participant/action/timestamp
CREATE UNIQUE INDEX IF NOT EXISTS idx_family_activity_events_dedup
    ON public.family_activity_events (participant_id, action, occurred_at);

-- 3. STRICT RLS & COLUMN-LEVEL PERMISSIONS
ALTER TABLE public.family_activity_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.family_activity_events FROM PUBLIC, anon, authenticated;

-- Grant SELECT strictly on non-identifying public display columns (omitting participant_id)
GRANT SELECT (id, participant_name, action, occurred_at, edit_number)
    ON public.family_activity_events TO anon, authenticated;

-- Explicit read-only policy for public homepage feed
DROP POLICY IF EXISTS "Public can read family activity events" ON public.family_activity_events;
CREATE POLICY "Public can read family activity events"
    ON public.family_activity_events
    FOR SELECT
    TO anon, authenticated
    USING (action IN ('submitted', 'edited'));

-- Only service_role (Next.js Server Actions) can write events
GRANT ALL ON public.family_activity_events TO service_role;

-- 4. NON-DESTRUCTIVE, IDEMPOTENT BACKFILL FROM EXISTING APPROVED WISHLISTS
-- 4A. Backfill initial submissions (edit_number = 0)
INSERT INTO public.family_activity_events (
    participant_id,
    participant_name,
    action,
    occurred_at,
    edit_number
)
SELECT
    w.participant_id,
    p.name,
    'submitted',
    w.submitted_at,
    0
FROM public.wishlists w
JOIN public.participants p ON p.id = w.participant_id
WHERE w.status = 'approved'
  AND w.submitted_at IS NOT NULL
ON CONFLICT (participant_id, action, occurred_at) DO NOTHING;

-- 4B. Backfill existing confirmed participant edits (edit_number = 1)
INSERT INTO public.family_activity_events (
    participant_id,
    participant_name,
    action,
    occurred_at,
    edit_number
)
SELECT
    w.participant_id,
    p.name,
    'edited',
    w.participant_edited_at,
    1
FROM public.wishlists w
JOIN public.participants p ON p.id = w.participant_id
WHERE w.status = 'approved'
  AND w.participant_edited_at IS NOT NULL
ON CONFLICT (participant_id, action, occurred_at) DO NOTHING;
