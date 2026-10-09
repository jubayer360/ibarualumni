import { ProfileSubmission, SubmissionStatus } from '../types/database.types';
import { profileService } from './profile-service';
import { batchService } from './batch-service';
import { organizationService } from './organization-service';

export const INITIAL_SUBMISSIONS: ProfileSubmission[] = [
  {
    id: 'sub-demo-1',
    submitter_name: 'Mahir Faisal',
    submitter_email: 'mahir.faisal.mock@example.com',
    submitter_phone: '01711223344',
    student_id: '1913285145',
    batch_code: 'BB4',
    submission_data: {
      headline: 'Commercial Associate | Banglalink',
      bio: 'BBA 04 alumnus focusing on B2B telco accounts and enterprise connectivity solutions.',
      current_company: 'Banglalink Digital Communications',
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
    student_id: '2013285110',
    batch_code: 'BB5',
    submission_data: {
      headline: 'Research Associate | CPD',
      bio: 'BBA 05 economics and trade policy researcher.',
      current_company: 'Centre for Policy Dialogue',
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

  public getAllSubmissions(): ProfileSubmission[] {
    return [...this.submissions];
  }

  public getPendingSubmissions(): ProfileSubmission[] {
    return this.submissions.filter(s => s.status === 'pending');
  }

  public submitProfile(data: Omit<ProfileSubmission, 'id' | 'status' | 'created_at'>): ProfileSubmission {
    const newSub: ProfileSubmission = {
      ...data,
      id: `sub-${Date.now()}`,
      status: 'pending',
      created_at: new Date().toISOString()
    };
    this.submissions.unshift(newSub);
    return newSub;
  }

  public reviewSubmission(
    submissionId: string, 
    newStatus: SubmissionStatus, 
    notes?: string, 
    reviewerName: string = 'Admin Staff'
  ): { success: boolean; message: string } {
    const sub = this.submissions.find(s => s.id === submissionId);
    if (!sub) return { success: false, message: 'Submission not found' };

    sub.status = newStatus;
    sub.reviewer_notes = notes || sub.reviewer_notes;
    sub.reviewed_by = reviewerName;
    sub.reviewed_at = new Date().toISOString();

    if (newStatus === 'approved') {
      // Find matching batch
      const batch = batchService.getBatchByCode(sub.batch_code) || batchService.getBatchByCode('BB6');
      const slug = `${sub.submitter_name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${sub.batch_code.toLowerCase()}`.replace(/-+/g, '-');
      
      // Look up canonical organization if submitted
      let orgId: string | undefined = undefined;
      if (sub.submission_data.current_company) {
        const org = organizationService.findCanonicalOrganization(sub.submission_data.current_company);
        if (org) orgId = org.id;
      }

      const profileId = `prof-sub-${Date.now()}`;
      profileService.createProfile({
        profile: {
          id: profileId,
          user_id: null, // No-account profile
          batch_member_id: null,
          batch_id: batch?.id || 'batch-bb6',
          slug,
          official_name: sub.submitter_name,
          display_name: sub.submitter_name,
          headline: sub.submission_data.headline,
          bio: sub.submission_data.bio,
          current_job_title: sub.submission_data.current_role,
          current_organization_id: orgId,
          current_organization_name: sub.submission_data.current_company,
          location_city: sub.submission_data.city || 'Dhaka',
          location_country: sub.submission_data.country || 'Bangladesh',
          is_email_public: false,
          is_phone_public: false,
          is_directory_visible: true,
          private_email: sub.submitter_email,
          phone: sub.submitter_phone,
          profile_status: 'published',
          verification_status: 'admin_verified',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        employment: orgId ? [
          {
            id: `emp-sub-${Date.now()}`,
            profile_id: profileId,
            organization_id: orgId,
            job_title: sub.submission_data.current_role || 'Professional',
            employment_type: 'full_time',
            location_city: sub.submission_data.city,
            location_country: sub.submission_data.country,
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

      return { success: true, message: `Submission approved! Public living profile created at /alumni/${slug}` };
    }

    return { success: true, message: `Submission status updated to: ${newStatus}` };
  }
}

export const submissionService = new SubmissionService();
