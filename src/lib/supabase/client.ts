import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Modern publishable key (preferred, e.g. sb_publishable_...) takes precedence over legacy anon key
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Checks if the public Supabase client has valid configuration in the current environment.
 * Rejects undefined values and placeholder defaults from .env.example.
 */
export const isSupabaseClientConfigured = Boolean(
  supabaseUrl &&
    supabasePublishableKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabasePublishableKey.includes('your-publishable-key') &&
    !supabasePublishableKey.includes('your-anon-public-key')
);

let browserClient: SupabaseClient | null = null;

/**
 * Returns a browser-safe Supabase client instance configured with public publishable keys.
 * 
 * Safety features:
 * - Uses ONLY NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or legacy anon key).
 * - Never imports or accesses SUPABASE_SECRET_KEY, service-role keys, or organizer passphrases.
 * - Returns `null` if environment variables are not configured, allowing the application
 *   to gracefully fall back to local mock data without crashing build or runtime.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseClientConfigured) {
    return null;
  }

  if (!browserClient) {
    browserClient = createClient(supabaseUrl!, supabasePublishableKey!, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  return browserClient;
}
