-- ==============================================================================
-- Monito Monita 2026 - Private Christmas Day Organizer Gift Tracking Dashboard
-- Migration: 20261202000001_create_christmas_gift_tracking.sql
-- Description:
--   1. Creates dedicated `public.christmas_gift_tracking` table for organizer-only
--      Christmas Day gift assignment, fulfillment status, outcome, and notes tracking.
--   2. Creates `public.christmas_gift_tracking_history` table to record timestamped
--      organizer audit history of picker, status, outcome, and note updates.
--   3. Enforces foreign keys to `public.participants`, strict status/outcome CHECK
--      constraints, and notes length validation (NULL or >= 3 trimmed chars).
--   4. Enforces complete public isolation: Row Level Security enabled with zero
--      permissive policies and all privileges revoked from PUBLIC, anon, and
--      authenticated; access strictly scoped to `service_role` via protected
--      Next.js Server Actions and API routes.
-- ==============================================================================

-- 1. TABLE: christmas_gift_tracking (One organizer tracking record per recipient)
CREATE TABLE IF NOT EXISTS public.christmas_gift_tracking (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id TEXT NOT NULL UNIQUE REFERENCES public.participants(id) ON DELETE CASCADE,
    picker_id TEXT DEFAULT NULL REFERENCES public.participants(id) ON DELETE SET NULL,
    fulfillment_status TEXT NOT NULL DEFAULT 'not_started' CHECK (
        fulfillment_status IN (
            'not_started',
            'will_arrive_soon',
            'fulfilled_received',
            'unable_to_fulfill',
            'cancelled',
            'other'
        )
    ),
    organizer_outcome TEXT NOT NULL DEFAULT 'pending' CHECK (
        organizer_outcome IN (
            'pending',
            'granted',
            'rejected',
            'partially_granted',
            'needs_followup',
            'not_applicable'
        )
    ),
    notes TEXT DEFAULT NULL CHECK (
        notes IS NULL OR (char_length(btrim(notes)) >= 3 AND char_length(btrim(notes)) <= 1000)
    ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.christmas_gift_tracking IS
    'Private organizer-only Christmas Day tracking of Monito Monita gift assignments (picker_id), fulfillment statuses, organizer outcomes, and notes. Strictly inaccessible to public/anon users.';

-- 2. TABLE: christmas_gift_tracking_history (Organizer audit trail)
CREATE TABLE IF NOT EXISTS public.christmas_gift_tracking_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id TEXT NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    previous_picker_id TEXT DEFAULT NULL REFERENCES public.participants(id) ON DELETE SET NULL,
    new_picker_id TEXT DEFAULT NULL REFERENCES public.participants(id) ON DELETE SET NULL,
    previous_fulfillment_status TEXT DEFAULT NULL,
    new_fulfillment_status TEXT NOT NULL,
    previous_organizer_outcome TEXT DEFAULT NULL,
    new_organizer_outcome TEXT NOT NULL,
    previous_notes TEXT DEFAULT NULL,
    new_notes TEXT DEFAULT NULL,
    action_source TEXT NOT NULL DEFAULT 'manual',
    changed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.christmas_gift_tracking_history IS
    'Private organizer-only audit log recording timestamped changes to Christmas Day gift assignments, fulfillment statuses, outcomes, and notes.';

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_christmas_tracking_picker
    ON public.christmas_gift_tracking(picker_id);

CREATE INDEX IF NOT EXISTS idx_christmas_tracking_fulfillment
    ON public.christmas_gift_tracking(fulfillment_status);

CREATE INDEX IF NOT EXISTS idx_christmas_tracking_outcome
    ON public.christmas_gift_tracking(organizer_outcome);

CREATE INDEX IF NOT EXISTS idx_christmas_tracking_history_recipient_time
    ON public.christmas_gift_tracking_history(recipient_id, changed_at DESC);

-- 4. AUTOMATIC updated_at TRIGGER
DROP TRIGGER IF EXISTS trg_christmas_gift_tracking_updated_at ON public.christmas_gift_tracking;
CREATE TRIGGER trg_christmas_gift_tracking_updated_at
    BEFORE UPDATE ON public.christmas_gift_tracking
    FOR EACH ROW
    EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 5. STRICT ROW LEVEL SECURITY & PRIVILEGE ISOLATION (DEFENSE-IN-DEPTH)
-- Enable RLS with NO permissive policies for anon or authenticated roles.
ALTER TABLE public.christmas_gift_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.christmas_gift_tracking_history ENABLE ROW LEVEL SECURITY;

-- Explicitly revoke all privileges from PUBLIC, anon, and authenticated.
REVOKE ALL ON public.christmas_gift_tracking FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.christmas_gift_tracking_history FROM PUBLIC, anon, authenticated;

-- Grant full operational permissions strictly to service_role (used by authenticated organizer server actions).
GRANT ALL ON public.christmas_gift_tracking TO service_role;
GRANT ALL ON public.christmas_gift_tracking_history TO service_role;
