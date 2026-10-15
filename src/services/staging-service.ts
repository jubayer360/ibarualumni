import { DuplicateType } from '../types/database.types';

/** Result of a roster CSV import, shown in the Super Admin roster screen. */
export interface StudentIdImportReport {
  totalRowsParsed: number;
  validRowsAdded: number;
  namesTaken?: number;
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
