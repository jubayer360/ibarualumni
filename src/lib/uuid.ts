/**
 * Standards-compliant UUID generator and deterministic UUID mapping
 * Ensures all IDs passed to Supabase PostgreSQL match the UUID type constraint.
 */

// Canonical program ID seeded in Supabase
export const CANONICAL_BBA_PROGRAM_ID = '11111111-1111-1111-1111-111111111111';

// Canonical batch IDs seeded in Supabase (BBA 01 to BBA 11)
export const BATCH_UUID_MAP: Record<string, string> = {
  'BB1': '22222222-2222-2222-2222-000000000001',
  'BB2': '22222222-2222-2222-2222-000000000002',
  'BB3': '22222222-2222-2222-2222-000000000003',
  'BB4': '22222222-2222-2222-2222-000000000004',
  'BB5': '22222222-2222-2222-2222-000000000005',
  'BB6': '22222222-2222-2222-2222-000000000006',
  'BB7': '22222222-2222-2222-2222-000000000007',
  'BB8': '22222222-2222-2222-2222-000000000008',
  'BB9': '22222222-2222-2222-2222-000000000009',
  'BB10': '22222222-2222-2222-2222-000000000010',
  'BB11': '22222222-2222-2222-2222-000000000011'
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUUID(str: string): boolean {
  return UUID_REGEX.test(str);
}

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try {
      return crypto.randomUUID();
    } catch {
      // Fallback
    }
  }

  // RFC4122 version 4 compliant fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Ensures any string ID is represented as a valid UUID for PostgreSQL.
 * If already a valid UUID, returns it unchanged.
 * If a legacy slug or string, generates a deterministic v4-format UUID from string hash.
 */
export function ensureUUID(idOrSlug: string): string {
  if (!idOrSlug) return generateUUID();
  if (isValidUUID(idOrSlug)) return idOrSlug;

  // Simple deterministic UUID from string hash
  let hash1 = 0;
  let hash2 = 0;
  for (let i = 0; i < idOrSlug.length; i++) {
    const char = idOrSlug.charCodeAt(i);
    hash1 = ((hash1 << 5) - hash1 + char) | 0;
    hash2 = ((hash2 << 7) - hash2 + char * 31) | 0;
  }

  const p1 = Math.abs(hash1).toString(16).padStart(8, '0').slice(0, 8);
  const p2 = Math.abs(hash2).toString(16).padStart(4, '0').slice(0, 4);
  const p3 = '4' + Math.abs(hash1 ^ hash2).toString(16).padStart(3, '0').slice(0, 3);
  const p4 = '8' + Math.abs(hash1 + hash2).toString(16).padStart(3, '0').slice(0, 3);
  const p5 = (Math.abs(hash2).toString(16) + Math.abs(hash1).toString(16)).padStart(12, '0').slice(0, 12);

  return `${p1}-${p2}-${p3}-${p4}-${p5}`;
}

export function getBatchUUID(batchCodeOrId: string): string {
  const clean = batchCodeOrId.toUpperCase().replace(/[^A-Z0-9]/g, '');
  for (const [code, uuid] of Object.entries(BATCH_UUID_MAP)) {
    if (clean.includes(code)) return uuid;
  }
  return BATCH_UUID_MAP['BB6'];
}
