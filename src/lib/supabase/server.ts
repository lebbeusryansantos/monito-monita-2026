import 'server-only';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
// Modern secret key (preferred, e.g. sb_secret_...) takes precedence over legacy service-role key
const supabaseSecretKey =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

/**
 * Checks if the server-only Supabase client has valid administrative configuration.
 * Rejects undefined values and placeholder defaults from .env.example.
 */
export const isSupabaseServerConfigured = Boolean(
  supabaseUrl &&
    supabaseSecretKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseSecretKey.includes('your-secret-key') &&
    !supabaseSecretKey.includes('your-service-role-secret-key')
);

let serverClient: SupabaseClient | null = null;

/**
 * Returns a server-only Supabase client instance with administrative secret privileges.
 * 
 * Safety features:
 * - Protected by `import 'server-only';`: Next.js compiler rejects any attempt to import
 *   this file into Client Components.
 * - Uses SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) exclusively on the server.
 * - Supports SUPABASE_URL with fallback to NEXT_PUBLIC_SUPABASE_URL.
 * - Returns `null` if environment variables are not configured, allowing Server Actions
 *   to gracefully fall back to local mock data without crashing build or runtime.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseServerConfigured) {
    return null;
  }

  if (!serverClient) {
    serverClient = createClient(supabaseUrl!, supabaseSecretKey!, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  return serverClient;
}
