import { ProfileSubmission, SubmissionStatus } from '../types/database.types';
import { profileService } from './profile-service';
import { batchService } from './batch-service';
import { organizationService } from './organization-service';
import { auditService } from './audit-service';
import { normalizePhoneNumber } from '../lib/phone-utils';

export const INITIAL_SUBMISSIONS: ProfileSubmission[] = [
  {
    id: 'sub-demo-1',
    submitter_name: 'Mahir Faisal',
    submitter_email: 'mahir.faisal.mock@example.com',
    submitter_phone: '01711223344',
    normalized_phone: '+8801711223344',
    student_id: '1913285145',
    batch_code: 'BB4',
    submission_data: {
      headline: 'Commercial Associate | Banglalink',
      bio: 'BBA 04 alumnus focusing on B2B telco accounts and enterprise connectivity solutions.',
      current_company: 'Banglalink Digital Communications',
      current_company_id: 'org-banglalink', // Canonical UUID resolved
      current_role: 'Commercial Associate',
      city: 'Dhaka',
      country: 'Bangladesh',
      linkedin_url: 'https://linkedin.com/in/fictional-mahir-faisal'
    },
    status: 'pending',
    reviewer_notes: 'Valid institutional ID matching BBA 04 records. Employment verified via corporate email domain.',
    created_at: '2026-03-28T14:20:00Z'
  },
  {
    id: 'sub-demo-2',
    submitter_name: 'Tanima Akter',
    submitter_email: 'tanima.akter.mock@example.com',
    submitter_phone: '01855667788',
    normalized_phone: '+8801855667788',
    student_id: '2013285110',
    batch_code: 'BB5',
    submission_data: {
      headline: 'Research Associate | CPD',
      bio: 'BBA 05 economics and trade policy researcher.',
      current_company: 'Centre for Policy Dialogue',
      current_company_id: undefined, // UNRESOLVED REFERENCE! Must be created/linked by UUID before approval
      current_role: 'Research Associate',
      city: 'Dhaka',
      country: 'Bangladesh'
    },
    status: 'pending',
    created_at: '2026-04-01T09:15:00Z'
  }
];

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
    return newSub;
  }

  /**
   * Update pending submission fields during review
   */
  public updateSubmission(
    submissionId: string,
    updates: Partial<ProfileSubmission> & {
      submission_data?: Partial<ProfileSubmission['submission_data']>;
    },
    adminName: string = 'Admin Reviewer'
  ): { success: boolean; message: string; submission?: ProfileSubmission } {
    const sub = this.submissions.find(s => s.id === submissionId);
    if (!sub) return { success: false, message: 'Submission not found' };

    const oldSnapshot = { ...sub };

    if (updates.submitter_name) sub.submitter_name = updates.submitter_name;
    if (updates.submitter_email) sub.submitter_email = updates.submitter_email;
    if (updates.submitter_phone) {
      sub.submitter_phone = updates.submitter_phone;
      const pRes = normalizePhoneNumber(updates.submitter_phone);
      if (pRes.isValid) sub.normalized_phone = pRes.normalized;
    }
    if (updates.batch_code) sub.batch_code = updates.batch_code;
    if (updates.student_id !== undefined) sub.student_id = updates.student_id;
    if (updates.reviewer_notes !== undefined) sub.reviewer_notes = updates.reviewer_notes;

    if (updates.submission_data) {
      sub.submission_data = {
        ...sub.submission_data,
        ...updates.submission_data
      };
    }

    sub.updated_at = new Date().toISOString();

    auditService.logAction(
      'SUBMISSION_EDITED',
      'profile_submissions',
      sub.id,
      { updates, updated_by: adminName },
      { old: oldSnapshot.submission_data },
      adminName
    );

    this.notify();
    return { success: true, message: 'Pending submission updated.', submission: sub };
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
    return {
      success: true,
      message: `Linked to canonical company "${companyName}" (UUID: ${companyId})`,
      submission: sub
    };
  }

  /**
   * Save & Approve applies edits, publication, approval metadata, and audit logging atomically.
   */
  public saveAndApproveSubmission(
    submissionId: string,
    edits: {
      submitter_name?: string;
      submitter_email?: string;
      submitter_phone?: string;
      batch_code?: string;
      student_id?: string;
      headline?: string;
      current_role?: string;
      current_company?: string;
      current_company_id?: string;
      city?: string;
      bio?: string;
      notes?: string;
    },
    reviewerName: string = 'Admin Reviewer'
  ): { success: boolean; message: string; profileSlug?: string } {
    const sub = this.submissions.find(s => s.id === submissionId);
    if (!sub) return { success: false, message: 'Submission not found' };

    // Unresolved reference check: If company is provided, current_company_id MUST be resolved!
    const effectiveCompany = edits.current_company !== undefined ? edits.current_company : sub.submission_data.current_company;
    let effectiveCompanyId = edits.current_company_id !== undefined ? edits.current_company_id : sub.submission_data.current_company_id;

    if (effectiveCompany && !effectiveCompanyId) {
      // Attempt lookup
      const found = organizationService.findCanonicalOrganization(effectiveCompany);
      if (found) {
        effectiveCompanyId = found.id;
      } else {
        return {
          success: false,
          message: `Cannot approve: Company "${effectiveCompany}" is an unresolved reference. Please select an existing canonical company or create it before approving.`
        };
      }
    }

    // Apply all edits atomically to submission
    if (edits.submitter_name) sub.submitter_name = edits.submitter_name;
    if (edits.submitter_email) sub.submitter_email = edits.submitter_email;
    if (edits.submitter_phone) {
      sub.submitter_phone = edits.submitter_phone;
      const pRes = normalizePhoneNumber(edits.submitter_phone);
      if (pRes.isValid) sub.normalized_phone = pRes.normalized;
    }
    if (edits.batch_code) sub.batch_code = edits.batch_code;
    if (edits.student_id !== undefined) sub.student_id = edits.student_id;

    sub.submission_data.headline = edits.headline !== undefined ? edits.headline : sub.submission_data.headline;
    sub.submission_data.current_role = edits.current_role !== undefined ? edits.current_role : sub.submission_data.current_role;
    sub.submission_data.current_company = effectiveCompany;
    sub.submission_data.current_company_id = effectiveCompanyId;
    sub.submission_data.city = edits.city !== undefined ? edits.city : sub.submission_data.city;
    sub.submission_data.bio = edits.bio !== undefined ? edits.bio : sub.submission_data.bio;

    // Set approval metadata
    sub.status = 'approved';
    sub.reviewer_notes = edits.notes || sub.reviewer_notes || 'Approved and published to directory.';
    sub.reviewed_by = reviewerName;
    sub.reviewed_at = new Date().toISOString();
    sub.updated_at = new Date().toISOString();

    // Find batch
    const batch = batchService.getBatchByCode(sub.batch_code) || batchService.getBatchByCode('BB6');
    const slug = `${sub.submitter_name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${sub.batch_code.toLowerCase()}`.replace(/-+/g, '-');

    const profileId = `prof-sub-${Date.now()}`;

    // Atomically create verified living profile
    profileService.createProfile({
      profile: {
        id: profileId,
        user_id: null,
        batch_member_id: null,
        batch_id: batch?.id || 'batch-bb6',
        slug,
        official_name: sub.submitter_name,
        display_name: sub.submitter_name,
        headline: sub.submission_data.headline,
        bio: sub.submission_data.bio,
        current_job_title: sub.submission_data.current_role,
        current_organization_id: effectiveCompanyId,
        current_organization_name: effectiveCompany,
        location_city: sub.submission_data.city || 'Dhaka',
        location_country: sub.submission_data.country || 'Bangladesh',
        division: sub.submission_data.division,
        district: sub.submission_data.district,
        upazila: sub.submission_data.upazila,
        union_name: sub.submission_data.union_name,
        is_email_public: false,
        is_phone_public: false,
        is_directory_visible: true,
        private_email: sub.submitter_email,
        phone: sub.normalized_phone || sub.submitter_phone,
        profile_status: 'published',
        verification_status: 'admin_verified',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      },
      employment: effectiveCompanyId ? [
        {
          id: `emp-sub-${Date.now()}`,
          profile_id: profileId,
          organization_id: effectiveCompanyId,
          job_title: sub.submission_data.current_role || 'Professional',
          employment_type: 'full_time',
          location_city: sub.submission_data.city,
          location_country: 'Bangladesh',
          start_date: '2024-01',
          end_date: null,
          is_current: true,
          verification_status: 'admin_verified',
          created_at: new Date().toISOString()
        }
      ] : [],
      education: [
        {
          id: `edu-sub-${Date.now()}`,
          profile_id: profileId,
          institution: 'Institute of Business Administration (IBA), University of Rajshahi',
          degree: 'Bachelor of Business Administration (BBA)',
          start_year: batch?.admission_year || 2020,
          end_year: batch?.graduation_year || 2024,
          created_at: new Date().toISOString()
        }
      ],
      activities: [],
      socials: sub.submission_data.linkedin_url ? [
        {
          id: `soc-sub-${Date.now()}`,
          profile_id: profileId,
          platform: 'linkedin',
          url: sub.submission_data.linkedin_url,
          is_public: true,
          created_at: new Date().toISOString()
        }
      ] : []
    });

    // Atomic Audit logging
    auditService.logAction(
      'SUBMISSION_APPROVED_AND_PUBLISHED',
      'profile_submissions',
      sub.id,
      {
        profile_id: profileId,
        slug,
        official_name: sub.submitter_name,
        batch_code: sub.batch_code,
        company_id: effectiveCompanyId,
        company_name: effectiveCompany,
        role: sub.submission_data.current_role,
        reviewer: reviewerName,
        notes: sub.reviewer_notes
      },
      undefined,
      reviewerName
    );

    this.notify();
    return {
      success: true,
      message: `Submission approved and published atomically to directory at /alumni/${slug}`,
      profileSlug: slug
    };
  }

  /**
   * Admin can delete a pending submission through Details popup, but CANNOT delete arbitrary records.
   */
  public deletePendingSubmission(
    submissionId: string,
    adminName: string = 'Admin Staff',
    reason: string = 'Deleted via Admin Review Panel'
  ): { success: boolean; message: string } {
    const index = this.submissions.findIndex(s => s.id === submissionId);
    if (index === -1) {
      return { success: false, message: 'Submission not found.' };
    }

    const sub = this.submissions[index];

    // Security Guard: Can ONLY delete pending submissions!
    if (sub.status !== 'pending') {
      return {
        success: false,
        message: `Deletion rejected: Only pending submissions can be deleted. This record has already been ${sub.status}.`
      };
    }

    // Capture snapshot for audit trail before removal
    const snapshot = { ...sub };

    this.submissions.splice(index, 1);

    // Audit logging
    auditService.logAction(
      'SUBMISSION_DELETED',
      'profile_submissions',
      submissionId,
      {
        deleted_record_id: submissionId,
        submitter_name: snapshot.submitter_name,
        submitter_email: snapshot.submitter_email,
        reason,
        deleted_by: adminName
      },
      { snapshot },
      adminName
    );

    this.notify();
    return { success: true, message: `Pending submission for "${snapshot.submitter_name}" successfully deleted.` };
  }

  public reviewSubmission(
    submissionId: string, 
    newStatus: SubmissionStatus, 
    notes?: string, 
    reviewerName: string = 'Admin Staff'
  ): { success: boolean; message: string } {
    if (newStatus === 'approved') {
      return this.saveAndApproveSubmission(submissionId, { notes }, reviewerName);
    }

    const sub = this.submissions.find(s => s.id === submissionId);
    if (!sub) return { success: false, message: 'Submission not found' };

    sub.status = newStatus;
    sub.reviewer_notes = notes || sub.reviewer_notes;
    sub.reviewed_by = reviewerName;
    sub.reviewed_at = new Date().toISOString();

    auditService.logAction(
      `SUBMISSION_${newStatus.toUpperCase()}`,
      'profile_submissions',
      sub.id,
      { status: newStatus, notes: sub.reviewer_notes, reviewer: reviewerName },
      undefined,
      reviewerName
    );

    this.notify();
    return { success: true, message: `Submission status updated to: ${newStatus}` };
  }
}

export const submissionService = new SubmissionService();
