# Supabase Connection & Key Architecture

This document outlines the connection architecture, environment variable specifications, and security boundaries between client and server for **Monito Monita 2026**.

---

## 1. Environment Variable Architecture

The project supports Supabase's modern API key format (`sb_publishable_...` and `sb_secret_...`) while maintaining backwards-compatibility with legacy `anon` and `service_role` keys through the end of 2026.

### Public Client Configuration (Browser & Server)

| Variable | Type | Precedence | Description |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | String | Required | The project REST API URL (`https://<project-ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | String | **Primary** | Modern publishable key (`sb_publishable_...`). Safe for browser bundles. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | String | Fallback | Legacy public anonymous key (`eyJhbGci...`). Supported during transition. |

- **Browser Boundary**: Instantiated via `getSupabaseBrowserClient()` in `src/lib/supabase/client.ts`.
- **Access Restrictions**: Subject to PostgreSQL Row Level Security (RLS) policies and column-level `GRANT` limits.
- **Privacy Enforcement**: Direct anonymous queries to confidential columns (`organizer_note`, `fulfillments`) are rejected at the database engine level.

### Administrative Server Configuration (Server-Only)

| Variable | Type | Precedence | Description |
| :--- | :--- | :--- | :--- |
| `SUPABASE_SECRET_KEY` | String | **Primary** | Modern administrative secret key (`sb_secret_...`). |
| `SUPABASE_SERVICE_ROLE_KEY` | String | Fallback | Legacy service-role secret key (`eyJhbGci...`). |
| `SUPABASE_URL` | String | Optional | Server-only endpoint override (defaults to `NEXT_PUBLIC_SUPABASE_URL`). |

- **Server Boundary**: Instantiated via `getSupabaseServerClient()` in `src/lib/supabase/server.ts`.
- **Enforcement**: Protected by `import 'server-only';`. Any attempt to import into a Client Component halts the Next.js compiler.
- **Privilege**: Bypasses RLS. Used exclusively by Server Actions for validated wishlist inserts/updates and authenticated organizer audit workflows.

---

## 2. Key Precedence & Fallback Logic

The resolution order is implemented as follows:

```typescript
// Client Resolution
const publishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Server Resolution
const secretKey =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY;
```

If both a modern key and a legacy key are defined in the environment, the **modern key takes precedence**.

### Placeholder & Missing Value Guards
To prevent crashes or unintended behavior during local development when credentials have not yet been supplied:
- If either the URL or key is missing, or contains standard example placeholder text (`your-project-id`, `your-publishable-key`, `your-anon-public-key`, `your-secret-key`, `your-service-role-secret-key`), client helpers return `null`.
- The application detects this state (`dataSource: 'mock_unconfigured'`) and gracefully serves the pre-registered 29-participant local mock data.

---

## 3. Organizer Administrative Secrets

Two additional server-only secrets protect the Revelation Day Organizer Dashboard:

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `ORGANIZER_SECRET_PASSPHRASE` | Server | Master passphrase verified using `crypto.timingSafeEqual`. |
| `ORGANIZER_SESSION_SECRET` | Server | Minimum 32-character HMAC key for signing and verifying tamper-proof session cookies. |

---

## 4. Local Development Safeguards

- **Never Commit Secrets**: Real credentials must reside exclusively in `.env.local`.
- **Git Ignore**: `.env*` is ignored in `.gitignore`, with only `.env.example` tracked.
- **Development Feedback**: In development mode (`NODE_ENV === 'development'`), a badge indicates whether the app is connected to `LIVE (SUPABASE)` or running on `LOCAL MOCK FALLBACK`.
