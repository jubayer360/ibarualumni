/**
 * Staging row shape for a student-ID import.
 * Rosters are uploaded by a Super Admin. This file does not ship sample student IDs.
 */

export interface RawSeedRow {
  batch_code: string;
  email: string;
  student_id: string;
  name: string;
  phone: string;
}

export const RAW_BB6_SEED_DATA: RawSeedRow[] = [];
