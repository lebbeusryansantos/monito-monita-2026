-- ==============================================================================
-- Monito Monita 2026 - Phase 2 Step 1: Database Foundation
-- Migration: 20261024000001_create_monito_monita_schema.sql
-- Description: Creates normalized schema for family groups, participants,
--              wishlists, and confidential Revelation Day fulfillments with
--              automated budget/excess calculation, RLS, and secure views.
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. ENUMS & DOMAINS (Optional / Text Check Constraints for Maximum Portability)
-- Using check constraints for portability and compatibility across Supabase tooling.

-- 3. TABLE: family_groups
-- Represents the 11 recognized family clusters for Monito Monita 2026.
CREATE TABLE IF NOT EXISTS public.family_groups (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    location TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.family_groups IS 'The 11 official family clusters participating in Monito Monita 2026.';
COMMENT ON COLUMN public.family_groups.id IS 'Slug identifier matching FamilyGroupId (e.g. mandaluyong, laguna, condo).';

-- 4. TABLE: participants
-- The 29 pre-registered family members across the 11 family groups.
CREATE TABLE IF NOT EXISTS public.participants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    family_group_id TEXT NOT NULL REFERENCES public.family_groups(id) ON DELETE RESTRICT,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.participants IS 'The 29 pre-registered family participants. Selection operates on a trust system without PIN/password requirements.';
COMMENT ON COLUMN public.participants.id IS 'Deterministic unique slug for participant (e.g. p-ryan, p-aries).';

-- 5. TABLE: wishlists
-- Contains participant gift requests. Enforces the 1 active request per participant rule.
-- Automatically computes total cost and excess liability via generated columns.
CREATE TABLE IF NOT EXISTS public.wishlists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id TEXT NOT NULL UNIQUE REFERENCES public.participants(id) ON DELETE CASCADE,
    gift_name TEXT NOT NULL CHECK (char_length(trim(gift_name)) > 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
    -- Fiscal formula: Total Cost = Unit Price * Quantity
    total_cost NUMERIC(10, 2) GENERATED ALWAYS AS (unit_price * quantity) STORED,
    -- Fiscal formula: Excess = max(0, Total Cost - 500)
    excess NUMERIC(10, 2) GENERATED ALWAYS AS (GREATEST(0::numeric, (unit_price * quantity) - 500.00)) STORED,
    is_surprise BOOLEAN NOT NULL DEFAULT false,
    specifications TEXT,
    procurement_source TEXT,
    image_url TEXT,
    notes TEXT,
    organizer_note TEXT,
    status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'pending', 'rejected', 'draft')),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.wishlists IS 'Single active gift request per participant. Total cost and excess over ₱500 are automatically computed by the database.';
COMMENT ON COLUMN public.wishlists.participant_id IS 'Guaranteed unique: exactly 1 active wishlist allowed per participant.';
COMMENT ON COLUMN public.wishlists.organizer_note IS 'Friendly guidance or correction request from organizer without blocking public visibility.';

-- 6. TABLE: fulfillments (Confidential Revelation Day Audit)
-- Sequestered strictly from public queries. Only organizers access this table.
CREATE TABLE IF NOT EXISTS public.fulfillments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id TEXT NOT NULL UNIQUE REFERENCES public.participants(id) ON DELETE CASCADE,
    granted_on_the_day BOOLEAN DEFAULT NULL, -- NULL = Pending/Awaiting, TRUE = Granted, FALSE = Delayed
    picked_by TEXT,                          -- Secret Santa / Donor name revealed only on Revelation Day
    notes TEXT,                              -- Organizer ceremony audit notes
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.fulfillments IS 'Confidential Revelation Day tracking (Secret Santa picked_by and Dec 25 handover audit). Never exposed to public catalog.';

-- 7. PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_participants_family_group ON public.participants(family_group_id);
CREATE INDEX IF NOT EXISTS idx_wishlists_participant ON public.wishlists(participant_id);
CREATE INDEX IF NOT EXISTS idx_wishlists_status ON public.wishlists(status);
CREATE INDEX IF NOT EXISTS idx_fulfillments_participant ON public.fulfillments(participant_id);

-- 8. AUTOMATIC updated_at TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION public.set_current_timestamp_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_participants_updated_at ON public.participants;
CREATE TRIGGER trg_participants_updated_at
    BEFORE UPDATE ON public.participants
    FOR EACH ROW
    EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS trg_wishlists_updated_at ON public.wishlists;
CREATE TRIGGER trg_wishlists_updated_at
    BEFORE UPDATE ON public.wishlists
    FOR EACH ROW
    EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS trg_fulfillments_updated_at ON public.fulfillments;
CREATE TRIGGER trg_fulfillments_updated_at
    BEFORE UPDATE ON public.fulfillments
    FOR EACH ROW
    EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 9. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.family_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fulfillments ENABLE ROW LEVEL SECURITY;

-- 9.1 family_groups: Publicly readable for catalog filters and dropdown grouping
DROP POLICY IF EXISTS "Public can view family groups" ON public.family_groups;
CREATE POLICY "Public can view family groups"
    ON public.family_groups FOR SELECT
    USING (true);

-- 9.2 participants: Publicly readable for roster display and name selection dropdown
DROP POLICY IF EXISTS "Public can view participants" ON public.participants;
CREATE POLICY "Public can view participants"
    ON public.participants FOR SELECT
    USING (true);

-- 9.3 wishlists: Public can read live wishlists (status = 'approved')
DROP POLICY IF EXISTS "Public can view live wishlists" ON public.wishlists;
CREATE POLICY "Public can view live wishlists"
    ON public.wishlists FOR SELECT
    USING (status = 'approved');

-- 9.4 fulfillments: STRICT CONFIDENTIALITY ISOLATION
-- Anonymous public users have ZERO access (no SELECT policy for anon).
-- Only authenticated organizers or service_role can select or update fulfillments.
DROP POLICY IF EXISTS "Deny all public access to fulfillments" ON public.fulfillments;
-- By default in Postgres RLS, lack of a permissive policy denies all anon access.
-- Explicit service-role bypass is handled by Supabase service_role key.

-- 10. SECURE PUBLIC VIEWS
-- Public Family Catalog View: Joins participants, family groups, and wishlists.
-- Guaranteed free of any fulfillment or secret donor fields.
CREATE OR REPLACE VIEW public.public_catalog_view
WITH (security_invoker = true) AS
SELECT
    p.id AS participant_id,
    p.name AS participant_name,
    g.id AS family_group_id,
    g.name AS family_group_name,
    g.code AS family_group_code,
    w.id AS wishlist_id,
    w.gift_name,
    w.unit_price,
    w.quantity,
    w.total_cost,
    w.excess,
    w.is_surprise,
    w.specifications,
    w.procurement_source,
    w.image_url,
    w.notes,
    w.submitted_at
FROM public.participants p
JOIN public.family_groups g ON p.family_group_id = g.id
JOIN public.wishlists w ON p.id = w.participant_id
WHERE w.status = 'approved';

COMMENT ON VIEW public.public_catalog_view IS 'Publicly accessible view for the family catalog. Completely excludes confidential fulfillment fields.';
