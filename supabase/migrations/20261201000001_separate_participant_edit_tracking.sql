-- ==============================================================================
-- Monito Monita 2026 - Phase 3: Separate Participant Edit Tracking & Acknowledgment Lookup
-- Migration: 20261201000001_separate_participant_edit_tracking.sql
-- Description:
--   1. Adds a dedicated `participant_edited_at` TIMESTAMPTZ column to `public.wishlists`
--      so organizer-only updates (saving or clearing `organizer_note`) never cause a
--      participant's wishlist to falsely appear as EDITED in the public catalog.
--   2. Non-destructively backfills `participant_edited_at` for existing wishlists that
--      were edited by participants prior to this migration.
--   3. Grants column-level SELECT on ONLY `participant_edited_at` to anon/authenticated
--      (keeping `organizer_note`, `editor_acknowledgment`, and `editor_acknowledged_at`
--      strictly excluded from public access).
--   4. Adds a composite index on `public.edit_acknowledgments (participant_id, acknowledged_at DESC)`
--      for efficient organizer audit lookups.
-- ==============================================================================

-- 1. ADD DEDICATED PARTICIPANT EDIT TIMESTAMP COLUMN (NON-DESTRUCTIVE)
ALTER TABLE public.wishlists
ADD COLUMN IF NOT EXISTS participant_edited_at TIMESTAMPTZ DEFAULT NULL;

COMMENT ON COLUMN public.wishlists.participant_edited_at IS
    'Timestamp of the last confirmed participant-initiated edit to this wishlist. NULL for unedited initial submissions. Never modified by organizer-only note updates.';

-- 2. NON-DESTRUCTIVE BACKFILL FOR PREVIOUSLY PARTICIPANT-EDITED WISHLISTS
-- Preserves original submitted_at and only backfills rows without organizer notes
-- where updated_at advanced past initial submission by > 1 second.
UPDATE public.wishlists
SET participant_edited_at = updated_at
WHERE participant_edited_at IS NULL
  AND organizer_note IS NULL
  AND updated_at > submitted_at + INTERVAL '1 second';

-- 3. COLUMN-LEVEL SELECT GRANT FOR PUBLIC CATALOG (STRICTLY SCOPED)
-- Grants read access solely to participant_edited_at so public catalog EDITED badges
-- remain accurate without exposing organizer_note or acknowledgment audit columns.
GRANT SELECT (participant_edited_at) ON public.wishlists TO anon, authenticated;

-- 4. COMPOSITE INDEX FOR FAST LATEST-ACKNOWLEDGMENT LOOKUPS (ORGANIZER AUDIT)
CREATE INDEX IF NOT EXISTS idx_edit_acknowledgments_participant_time
    ON public.edit_acknowledgments(participant_id, acknowledged_at DESC);
