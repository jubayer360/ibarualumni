import { RAW_BB6_SEED_DATA, RawSeedRow } from '../data/raw-seed-bb6';
import { BatchMemberStaging, BatchMember, DuplicateType } from '../types/database.types';
import { normalizePhoneNumber } from '../lib/phone-utils';
import { governanceService } from './governance-service';

// In-memory persistent state for staging & review pipeline
class StagingService {
  private stagingRecords: BatchMemberStaging[] = [];
  private canonicalBatchMembers: BatchMember[] = [];
  private isInitialized = false;

  constructor() {
    this.initializeStaging();
  }

  // Generates MD5-like simple deterministic hash
  private computeHash(row: RawSeedRow): string {
    const raw = `${row.batch_code.trim()}|${row.student_id.trim()}|${row.email.trim().toLowerCase()}|${row.name.trim()}|${row.phone.replace(/[\s-]/g, '')}`;
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      const char = raw.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  public initializeStaging() {
    if (this.isInitialized && this.stagingRecords.length > 0) return;

    // Map each raw seed row to staging record
    const groupedByStudentId = new Map<string, RawSeedRow[]>();
    for (const row of RAW_BB6_SEED_DATA) {
      const id = row.student_id.trim();
      const existing = groupedByStudentId.get(id) || [];
      existing.push(row);
      groupedByStudentId.set(id, existing);
    }

    this.stagingRecords = [];

    // Analyze each group
    groupedByStudentId.forEach((rows, studentId) => {
      if (rows.length === 1) {
        const row = rows[0];
        this.stagingRecords.push({
          id: `staging-${studentId}-0`,
          batch_code: row.batch_code,
          student_id: row.student_id,
          raw_name: row.name,
          raw_email: row.email,
          raw_phone: row.phone,
          row_hash: this.computeHash(row),
          is_duplicate: false,
          duplicate_type: 'none',
          resolved: true,
          resolution_notes: 'Unique institutional seed record',
          created_at: new Date().toISOString()
        });
      } else {
        // Group has multiple rows: analyze specific duplicate type
        const emails = new Set(rows.map(r => r.email.toLowerCase().trim()));
        const names = new Set(rows.map(r => r.name.toLowerCase().trim()));

        let detectedType: DuplicateType = 'exact_duplicate';
        let notes = '';

        if (emails.size > 1) {
          detectedType = 'conflicting_contact';
          notes = `Security Flag: Conflicting contact emails (${Array.from(emails).join(', ')}). Multiple emails cannot be used for claiming without admin resolution.`;
        } else if (names.size > 1) {
          detectedType = 'name_discrepancy';
          notes = `Quality Flag: Discrepant name spellings (${Array.from(names).join(' vs ')}). Admin review required to set canonical name.`;
        } else {
          detectedType = 'exact_duplicate';
          notes = 'Exact duplicate entry. Safe for 1-click auto-deduplication.';
        }

        rows.forEach((row, idx) => {
          this.stagingRecords.push({
            id: `staging-${studentId}-${idx}`,
            batch_code: row.batch_code,
            student_id: row.student_id,
            raw_name: row.name,
            raw_email: row.email,
            raw_phone: row.phone,
            row_hash: this.computeHash(row),
            is_duplicate: true,
            duplicate_type: detectedType,
            resolved: false,
            resolution_notes: notes,
            created_at: new Date().toISOString()
          });
        });
      }
    });

    this.isInitialized = true;
    this.refreshCanonicalMembers();
  }

  // Get all staging records
  public getStagingRecords(): BatchMemberStaging[] {
    return [...this.stagingRecords];
  }

  // Duplicate analysis metrics
  public getStagingMetrics() {
    const total = this.stagingRecords.length;
    const clean = this.stagingRecords.filter(r => !r.is_duplicate).length;
    const duplicates = this.stagingRecords.filter(r => r.is_duplicate).length;
    const exactDups = this.stagingRecords.filter(r => r.duplicate_type === 'exact_duplicate');
    const contactConflicts = this.stagingRecords.filter(r => r.duplicate_type === 'conflicting_contact');
    const nameDiscrepancies = this.stagingRecords.filter(r => r.duplicate_type === 'name_discrepancy');
    const resolved = this.stagingRecords.filter(r => r.resolved).length;

    // Unique student IDs
    const uniqueStudentIds = new Set(this.stagingRecords.map(r => r.student_id)).size;

    return {
      totalRows: total,
      uniqueStudentIds,
      cleanRows: clean,
      flaggedDuplicates: duplicates,
      exactDuplicateRows: exactDups.length,
      exactDuplicateGroups: exactDups.length / 2,
      conflictingContactRows: contactConflicts.length,
      conflictingContactGroups: contactConflicts.length / 2,
      nameDiscrepancyRows: nameDiscrepancies.length,
      nameDiscrepancyGroups: nameDiscrepancies.length / 2,
      resolvedCount: resolved
    };
  }

  // Get records grouped by duplicate student ID for review
  public getDuplicateGroups() {
    const groupsMap = new Map<string, BatchMemberStaging[]>();
    this.stagingRecords
      .filter(r => r.is_duplicate)
      .forEach(rec => {
        const list = groupsMap.get(rec.student_id) || [];
        list.push(rec);
        groupsMap.set(rec.student_id, list);
      });

    return Array.from(groupsMap.entries()).map(([studentId, records]) => ({
      studentId,
      duplicateType: records[0].duplicate_type,
      isResolved: records.every(r => r.resolved),
      records
    }));
  }

  // 1-Click Resolve Exact Duplicates (Category 1)
  public autoResolveExactDuplicates(): { resolvedCount: number } {
    let resolvedCount = 0;
    const exactGroups = this.getDuplicateGroups().filter(g => g.duplicateType === 'exact_duplicate');

    exactGroups.forEach(group => {
      // Mark first row as resolved canonical, second row as archived duplicate
      group.records.forEach((rec, idx) => {
        if (idx === 0) {
          rec.resolved = true;
          rec.resolution_notes = 'Canonical record retained from exact duplicate pair.';
        } else {
          rec.resolved = true;
          rec.resolution_notes = 'Archived redundant copy.';
        }
      });
      resolvedCount++;
    });

    this.refreshCanonicalMembers();
    return { resolvedCount };
  }

  // Admin Resolve Name Discrepancy (Category 3)
  public resolveNameDiscrepancy(studentId: string, chosenOfficialName: string, adminNotes: string = '') {
    const records = this.stagingRecords.filter(r => r.student_id === studentId);
    records.forEach(rec => {
      rec.resolved = true;
      rec.resolution_notes = `Admin verified official name as "${chosenOfficialName}". ${adminNotes}`.trim();
      rec.raw_name = chosenOfficialName;
    });
    this.refreshCanonicalMembers();
  }

  // Admin Resolve Conflicting Contacts (Category 2)
  public resolveContactConflict(studentId: string, primaryVerifiedEmail: string, secondaryEmail?: string, adminNotes: string = '') {
    const records = this.stagingRecords.filter(r => r.student_id === studentId);
    records.forEach(rec => {
      rec.resolved = true;
      rec.resolution_notes = `Admin verified primary claim email as "${primaryVerifiedEmail}" (Secondary: "${secondaryEmail || 'none'}"). ${adminNotes}`.trim();
    });
    this.refreshCanonicalMembers();
  }

  // Re-build canonical batch members from resolved staging records
  private refreshCanonicalMembers() {
    const studentMap = new Map<string, BatchMemberStaging[]>();
    for (const rec of this.stagingRecords) {
      const list = studentMap.get(rec.student_id) || [];
      list.push(rec);
      studentMap.set(rec.student_id, list);
    }

    const members: BatchMember[] = [];

    studentMap.forEach((records, studentId) => {
      // If unresolved conflicts remain, we still track it as flagged
      const isResolved = records.some(r => r.resolved);
      const primaryRec = records[0];
      const previous = this.canonicalBatchMembers.find(member => member.student_id === studentId);

      // Extract unique emails
      const emails = Array.from(new Set(records.map(r => r.raw_email.toLowerCase().trim())));

      members.push({
        id: previous?.id || `bm-${studentId}`,
        batch_id: previous?.batch_id || 'batch-bb6',
        student_id: studentId,
        official_name: primaryRec.raw_name,
        seed_email: emails[0] || null,
        secondary_email: emails[1] || null,
        seed_phone: primaryRec.raw_phone,
        source: 'excel_seed_bb6',
        import_status: isResolved ? 'ready' : 'imported',
        claim_status: previous?.claim_status || 'unclaimed',
        has_duplicate_flag: !isResolved,
        duplicate_notes: records.map(r => r.resolution_notes).filter(Boolean).join(' | '),
        claimed_by_user_id: previous?.claimed_by_user_id || null,
        claimed_at: previous?.claimed_at || null,
        created_at: previous?.created_at || primaryRec.created_at,
        updated_at: new Date().toISOString()
      });
    });

    this.canonicalBatchMembers = members;
  }

  public getCanonicalBatchMembers(): BatchMember[] {
    return [...this.canonicalBatchMembers];
  }

  public findMemberByStudentId(studentId: string): BatchMember | undefined {
    return this.canonicalBatchMembers.find(m => m.student_id.trim() === studentId.trim());
  }

  /**
   * Super Admin can import student IDs and inspect import errors and duplicates.
   */
  public importStudentIds(
    rawText: string,
    batchCode: string,
    adminActor: string = 'Super Admin'
  ): StudentIdImportReport {
    const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const errors: Array<{ row: number; rawText: string; studentId?: string; error: string }> = [];
    const duplicates: Array<{ studentId: string; type: DuplicateType; message: string }> = [];
    const validRows: RawSeedRow[] = [];

    // Skip header row if present
    const startIndex = (lines[0] && (lines[0].toLowerCase().includes('student_id') || lines[0].toLowerCase().includes('student id'))) ? 1 : 0;

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i];
      const rowNum = i + 1;
      // Split by comma, tab, or pipe
      const cols = line.split(/[,\t|]/).map(c => c.trim().replace(/^["']|["']$/g, ''));

      if (cols.length < 2) {
        errors.push({
          row: rowNum,
          rawText: line,
          error: 'Insufficient columns: Requires at least Student ID and Name (format: StudentID, Name, Email, Phone, BatchCode).'
        });
        continue;
      }

      const rawStudentId = cols[0];
      const rawName = cols[1];
      const rawEmail = cols[2] || '';
      const rawPhone = cols[3] || '';
      const batchCodeFromRow = cols[4] || batchCode;
      if (!batchCodeFromRow || !/^BB[0-9]+$/i.test(batchCodeFromRow.trim())) {
        errors.push({
          row: rowNum,
          rawText: line,
          studentId: rawStudentId,
          error: 'Each row needs an explicit batch code such as BB6, or select a batch for the whole file. There is no default batch.'
        });
        continue;
      }
      const batchCodeValue = batchCodeFromRow.trim().toUpperCase();

      // 1. Validate Student ID
      if (!/^\d{7,12}$/.test(rawStudentId)) {
        errors.push({
          row: rowNum,
          rawText: line,
          studentId: rawStudentId,
          error: `Invalid Student ID "${rawStudentId}". Must be 7 to 12 numeric digits (e.g., 2113285102).`
        });
        continue;
      }

      // 2. Validate Name
      if (!rawName || rawName.length < 2) {
        errors.push({
          row: rowNum,
          rawText: line,
          studentId: rawStudentId,
          error: 'Official name is required (minimum 2 characters).'
        });
        continue;
      }

      // 3. Validate Email format if provided
      if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        errors.push({
          row: rowNum,
          rawText: line,
          studentId: rawStudentId,
          error: `Invalid institutional email format "${rawEmail}".`
        });
        continue;
      }

      // 4. Normalize Phone if provided
      let cleanPhone = rawPhone;
      if (rawPhone) {
        const pRes = normalizePhoneNumber(rawPhone);
        if (pRes.isValid) {
          cleanPhone = pRes.normalized;
        } else {
          // Warning/error if phone is visibly corrupted
          if (rawPhone.length > 5 && !rawPhone.includes('N/A')) {
            errors.push({
              row: rowNum,
              rawText: line,
              studentId: rawStudentId,
              error: `Invalid phone number format "${rawPhone}". Expected Bangladesh mobile number (e.g. 017XXXXXXXX).`
            });
            continue;
          }
        }
      }

      validRows.push({
        batch_code: batchCodeValue,
        student_id: rawStudentId,
        name: rawName,
        email: rawEmail,
        phone: cleanPhone
      });
    }

    // Process valid rows against existing staging database for duplicates
    let addedCount = 0;
    for (const row of validRows) {
      const existing = this.stagingRecords.filter(r => r.student_id === row.student_id);

      if (existing.length === 0) {
        // Unique new student record
        this.stagingRecords.push({
          id: `staging-${row.student_id}-${Date.now()}`,
          batch_code: row.batch_code,
          student_id: row.student_id,
          raw_name: row.name,
          raw_email: row.email,
          raw_phone: row.phone,
          row_hash: this.computeHash(row),
          is_duplicate: false,
          duplicate_type: 'none',
          resolved: true,
          resolution_notes: `Imported by ${adminActor}`,
          created_at: new Date().toISOString()
        });
        addedCount++;
      } else {
        // Duplicate detected: Analyze type
        const existingEmails = new Set(existing.map(r => r.raw_email.toLowerCase().trim()));
        const existingNames = new Set(existing.map(r => r.raw_name.toLowerCase().trim()));

        let dType: DuplicateType = 'exact_duplicate';
        let dMsg = '';

        if (!existingEmails.has(row.email.toLowerCase().trim())) {
          dType = 'conflicting_contact';
          dMsg = `Conflicting contact email: "${row.email}" vs existing "${Array.from(existingEmails).join(', ')}"`;
        } else if (!existingNames.has(row.name.toLowerCase().trim())) {
          dType = 'name_discrepancy';
          dMsg = `Name discrepancy: "${row.name}" vs existing "${Array.from(existingNames).join(', ')}"`;
        } else {
          dType = 'exact_duplicate';
          dMsg = `Exact duplicate of existing record for Student ID ${row.student_id}`;
        }

        duplicates.push({
          studentId: row.student_id,
          type: dType,
          message: dMsg
        });

        // Add to staging as flagged duplicate row
        this.stagingRecords.push({
          id: `staging-${row.student_id}-${Date.now()}`,
          batch_code: row.batch_code,
          student_id: row.student_id,
          raw_name: row.name,
          raw_email: row.email,
          raw_phone: row.phone,
          row_hash: this.computeHash(row),
          is_duplicate: true,
          duplicate_type: dType,
          resolved: false,
          resolution_notes: `Import flag: ${dMsg}`,
          created_at: new Date().toISOString()
        });
      }
    }

    this.refreshCanonicalMembers();
    governanceService.previewStudentIdImport(`${batchCode || 'student-ids'}.csv`, validRows.map((row) => ({
      student_id: row.student_id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      batch_code: row.batch_code,
      batch_number: row.batch_code.replace(/\D/g, ''),
    })));

    return {
      totalRowsParsed: lines.length - startIndex,
      validRowsAdded: addedCount,
      errorCount: errors.length,
      duplicateCount: duplicates.length,
      errors,
      duplicates
    };
  }
}

export interface StudentIdImportReport {
  totalRowsParsed: number;
  validRowsAdded: number;
  errorCount: number;
  duplicateCount: number;
  errors: Array<{
    row: number;
    rawText: string;
    studentId?: string;
    error: string;
  }>;
  duplicates: Array<{
    studentId: string;
    type: DuplicateType;
    message: string;
  }>;
}

export const stagingService = new StagingService();
