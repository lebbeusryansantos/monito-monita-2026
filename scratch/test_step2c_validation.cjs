const assert = require('assert');

console.log('--- Step 2C.1: Wishlist Submission Integrity & Concurrency Audit Test ---');

// Official 29 Participants Set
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

// 1. Optional field normalizer
function normalizeOptionalText(value) {
  if (!value || typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const lower = trimmed.toLowerCase();
  const naValues = new Set([
    'n/a',
    'na',
    'n / a',
    'n.a.',
    'none',
    'wala',
    '-',
    '--',
    'nil',
    'not applicable',
  ]);
  if (naValues.has(lower)) {
    return null;
  }
  return trimmed;
}

// 1. Validation & Allowlisting Logic
function validateAndSanitize(input) {
  if (!input.participantId || typeof input.participantId !== 'string') {
    return { isValid: false, error: 'Participant identifier is required.' };
  }
  const cleanId = input.participantId.trim();
  if (!VALID_PARTICIPANT_IDS.has(cleanId)) {
    return { isValid: false, error: 'Invalid participant identifier. You must be on the official 2026 family roster.' };
  }
  if (input.agreedToRules !== true) {
    return { isValid: false, error: 'You must read and agree to the family gift exchange rules before submitting.' };
  }
  if (!input.giftName || typeof input.giftName !== 'string' || !input.giftName.trim()) {
    return { isValid: false, error: 'Gift item name is required.' };
  }
  const trimmedGiftName = input.giftName.trim();
  if (trimmedGiftName.length > 150) {
    return { isValid: false, error: 'Gift item name must be 150 characters or less.' };
  }
  const price = Number(input.unitPrice);
  if (isNaN(price) || !isFinite(price) || price < 0) {
    return { isValid: false, error: 'Unit price must be a valid non-negative number.' };
  }
  if (price > 50000) {
    return { isValid: false, error: 'Unit price exceeds the maximum allowable threshold (₱50,000).' };
  }
  const qty = Number(input.quantity);
  if (isNaN(qty) || !Number.isInteger(qty) || qty < 1) {
    return { isValid: false, error: 'Quantity must be a whole number of at least 1.' };
  }
  if (qty > 100) {
    return { isValid: false, error: 'Quantity cannot exceed 100 units.' };
  }

  // Required Detail Fields
  if (!input.specifications || typeof input.specifications !== 'string' || !input.specifications.trim()) {
    return { isValid: false, error: 'Technical specifications are required. Enter specific details or "N/A" if none.' };
  }
  const rawSpecifications = input.specifications.trim();
  if (rawSpecifications.length > 500) {
    return { isValid: false, error: 'Specifications must be 500 characters or less.' };
  }
  const specifications = normalizeOptionalText(rawSpecifications);

  if (!input.procurementSource || typeof input.procurementSource !== 'string' || !input.procurementSource.trim()) {
    return { isValid: false, error: 'Procurement source is required. Enter a store, link, or "N/A" if none.' };
  }
  const rawProcurementSource = input.procurementSource.trim();
  if (rawProcurementSource.length > 500) {
    return { isValid: false, error: 'Procurement source must be 500 characters or less.' };
  }
  const procurementSource = normalizeOptionalText(rawProcurementSource);

  if (!input.notes || typeof input.notes !== 'string' || !input.notes.trim()) {
    return { isValid: false, error: 'Additional notes for buyer are required. Enter special instructions or "N/A" if none.' };
  }
  const rawNotes = input.notes.trim();
  if (rawNotes.length > 1000) {
    return { isValid: false, error: 'Additional notes must be 1000 characters or less.' };
  }
  const notes = normalizeOptionalText(rawNotes);

  let validatedImageUrl = undefined;
  const rawImageUrl = normalizeOptionalText(input.imageUrl);
  if (rawImageUrl) {
    if (rawImageUrl.length > 1000) {
      return { isValid: false, error: 'Image URL must be 1000 characters or less.' };
    }
    try {
      const parsed = new URL(rawImageUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { isValid: false, error: 'Image URL must use http or https protocol.' };
      }
      validatedImageUrl = rawImageUrl;
    } catch {
      return { isValid: false, error: 'Visual reference image must be a valid web URL (e.g. https://...).' };
    }
  }

  return {
    isValid: true,
    sanitized: {
      participantId: cleanId,
      giftName: trimmedGiftName,
      unitPrice: Math.round(price * 100) / 100,
      quantity: qty,
      isSurprise: Boolean(input.isSurprise),
      specifications: specifications || undefined,
      procurementSource: procurementSource || undefined,
      imageUrl: validatedImageUrl,
      notes: notes || undefined,
    },
  };
}

// 2. Simulated Database Table State for OCC and Race Conditions
class MockDatabase {
  constructor() {
    this.participants = new Map([
      ['p-ryan', { id: 'p-ryan', name: 'Ryan', family_group_id: 'mandaluyong' }],
      ['p-ian', { id: 'p-ian', name: 'Ian', family_group_id: 'laguna' }],
    ]);
    this.wishlists = new Map(); // participant_id -> wishlist row
  }

  getParticipant(id) {
    return this.participants.get(id) || null;
  }

  getWishlist(participantId) {
    return this.wishlists.get(participantId) || null;
  }

  // Atomic INSERT with unique constraint check
  insertWishlist(record) {
    if (this.wishlists.has(record.participant_id)) {
      const err = new Error('duplicate key value violates unique constraint');
      err.code = '23505';
      throw err;
    }
    const row = {
      ...record,
      id: record.id || `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      total_cost: record.unit_price * record.quantity,
      excess: Math.max(0, record.unit_price * record.quantity - 500),
      submitted_at: record.submitted_at || new Date().toISOString(),
    };
    this.wishlists.set(record.participant_id, row);
    return row;
  }

  // Atomic conditional UPDATE matching BOTH participant_id AND expected id (OCC)
  updateWishlist(participantId, expectedId, updateData) {
    const current = this.wishlists.get(participantId);
    if (!current || current.id !== expectedId) {
      return null; // 0 rows updated (stale version)
    }
    const updated = {
      ...current,
      ...updateData,
      id: current.id, // ID remains stable
      total_cost: updateData.unit_price * updateData.quantity,
      excess: Math.max(0, updateData.unit_price * updateData.quantity - 500),
      submitted_at: updateData.submitted_at || new Date().toISOString(),
    };
    this.wishlists.set(participantId, updated);
    return updated;
  }
}

// Mirror of the Step 2C.1 Server Action execution logic
async function executeSubmitWishlist(input, db, isConfigured = true) {
  // Step 1: Validate payload
  const validation = validateAndSanitize(input);
  if (!validation.isValid) {
    return { success: false, code: 'VALIDATION_ERROR', message: validation.error };
  }
  const { sanitized } = validation;

  // Step 2: Config check
  if (!isConfigured) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Database is not configured.',
      isMockFallback: true,
    };
  }

  // Step 3: Authoritative Database Participant Check
  const authorParticipant = db.getParticipant(sanitized.participantId);
  if (!authorParticipant) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: `Participant "${sanitized.participantId}" does not exist in authoritative database.`,
    };
  }

  // Step 4: Check existing wishlist
  const existing = db.getWishlist(sanitized.participantId);

  // Step 5: Branch A - Unconfirmed Initial Submission
  if (input.confirmOverwrite !== true) {
    if (existing) {
      return {
        success: false,
        code: 'REQUIRES_OVERWRITE_CONFIRMATION',
        existingWishlist: existing,
      };
    }

    try {
      const inserted = db.insertWishlist({
        participant_id: sanitized.participantId,
        gift_name: sanitized.giftName,
        unit_price: sanitized.unitPrice,
        quantity: sanitized.quantity,
        is_surprise: sanitized.isSurprise,
        specifications: sanitized.specifications || null,
        procurement_source: sanitized.procurementSource || null,
        image_url: sanitized.imageUrl || null,
        notes: sanitized.notes || null,
      });

      return { success: true, item: inserted, isOverwrite: false };
    } catch (err) {
      if (err.code === '23505') {
        const competing = db.getWishlist(sanitized.participantId);
        return {
          success: false,
          code: 'REQUIRES_OVERWRITE_CONFIRMATION',
          existingWishlist: competing,
        };
      }
      return { success: false, code: 'DATABASE_ERROR', message: err.message };
    }
  }

  // Step 6: Branch B - Confirmed Overwrite with Optimistic Concurrency Control (OCC)
  if (!input.expectedWishlistId) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Missing target wishlist version ID.' };
  }

  const updated = db.updateWishlist(sanitized.participantId, input.expectedWishlistId, {
    gift_name: sanitized.giftName,
    unit_price: sanitized.unitPrice,
    quantity: sanitized.quantity,
    is_surprise: sanitized.isSurprise,
    specifications: sanitized.specifications || null,
    procurement_source: sanitized.procurementSource || null,
    image_url: sanitized.imageUrl || null,
    notes: sanitized.notes || null,
  });

  if (!updated) {
    const latest = db.getWishlist(sanitized.participantId);
    return {
      success: false,
      code: 'STALE_OVERWRITE_ATTEMPT',
      message: 'The wishlist was updated by another submission while you were confirming.',
      latestWishlist: latest,
    };
  }

  return { success: true, item: updated, isOverwrite: true };
}

// ==========================================
// RUN THE COMPREHENSIVE TEST SUITE
// ==========================================

async function runTests() {
  const db = new MockDatabase();

  const baseInput = {
    participantId: 'p-ryan',
    giftName: 'Single Origin Beans',
    unitPrice: 600,
    quantity: 1,
    isSurprise: false,
    specifications: 'Medium Roast',
    procurementSource: 'Yardstick Coffee',
    notes: 'Whole beans please',
    agreedToRules: true,
  };

  // TEST 1: Initial clean submission
  const t1 = await executeSubmitWishlist(baseInput, db);
  assert.strictEqual(t1.success, true);
  assert.strictEqual(t1.isOverwrite, false);
  assert.strictEqual(t1.item.gift_name, 'Single Origin Beans');
  assert.strictEqual(t1.item.total_cost, 600);
  assert.strictEqual(t1.item.excess, 100);
  const initialWishlistId = t1.item.id;
  console.log('PASS 1: Clean initial submission succeeded with native calculated formulas.');

  // TEST 2: Second submission without overwrite confirmation -> HALTS
  const t2 = await executeSubmitWishlist(baseInput, db);
  assert.strictEqual(t2.success, false);
  assert.strictEqual(t2.code, 'REQUIRES_OVERWRITE_CONFIRMATION');
  assert.strictEqual(t2.existingWishlist.id, initialWishlistId);
  console.log('PASS 2: Unconfirmed overwrite correctly halted with existing record summary.');

  // TEST 3: Stale overwrite attempt (Simulating concurrent update in interim)
  // Someone else updates the record first:
  db.updateWishlist('p-ryan', initialWishlistId, {
    gift_name: 'Aeropress Coffee Maker',
    unit_price: 2500,
    quantity: 1,
  });
  // Now our user submits with the OLD expectedWishlistId that has since changed:
  const staleId = 'old-stale-id-999';
  const t3 = await executeSubmitWishlist(
    { ...baseInput, confirmOverwrite: true, expectedWishlistId: staleId },
    db
  );
  assert.strictEqual(t3.success, false);
  assert.strictEqual(t3.code, 'STALE_OVERWRITE_ATTEMPT');
  assert(t3.message.includes('updated by another submission'));
  console.log('PASS 3: Stale overwrite attempt detected and rejected via OCC.');

  // TEST 4: Valid Confirmed Overwrite with correct current expectedWishlistId
  const currentWishlist = db.getWishlist('p-ryan');
  const t4 = await executeSubmitWishlist(
    { ...baseInput, giftName: 'Ceramic Pour Over Dripper', confirmOverwrite: true, expectedWishlistId: currentWishlist.id },
    db
  );
  assert.strictEqual(t4.success, true);
  assert.strictEqual(t4.isOverwrite, true);
  assert.strictEqual(t4.item.gift_name, 'Ceramic Pour Over Dripper');
  console.log('PASS 4: Confirmed overwrite with matching expectedWishlistId succeeded.');

  // TEST 5: Concurrent Initial Insert Race Condition Handling (Unique constraint 23505)
  // Participant p-ian has no wishlist initially
  const ianInput = {
    participantId: 'p-ian',
    giftName: 'Fleece Blanket',
    unitPrice: 450,
    quantity: 1,
    specifications: 'N/A',
    procurementSource: 'N/A',
    notes: 'N/A',
    agreedToRules: true,
  };
  // Simulate concurrent request that just inserted before our insert:
  db.insertWishlist({ participant_id: 'p-ian', gift_name: 'Competing Mug', unit_price: 300, quantity: 1 });
  // Our request tries to insert without confirmOverwrite:
  const t5 = await executeSubmitWishlist(ianInput, db);
  assert.strictEqual(t5.success, false);
  assert.strictEqual(t5.code, 'REQUIRES_OVERWRITE_CONFIRMATION');
  assert.strictEqual(t5.existingWishlist.gift_name, 'Competing Mug');
  console.log('PASS 5: Concurrent initial insert race condition safely converted to overwrite prompt.');

  // TEST 6: Authoritative Database Participant Check (Reject valid format but missing in DB)
  const unknownDbParticipant = {
    participantId: 'p-lorenz', // valid format in roster Set, but removed from mock DB to simulate deleted row
    giftName: 'Book',
    unitPrice: 400,
    quantity: 1,
    specifications: 'N/A',
    procurementSource: 'N/A',
    notes: 'N/A',
    agreedToRules: true,
  };
  const t6 = await executeSubmitWishlist(unknownDbParticipant, db);
  assert.strictEqual(t6.success, false);
  assert.strictEqual(t6.code, 'VALIDATION_ERROR');
  assert(t6.message.includes('authoritative database'));
  console.log('PASS 6: Rejects participant not found in authoritative database table.');

  // TEST 7: Missing Supabase Configuration Handling
  const t7 = await executeSubmitWishlist(baseInput, db, false);
  assert.strictEqual(t7.success, false);
  assert.strictEqual(t7.code, 'UNCONFIGURED');
  assert.strictEqual(t7.isMockFallback, true);
  console.log('PASS 7: Missing database configuration cleanly returns UNCONFIGURED with mock fallback.');

  // TEST 8: Forbidden Fields Stripping Check
  const dirtyInput = {
    ...baseInput,
    organizer_note: 'Malicious note injection',
    status: 'draft',
    fulfillment: { grantedOnTheDay: true },
    total_cost: 1,
    excess: 0,
  };
  const sanitizedRes = validateAndSanitize(dirtyInput);
  assert.strictEqual(sanitizedRes.sanitized.organizer_note, undefined);
  assert.strictEqual(sanitizedRes.sanitized.status, undefined);
  assert.strictEqual(sanitizedRes.sanitized.fulfillment, undefined);
  assert.strictEqual(sanitizedRes.sanitized.total_cost, undefined);
  assert.strictEqual(sanitizedRes.sanitized.excess, undefined);
  console.log('PASS 8: Forbidden client fields strictly stripped by allowlist.');

  // TEST 9: "N/A" Normalization for Optional Fields
  const naInput = {
    ...baseInput,
    specifications: 'N/A',
    procurementSource: 'n/a',
    notes: 'None',
    imageUrl: 'NA',
  };
  const naRes = validateAndSanitize(naInput);
  assert.strictEqual(naRes.isValid, true);
  assert.strictEqual(naRes.sanitized.specifications, undefined);
  assert.strictEqual(naRes.sanitized.procurementSource, undefined);
  assert.strictEqual(naRes.sanitized.notes, undefined);
  assert.strictEqual(naRes.sanitized.imageUrl, undefined);
  console.log('PASS 9: "N/A" (and variations) correctly normalized to null/undefined for optional fields.');

  // TEST 10: Preserving Valid Details in Optional Fields
  const filledInput = {
    ...baseInput,
    specifications: 'Size: XL, Color: Navy Blue',
    procurementSource: 'Shopee Official Store',
    notes: 'Please no synthetic fabrics',
  };
  const filledRes = validateAndSanitize(filledInput);
  assert.strictEqual(filledRes.isValid, true);
  assert.strictEqual(filledRes.sanitized.specifications, 'Size: XL, Color: Navy Blue');
  assert.strictEqual(filledRes.sanitized.procurementSource, 'Shopee Official Store');
  assert.strictEqual(filledRes.sanitized.notes, 'Please no synthetic fabrics');
  assert.strictEqual(filledRes.sanitized.imageUrl, undefined);
  console.log('PASS 10: Valid optional details preserved when provided.');

  // TEST 11: Required Fields Integrity
  const missingName = validateAndSanitize({ ...baseInput, giftName: '   ' });
  assert.strictEqual(missingName.isValid, false);

  const missingPrice = validateAndSanitize({ ...baseInput, unitPrice: -10 });
  assert.strictEqual(missingPrice.isValid, false);

  const missingAgreement = validateAndSanitize({ ...baseInput, agreedToRules: false });
  assert.strictEqual(missingAgreement.isValid, false);

  const missingSpecs = validateAndSanitize({ ...baseInput, specifications: '   ' });
  assert.strictEqual(missingSpecs.isValid, false);

  const missingSource = validateAndSanitize({ ...baseInput, procurementSource: '' });
  assert.strictEqual(missingSource.isValid, false);

  const missingNotes = validateAndSanitize({ ...baseInput, notes: '  \n  ' });
  assert.strictEqual(missingNotes.isValid, false);
  console.log('PASS 11: Required field validation (gift name, price, quantity, rules agreement, specifications, procurementSource, notes) strictly preserved.');

  console.log('ALL STEP 2C.1 AUDIT TESTS PASSED SUCCESSFULLY.');
}

runTests();
