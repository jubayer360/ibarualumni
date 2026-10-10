import { getSupabase, STORAGE_BUCKETS } from '../lib/supabase';

async function sessionClient() {
  const client = getSupabase();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  if (!data.session) return null;
  return client;
}

function report(action: string, error: { message: string } | null) {
  if (error) console.warn(`[governance] ${action}: ${error.message}`);
}

export interface ClaimStudentIdInput {
  studentId: string;
  fullName: string;
  phone: string;
  district: string;
  upazila: string;
  unionName: string;
  division?: string;
  photo?: File | null;
}

/**
 * Calls the versioned database functions when a Supabase session exists.
 * Authorization is enforced inside those functions, not by the UI.
 */
export const governanceService = {
  submitAlumniData(payload: Record<string, unknown>) {
    void sessionClient().then(async (client) => {
      if (!client) return;
      const { error } = await client.rpc('submit_alumni_data', { p_payload: payload });
      report('submit_alumni_data', error);
    });
  },

  saveAndApprove(submissionId: string, edits: Record<string, unknown>, expectedVersion = 1) {
    void sessionClient().then(async (client) => {
      if (!client) return;
      const { error } = await client.rpc('save_and_approve_submission', {
        p_submission_id: submissionId,
        p_edits: { ...edits, expected_version: expectedVersion },
      });
      report('save_and_approve_submission', error);
    });
  },

  deletePending(submissionId: string, reason: string, expectedVersion?: number) {
    void sessionClient().then(async (client) => {
      if (!client) return;
      const { error } = await client.rpc('delete_pending_submission', {
        p_submission_id: submissionId,
        p_reason: reason,
        p_expected_version: expectedVersion ?? null,
      });
      report('delete_pending_submission', error);
    });
  },

  createCompanyForSubmission(submissionId: string, name: string, industryId: string | null, city: string, website: string) {
    void sessionClient().then(async (client) => {
      if (!client) return;
      const { error } = await client.rpc('create_company_for_submission', {
        p_submission_id: submissionId,
        p_name: name,
        p_industry_id: industryId,
        p_city: city,
        p_website: website,
      });
      report('create_company_for_submission', error);
    });
  },

  previewStudentIdImport(fileName: string, rows: Array<Record<string, string>>, batchId?: string | null) {
    void sessionClient().then(async (client) => {
      if (!client) return;
      const { error } = await client.rpc('preview_student_id_import', {
        p_file_name: fileName,
        p_rows: rows,
        p_batch_id: batchId ?? null,
      });
      report('preview_student_id_import', error);
    });
  },

  commitStudentIdImport(importId: string) {
    void sessionClient().then(async (client) => {
      if (!client) return;
      const { error } = await client.rpc('commit_student_id_import', { p_import_id: importId });
      report('commit_student_id_import', error);
    });
  },

  claimStudentId(input: ClaimStudentIdInput) {
    void sessionClient().then(async (client) => {
      if (!client) return;
      const { data } = await client.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId || !input.photo) return;

      const safeName = input.photo.name.replace(/[^A-Za-z0-9._-]/g, '').slice(0, 80) || 'photo.jpg';
      const photoPath = `${userId}/${crypto.randomUUID()}-${safeName}`;
      const upload = await client.storage.from(STORAGE_BUCKETS.PROFILE_PHOTOS).upload(photoPath, input.photo, {
        upsert: false,
        contentType: input.photo.type || 'image/jpeg',
      });
      if (upload.error) {
        report('profile photo upload', upload.error);
        return;
      }

      const { error } = await client.rpc('claim_student_id', {
        p_student_id: input.studentId,
        p_full_name: input.fullName,
        p_phone: input.phone,
        p_district: input.district,
        p_upazila: input.upazila,
        p_union_name: input.unionName,
        p_photo_path: photoPath,
        p_division: input.division ?? null,
      });
      report('claim_student_id', error);
    });
  },

  resetStudentIdClaim(studentId: string, reason: string) {
    void sessionClient().then(async (client) => {
      if (!client) return;
      const { error } = await client.rpc('reset_student_id_claim', {
        p_student_id: studentId,
        p_reason: reason,
      });
      report('reset_student_id_claim', error);
    });
  },

  reviewDecision(
    submissionId: string,
    action: 'rejected' | 'returned_for_changes',
    note: string,
    expectedVersion: number
  ) {
    void sessionClient().then(async (client) => {
      if (!client) return;
      const { error } = await client.rpc('review_submission_decision', {
        p_submission_id: submissionId,
        p_action: action,
        p_note: note,
        p_expected_version: expectedVersion,
      });
      report('review_submission_decision', error);
    });
  },
};
