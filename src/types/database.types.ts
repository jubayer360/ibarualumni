/**
-- IBA UNIVERSITY OF RAJSHAHI ALUMNI DIRECTORY
-- Master TypeScript Type Definitions v2.0
-- Matches PostgreSQL / Supabase Schema Exactly
*/

export type AppRole = 'super_admin' | 'admin' | 'alumni' | 'viewer';

export type BatchStatus = 'graduated' | 'current' | 'archived';

export type BatchMemberStatus = 'unclaimed' | 'claim_pending' | 'claimed' | 'archived';

export type ProfileStatus = 'draft' | 'pending_review' | 'published' | 'rejected' | 'archived';

export type PublicationStatus = 'draft' | 'pending_review' | 'published' | 'rejected' | 'archived';

export type VerificationStatus = 'unverified' | 'student_id_verified' | 'admin_verified' | 'verified' | 'rejected';

export type SubmissionStatus = 'pending' | 'in_review' | 'approved' | 'rejected' | 'changes_requested' | 'deleted' | 'withdrawn';

export type DuplicateType = 'exact_duplicate' | 'conflicting_contact' | 'name_discrepancy' | 'none';

export interface BatchMemberStaging {
  id: string;
  batch_code: string;
  student_id: string;
  raw_name: string;
  raw_email: string;
  raw_phone: string;
  row_hash: string;
  is_duplicate: boolean;
  duplicate_type: DuplicateType;
  resolved: boolean;
  resolution_notes?: string;
  created_at: string;
}

export type EmploymentType = 'full_time' | 'part_time' | 'self_employed' | 'freelance' | 'contract' | 'internship' | 'founder' | 'campus_ambassador';

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  self_employed: 'Self-employed',
  freelance: 'Freelance',
  contract: 'Contract',
  internship: 'Internship',
  founder: 'Founder',
  campus_ambassador: 'Campus ambassador',
};

export type ActivityType = 
  | 'Club'
  | 'Competition'
  | 'Leadership'
  | 'Volunteering'
  | 'Campus Ambassador'
  | 'Award'
  | 'Project'
  | 'Entrepreneurship'
  | 'Certification'
  | 'Other';

export type CustomFieldType = 
  | 'text'
  | 'long_text'
  | 'number'
  | 'boolean'
  | 'date'
  | 'select'
  | 'multi_select'
  | 'url'
  | 'email';

export interface AcademicProgram {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Batch {
  id: string;
  program_id?: string;
  program_label?: string;   // Short program name from academic_programs, e.g. "BBA" or "MBA"
  batch_number?: number;
  name: string;             // Display name, e.g. "BBA 06"
  code: string;             // Canonical code, e.g. "BB6"
  admission_year?: number;
  graduation_year?: number | null;
  status: BatchStatus;
  description?: string;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudentIdImport {
  id: string;
  file_name: string;
  uploaded_by: string;
  status: 'preview' | 'completed' | 'completed_with_errors' | 'failed' | 'cancelled';
  total_rows: number;
  valid_rows: number;
  inserted_rows: number;
  updated_rows: number;
  duplicate_rows: number;
  invalid_rows: number;
  error_report: Array<{ row: number; student_id: string; error: string }>;
  created_at: string;
  completed_at?: string | null;
}

export interface StudentIdRegistry {
  id: string;
  student_id: string;
  program_id: string;
  batch_id: string;
  import_id?: string | null;
  claim_status: 'available' | 'claimed' | 'disabled';
  claimed_profile_id?: string | null;
  claimed_auth_user_id?: string | null;
  claimed_at?: string | null;
  enabled: boolean;
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface BatchMember {
  id: string;
  batch_id: string;
  student_id: string;
  official_name: string;
  seed_email: string | null;
  secondary_email: string | null;
  seed_phone: string | null;
  source: string;
  import_status: 'imported' | 'reviewed' | 'ready';
  claim_status: BatchMemberStatus;
  has_duplicate_flag: boolean;
  duplicate_notes?: string;
  claimed_by_user_id: string | null;
  claimed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Industry {
  id: string;
  name: string;
  slug: string;
  description?: string;
  is_active: boolean;
  created_at: string;
}

export interface Organization {
  id: string;
  industry_id: string | null;
  name: string;
  normalized_name: string;
  slug: string;
  logo_url?: string;
  logo_path?: string;
  website?: string;
  website_url?: string;
  headquarters_city?: string;
  country: string;
  description?: string;
  is_active: boolean;
  is_verified: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface JobRole {
  id: string;
  name: string;
  normalized_name: string;
  slug: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrganizationAlias {
  id: string;
  organization_id: string;
  alias_name: string;
  created_at: string;
}

export interface EmploymentHistory {
  id: string;
  profile_id: string;
  organization_id: string;
  company_id?: string;
  custom_company_name?: string;
  job_role_id?: string;
  /** Slug of the linked catalog role; the title links to /roles/<slug> when set. */
  job_role_slug?: string;
  job_role_name?: string;
  job_title: string;
  department?: string;
  /** Unset when the role was saved without a type. */
  employment_type?: EmploymentType;
  industry_id?: string | null;
  location_city?: string;
  location_country?: string;
  start_date: string;       // YYYY-MM or YYYY
  end_date: string | null;  // null if is_current
  is_current: boolean;
  description?: string;
  verification_status: VerificationStatus;
  created_at: string;
}

export interface EducationHistory {
  id: string;
  profile_id: string;
  institution: string;
  institution_id?: string;
  degree: string;
  field_of_study?: string;
  start_year: number;
  end_year: number | null;
  description?: string;
  created_at: string;
}

export interface IBAJourneyItem {
  activity_type: ActivityType;
  name: string;
  organization?: string;
  role?: string;
  result?: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  link?: string;
}

export interface ProfileActivity extends IBAJourneyItem {
  id: string;
  profile_id: string;
  verification_status: VerificationStatus;
  created_at: string;
}

export interface SocialLink {
  id: string;
  profile_id: string;
  platform: 'linkedin' | 'github' | 'facebook' | 'x' | 'website' | 'email';
  url: string;
  is_public: boolean;
  created_at: string;
}

export interface AlumniProfile {
  id: string;
  user_id: string | null;
  batch_member_id: string | null;
  student_id_registry_id?: string | null;
  /** Random 4-character public ID (a-z, 0-9). Profiles are shown at /profile/<public_uid>. */
  public_uid?: string;
  /** False for a roster name with no approved profile yet (name and batch only). */
  is_verified?: boolean;
  batch_id: string;
  batch_code?: string;
  program_id?: string;
  
  slug: string;
  public_slug?: string;
  official_name: string;
  display_name: string;
  preferred_name?: string;
  headline?: string;
  bio?: string;
  avatar_url?: string;
  profile_photo_path?: string;
  
  // Fast cached pointers for search
  current_job_title?: string;
  current_organization_id?: string;
  current_organization_name?: string;
  
  // Bangladesh Administrative Geo Locations
  division?: string;
  district?: string;        // Zila
  upazila?: string;
  union_name?: string;
  
  // Global Locations
  location_city?: string;
  location_country: string;
  
  // Privacy
  is_email_public: boolean;
  is_phone_public: boolean;
  is_directory_visible: boolean;
  /** The member turned off contact sharing: other members do not get their phone or email. */
  contact_hidden?: boolean;
  
  // Sensitive contact
  private_email?: string;
  contact_email?: string;
  phone?: string;
  phone_local?: string;
  
  // Lifecycle & Publication States
  profile_status: ProfileStatus;
  publication_status?: PublicationStatus;
  verification_status: VerificationStatus;
  source_type?: string;
  verified_by?: string;
  verified_at?: string;
  published_by?: string;
  published_at?: string;
  
  created_at: string;
  updated_at: string;
}

export interface SubmissionVersion {
  id: string;
  submission_id: string;
  version_number: number;
  payload: Record<string, unknown>;
  validation_result: Record<string, unknown>;
  created_by?: string;
  created_at: string;
}

export interface ProfileSubmission {
  id: string;
  profile_id?: string | null;
  submission_type?: string;
  source_type?: string;
  batch_member_id?: string | null;
  existing_profile_id?: string | null;
  submitter_name: string;
  submitter_email: string;
  submitter_phone?: string;
  normalized_phone?: string;
  student_id?: string;
  batch_code: string;
  batch_name?: string;
  submission_data: {
    headline?: string;
    bio?: string;
    current_company?: string;
    current_company_id?: string; // Canonical Organization UUID
    current_role?: string;
    current_role_id?: string;
    job_role_id?: string;
    industry?: string;
    city?: string;
    country?: string;
    division?: string;
    district?: string;
    upazila?: string;
    union_name?: string;
    linkedin_url?: string;
    employment?: Array<{
      organization_name: string;
      job_title: string;
      employment_type?: EmploymentType;
      is_current: boolean;
      start_year: string;
      end_year?: string;
      description?: string;
    }>;
    activities?: Array<{
      activity_type: ActivityType;
      name: string;
      role?: string;
      result?: string;
    }>;
  };
  status: SubmissionStatus;
  reviewer_notes?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
  updated_at?: string;
}

export interface ApprovalEvent {
  id: string;
  submission_id: string;
  submission_version_id?: string | null;
  action: 'approved' | 'rejected' | 'deleted' | 'returned_for_changes' | 'reopened';
  actor_user_id: string;
  note?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface ReferenceDataSuggestion {
  id: string;
  entity_type: 'company' | 'job_role' | 'industry' | 'organization' | 'activity' | 'institution';
  proposed_name: string;
  normalized_name: string;
  status: 'pending' | 'approved' | 'rejected' | 'merged';
  resolved_company_id?: string | null;
  resolved_job_role_id?: string | null;
  submitted_by?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  created_at: string;
}

export interface CustomField {
  id: string;
  name: string;
  field_key: string;
  field_type: CustomFieldType;
  description?: string;
  is_required: boolean;
  is_public_default: boolean;
  is_filterable: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface CustomFieldOption {
  id: string;
  custom_field_id: string;
  label: string;
  value: string;
  sort_order: number;
}

export interface ProfileFieldValue {
  id: string;
  profile_id: string;
  custom_field_id: string;
  value_text?: string;
  value_number?: number;
  value_boolean?: boolean;
  value_date?: string;
  value_json?: unknown;
  is_public: boolean;
}

export interface AuditLog {
  id: string;
  actor_id?: string;
  actor_name: string;
  actor_role?: string;
  action: string;
  entity_type: string;
  entity_id: string;
  profile_id?: string | null;
  submission_id?: string | null;
  old_data?: Record<string, unknown> | null;
  new_data?: Record<string, unknown> | null;
  metadata?: Record<string, unknown>;
  ip_address?: string;
  source?: string;
  created_at: string;
}
