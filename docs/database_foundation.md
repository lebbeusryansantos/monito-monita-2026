# Monito Monita 2026: Database Foundation (Phase 2 Step 1)

This document details the normalized PostgreSQL database foundation designed for Supabase to support persistent storage for Monito Monita 2026.

---

## 1. Relational Schema Architecture

The database model is composed of four core tables and dedicated secure views:

```
  +------------------+         +------------------+
  |  family_groups   |         |   participants   |
  +------------------+         +------------------+
  | id (PK)          |<---+    | id (PK)          |
  | code             |    +----| family_group_id  |
  | name             |         | name             |
  | location         |         | display_order    |
  +------------------+         +------------------+
                                        |  |
               +------------------------+  +------------------------+
               | (1:1)                                              | (1:1)
               v                                                    v
  +--------------------------------+               +--------------------------------+
  |           wishlists            |               |          fulfillments          |
  |       (Public Catalog)         |               |     (Confidential Audit)       |
  +--------------------------------+               +--------------------------------+
  | id (PK, UUID)                  |               | id (PK, UUID)                  |
  | participant_id (FK, UNIQUE)    |               | participant_id (FK, UNIQUE)    |
  | gift_name                      |               | granted_on_the_day (BOOLEAN)   |
  | unit_price                     |               | picked_by (TEXT, Secret Santa) |
  | quantity                       |               | notes                          |
  | total_cost (GENERATED)         |               | updated_at                     |
  | excess (GENERATED)             |               +--------------------------------+
  | is_surprise                    |
  | specifications                 |
  | procurement_source             |
  | image_url                      |
  | notes                          |
  | organizer_note                 |
  | status                         |
  | submitted_at                   |
  | updated_at                     |
  +--------------------------------+
```

---

## 2. Table Specifications & Rules Enforcement

### A. `family_groups`
- **Purpose**: Stores the 11 family clusters.
- **Key Columns**:
  - `id` (TEXT, PK): Stable slug matching `FamilyGroupId` (`mandaluyong`, `laguna`, `condo`, etc.).
  - `code` (TEXT, UNIQUE): Cluster badge code (`GRP A`, `GRP B`, etc.).
  - `name` (TEXT): Official group name.
  - `location` (TEXT): Metro Manila or provincial location.

### B. `participants`
- **Purpose**: Stores the 29 pre-registered family members.
- **Key Columns**:
  - `id` (TEXT, PK): Stable identifier matching frontend (`p-ryan`, `p-aries`, etc.).
  - `name` (TEXT): Official participant name.
  - `family_group_id` (TEXT, FK): References `family_groups(id)`.
  - `display_order` (INTEGER): Natural sorting order.

### C. `wishlists`
- **Purpose**: Holds each participant's active gift request.
- **Rules Enforced at Database Level**:
  - **Single Active Request**: `participant_id` has a `UNIQUE` constraint, guaranteeing at the database level that no participant can have duplicate active wishlists.
  - **Automatic Cost Calculation**: `total_cost` is a PostgreSQL `GENERATED ALWAYS AS (unit_price * quantity) STORED` column. Math errors are impossible.
  - **Automatic Excess Calculation**: `excess` is a PostgreSQL `GENERATED ALWAYS AS (GREATEST(0::numeric, (unit_price * quantity) - 500.00)) STORED` column. The ₱500 cap and surplus liability are automatically enforced.
  - **Organizer Notes (`organizer_note`)**: Private secretariat audit and coordination notes accessible exclusively to authenticated organizers. Sequestered behind organizer session authorization and column-level database grants; excluded from public catalog queries and family-facing forms to prevent unauthenticated disclosure. Deliveries directly to individual participants are blocked until an authenticated participant identity system is implemented.

### D. `fulfillments` (Confidential Separation)
- **Purpose**: Confidential Revelation Day audit table.
- **Key Columns**:
  - `participant_id` (TEXT, FK, UNIQUE): References `participants(id)`.
  - `granted_on_the_day` (BOOLEAN): `NULL` = pending/awaiting, `TRUE` = granted, `FALSE` = delayed.
  - `picked_by` (TEXT): Secret Santa donor name, revealed only on Christmas Day.
  - `notes` (TEXT): Organizer ceremony notes.
- **Security Boundary**: Strictly sequestered from public queries. Anonymous clients (`anon`) have **zero access permissions**.

---

## 3. Frontend-to-Database Type Mapping

| Frontend Type (`src/types/index.ts`) | Database Table / Column | Notes |
| :--- | :--- | :--- |
| `FamilyGroup.id` | `family_groups.id` | 1:1 mapping (TEXT) |
| `FamilyGroup.code` | `family_groups.code` | 1:1 mapping (TEXT) |
| `FamilyGroup.name` | `family_groups.name` | 1:1 mapping (TEXT) |
| `Participant.id` | `participants.id` | 1:1 mapping (`p-ryan`, etc.) |
| `Participant.name` | `participants.name` | 1:1 mapping |
| `Participant.groupId` | `participants.family_group_id` | Foreign key relationship |
| `WishlistItem.id` | `wishlists.id` | UUID string |
| `WishlistItem.giftName` | `wishlists.gift_name` | Non-empty string |
| `WishlistItem.unitPrice` | `wishlists.unit_price` | `NUMERIC(10, 2)` &rarr; `number` |
| `WishlistItem.quantity` | `wishlists.quantity` | `INTEGER` &rarr; `number` |
| `WishlistItem.totalCost` | `wishlists.total_cost` | Computed automatically |
| `WishlistItem.excess` | `wishlists.excess` | Computed automatically |
| `WishlistItem.isSurprise` | `wishlists.is_surprise` | `BOOLEAN` |
| `WishlistItem.specifications` | `wishlists.specifications` | `TEXT` or `null` |
| `WishlistItem.procurementSource`| `wishlists.procurement_source` | `TEXT` or `null` |
| `WishlistItem.imageUrl` | `wishlists.image_url` | `TEXT` or `null` |
| `WishlistItem.notes` | `wishlists.notes` | `TEXT` or `null` |
| `WishlistItem.rejectionReason` | `wishlists.organizer_note` | `TEXT` or `null` |
| `Participant.fulfillment.grantedOnTheDay` | `fulfillments.granted_on_the_day` | Kept in separate table |
| `Participant.fulfillment.pickedBy` | `fulfillments.picked_by` | Kept in separate table |

---

## 4. Security Architecture & Permission Hardening (Step 1C)

The database implements a multi-layer defense-in-depth security model:

1. **Explicit Privilege Revocations & Grants**:
   - `REVOKE ALL ON ALL TABLES FROM PUBLIC, anon, authenticated`: Removes broad default schema table privileges.
   - `family_groups` & `participants`: `GRANT SELECT` to `anon, authenticated`. Publicly readable for catalog filter tabs and honor-system name selection dropdown.
   - `wishlists`: **Column-level** `GRANT SELECT` on only public columns (excluding `organizer_note`). Anonymous users cannot read organizer notes through direct table queries.
   - `fulfillments`: **Zero grants** to `anon, authenticated`. No public `SELECT`, `INSERT`, `UPDATE`, or `DELETE`.
   - `public_catalog_view`: `GRANT SELECT` to `anon, authenticated`.
2. **Catalog View Security (`security_invoker = true`)**:
   - `public.public_catalog_view` uses `WITH (security_invoker = true)` (PostgreSQL 15+).
   - Queries through the view are evaluated under the invoking role (`anon`), respecting underlying table grants and RLS policies rather than running with view owner privileges.
   - The view projection strictly contains public gift fields and excludes organizer notes, fulfillment status, and secret donor info.
3. **Row Level Security (RLS)**:
   - `family_groups` & `participants`: `SELECT` allowed (`USING (true)`).
   - `wishlists`: `SELECT` allowed only for `status = 'approved'`.
   - `fulfillments`: RLS enabled with **zero policies** for `anon`/`authenticated` (default-deny).
4. **Server-Side Operations (`service_role`)**:
   - `service_role` has explicit `GRANT ALL` on all tables for server-side execution.
   - Next.js Server Actions execute securely using `SUPABASE_SERVICE_ROLE_KEY` to perform validated wishlist submissions, organizer note updates, and Revelation Day audits.
   - Write operations (`INSERT`, `UPDATE`, `DELETE`) are strictly disallowed for anonymous browser clients.

---

## 5. Applying Migrations to Supabase

The migration files are located in `supabase/migrations/`:

1. `20261024000001_create_monito_monita_schema.sql` (Tables, constraints, generated columns, triggers, RLS, base view)
2. `20261024000002_seed_2026_roster.sql` (Seeds 11 groups and 29 participants with empty wishlists)
3. `20261024000003_harden_permissions.sql` (Hardens permissions: `security_invoker = true`, column-level grants, fulfillment isolation, explicit revocations)

### Option A: Via Supabase Dashboard SQL Editor
1. Open your project at [https://supabase.com/dashboard](https://supabase.com/dashboard).
2. Go to the **SQL Editor**.
3. Copy and run `20261024000001_create_monito_monita_schema.sql`.
4. Copy and run `20261024000002_seed_2026_roster.sql`.
5. Copy and run `20261024000003_harden_permissions.sql`.

### Option B: Via Supabase CLI
```bash
supabase db push
```

---

## 6. Supabase Client Foundation (Step 2A & Modern Key Support)

The application establishes two distinct client modules under `src/lib/supabase/`:

1. **Browser Client (`src/lib/supabase/client.ts`)**:
   - Accesses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (with fallback to legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
   - Never references administrative keys or secrets.
   - Exports `isSupabaseClientConfigured` and `getSupabaseBrowserClient()`.
   - Returns `null` if environment variables are not set or contain placeholders, allowing graceful fallback to mock data.

2. **Server Client (`src/lib/supabase/server.ts`)**:
   - Strictly protected with `import 'server-only';` (causes compile-time failure if accidentally imported by a Client Component).
   - Uses `SUPABASE_SECRET_KEY` (with fallback to legacy `SUPABASE_SERVICE_ROLE_KEY`, and optional `SUPABASE_URL` override).
   - Exports `isSupabaseServerConfigured` and `getSupabaseServerClient()`.
   - Returns `null` if environment variables are missing.


