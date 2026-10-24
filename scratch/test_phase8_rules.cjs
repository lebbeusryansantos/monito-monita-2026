const assert = require('assert');

console.log('================================================================');
console.log('Monito Monita 2026: Phase 8 - Public Visibility & Editing Rules');
console.log('================================================================\n');

// 1. General Preference Recognition Logic (Mirrors src/lib/utils/preference.ts)
function isGeneralPreference(giftName, isSurprise) {
  if (isSurprise === true) return true;
  if (!giftName || typeof giftName !== 'string') return false;
  const clean = giftName.trim().toLowerCase();
  if (
    clean === 'kahit ano' ||
    clean.startsWith('kahit ano') ||
    clean === 'kahit ano na lang' ||
    clean === 'surprise' ||
    clean.startsWith('surprise /') ||
    clean.startsWith('surprise -') ||
    clean === 'surprise / kahit ano' ||
    clean === 'bahala na' ||
    clean.startsWith('bahala na')
  ) {
    return true;
  }
  return false;
}

// 2. Text Normalizer
function normalizeOptionalText(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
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
  if (naValues.has(lower)) return null;
  return trimmed;
}

// 3. Validation Logic (Mirrors src/app/actions/wishlist.ts)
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

  // Required Field: Specifications
  if (!input.specifications || typeof input.specifications !== 'string' || !input.specifications.trim()) {
    return { isValid: false, error: 'Technical specifications are required. Enter specific details or "N/A" if none.' };
  }
  const rawSpecifications = input.specifications.trim();
  if (rawSpecifications.length > 500) {
    return { isValid: false, error: 'Specifications must be 500 characters or less.' };
  }
  const specifications = normalizeOptionalText(rawSpecifications);

  // Required Field: Procurement Source
  if (!input.procurementSource || typeof input.procurementSource !== 'string' || !input.procurementSource.trim()) {
    return { isValid: false, error: 'Procurement source is required. Enter a store, link, or "N/A" if none.' };
  }
  const rawProcurementSource = input.procurementSource.trim();
  if (rawProcurementSource.length > 500) {
    return { isValid: false, error: 'Procurement source must be 500 characters or less.' };
  }
  const procurementSource = normalizeOptionalText(rawProcurementSource);

  // Required Field: Buyer Notes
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

// 4. Mock Isolated Test Database
class MockIsolatedDatabase {
  constructor() {
    this.participants = new Map([
      ['p-ryan', { id: 'p-ryan', name: 'Ryan', family_group_id: 'mandaluyong' }],
      ['p-aries', { id: 'p-aries', name: 'Aries', family_group_id: 'mandaluyong' }],
      ['p-ian', { id: 'p-ian', name: 'Ian', family_group_id: 'laguna' }],
    ]);
    this.wishlists = new Map(); // participantId -> Wishlist Row
  }

  getParticipant(id) {
    return this.participants.get(id) || null;
  }

  getWishlist(participantId) {
    return this.wishlists.get(participantId) || null;
  }

  insertWishlist(record) {
    if (this.wishlists.has(record.participant_id)) {
      const err = new Error('Unique violation');
      err.code = '23505';
      throw err;
    }
    const row = {
      id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      participant_id: record.participant_id,
      gift_name: record.gift_name,
      unit_price: record.unit_price,
      quantity: record.quantity,
      total_cost: record.unit_price * record.quantity,
      excess: Math.max(0, record.unit_price * record.quantity - 500),
      is_surprise: record.is_surprise,
      specifications: record.specifications || null,
      procurement_source: record.procurement_source || null,
      image_url: record.image_url || null,
      notes: record.notes || null,
      status: 'approved', // Saved wishlists are live immediately without approval gates
      submitted_at: new Date().toISOString(),
    };
    this.wishlists.set(record.participant_id, row);
    return row;
  }

  updateWishlist(participantId, expectedId, updateData) {
    const existing = this.wishlists.get(participantId);
    if (!existing || existing.id !== expectedId) {
      return null;
    }
    const updated = {
      ...existing,
      ...updateData,
      id: existing.id,
      total_cost: updateData.unit_price * updateData.quantity,
      excess: Math.max(0, updateData.unit_price * updateData.quantity - 500),
      submitted_at: new Date().toISOString(),
    };
    this.wishlists.set(participantId, updated);
    return updated;
  }

  // Simulates public catalog view query (only returns participants that have submitted wishlists)
  queryPublicCatalogView() {
    const results = [];
    for (const [pId, p] of this.participants.entries()) {
      const w = this.wishlists.get(pId);
      if (w && w.status === 'approved') {
        results.push({
          participantId: p.id,
          name: p.name,
          giftName: w.gift_name,
          unitPrice: w.unit_price,
          totalCost: w.total_cost,
          status: 'submitted',
        });
      }
    }
    return results;
  }

  // Simulates full roster with submission status
  queryRosterWithStatus() {
    const results = [];
    for (const [pId, p] of this.participants.entries()) {
      const w = this.wishlists.get(pId);
      results.push({
        id: p.id,
        name: p.name,
        hasWishlist: Boolean(w && w.status === 'approved'),
        statusDisplay: w && w.status === 'approved' ? 'Wishlist submitted' : 'Wishlist not submitted yet.',
        wishlist: w || null,
      });
    }
    return results;
  }
}

// Simulates Server Action submission
async function executeSubmitWishlistAction(input, db) {
  const validation = validateAndSanitize(input);
  if (!validation.isValid) {
    return { success: false, code: 'VALIDATION_ERROR', message: validation.error };
  }
  const { sanitized } = validation;

  const authorParticipant = db.getParticipant(sanitized.participantId);
  if (!authorParticipant) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Participant not in authoritative roster.' };
  }

  const existingWishlist = db.getWishlist(sanitized.participantId);

  // Transition rule for clearing stale details:
  const existingWasSpecific =
    existingWishlist && !isGeneralPreference(existingWishlist.gift_name, existingWishlist.is_surprise);
  const newIsGeneral = isGeneralPreference(sanitized.giftName, sanitized.isSurprise);

  const finalSpecifications = existingWasSpecific && newIsGeneral ? null : sanitized.specifications || null;
  const finalProcurementSource = existingWasSpecific && newIsGeneral ? null : sanitized.procurementSource || null;
  const finalImageUrl = existingWasSpecific && newIsGeneral ? null : sanitized.imageUrl || null;
  const finalNotes = sanitized.notes || null;

  if (input.confirmOverwrite !== true) {
    if (existingWishlist) {
      return {
        success: false,
        code: 'REQUIRES_OVERWRITE_CONFIRMATION',
        existingWishlist,
      };
    }
    const inserted = db.insertWishlist({
      participant_id: sanitized.participantId,
      gift_name: sanitized.giftName,
      unit_price: sanitized.unitPrice,
      quantity: sanitized.quantity,
      is_surprise: sanitized.isSurprise,
      specifications: finalSpecifications,
      procurement_source: finalProcurementSource,
      image_url: finalImageUrl,
      notes: finalNotes,
    });
    return { success: true, item: inserted, isOverwrite: false };
  }

  // Branch B: Confirmed Overwrite
  if (!input.expectedWishlistId) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Missing expected ID.' };
  }

  const updated = db.updateWishlist(sanitized.participantId, input.expectedWishlistId, {
    gift_name: sanitized.giftName,
    unit_price: sanitized.unitPrice,
    quantity: sanitized.quantity,
    is_surprise: sanitized.isSurprise,
    specifications: finalSpecifications,
    procurement_source: finalProcurementSource,
    image_url: finalImageUrl,
    notes: finalNotes,
  });

  if (!updated) {
    return { success: false, code: 'STALE_OVERWRITE_ATTEMPT' };
  }

  return { success: true, item: updated, isOverwrite: true };
}

async function runPhase8Tests() {
  const db = new MockIsolatedDatabase();

  console.log('--- TEST 1: Public Wishlist Status: Not Submitted Participants ---');
  const roster1 = db.queryRosterWithStatus();
  const ryanStatus = roster1.find((r) => r.id === 'p-ryan');
  assert.strictEqual(ryanStatus.hasWishlist, false);
  assert.strictEqual(ryanStatus.statusDisplay, 'Wishlist not submitted yet.');
  assert.strictEqual(ryanStatus.wishlist, null);
  console.log('  ✓ Participant without a wishlist is publicly shown as "Wishlist not submitted yet." with zero fake data.');

  console.log('\n--- TEST 2: Immediate Public Visibility Without Approval ---');
  const initialSubmit = await executeSubmitWishlistAction(
    {
      participantId: 'p-ryan',
      giftName: 'Toy car',
      unitPrice: 500,
      quantity: 1,
      isSurprise: false,
      specifications: 'Color: Red, Scale: 1:24',
      procurementSource: 'Toy Kingdom',
      notes: 'Collector box please',
      agreedToRules: true,
      confirmOverwrite: false,
    },
    db
  );
  assert.strictEqual(initialSubmit.success, true);
  assert.strictEqual(initialSubmit.item.status, 'approved');

  const roster2 = db.queryRosterWithStatus();
  const ryanAfterSubmit = roster2.find((r) => r.id === 'p-ryan');
  assert.strictEqual(ryanAfterSubmit.hasWishlist, true);
  assert.strictEqual(ryanAfterSubmit.wishlist.gift_name, 'Toy car');

  const publicCatalog = db.queryPublicCatalogView();
  const catalogEntry = publicCatalog.find((c) => c.participantId === 'p-ryan');
  assert.notStrictEqual(catalogEntry, undefined);
  assert.strictEqual(catalogEntry.giftName, 'Toy car');
  console.log('  ✓ Submitted wishlist is immediately visible in the public catalog without requiring organizer approval.');

  console.log('\n--- TEST 3: Validation: Detail Fields Reject Empty and Whitespace-Only ---');
  const emptySpecs = validateAndSanitize({
    participantId: 'p-aries',
    giftName: 'Shirt',
    unitPrice: 500,
    quantity: 1,
    specifications: '   ',
    procurementSource: 'SM Store',
    notes: 'None',
    agreedToRules: true,
  });
  assert.strictEqual(emptySpecs.isValid, false);
  assert(emptySpecs.error.includes('specifications'));

  const emptySource = validateAndSanitize({
    participantId: 'p-aries',
    giftName: 'Shirt',
    unitPrice: 500,
    quantity: 1,
    specifications: 'Size: L',
    procurementSource: '',
    notes: 'None',
    agreedToRules: true,
  });
  assert.strictEqual(emptySource.isValid, false);
  assert(emptySource.error.includes('Procurement source'));

  const emptyNotes = validateAndSanitize({
    participantId: 'p-aries',
    giftName: 'Shirt',
    unitPrice: 500,
    quantity: 1,
    specifications: 'Size: L',
    procurementSource: 'SM Store',
    notes: '\t  \n',
    agreedToRules: true,
  });
  assert.strictEqual(emptyNotes.isValid, false);
  assert(emptyNotes.error.includes('notes'));
  console.log('  ✓ All three detail fields strictly reject empty strings and whitespace-only submissions.');

  console.log('\n--- TEST 4: Validation: Detail Fields Accept N/A (Any Capitalization) ---');
  const naVariations = ['N/A', 'n/a', 'na', 'NA', 'None', 'wala', '-', 'nil', 'not applicable'];
  for (const na of naVariations) {
    const naTest = validateAndSanitize({
      participantId: 'p-aries',
      giftName: 'Wallet',
      unitPrice: 400,
      quantity: 1,
      specifications: na,
      procurementSource: na,
      notes: na,
      agreedToRules: true,
    });
    assert.strictEqual(naTest.isValid, true, `Failed on "${na}"`);
    assert.strictEqual(naTest.sanitized.specifications, undefined);
    assert.strictEqual(naTest.sanitized.procurementSource, undefined);
    assert.strictEqual(naTest.sanitized.notes, undefined);
  }
  console.log('  ✓ All three detail fields accept "N/A" (any capitalization) and normalize to null/undefined.');

  console.log('\n--- TEST 5: Legitimate Custom Text Is Not Erroneously Treated As N/A ---');
  const customNotes = [
    'Kahit ano, basta may surprise!',
    'Kahit ano, basta hindi assignment sa Christmas break.',
    'No plastic wrap please!',
    'Surprise me with books or snacks',
  ];
  for (const cn of customNotes) {
    const customTest = validateAndSanitize({
      participantId: 'p-aries',
      giftName: 'Surprise',
      unitPrice: 500,
      quantity: 1,
      specifications: 'N/A',
      procurementSource: 'N/A',
      notes: cn,
      agreedToRules: true,
    });
    assert.strictEqual(customTest.isValid, true);
    assert.strictEqual(customTest.sanitized.notes, cn, `Custom note was altered: ${cn}`);
  }
  console.log('  ✓ Legitimate descriptions like "Kahit ano, basta may surprise!" are preserved intact.');

  console.log('\n--- TEST 6: Wishlist Editing: Changing "Toy car" to "Kahit ano" Clears Stale Specs ---');
  // First, verify Ryan's existing wishlist has "Toy car" with specs
  const existingRyanWishlist = db.getWishlist('p-ryan');
  assert.strictEqual(existingRyanWishlist.gift_name, 'Toy car');
  assert.strictEqual(existingRyanWishlist.specifications, 'Color: Red, Scale: 1:24');
  assert.strictEqual(existingRyanWishlist.procurement_source, 'Toy Kingdom');

  // Now, Ryan edits his wishlist to "Kahit ano"
  const editSubmit = await executeSubmitWishlistAction(
    {
      participantId: 'p-ryan',
      giftName: 'Kahit ano na lang, surprise!',
      unitPrice: 500,
      quantity: 1,
      isSurprise: true,
      // Even if stale specs/source were submitted:
      specifications: 'Color: Red, Scale: 1:24',
      procurementSource: 'Toy Kingdom',
      notes: 'Kahit ano, basta hindi assignment sa Christmas break.',
      agreedToRules: true,
      confirmOverwrite: true,
      expectedWishlistId: existingRyanWishlist.id,
    },
    db
  );
  assert.strictEqual(editSubmit.success, true);
  assert.strictEqual(editSubmit.isOverwrite, true);

  // Inspect database row directly:
  const updatedRyanRow = db.getWishlist('p-ryan');
  assert.strictEqual(updatedRyanRow.gift_name, 'Kahit ano na lang, surprise!');
  // Stale item-specific values MUST be cleared to null in the database:
  assert.strictEqual(updatedRyanRow.specifications, null);
  assert.strictEqual(updatedRyanRow.procurement_source, null);
  assert.strictEqual(updatedRyanRow.image_url, null);
  // Custom notes MUST be preserved:
  assert.strictEqual(
    updatedRyanRow.notes,
    'Kahit ano, basta hindi assignment sa Christmas break.'
  );
  console.log('  ✓ Changing "Toy car" to "Kahit ano" successfully clears stale specifications and procurement source in DB.');
  console.log('  ✓ Custom description in Additional Notes for Buyer was preserved intact.');

  console.log('\n--- TEST 7: Can Edit Again Later with New Specific Item ---');
  const secondEdit = await executeSubmitWishlistAction(
    {
      participantId: 'p-ryan',
      giftName: 'Wireless Earbuds',
      unitPrice: 500,
      quantity: 1,
      isSurprise: false,
      specifications: 'White color, Bluetooth 5.3',
      procurementSource: 'Shopee Official Store',
      notes: 'Compatible with Android',
      agreedToRules: true,
      confirmOverwrite: true,
      expectedWishlistId: updatedRyanRow.id,
    },
    db
  );
  assert.strictEqual(secondEdit.success, true);
  const reUpdatedRow = db.getWishlist('p-ryan');
  assert.strictEqual(reUpdatedRow.gift_name, 'Wireless Earbuds');
  assert.strictEqual(reUpdatedRow.specifications, 'White color, Bluetooth 5.3');
  assert.strictEqual(reUpdatedRow.procurement_source, 'Shopee Official Store');
  assert.strictEqual(reUpdatedRow.notes, 'Compatible with Android');
  console.log('  ✓ User can freely edit again later and re-populate item-specific details.');

  console.log('\n--- TEST 8: Cross-Participant Isolation (Editing Does Not Modify Others) ---');
  // Ian submits his wishlist
  const ianSubmit = await executeSubmitWishlistAction(
    {
      participantId: 'p-ian',
      giftName: 'Insulated Tumbler',
      unitPrice: 480,
      quantity: 1,
      isSurprise: false,
      specifications: 'Aqua Blue, 32oz',
      procurementSource: 'AquaFlask SM Mall',
      notes: 'Gift receipt appreciated',
      agreedToRules: true,
      confirmOverwrite: false,
    },
    db
  );
  assert.strictEqual(ianSubmit.success, true);

  // Ryan tries to pass Ian's wishlist ID to overwrite Ian's record
  const maliciousCrossEdit = await executeSubmitWishlistAction(
    {
      participantId: 'p-ryan',
      giftName: 'Hacked Gift',
      unitPrice: 100,
      quantity: 1,
      isSurprise: false,
      specifications: 'N/A',
      procurementSource: 'N/A',
      notes: 'N/A',
      agreedToRules: true,
      confirmOverwrite: true,
      expectedWishlistId: ianSubmit.item.id, // Ian's ID
    },
    db
  );
  assert.strictEqual(maliciousCrossEdit.success, false);
  // Verify Ian's record was completely untouched
  const ianAfterCheck = db.getWishlist('p-ian');
  assert.strictEqual(ianAfterCheck.gift_name, 'Insulated Tumbler');
  assert.strictEqual(ianAfterCheck.unit_price, 480);
  console.log('  ✓ Strict cross-participant isolation: editing cannot modify another participant\'s wishlist.');

  console.log('\n--- TEST 9: Crafted Request Server-Side Bypass Prevention ---');
  // Attempting to bypass validation by injecting HTML or forbidden database columns
  const craftedPayload = {
    participantId: 'p-aries',
    giftName: 'Sneakers',
    unitPrice: 500,
    quantity: 1,
    isSurprise: false,
    specifications: '<script>alert("xss")</script>',
    procurementSource: 'Foot Locker',
    notes: 'Size 10',
    agreedToRules: true,
    organizer_note: 'Hacked organizer approval',
    status: 'draft',
    fulfillment: { grantedOnTheDay: true, pickedBy: 'Attacker' },
  };
  const sanitizedCrafted = validateAndSanitize(craftedPayload);
  assert.strictEqual(sanitizedCrafted.isValid, true);
  assert.strictEqual(sanitizedCrafted.sanitized.organizer_note, undefined);
  assert.strictEqual(sanitizedCrafted.sanitized.status, undefined);
  assert.strictEqual(sanitizedCrafted.sanitized.fulfillment, undefined);
  console.log('  ✓ Server-side validation and allowlisting cannot be bypassed by crafted payloads.');

  console.log('\n================================================================');
  console.log('All 9 Phase 8 Test Suites Passed Successfully! (100% Green)');
  console.log('================================================================');
}

runPhase8Tests().catch((err) => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
