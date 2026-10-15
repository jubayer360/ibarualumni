import { ProfileSubmission } from '../types/database.types';
import { organizationService } from './organization-service';
import { auditService } from './audit-service';
import { normalizePhoneNumber } from '../lib/phone-utils';
import { governanceService } from './governance-service';
import { adminProfileService } from './admin-profile-service';

export const INITIAL_SUBMISSIONS: ProfileSubmission[] = [];

class SubmissionService {
  private submissions: ProfileSubmission[] = [...INITIAL_SUBMISSIONS];
  private listeners: Set<() => void> = new Set();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach(fn => fn());
  }

  public getAllSubmissions(): ProfileSubmission[] {
    return [...this.submissions];
  }

  public setSubmissions(list: ProfileSubmission[]): void {
    this.submissions = list;
    this.notify();
  }

  public async syncFromSupabase(): Promise<ProfileSubmission[]> {
    try {
      const rows = await adminProfileService.listSubmissions();
      this.submissions = rows;
      this.notify();
      return rows;
    } catch {
      return [...this.submissions];
    }
  }

  public getPendingSubmissions(): ProfileSubmission[] {
    return this.submissions.filter(s => s.status === 'pending');
  }

  public getSubmissionById(id: string): ProfileSubmission | undefined {
    return this.submissions.find(s => s.id === id);
  }

  public submitProfile(data: Omit<ProfileSubmission, 'id' | 'status' | 'created_at'>): ProfileSubmission {
    let normalizedPhone: string | undefined = undefined;
    if (data.submitter_phone) {
      const pRes = normalizePhoneNumber(data.submitter_phone);
      if (pRes.isValid) {
        normalizedPhone = pRes.normalized;
      }
    }

    // Auto-check if submitted company matches a canonical company
    let resolvedCompanyId: string | undefined = data.submission_data.current_company_id;
    if (!resolvedCompanyId && data.submission_data.current_company) {
      const match = organizationService.findCanonicalOrganization(data.submission_data.current_company);
      if (match) {
        resolvedCompanyId = match.id;
      }
    }

    const newSub: ProfileSubmission = {
      ...data,
      id: `sub-${Date.now()}`,
      submitter_phone: data.submitter_phone,
      normalized_phone: normalizedPhone,
      submission_data: {
        ...data.submission_data,
        current_company_id: resolvedCompanyId
      },
      status: 'pending',
      created_at: new Date().toISOString()
    };

    this.submissions.unshift(newSub);

    // Audit log submission creation
    auditService.logAction(
      'SUBMISSION_CREATED',
      'profile_submissions',
      newSub.id,
      {
        submitter_name: newSub.submitter_name,
        submitter_email: newSub.submitter_email,
        batch_code: newSub.batch_code,
        student_id: newSub.student_id,
        current_company: newSub.submission_data.current_company,
        current_company_id: resolvedCompanyId
      },
      undefined,
      newSub.submitter_name
    );

    this.notify();
    governanceService.submitAlumniData({
      submitter_name: newSub.submitter_name,
      submitter_email: newSub.submitter_email,
      submitter_phone: newSub.submitter_phone,
      student_id: newSub.student_id,
      batch_code: newSub.batch_code,
      submission_type: newSub.submission_type || 'new_profile',
      submission_data: newSub.submission_data,
    });
    return newSub;
  }

  /**
   * Creating or linking a company during review updates the pending submission by UUID
   */
  public linkCompanyToSubmission(
    submissionId: string,
    companyId: string,
    companyName: string,
    adminName: string = 'Admin Reviewer'
  ): { success: boolean; message: string; submission?: ProfileSubmission } {
    const sub = this.submissions.find(s => s.id === submissionId);
    if (!sub) return { success: false, message: 'Submission not found' };

    sub.submission_data.current_company = companyName;
    sub.submission_data.current_company_id = companyId;
    sub.updated_at = new Date().toISOString();

    auditService.logAction(
      'SUBMISSION_COMPANY_RESOLVED',
      'profile_submissions',
      sub.id,
      { company_id: companyId, company_name: companyName },
      undefined,
      adminName
    );

    this.notify();
    governanceService.createCompanyForSubmission(submissionId, companyName, null, '', '');
    return {
      success: true,
      message: `Linked to canonical company "${companyName}" (UUID: ${companyId})`,
      submission: sub
    };
  }
}

export const submissionService = new SubmissionService();
