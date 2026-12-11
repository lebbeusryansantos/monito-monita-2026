-- ==============================================================================
-- Monito Monita 2026 - Private Participant-Level Organizer Notes
-- Migration: 20261211000001_create_organizer_notes.sql
-- Description:
--   1. Creates a dedicated private `public.organizer_notes` table keyed by
--      `participant_id` so organizers can add, edit, clear, and persist private
--      notes for EVERY registered participant — both participants with a
--      submitted wishlist AND participants awaiting wishlist submission.
--   2. Keeps organizer notes strictly isolated from public access via Row Level
--      Security (zero permissive policies for anon/authenticated) and explicit
--      REVOKE ALL / service_role-only GRANT ALL.
--   3. Non-destructively backfills any existing non-empty `wishlists.organizer_note`
--      records into `public.organizer_notes` without modifying `wishlists`.
-- ==============================================================================

-- 1. TABLE: organizer_notes (One private organizer note per participant)
CREATE TABLE IF NOT EXISTS public.organizer_notes (
    participant_id TEXT PRIMARY KEY REFERENCES public.participants(id) ON DELETE CASCADE,
    note TEXT DEFAULT NULL CHECK (
        note IS NULL OR (char_length(btrim(note)) > 0 AND char_length(btrim(note)) <= 500)
    ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.organizer_notes IS
    'Private organizer-only notes per participant in the Wishlist Roster & Monitor. Strictly inaccessible to public, anon, and authenticated roles.';

COMMENT ON COLUMN public.organizer_notes.note IS
    'Optional trimmed private organizer note (max 500 chars). NULL indicates explicitly cleared.';

-- 2. AUTOMATIC updated_at TRIGGER
DROP TRIGGER IF EXISTS trg_organizer_notes_updated_at ON public.organizer_notes;
CREATE TRIGGER trg_organizer_notes_updated_at
    BEFORE UPDATE ON public.organizer_notes
    FOR EACH ROW
    EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 3. NON-DESTRUCTIVE BACKFILL FROM EXISTING WISHLIST ORGANIZER NOTES
-- Preserves any existing notes previously stored on public.wishlists.organizer_note
-- without altering wishlists.updated_at or wishlists.participant_edited_at.
INSERT INTO public.organizer_notes (participant_id, note)
SELECT
    w.participant_id,
    LEFT(btrim(w.organizer_note), 500)
FROM public.wishlists w
WHERE w.organizer_note IS NOT NULL
  AND char_length(btrim(w.organizer_note)) > 0
ON CONFLICT (participant_id) DO NOTHING;

-- 4. STRICT ROW LEVEL SECURITY & PRIVILEGE ISOLATION (DEFENSE-IN-DEPTH)
-- Enable RLS with NO permissive policies for anon or authenticated roles.
ALTER TABLE public.organizer_notes ENABLE ROW LEVEL SECURITY;

-- Explicitly revoke all privileges from PUBLIC, anon, and authenticated.
REVOKE ALL ON public.organizer_notes FROM PUBLIC, anon, authenticated;

-- Grant full operational permissions strictly to service_role (used by authenticated organizer server actions).
GRANT ALL ON public.organizer_notes TO service_role;
