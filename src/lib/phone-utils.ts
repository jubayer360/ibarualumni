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
  '013': 'Grameenphone (Skitto)',
  '014': 'Banglalink',
  '015': 'Teletalk',
  '016': 'Airtel (Robi)',
  '017': 'Grameenphone',
  '018': 'Robi Axiata',
  '019': 'Banglalink',
};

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

  if (/^01[3-9]\d{8}$/.test(compact)) {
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
    error: 'Enter a Bangladesh mobile number as 01XXXXXXXXX.',
  };
}

export function isValidPhoneNumber(rawPhone: string): boolean {
  return normalizePhoneNumber(rawPhone).isValid;
}
