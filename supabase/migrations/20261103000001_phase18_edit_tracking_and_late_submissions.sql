-- ==============================================================================
-- Monito Monita 2026 - Phase 18: Wishlist Editing, Acknowledgment Tracking & Late Submissions
-- Migration: 20261103000001_phase18_edit_tracking_and_late_submissions.sql
-- Description:
--   1. Adds editor acknowledgment columns to public.wishlists (secluded from anon).
--   2. Creates dedicated audit table public.edit_acknowledgments for historical edits.
--   3. Enforces strict RLS: anon/authenticated cannot view or modify audit records.
--   4. Grants administrative permissions to service_role for Server Actions.
-- ==============================================================================

-- 1. ADD COLUMNS TO public.wishlists
ALTER TABLE public.wishlists
ADD COLUMN IF NOT EXISTS editor_acknowledgment TEXT CHECK (editor_acknowledgment IN ('self', 'behalf')),
ADD COLUMN IF NOT EXISTS editor_acknowledged_at TIMESTAMPTZ;

COMMENT ON COLUMN public.wishlists.editor_acknowledgment IS 'Editor acknowledgment ("self" or "behalf") recorded before editing. Confidential organizer audit only; never exposed in public catalog.';
COMMENT ON COLUMN public.wishlists.editor_acknowledged_at IS 'Timestamp of the editor acknowledgment confirmation dialog.';

-- Note on privacy:
-- In 20261024000003_harden_permissions.sql, anon and authenticated roles were only granted
-- explicit column-level SELECT on wishlists. Because editor_acknowledgment and editor_acknowledged_at
-- are omitted from that grant and from public_catalog_view, they remain strictly confidential to service_role.

-- 2. CREATE DEDICATED AUDIT TABLE: public.edit_acknowledgments
CREATE TABLE IF NOT EXISTS public.edit_acknowledgments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id TEXT NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    acknowledgment_type TEXT NOT NULL CHECK (acknowledgment_type IN ('self', 'behalf')),
    acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.edit_acknowledgments IS 'Immutable audit log of all edit confirmations ("self" or "behalf") acknowledged by users prior to editing.';

-- 3. INDEX FOR AUDIT LOOKUPS
CREATE INDEX IF NOT EXISTS idx_edit_acknowledgments_participant ON public.edit_acknowledgments(participant_id);

-- 4. ROW LEVEL SECURITY & PERMISSION HARDENING
ALTER TABLE public.edit_acknowledgments ENABLE ROW LEVEL SECURITY;

-- Revoke all public access by default
REVOKE ALL ON public.edit_acknowledgments FROM PUBLIC, anon, authenticated;

-- Grant service_role full administrative permissions for Server Actions
GRANT ALL ON public.edit_acknowledgments TO service_role;
