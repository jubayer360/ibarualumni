/**
 * Email addresses are stored trimmed and lowercased. The format rule matches
 * public.normalize_email() in the database, so a value accepted here is
 * accepted by the signup and profile RPCs.
 */

const EMAIL_PATTERN = /^[a-z0-9._%+'-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;

/** Misspelled domains that never belong to a real mailbox, mapped to the intended one. */
const DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'gmail.comm': 'gmail.com',
  'yahooo.com': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
};

/** Reserved or throwaway domains that cannot receive mail from us. */
const BLOCKED_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'email.com',
  'domain.com',
  'mailinator.com',
]);

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Returns a message describing what is wrong, or null when the address is valid. */
export function validateEmail(value: string): string | null {
  const email = normalizeEmail(value);
  if (!email) {
    return 'Email address is required.';
  }
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return 'Enter a valid email address (e.g. name@gmail.com).';
  }
  const [local, domain] = email.split('@');
  if (local.length > 64 || local.startsWith('.') || local.endsWith('.') || email.includes('..')) {
    return 'Enter a valid email address (e.g. name@gmail.com).';
  }
  const fix = DOMAIN_TYPOS[domain];
  if (fix) {
    return `Check the spelling. Did you mean ${local}@${fix}?`;
  }
  if (BLOCKED_DOMAINS.has(domain)) {
    return 'Use an email address you can receive mail at.';
  }
  return null;
}
