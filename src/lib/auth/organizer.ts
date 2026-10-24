import 'server-only';
import crypto from 'crypto';
import { cookies } from 'next/headers';

export const ORGANIZER_COOKIE_NAME = 'mm_organizer_session';
const SESSION_DURATION_SECONDS = 4 * 60 * 60; // 4 hours

export interface OrganizerSessionPayload {
  role: 'organizer';
  iat: number;
  exp: number;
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
 */
export function createOrganizerSessionToken(): string | null {
  const secret = getSigningSecret();
  if (!secret) {
    console.warn('[Organizer Auth] ORGANIZER_SESSION_SECRET is not configured on the server. Cannot issue session.');
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  const payload: OrganizerSessionPayload = {
    role: 'organizer',
    iat: now,
    exp: now + SESSION_DURATION_SECONDS,
    nonce: crypto.randomBytes(16).toString('hex'),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const message = `v1.${payloadB64}`;
  const signature = crypto.createHmac('sha256', secret).update(message).digest('base64url');

  return `${message}.${signature}`;
}

/**
 * Verifies a session token's cryptographic signature, expiration, and role.
 */
export function verifyOrganizerSessionToken(
  token: string | undefined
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

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) {
      return { isValid: false, reason: 'expired_session' };
    }

    return { isValid: true, payload };
  } catch {
    return { isValid: false, reason: 'malformed_payload' };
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
export async function setOrganizerSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ORGANIZER_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DURATION_SECONDS,
  });
}

/**
 * Clears the organizer session cookie upon logout.
 */
export async function clearOrganizerSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ORGANIZER_COOKIE_NAME);
}
