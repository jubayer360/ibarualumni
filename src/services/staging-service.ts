import type { ParsedStudentRow, StudentIdParseError } from '../lib/student-id';

/** Why the server turned a student ID away during import. */
export type RejectedStudentIdType = 'duplicate_both_exist' | 'exact_duplicate' | 'duplicate_in_file';

/** Result of a roster import, shown in the import report dialog. */
export interface StudentIdImportReport {
  batchName?: string;
  /** Set only when the import itself failed (not when every row was rejected). */
  failure?: string;
  totalRowsParsed: number;
  validRowsAdded: number;
  namesTaken?: number;
  emailsAdded?: number;
  errorCount: number;
  duplicateCount: number;
  errors: Array<{
    row: number;
    rawText: string;
    studentId?: string;
    error: string;
  }>;
  duplicates: Array<{
    /** 1-based line in the pasted text or file, when known. */
    line?: number;
    studentId: string;
    type: RejectedStudentIdType;
    message: string;
    existingName?: string | null;
    existingBatch?: string | null;
    signedUp?: boolean;
  }>;
}

/** What the roster already holds for a student ID, used to explain a rejection. */
export interface ExistingRosterEntry {
  official_name: string | null;
  batch_name: string | null;
  claim_status: string;
}

interface ImportResult {
  ok: boolean;
  error?: string;
  valid?: number;
  inserted?: number;
  names_taken?: number;
  emails_added?: number;
  errors?: unknown;
  duplicates?: unknown;
}

/**
 * Turns the parser output and the import RPC result into one report.
 * Server rows are 1-based positions in the submitted rows, so they are
 * mapped back to the line the admin typed or uploaded.
 */
export function buildStudentIdImportReport(
  parsed: { ids: string[]; rows: ParsedStudentRow[]; errors: StudentIdParseError[] },
  result: ImportResult,
  options: { batchName?: string; roster?: Map<string, ExistingRosterEntry> } = {},
): StudentIdImportReport {
  const lineFor = (serverRow: unknown) => parsed.rows[Number(serverRow) - 1]?.line;

  const serverErrors = Array.isArray(result.errors)
    ? result.errors.flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const row = item as { row?: number; error?: string; student_id?: string };
        const studentId = String(row.student_id || '');
        return [{
          row: lineFor(row.row) ?? Number(row.row || 0),
          rawText: studentId,
          studentId,
          error: String(row.error || 'Could not add this student ID.'),
        }];
      })
    : [];

  const duplicates = Array.isArray(result.duplicates)
    ? result.duplicates.flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const row = item as { row?: number; student_id?: string; type?: string; message?: string; name?: string };
        const studentId = String(row.student_id || '');
        const type: RejectedStudentIdType = row.type === 'duplicate_both_exist' || row.type === 'duplicate_in_file'
          ? row.type
          : 'exact_duplicate';
        const existing = options.roster?.get(studentId);
        return [{
          line: lineFor(row.row),
          studentId,
          type,
          message: row.message || (type === 'duplicate_in_file'
            ? 'Repeated in this list.'
            : 'Student ID already exists on the roster.'),
          existingName: existing?.official_name ?? row.name ?? null,
          existingBatch: existing?.batch_name ?? null,
          signedUp: existing ? existing.claim_status === 'claimed' : undefined,
        }];
      })
    : [];

  const errors = [...parsed.errors, ...serverErrors].sort((a, b) => a.row - b.row);
  duplicates.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));

  // The service reports "no valid rows" (valid: 0 from a preview that ran) as a
  // failure; every row was then rejected or invalid and the lists say why.
  const everyRowRejected = !result.ok && result.valid === 0;

  return {
    batchName: options.batchName,
    failure: result.ok || everyRowRejected ? undefined : result.error || 'Could not add those student IDs.',
    totalRowsParsed: parsed.ids.length + parsed.errors.length,
    validRowsAdded: result.ok ? result.inserted ?? 0 : 0,
    namesTaken: result.ok ? Number(result.names_taken || 0) : 0,
    emailsAdded: result.ok ? Number(result.emails_added || 0) : 0,
    errorCount: errors.length,
    duplicateCount: duplicates.length,
    errors,
    duplicates,
  };
}
