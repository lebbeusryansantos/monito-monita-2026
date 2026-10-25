/**
 * Shared validation rules for Monito Monita 2026.
 * Progressive Form Validation, Field Constraints, and Normalization.
 */

export const FIELD_LIMITS = {
  GIFT_NAME_MIN: 3,
  GIFT_NAME_MAX: 150,
  SPECIFICATIONS_MIN: 3,
  SPECIFICATIONS_MAX: 300,
  PROCUREMENT_SOURCE_MIN: 3,
  PROCUREMENT_SOURCE_MAX: 300,
  NOTES_MIN: 3,
  NOTES_MAX: 500,
  PRICE_MIN: 1,
  PRICE_MAX: 9999.99,
  QUANTITY_MIN: 1,
  QUANTITY_MAX: 10,
} as const;

const NA_SET = new Set([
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

/**
 * Checks if a string represents an N/A equivalent.
 */
export function isNA(value: string | undefined | null): boolean {
  if (!value || typeof value !== 'string') return false;
  return NA_SET.has(value.trim().toLowerCase());
}

/**
 * Validates a required text field with min/max length and N/A tolerance.
 */
export function validateTextField(
  value: string | undefined | null,
  options: {
    minLength?: number;
    maxLength?: number;
    allowNA?: boolean;
    fieldName?: string;
  } = {}
): { isValid: boolean; error?: string; trimmed: string } {
  const { minLength = 3, maxLength = 300, allowNA = false, fieldName = 'This field' } = options;
  const trimmed = typeof value === 'string' ? value.trim() : '';

  if (!trimmed) {
    return { isValid: false, error: 'Please fill this up.', trimmed: '' };
  }

  // If N/A is allowed and matched, it's valid regardless of length (e.g. "NA")
  if (allowNA && isNA(trimmed)) {
    return { isValid: true, trimmed };
  }

  if (trimmed.length < minLength) {
    return { isValid: false, error: `Enter at least ${minLength} characters.`, trimmed };
  }

  if (trimmed.length > maxLength) {
    return {
      isValid: false,
      error: `${fieldName} must be ${maxLength} characters or less.`,
      trimmed,
    };
  }

  return { isValid: true, trimmed };
}

/**
 * Validates unit price according to Phase 12 fiscal rules:
 * - Minimum: 1
 * - Maximum: 9,999.99
 * - At most 2 decimal places
 * - At most 4 digits before decimal
 * - Rejects 0, negative, NaN, infinity, empty
 */
export function validateUnitPrice(value: number | string | undefined | null): {
  isValid: boolean;
  error?: string;
  parsedNumber: number;
} {
  if (value === '' || value === null || value === undefined) {
    return { isValid: false, error: 'Please fill this up.', parsedNumber: 0 };
  }

  const str = String(value).trim();
  if (!str) {
    return { isValid: false, error: 'Please fill this up.', parsedNumber: 0 };
  }

  // Reject scientific notation, negative signs, non-numeric formats
  if (!/^\d+(\.\d+)?$/.test(str)) {
    return { isValid: false, error: 'Unit price must be a valid positive number.', parsedNumber: 0 };
  }

  const parts = str.split('.');
  if (parts[0].length > 4) {
    return { isValid: false, error: 'Unit price cannot exceed ₱9,999.99.', parsedNumber: 0 };
  }

  if (parts.length === 2 && parts[1].length > 2) {
    return { isValid: false, error: 'Unit price cannot have more than 2 decimal places.', parsedNumber: 0 };
  }

  const num = Number(str);
  if (isNaN(num) || !isFinite(num)) {
    return { isValid: false, error: 'Please enter a valid price amount.', parsedNumber: 0 };
  }

  if (num < FIELD_LIMITS.PRICE_MIN) {
    return { isValid: false, error: 'Unit price must be at least ₱1.00.', parsedNumber: num };
  }

  if (num > FIELD_LIMITS.PRICE_MAX) {
    return { isValid: false, error: 'Unit price cannot exceed ₱9,999.99.', parsedNumber: num };
  }

  return { isValid: true, parsedNumber: num };
}

/**
 * Validates quantity according to Phase 12 rules:
 * - Default: 1
 * - Minimum: 1
 * - Maximum: 10
 * - Whole integers only
 */
export function validateQuantity(value: number | string | undefined | null): {
  isValid: boolean;
  error?: string;
  parsedNumber: number;
} {
  if (value === '' || value === null || value === undefined) {
    return { isValid: false, error: 'Please enter a quantity.', parsedNumber: 0 };
  }

  const str = String(value).trim();
  if (!/^\d+$/.test(str)) {
    return { isValid: false, error: 'Quantity must be a whole integer.', parsedNumber: 0 };
  }

  const num = Number(str);
  if (!Number.isInteger(num)) {
    return { isValid: false, error: 'Quantity must be a whole integer.', parsedNumber: 0 };
  }

  if (num < FIELD_LIMITS.QUANTITY_MIN) {
    return { isValid: false, error: 'Quantity must be at least 1.', parsedNumber: num };
  }

  if (num > FIELD_LIMITS.QUANTITY_MAX) {
    return { isValid: false, error: 'Quantity cannot exceed 10.', parsedNumber: num };
  }

  return { isValid: true, parsedNumber: num };
}
