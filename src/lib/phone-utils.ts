/**
 * Bangladesh local mobile numbers are stored as 01XXXXXXXXX.
 * +880 and 880 prefixes are accepted on input and converted at this boundary.
 * International numbers are rejected.
 */

export interface PhoneValidationResult {
  isValid: boolean;
  normalized: string;
  formatted: string;
  error?: string;
  carrier?: string;
}

const BD_OPERATORS: Record<string, string> = {
  '013': 'Grameenphone',
  '014': 'Banglalink',
  '015': 'Teletalk',
  '016': 'Circle',
  '017': 'Grameenphone',
  '018': 'Robi Axiata',
  '019': 'Banglalink',
};

const DUMMY_SUBSCRIBERS = new Set([
  '12345678',
  '87654321',
  '01234567',
  '76543210',
  '12121212',
  '01010101',
  '12312312',
]);

export function isDummyPhoneNumber(compact11: string): boolean {
  if (compact11.length !== 11) return true;
  const subscriber = compact11.slice(3); // 8 digits

  // 5 or more consecutive identical digits anywhere in the 11 digits (e.g. 00000, 11111)
  if (/(\d)\1{4,}/.test(compact11)) return true;

  // Subscriber starts with 00 (e.g. 01700...) - invalid in BD national numbering plan
  if (/^00/.test(subscriber)) return true;

  // Repeated 2-digit patterns in the 8-digit subscriber part (e.g. 12121212, 01010101)
  if (/^(\d{2})\1{3}$/.test(subscriber)) return true;

  // Common sequential dummy numbers
  if (DUMMY_SUBSCRIBERS.has(subscriber)) return true;

  return false;
}

export function normalizePhoneNumber(rawPhone: string): PhoneValidationResult {
  if (!rawPhone || !rawPhone.trim()) {
    return {
      isValid: false,
      normalized: '',
      formatted: '',
      error: 'Phone number is required.',
    };
  }

  let compact = rawPhone.trim().replace(/[\s\-().]/g, '');
  if (compact.startsWith('+880')) compact = `0${compact.slice(4)}`;
  else if (compact.startsWith('880')) compact = `0${compact.slice(3)}`;
  else if (compact.startsWith('+88') && /^(\+88)1[3-9]\d{8}$/.test(compact)) compact = `0${compact.slice(3)}`;
  else if (/^1[3-9]\d{8}$/.test(compact)) compact = `0${compact}`;

  if (/^01[3-9]\d{8}$/.test(compact)) {
    if (isDummyPhoneNumber(compact)) {
      return {
        isValid: false,
        normalized: '',
        formatted: compact,
        error: 'Please enter a valid, active mobile number. Dummy or repetitive numbers (e.g. 01700000000) are not allowed.',
      };
    }

    const prefix = compact.slice(0, 3);
    return {
      isValid: true,
      normalized: compact,
      formatted: `${compact.slice(0, 5)}-${compact.slice(5)}`,
      carrier: BD_OPERATORS[prefix] || 'Mobile operator',
    };
  }

  return {
    isValid: false,
    normalized: '',
    formatted: rawPhone.trim(),
    error: 'Enter a valid Bangladesh mobile number as 01XXXXXXXXX.',
  };
}

export function isValidPhoneNumber(rawPhone: string): boolean {
  return normalizePhoneNumber(rawPhone).isValid;
}

