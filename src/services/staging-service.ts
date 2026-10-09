import { RAW_BB6_SEED_DATA, RawSeedRow } from '../data/raw-seed-bb6';
import { BatchMemberStaging, BatchMember, DuplicateType } from '../types/database.types';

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

      // Extract unique emails
      const emails = Array.from(new Set(records.map(r => r.raw_email.toLowerCase().trim())));

      members.push({
        id: `bm-${studentId}`,
        batch_id: 'batch-bb6',
        student_id: studentId,
        official_name: primaryRec.raw_name,
        seed_email: emails[0] || null,
        secondary_email: emails[1] || null,
        seed_phone: primaryRec.raw_phone,
        source: 'excel_seed_bb6',
        import_status: isResolved ? 'ready' : 'imported',
        claim_status: 'unclaimed',
        has_duplicate_flag: !isResolved,
        duplicate_notes: records.map(r => r.resolution_notes).filter(Boolean).join(' | '),
        claimed_by_user_id: null,
        claimed_at: null,
        created_at: primaryRec.created_at,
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
}

export const stagingService = new StagingService();
