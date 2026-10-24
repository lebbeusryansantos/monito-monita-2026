/**
 * General Preference Utilities for Monito Monita 2026.
 *
 * Explicit helper to recognize general preference gift items like "Kahit ano" or "Surprise".
 * Matches:
 * - isSurprise toggle === true
 * - Case-insensitive exact or prefix matches for Filipino/English general preference terms:
 *   "kahit ano", "surprise", "bahala na"
 * Does NOT match specific gift items (e.g. "Toy car", "Surprise Egg Toy", "Shirt").
 */
export function isGeneralPreference(
  giftName?: string | null,
  isSurprise?: boolean
): boolean {
  if (isSurprise === true) {
    return true;
  }
  if (!giftName || typeof giftName !== 'string') {
    return false;
  }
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

/**
 * Normalizes optional/required text fields.
 * If the user inputs "N/A" (or common variations such as "n/a", "NA", "None", "-"),
 * it is accepted without validation error and normalized to null for database storage.
 * Non-empty custom user content is preserved.
 */
export function normalizeOptionalText(value: string | undefined | null): string | null {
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
