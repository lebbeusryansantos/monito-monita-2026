-- ==============================================================================
-- Monito Monita 2026 - Phase 2 Step 1C: Database Permission Hardening
-- Migration: 20261024000003_harden_permissions.sql
-- Description: Enforces defense-in-depth permission controls:
--              1. Reconfigures public_catalog_view with security_invoker = true (PG15+).
--              2. Explicitly revokes all default schema privileges from PUBLIC, anon, and authenticated.
--              3. Grants column-level SELECT on wishlists to anon/authenticated, strictly
--                 excluding organizer_note from direct table discovery.
--              4. Enforces strict zero-access isolation on fulfillments for anon/authenticated.
--              5. Grants SELECT on public_catalog_view, family_groups, and participants.
--              6. Explicitly grants administrative privileges to service_role for Server Actions.
-- ==============================================================================

-- 1. ENFORCE SECURITY INVOKER ON PUBLIC CATALOG VIEW
-- PostgreSQL 15+ evaluates underlying table permissions and RLS under the querying
-- role's context (anon) rather than the view owner (postgres), preventing privilege escalation.
ALTER VIEW public.public_catalog_view SET (security_invoker = true);

COMMENT ON VIEW public.public_catalog_view IS
    'Public catalog view with security_invoker = true. Excludes organizer notes, secret Santa donor assignments, and fulfillment audit records.';

-- 2. REVOKE ALL DEFAULT PERMISSIONS FROM PUBLIC, anon, AND authenticated
-- Defense-in-depth: Remove default table permissions across all schema objects.
REVOKE ALL ON public.family_groups FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.participants FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.wishlists FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.fulfillments FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_catalog_view FROM PUBLIC, anon, authenticated;

-- 3. REFERENCE DATA: GRANT CONTROLLED SELECT PERMISSIONS
-- Required by public catalog filters and honor-system participant selection dropdown.
GRANT SELECT ON public.family_groups TO anon, authenticated;
GRANT SELECT ON public.participants TO anon, authenticated;

-- 4. WISHLISTS: COLUMN-LEVEL SELECT GRANT (EXCLUDING organizer_note)
-- Anonymous family users can query live wishlist attributes required by the catalog,
-- but organizer_note is NOT granted. Direct SELECT * or SELECT organizer_note by anon
-- will be rejected by PostgreSQL at the privilege layer.
GRANT SELECT (
    id,
    participant_id,
    gift_name,
    unit_price,
    quantity,
    total_cost,
    excess,
    is_surprise,
    specifications,
    procurement_source,
    image_url,
    notes,
    status,
    submitted_at,
    updated_at
) ON public.wishlists TO anon, authenticated;

-- 5. PUBLIC CATALOG VIEW: GRANT SELECT
-- Public family members read approved catalog records through this view.
GRANT SELECT ON public.public_catalog_view TO anon, authenticated;

-- 6. FULFILLMENTS: COMPLETE ISOLATION (ZERO GRANTS FOR anon / authenticated)
-- No SELECT, INSERT, UPDATE, or DELETE is granted to anon or authenticated.
-- Combined with RLS (no permissive policies), fulfillments is inaccessible from public queries.

-- 7. SERVICE ROLE / SECRET KEY: EXPLICIT FULL PERMISSIONS FOR SERVER-SIDE ACTIONS
-- Next.js Server Actions execute securely using SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) to perform
-- validated wishlist submissions, organizer note updates, and Revelation Day audits.
GRANT ALL ON public.family_groups TO service_role;
GRANT ALL ON public.participants TO service_role;
GRANT ALL ON public.wishlists TO service_role;
GRANT ALL ON public.fulfillments TO service_role;
GRANT SELECT ON public.public_catalog_view TO service_role;

-- 8. CONFIRM RLS INTEGRITY
-- Ensure Row Level Security remains active across all tables.
ALTER TABLE public.family_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fulfillments ENABLE ROW LEVEL SECURITY;
