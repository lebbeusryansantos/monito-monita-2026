-- ==============================================================================
-- Monito Monita 2026 - Append-Only, Atomic Family Activity History
-- Migration: 20261214000001_create_family_activity_events.sql
-- Description:
--   1. Creates a minimal, strictly public-safe, append-only `public.family_activity_events`
--      table that records EVERY confirmed wishlist submission and EVERY confirmed wishlist
--      edit as a separate immutable event (with per-participant `edit_number`).
--   2. Adds an atomic PostgreSQL AFTER INSERT OR UPDATE trigger on `public.wishlists`
--      so every confirmed submission and every participant edit (advancing
--      `participant_edited_at`) is recorded inside the EXACT SAME database transaction.
--      - Failed submissions/edits, stale OCC conflicts (0 updated rows), draft autosaves
--        (separate table), and organizer-only note updates NEVER trigger activity rows.
--   3. Contains ZERO gift names, prices, quantities, specifications, organizer notes,
--      drafts, or email addresses.
--   4. Enforces strict RLS and column-level grants:
--      - `anon` / `authenticated` have SELECT ONLY on (id, participant_name, action,
--        occurred_at, edit_number) and ZERO insert/update/delete permissions.
--      - Only `service_role` / SECURITY DEFINER trigger can append events.
--   5. Non-destructively backfills ONLY verifiable historical records from `public.wishlists`:
--      each approved wishlist's original `submitted_at` and latest `participant_edited_at`.
--      Intermediate edits made prior to this migration were overwritten in place and are
--      intentionally NOT fabricated.
-- ==============================================================================

-- 1. CREATE MINIMAL APPEND-ONLY ACTIVITY TABLE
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
    'Append-only public-safe log of confirmed wishlist submissions and participant edits. Never stores gift details, prices, organizer notes, drafts, or emails.';

-- 2. INDEXES FOR FAST LATEST-5 FEED, EDIT-COUNT LOOKUPS, AND IDEMPOTENT BACKFILL
CREATE INDEX IF NOT EXISTS idx_family_activity_events_occurred_at
    ON public.family_activity_events (occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_family_activity_events_participant_action
    ON public.family_activity_events (participant_id, action);

-- Prevents duplicate rows if backfill is re-run, while allowing every distinct edit timestamp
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

-- Only service_role (Next.js Server Actions) and the DB trigger can append events
GRANT ALL ON public.family_activity_events TO service_role;

-- 4. NON-DESTRUCTIVE, IDEMPOTENT BACKFILL FROM VERIFIABLE EXISTING WISHLIST TIMESTAMPS
-- 4A. Backfill verifiable original submissions (edit_number = 0)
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

-- 4B. Backfill verifiable latest confirmed participant edits (edit_number = 1)
-- Note: Intermediate edits prior to this migration were not stored historically and are not fabricated.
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

-- 5. ATOMIC APPEND-ONLY TRIGGER ON public.wishlists
-- Guarantees every confirmed submission and every confirmed participant edit is
-- recorded atomically in the exact same PostgreSQL transaction as the wishlist write.
CREATE OR REPLACE FUNCTION public.record_wishlist_family_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_participant_name TEXT;
    v_next_edit_number INTEGER;
BEGIN
    IF NEW.status <> 'approved' THEN
        RETURN NEW;
    END IF;

    SELECT p.name INTO v_participant_name
    FROM public.participants p
    WHERE p.id = NEW.participant_id;

    IF v_participant_name IS NULL THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.family_activity_events (
            participant_id,
            participant_name,
            action,
            occurred_at,
            edit_number
        )
        VALUES (
            NEW.participant_id,
            v_participant_name,
            'submitted',
            NEW.submitted_at,
            0
        )
        ON CONFLICT (participant_id, action, occurred_at) DO NOTHING;

    ELSIF TG_OP = 'UPDATE' THEN
        -- Strictly fire ONLY when participant_edited_at advances (confirmed participant edit).
        -- Organizer-only note updates, drafts, and failed/stale OCC updates never trigger this.
        IF NEW.participant_edited_at IS NOT NULL
           AND NEW.participant_edited_at IS DISTINCT FROM OLD.participant_edited_at THEN

            SELECT COALESCE(MAX(edit_number), 0) + 1
            INTO v_next_edit_number
            FROM public.family_activity_events
            WHERE participant_id = NEW.participant_id
              AND action = 'edited';

            INSERT INTO public.family_activity_events (
                participant_id,
                participant_name,
                action,
                occurred_at,
                edit_number
            )
            VALUES (
                NEW.participant_id,
                v_participant_name,
                'edited',
                NEW.participant_edited_at,
                v_next_edit_number
            )
            ON CONFLICT (participant_id, action, occurred_at) DO NOTHING;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_wishlists_record_family_activity ON public.wishlists;
CREATE TRIGGER trg_wishlists_record_family_activity
    AFTER INSERT OR UPDATE ON public.wishlists
    FOR EACH ROW
    EXECUTE FUNCTION public.record_wishlist_family_activity();
