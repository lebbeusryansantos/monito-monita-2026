-- ==============================================================================
-- Monito Monita 2026 - Post-Bunutan Roster Addition (Leah & Eon)
-- Migration: 20261208000001_add_leah_and_eon_participants.sql
-- Description:
--   Safely and idempotently adds 2 new participants to existing family groups
--   without modifying, overwriting, or deleting any existing participants,
--   family groups, wishlists, fulfillments, tracking records, or RLS policies.
--
--   Additions:
--     1. Leah -> Macalinao-Garcia Family (family_group_id = 'macalinao-garcia')
--     2. Eon  -> Egot-Villanueva Family  (family_group_id = 'egot-villanueva')
--
--   Resulting official roster: 31 participants across 11 existing family groups.
-- ==============================================================================

-- 1. INSERT ONLY THE TWO NEW PARTICIPANTS (SAFE & IDEMPOTENT)
-- Uses ON CONFLICT (id) DO NOTHING so existing rows are never overwritten and
-- repeated execution is completely harmless. Foreign key constraints verify
-- that both target family groups already exist.
INSERT INTO public.participants (id, name, family_group_id, display_order)
VALUES
    ('p-leah', 'Leah', 'macalinao-garcia', 30),
    ('p-eon',  'Eon',  'egot-villanueva',  31)
ON CONFLICT (id) DO NOTHING;

-- 2. UPDATE TABLE METADATA COMMENT (NON-DESTRUCTIVE)
COMMENT ON TABLE public.participants IS
    'The 31 pre-registered family participants across 11 family groups. Selection operates on a trust system without PIN/password requirements.';
