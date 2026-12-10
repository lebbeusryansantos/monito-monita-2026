-- ==============================================================================
-- Monito Monita 2026 - Private Wishlist Draft Saving & Resume Later
-- Migration: 20261210000001_create_wishlist_drafts.sql
-- Description:
--   1. Creates a dedicated private table `public.wishlist_drafts` completely
--      separate from `public.wishlists` and `public.public_catalog_view`.
--   2. Enforces one active draft per registered participant (`UNIQUE(participant_id)`),
--      eliminating duplicate drafts and ensuring unfinished drafts can never
--      overwrite or hide an already-published wishlist.
--   3. Enforces strict defense-in-depth Row Level Security (RLS): all privileges
--      are revoked from PUBLIC, anon, and authenticated; access is strictly scoped
--      to `service_role` via validated Next.js Server Actions.
--   4. Non-destructive: does not alter or remove any existing tables, participants,
--      wishlists, fulfillments, or RLS policies.
-- ==============================================================================

-- 1. TABLE: wishlist_drafts (One private unfinished draft per participant)
CREATE TABLE IF NOT EXISTS public.wishlist_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id TEXT NOT NULL UNIQUE REFERENCES public.participants(id) ON DELETE CASCADE,
    gift_name TEXT NOT NULL DEFAULT '' CHECK (char_length(gift_name) <= 150),
    unit_price_input TEXT NOT NULL DEFAULT '500' CHECK (char_length(unit_price_input) <= 32),
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1 AND quantity <= 10),
    is_surprise BOOLEAN NOT NULL DEFAULT false,
    specifications TEXT NOT NULL DEFAULT '' CHECK (char_length(specifications) <= 300),
    procurement_source TEXT NOT NULL DEFAULT '' CHECK (char_length(procurement_source) <= 300),
    notes TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
    agreed_to_rules BOOLEAN NOT NULL DEFAULT false,
    last_step INTEGER NOT NULL DEFAULT 1 CHECK (last_step >= 1 AND last_step <= 7),
    base_wishlist_id UUID DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.wishlist_drafts IS
    'Private unfinished wishlist drafts (one per participant). Strictly isolated from public_catalog_view and public.wishlists so drafts remain private and never overwrite published wishlists.';

-- 2. INDEX
CREATE INDEX IF NOT EXISTS idx_wishlist_drafts_participant
    ON public.wishlist_drafts(participant_id);

-- 3. AUTOMATIC updated_at TRIGGER
DROP TRIGGER IF EXISTS trg_wishlist_drafts_updated_at ON public.wishlist_drafts;
CREATE TRIGGER trg_wishlist_drafts_updated_at
    BEFORE UPDATE ON public.wishlist_drafts
    FOR EACH ROW
    EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 4. STRICT ROW LEVEL SECURITY & PRIVILEGE ISOLATION (DEFENSE-IN-DEPTH)
-- Enable RLS with NO permissive policies for anon or authenticated roles.
ALTER TABLE public.wishlist_drafts ENABLE ROW LEVEL SECURITY;

-- Explicitly revoke all privileges from PUBLIC, anon, and authenticated so drafts
-- can never be queried or enumerated directly from anonymous browser clients.
REVOKE ALL ON public.wishlist_drafts FROM PUBLIC, anon, authenticated;

-- Grant full operational permissions strictly to service_role (Server Actions only).
GRANT ALL ON public.wishlist_drafts TO service_role;
