import 'server-only';
import crypto from 'crypto';
import { cookies } from 'next/headers';

export const ORGANIZER_COOKIE_NAME = 'mm_organizer_session';
export const SESSION_IDLE_WINDOW_SECONDS = 4 * 60 * 60; // 4-hour sliding activity window
export const SESSION_ABSOLUTE_MAX_SECONDS = 12 * 60 * 60; // 12-hour hard absolute ceiling from login
export const SESSION_RENEW_THRESHOLD_SECONDS = 2 * 60 * 60; // Renew when <= 2h left in sliding window

export interface OrganizerSessionPayload {
  role: 'organizer';
  iat: number;
  exp: number;
  /** Hard absolute session expiration ceiling (cannot be extended by sliding renewals) */
  maxExp?: number;
  nonce: string;
}

/**
 * Checks if the organizer session signing secret is configured.
 * Rejects placeholder defaults and enforces minimum 32-character requirement.
 * Restricts fallbacks to organizer-scoped variables to avoid collisions with ambient secrets.
 */
function getSigningSecret(): string | null {
  const raw =
    process.env.ORGANIZER_SESSION_SECRET ||
    process.env.ORGANIZER_SESSION_KEY;

  if (!raw || typeof raw !== 'string') {
    return null;
  }

  // Strip wrapping quotes if user pasted with quotes into hosting dashboard
  let secret = raw.trim();
  if (
    (secret.startsWith('"') && secret.endsWith('"') && secret.length >= 2) ||
    (secret.startsWith("'") && secret.endsWith("'") && secret.length >= 2)
  ) {
    secret = secret.slice(1, -1).trim();
  }

  const lower = secret.toLowerCase();
  if (
    lower.includes('your-session-signing-secret') ||
    lower.includes('placeholder') ||
    lower.includes('changeme') ||
    secret.length < 32
  ) {
    return null;
  }

  return secret;
}

/**
 * Checks if the organizer secret passphrase is configured.
 * Rejects placeholder defaults.
 * Restricts fallbacks to organizer-scoped variables.
 */
function getStoredPassphrase(): string | null {
  const raw =
    process.env.ORGANIZER_SECRET_PASSPHRASE ||
    process.env.ORGANIZER_PASSPHRASE;

  if (!raw || typeof raw !== 'string') {
    return null;
  }

  // Trim outer whitespace/newlines only; do not strip quotes here so legitimate passphrases with quotes are preserved
  const passphrase = raw.trim();
  const lower = passphrase.toLowerCase();
  if (
    lower.includes('your-organizer-secret-passphrase') ||
    lower.includes('your-passphrase') ||
    lower.includes('placeholder') ||
    lower.includes('changeme') ||
    passphrase.length === 0
  ) {
    return null;
  }

  return passphrase;
}

export interface VerifyPassphraseResult {
  isValid: boolean;
  isConfigured: boolean;
}

/**
 * Timing-safe passphrase verification.
 * Pre-hashes strings with SHA-256 to ensure fixed-length buffers for crypto.timingSafeEqual.
 *
 * Security & Integrity guarantees:
 * 1. Checks exact match first: never mutates or strips quotes from user input.
 * 2. If exact match fails and stored passphrase has wrapping quotes from hosting UI copy-paste,
 *    checks tolerance match against unquoted stored secret.
 * 3. Distinguishes between unconfigured server environment and invalid passphrase input.
 * 4. Logs NO sensitive information (no values, no character counts/lengths).
 */
export function verifyOrganizerPassphrase(submittedPassphrase: string): VerifyPassphraseResult {
  const stored = getStoredPassphrase();
  if (!stored) {
    console.warn('[Organizer Auth] Passphrase is not configured in server environment variables.');
    return { isValid: false, isConfigured: false };
  }

  if (!submittedPassphrase || typeof submittedPassphrase !== 'string') {
    return { isValid: false, isConfigured: true };
  }

  // Only trim leading/trailing whitespace from submitted passphrase; NEVER strip quotes from user input
  const cleanSubmitted = submittedPassphrase.trim();

  // Primary Check: Exact comparison
  const hashStored = crypto.createHash('sha256').update(stored).digest();
  const hashSubmitted = crypto.createHash('sha256').update(cleanSubmitted).digest();

  if (crypto.timingSafeEqual(hashStored, hashSubmitted)) {
    return { isValid: true, isConfigured: true };
  }

  // Secondary Check (Tolerance fallback): If stored secret has accidental outer quotes from Vercel UI copy-paste
  if (
    (stored.startsWith('"') && stored.endsWith('"') && stored.length >= 2) ||
    (stored.startsWith("'") && stored.endsWith("'") && stored.length >= 2)
  ) {
    const unquotedStored = stored.slice(1, -1).trim();
    const hashUnquoted = crypto.createHash('sha256').update(unquotedStored).digest();
    if (crypto.timingSafeEqual(hashUnquoted, hashSubmitted)) {
      return { isValid: true, isConfigured: true };
    }
  }

  // Safe diagnostic log: reveals NO passphrase values, characters, or lengths
  console.warn('[Organizer Auth] Passphrase verification failed: passphrase mismatch.');

  return { isValid: false, isConfigured: true };
}

/**
 * Creates a cryptographically signed session token:
 * Format: v1.<payloadBase64Url>.<signatureBase64Url>
 * Supports optional preserved `iat`/`maxExp` for bounded sliding renewal.
 */
export function createOrganizerSessionToken(options?: {
  iat?: number;
  maxExp?: number;
  nowSeconds?: number;
}): string | null {
  const secret = getSigningSecret();
  if (!secret) {
    console.warn('[Organizer Auth] ORGANIZER_SESSION_SECRET is not configured on the server. Cannot issue session.');
    return null;
  }

  const now = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const originalIat = options?.iat ?? now;
  const absoluteMaxExp = options?.maxExp ?? originalIat + SESSION_ABSOLUTE_MAX_SECONDS;
  const boundedExp = Math.min(now + SESSION_IDLE_WINDOW_SECONDS, absoluteMaxExp);

  if (boundedExp <= now) {
    return null;
  }

  const payload: OrganizerSessionPayload = {
    role: 'organizer',
    iat: originalIat,
    exp: boundedExp,
    maxExp: absoluteMaxExp,
    nonce: crypto.randomBytes(16).toString('hex'),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const message = `v1.${payloadB64}`;
  const signature = crypto.createHmac('sha256', secret).update(message).digest('base64url');

  return `${message}.${signature}`;
}

/**
 * Verifies a session token's cryptographic signature, expiration, absolute ceiling, and role.
 */
export function verifyOrganizerSessionToken(
  token: string | undefined,
  nowSeconds?: number
): { isValid: true; payload: OrganizerSessionPayload } | { isValid: false; reason: string } {
  if (!token || typeof token !== 'string') {
    return { isValid: false, reason: 'missing_session' };
  }

  const secret = getSigningSecret();
  if (!secret) {
    return { isValid: false, reason: 'unconfigured_secret' };
  }

  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') {
    return { isValid: false, reason: 'invalid_format' };
  }

  const [version, payloadB64, signatureB64] = parts;
  const message = `${version}.${payloadB64}`;

  // Recompute expected HMAC signature
  const expectedSigBuffer = crypto.createHmac('sha256', secret).update(message).digest();
  let receivedSigBuffer: Buffer;
  try {
    receivedSigBuffer = Buffer.from(signatureB64, 'base64url');
  } catch {
    return { isValid: false, reason: 'tampered_signature' };
  }

  if (expectedSigBuffer.length !== receivedSigBuffer.length) {
    return { isValid: false, reason: 'tampered_signature' };
  }

  const isSigValid = crypto.timingSafeEqual(expectedSigBuffer, receivedSigBuffer);
  if (!isSigValid) {
    return { isValid: false, reason: 'tampered_signature' };
  }

  // Parse payload
  try {
    const payload: OrganizerSessionPayload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    );

    if (payload.role !== 'organizer') {
      return { isValid: false, reason: 'invalid_role' };
    }

    if (typeof payload.iat !== 'number' || typeof payload.exp !== 'number') {
      return { isValid: false, reason: 'malformed_payload' };
    }

    const now = nowSeconds ?? Math.floor(Date.now() / 1000);
    if (payload.exp <= now) {
      return { isValid: false, reason: 'expired_session' };
    }

    if (typeof payload.maxExp === 'number') {
      if (payload.maxExp <= now || payload.exp > payload.maxExp) {
        return { isValid: false, reason: 'expired_session' };
      }
    }

    return { isValid: true, payload };
  } catch {
    return { isValid: false, reason: 'malformed_payload' };
  }
}

/**
 * Pure helper computing whether an active organizer session should undergo bounded sliding renewal.
 * - Renews when <= 2 hours remain in the current 4-hour sliding window.
 * - Never extends past the original 12-hour hard ceiling (`maxExp`).
 */
export function buildRenewedOrganizerSessionToken(
  payload: OrganizerSessionPayload,
  nowSeconds?: number
): { token: string; maxAgeSeconds: number } | null {
  const now = nowSeconds ?? Math.floor(Date.now() / 1000);
  const effectiveMaxExp =
    typeof payload.maxExp === 'number'
      ? payload.maxExp
      : payload.iat + SESSION_ABSOLUTE_MAX_SECONDS;

  if (now >= effectiveMaxExp) {
    return null;
  }

  const remainingWindow = payload.exp - now;
  if (remainingWindow > SESSION_RENEW_THRESHOLD_SECONDS) {
    return null;
  }

  const nextExp = Math.min(now + SESSION_IDLE_WINDOW_SECONDS, effectiveMaxExp);
  if (nextExp <= payload.exp) {
    return null;
  }

  const renewedToken = createOrganizerSessionToken({
    iat: payload.iat,
    maxExp: effectiveMaxExp,
    nowSeconds: now,
  });

  if (!renewedToken) {
    return null;
  }

  return {
    token: renewedToken,
    maxAgeSeconds: Math.max(1, nextExp - now),
  };
}

/**
 * Renews the organizer session cookie during active Server Action / Route Handler usage,
 * bounded strictly by the session's original 12-hour absolute maximum lifetime.
 */
export async function renewOrganizerSessionIfNeeded(
  payload: OrganizerSessionPayload
): Promise<boolean> {
  const renewal = buildRenewedOrganizerSessionToken(payload);
  if (!renewal) {
    return false;
  }

  try {
    await setOrganizerSessionCookie(renewal.token, renewal.maxAgeSeconds);
    return true;
  } catch {
    // Gracefully skip cookie write if invoked in a read-only rendering context
    return false;
  }
}

/**
 * Server-only helper: Reads and verifies the organizer session cookie from request headers.
 * Independent authorization boundary for privileged Server Actions.
 */
export async function getOrganizerAuthSession(): Promise<
  { isAuthorized: true; payload: OrganizerSessionPayload } | { isAuthorized: false; reason: string }
> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ORGANIZER_COOKIE_NAME)?.value;
  const result = verifyOrganizerSessionToken(token);

  if (!result.isValid) {
    return { isAuthorized: false, reason: result.reason };
  }

  return { isAuthorized: true, payload: result.payload };
}

/**
 * Sets an HTTP-only, secure, lax session cookie on the response.
 * Uses sameSite: 'lax' to ensure robust cookie persistence across Server Action round trips in production.
 */
export async function setOrganizerSessionCookie(
  token: string,
  maxAgeSeconds: number = SESSION_IDLE_WINDOW_SECONDS
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ORGANIZER_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeSeconds,
  });
}

/**
 * Clears the organizer session cookie upon logout.
 */
export async function clearOrganizerSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ORGANIZER_COOKIE_NAME);
}
