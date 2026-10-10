/**
 * Consistent phone number validation and normalization utility
 * Supports standard Bangladesh formats (+880, 01X, etc.) as well as international formats.
 */

export interface PhoneValidationResult {
  isValid: boolean;
  normalized: string; // E.164 canonical e.g. +8801712345678
  formatted: string;  // Readable local e.g. +880 1712-345678
  error?: string;
  carrier?: string;
}

// Bangladesh mobile operators prefixes (013 to 019)
const BD_OPERATORS: Record<string, string> = {
  '013': 'Grameenphone (Skitto)',
  '014': 'Banglalink',
  '015': 'Teletalk',
  '016': 'Airtel (Robi)',
  '017': 'Grameenphone',
  '018': 'Robi Axiata',
  '019': 'Banglalink'
};

export function normalizePhoneNumber(rawPhone: string): PhoneValidationResult {
  if (!rawPhone || !rawPhone.trim()) {
    return {
      isValid: false,
      normalized: '',
      formatted: '',
      error: 'Phone number is required.'
    };
  }

  // Strip all non-digit characters except leading plus
  let cleaned = rawPhone.trim().replace(/[\s\-\(\)\.]/g, '');

  // Handle Bangladesh numbers
  // Format 1: 017XXXXXXXX (11 digits starting with 01)
  // Format 2: 88017XXXXXXXX (13 digits starting with 880)
  // Format 3: +88017XXXXXXXX (14 characters starting with +880)
  if (cleaned.startsWith('+880')) {
    cleaned = cleaned.slice(4); // leaves '17XXXXXXXX'
  } else if (cleaned.startsWith('880')) {
    cleaned = cleaned.slice(3); // leaves '17XXXXXXXX'
  }

  // If it starts with '0', remove the leading '0' to normalize to '1XXXXXXXXX'
  if (cleaned.startsWith('0')) {
    cleaned = cleaned.slice(1);
  }

  // At this point, a valid BD mobile number is exactly 10 digits starting with '1[3-9]'
  if (/^1[3-9]\d{8}$/.test(cleaned)) {
    const prefix = '0' + cleaned.slice(0, 2);
    const carrier = BD_OPERATORS[prefix] || 'Mobile Operator';
    const canonicalE164 = `+880${cleaned}`;
    const formatted = `+880 ${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;

    return {
      isValid: true,
      normalized: canonicalE164,
      formatted,
      carrier
    };
  }

  // Fallback: If it's a general international phone number with '+' and 10 to 15 digits
  const rawWithPlus = rawPhone.trim().replace(/[\s\-\(\)\.]/g, '');
  if (/^\+[1-9]\d{8,14}$/.test(rawWithPlus)) {
    return {
      isValid: true,
      normalized: rawWithPlus,
      formatted: rawWithPlus,
      carrier: 'International'
    };
  }

  return {
    isValid: false,
    normalized: rawPhone.trim(),
    formatted: rawPhone.trim(),
    error: 'Invalid phone format. Please enter an 11-digit Bangladesh mobile number (e.g. 01712345678 or +8801712345678).'
  };
}

export function isValidPhoneNumber(rawPhone: string): boolean {
  return normalizePhoneNumber(rawPhone).isValid;
}
