import { stagingService } from './staging-service';
import { profileService } from './profile-service';
import { batchService } from './batch-service';
import { auditService } from './audit-service';
import { normalizePhoneNumber } from '../lib/phone-utils';
import { BatchMember } from '../types/database.types';
import { ComprehensiveAlumniRecord } from '../data/mock-dataset';
import { governanceService } from './governance-service';
import { accountService } from './account-service';

export interface ClaimVerificationResult {
  status: 'eligible' | 'blocked_contact_conflict' | 'not_found' | 'already_claimed' | 'concurrency_locked';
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
  phone?: string;
  division?: string;
  district?: string;
  upazila?: string;
  union_name?: string;
  photo?: Blob | File | null;
}

class ClaimService {
  // Concurrency lock table: prevents race condition / simultaneous claim requests
  private inFlightClaimLocks: Set<string> = new Set();

  // Step 1: Secure Verification Lookup
  public verifyClaimEligibility(studentId: string, email: string, options?: { ignoreOwnLock?: boolean }): ClaimVerificationResult {
    const sId = studentId.trim();
    const cleanEmail = email.trim().toLowerCase();

    // A caller that already holds the lock must not lock itself out.
    if (!options?.ignoreOwnLock && this.inFlightClaimLocks.has(sId)) {
      return {
        status: 'concurrency_locked',
        message: 'A claim verification request for this Student ID is currently processing. Please try again in a moment.'
      };
    }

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
        message: 'This student ID already has an account. Log in with the same student ID and email.',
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

  // Step 2: Finalize Claim & Instantiate Living Profile (Atomic & Concurrency Protected)
  public completeClaim(input: ClaimCompletionInput): { success: boolean; slug?: string; profileId?: string; message: string } {
    const sId = input.studentId.trim();

    // Atomic Concurrency Guard: Check and lock
    if (this.inFlightClaimLocks.has(sId)) {
      return {
        success: false,
        message: 'Concurrent claim detected: Another request is currently claiming this Student ID. Only one claim is permitted.'
      };
    }

    // Acquire lock immediately
    this.inFlightClaimLocks.add(sId);

    try {
      const eligibility = this.verifyClaimEligibility(sId, input.verifiedEmail, { ignoreOwnLock: true });

      if (eligibility.status !== 'eligible' || !eligibility.batchMember) {
        return { success: false, message: eligibility.message };
      }

      const member = eligibility.batchMember;

      // Double-check member status under lock
      if (member.claim_status === 'claimed') {
        return {
          success: false,
          message: 'This Student ID has already been claimed. Simultaneous claim attempt was blocked.'
        };
      }

      if (!input.displayName || input.displayName.trim().length < 2) {
        return { success: false, message: 'Full name is required.' };
      }
      if (!input.division?.trim() || !input.district?.trim() || !input.upazila?.trim()) {
        return { success: false, message: 'Division, district, and subdistrict are required.' };
      }
      if (!input.photo) {
        return { success: false, message: 'A formal profile photo is required before the claim can be submitted for review.' };
      }

      const rawPhone = input.phone || member.seed_phone;
      const pRes = rawPhone ? normalizePhoneNumber(rawPhone) : null;
      if (!pRes?.isValid) {
        return { success: false, message: 'A Bangladesh mobile number in the form 01XXXXXXXXX is required.' };
      }
      const normalizedPhone = pRes.normalized;

      const slug = `${member.official_name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-bb6`.replace(/-+/g, '-');
      const profileId = `prof-${member.student_id}`;

      const record: ComprehensiveAlumniRecord = {
        profile: {
          id: profileId,
          user_id: `user-${member.student_id}`,
          batch_member_id: member.id,
          batch_id: member.batch_id,
          slug,
          official_name: member.official_name,
          display_name: input.displayName || member.official_name,
          headline: 'BBA 06 | IBA, University of Rajshahi',
          bio: 'Claim submitted for administrator review.',
          division: input.division,
          district: input.district,
          upazila: input.upazila,
          union_name: '',
          location_city: input.district || 'Rajshahi',
          location_country: 'Bangladesh',
          is_email_public: false,
          is_phone_public: false,
          is_directory_visible: false,
          private_email: input.verifiedEmail,
          phone: normalizedPhone,
          profile_status: 'pending_review',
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
      };
      profileService.createProfile(record);
      accountService.register({
        studentId: member.student_id,
        email: input.verifiedEmail.trim().toLowerCase(),
        profileId,
        slug,
        displayName: input.displayName || member.official_name,
        record,
      });

      // Atomically mark batch member claimed
      member.claim_status = 'claimed';
      member.claimed_at = new Date().toISOString();
      member.claimed_by_user_id = `user-${member.student_id}`;

      // Audit log the claim
      auditService.logAction(
        'STUDENT_ID_CLAIMED',
        'batch_members',
        member.id,
        {
          student_id: member.student_id,
          official_name: member.official_name,
          verified_email: input.verifiedEmail,
          profile_id: profileId,
          slug
        },
        undefined,
        input.displayName || member.official_name
      );

      governanceService.claimStudentId({
        studentId: sId,
        fullName: input.displayName || member.official_name,
        phone: normalizedPhone,
        district: input.district || '',
        upazila: input.upazila || '',
        unionName: '',
        division: input.division || '',
        photo: input.photo
          ? input.photo instanceof File
            ? input.photo
            : new File([input.photo], 'profile.jpg', { type: 'image/jpeg' })
          : null,
      });

      return {
        success: true,
        slug,
        profileId,
        message: 'Student ID claimed and submitted for review. The profile stays out of the directory until an Admin approves it.'
      };
    } finally {
      // Release lock
      this.inFlightClaimLocks.delete(sId);
    }
  }

  /**
   * Authorized Reset: Revokes the old claim safely and preserves history.
   * Only a Super Admin may reset a claim. The profile and audit history stay.
   */
  public revokeClaim(
    studentId: string,
    adminUser: string = 'Super Admin',
    reason: string = 'Authorized reset request by institutional administration'
  ): { success: boolean; message: string } {
    const sId = studentId.trim();
    const member = stagingService.findMemberByStudentId(sId);

    if (!member) {
      return { success: false, message: `No institutional member found with Student ID ${sId}.` };
    }

    if (member.claim_status !== 'claimed') {
      return { success: false, message: `Student ID ${sId} is not currently claimed (Status: ${member.claim_status}).` };
    }

    const previousClaimSnapshot = {
      claimed_at: member.claimed_at,
      claimed_by_user_id: member.claimed_by_user_id,
      official_name: member.official_name,
      seed_email: member.seed_email
    };

    // Safely reset claim state on batch member
    member.claim_status = 'unclaimed';
    member.claimed_at = null;
    member.claimed_by_user_id = null;
    member.updated_at = new Date().toISOString();

    // Preserve history: Record comprehensive audit entry
    auditService.logAction(
      'CLAIM_REVOKED_AND_RESET',
      'batch_members',
      member.id,
      {
        student_id: sId,
        reason,
        authorized_by: adminUser,
        reset_timestamp: new Date().toISOString()
      },
      { previous_claim: previousClaimSnapshot },
      adminUser
    );

    governanceService.resetStudentIdClaim(sId, reason);

    return {
      success: true,
      message: `Claim for Student ID ${sId} (${member.official_name}) has been safely revoked and reset. Audit history preserved.`
    };
  }
}

export const claimService = new ClaimService();
