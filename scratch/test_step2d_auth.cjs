const assert = require('assert');
const crypto = require('crypto');

console.log('================================================================');
console.log('Monito Monita 2026: Phase 2 Step 2D - Organizer Authorization Test');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// Reference implementation under test (matching src/lib/auth/organizer.ts)
// -----------------------------------------------------------------------------

const ORGANIZER_COOKIE_NAME = 'mm_organizer_session';
const SESSION_DURATION_SECONDS = 4 * 60 * 60; // 4 hours

const VALID_PARTICIPANT_IDS = new Set([
  'p-ryan', 'p-aries', 'p-maribel', 'p-arianne',
  'p-ian', 'p-arnel', 'p-edna', 'p-ira',
  'p-aren', 'p-luisa',
  'p-john-mark', 'p-maine',
  'p-almer', 'p-may',
  'p-iggy', 'p-diane',
  'p-jun', 'p-tess', 'p-yha-nho', 'p-yhee-nha',
  'p-rj', 'p-yheen-yan', 'p-az',
  'p-yhee-nho', 'p-jean',
  'p-marit', 'p-roel',
  'p-lorenz', 'p-hazel'
]);

function getSigningSecret(env = process.env) {
  const raw =
    env.ORGANIZER_SESSION_SECRET ||
    env.ORGANIZER_SESSION_KEY;

  if (!raw || typeof raw !== 'string') {
    return null;
  }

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

function getStoredPassphrase(env = process.env) {
  const raw =
    env.ORGANIZER_SECRET_PASSPHRASE ||
    env.ORGANIZER_PASSPHRASE;

  if (!raw || typeof raw !== 'string') {
    return null;
  }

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

function verifyOrganizerPassphrase(submittedPassphrase, env = process.env) {
  const stored = getStoredPassphrase(env);
  if (!stored) {
    return { isValid: false, isConfigured: false }; // Unconfigured server env
  }

  if (!submittedPassphrase || typeof submittedPassphrase !== 'string') {
    return { isValid: false, isConfigured: true };
  }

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

  return { isValid: false, isConfigured: true };
}

function createOrganizerSessionToken(env = process.env, customNow = null) {
  const secret = getSigningSecret(env);
  if (!secret) {
    return null;
  }

  const now = customNow !== null ? customNow : Math.floor(Date.now() / 1000);
  const payload = {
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

function verifyOrganizerSessionToken(token, env = process.env, customNow = null) {
  if (!token || typeof token !== 'string') {
    return { isValid: false, reason: 'missing_session' };
  }

  const secret = getSigningSecret(env);
  if (!secret) {
    return { isValid: false, reason: 'unconfigured_secret' };
  }

  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') {
    return { isValid: false, reason: 'invalid_format' };
  }

  const [version, payloadB64, signatureB64] = parts;
  const message = `${version}.${payloadB64}`;

  // Recompute HMAC signature
  const expectedSigBuffer = crypto.createHmac('sha256', secret).update(message).digest();
  let receivedSigBuffer;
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

  // Parse and inspect payload
  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

    if (payload.role !== 'organizer') {
      return { isValid: false, reason: 'invalid_role' };
    }

    const now = customNow !== null ? customNow : Math.floor(Date.now() / 1000);
    if (payload.exp <= now) {
      return { isValid: false, reason: 'expired_session' };
    }

    return { isValid: true, payload };
  } catch {
    return { isValid: false, reason: 'malformed_payload' };
  }
}

// -----------------------------------------------------------------------------
// Protected Operations Implementation Mock (matching src/app/actions/organizer.ts)
// -----------------------------------------------------------------------------

function simulateGetOrganizerAuditData(authSession, isDbConfigured, mockDb) {
  // Guard 1: Authorization Boundary Check
  if (!authSession.isAuthorized) {
    return { success: false, code: 'UNAUTHORIZED', message: 'Unauthorized. An active organizer session is required.' };
  }

  // Guard 2: DB Configuration Check
  if (!isDbConfigured) {
    return { success: false, code: 'UNCONFIGURED', message: 'Database credentials are not configured in this environment.' };
  }

  // Operation: DB Query
  try {
    const records = mockDb.getAuditRecords();
    return { success: true, records };
  } catch (err) {
    return { success: false, code: 'DATABASE_ERROR', message: 'Failed to load audit records.' };
  }
}

function simulateUpdateFulfillment(authSession, input, isDbConfigured, mockDb) {
  // Guard 1: Authorization Boundary Check
  if (!authSession.isAuthorized) {
    return { success: false, code: 'UNAUTHORIZED', message: 'Unauthorized. An active organizer session is required.' };
  }

  // Guard 2: Validation
  if (!input.participantId || !VALID_PARTICIPANT_IDS.has(input.participantId.trim())) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Invalid participant identifier.' };
  }

  const cleanParticipantId = input.participantId.trim();
  const pickedBy = input.pickedBy?.trim() || '';
  if (pickedBy.length > 100) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Donor name must be 100 characters or less.' };
  }

  const notes = input.notes?.trim() || null;
  if (notes && notes.length > 500) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Notes must be 500 characters or less.' };
  }

  if (input.grantedOnTheDay !== null && typeof input.grantedOnTheDay !== 'boolean') {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Fulfillment status must be true, false, or null.' };
  }

  // Guard 3: DB Configuration Check
  if (!isDbConfigured) {
    return { success: false, code: 'UNCONFIGURED', message: 'Database credentials not configured.' };
  }

  // Operation: DB Upsert
  try {
    const updated = mockDb.upsertFulfillment({
      participant_id: cleanParticipantId,
      granted_on_the_day: input.grantedOnTheDay,
      picked_by: pickedBy,
      notes,
    });
    return { success: true, fulfillment: updated };
  } catch (err) {
    return { success: false, code: 'DATABASE_ERROR', message: 'Failed to update fulfillment record.' };
  }
}

function simulateSaveOrganizerNote(authSession, input, isDbConfigured, mockDb) {
  // Guard 1: Authorization Boundary Check
  if (!authSession.isAuthorized) {
    return { success: false, code: 'UNAUTHORIZED', message: 'Unauthorized. An active organizer session is required.' };
  }

  // Guard 2: Validation
  if (!input.participantId || !VALID_PARTICIPANT_IDS.has(input.participantId.trim())) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Invalid participant identifier.' };
  }

  const cleanParticipantId = input.participantId.trim();
  const note = input.note?.trim() || null;
  if (note && note.length > 500) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Organizer note must be 500 characters or less.' };
  }

  // Guard 3: DB Configuration Check
  if (!isDbConfigured) {
    return { success: false, code: 'UNCONFIGURED', message: 'Database credentials not configured.' };
  }

  // Operation: DB Update
  try {
    const updated = mockDb.updateOrganizerNote(cleanParticipantId, note);
    if (!updated) {
      return {
        success: false,
        code: 'NO_WISHLIST_FOUND',
        message: 'No active wishlist exists for this participant. A wishlist must be submitted before adding organizer notes.',
      };
    }
    return { success: true, organizerNote: note };
  } catch (err) {
    return { success: false, code: 'DATABASE_ERROR', message: 'Failed to update organizer note.' };
  }
}

// -----------------------------------------------------------------------------
// Test Execution Suite
// -----------------------------------------------------------------------------

let passedCount = 0;
let totalCount = 0;

function runTest(name, fn) {
  totalCount++;
  try {
    fn();
    console.log(`  ✓ [TEST ${totalCount}] ${name}`);
    passedCount++;
  } catch (err) {
    console.error(`  ✗ [FAIL ${totalCount}] ${name}`);
    console.error(`    Error: ${err.message}\n`);
    throw err;
  }
}

console.log('--- SECTION 1: Passphrase Authentication & Fail-Closed Guard ---');

runTest('Reports unconfigured when ORGANIZER_SECRET_PASSPHRASE is undefined', () => {
  const env = { ORGANIZER_SECRET_PASSPHRASE: undefined };
  const res = verifyOrganizerPassphrase('any-passphrase', env);
  assert.strictEqual(res.isConfigured, false);
  assert.strictEqual(res.isValid, false);
});

runTest('Reports unconfigured when ORGANIZER_SECRET_PASSPHRASE is empty or whitespace', () => {
  const env = { ORGANIZER_SECRET_PASSPHRASE: '   ' };
  const res = verifyOrganizerPassphrase('secret', env);
  assert.strictEqual(res.isConfigured, false);
  assert.strictEqual(res.isValid, false);
});

runTest('Reports unconfigured when ORGANIZER_SECRET_PASSPHRASE contains default placeholder', () => {
  const env = { ORGANIZER_SECRET_PASSPHRASE: 'your-organizer-secret-passphrase' };
  const res = verifyOrganizerPassphrase('your-organizer-secret-passphrase', env);
  assert.strictEqual(res.isConfigured, false);
  assert.strictEqual(res.isValid, false);
});

runTest('Rejects incorrect passphrase against configured secret', () => {
  const env = { ORGANIZER_SECRET_PASSPHRASE: 'FamilyMonitoOrganizers2026Secret!' };
  const res1 = verifyOrganizerPassphrase('wrong-password', env);
  assert.strictEqual(res1.isConfigured, true);
  assert.strictEqual(res1.isValid, false);

  const res2 = verifyOrganizerPassphrase('', env);
  assert.strictEqual(res2.isConfigured, true);
  assert.strictEqual(res2.isValid, false);

  const res3 = verifyOrganizerPassphrase(null, env);
  assert.strictEqual(res3.isConfigured, true);
  assert.strictEqual(res3.isValid, false);
});

runTest('Accepts correct passphrase and handles whitespace safely', () => {
  const env = { ORGANIZER_SECRET_PASSPHRASE: 'FamilyMonitoOrganizers2026Secret!' };
  const res1 = verifyOrganizerPassphrase('FamilyMonitoOrganizers2026Secret!', env);
  assert.strictEqual(res1.isConfigured, true);
  assert.strictEqual(res1.isValid, true);

  // Trimming check
  const res2 = verifyOrganizerPassphrase('  FamilyMonitoOrganizers2026Secret!  ', env);
  assert.strictEqual(res2.isConfigured, true);
  assert.strictEqual(res2.isValid, true);
});

runTest('Accepts fallback variable name ORGANIZER_PASSPHRASE when primary is absent', () => {
  const env = { ORGANIZER_PASSPHRASE: 'MyFallbackPassphrase2026!' };
  const res = verifyOrganizerPassphrase('MyFallbackPassphrase2026!', env);
  assert.strictEqual(res.isConfigured, true);
  assert.strictEqual(res.isValid, true);
});

runTest('Strips wrapping quotes if pasted with quotes in Vercel UI', () => {
  // Common error: user copies "secret" from .env into Vercel UI with literal double or single quotes
  const envDoubleQuotes = { ORGANIZER_SECRET_PASSPHRASE: '"QuotedSecret2026!"' };
  const res1 = verifyOrganizerPassphrase('QuotedSecret2026!', envDoubleQuotes);
  assert.strictEqual(res1.isConfigured, true);
  assert.strictEqual(res1.isValid, true);

  const envSingleQuotes = { ORGANIZER_SECRET_PASSPHRASE: "'SingleQuotedSecret2026!'" };
  const res2 = verifyOrganizerPassphrase('SingleQuotedSecret2026!', envSingleQuotes);
  assert.strictEqual(res2.isConfigured, true);
  assert.strictEqual(res2.isValid, true);
});

runTest('Preserves legitimate passphrase that deliberately begins and ends with quotes (exact match)', () => {
  const envWithIntentionalQuotes = { ORGANIZER_SECRET_PASSPHRASE: '"LegitimatePassphraseWithQuotes"' };
  // User enters exact passphrase with quotes: matches immediately via primary exact check
  const res = verifyOrganizerPassphrase('"LegitimatePassphraseWithQuotes"', envWithIntentionalQuotes);
  assert.strictEqual(res.isConfigured, true);
  assert.strictEqual(res.isValid, true);
});

console.log('\n--- SECTION 2: Cryptographic Session Token Generation & Verification ---');

const VALID_ENV = {
  ORGANIZER_SECRET_PASSPHRASE: 'SecretPassphrase2026',
  ORGANIZER_SESSION_SECRET: 'super-long-cryptographically-secure-random-signing-secret-value-32-chars-min',
};

runTest('Fails token creation if ORGANIZER_SESSION_SECRET is unconfigured or placeholder', () => {
  const envNoSecret = { ORGANIZER_SESSION_SECRET: undefined };
  assert.strictEqual(createOrganizerSessionToken(envNoSecret), null);

  const envPlaceholder = { ORGANIZER_SESSION_SECRET: 'your-session-signing-secret-minimum-32-chars' };
  assert.strictEqual(createOrganizerSessionToken(envPlaceholder), null);

  const envTooShort = { ORGANIZER_SESSION_SECRET: 'short-secret-under-32-chars' };
  assert.strictEqual(createOrganizerSessionToken(envTooShort), null);
});

runTest('Accepts fallback ORGANIZER_SESSION_KEY when ORGANIZER_SESSION_SECRET is omitted', () => {
  const envWithFallbackKey = {
    ORGANIZER_SESSION_KEY: 'fallback-session-key-random-cryptographic-minimum-32-chars!',
  };
  const token = createOrganizerSessionToken(envWithFallbackKey);
  assert.ok(token, 'Token should be generated with fallback ORGANIZER_SESSION_KEY');
});

runTest('Rejects generic ambient SESSION_SECRET to prevent unintended secret capture', () => {
  const envAmbient = {
    SESSION_SECRET: 'ambient-session-key-from-another-package-32-chars-min!',
  };
  const token = createOrganizerSessionToken(envAmbient);
  assert.strictEqual(token, null, 'Generic SESSION_SECRET should not be accepted');
});

runTest('Issues valid v1 token with HMAC-SHA256 signature, 4h expiry, and unique nonce', () => {
  const token1 = createOrganizerSessionToken(VALID_ENV);
  const token2 = createOrganizerSessionToken(VALID_ENV);

  assert.ok(token1, 'Token 1 should be generated');
  assert.ok(token2, 'Token 2 should be generated');
  assert.notStrictEqual(token1, token2, 'Nonces must ensure distinct tokens');

  const verification = verifyOrganizerSessionToken(token1, VALID_ENV);
  assert.strictEqual(verification.isValid, true);
  assert.strictEqual(verification.payload.role, 'organizer');
  assert.ok(verification.payload.exp > verification.payload.iat);
  assert.strictEqual(verification.payload.exp - verification.payload.iat, SESSION_DURATION_SECONDS);
});

console.log('\n--- SECTION 3: Tampering, Expiry, and Session Verification Edge Cases ---');

runTest('Detects and rejects tampered signature', () => {
  const token = createOrganizerSessionToken(VALID_ENV);
  const parts = token.split('.');
  // Flip first character of signature
  const tamperedSig = (parts[2][0] === 'a' ? 'b' : 'a') + parts[2].slice(1);
  const tamperedToken = `${parts[0]}.${parts[1]}.${tamperedSig}`;

  const result = verifyOrganizerSessionToken(tamperedToken, VALID_ENV);
  assert.strictEqual(result.isValid, false);
  assert.strictEqual(result.reason, 'tampered_signature');
});

runTest('Detects and rejects tampered payload (e.g. attacker changing role or expiry)', () => {
  const token = createOrganizerSessionToken(VALID_ENV);
  const parts = token.split('.');

  // Decode payload, modify exp, re-encode
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  payload.exp += 100000;
  const tamperedPayloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const tamperedToken = `${parts[0]}.${tamperedPayloadB64}.${parts[2]}`;

  const result = verifyOrganizerSessionToken(tamperedToken, VALID_ENV);
  assert.strictEqual(result.isValid, false);
  assert.strictEqual(result.reason, 'tampered_signature');
});

runTest('Rejects expired session tokens', () => {
  const pastTime = Math.floor(Date.now() / 1000) - (SESSION_DURATION_SECONDS + 300);
  const expiredToken = createOrganizerSessionToken(VALID_ENV, pastTime); // issued in the past, expired
  const result = verifyOrganizerSessionToken(expiredToken, VALID_ENV);

  assert.strictEqual(result.isValid, false);
  assert.strictEqual(result.reason, 'expired_session');
});

runTest('Rejects missing or malformed tokens', () => {
  assert.strictEqual(verifyOrganizerSessionToken(undefined, VALID_ENV).reason, 'missing_session');
  assert.strictEqual(verifyOrganizerSessionToken('', VALID_ENV).reason, 'missing_session');
  assert.strictEqual(verifyOrganizerSessionToken('not-a-token', VALID_ENV).reason, 'invalid_format');
  assert.strictEqual(verifyOrganizerSessionToken('v2.bad.sig', VALID_ENV).reason, 'invalid_format');
});

console.log('\n--- SECTION 4: Protected Operations & Authorization Boundaries ---');

// Setup mock database
class MockPostgres {
  constructor() {
    this.fulfillments = new Map();
    this.organizerNotes = new Map();
  }

  getAuditRecords() {
    return [
      {
        participantId: 'p-ryan',
        name: 'Lebbeus Ryan Santos',
        groupId: 'mandaluyong',
        groupName: 'Mandaluyong Family',
        wishlist: {
          id: 'w-ryan',
          giftName: 'Mechanical Keyboard Switch Puller',
          unitPrice: 500,
          quantity: 1,
          totalCost: 500,
          excess: 0,
          organizerNote: this.organizerNotes.get('p-ryan') || undefined,
          status: 'approved',
        },
        fulfillment: this.fulfillments.get('p-ryan') || { grantedOnTheDay: null, pickedBy: '' },
      },
    ];
  }

  upsertFulfillment(record) {
    this.fulfillments.set(record.participant_id, {
      grantedOnTheDay: record.granted_on_the_day,
      pickedBy: record.picked_by,
      notes: record.notes,
    });
    return this.fulfillments.get(record.participant_id);
  }

  updateOrganizerNote(participantId, note) {
    const hasWishlist = this.getAuditRecords().some(r => r.participantId === participantId && r.wishlist);
    if (!hasWishlist) {
      return false;
    }
    this.organizerNotes.set(participantId, note);
    return true;
  }
}

const mockDb = new MockPostgres();

runTest('Blocks unauthorized attempt to read confidential audit data', () => {
  const unauthorizedSession = { isAuthorized: false, reason: 'missing_session' };
  const res = simulateGetOrganizerAuditData(unauthorizedSession, true, mockDb);
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.code, 'UNAUTHORIZED');
});

runTest('Blocks unauthorized attempt to update fulfillment', () => {
  const unauthorizedSession = { isAuthorized: false, reason: 'expired_session' };
  const res = simulateUpdateFulfillment(unauthorizedSession, {
    participantId: 'p-ryan',
    grantedOnTheDay: true,
  }, true, mockDb);
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.code, 'UNAUTHORIZED');
});

runTest('Blocks unauthorized attempt to save organizer notes', () => {
  const unauthorizedSession = { isAuthorized: false, reason: 'tampered_signature' };
  const res = simulateSaveOrganizerNote(unauthorizedSession, {
    participantId: 'p-ryan',
    note: 'Secret note',
  }, true, mockDb);
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.code, 'UNAUTHORIZED');
});

runTest('Allows authorized read of confidential audit data', () => {
  const authorizedSession = { isAuthorized: true, payload: { role: 'organizer' } };
  const res = simulateGetOrganizerAuditData(authorizedSession, true, mockDb);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.records.length, 1);
  assert.strictEqual(res.records[0].name, 'Lebbeus Ryan Santos');
});

runTest('Allows authorized update of fulfillment record and validates fields', () => {
  const authorizedSession = { isAuthorized: true, payload: { role: 'organizer' } };
  const res = simulateUpdateFulfillment(authorizedSession, {
    participantId: 'p-ryan',
    grantedOnTheDay: true,
    pickedBy: 'Aries Santos',
    notes: 'Handed over during Christmas lunch',
  }, true, mockDb);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.fulfillment.grantedOnTheDay, true);
  assert.strictEqual(res.fulfillment.pickedBy, 'Aries Santos');

  // Verify state in DB
  const auditRes = simulateGetOrganizerAuditData(authorizedSession, true, mockDb);
  assert.strictEqual(auditRes.records[0].fulfillment.grantedOnTheDay, true);
  assert.strictEqual(auditRes.records[0].fulfillment.pickedBy, 'Aries Santos');
});

runTest('Allows authorized save and clearing of organizer notes', () => {
  const authorizedSession = { isAuthorized: true, payload: { role: 'organizer' } };

  // Set note
  const resSet = simulateSaveOrganizerNote(authorizedSession, {
    participantId: 'p-ryan',
    note: 'Please verify exact switch type',
  }, true, mockDb);
  assert.strictEqual(resSet.success, true);
  assert.strictEqual(resSet.organizerNote, 'Please verify exact switch type');

  // Verify in audit records
  let auditRes = simulateGetOrganizerAuditData(authorizedSession, true, mockDb);
  assert.strictEqual(auditRes.records[0].wishlist.organizerNote, 'Please verify exact switch type');

  // Clear note
  const resClear = simulateSaveOrganizerNote(authorizedSession, {
    participantId: 'p-ryan',
    note: null,
  }, true, mockDb);
  assert.strictEqual(resClear.success, true);
  assert.strictEqual(resClear.organizerNote, null);

  auditRes = simulateGetOrganizerAuditData(authorizedSession, true, mockDb);
  assert.strictEqual(auditRes.records[0].wishlist.organizerNote, undefined);
});

runTest('Rejects saving organizer note when participant has no wishlist (NO_WISHLIST_FOUND)', () => {
  const authorizedSession = { isAuthorized: true, payload: { role: 'organizer' } };
  // p-aries has no wishlist in mockDb
  const res = simulateSaveOrganizerNote(authorizedSession, {
    participantId: 'p-aries',
    note: 'Note for participant without wishlist',
  }, true, mockDb);
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.code, 'NO_WISHLIST_FOUND');
});

console.log('\n--- SECTION 5: Input Validation & Constraint Testing ---');

runTest('Rejects non-whitelisted participant ID in fulfillment update', () => {
  const authorizedSession = { isAuthorized: true, payload: { role: 'organizer' } };
  const res = simulateUpdateFulfillment(authorizedSession, {
    participantId: 'p-imposter-user',
    grantedOnTheDay: true,
  }, true, mockDb);
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.code, 'VALIDATION_ERROR');
});

runTest('Rejects invalid status data type in fulfillment update', () => {
  const authorizedSession = { isAuthorized: true, payload: { role: 'organizer' } };
  const res = simulateUpdateFulfillment(authorizedSession, {
    participantId: 'p-ryan',
    grantedOnTheDay: 'yes', // invalid, must be boolean or null
  }, true, mockDb);
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.code, 'VALIDATION_ERROR');
});

runTest('Rejects oversized donor name (>100 characters)', () => {
  const authorizedSession = { isAuthorized: true, payload: { role: 'organizer' } };
  const res = simulateUpdateFulfillment(authorizedSession, {
    participantId: 'p-ryan',
    grantedOnTheDay: true,
    pickedBy: 'A'.repeat(101),
  }, true, mockDb);
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.code, 'VALIDATION_ERROR');
});

runTest('Rejects oversized organizer note (>500 characters)', () => {
  const authorizedSession = { isAuthorized: true, payload: { role: 'organizer' } };
  const res = simulateSaveOrganizerNote(authorizedSession, {
    participantId: 'p-ryan',
    note: 'N'.repeat(501),
  }, true, mockDb);
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.code, 'VALIDATION_ERROR');
});

console.log('\n--- SECTION 6: Unconfigured & Database Error Handling ---');

runTest('Returns UNCONFIGURED when database credentials are not present', () => {
  const authorizedSession = { isAuthorized: true, payload: { role: 'organizer' } };
  const res = simulateGetOrganizerAuditData(authorizedSession, false, mockDb);
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.code, 'UNCONFIGURED');
});

runTest('Handles unexpected database failure gracefully with DATABASE_ERROR', () => {
  const authorizedSession = { isAuthorized: true, payload: { role: 'organizer' } };
  const brokenDb = {
    getAuditRecords() {
      throw new Error('Connection terminated unexpectedly');
    },
  };
  const res = simulateGetOrganizerAuditData(authorizedSession, true, brokenDb);
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.code, 'DATABASE_ERROR');
});

console.log('\n--- SECTION 7: Modern Supabase API Key Resolution & Precedence ---');

function resolveClientKey(env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isConfigured = Boolean(
    url &&
      key &&
      !url.includes('your-project-id') &&
      !key.includes('your-publishable-key') &&
      !key.includes('your-anon-public-key')
  );
  return { isConfigured, resolvedKey: isConfigured ? key : null };
}

function resolveServerKey(env) {
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  const isConfigured = Boolean(
    url &&
      key &&
      !url.includes('your-project-id') &&
      !key.includes('your-secret-key') &&
      !key.includes('your-service-role-secret-key')
  );
  return { isConfigured, resolvedKey: isConfigured ? key : null };
}

runTest('Client: Modern publishable key takes precedence over legacy anon key', () => {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_modern_key_123',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'legacy_anon_key_456',
  };
  const res = resolveClientKey(env);
  assert.strictEqual(res.isConfigured, true);
  assert.strictEqual(res.resolvedKey, 'sb_publishable_modern_key_123');
});

runTest('Client: Falls back to legacy anon key when modern publishable key is omitted', () => {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'legacy_anon_key_456',
  };
  const res = resolveClientKey(env);
  assert.strictEqual(res.isConfigured, true);
  assert.strictEqual(res.resolvedKey, 'legacy_anon_key_456');
});

runTest('Client: Rejects unconfigured or placeholder publishable keys', () => {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'your-publishable-key',
  };
  const res = resolveClientKey(env);
  assert.strictEqual(res.isConfigured, false);
});

runTest('Server: Modern secret key takes precedence over legacy service-role key', () => {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SECRET_KEY: 'sb_secret_modern_key_789',
    SUPABASE_SERVICE_ROLE_KEY: 'legacy_service_role_key_012',
  };
  const res = resolveServerKey(env);
  assert.strictEqual(res.isConfigured, true);
  assert.strictEqual(res.resolvedKey, 'sb_secret_modern_key_789');
});

runTest('Server: Falls back to legacy service-role key when modern secret key is omitted', () => {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'legacy_service_role_key_012',
  };
  const res = resolveServerKey(env);
  assert.strictEqual(res.isConfigured, true);
  assert.strictEqual(res.resolvedKey, 'legacy_service_role_key_012');
});

runTest('Server: Rejects placeholder secret keys and placeholder URLs', () => {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://your-project-id.supabase.co',
    SUPABASE_SECRET_KEY: 'your-secret-key',
  };
  const res = resolveServerKey(env);
  assert.strictEqual(res.isConfigured, false);
});

console.log('\n================================================================');
console.log(`Step 2D Test Suite Results: ${passedCount} of ${totalCount} tests passed.`);
console.log('All organizer authentication, authorization, and key tests succeeded!');
console.log('================================================================\n');
