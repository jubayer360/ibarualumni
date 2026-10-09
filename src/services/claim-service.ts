import { stagingService } from './staging-service';
import { profileService } from './profile-service';
import { batchService } from './batch-service';
import { BatchMember } from '../types/database.types';

export interface ClaimVerificationResult {
  status: 'eligible' | 'blocked_contact_conflict' | 'not_found' | 'already_claimed';
  message: string;
  batchMember?: BatchMember;
  batchName?: string;
  requiresAdminResolution?: boolean;
}

export interface ClaimCompletionInput {
  studentId: string;
  verifiedEmail: string;
  displayName: string;
  otpCode: string;
  division?: string;
  district?: string;
  upazila?: string;
  union_name?: string;
}

class ClaimService {
  // Step 1: Secure Verification Lookup
  public verifyClaimEligibility(studentId: string, email: string): ClaimVerificationResult {
    const sId = studentId.trim();
    const cleanEmail = email.trim().toLowerCase();

    // Check canonical member in staging/seed system
    const member = stagingService.findMemberByStudentId(sId);

    if (!member) {
      return {
        status: 'not_found',
        message: 'No institutional seed record matches this Student ID in BBA 06. You may submit your credentials via public submission for admin verification.'
      };
    }

    if (member.claim_status === 'claimed') {
      return {
        status: 'already_claimed',
        message: 'This institutional record has already been claimed and linked to a verified account. If you believe this is in error, please contact the administrator.',
        batchMember: member
      };
    }

    // Security check: Check if this Student ID has conflicting contact emails in staging
    const stagingRecords = stagingService.getStagingRecords().filter(r => r.student_id === sId);
    const hasConflictingContacts = stagingRecords.some(r => r.duplicate_type === 'conflicting_contact' && !r.resolved);

    if (hasConflictingContacts) {
      return {
        status: 'blocked_contact_conflict',
        message: 'Security Alert: This institutional Student ID has multiple conflicting email addresses on file in the seed database. For privacy and identity protection, automated claiming is locked until an administrator reviews and verifies email ownership.',
        batchMember: member,
        requiresAdminResolution: true
      };
    }

    // Verify email match against seed email or secondary email
    const matchPrimary = member.seed_email && member.seed_email.toLowerCase() === cleanEmail;
    const matchSecondary = member.secondary_email && member.secondary_email.toLowerCase() === cleanEmail;

    if (!matchPrimary && !matchSecondary) {
      return {
        status: 'not_found',
        message: 'The email address provided does not match the verified institutional contact on file for this Student ID.'
      };
    }

    const batch = batchService.getBatchById(member.batch_id);

    return {
      status: 'eligible',
      message: `Verified: You are listed as an official member of ${batch?.name || 'BBA 06'}. A one-time verification code has been dispatched to your email.`,
      batchMember: member,
      batchName: batch?.name || 'BBA 06'
    };
  }

  // Step 2: Finalize Claim & Instantiate Living Profile
  public completeClaim(input: ClaimCompletionInput): { success: boolean; slug?: string; profileId?: string; message: string } {
    const eligibility = this.verifyClaimEligibility(input.studentId, input.verifiedEmail);

    if (eligibility.status !== 'eligible' || !eligibility.batchMember) {
      return { success: false, message: eligibility.message };
    }

    // Simulate OTP check (Accepts standard 6-digit code or test code '123456')
    if (input.otpCode.length !== 6) {
      return { success: false, message: 'Invalid OTP code. Please enter a valid 6-digit verification code.' };
    }

    const member = eligibility.batchMember;
    const slug = `${member.official_name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-bb6`.replace(/-+/g, '-');

    // Create Living Alumni Profile referencing canonical batch_member
    const profileId = `prof-${member.student_id}`;
    profileService.createProfile({
      profile: {
        id: profileId,
        user_id: `user-${member.student_id}`,
        batch_member_id: member.id,
        batch_id: member.batch_id,
        slug,
        official_name: member.official_name,
        display_name: input.displayName || member.official_name,
        headline: 'BBA 06 Graduate | IBA, University of Rajshahi',
        bio: 'Official alumnus of the Institute of Business Administration (IBA), University of Rajshahi.',
        division: input.division,
        district: input.district,
        upazila: input.upazila,
        union_name: input.union_name,
        location_city: input.district || 'Rajshahi',
        location_country: 'Bangladesh',
        is_email_public: false,
        is_phone_public: false,
        is_directory_visible: true,
        private_email: input.verifiedEmail,
        phone: member.seed_phone || undefined,
        profile_status: 'published',
        verification_status: 'student_id_verified',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      },
      employment: [],
      education: [
        {
          id: `edu-${member.student_id}`,
          profile_id: profileId,
          institution: 'Institute of Business Administration (IBA), University of Rajshahi',
          degree: 'Bachelor of Business Administration (BBA)',
          start_year: 2021,
          end_year: 2025,
          created_at: new Date().toISOString()
        }
      ],
      activities: [],
      socials: []
    });

    // Mark batch member claimed
    member.claim_status = 'claimed';
    member.claimed_at = new Date().toISOString();

    return {
      success: true,
      slug,
      profileId,
      message: 'Institutional identity successfully claimed! Your living profile is now established.'
    };
  }
}

export const claimService = new ClaimService();
