/**
 * Email addresses are stored trimmed and lowercased. The format and Gmail
 * rules match public.normalize_email() in the database, so a value accepted
 * here is accepted by the signup and profile RPCs.
 */

const EMAIL_PATTERN = /^[a-z0-9._%+'-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;

/** Gmail usernames: letters, numbers and dots, 6-30 characters (before any +tag). */
const GMAIL_USER_PATTERN = /^[a-z0-9.]{6,30}$/;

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

/** Providers most alumni use; a domain one or two letters away from these is almost always a typo. */
const POPULAR_DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com'];

/** Real mail domains that sit close to a popular one and must not be "corrected". */
const KNOWN_DOMAINS = new Set([
  ...POPULAR_DOMAINS,
  'googlemail.com',
  'ymail.com',
  'mail.com',
  'gmx.com',
  'live.com',
  'msn.com',
  'aol.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'yandex.com',
  'zoho.com',
  'hotmail.co.uk',
  'yahoo.co.uk',
  'yahoo.co.in',
  'outlook.in',
]);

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

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    previous = current;
  }
  return previous[b.length];
}

/**
 * The popular domain a mistyped domain was most likely meant to be, if any:
 * a misspelled name ("gnail.com"), a misspelled ".com" ("gmail.cpm") or a
 * stray suffix ("gmail.com.bd"). Real country domains such as yahoo.ca pass.
 */
function suggestDomain(domain: string): string | null {
  if (DOMAIN_TYPOS[domain]) return DOMAIN_TYPOS[domain];
  if (KNOWN_DOMAINS.has(domain)) return null;
  const dot = domain.lastIndexOf('.');
  const name = domain.slice(0, dot);
  const tld = domain.slice(dot + 1);
  for (const popular of POPULAR_DOMAINS) {
    const popularName = popular.slice(0, -'.com'.length);
    if (domain.startsWith(`${popular}.`)) return popular;
    if (tld === 'com' && editDistance(name, popularName) <= 2) return popular;
    if (name === popularName && (editDistance(tld, 'com') <= 1 || [...tld].sort().join('') === 'cmo')) return popular;
  }
  return null;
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
  const fix = suggestDomain(domain);
  if (fix) {
    return `Check the spelling. Did you mean ${local}@${fix}?`;
  }
  if (BLOCKED_DOMAINS.has(domain)) {
    return 'Use an email address you can receive mail at.';
  }
  if ((domain === 'gmail.com' || domain === 'googlemail.com') && !GMAIL_USER_PATTERN.test(local.split('+')[0])) {
    return 'This is not a valid Gmail address. Gmail addresses use only letters, numbers and dots (6-30 characters).';
  }
  return null;
}

const domainChecks = new Map<string, Promise<string | null>>();

async function resolve(name: string, type: 'MX' | 'A'): Promise<{ status: number; answers: string[] }> {
  const response = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, {
    headers: { Accept: 'application/dns-json' },
  });
  if (!response.ok) throw new Error(`DNS lookup failed (${response.status})`);
  const body = await response.json() as { Status: number; Answer?: { type: number; data: string }[] };
  const wanted = type === 'MX' ? 15 : 1;
  return {
    status: body.Status,
    answers: (body.Answer || []).filter((answer) => answer.type === wanted).map((answer) => answer.data),
  };
}

async function lookupDomain(domain: string): Promise<string | null> {
  const unreachable = `${domain} cannot receive email. Check the address after the @.`;
  try {
    const mx = await resolve(domain, 'MX');
    if (mx.status === 3) return unreachable;
    if (mx.answers.length) {
      // "0 ." is a null MX: the domain says it accepts no mail at all.
      return mx.answers.every((data) => /^\d+\s+\.?$/.test(data.trim())) ? unreachable : null;
    }
    const a = await resolve(domain, 'A');
    return a.answers.length ? null : unreachable;
  } catch {
    // Offline or the lookup service is down: do not block signup over it.
    return null;
  }
}

/**
 * Checks that the address's domain exists and accepts mail, using a public
 * DNS-over-HTTPS lookup (only the domain is sent, never the address). Call
 * after validateEmail() passes. Returns a message, or null when the domain
 * looks deliverable or could not be checked.
 */
export function checkEmailDomain(value: string): Promise<string | null> {
  const domain = normalizeEmail(value).split('@')[1] || '';
  if (!domain || KNOWN_DOMAINS.has(domain)) return Promise.resolve(null);
  let check = domainChecks.get(domain);
  if (!check) {
    check = lookupDomain(domain);
    domainChecks.set(domain, check);
  }
  return check;
}

/** validateEmail() followed by the domain lookup. */
export async function verifyEmail(value: string): Promise<string | null> {
  return validateEmail(value) ?? checkEmailDomain(value);
}
