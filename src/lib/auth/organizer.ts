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
 * Checks if the organizer credentials and signing secret are configured.
 * Rejects placeholder defaults from .env.example.
 */
function getSigningSecret(): string | null {
  const secret = process.env.ORGANIZER_SESSION_SECRET;
  if (!secret || secret.includes('your-session-signing-secret') || secret.length < 16) {
    return null;
  }
  return secret;
}

function getStoredPassphrase(): string | null {
  const passphrase = process.env.ORGANIZER_SECRET_PASSPHRASE;
  if (!passphrase || passphrase.includes('your-organizer-secret-passphrase') || passphrase.trim().length === 0) {
    return null;
  }
  return passphrase.trim();
}

/**
 * Timing-safe passphrase verification.
 * Hashes both strings with SHA-256 to ensure fixed-length buffers for crypto.timingSafeEqual.
 * Fails closed if server configuration is missing.
 */
export function verifyOrganizerPassphrase(submittedPassphrase: string): boolean {
  const stored = getStoredPassphrase();
  if (!stored) {
    console.warn('[Organizer Auth] ORGANIZER_SECRET_PASSPHRASE is not configured on the server. Failing closed.');
    return false;
  }

  if (!submittedPassphrase || typeof submittedPassphrase !== 'string') {
    return false;
  }

  const hashStored = crypto.createHash('sha256').update(stored).digest();
  const hashSubmitted = crypto.createHash('sha256').update(submittedPassphrase.trim()).digest();

  return crypto.timingSafeEqual(hashStored, hashSubmitted);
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
 * Sets an HTTP-only, secure, strict session cookie on the response.
 */
export async function setOrganizerSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ORGANIZER_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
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
