-- ==============================================================================
-- IBA UNIVERSITY OF RAJSHAHI ALUMNI DIRECTORY
-- Production Database Schema v2.0 (Supabase Postgres)
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ------------------------------------------------------------------------------
-- 1. ACCOUNTS & ROLES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    role TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'alumni', 'viewer')),
    granted_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_user_role UNIQUE (user_id)
);

-- ------------------------------------------------------------------------------
-- 2. ACADEMIC PROGRAMS & BATCHES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_programs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.batches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    program_id UUID NOT NULL REFERENCES public.academic_programs(id) ON DELETE RESTRICT,
    batch_number INTEGER NOT NULL,
    display_name TEXT NOT NULL,
    admission_year INTEGER,
    graduation_year INTEGER,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_program_batch UNIQUE (program_id, batch_number)
);

-- ------------------------------------------------------------------------------
-- 3. STUDENT ID REGISTRY & IMPORTS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_id_imports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    file_name TEXT NOT NULL,
    uploaded_by UUID NOT NULL REFERENCES auth.users(id),
    status TEXT NOT NULL CHECK (status IN ('preview', 'completed', 'completed_with_errors', 'failed', 'cancelled')),
    total_rows INTEGER NOT NULL DEFAULT 0,
    valid_rows INTEGER NOT NULL DEFAULT 0,
    inserted_rows INTEGER NOT NULL DEFAULT 0,
    updated_rows INTEGER NOT NULL DEFAULT 0,
    duplicate_rows INTEGER NOT NULL DEFAULT 0,
    invalid_rows INTEGER NOT NULL DEFAULT 0,
    error_report JSONB NOT NULL DEFAULT '[]'::jsonb,
    batch_id UUID REFERENCES public.batches(id) ON DELETE RESTRICT,
    preview_payload JSONB,
    result_summary JSONB,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.student_id_registry (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id TEXT NOT NULL UNIQUE,
    program_id UUID NOT NULL REFERENCES public.academic_programs(id) ON DELETE RESTRICT,
    batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE RESTRICT,
    import_id UUID REFERENCES public.student_id_imports(id) ON DELETE SET NULL,
    claim_status TEXT NOT NULL DEFAULT 'available' CHECK (claim_status IN ('available', 'claimed', 'disabled')),
    claimed_profile_id UUID,
    claimed_auth_user_id UUID REFERENCES auth.users(id),
    claimed_at TIMESTAMPTZ,
    enabled BOOLEAN NOT NULL DEFAULT true,
    official_name TEXT,
    seed_email TEXT,
    secondary_email TEXT,
    seed_phone TEXT,
    normalized_phone TEXT,
    admin_notes TEXT,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.student_id_claim_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id_registry_id UUID NOT NULL REFERENCES public.student_id_registry(id) ON DELETE RESTRICT,
    event_type TEXT NOT NULL CHECK (event_type IN ('claim_started', 'claim_completed', 'claim_failed', 'claim_reset', 'disabled', 'enabled', 'corrected')),
    actor_user_id UUID REFERENCES auth.users(id),
    related_profile_id UUID,
    related_auth_user_id UUID REFERENCES auth.users(id),
    reason TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 4. ALUMNI PROFILES & ACCOUNT BINDINGS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.alumni_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    public_slug TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    preferred_name TEXT,
    program_id UUID NOT NULL REFERENCES public.academic_programs(id) ON DELETE RESTRICT,
    batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE RESTRICT,
    student_id_registry_id UUID NOT NULL UNIQUE REFERENCES public.student_id_registry(id) ON DELETE CASCADE,
    profile_photo_path TEXT,
    bio TEXT,
    division TEXT,
    district TEXT,
    upazila TEXT,
    union_name TEXT,
    contact_email TEXT,
    phone_local TEXT,
    headline TEXT,
    graduation_year INTEGER,
    share_contact_email BOOLEAN NOT NULL DEFAULT false,
    share_phone BOOLEAN NOT NULL DEFAULT false,
    academic_status TEXT DEFAULT 'Graduated',
    career_status TEXT DEFAULT 'Professional',
    profile_state TEXT NOT NULL DEFAULT 'active' CHECK (profile_state IN ('active', 'archived', 'merged')),
    publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'pending_review', 'published', 'rejected', 'archived')),
    verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'student_id_verified', 'admin_verified')),
    source_type TEXT NOT NULL CHECK (source_type IN ('student_onboarding', 'alumni_self_submission', 'viewer_submission', 'admin_entry', 'super_admin_entry', 'import')),
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    published_by UUID REFERENCES auth.users(id),
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Back-link foreign key from registry to profile
ALTER TABLE public.student_id_registry 
    DROP CONSTRAINT IF EXISTS fk_claimed_profile;
ALTER TABLE public.student_id_registry
    ADD CONSTRAINT fk_claimed_profile FOREIGN KEY (claimed_profile_id) REFERENCES public.alumni_profiles(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.profile_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    status TEXT NOT NULL CHECK (status IN ('active', 'revoked')),
    linked_by UUID REFERENCES auth.users(id),
    linked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_by UUID REFERENCES auth.users(id),
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.profile_social_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    platform TEXT NOT NULL,
    url TEXT NOT NULL,
    label TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_profile_platform_url UNIQUE (profile_id, platform, url)
);

-- ------------------------------------------------------------------------------
-- 5. CANONICAL EMPLOYMENT & REFERENCES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.industries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.companies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    logo_path TEXT,
    logo_url TEXT,
    website_url TEXT,
    industry_id UUID REFERENCES public.industries(id) ON DELETE SET NULL,
    description TEXT,
    headquarters TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.job_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.job_functions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.employment_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.employment_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    company_id UUID REFERENCES public.companies(id) ON DELETE RESTRICT,
    job_role_id UUID REFERENCES public.job_roles(id) ON DELETE RESTRICT,
    job_function_id UUID REFERENCES public.job_functions(id) ON DELETE SET NULL,
    employment_type_id UUID REFERENCES public.employment_types(id) ON DELETE SET NULL,
    custom_company_name TEXT,
    custom_job_title TEXT,
    location_text TEXT,
    start_date DATE,
    end_date DATE,
    is_current BOOLEAN NOT NULL DEFAULT false,
    canonical_exception BOOLEAN NOT NULL DEFAULT false,
    exception_reason TEXT,
    description TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT employment_records_dates_ok CHECK (
        (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
        AND (NOT is_current OR end_date IS NULL)
    ),
    CONSTRAINT employment_records_canonical_ref CHECK (
        (company_id IS NOT NULL AND job_role_id IS NOT NULL)
        OR (
            canonical_exception
            AND exception_reason IS NOT NULL
            AND btrim(exception_reason) <> ''
        )
    )
);

-- ------------------------------------------------------------------------------
-- 6. ACTIVITIES & ORGANIZATIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE,
    website_url TEXT,
    logo_path TEXT,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.activities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    activity_type_id UUID NOT NULL REFERENCES public.activity_types(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    description TEXT,
    website_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.alumni_activities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    activity_id UUID REFERENCES public.activities(id) ON DELETE RESTRICT,
    custom_activity_name TEXT,
    role_title TEXT,
    start_date DATE,
    end_date DATE,
    is_current BOOLEAN NOT NULL DEFAULT false,
    description TEXT,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT alumni_activities_dates_ok CHECK (
        (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
        AND (NOT is_current OR end_date IS NULL)
    ),
    CONSTRAINT alumni_activities_identity_ok CHECK (
        activity_id IS NOT NULL
        OR (custom_activity_name IS NOT NULL AND btrim(custom_activity_name) <> '')
    )
);

-- ------------------------------------------------------------------------------
-- 7. SUPPLEMENTARY EDUCATION, SKILLS & ACHIEVEMENTS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.institutions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE,
    website_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.education_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    institution_id UUID REFERENCES public.institutions(id) ON DELETE RESTRICT,
    custom_institution_name TEXT,
    degree TEXT,
    field_of_study TEXT,
    start_year INTEGER,
    end_year INTEGER,
    description TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT education_history_years_ok CHECK (
        (start_year IS NULL OR start_year BETWEEN 1950 AND 2100)
        AND (end_year IS NULL OR end_year BETWEEN 1950 AND 2100)
        AND (end_year IS NULL OR start_year IS NULL OR end_year >= start_year)
    ),
    CONSTRAINT education_history_institution_ok CHECK (
        institution_id IS NOT NULL
        OR (custom_institution_name IS NOT NULL AND btrim(custom_institution_name) <> '')
    )
);

CREATE TABLE IF NOT EXISTS public.skills (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.alumni_skills (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
    proficiency TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_profile_skill UNIQUE (profile_id, skill_id)
);

CREATE TABLE IF NOT EXISTS public.certifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE,
    issuer TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.alumni_certifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    certification_id UUID REFERENCES public.certifications(id) ON DELETE SET NULL,
    custom_name TEXT,
    issuer TEXT,
    issue_date DATE,
    expiry_date DATE,
    credential_url TEXT,
    credential_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT alumni_certifications_dates_ok CHECK (
        expiry_date IS NULL OR issue_date IS NULL OR expiry_date >= issue_date
    ),
    CONSTRAINT alumni_certifications_identity_ok CHECK (
        certification_id IS NOT NULL
        OR (custom_name IS NOT NULL AND btrim(custom_name) <> '')
    )
);

CREATE TABLE IF NOT EXISTS public.achievements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    issuer_or_organization TEXT,
    achievement_date DATE,
    description TEXT,
    url TEXT,
    kind TEXT CHECK (kind IS NULL OR kind IN ('campus_ambassador', 'competition')),
    company_name TEXT,
    position TEXT,
    organizer TEXT,
    event_name TEXT,
    year INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 8. CUSTOM FIELD DEFINITIONS & VALUES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.custom_field_definitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type TEXT NOT NULL DEFAULT 'alumni_profile',
    field_key TEXT NOT NULL,
    label TEXT NOT NULL,
    description TEXT,
    value_type TEXT NOT NULL CHECK (value_type IN ('text', 'long_text', 'integer', 'decimal', 'boolean', 'date', 'url', 'single_select', 'multi_select')),
    is_required BOOLEAN NOT NULL DEFAULT false,
    is_public BOOLEAN NOT NULL DEFAULT false,
    is_searchable BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 0,
    validation_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_entity_field_key UNIQUE (entity_type, field_key)
);

CREATE TABLE IF NOT EXISTS public.custom_field_options (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    field_definition_id UUID NOT NULL REFERENCES public.custom_field_definitions(id) ON DELETE CASCADE,
    value TEXT NOT NULL,
    label TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT unique_field_option UNIQUE (field_definition_id, value)
);

CREATE TABLE IF NOT EXISTS public.profile_field_values (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    field_definition_id UUID NOT NULL REFERENCES public.custom_field_definitions(id) ON DELETE CASCADE,
    value_json JSONB NOT NULL,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_profile_field_value UNIQUE (profile_id, field_definition_id)
);

-- ------------------------------------------------------------------------------
-- 9. SUBMISSION ENGINE, VERSIONS & APPROVAL
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    submission_type TEXT NOT NULL CHECK (submission_type IN ('new_profile', 'profile_update', 'employment_update', 'activity_update', 'education_update', 'reference_suggestion', 'other')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft', 'pending', 'in_review', 'approved', 'rejected', 'deleted', 'withdrawn')),
    submitted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    submitted_as_role TEXT,
    source_type TEXT NOT NULL CHECK (source_type IN ('student_onboarding', 'alumni_self_submission', 'viewer_submission', 'admin_entry', 'super_admin_entry', 'import')),
    summary TEXT,
    current_version INTEGER NOT NULL DEFAULT 1,
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_note TEXT,
    normalized_phone TEXT,
    current_company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.submission_versions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    payload JSONB NOT NULL,
    validation_result JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_submission_version UNIQUE (submission_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.approval_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
    submission_version_id UUID REFERENCES public.submission_versions(id) ON DELETE RESTRICT,
    action TEXT NOT NULL CHECK (action IN ('approved', 'rejected', 'deleted', 'returned_for_changes', 'reopened')),
    actor_user_id UUID NOT NULL REFERENCES auth.users(id),
    note TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reference_data_suggestions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type TEXT NOT NULL CHECK (entity_type IN ('company', 'job_role', 'industry', 'organization', 'activity', 'institution', 'skill', 'certification')),
    proposed_name TEXT NOT NULL,
    normalized_name TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'merged', 'cancelled')),
    resolved_company_id UUID REFERENCES public.companies(id) ON DELETE RESTRICT,
    resolved_job_role_id UUID REFERENCES public.job_roles(id) ON DELETE RESTRICT,
    resolved_industry_id UUID REFERENCES public.industries(id) ON DELETE RESTRICT,
    resolved_organization_id UUID REFERENCES public.organizations(id) ON DELETE RESTRICT,
    resolved_activity_id UUID REFERENCES public.activities(id) ON DELETE RESTRICT,
    resolved_institution_id UUID REFERENCES public.institutions(id) ON DELETE RESTRICT,
    resolved_skill_id UUID REFERENCES public.skills(id) ON DELETE RESTRICT,
    resolved_certification_id UUID REFERENCES public.certifications(id) ON DELETE RESTRICT,
    submitted_by UUID REFERENCES auth.users(id),
    reviewed_by UUID REFERENCES auth.users(id),
    reviewed_at TIMESTAMPTZ,
    review_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 10. AUDIT LOGS & GOVERNANCE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_user_id UUID,
    actor_role TEXT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    profile_id UUID,
    submission_id UUID,
    before_data JSONB,
    after_data JSONB,
    source TEXT NOT NULL DEFAULT 'application',
    request_id TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_change_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    target_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    old_role TEXT,
    new_role TEXT NOT NULL,
    changed_by UUID NOT NULL REFERENCES auth.users(id),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.profile_account_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE RESTRICT,
    auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    event_type TEXT NOT NULL CHECK (event_type IN ('linked', 'revoked', 'relinked')),
    actor_user_id UUID REFERENCES auth.users(id) ON DELETE RESTRICT,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.student_id_claim_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_user_id UUID REFERENCES auth.users(id) ON DELETE RESTRICT,
    outcome TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    setting_key TEXT NOT NULL UNIQUE,
    setting_value JSONB NOT NULL,
    description TEXT,
    updated_by UUID REFERENCES auth.users(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 11. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_id_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_id_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_id_claim_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.industries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_functions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employment_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.education_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_field_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_field_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_field_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reference_data_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_change_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_account_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_id_claim_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- GOVERNANCE, PRIVACY, AND ATOMIC DIRECTORY OPERATIONS
-- Version: 2026.10.10_003
-- Canonical behavior lives in supabase/migrations/003_sql_alignment.sql.
-- This snapshot includes that migration so a clean install matches it.
-- Do not maintain supabase/governance.sql as a second copy.
-- ==============================================================================

-- ==============================================================================
-- IBA RU Alumni Directory — SQL alignment (review 2026-10-10)
-- Canonical migration. schema.sql is the clean-install snapshot of this result.
-- governance.sql is retired and must not be edited as a second copy.
--
-- Access matrix (browser roles; writes go through the functions below):
--   anon: no directory tables, profiles, history, or registry.
--   authenticated viewer/alumni: published public profile columns only;
--     related published rows; opted-in contacts via directory_shared_contacts;
--     own role, own submission, own profile link. No phone/email/SID columns.
--   admin: review RPCs, registry and approval reads, private profile RPC.
--   super admin: admin rights plus SID import commit, claim reset, batches,
--     role assignment, catalog deactivation, audit, and relink.
--   No table has a blanket INSERT/UPDATE/DELETE policy.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Columns, history protection, and integrity
-- ------------------------------------------------------------------------------

ALTER TABLE public.alumni_profiles
  ADD COLUMN IF NOT EXISTS share_contact_email BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS share_phone BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.employment_records
  ADD COLUMN IF NOT EXISTS canonical_exception BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS exception_reason TEXT;

ALTER TABLE public.student_id_imports
  ADD COLUMN IF NOT EXISTS batch_id UUID REFERENCES public.batches(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS preview_payload JSONB,
  ADD COLUMN IF NOT EXISTS result_summary JSONB,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

ALTER TABLE public.reference_data_suggestions
  ADD COLUMN IF NOT EXISTS resolved_industry_id UUID REFERENCES public.industries(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS resolved_organization_id UUID REFERENCES public.organizations(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS resolved_activity_id UUID REFERENCES public.activities(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS resolved_institution_id UUID REFERENCES public.institutions(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS resolved_skill_id UUID REFERENCES public.skills(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS resolved_certification_id UUID REFERENCES public.certifications(id) ON DELETE RESTRICT;

UPDATE public.employment_records
SET
  canonical_exception = true,
  exception_reason = coalesce(nullif(btrim(exception_reason), ''), 'Backfilled before canonical company and role were required')
WHERE company_id IS NULL OR job_role_id IS NULL;

UPDATE public.education_history
SET custom_institution_name = 'Unspecified'
WHERE institution_id IS NULL
  AND (custom_institution_name IS NULL OR btrim(custom_institution_name) = '');

UPDATE public.alumni_activities
SET custom_activity_name = 'Unspecified'
WHERE activity_id IS NULL
  AND (custom_activity_name IS NULL OR btrim(custom_activity_name) = '');

UPDATE public.alumni_certifications
SET custom_name = 'Unspecified'
WHERE certification_id IS NULL
  AND (custom_name IS NULL OR btrim(custom_name) = '');

ALTER TABLE public.employment_records DROP CONSTRAINT IF EXISTS employment_records_dates_ok;
ALTER TABLE public.employment_records
  ADD CONSTRAINT employment_records_dates_ok CHECK (
    (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
    AND (NOT is_current OR end_date IS NULL)
  );

ALTER TABLE public.employment_records DROP CONSTRAINT IF EXISTS employment_records_canonical_ref;
ALTER TABLE public.employment_records
  ADD CONSTRAINT employment_records_canonical_ref CHECK (
    (company_id IS NOT NULL AND job_role_id IS NOT NULL)
    OR (canonical_exception AND exception_reason IS NOT NULL AND btrim(exception_reason) <> '')
  );

ALTER TABLE public.education_history DROP CONSTRAINT IF EXISTS education_history_years_ok;
ALTER TABLE public.education_history
  ADD CONSTRAINT education_history_years_ok CHECK (
    (start_year IS NULL OR start_year BETWEEN 1950 AND 2100)
    AND (end_year IS NULL OR end_year BETWEEN 1950 AND 2100)
    AND (end_year IS NULL OR start_year IS NULL OR end_year >= start_year)
  );

ALTER TABLE public.education_history DROP CONSTRAINT IF EXISTS education_history_institution_ok;
ALTER TABLE public.education_history
  ADD CONSTRAINT education_history_institution_ok CHECK (
    institution_id IS NOT NULL
    OR (custom_institution_name IS NOT NULL AND btrim(custom_institution_name) <> '')
  );

ALTER TABLE public.alumni_activities DROP CONSTRAINT IF EXISTS alumni_activities_dates_ok;
ALTER TABLE public.alumni_activities
  ADD CONSTRAINT alumni_activities_dates_ok CHECK (
    (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
    AND (NOT is_current OR end_date IS NULL)
  );

ALTER TABLE public.alumni_activities DROP CONSTRAINT IF EXISTS alumni_activities_identity_ok;
ALTER TABLE public.alumni_activities
  ADD CONSTRAINT alumni_activities_identity_ok CHECK (
    activity_id IS NOT NULL
    OR (custom_activity_name IS NOT NULL AND btrim(custom_activity_name) <> '')
  );

ALTER TABLE public.alumni_certifications DROP CONSTRAINT IF EXISTS alumni_certifications_dates_ok;
ALTER TABLE public.alumni_certifications
  ADD CONSTRAINT alumni_certifications_dates_ok CHECK (
    expiry_date IS NULL OR issue_date IS NULL OR expiry_date >= issue_date
  );

ALTER TABLE public.alumni_certifications DROP CONSTRAINT IF EXISTS alumni_certifications_identity_ok;
ALTER TABLE public.alumni_certifications
  ADD CONSTRAINT alumni_certifications_identity_ok CHECK (
    certification_id IS NOT NULL
    OR (custom_name IS NOT NULL AND btrim(custom_name) <> '')
  );

-- History must not disappear because a parent row is deleted.
ALTER TABLE public.student_id_claim_events DROP CONSTRAINT IF EXISTS student_id_claim_events_student_id_registry_id_fkey;
ALTER TABLE public.student_id_claim_events
  ADD CONSTRAINT student_id_claim_events_student_id_registry_id_fkey
  FOREIGN KEY (student_id_registry_id) REFERENCES public.student_id_registry(id) ON DELETE RESTRICT;

ALTER TABLE public.submission_versions DROP CONSTRAINT IF EXISTS submission_versions_submission_id_fkey;
ALTER TABLE public.submission_versions
  ADD CONSTRAINT submission_versions_submission_id_fkey
  FOREIGN KEY (submission_id) REFERENCES public.submissions(id) ON DELETE RESTRICT;

ALTER TABLE public.approval_events DROP CONSTRAINT IF EXISTS approval_events_submission_id_fkey;
ALTER TABLE public.approval_events
  ADD CONSTRAINT approval_events_submission_id_fkey
  FOREIGN KEY (submission_id) REFERENCES public.submissions(id) ON DELETE RESTRICT;

ALTER TABLE public.approval_events DROP CONSTRAINT IF EXISTS approval_events_submission_version_id_fkey;
ALTER TABLE public.approval_events
  ADD CONSTRAINT approval_events_submission_version_id_fkey
  FOREIGN KEY (submission_version_id) REFERENCES public.submission_versions(id) ON DELETE RESTRICT;

ALTER TABLE public.role_change_logs DROP CONSTRAINT IF EXISTS role_change_logs_target_user_id_fkey;
ALTER TABLE public.role_change_logs
  ADD CONSTRAINT role_change_logs_target_user_id_fkey
  FOREIGN KEY (target_user_id) REFERENCES auth.users(id) ON DELETE RESTRICT;

ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_user_id_fkey;
ALTER TABLE public.user_roles
  ADD CONSTRAINT user_roles_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT;

ALTER TABLE public.profile_accounts DROP CONSTRAINT IF EXISTS profile_accounts_profile_id_fkey;
ALTER TABLE public.profile_accounts DROP CONSTRAINT IF EXISTS profile_accounts_profile_id_key;
ALTER TABLE public.profile_accounts DROP CONSTRAINT IF EXISTS profile_accounts_auth_user_id_fkey;
ALTER TABLE public.profile_accounts DROP CONSTRAINT IF EXISTS profile_accounts_auth_user_id_key;

ALTER TABLE public.profile_accounts DROP CONSTRAINT IF EXISTS profile_accounts_profile_id_fkey;
ALTER TABLE public.profile_accounts
  ADD CONSTRAINT profile_accounts_profile_id_fkey
  FOREIGN KEY (profile_id) REFERENCES public.alumni_profiles(id) ON DELETE RESTRICT;

ALTER TABLE public.profile_accounts DROP CONSTRAINT IF EXISTS profile_accounts_auth_user_id_fkey;
ALTER TABLE public.profile_accounts
  ADD CONSTRAINT profile_accounts_auth_user_id_fkey
  FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE RESTRICT;

CREATE UNIQUE INDEX IF NOT EXISTS profile_accounts_one_active_profile
  ON public.profile_accounts (profile_id) WHERE status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS profile_accounts_one_active_auth_user
  ON public.profile_accounts (auth_user_id) WHERE status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS activities_identity_with_org
  ON public.activities (activity_type_id, organization_id, normalized_name)
  WHERE organization_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS activities_identity_without_org
  ON public.activities (activity_type_id, normalized_name)
  WHERE organization_id IS NULL;

CREATE TABLE IF NOT EXISTS public.profile_account_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
    auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    event_type TEXT NOT NULL CHECK (event_type IN ('linked', 'revoked', 'relinked')),
    actor_user_id UUID REFERENCES auth.users(id) ON DELETE RESTRICT,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_id_claim_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES auth.users(id) ON DELETE RESTRICT,
    outcome TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS student_id_claim_attempts_actor_created_idx
  ON public.student_id_claim_attempts (actor_user_id, created_at DESC);

ALTER TABLE public.profile_account_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_id_claim_attempts ENABLE ROW LEVEL SECURITY;

UPDATE public.reference_data_suggestions
SET resolved_company_id = NULL, resolved_job_role_id = NULL
WHERE status NOT IN ('approved', 'merged');

UPDATE public.reference_data_suggestions
SET resolved_job_role_id = NULL
WHERE status IN ('approved', 'merged') AND entity_type = 'company' AND resolved_company_id IS NOT NULL;

UPDATE public.reference_data_suggestions
SET resolved_company_id = NULL
WHERE status IN ('approved', 'merged') AND entity_type = 'job_role' AND resolved_job_role_id IS NOT NULL;

UPDATE public.reference_data_suggestions
SET status = 'cancelled',
    review_note = coalesce(review_note, 'Cancelled: resolution was missing or ambiguous'),
    resolved_company_id = NULL,
    resolved_job_role_id = NULL,
    resolved_industry_id = NULL,
    resolved_organization_id = NULL,
    resolved_activity_id = NULL,
    resolved_institution_id = NULL,
    resolved_skill_id = NULL,
    resolved_certification_id = NULL
WHERE status IN ('approved', 'merged')
  AND NOT (
  status IN ('approved', 'merged')
  AND (
    (entity_type = 'company' AND resolved_company_id IS NOT NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
    OR (entity_type = 'job_role' AND resolved_job_role_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
    OR (entity_type = 'industry' AND resolved_industry_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
    OR (entity_type = 'organization' AND resolved_organization_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
    OR (entity_type = 'activity' AND resolved_activity_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
    OR (entity_type = 'institution' AND resolved_institution_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
    OR (entity_type = 'skill' AND resolved_skill_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_certification_id IS NULL)
    OR (entity_type = 'certification' AND resolved_certification_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL)
  )
);

ALTER TABLE public.reference_data_suggestions DROP CONSTRAINT IF EXISTS suggestion_resolved_fk_matches_type;
ALTER TABLE public.reference_data_suggestions
  ADD CONSTRAINT suggestion_resolved_fk_matches_type CHECK (
    CASE
      WHEN status IN ('approved', 'merged') THEN
        (entity_type = 'company' AND resolved_company_id IS NOT NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
        OR (entity_type = 'job_role' AND resolved_job_role_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
        OR (entity_type = 'industry' AND resolved_industry_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
        OR (entity_type = 'organization' AND resolved_organization_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
        OR (entity_type = 'activity' AND resolved_activity_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
        OR (entity_type = 'institution' AND resolved_institution_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL)
        OR (entity_type = 'skill' AND resolved_skill_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_certification_id IS NULL)
        OR (entity_type = 'certification' AND resolved_certification_id IS NOT NULL AND resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL AND resolved_skill_id IS NULL)
      ELSE
        resolved_company_id IS NULL AND resolved_job_role_id IS NULL AND resolved_industry_id IS NULL
        AND resolved_organization_id IS NULL AND resolved_activity_id IS NULL AND resolved_institution_id IS NULL
        AND resolved_skill_id IS NULL AND resolved_certification_id IS NULL
    END
  );

-- Unverified seed years are not facts. Clear only the previously shipped pairs.
UPDATE public.batches
SET admission_year = NULL, graduation_year = NULL, updated_at = now()
WHERE (batch_number = 1 AND admission_year = 2000 AND graduation_year = 2004)
   OR (batch_number = 2 AND admission_year = 2001 AND graduation_year = 2005)
   OR (batch_number = 3 AND admission_year = 2002 AND graduation_year = 2006)
   OR (batch_number = 4 AND admission_year = 2003 AND graduation_year = 2007)
   OR (batch_number = 5 AND admission_year = 2004 AND graduation_year = 2008)
   OR (batch_number = 6 AND admission_year = 2005 AND graduation_year = 2009)
   OR (batch_number = 7 AND admission_year = 2019 AND graduation_year = 2023)
   OR (batch_number = 8 AND admission_year = 2020 AND graduation_year = 2024)
   OR (batch_number = 9 AND admission_year = 2021 AND graduation_year IS NULL)
   OR (batch_number = 10 AND admission_year = 2022 AND graduation_year IS NULL)
   OR (batch_number = 11 AND admission_year = 2023 AND graduation_year IS NULL);

DELETE FROM public.student_id_registry
WHERE student_id IN (
  '2113285101', '2113285102', '2113285103', '2113285104',
  '2113285105', '2113285106', '2113285107', '2113285108'
)
AND claim_status = 'available'
AND claimed_profile_id IS NULL
AND claimed_auth_user_id IS NULL
AND official_name IS NULL
AND seed_email IS NULL;

UPDATE public.companies SET industry_id = '33333333-3333-3333-3333-000000000001'
WHERE id IN (
  '44444444-4444-4444-4444-000000000001',
  '44444444-4444-4444-4444-000000000002',
  '44444444-4444-4444-4444-000000000008',
  '44444444-4444-4444-4444-000000000010'
) AND industry_id IS NULL;

UPDATE public.companies SET industry_id = '33333333-3333-3333-3333-000000000002'
WHERE id IN (
  '44444444-4444-4444-4444-000000000003',
  '44444444-4444-4444-4444-000000000004',
  '44444444-4444-4444-4444-000000000007'
) AND industry_id IS NULL;

UPDATE public.companies SET industry_id = '33333333-3333-3333-3333-000000000003'
WHERE id IN (
  '44444444-4444-4444-4444-000000000005',
  '44444444-4444-4444-4444-000000000009'
) AND industry_id IS NULL;

UPDATE public.companies SET industry_id = '33333333-3333-3333-3333-000000000004'
WHERE id = '44444444-4444-4444-4444-000000000006' AND industry_id IS NULL;

-- Functions, grants, and policies. Appended to migration 003 and to schema.sql.

CREATE OR REPLACE FUNCTION public.normalize_phone_number(raw_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
DECLARE
  compact TEXT;
  sub TEXT;
BEGIN
  IF raw_phone IS NULL OR btrim(raw_phone) = '' THEN
    RETURN NULL;
  END IF;

  compact := regexp_replace(btrim(raw_phone), '[[:space:]\-\(\)\.]', '', 'g');

  IF compact ~ '^\+8801[3-9][0-9]{8}$' THEN
    compact := '0' || substring(compact FROM 5);
  ELSIF compact ~ '^8801[3-9][0-9]{8}$' THEN
    compact := '0' || substring(compact FROM 4);
  ELSIF compact ~ '^01[3-9][0-9]{8}$' THEN
    -- already starts with 01
  ELSE
    RETURN NULL;
  END IF;

  sub := substring(compact FROM 4);

  -- Reject dummy, repetitive, or fake phone numbers:
  -- 1) 5 or more consecutive identical digits anywhere in the 11 digits (e.g. 00000, 11111, 01700000000)
  -- 2) Subscriber number starts with 00 (e.g. 01700...) - invalid in BD national numbering plan
  -- 3) Common sequential or repetitive dummy patterns
  -- 4) Repeated 2-digit patterns in the 8-digit subscriber part (e.g. 12121212, 01010101)
  IF compact ~ '([0-9])\1{4,}'
     OR sub ~ '^00'
     OR sub IN ('12345678', '87654321', '01234567', '76543210', '12121212', '01010101', '12312312')
     OR sub ~ '^([0-9]{2})\1{3}$'
  THEN
    RETURN NULL;
  END IF;

  RETURN compact;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.normalize_entity_name(raw_name TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT nullif(
    btrim(
      regexp_replace(
        regexp_replace(lower(btrim(coalesce(raw_name, ''))), '[^[:alnum:]]+', ' ', 'g'),
        '[[:space:]]+',
        ' ',
        'g'
      )
    ),
    ''
  );
$fn$;

CREATE OR REPLACE FUNCTION public.safe_uuid(raw TEXT)
RETURNS UUID
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
BEGIN
  IF raw IS NULL OR btrim(raw) = '' OR lower(btrim(raw)) = 'null' THEN
    RETURN NULL;
  END IF;
  IF btrim(raw) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Invalid identifier';
  END IF;
  RETURN btrim(raw)::uuid;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.safe_date(raw TEXT)
RETURNS DATE
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
BEGIN
  IF raw IS NULL OR btrim(raw) = '' OR lower(btrim(raw)) = 'null' THEN
    RETURN NULL;
  END IF;
  IF btrim(raw) !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
    RAISE EXCEPTION 'Invalid date';
  END IF;
  RETURN btrim(raw)::date;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.safe_int(raw TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
BEGIN
  IF raw IS NULL OR btrim(raw) = '' OR lower(btrim(raw)) = 'null' THEN
    RETURN NULL;
  END IF;
  IF btrim(raw) !~ '^[0-9]+$' THEN
    RAISE EXCEPTION 'Invalid number';
  END IF;
  RETURN btrim(raw)::integer;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$fn$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin')
  );
$fn$;

CREATE OR REPLACE FUNCTION public.current_user_owns_profile(target_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.profile_accounts pa
    WHERE pa.profile_id = target_profile_id
      AND pa.auth_user_id = auth.uid()
      AND pa.status = 'active'
  );
$fn$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.current_user_role() = 'super_admin';
$fn$;

CREATE OR REPLACE FUNCTION public.write_audit_log(
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id UUID,
  p_profile_id UUID,
  p_submission_id UUID,
  p_before JSONB,
  p_after JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.audit_logs (
    actor_user_id, actor_role, action, entity_type, entity_id,
    profile_id, submission_id, before_data, after_data
  ) VALUES (
    auth.uid(),
    public.current_user_role(),
    p_action,
    p_entity_type,
    p_entity_id,
    p_profile_id,
    p_submission_id,
    p_before,
    p_after
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.resolve_batch_id(p_payload JSONB)
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_id UUID;
  v_number_text TEXT;
  v_code TEXT;
  v_count INTEGER;
BEGIN
  v_id := public.safe_uuid(coalesce(p_payload->>'batch_id', p_payload #>> '{profile,batch_id}'));
  IF v_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.batches WHERE id = v_id) THEN
      RETURN v_id;
    END IF;
    RAISE EXCEPTION 'Batch was not found';
  END IF;

  v_number_text := nullif(btrim(coalesce(p_payload->>'batch_number', p_payload #>> '{profile,batch_number}', '')), '');
  IF v_number_text IS NULL THEN
    v_code := upper(btrim(coalesce(p_payload->>'batch_code', '')));
    IF v_code ~ '^BB[0-9]+$' THEN
      v_number_text := substring(v_code FROM 3);
    ELSIF v_code ~ '^BBA[0-9]+$' THEN
      v_number_text := substring(v_code FROM 4);
    ELSE
      RETURN NULL;
    END IF;
  END IF;

  IF v_number_text !~ '^[0-9]+$' THEN
    RAISE EXCEPTION 'Batch number is invalid';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.batches
  WHERE batch_number = v_number_text::integer AND is_active;

  IF v_count = 1 THEN
    SELECT id INTO v_id
    FROM public.batches
    WHERE batch_number = v_number_text::integer AND is_active;
    RETURN v_id;
  END IF;

  IF v_count = 0 THEN
    RAISE EXCEPTION 'Batch number % was not found', v_number_text;
  END IF;

  RAISE EXCEPTION 'Batch number % matches more than one program; pass batch_id', v_number_text;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.require_reason(p_reason TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
BEGIN
  IF p_reason IS NULL OR char_length(btrim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'A reason is required';
  END IF;
  RETURN btrim(p_reason);
END;
$fn$;

-- Workflow functions, directory projection, grants, and policies.

CREATE OR REPLACE FUNCTION public.upsert_job_role(
  p_name TEXT,
  p_reason TEXT,
  p_id UUID DEFAULT NULL,
  p_is_active BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_norm TEXT;
  v_existing UUID;
  v_slug TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can manage job roles';
  END IF;
  IF p_is_active IS NOT TRUE AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can deactivate a job role';
  END IF;
  v_reason := public.require_reason(p_reason);
  v_norm := public.normalize_entity_name(p_name);
  IF v_norm IS NULL THEN
    RAISE EXCEPTION 'Job role name is required';
  END IF;

  IF p_id IS NOT NULL THEN
    UPDATE public.job_roles
    SET name = btrim(p_name), normalized_name = v_norm, is_active = p_is_active, updated_by = auth.uid(), updated_at = now()
    WHERE id = p_id
    RETURNING id INTO v_existing;
    IF v_existing IS NULL THEN
      RAISE EXCEPTION 'Job role was not found';
    END IF;
  ELSE
    SELECT id INTO v_existing FROM public.job_roles WHERE normalized_name = v_norm;
    IF v_existing IS NULL THEN
      v_slug := trim(both '-' FROM regexp_replace(v_norm, '[^a-z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
      INSERT INTO public.job_roles (name, normalized_name, slug, is_active, created_by)
      VALUES (btrim(p_name), v_norm, v_slug, coalesce(p_is_active, true), auth.uid())
      RETURNING id INTO v_existing;
    END IF;
  END IF;

  PERFORM public.write_audit_log(
    'JOB_ROLE_UPSERTED', 'job_roles', v_existing, NULL, NULL,
    NULL, jsonb_build_object('name', btrim(p_name), 'active', p_is_active, 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true, 'job_role_id', v_existing, 'normalized_name', v_norm);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.submit_alumni_data(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_role TEXT;
  v_phone TEXT;
  v_company_id UUID;
  v_company_name TEXT;
  v_norm TEXT;
  v_submission_id UUID;
  v_version_id UUID;
  v_type TEXT;
  v_source TEXT;
  v_batch_id UUID;
BEGIN
  IF octet_length(coalesce(p_payload, '{}'::jsonb)::text) > 200000 THEN
    RAISE EXCEPTION 'Payload is too large';
  END IF;

  v_role := public.current_user_role();
  IF auth.uid() IS NULL OR v_role IS NULL OR v_role NOT IN ('viewer', 'alumni', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'Sign in before submitting alumni data';
  END IF;

  v_phone := public.normalize_phone_number(p_payload->>'submitter_phone');
  IF coalesce(p_payload->>'submitter_phone', '') <> '' AND v_phone IS NULL THEN
    RAISE EXCEPTION 'Invalid phone number';
  END IF;

  v_source := CASE v_role
    WHEN 'alumni' THEN 'alumni_self_submission'
    WHEN 'admin' THEN 'admin_entry'
    WHEN 'super_admin' THEN 'super_admin_entry'
    ELSE 'viewer_submission'
  END;

  v_type := CASE
    WHEN p_payload->>'submission_type' IN (
      'new_profile', 'profile_update', 'employment_update', 'activity_update',
      'education_update', 'reference_suggestion', 'other'
    ) THEN p_payload->>'submission_type'
    ELSE 'new_profile'
  END;

  v_company_name := nullif(btrim(coalesce(p_payload #>> '{submission_data,current_company}', '')), '');
  v_norm := public.normalize_entity_name(v_company_name);
  IF v_norm IS NOT NULL THEN
    SELECT id INTO v_company_id
    FROM public.companies
    WHERE normalized_name = v_norm OR public.normalize_entity_name(name) = v_norm
    LIMIT 1;
  END IF;

  BEGIN
    v_batch_id := public.resolve_batch_id(p_payload);
  EXCEPTION WHEN OTHERS THEN
    RAISE;
  END;

  INSERT INTO public.submissions (
    submission_type, status, submitted_by, submitted_as_role, source_type,
    summary, normalized_phone, current_company_id, current_version, submitted_at
  ) VALUES (
    v_type, 'pending', auth.uid(), v_role, v_source,
    p_payload->>'submitter_name', v_phone, v_company_id, 1, now()
  )
  RETURNING id INTO v_submission_id;

  INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
  VALUES (
    v_submission_id,
    1,
    p_payload || jsonb_build_object(
      'contract_version', 1,
      'normalized_phone', v_phone,
      'batch_id', v_batch_id,
      'source_type', v_source,
      'submission_data',
      coalesce(p_payload->'submission_data', '{}'::jsonb) || jsonb_build_object('current_company_id', v_company_id)
    ),
    auth.uid()
  )
  RETURNING id INTO v_version_id;

  PERFORM public.write_audit_log(
    'SUBMISSION_CREATED', 'submissions', v_submission_id, NULL, v_submission_id,
    NULL, jsonb_build_object('submitter_name', p_payload->>'submitter_name', 'role', v_role, 'source_type', v_source)
  );

  RETURN jsonb_build_object('success', true, 'submission_id', v_submission_id, 'version_id', v_version_id, 'status', 'pending', 'current_version', 1);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.create_company_for_submission(
  p_submission_id UUID,
  p_name TEXT,
  p_industry_id UUID,
  p_city TEXT,
  p_website TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_company_id UUID;
  v_norm TEXT;
  v_slug TEXT;
  v_payload JSONB;
  v_version INTEGER;
  v_status TEXT := 'created';
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can create a company during review';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.submissions WHERE id = p_submission_id AND status IN ('pending', 'in_review', 'draft')) THEN
    RAISE EXCEPTION 'Pending submission not found';
  END IF;

  v_norm := public.normalize_entity_name(p_name);
  IF v_norm IS NULL THEN
    RAISE EXCEPTION 'Company name is required';
  END IF;

  SELECT id INTO v_company_id FROM public.companies WHERE normalized_name = v_norm;
  IF v_company_id IS NOT NULL THEN
    v_status := 'existing';
  ELSE
    v_slug := trim(both '-' FROM regexp_replace(v_norm, '[^a-z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
    INSERT INTO public.companies (name, normalized_name, slug, industry_id, headquarters, website_url, is_active, created_by)
    VALUES (btrim(p_name), v_norm, v_slug, p_industry_id, nullif(btrim(coalesce(p_city, '')), ''), nullif(btrim(coalesce(p_website, '')), ''), true, auth.uid())
    RETURNING id INTO v_company_id;
  END IF;

  SELECT payload, version_number INTO v_payload, v_version
  FROM public.submission_versions
  WHERE submission_id = p_submission_id
  ORDER BY version_number DESC
  LIMIT 1
  FOR UPDATE;

  v_payload := jsonb_set(coalesce(v_payload, '{}'::jsonb), '{submission_data,current_company_id}', to_jsonb(v_company_id::text), true);
  v_payload := jsonb_set(v_payload, '{submission_data,current_company}', to_jsonb(btrim(p_name)), true);

  INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
  VALUES (p_submission_id, coalesce(v_version, 0) + 1, v_payload, auth.uid());

  UPDATE public.submissions
  SET current_company_id = v_company_id,
      current_version = coalesce(v_version, 0) + 1,
      updated_at = now()
  WHERE id = p_submission_id;

  PERFORM public.write_audit_log(
    'SUBMISSION_COMPANY_RESOLVED', 'companies', v_company_id, NULL, p_submission_id,
    NULL, jsonb_build_object('company_id', v_company_id, 'company_name', btrim(p_name), 'status', v_status)
  );

  RETURN jsonb_build_object('success', true, 'company_id', v_company_id, 'status', v_status);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.apply_submission_snapshot(
  p_profile_id UUID,
  p_payload JSONB,
  p_batch_id UUID,
  p_program_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile JSONB;
  v_item JSONB;
  v_full_name TEXT;
  v_phone TEXT;
  v_photo TEXT;
  v_company_id UUID;
  v_role_id UUID;
  v_existing UUID;
  v_exception BOOLEAN;
  v_is_current BOOLEAN;
  v_start DATE;
  v_end DATE;
  v_start_year INTEGER;
  v_end_year INTEGER;
  v_reg_batch UUID;
  v_reg_program UUID;
  v_batch_id UUID;
  v_program_id UUID;
  v_keep UUID[];
BEGIN
  IF octet_length(p_payload::text) > 200000 THEN
    RAISE EXCEPTION 'Payload is too large';
  END IF;

  v_profile := coalesce(p_payload->'profile', '{}'::jsonb);
  v_full_name := nullif(btrim(coalesce(v_profile->>'full_name', p_payload->>'submitter_name', '')), '');
  IF v_full_name IS NULL THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;

  SELECT r.batch_id, r.program_id INTO v_reg_batch, v_reg_program
  FROM public.alumni_profiles p
  JOIN public.student_id_registry r ON r.id = p.student_id_registry_id
  WHERE p.id = p_profile_id;

  v_batch_id := p_batch_id;
  v_program_id := p_program_id;
  IF v_reg_batch IS NOT NULL THEN
    v_batch_id := v_reg_batch;
    v_program_id := v_reg_program;
  END IF;

  IF v_batch_id IS NULL OR v_program_id IS NULL THEN
    RAISE EXCEPTION 'Batch must be a batch_id or batch_number';
  END IF;

  IF v_profile ? 'phone_local' OR p_payload ? 'submitter_phone' OR p_payload ? 'normalized_phone' THEN
    v_phone := public.normalize_phone_number(coalesce(v_profile->>'phone_local', p_payload->>'normalized_phone', p_payload->>'submitter_phone'));
    IF coalesce(v_profile->>'phone_local', p_payload->>'submitter_phone', '') <> '' AND v_phone IS NULL THEN
      RAISE EXCEPTION 'Invalid phone number';
    END IF;
  ELSE
    SELECT phone_local INTO v_phone FROM public.alumni_profiles WHERE id = p_profile_id;
  END IF;

  v_photo := nullif(btrim(coalesce(v_profile->>'profile_photo_path', '')), '');
  IF v_photo IS NOT NULL AND (v_photo ~ '\.\.|\\|://' OR v_photo !~ '^[A-Za-z0-9][A-Za-z0-9/_.-]{0,240}$') THEN
    RAISE EXCEPTION 'Invalid photo path';
  END IF;

  UPDATE public.alumni_profiles
  SET
    full_name = v_full_name,
    preferred_name = CASE WHEN v_profile ? 'preferred_name' THEN nullif(btrim(v_profile->>'preferred_name'), '') ELSE preferred_name END,
    bio = CASE WHEN v_profile ? 'bio' THEN nullif(v_profile->>'bio', '') ELSE bio END,
    division = CASE WHEN v_profile ? 'division' THEN nullif(btrim(v_profile->>'division'), '') ELSE division END,
    district = CASE WHEN v_profile ? 'district' THEN nullif(btrim(v_profile->>'district'), '') ELSE district END,
    upazila = CASE WHEN v_profile ? 'upazila' THEN nullif(btrim(v_profile->>'upazila'), '') ELSE upazila END,
    union_name = CASE WHEN v_profile ? 'union_name' THEN nullif(btrim(v_profile->>'union_name'), '') ELSE union_name END,
    contact_email = CASE
      WHEN v_profile ? 'contact_email' THEN nullif(lower(btrim(v_profile->>'contact_email')), '')
      WHEN p_payload ? 'submitter_email' THEN nullif(lower(btrim(p_payload->>'submitter_email')), '')
      ELSE contact_email
    END,
    phone_local = CASE
      WHEN v_profile ? 'phone_local' OR p_payload ? 'submitter_phone' OR p_payload ? 'normalized_phone' THEN v_phone
      ELSE phone_local
    END,
    profile_photo_path = coalesce(v_photo, profile_photo_path),
    academic_status = CASE WHEN v_profile ? 'academic_status' THEN nullif(btrim(v_profile->>'academic_status'), '') ELSE academic_status END,
    career_status = CASE WHEN v_profile ? 'career_status' THEN nullif(btrim(v_profile->>'career_status'), '') ELSE career_status END,
    share_contact_email = CASE
      WHEN v_profile ? 'share_contact_email' THEN lower(v_profile->>'share_contact_email') IN ('true', 't', '1')
      ELSE share_contact_email
    END,
    share_phone = CASE
      WHEN v_profile ? 'share_phone' THEN lower(v_profile->>'share_phone') IN ('true', 't', '1')
      ELSE share_phone
    END,
    batch_id = v_batch_id,
    program_id = v_program_id,
    updated_by = auth.uid(),
    updated_at = now()
  WHERE id = p_profile_id;

  IF p_payload ? 'employment' THEN
    IF jsonb_typeof(p_payload->'employment') <> 'array' OR jsonb_array_length(p_payload->'employment') > 50 THEN
      RAISE EXCEPTION 'employment must be an array of at most 50 rows';
    END IF;
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'employment')
    LOOP
      v_company_id := public.safe_uuid(v_item->>'company_id');
      v_role_id := public.safe_uuid(v_item->>'job_role_id');
      v_exception := lower(coalesce(v_item->>'canonical_exception', 'false')) IN ('true', 't', '1');
      IF v_exception AND NOT public.is_super_admin() THEN
        RAISE EXCEPTION 'Only a Super Admin can approve a canonical exception';
      END IF;
      IF (v_company_id IS NULL OR v_role_id IS NULL) AND NOT v_exception THEN
        RAISE EXCEPTION 'Unresolved company or job role';
      END IF;
      IF v_exception AND nullif(btrim(coalesce(v_item->>'exception_reason', '')), '') IS NULL THEN
        RAISE EXCEPTION 'A canonical exception requires a reason';
      END IF;
      IF v_company_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.companies WHERE id = v_company_id AND is_active) THEN
        RAISE EXCEPTION 'Unresolved company';
      END IF;
      IF v_role_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.job_roles WHERE id = v_role_id AND is_active) THEN
        RAISE EXCEPTION 'Unresolved job role';
      END IF;
      v_is_current := lower(coalesce(v_item->>'is_current', 'false')) IN ('true', 't', '1');
      v_start := public.safe_date(v_item->>'start_date');
      v_end := CASE WHEN v_is_current THEN NULL ELSE public.safe_date(v_item->>'end_date') END;
      IF v_start IS NOT NULL AND v_end IS NOT NULL AND v_end < v_start THEN
        RAISE EXCEPTION 'Employment end date is before the start date';
      END IF;

      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.employment_records WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        v_existing := NULL;
      END IF;
      IF v_existing IS NULL THEN
        SELECT id INTO v_existing FROM public.employment_records
        WHERE profile_id = p_profile_id
          AND company_id IS NOT DISTINCT FROM v_company_id
          AND job_role_id IS NOT DISTINCT FROM v_role_id
          AND is_current = v_is_current
        LIMIT 1;
      END IF;

      IF v_existing IS NOT NULL THEN
        UPDATE public.employment_records
        SET company_id = v_company_id,
            job_role_id = v_role_id,
            employment_type_id = public.safe_uuid(v_item->>'employment_type_id'),
            job_function_id = public.safe_uuid(v_item->>'job_function_id'),
            location_text = nullif(btrim(coalesce(v_item->>'location_text', '')), ''),
            start_date = v_start,
            end_date = v_end,
            is_current = v_is_current,
            description = nullif(v_item->>'description', ''),
            sort_order = coalesce(public.safe_int(v_item->>'sort_order'), 0),
            canonical_exception = v_exception,
            exception_reason = CASE WHEN v_exception THEN btrim(v_item->>'exception_reason') ELSE NULL END,
            custom_job_title = NULL,
            updated_by = auth.uid(),
            updated_at = now()
        WHERE id = v_existing AND profile_id = p_profile_id;
      ELSE
        INSERT INTO public.employment_records (
          profile_id, company_id, job_role_id, employment_type_id, job_function_id,
          location_text, start_date, end_date, is_current, description, sort_order,
          canonical_exception, exception_reason, created_by
        ) VALUES (
          p_profile_id, v_company_id, v_role_id, public.safe_uuid(v_item->>'employment_type_id'),
          public.safe_uuid(v_item->>'job_function_id'),
          nullif(btrim(coalesce(v_item->>'location_text', '')), ''),
          v_start, v_end, v_is_current, nullif(v_item->>'description', ''),
          coalesce(public.safe_int(v_item->>'sort_order'), 0),
          v_exception, CASE WHEN v_exception THEN btrim(v_item->>'exception_reason') ELSE NULL END,
          auth.uid()
        );
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'education' THEN
    IF jsonb_typeof(p_payload->'education') <> 'array' OR jsonb_array_length(p_payload->'education') > 50 THEN
      RAISE EXCEPTION 'education must be an array of at most 50 rows';
    END IF;
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'education')
    LOOP
      v_company_id := public.safe_uuid(v_item->>'institution_id');
      IF v_company_id IS NULL AND nullif(btrim(coalesce(v_item->>'custom_institution_name', '')), '') IS NULL THEN
        RAISE EXCEPTION 'Education requires an institution';
      END IF;
      IF v_company_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.institutions WHERE id = v_company_id AND is_active) THEN
        RAISE EXCEPTION 'Unresolved institution';
      END IF;
      v_start_year := public.safe_int(v_item->>'start_year');
      v_end_year := public.safe_int(v_item->>'end_year');
      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.education_history WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        v_existing := NULL;
      END IF;
      IF v_existing IS NULL THEN
        SELECT id INTO v_existing FROM public.education_history
        WHERE profile_id = p_profile_id
          AND institution_id IS NOT DISTINCT FROM v_company_id
          AND lower(coalesce(degree, '')) = lower(coalesce(v_item->>'degree', ''))
          AND start_year IS NOT DISTINCT FROM v_start_year
        LIMIT 1;
      END IF;
      IF v_existing IS NOT NULL THEN
        UPDATE public.education_history
        SET institution_id = v_company_id,
            custom_institution_name = nullif(btrim(coalesce(v_item->>'custom_institution_name', '')), ''),
            degree = nullif(btrim(coalesce(v_item->>'degree', '')), ''),
            field_of_study = nullif(btrim(coalesce(v_item->>'field_of_study', '')), ''),
            start_year = v_start_year,
            end_year = v_end_year,
            description = nullif(v_item->>'description', ''),
            sort_order = coalesce(public.safe_int(v_item->>'sort_order'), 0),
            updated_by = auth.uid(),
            updated_at = now()
        WHERE id = v_existing;
      ELSE
        INSERT INTO public.education_history (
          profile_id, institution_id, custom_institution_name, degree, field_of_study,
          start_year, end_year, description, sort_order, created_by
        ) VALUES (
          p_profile_id, v_company_id, nullif(btrim(coalesce(v_item->>'custom_institution_name', '')), ''),
          nullif(btrim(coalesce(v_item->>'degree', '')), ''),
          nullif(btrim(coalesce(v_item->>'field_of_study', '')), ''),
          v_start_year, v_end_year, nullif(v_item->>'description', ''),
          coalesce(public.safe_int(v_item->>'sort_order'), 0), auth.uid()
        );
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'activities' THEN
    IF jsonb_typeof(p_payload->'activities') <> 'array' OR jsonb_array_length(p_payload->'activities') > 50 THEN
      RAISE EXCEPTION 'activities must be an array of at most 50 rows';
    END IF;
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'activities')
    LOOP
      v_company_id := public.safe_uuid(v_item->>'activity_id');
      IF v_company_id IS NULL AND nullif(btrim(coalesce(v_item->>'custom_activity_name', '')), '') IS NULL THEN
        RAISE EXCEPTION 'Activity name is required';
      END IF;
      v_is_current := lower(coalesce(v_item->>'is_current', 'false')) IN ('true', 't', '1');
      v_start := public.safe_date(v_item->>'start_date');
      v_end := CASE WHEN v_is_current THEN NULL ELSE public.safe_date(v_item->>'end_date') END;
      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.alumni_activities WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        INSERT INTO public.alumni_activities (
          profile_id, activity_id, custom_activity_name, role_title, start_date, end_date, is_current, description, created_by
        ) VALUES (
          p_profile_id, v_company_id, nullif(btrim(coalesce(v_item->>'custom_activity_name', '')), ''),
          nullif(btrim(coalesce(v_item->>'role_title', '')), ''),
          v_start, v_end, v_is_current, nullif(v_item->>'description', ''), auth.uid()
        );
      ELSE
        UPDATE public.alumni_activities
        SET activity_id = v_company_id,
            custom_activity_name = nullif(btrim(coalesce(v_item->>'custom_activity_name', '')), ''),
            role_title = nullif(btrim(coalesce(v_item->>'role_title', '')), ''),
            start_date = v_start, end_date = v_end, is_current = v_is_current,
            description = nullif(v_item->>'description', ''),
            updated_by = auth.uid(), updated_at = now()
        WHERE id = v_existing AND profile_id = p_profile_id;
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'social_links' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'social_links')
    LOOP
      IF nullif(btrim(coalesce(v_item->>'platform', '')), '') IS NULL OR nullif(btrim(coalesce(v_item->>'url', '')), '') IS NULL THEN
        RAISE EXCEPTION 'Social links require a platform and URL';
      END IF;
      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.profile_social_links WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order, created_by)
        VALUES (
          p_profile_id, btrim(v_item->>'platform'), btrim(v_item->>'url'),
          nullif(btrim(coalesce(v_item->>'label', '')), ''),
          coalesce(public.safe_int(v_item->>'sort_order'), 0), auth.uid()
        )
        ON CONFLICT (profile_id, platform, url) DO UPDATE
        SET label = EXCLUDED.label, sort_order = EXCLUDED.sort_order, updated_by = auth.uid(), updated_at = now();
      ELSE
        UPDATE public.profile_social_links
        SET platform = btrim(v_item->>'platform'), url = btrim(v_item->>'url'),
            label = nullif(btrim(coalesce(v_item->>'label', '')), ''),
            sort_order = coalesce(public.safe_int(v_item->>'sort_order'), 0),
            updated_by = auth.uid(), updated_at = now()
        WHERE id = v_existing AND profile_id = p_profile_id;
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'skills' THEN
    v_keep := ARRAY[]::uuid[];
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'skills')
    LOOP
      v_role_id := public.safe_uuid(v_item->>'skill_id');
      IF v_role_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.skills WHERE id = v_role_id AND is_active) THEN
        RAISE EXCEPTION 'Unresolved skill';
      END IF;
      v_keep := v_keep || v_role_id;
      INSERT INTO public.alumni_skills (profile_id, skill_id, proficiency, sort_order)
      VALUES (p_profile_id, v_role_id, nullif(btrim(coalesce(v_item->>'proficiency', '')), ''), coalesce(public.safe_int(v_item->>'sort_order'), 0))
      ON CONFLICT (profile_id, skill_id) DO UPDATE
      SET proficiency = EXCLUDED.proficiency, sort_order = EXCLUDED.sort_order;
    END LOOP;
    DELETE FROM public.alumni_skills
    WHERE profile_id = p_profile_id AND NOT (skill_id = ANY (v_keep));
  END IF;

  IF p_payload ? 'certifications' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'certifications')
    LOOP
      v_company_id := public.safe_uuid(v_item->>'certification_id');
      IF v_company_id IS NULL AND nullif(btrim(coalesce(v_item->>'custom_name', '')), '') IS NULL THEN
        RAISE EXCEPTION 'Certification name is required';
      END IF;
      v_start := public.safe_date(v_item->>'issue_date');
      v_end := public.safe_date(v_item->>'expiry_date');
      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.alumni_certifications WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        INSERT INTO public.alumni_certifications (
          profile_id, certification_id, custom_name, issuer, issue_date, expiry_date, credential_url, credential_id
        ) VALUES (
          p_profile_id, v_company_id, nullif(btrim(coalesce(v_item->>'custom_name', '')), ''),
          nullif(btrim(coalesce(v_item->>'issuer', '')), ''), v_start, v_end,
          nullif(btrim(coalesce(v_item->>'credential_url', '')), ''),
          nullif(btrim(coalesce(v_item->>'credential_id', '')), '')
        );
      ELSE
        UPDATE public.alumni_certifications
        SET certification_id = v_company_id,
            custom_name = nullif(btrim(coalesce(v_item->>'custom_name', '')), ''),
            issuer = nullif(btrim(coalesce(v_item->>'issuer', '')), ''),
            issue_date = v_start, expiry_date = v_end,
            credential_url = nullif(btrim(coalesce(v_item->>'credential_url', '')), ''),
            credential_id = nullif(btrim(coalesce(v_item->>'credential_id', '')), ''),
            updated_at = now()
        WHERE id = v_existing AND profile_id = p_profile_id;
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'achievements' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'achievements')
    LOOP
      IF nullif(btrim(coalesce(v_item->>'title', '')), '') IS NULL THEN
        RAISE EXCEPTION 'Achievement title is required';
      END IF;
      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.achievements WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        INSERT INTO public.achievements (profile_id, title, issuer_or_organization, achievement_date, description, url)
        VALUES (
          p_profile_id, btrim(v_item->>'title'),
          nullif(btrim(coalesce(v_item->>'issuer_or_organization', '')), ''),
          public.safe_date(v_item->>'achievement_date'),
          nullif(v_item->>'description', ''),
          nullif(btrim(coalesce(v_item->>'url', '')), '')
        );
      ELSE
        UPDATE public.achievements
        SET title = btrim(v_item->>'title'),
            issuer_or_organization = nullif(btrim(coalesce(v_item->>'issuer_or_organization', '')), ''),
            achievement_date = public.safe_date(v_item->>'achievement_date'),
            description = nullif(v_item->>'description', ''),
            url = nullif(btrim(coalesce(v_item->>'url', '')), ''),
            updated_at = now()
        WHERE id = v_existing AND profile_id = p_profile_id;
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'custom_fields' THEN
    v_keep := ARRAY[]::uuid[];
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'custom_fields')
    LOOP
      v_role_id := public.safe_uuid(v_item->>'field_definition_id');
      IF v_role_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.custom_field_definitions WHERE id = v_role_id AND is_active
      ) THEN
        RAISE EXCEPTION 'Unknown custom field';
      END IF;
      IF v_item->'value_json' IS NULL OR jsonb_typeof(v_item->'value_json') = 'null' THEN
        RAISE EXCEPTION 'Custom field value is required';
      END IF;
      IF EXISTS (
        SELECT 1 FROM public.custom_field_definitions
        WHERE id = v_role_id AND value_type = 'single_select'
      ) AND NOT EXISTS (
        SELECT 1 FROM public.custom_field_options
        WHERE field_definition_id = v_role_id
          AND is_active
          AND value = v_item #>> '{value_json,value}'
      ) THEN
        RAISE EXCEPTION 'Custom field option is not valid';
      END IF;
      v_keep := v_keep || v_role_id;
      INSERT INTO public.profile_field_values (profile_id, field_definition_id, value_json, created_by)
      VALUES (p_profile_id, v_role_id, v_item->'value_json', auth.uid())
      ON CONFLICT (profile_id, field_definition_id) DO UPDATE
      SET value_json = EXCLUDED.value_json, updated_by = auth.uid(), updated_at = now();
    END LOOP;
    DELETE FROM public.profile_field_values
    WHERE profile_id = p_profile_id AND NOT (field_definition_id = ANY (v_keep));
  END IF;
END;
$fn$;

-- Approval, claim, import, administration, grants, and policies.

CREATE OR REPLACE FUNCTION public.save_and_approve_submission(
  p_submission_id UUID,
  p_edits JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_payload JSONB;
  v_original JSONB;
  v_phone TEXT;
  v_batch_id UUID;
  v_program_id UUID;
  v_profile_id UUID;
  v_slug TEXT;
  v_version_id UUID;
  v_version_number INTEGER;
  v_company_id UUID;
  v_role_id UUID;
  v_batch_number INTEGER;
  v_full_name TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can approve a submission';
  END IF;
  IF octet_length(coalesce(p_edits, '{}'::jsonb)::text) > 200000 THEN
    RAISE EXCEPTION 'Payload is too large';
  END IF;
  IF p_edits->>'expected_version' IS NULL OR p_edits->>'expected_version' !~ '^[0-9]+$' THEN
    RAISE EXCEPTION 'expected_version is required';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be approved';
  END IF;
  IF (p_edits->>'expected_version')::integer <> v_sub.current_version THEN
    RAISE EXCEPTION 'This submission changed. Review version % again.', v_sub.current_version;
  END IF;
  IF v_sub.source_type NOT IN (
    'student_onboarding', 'alumni_self_submission', 'viewer_submission',
    'admin_entry', 'super_admin_entry', 'import'
  ) THEN
    RAISE EXCEPTION 'Invalid submission source';
  END IF;

  SELECT id, payload, version_number INTO v_version_id, v_original, v_version_number
  FROM public.submission_versions
  WHERE submission_id = p_submission_id AND version_number = v_sub.current_version
  FOR UPDATE;
  IF v_version_id IS NULL THEN
    RAISE EXCEPTION 'Submission version % was not found', v_sub.current_version;
  END IF;

  v_payload := CASE WHEN p_edits ? 'snapshot' THEN p_edits->'snapshot' ELSE v_original END;
  v_phone := public.normalize_phone_number(coalesce(v_payload #>> '{profile,phone_local}', v_payload->>'submitter_phone'));
  IF coalesce(v_payload->>'submitter_phone', v_payload #>> '{profile,phone_local}', '') <> '' AND v_phone IS NULL THEN
    RAISE EXCEPTION 'Invalid phone number';
  END IF;

  IF NOT (v_payload ? 'profile') THEN
    v_payload := jsonb_set(
      v_payload,
      '{profile}',
      jsonb_strip_nulls(jsonb_build_object(
        'full_name', v_payload->>'submitter_name',
        'preferred_name', v_payload->>'submitter_name',
        'bio', v_payload #>> '{submission_data,bio}',
        'division', v_payload #>> '{submission_data,division}',
        'district', v_payload #>> '{submission_data,district}',
        'upazila', v_payload #>> '{submission_data,upazila}',
        'union_name', v_payload #>> '{submission_data,union_name}',
        'contact_email', v_payload->>'submitter_email',
        'phone_local', v_phone,
        'profile_photo_path', v_payload #>> '{submission_data,profile_photo_path}'
      )),
      true
    );
  END IF;

  IF NOT (v_payload ? 'employment') THEN
    v_company_id := public.safe_uuid(v_payload #>> '{submission_data,current_company_id}');
    v_role_id := public.safe_uuid(coalesce(
      v_payload #>> '{submission_data,job_role_id}',
      v_payload #>> '{submission_data,current_role_id}'
    ));
    IF nullif(btrim(coalesce(v_payload #>> '{submission_data,current_company}', '')), '') IS NOT NULL
       OR nullif(btrim(coalesce(v_payload #>> '{submission_data,current_role}', '')), '') IS NOT NULL
       OR v_company_id IS NOT NULL
       OR v_role_id IS NOT NULL THEN
      IF v_company_id IS NULL OR v_role_id IS NULL THEN
        RAISE EXCEPTION 'Unresolved company or job role';
      END IF;
      v_payload := jsonb_set(
        v_payload,
        '{employment}',
        jsonb_build_array(jsonb_build_object(
          'company_id', v_company_id,
          'job_role_id', v_role_id,
          'is_current', true,
          'location_text', v_payload #>> '{submission_data,city}'
        )),
        true
      );
    END IF;
  END IF;

  v_batch_id := public.resolve_batch_id(v_payload);
  IF v_batch_id IS NULL AND v_sub.profile_id IS NOT NULL THEN
    SELECT batch_id INTO v_batch_id FROM public.alumni_profiles WHERE id = v_sub.profile_id;
  END IF;
  IF v_batch_id IS NULL THEN
    RAISE EXCEPTION 'Batch must be a batch_id or batch_number';
  END IF;
  SELECT program_id, batch_number INTO v_program_id, v_batch_number
  FROM public.batches WHERE id = v_batch_id;
  IF v_program_id IS NULL THEN
    RAISE EXCEPTION 'Batch was not found';
  END IF;

  v_full_name := coalesce(v_payload #>> '{profile,full_name}', v_payload->>'submitter_name', 'Alumni');
  v_slug := trim(both '-' FROM regexp_replace(lower(v_full_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'alumnus';
  END IF;
  v_slug := v_slug || '-bb' || coalesce(v_batch_number::text, 'batch') || '-' || substr(p_submission_id::text, 1, 8);

  IF v_payload IS DISTINCT FROM v_original OR (p_edits ? 'snapshot') THEN
    INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
    VALUES (p_submission_id, v_version_number + 1, v_payload, auth.uid())
    RETURNING id, version_number INTO v_version_id, v_version_number;
    UPDATE public.submissions SET current_version = v_version_number, updated_at = now()
    WHERE id = p_submission_id;
  END IF;

  v_profile_id := v_sub.profile_id;
  IF v_profile_id IS NULL THEN
    INSERT INTO public.alumni_profiles (
      public_slug, full_name, program_id, batch_id, profile_state, publication_status,
      verification_status, source_type, created_by
    ) VALUES (
      v_slug, v_full_name, v_program_id, v_batch_id, 'active', 'pending_review',
      'unverified', v_sub.source_type, auth.uid()
    )
    RETURNING id INTO v_profile_id;
  END IF;

  PERFORM public.apply_submission_snapshot(v_profile_id, v_payload, v_batch_id, v_program_id);

  UPDATE public.alumni_profiles
  SET publication_status = 'published',
      profile_state = 'active',
      verification_status = 'admin_verified',
      source_type = v_sub.source_type,
      published_by = auth.uid(),
      published_at = now(),
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = v_profile_id;

  UPDATE public.submissions
  SET status = 'approved',
      profile_id = v_profile_id,
      current_company_id = coalesce(v_company_id, current_company_id),
      normalized_phone = v_phone,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = coalesce(p_edits->>'notes', review_note),
      current_version = v_version_number,
      updated_at = now()
  WHERE id = p_submission_id;

  INSERT INTO public.approval_events (submission_id, submission_version_id, action, actor_user_id, note)
  VALUES (p_submission_id, v_version_id, 'approved', auth.uid(), p_edits->>'notes');

  PERFORM public.write_audit_log(
    'SUBMISSION_APPROVED_AND_PUBLISHED', 'submissions', p_submission_id, v_profile_id, p_submission_id,
    NULL, jsonb_build_object('profile_id', v_profile_id, 'version_id', v_version_id, 'source_type', v_sub.source_type)
  );

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile_id,
    'slug', (SELECT public_slug FROM public.alumni_profiles WHERE id = v_profile_id),
    'submission_version_id', v_version_id
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.delete_pending_submission(
  p_submission_id UUID,
  p_reason TEXT,
  p_expected_version INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_reason TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a submission';
  END IF;
  v_reason := public.require_reason(p_reason);

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be deleted';
  END IF;
  IF p_expected_version IS NOT NULL AND p_expected_version <> v_sub.current_version THEN
    RAISE EXCEPTION 'This submission changed. Review version % again.', v_sub.current_version;
  END IF;

  UPDATE public.submissions
  SET status = 'deleted', review_note = v_reason, reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  WHERE id = p_submission_id;

  INSERT INTO public.approval_events (submission_id, action, actor_user_id, note)
  VALUES (p_submission_id, 'deleted', auth.uid(), v_reason);

  PERFORM public.write_audit_log(
    'SUBMISSION_DELETED', 'submissions', p_submission_id, v_sub.profile_id, p_submission_id,
    jsonb_build_object('status', 'pending', 'summary', v_sub.summary),
    jsonb_build_object('status', 'deleted', 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.review_submission_decision(
  p_submission_id UUID,
  p_action TEXT,
  p_note TEXT,
  p_expected_version INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_note TEXT;
  v_status TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can review a submission';
  END IF;
  IF p_action NOT IN ('rejected', 'returned_for_changes') THEN
    RAISE EXCEPTION 'Unsupported review action';
  END IF;
  v_note := public.require_reason(p_note);

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be reviewed';
  END IF;
  IF p_expected_version IS NULL OR p_expected_version <> v_sub.current_version THEN
    RAISE EXCEPTION 'This submission changed. Review version % again.', v_sub.current_version;
  END IF;

  v_status := CASE WHEN p_action = 'rejected' THEN 'rejected' ELSE 'draft' END;
  UPDATE public.submissions
  SET status = v_status, review_note = v_note, reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  WHERE id = p_submission_id;

  INSERT INTO public.approval_events (submission_id, action, actor_user_id, note)
  VALUES (p_submission_id, p_action, auth.uid(), v_note);

  PERFORM public.write_audit_log(
    'SUBMISSION_REVIEWED', 'submissions', p_submission_id, v_sub.profile_id, p_submission_id,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', v_status, 'action', p_action, 'note', v_note)
  );
  RETURN jsonb_build_object('success', true, 'status', v_status);
END;
$fn$;

DROP FUNCTION IF EXISTS public.claim_student_id(TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.claim_student_id(
  p_student_id TEXT,
  p_full_name TEXT,
  p_phone TEXT,
  p_district TEXT,
  p_upazila TEXT,
  p_union_name TEXT,
  p_photo_path TEXT,
  p_division TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_email TEXT;
  v_confirmed TIMESTAMPTZ;
  v_phone TEXT;
  v_profile_id UUID;
  v_slug TEXT;
  v_submission_id UUID;
  v_version INTEGER;
  v_payload JSONB;
  v_photo TEXT;
  v_attempts INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in before claiming a student ID';
  END IF;

  SELECT count(*) INTO v_attempts
  FROM public.student_id_claim_attempts
  WHERE actor_user_id = auth.uid()
    AND created_at > now() - interval '15 minutes'
    AND outcome <> 'claimed';
  IF v_attempts >= 8 THEN
    RETURN jsonb_build_object('success', false, 'status', 'rate_limited');
  END IF;

  SELECT email, email_confirmed_at INTO v_email, v_confirmed
  FROM auth.users WHERE id = auth.uid();
  IF v_email IS NULL OR v_confirmed IS NULL THEN
    INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'email_unverified');
    RETURN jsonb_build_object('success', false, 'status', 'email_unverified');
  END IF;

  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = btrim(p_student_id)
  FOR UPDATE;

  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'unavailable');
    RETURN jsonb_build_object('success', false, 'status', 'unavailable');
  END IF;

  IF v_reg.claim_status = 'claimed' OR v_reg.claimed_auth_user_id IS NOT NULL THEN
    IF v_reg.claimed_auth_user_id = auth.uid() THEN
      RETURN jsonb_build_object('success', false, 'status', 'already_claimed', 'profile_id', v_reg.claimed_profile_id);
    END IF;
    INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'unavailable');
    RETURN jsonb_build_object('success', false, 'status', 'unavailable');
  END IF;

  IF v_reg.seed_email IS NULL AND v_reg.secondary_email IS NULL THEN
    INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'manual_verification_required');
    INSERT INTO public.student_id_claim_events (
      student_id_registry_id, event_type, actor_user_id, reason, metadata
    ) VALUES (
      v_reg.id, 'claim_failed', auth.uid(), 'manual_verification_required',
      jsonb_build_object('student_id', v_reg.student_id)
    );
    RETURN jsonb_build_object('success', false, 'status', 'manual_verification_required');
  END IF;

  IF lower(coalesce(v_reg.seed_email, '')) <> lower(v_email)
     AND lower(coalesce(v_reg.secondary_email, '')) <> lower(v_email) THEN
    INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'unavailable');
    RETURN jsonb_build_object('success', false, 'status', 'unavailable');
  END IF;

  IF nullif(btrim(coalesce(p_full_name, '')), '') IS NULL OR char_length(btrim(p_full_name)) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF nullif(btrim(coalesce(p_district, '')), '') IS NULL
     OR nullif(btrim(coalesce(p_upazila, '')), '') IS NULL
     OR nullif(btrim(coalesce(p_union_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'District, upazila, and union are required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'A Bangladesh local mobile number is required';
  END IF;

  v_photo := btrim(coalesce(p_photo_path, ''));
  IF v_photo = '' OR v_photo !~ '^[A-Za-z0-9][A-Za-z0-9/_.-]{0,240}$' OR v_photo ~ '\.\.|\\|://' THEN
    RAISE EXCEPTION 'Invalid photo path';
  END IF;
  IF v_photo NOT LIKE auth.uid()::text || '/%' THEN
    RAISE EXCEPTION 'Photo path must belong to the signed-in user';
  END IF;
  IF to_regclass('storage.objects') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM storage.objects
    WHERE bucket_id = 'profile-photos' AND name = v_photo
  ) THEN
    RAISE EXCEPTION 'Upload the profile photo before claiming the student ID';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.profile_accounts pa
    WHERE pa.auth_user_id = auth.uid()
      AND pa.status = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM public.alumni_profiles p
        WHERE p.id = pa.profile_id AND p.student_id_registry_id = v_reg.id
      )
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'account_already_linked');
  END IF;

  SELECT id INTO v_profile_id FROM public.alumni_profiles WHERE student_id_registry_id = v_reg.id;
  v_slug := trim(both '-' FROM regexp_replace(lower(btrim(p_full_name)), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'alumnus';
  END IF;
  v_slug := v_slug || '-' || substr(v_reg.id::text, 1, 8);

  IF v_profile_id IS NULL THEN
    INSERT INTO public.alumni_profiles (
      public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
      profile_photo_path, division, district, upazila, union_name, contact_email, phone_local,
      profile_state, publication_status, verification_status, source_type, created_by
    ) VALUES (
      v_slug, btrim(p_full_name), btrim(p_full_name), v_reg.program_id, v_reg.batch_id, v_reg.id,
      v_photo, nullif(btrim(coalesce(p_division, '')), ''), btrim(p_district), btrim(p_upazila), btrim(p_union_name),
      lower(v_email), v_phone, 'active', 'pending_review', 'student_id_verified', 'student_onboarding', auth.uid()
    )
    RETURNING id INTO v_profile_id;
  ELSE
    UPDATE public.alumni_profiles
    SET full_name = btrim(p_full_name),
        preferred_name = btrim(p_full_name),
        profile_photo_path = v_photo,
        division = nullif(btrim(coalesce(p_division, '')), ''),
        district = btrim(p_district),
        upazila = btrim(p_upazila),
        union_name = btrim(p_union_name),
        contact_email = lower(v_email),
        phone_local = v_phone,
        publication_status = 'pending_review',
        published_by = NULL,
        published_at = NULL,
        verification_status = 'student_id_verified',
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = v_profile_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profile_accounts
    WHERE profile_id = v_profile_id AND auth_user_id = auth.uid() AND status = 'active'
  ) THEN
    INSERT INTO public.profile_accounts (profile_id, auth_user_id, status, linked_by)
    VALUES (v_profile_id, auth.uid(), 'active', auth.uid());
    INSERT INTO public.profile_account_events (profile_id, auth_user_id, event_type, actor_user_id, reason)
    VALUES (v_profile_id, auth.uid(), 'linked', auth.uid(), 'Student ID claim');
  END IF;

  v_payload := jsonb_build_object(
    'contract_version', 1,
    'submitter_name', btrim(p_full_name),
    'submitter_email', lower(v_email),
    'submitter_phone', v_phone,
    'normalized_phone', v_phone,
    'batch_id', v_reg.batch_id,
    'source_type', 'student_onboarding',
    'profile', jsonb_build_object(
      'full_name', btrim(p_full_name),
      'preferred_name', btrim(p_full_name),
      'division', nullif(btrim(coalesce(p_division, '')), ''),
      'district', btrim(p_district),
      'upazila', btrim(p_upazila),
      'union_name', btrim(p_union_name),
      'contact_email', lower(v_email),
      'phone_local', v_phone,
      'profile_photo_path', v_photo,
      'share_contact_email', false,
      'share_phone', false
    ),
    'employment', '[]'::jsonb,
    'education', '[]'::jsonb,
    'activities', '[]'::jsonb,
    'social_links', '[]'::jsonb,
    'skills', '[]'::jsonb,
    'certifications', '[]'::jsonb,
    'achievements', '[]'::jsonb,
    'custom_fields', '[]'::jsonb
  );

  SELECT id, current_version INTO v_submission_id, v_version
  FROM public.submissions
  WHERE profile_id = v_profile_id AND status = 'pending' AND submission_type = 'new_profile'
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_submission_id IS NULL THEN
    INSERT INTO public.submissions (
      profile_id, submission_type, status, submitted_by, submitted_as_role, source_type,
      summary, normalized_phone, current_version, submitted_at
    ) VALUES (
      v_profile_id, 'new_profile', 'pending', auth.uid(), public.current_user_role(), 'student_onboarding',
      btrim(p_full_name), v_phone, 1, now()
    )
    RETURNING id INTO v_submission_id;
    v_version := 0;
  END IF;

  INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
  VALUES (v_submission_id, coalesce(v_version, 0) + 1, v_payload, auth.uid());
  UPDATE public.submissions
  SET current_version = coalesce(v_version, 0) + 1, normalized_phone = v_phone, updated_at = now()
  WHERE id = v_submission_id;

  UPDATE public.student_id_registry
  SET claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_auth_user_id = auth.uid(),
      claimed_at = now(),
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = v_reg.id AND claim_status = 'available' AND claimed_auth_user_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This student ID was claimed by another request';
  END IF;

  INSERT INTO public.student_id_claim_events (
    student_id_registry_id, event_type, actor_user_id, related_profile_id, related_auth_user_id, metadata
  ) VALUES (
    v_reg.id, 'claim_completed', auth.uid(), v_profile_id, auth.uid(),
    jsonb_build_object('student_id', v_reg.student_id, 'publication_status', 'pending_review')
  );
  INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'claimed');

  PERFORM public.write_audit_log(
    'STUDENT_ID_CLAIMED', 'student_id_registry', v_reg.id, v_profile_id, v_submission_id,
    jsonb_build_object('claim_status', 'available'),
    jsonb_build_object('claim_status', 'claimed', 'profile_id', v_profile_id, 'publication_status', 'pending_review')
  );

  RETURN jsonb_build_object(
    'success', true,
    'status', 'pending_review',
    'profile_id', v_profile_id,
    'submission_id', v_submission_id,
    'slug', v_slug
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.reset_student_id_claim(p_student_id TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_reason TEXT;
  v_link public.profile_accounts%ROWTYPE;
  v_profile_id UUID;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can reset a claim';
  END IF;
  v_reason := public.require_reason(p_reason);

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = btrim(p_student_id) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student ID not found';
  END IF;
  IF v_reg.claim_status <> 'claimed' THEN
    RAISE EXCEPTION 'Student ID is not currently claimed';
  END IF;

  v_profile_id := v_reg.claimed_profile_id;

  -- Reset registry entry
  UPDATE public.student_id_registry
  SET claim_status = 'available',
      claimed_profile_id = NULL,
      claimed_auth_user_id = NULL,
      claimed_at = NULL,
      seed_phone = NULL,
      normalized_phone = NULL,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = v_reg.id;

  -- Clean up sign-up profile data
  IF v_profile_id IS NOT NULL THEN
    DELETE FROM public.approval_events WHERE submission_id IN (SELECT id FROM public.submissions WHERE profile_id = v_profile_id);
    DELETE FROM public.submission_versions WHERE submission_id IN (SELECT id FROM public.submissions WHERE profile_id = v_profile_id);
    DELETE FROM public.submissions WHERE profile_id = v_profile_id;
    DELETE FROM public.profile_account_events WHERE profile_id = v_profile_id;
    DELETE FROM public.profile_accounts WHERE profile_id = v_profile_id;
    DELETE FROM public.alumni_profiles WHERE id = v_profile_id;
  END IF;

  INSERT INTO public.student_id_claim_events (
    student_id_registry_id, event_type, actor_user_id, related_profile_id, related_auth_user_id, reason, metadata
  ) VALUES (
    v_reg.id, 'claim_reset', auth.uid(), v_profile_id, v_reg.claimed_auth_user_id, v_reason,
    jsonb_build_object('previous_claim', jsonb_build_object(
      'claimed_at', v_reg.claimed_at,
      'claimed_auth_user_id', v_reg.claimed_auth_user_id,
      'claimed_profile_id', v_profile_id,
      'official_name', v_reg.official_name,
      'seed_email', v_reg.seed_email
    ))
  );

  PERFORM public.write_audit_log(
    'CLAIM_REVOKED_AND_RESET', 'student_id_registry', v_reg.id, v_profile_id, NULL,
    jsonb_build_object('claim_status', 'claimed', 'claimed_auth_user_id', v_reg.claimed_auth_user_id, 'claimed_profile_id', v_profile_id),
    jsonb_build_object('claim_status', 'available', 'reason', v_reason, 'profile_removed', v_profile_id)
  );

  RETURN jsonb_build_object('success', true, 'student_id', v_reg.student_id, 'profile_id', v_profile_id);
END;
$fn$;

-- Import split, administration, directory projection, and access grants.

CREATE OR REPLACE FUNCTION public.import_student_ids(p_file_name TEXT, p_rows JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  RAISE EXCEPTION 'Use preview_student_id_import, then commit_student_id_import. Preview does not write student IDs.';
END;
$fn$;

CREATE OR REPLACE FUNCTION public.preview_student_id_import(
  p_file_name TEXT,
  p_rows JSONB,
  p_batch_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row JSONB;
  v_index INTEGER := 0;
  v_student_id TEXT;
  v_name TEXT;
  v_email TEXT;
  v_phone TEXT;
  v_batch_id UUID;
  v_program_id UUID;
  v_batch_count INTEGER;
  v_batch_number INTEGER;
  v_seen TEXT[] := ARRAY[]::TEXT[];
  v_errors JSONB := '[]'::jsonb;
  v_duplicates JSONB := '[]'::jsonb;
  v_valid JSONB := '[]'::jsonb;
  v_import_id UUID;
  v_existing public.student_id_registry%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can import student IDs';
  END IF;
  IF nullif(btrim(coalesce(p_file_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'File name is required';
  END IF;
  IF jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'Import rows must be an array';
  END IF;
  IF jsonb_array_length(p_rows) > 2000 OR octet_length(p_rows::text) > 2000000 THEN
    RAISE EXCEPTION 'Import file is too large';
  END IF;

  FOR v_row IN SELECT * FROM jsonb_array_elements(p_rows)
  LOOP
    v_index := v_index + 1;
    v_student_id := btrim(coalesce(v_row->>'student_id', ''));
    v_name := btrim(coalesce(v_row->>'name', v_row->>'official_name', ''));
    v_email := nullif(lower(btrim(coalesce(v_row->>'email', ''))), '');
    v_phone := public.normalize_phone_number(v_row->>'phone');
    IF coalesce(v_row->>'batch_id', '') <> ''
       AND btrim(v_row->>'batch_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'batch_id is not a UUID'));
      CONTINUE;
    END IF;
    v_batch_id := public.safe_uuid(v_row->>'batch_id');
    IF v_batch_id IS NULL THEN
      v_batch_id := p_batch_id;
    END IF;

    IF v_batch_id IS NULL AND coalesce(v_row->>'batch_number', '') ~ '^[0-9]+$' THEN
      v_batch_number := (v_row->>'batch_number')::integer;
    ELSIF v_batch_id IS NULL AND upper(btrim(coalesce(v_row->>'batch_code', ''))) ~ '^BB[0-9]+$' THEN
      v_batch_number := substring(upper(btrim(v_row->>'batch_code')) FROM 3)::integer;
    ELSE
      v_batch_number := NULL;
    END IF;

    IF v_batch_id IS NULL AND v_batch_number IS NOT NULL THEN
      SELECT count(*) INTO v_batch_count
      FROM public.batches WHERE batch_number = v_batch_number AND is_active;
      IF v_batch_count = 1 THEN
        SELECT id INTO v_batch_id FROM public.batches WHERE batch_number = v_batch_number AND is_active;
      END IF;
    ELSE
      v_batch_count := CASE WHEN v_batch_id IS NULL THEN 0 ELSE 1 END;
    END IF;

    IF v_student_id !~ '^[0-9]{7,12}$' THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Student ID must be 7 to 12 digits'));
      CONTINUE;
    END IF;
    IF v_student_id = ANY (v_seen) THEN
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'type', 'duplicate_in_file'));
      CONTINUE;
    END IF;
    v_seen := v_seen || v_student_id;
    -- A Super Admin roster row is the student ID only. Name and contact stay blank until sign-up.
    IF char_length(v_name) < 2 THEN
      v_name := NULL;
    END IF;
    IF v_email IS NOT NULL AND v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Invalid email'));
      CONTINUE;
    END IF;
    IF nullif(btrim(coalesce(v_row->>'phone', '')), '') IS NOT NULL AND v_phone IS NULL THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Invalid phone number'));
      CONTINUE;
    END IF;
    IF v_batch_id IS NULL THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Pass batch_id or batch_number. Display names are not a batch key.'));
      CONTINUE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.batches WHERE id = v_batch_id AND is_active) THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Batch was not found'));
      CONTINUE;
    END IF;

    SELECT * INTO v_existing FROM public.student_id_registry WHERE student_id = v_student_id;
    IF FOUND THEN
      IF nullif(btrim(coalesce(v_existing.official_name, '')), '') IS NOT NULL THEN
        -- Both student ID and name already exist in DB
        v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object(
          'row', v_index,
          'student_id', v_student_id,
          'name', v_existing.official_name,
          'type', 'duplicate_both_exist',
          'message', 'Both student ID and name already exist in registry.'
        ));
        CONTINUE;
      ELSIF v_name IS NOT NULL AND btrim(v_name) <> '' THEN
        -- Student ID exists with no name; take name only!
        v_valid := v_valid || jsonb_build_array(jsonb_build_object(
          'action', 'update_name_only',
          'student_id', v_student_id,
          'official_name', v_name,
          'batch_id', v_existing.batch_id,
          'program_id', v_existing.program_id,
          'registry_id', v_existing.id
        ));
        CONTINUE;
      ELSE
        -- Student ID is already in DB without a name, but input also has no name
        v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object(
          'row', v_index,
          'student_id', v_student_id,
          'type', 'exact_duplicate',
          'message', 'Student ID already exists on the roster.'
        ));
        CONTINUE;
      END IF;
    END IF;

    SELECT program_id INTO v_program_id FROM public.batches WHERE id = v_batch_id;
    v_valid := v_valid || jsonb_build_array(jsonb_build_object(
      'action', 'insert',
      'student_id', v_student_id,
      'official_name', v_name,
      'seed_email', v_email,
      'phone_local', v_phone,
      'batch_id', v_batch_id,
      'program_id', v_program_id
    ));
  END LOOP;

  INSERT INTO public.student_id_imports (
    file_name, uploaded_by, status, total_rows, valid_rows, duplicate_rows, invalid_rows,
    error_report, batch_id, preview_payload, expires_at
  ) VALUES (
    btrim(p_file_name), auth.uid(), 'preview', v_index, jsonb_array_length(v_valid),
    jsonb_array_length(v_duplicates), jsonb_array_length(v_errors),
    v_errors || v_duplicates, p_batch_id,
    jsonb_build_object('rows', v_valid),
    now() + interval '24 hours'
  )
  RETURNING id INTO v_import_id;

  PERFORM public.write_audit_log(
    'STUDENT_ID_IMPORT_PREVIEWED', 'student_id_imports', v_import_id, NULL, NULL,
    NULL, jsonb_build_object('valid', jsonb_array_length(v_valid), 'errors', jsonb_array_length(v_errors), 'duplicates', jsonb_array_length(v_duplicates))
  );

  RETURN jsonb_build_object(
    'success', true,
    'import_id', v_import_id,
    'status', 'preview',
    'valid', jsonb_array_length(v_valid),
    'errors', v_errors,
    'duplicates', v_duplicates,
    'registry_writes', 0
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.commit_student_id_import(p_import_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_imp public.student_id_imports%ROWTYPE;
  v_row JSONB;
  v_inserted INTEGER := 0;
  v_names_taken INTEGER := 0;
  v_duplicates JSONB := '[]'::jsonb;
  v_summary JSONB;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can commit a student ID import';
  END IF;

  SELECT * INTO v_imp FROM public.student_id_imports WHERE id = p_import_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Import was not found';
  END IF;
  IF v_imp.status IN ('completed', 'completed_with_errors') THEN
    RETURN coalesce(v_imp.result_summary, jsonb_build_object('success', true, 'idempotent', true, 'import_id', p_import_id));
  END IF;
  IF v_imp.status = 'cancelled' THEN
    RAISE EXCEPTION 'This preview was cancelled';
  END IF;
  IF v_imp.status <> 'preview' THEN
    RAISE EXCEPTION 'Only a preview can be committed';
  END IF;
  IF v_imp.expires_at IS NOT NULL AND v_imp.expires_at < now() THEN
    RAISE EXCEPTION 'This preview has expired';
  END IF;

  FOR v_row IN SELECT * FROM jsonb_array_elements(coalesce(v_imp.preview_payload->'rows', '[]'::jsonb))
  LOOP
    IF coalesce(v_row->>'action', '') = 'update_name_only' THEN
      UPDATE public.student_id_registry
      SET official_name = nullif(btrim(v_row->>'official_name'), ''),
          updated_by = auth.uid(),
          updated_at = now()
      WHERE student_id = v_row->>'student_id'
        AND (official_name IS NULL OR btrim(official_name) = '');
      v_names_taken := v_names_taken + 1;
      CONTINUE;
    END IF;

    IF EXISTS (SELECT 1 FROM public.student_id_registry WHERE student_id = v_row->>'student_id') THEN
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object('student_id', v_row->>'student_id', 'type', 'exact_duplicate'));
      CONTINUE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.batches WHERE id = public.safe_uuid(v_row->>'batch_id') AND is_active) THEN
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object('student_id', v_row->>'student_id', 'type', 'batch_missing'));
      CONTINUE;
    END IF;
    BEGIN
      INSERT INTO public.student_id_registry (
        student_id, program_id, batch_id, import_id, claim_status, enabled,
        official_name, seed_email, seed_phone, normalized_phone, created_by
      ) VALUES (
        v_row->>'student_id',
        public.safe_uuid(v_row->>'program_id'),
        public.safe_uuid(v_row->>'batch_id'),
        v_imp.id,
        'available',
        true,
        nullif(btrim(coalesce(v_row->>'official_name', '')), ''),
        nullif(btrim(coalesce(v_row->>'seed_email', '')), ''),
        nullif(btrim(coalesce(v_row->>'phone_local', '')), ''),
        nullif(btrim(coalesce(v_row->>'phone_local', '')), ''),
        auth.uid()
      );
      v_inserted := v_inserted + 1;
    EXCEPTION WHEN unique_violation THEN
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object('student_id', v_row->>'student_id', 'type', 'exact_duplicate'));
    END;
  END LOOP;

  v_summary := jsonb_build_object(
    'success', true,
    'import_id', v_imp.id,
    'inserted', v_inserted,
    'names_taken', v_names_taken,
    'duplicates', v_duplicates,
    'idempotent', false
  );

  UPDATE public.student_id_imports
  SET status = CASE WHEN jsonb_array_length(v_duplicates) > 0 THEN 'completed_with_errors' ELSE 'completed' END,
      inserted_rows = v_inserted,
      duplicate_rows = duplicate_rows + jsonb_array_length(v_duplicates),
      result_summary = v_summary,
      completed_at = now()
  WHERE id = v_imp.id;

  PERFORM public.write_audit_log(
    'STUDENT_IDS_IMPORTED', 'student_id_imports', v_imp.id, NULL, NULL,
    NULL, v_summary
  );
  RETURN v_summary;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.cancel_student_id_import(p_import_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_status TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can cancel a student ID import';
  END IF;
  SELECT status INTO v_status FROM public.student_id_imports WHERE id = p_import_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Import was not found';
  END IF;
  IF v_status IN ('completed', 'completed_with_errors') THEN
    RAISE EXCEPTION 'A committed import cannot be cancelled';
  END IF;
  UPDATE public.student_id_imports
  SET status = 'cancelled', completed_at = now()
  WHERE id = p_import_id AND status = 'preview';
  RETURN jsonb_build_object('success', true, 'status', 'cancelled', 'registry_writes', 0);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.assign_user_role(p_target_user_id UUID, p_role TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_old TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can assign roles';
  END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'A Super Admin cannot change their own role with this action';
  END IF;
  IF p_role NOT IN ('super_admin', 'admin', 'alumni', 'viewer') THEN
    RAISE EXCEPTION 'Unknown role';
  END IF;
  v_reason := public.require_reason(p_reason);
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_target_user_id) THEN
    RAISE EXCEPTION 'User was not found';
  END IF;

  SELECT role INTO v_old FROM public.user_roles WHERE user_id = p_target_user_id FOR UPDATE;
  IF v_old = 'super_admin' AND p_role <> 'super_admin' AND (
    SELECT count(*) FROM public.user_roles WHERE role = 'super_admin'
  ) <= 1 THEN
    RAISE EXCEPTION 'The last Super Admin cannot be removed';
  END IF;

  INSERT INTO public.user_roles (user_id, role, granted_by)
  VALUES (p_target_user_id, p_role, auth.uid())
  ON CONFLICT (user_id) DO UPDATE
  SET role = EXCLUDED.role, granted_by = auth.uid();

  INSERT INTO public.role_change_logs (target_user_id, old_role, new_role, changed_by, reason)
  VALUES (p_target_user_id, v_old, p_role, auth.uid(), v_reason);

  PERFORM public.write_audit_log(
    'ROLE_CHANGED', 'user_roles', p_target_user_id, NULL, NULL,
    jsonb_build_object('role', v_old),
    jsonb_build_object('role', p_role, 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true, 'old_role', v_old, 'new_role', p_role);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.upsert_batch(
  p_program_id UUID,
  p_batch_number INTEGER,
  p_display_name TEXT,
  p_is_active BOOLEAN,
  p_reason TEXT,
  p_id UUID DEFAULT NULL,
  p_admission_year INTEGER DEFAULT NULL,
  p_graduation_year INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_id UUID;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage batches';
  END IF;
  v_reason := public.require_reason(p_reason);
  IF p_batch_number IS NULL OR p_batch_number < 1 OR nullif(btrim(coalesce(p_display_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Batch number and display name are required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academic_programs WHERE id = p_program_id) THEN
    RAISE EXCEPTION 'Program was not found';
  END IF;

  IF p_id IS NOT NULL THEN
    UPDATE public.batches
    SET display_name = btrim(p_display_name),
        is_active = coalesce(p_is_active, is_active),
        admission_year = p_admission_year,
        graduation_year = p_graduation_year,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = p_id AND program_id = p_program_id AND batch_number = p_batch_number
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Batch was not found';
    END IF;
  ELSE
    INSERT INTO public.batches (program_id, batch_number, display_name, admission_year, graduation_year, is_active, created_by)
    VALUES (p_program_id, p_batch_number, btrim(p_display_name), p_admission_year, p_graduation_year, coalesce(p_is_active, true), auth.uid())
    ON CONFLICT (program_id, batch_number) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        is_active = EXCLUDED.is_active,
        admission_year = EXCLUDED.admission_year,
        graduation_year = EXCLUDED.graduation_year,
        updated_by = auth.uid(),
        updated_at = now()
    RETURNING id INTO v_id;
  END IF;

  PERFORM public.write_audit_log(
    'BATCH_UPSERTED', 'batches', v_id, NULL, NULL,
    NULL, jsonb_build_object('batch_number', p_batch_number, 'display_name', btrim(p_display_name), 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true, 'batch_id', v_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.manage_canonical_catalog(p_entity TEXT, p_action TEXT, p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_name TEXT;
  v_norm TEXT;
  v_id UUID;
  v_slug TEXT;
  v_active BOOLEAN;
BEGIN
  IF p_action NOT IN ('create', 'update', 'deactivate') THEN
    RAISE EXCEPTION 'Unsupported catalog action';
  END IF;
  IF p_entity = 'job_role' THEN
    RETURN public.upsert_job_role(
      p_payload->>'name',
      p_payload->>'reason',
      public.safe_uuid(p_payload->>'id'),
      CASE WHEN p_action = 'deactivate' THEN false ELSE coalesce((p_payload->>'is_active')::boolean, true) END
    );
  END IF;
  IF NOT public.is_super_admin() AND NOT (public.is_admin_or_super() AND p_entity = 'company' AND p_action = 'create') THEN
    RAISE EXCEPTION 'Not authorized to manage this catalog';
  END IF;
  IF p_action = 'deactivate' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can deactivate canonical records';
  END IF;
  v_reason := public.require_reason(p_payload->>'reason');
  v_name := btrim(coalesce(p_payload->>'name', ''));
  v_norm := public.normalize_entity_name(v_name);
  v_id := public.safe_uuid(p_payload->>'id');
  v_active := CASE WHEN p_action = 'deactivate' THEN false ELSE coalesce((p_payload->>'is_active')::boolean, true) END;
  IF p_action <> 'deactivate' AND v_norm IS NULL THEN
    RAISE EXCEPTION 'Name is required';
  END IF;
  v_slug := trim(both '-' FROM regexp_replace(coalesce(v_norm, 'item'), '[^a-z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);

  IF p_entity = 'company' THEN
    IF v_id IS NOT NULL THEN
      UPDATE public.companies
      SET name = CASE WHEN p_action = 'deactivate' THEN name ELSE v_name END,
          normalized_name = CASE WHEN p_action = 'deactivate' THEN normalized_name ELSE v_norm END,
          is_active = v_active,
          industry_id = CASE WHEN p_action = 'deactivate' THEN industry_id ELSE coalesce(public.safe_uuid(p_payload->>'industry_id'), industry_id) END,
          updated_by = auth.uid(),
          updated_at = now()
      WHERE id = v_id RETURNING id INTO v_id;
    ELSE
      SELECT id INTO v_id FROM public.companies WHERE normalized_name = v_norm;
      IF v_id IS NULL THEN
        INSERT INTO public.companies (name, normalized_name, slug, industry_id, is_active, created_by)
        VALUES (v_name, v_norm, v_slug, public.safe_uuid(p_payload->>'industry_id'), v_active, auth.uid())
        RETURNING id INTO v_id;
      END IF;
    END IF;
  ELSIF p_entity = 'industry' THEN
    IF v_id IS NOT NULL THEN
      UPDATE public.industries
      SET name = CASE WHEN p_action = 'deactivate' THEN name ELSE v_name END,
          is_active = v_active, updated_by = auth.uid(), updated_at = now()
      WHERE id = v_id RETURNING id INTO v_id;
    ELSE
      INSERT INTO public.industries (name, slug, is_active, created_by) VALUES (v_name, v_slug, v_active, auth.uid()) RETURNING id INTO v_id;
    END IF;
  ELSIF p_entity = 'skill' THEN
    SELECT id INTO v_id FROM public.skills WHERE normalized_name = v_norm AND p_action = 'create';
    IF v_id IS NULL THEN
      IF p_action = 'create' THEN
        INSERT INTO public.skills (name, normalized_name, is_active) VALUES (v_name, v_norm, v_active) RETURNING id INTO v_id;
      ELSE
        UPDATE public.skills SET name = coalesce(nullif(v_name, ''), name), is_active = v_active, updated_at = now()
        WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
      END IF;
    END IF;
  ELSIF p_entity IN ('organization', 'institution', 'certification') THEN
    IF p_entity = 'organization' THEN
      SELECT id INTO v_id FROM public.organizations WHERE normalized_name = v_norm AND p_action = 'create';
      IF v_id IS NULL AND p_action = 'create' THEN
        INSERT INTO public.organizations (name, normalized_name, is_active, created_by) VALUES (v_name, v_norm, v_active, auth.uid()) RETURNING id INTO v_id;
      ELSIF p_action <> 'create' THEN
        UPDATE public.organizations SET is_active = v_active, name = coalesce(nullif(v_name, ''), name), updated_by = auth.uid(), updated_at = now()
        WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
      END IF;
    ELSIF p_entity = 'institution' THEN
      SELECT id INTO v_id FROM public.institutions WHERE normalized_name = v_norm AND p_action = 'create';
      IF v_id IS NULL AND p_action = 'create' THEN
        INSERT INTO public.institutions (name, normalized_name, is_active) VALUES (v_name, v_norm, v_active) RETURNING id INTO v_id;
      ELSIF p_action <> 'create' THEN
        UPDATE public.institutions SET is_active = v_active, name = coalesce(nullif(v_name, ''), name), updated_at = now()
        WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
      END IF;
    ELSE
      SELECT id INTO v_id FROM public.certifications WHERE normalized_name = v_norm AND p_action = 'create';
      IF v_id IS NULL AND p_action = 'create' THEN
        INSERT INTO public.certifications (name, normalized_name, is_active) VALUES (v_name, v_norm, v_active) RETURNING id INTO v_id;
      ELSIF p_action <> 'create' THEN
        UPDATE public.certifications SET is_active = v_active, name = coalesce(nullif(v_name, ''), name), updated_at = now()
        WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
      END IF;
    END IF;
  ELSIF p_entity = 'employment_type' THEN
    IF p_action = 'create' THEN
      INSERT INTO public.employment_types (name, slug, is_active) VALUES (v_name, v_slug, v_active) RETURNING id INTO v_id;
    ELSE
      UPDATE public.employment_types SET is_active = v_active, updated_at = now() WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
    END IF;
  ELSIF p_entity = 'activity_type' THEN
    IF p_action = 'create' THEN
      INSERT INTO public.activity_types (name, slug, is_active) VALUES (v_name, v_slug, v_active) RETURNING id INTO v_id;
    ELSE
      UPDATE public.activity_types SET is_active = v_active, updated_at = now() WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
    END IF;
  ELSIF p_entity = 'job_function' THEN
    IF p_action = 'create' THEN
      INSERT INTO public.job_functions (name, slug, is_active) VALUES (v_name, v_slug, v_active) RETURNING id INTO v_id;
    ELSE
      UPDATE public.job_functions SET is_active = v_active, updated_at = now() WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
    END IF;
  ELSIF p_entity = 'activity' THEN
    IF public.safe_uuid(p_payload->>'activity_type_id') IS NULL AND p_action = 'create' THEN
      RAISE EXCEPTION 'Activity type is required';
    END IF;
    IF p_action = 'create' THEN
      INSERT INTO public.activities (activity_type_id, name, normalized_name, organization_id, is_active, created_by)
      VALUES (public.safe_uuid(p_payload->>'activity_type_id'), v_name, v_norm, public.safe_uuid(p_payload->>'organization_id'), v_active, auth.uid())
      RETURNING id INTO v_id;
    ELSE
      UPDATE public.activities SET is_active = v_active, updated_by = auth.uid(), updated_at = now()
      WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported catalog entity';
  END IF;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Catalog record was not found';
  END IF;
  PERFORM public.write_audit_log(
    'CATALOG_CHANGED', p_entity, v_id, NULL, NULL,
    NULL, jsonb_build_object('action', p_action, 'name', v_name, 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true, 'id', v_id, 'entity', p_entity, 'action', p_action);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.resolve_reference_suggestion(
  p_suggestion_id UUID,
  p_resolved_id UUID,
  p_note TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.reference_data_suggestions%ROWTYPE;
  v_note TEXT;
  v_id UUID;
  v_norm TEXT;
  v_slug TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can resolve a suggestion';
  END IF;
  v_note := public.require_reason(p_note);
  SELECT * INTO v_row FROM public.reference_data_suggestions WHERE id = p_suggestion_id FOR UPDATE;
  IF NOT FOUND OR v_row.status <> 'pending' THEN
    RAISE EXCEPTION 'Pending suggestion was not found';
  END IF;
  v_id := p_resolved_id;
  v_norm := public.normalize_entity_name(v_row.proposed_name);
  v_slug := trim(both '-' FROM regexp_replace(coalesce(v_norm, 'item'), '[^a-z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);

  IF v_row.entity_type = 'company' THEN
    IF v_id IS NULL THEN
      SELECT id INTO v_id FROM public.companies WHERE normalized_name = v_norm;
      IF v_id IS NULL THEN
        INSERT INTO public.companies (name, normalized_name, slug, is_active, created_by)
        VALUES (v_row.proposed_name, v_norm, v_slug, true, auth.uid()) RETURNING id INTO v_id;
      END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM public.companies WHERE id = v_id) THEN
      RAISE EXCEPTION 'Company was not found';
    END IF;
    UPDATE public.reference_data_suggestions
    SET status = 'approved', resolved_company_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now()
    WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'job_role' THEN
    IF v_id IS NULL THEN
      SELECT id INTO v_id FROM public.job_roles WHERE normalized_name = v_norm;
      IF v_id IS NULL THEN
        INSERT INTO public.job_roles (name, normalized_name, slug, is_active, created_by)
        VALUES (v_row.proposed_name, v_norm, v_slug, true, auth.uid()) RETURNING id INTO v_id;
      END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM public.job_roles WHERE id = v_id) THEN
      RAISE EXCEPTION 'Job role was not found';
    END IF;
    UPDATE public.reference_data_suggestions
    SET status = 'approved', resolved_job_role_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now()
    WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'industry' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.industries WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing industry';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_industry_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'organization' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.organizations WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing organization';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_organization_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'activity' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.activities WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing activity';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_activity_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'institution' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.institutions WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing institution';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_institution_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'skill' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.skills WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing skill';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_skill_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'certification' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.certifications WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing certification';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_certification_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSE
    RAISE EXCEPTION 'Unsupported suggestion type';
  END IF;

  PERFORM public.write_audit_log(
    'SUGGESTION_RESOLVED', 'reference_data_suggestions', v_row.id, NULL, NULL,
    jsonb_build_object('status', 'pending', 'proposed_name', v_row.proposed_name),
    jsonb_build_object('status', 'approved', 'resolved_id', coalesce(v_id, p_resolved_id), 'note', v_note)
  );
  RETURN jsonb_build_object('success', true, 'resolved_id', coalesce(v_id, p_resolved_id));
END;
$fn$;

CREATE OR REPLACE FUNCTION public.relink_profile_account(p_profile_id UUID, p_auth_user_id UUID, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_link public.profile_accounts%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can relink a profile';
  END IF;
  v_reason := public.require_reason(p_reason);
  IF NOT EXISTS (SELECT 1 FROM public.alumni_profiles WHERE id = p_profile_id) THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_auth_user_id) THEN
    RAISE EXCEPTION 'User was not found';
  END IF;

  FOR v_link IN
    SELECT * FROM public.profile_accounts
    WHERE status = 'active' AND (profile_id = p_profile_id OR auth_user_id = p_auth_user_id)
    FOR UPDATE
  LOOP
    UPDATE public.profile_accounts
    SET status = 'revoked', revoked_by = auth.uid(), revoked_at = now(), updated_at = now()
    WHERE id = v_link.id;
    INSERT INTO public.profile_account_events (profile_id, auth_user_id, event_type, actor_user_id, reason)
    VALUES (v_link.profile_id, v_link.auth_user_id, 'revoked', auth.uid(), v_reason);
  END LOOP;

  INSERT INTO public.profile_accounts (profile_id, auth_user_id, status, linked_by)
  VALUES (p_profile_id, p_auth_user_id, 'active', auth.uid());
  INSERT INTO public.profile_account_events (profile_id, auth_user_id, event_type, actor_user_id, reason)
  VALUES (p_profile_id, p_auth_user_id, 'relinked', auth.uid(), v_reason);

  UPDATE public.student_id_registry
  SET claimed_auth_user_id = p_auth_user_id, updated_by = auth.uid(), updated_at = now()
  WHERE claimed_profile_id = p_profile_id AND claim_status = 'claimed';

  PERFORM public.write_audit_log(
    'PROFILE_RELINKED', 'profile_accounts', p_profile_id, p_profile_id, NULL,
    NULL, jsonb_build_object('auth_user_id', p_auth_user_id, 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.upsert_custom_field(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_id UUID;
  v_option JSONB;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage custom fields';
  END IF;
  v_reason := public.require_reason(p_payload->>'reason');
  IF nullif(btrim(coalesce(p_payload->>'field_key', '')), '') IS NULL
     OR nullif(btrim(coalesce(p_payload->>'label', '')), '') IS NULL THEN
    RAISE EXCEPTION 'Field key and label are required';
  END IF;
  IF p_payload->>'value_type' NOT IN ('text', 'long_text', 'integer', 'decimal', 'boolean', 'date', 'url', 'single_select', 'multi_select') THEN
    RAISE EXCEPTION 'Unsupported custom field type';
  END IF;

  v_id := public.safe_uuid(p_payload->>'id');
  IF v_id IS NULL THEN
    INSERT INTO public.custom_field_definitions (
      entity_type, field_key, label, description, value_type, is_required, is_public, is_searchable, is_active, created_by
    ) VALUES (
      coalesce(nullif(btrim(coalesce(p_payload->>'entity_type', '')), ''), 'alumni_profile'),
      btrim(p_payload->>'field_key'), btrim(p_payload->>'label'), p_payload->>'description',
      p_payload->>'value_type',
      coalesce((p_payload->>'is_required')::boolean, false),
      coalesce((p_payload->>'is_public')::boolean, false),
      coalesce((p_payload->>'is_searchable')::boolean, false),
      coalesce((p_payload->>'is_active')::boolean, true),
      auth.uid()
    )
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.custom_field_definitions
    SET label = btrim(p_payload->>'label'),
        description = p_payload->>'description',
        is_required = coalesce((p_payload->>'is_required')::boolean, is_required),
        is_public = coalesce((p_payload->>'is_public')::boolean, is_public),
        is_active = coalesce((p_payload->>'is_active')::boolean, is_active),
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = v_id
    RETURNING id INTO v_id;
  END IF;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Custom field was not found';
  END IF;

  IF jsonb_typeof(p_payload->'options') = 'array' THEN
    FOR v_option IN SELECT * FROM jsonb_array_elements(p_payload->'options')
    LOOP
      INSERT INTO public.custom_field_options (field_definition_id, value, label, sort_order, is_active)
      VALUES (v_id, btrim(v_option->>'value'), btrim(v_option->>'label'), coalesce((v_option->>'sort_order')::integer, 0), true)
      ON CONFLICT (field_definition_id, value) DO UPDATE
      SET label = EXCLUDED.label, sort_order = EXCLUDED.sort_order, is_active = true;
    END LOOP;
  END IF;

  PERFORM public.write_audit_log(
    'CUSTOM_FIELD_UPSERTED', 'custom_field_definitions', v_id, NULL, NULL,
    NULL, jsonb_build_object('field_key', p_payload->>'field_key', 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true, 'field_definition_id', v_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_read_profile(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row JSONB;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read private profile fields';
  END IF;
  SELECT jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'full_name', p.full_name,
    'contact_email', p.contact_email,
    'phone_local', p.phone_local,
    'student_id', r.student_id,
    'publication_status', p.publication_status,
    'share_contact_email', p.share_contact_email,
    'share_phone', p.share_phone
  ) INTO v_row
  FROM public.alumni_profiles p
  LEFT JOIN public.student_id_registry r ON r.id = p.student_id_registry_id
  WHERE p.id = p_profile_id;
  IF v_row IS NULL THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;
  RETURN v_row;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.read_own_profile()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in is required';
  END IF;
  SELECT jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'full_name', p.full_name,
    'contact_email', p.contact_email,
    'phone_local', p.phone_local,
    'student_id', r.student_id,
    'publication_status', p.publication_status,
    'district', p.district,
    'upazila', p.upazila,
    'union_name', p.union_name
  ) INTO v_row
  FROM public.profile_accounts a
  JOIN public.alumni_profiles p ON p.id = a.profile_id
  LEFT JOIN public.student_id_registry r ON r.id = p.student_id_registry_id
  WHERE a.auth_user_id = auth.uid() AND a.status = 'active'
  LIMIT 1;
  RETURN coalesce(v_row, jsonb_build_object('success', false));
END;
$fn$;

-- Directory projection and role grants. Drops only this app's known policies.

DROP VIEW IF EXISTS public.directory_shared_contacts;
DROP VIEW IF EXISTS public.directory_profiles;

CREATE VIEW public.directory_profiles
WITH (security_invoker = true) AS
SELECT
  id, public_slug, full_name, preferred_name, program_id, batch_id,
  profile_photo_path, bio, division, district, upazila, union_name,
  academic_status, career_status, profile_state, publication_status,
  verification_status, source_type, published_at, created_at, updated_at,
  share_contact_email, share_phone
FROM public.alumni_profiles
WHERE publication_status = 'published'
  AND profile_state = 'active';

CREATE VIEW public.directory_shared_contacts
WITH (security_invoker = false) AS
SELECT
  id,
  CASE WHEN share_contact_email THEN contact_email END AS contact_email,
  CASE WHEN share_phone THEN phone_local END AS phone_local
FROM public.alumni_profiles
WHERE publication_status = 'published'
  AND profile_state = 'active'
  AND (share_contact_email OR share_phone);

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT (
  id, public_slug, full_name, preferred_name, program_id, batch_id,
  profile_photo_path, bio, headline, division, district, upazila, union_name,
  academic_status, career_status, profile_state, publication_status,
  verification_status, source_type, published_at, created_at, updated_at,
  share_contact_email, share_phone
) ON public.alumni_profiles TO authenticated;

GRANT SELECT ON
  public.employment_records,
  public.education_history,
  public.profile_social_links,
  public.alumni_activities,
  public.alumni_skills,
  public.alumni_certifications,
  public.achievements,
  public.custom_field_definitions,
  public.custom_field_options,
  public.profile_field_values,
  public.academic_programs,
  public.batches,
  public.industries,
  public.companies,
  public.job_roles,
  public.job_functions,
  public.employment_types,
  public.activity_types,
  public.organizations,
  public.activities,
  public.institutions,
  public.skills,
  public.certifications,
  public.user_roles,
  public.submissions,
  public.submission_versions,
  public.approval_events,
  public.student_id_registry,
  public.student_id_imports,
  public.student_id_claim_events,
  public.student_id_claim_attempts,
  public.audit_logs,
  public.reference_data_suggestions,
  public.profile_accounts,
  public.profile_account_events,
  public.role_change_logs,
  public.site_settings,
  public.directory_profiles,
  public.directory_shared_contacts
TO authenticated;

-- Publishable key reads. Contact columns and admin tables stay revoked.
GRANT SELECT (
  id, public_slug, full_name, preferred_name, program_id, batch_id,
  profile_photo_path, bio, headline, division, district, upazila, union_name,
  academic_status, career_status, profile_state, publication_status,
  verification_status, source_type, published_at, created_at, updated_at
) ON public.alumni_profiles TO anon;

GRANT SELECT ON
  public.academic_programs,
  public.batches,
  public.industries,
  public.companies,
  public.employment_records,
  public.education_history,
  public.profile_social_links,
  public.alumni_activities,
  public.achievements
TO anon;

DO $policies$
DECLARE
  pol TEXT;
  catalog TEXT;
BEGIN
  FOREACH pol IN ARRAY ARRAY[
    'Published profiles are readable',
    'Published employment is readable',
    'Published education is readable',
    'Published social links are readable',
    'Published activities are readable',
    'Published skills are readable',
    'Published certifications are readable',
    'Published achievements are readable',
    'Public custom fields are readable',
    'Public custom field options are readable',
    'Public custom values are readable',
    'Active reference data is readable',
    'Active batches are readable',
    'Active programs are readable',
    'Active industries are readable',
    'Active job roles are readable',
    'Users read their own role',
    'Authors and admins read submissions',
    'Authors and admins read submission versions',
    'Admins read approval events',
    'Admins read the student registry',
    'Super admins read student imports',
    'Admins read claim history',
    'Super admins read claim attempts',
    'Admins read audit logs',
    'Super admins read profile link history',
    'Super admins read role changes',
    'Super admins read settings',
    'Users read their profile link',
    'Authors and admins read suggestions'
  ]
  LOOP
    -- Policy names are dropped per table below. This list documents the set.
    NULL;
  END LOOP;

  FOREACH catalog IN ARRAY ARRAY[
    'job_functions', 'employment_types', 'activity_types', 'organizations',
    'activities', 'institutions', 'skills', 'certifications'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Catalog %1$s is readable" ON public.%1$I', catalog);
    EXECUTE format(
      'CREATE POLICY "Catalog %1$s is readable" ON public.%1$I FOR SELECT TO authenticated USING (true)',
      catalog
    );
  END LOOP;
END;
$policies$;

DROP POLICY IF EXISTS "Published profiles are readable" ON public.alumni_profiles;
DROP POLICY IF EXISTS "Published employment is readable" ON public.employment_records;
DROP POLICY IF EXISTS "Published education is readable" ON public.education_history;
DROP POLICY IF EXISTS "Published social links are readable" ON public.profile_social_links;
DROP POLICY IF EXISTS "Published activities are readable" ON public.alumni_activities;
DROP POLICY IF EXISTS "Published skills are readable" ON public.alumni_skills;
DROP POLICY IF EXISTS "Published certifications are readable" ON public.alumni_certifications;
DROP POLICY IF EXISTS "Published achievements are readable" ON public.achievements;
DROP POLICY IF EXISTS "Public custom fields are readable" ON public.custom_field_definitions;
DROP POLICY IF EXISTS "Public custom field options are readable" ON public.custom_field_options;
DROP POLICY IF EXISTS "Public custom values are readable" ON public.profile_field_values;
DROP POLICY IF EXISTS "Active reference data is readable" ON public.companies;
DROP POLICY IF EXISTS "Active batches are readable" ON public.batches;
DROP POLICY IF EXISTS "Active programs are readable" ON public.academic_programs;
DROP POLICY IF EXISTS "Active industries are readable" ON public.industries;
DROP POLICY IF EXISTS "Active job roles are readable" ON public.job_roles;
DROP POLICY IF EXISTS "Users read their own role" ON public.user_roles;
DROP POLICY IF EXISTS "Authors and admins read submissions" ON public.submissions;
DROP POLICY IF EXISTS "Authors and admins read submission versions" ON public.submission_versions;
DROP POLICY IF EXISTS "Admins read approval events" ON public.approval_events;
DROP POLICY IF EXISTS "Admins read the student registry" ON public.student_id_registry;
DROP POLICY IF EXISTS "Super admins read student imports" ON public.student_id_imports;
DROP POLICY IF EXISTS "Admins read claim history" ON public.student_id_claim_events;
DROP POLICY IF EXISTS "Super admins read claim attempts" ON public.student_id_claim_attempts;
DROP POLICY IF EXISTS "Super admins read audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Super admins read profile link history" ON public.profile_account_events;
DROP POLICY IF EXISTS "Super admins read role changes" ON public.role_change_logs;
DROP POLICY IF EXISTS "Super admins read settings" ON public.site_settings;
DROP POLICY IF EXISTS "Users read their profile link" ON public.profile_accounts;
DROP POLICY IF EXISTS "Authors and admins read suggestions" ON public.reference_data_suggestions;

CREATE POLICY "Published profiles are readable"
  ON public.alumni_profiles FOR SELECT TO anon, authenticated
  USING (
    (publication_status = 'published' AND profile_state = 'active')
    OR public.is_admin_or_super()
    OR public.current_user_owns_profile(id)
  );

CREATE POLICY "Published employment is readable"
  ON public.employment_records FOR SELECT TO anon, authenticated
  USING (
    public.is_admin_or_super()
    OR public.current_user_owns_profile(profile_id)
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = employment_records.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published education is readable"
  ON public.education_history FOR SELECT TO anon, authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = education_history.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published social links are readable"
  ON public.profile_social_links FOR SELECT TO anon, authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = profile_social_links.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published activities are readable"
  ON public.alumni_activities FOR SELECT TO anon, authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = alumni_activities.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published skills are readable"
  ON public.alumni_skills FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = alumni_skills.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published certifications are readable"
  ON public.alumni_certifications FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = alumni_certifications.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published achievements are readable"
  ON public.achievements FOR SELECT TO anon, authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = achievements.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Public custom fields are readable"
  ON public.custom_field_definitions FOR SELECT TO authenticated
  USING (is_active AND (is_public OR public.is_admin_or_super()));

CREATE POLICY "Public custom field options are readable"
  ON public.custom_field_options FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.custom_field_definitions d
      WHERE d.id = custom_field_options.field_definition_id
        AND d.is_active AND (d.is_public OR public.is_admin_or_super())
    )
  );

CREATE POLICY "Public custom values are readable"
  ON public.profile_field_values FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1
      FROM public.custom_field_definitions d
      JOIN public.alumni_profiles p ON p.id = profile_field_values.profile_id
      WHERE d.id = profile_field_values.field_definition_id
        AND d.is_public AND d.is_active
        AND p.publication_status = 'published'
        AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Active reference data is readable"
  ON public.companies FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active batches are readable"
  ON public.batches FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active programs are readable"
  ON public.academic_programs FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active industries are readable"
  ON public.industries FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active job roles are readable"
  ON public.job_roles FOR SELECT TO authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Users read their own role"
  ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "Authors and admins read submissions"
  ON public.submissions FOR SELECT TO authenticated
  USING (submitted_by = auth.uid() OR public.is_admin_or_super());

CREATE POLICY "Authors and admins read submission versions"
  ON public.submission_versions FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.submissions s
      WHERE s.id = submission_versions.submission_id AND s.submitted_by = auth.uid()
    )
  );

CREATE POLICY "Admins read approval events"
  ON public.approval_events FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

CREATE POLICY "Admins read the student registry"
  ON public.student_id_registry FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

CREATE POLICY "Super admins read student imports"
  ON public.student_id_imports FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Admins read claim history"
  ON public.student_id_claim_events FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

CREATE POLICY "Super admins read claim attempts"
  ON public.student_id_claim_attempts FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Admins read audit logs"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

CREATE POLICY "Super admins read profile link history"
  ON public.profile_account_events FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Super admins read role changes"
  ON public.role_change_logs FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Super admins read settings"
  ON public.site_settings FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Users read their profile link"
  ON public.profile_accounts FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "Authors and admins read suggestions"
  ON public.reference_data_suggestions FOR SELECT TO authenticated
  USING (submitted_by = auth.uid() OR public.is_admin_or_super());

DROP FUNCTION IF EXISTS public.delete_pending_submission(UUID, TEXT);

DO $revoke$
DECLARE
  fn RECORD;
BEGIN
  FOR fn IN
    SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind = 'f'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC, anon', fn.proname, fn.args);
  END LOOP;
END;
$revoke$;

GRANT EXECUTE ON FUNCTION public.normalize_phone_number(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.normalize_entity_name(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_or_super() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_owns_profile(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_alumni_data(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_company_for_submission(UUID, TEXT, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_and_approve_submission(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_pending_submission(UUID, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_submission_decision(UUID, TEXT, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.preview_student_id_import(TEXT, JSONB, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.commit_student_id_import(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_student_id_import(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_student_ids(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_student_id(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_student_id_claim(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_user_role(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_batch(UUID, INTEGER, TEXT, BOOLEAN, TEXT, UUID, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_job_role(TEXT, TEXT, UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.manage_canonical_catalog(TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_reference_suggestion(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.relink_profile_account(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_custom_field(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_read_profile(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.read_own_profile() TO authenticated;

INSERT INTO public.site_settings (setting_key, setting_value, description)
VALUES ('schema_version', '"2026.10.10_003"'::jsonb, 'SQL alignment migration')
ON CONFLICT (setting_key) DO UPDATE
SET setting_value = EXCLUDED.setting_value, description = EXCLUDED.description, updated_at = now();

DO $rt$
DECLARE
  sensitive TEXT;
  catalog TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RETURN;
  END IF;
  FOREACH sensitive IN ARRAY ARRAY[
    'alumni_profiles', 'employment_records', 'education_history',
    'profile_social_links', 'alumni_activities'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = sensitive
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', sensitive);
    END IF;
  END LOOP;
  FOREACH catalog IN ARRAY ARRAY['companies', 'industries', 'batches', 'job_roles']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = catalog
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', catalog);
    END IF;
  END LOOP;
EXCEPTION WHEN insufficient_privilege OR undefined_object OR undefined_table THEN
  NULL;
END;
$rt$;

CREATE OR REPLACE FUNCTION public.save_directory_company(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_id UUID;
  v_industry UUID;
  v_existing UUID;
  v_name TEXT;
  v_norm TEXT;
  v_slug TEXT;
  v_active BOOLEAN;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can save a company';
  END IF;

  v_name := btrim(coalesce(p_payload->>'name', ''));
  v_norm := public.normalize_entity_name(v_name);
  IF v_norm IS NULL THEN
    RAISE EXCEPTION 'Company name is required';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(
    lower(btrim(coalesce(nullif(p_payload->>'slug', ''), v_norm))),
    '[^a-z0-9]+',
    '-',
    'g'
  ));
  IF v_slug IS NULL OR v_slug = '' THEN
    RAISE EXCEPTION 'Company slug is required';
  END IF;

  v_active := coalesce((p_payload->>'is_active')::boolean, true);

  IF coalesce(p_payload->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_id := (p_payload->>'id')::uuid;
  END IF;
  IF coalesce(p_payload->>'industry_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_industry := (p_payload->>'industry_id')::uuid;
    IF NOT EXISTS (SELECT 1 FROM public.industries WHERE id = v_industry) THEN
      v_industry := NULL;
    END IF;
  END IF;

  IF v_id IS NOT NULL THEN
    SELECT id INTO v_existing FROM public.companies WHERE id = v_id;
  END IF;
  IF v_existing IS NULL THEN
    SELECT id INTO v_existing FROM public.companies WHERE normalized_name = v_norm;
  END IF;
  IF v_existing IS NULL THEN
    SELECT id INTO v_existing FROM public.companies WHERE slug = v_slug;
  END IF;

  IF v_existing IS NULL THEN
    INSERT INTO public.companies (
      id, name, normalized_name, slug, website_url, logo_path, industry_id,
      description, headquarters, is_active, created_by
    ) VALUES (
      coalesce(v_id, gen_random_uuid()),
      v_name,
      v_norm,
      v_slug,
      nullif(btrim(coalesce(p_payload->>'website_url', '')), ''),
      nullif(p_payload->>'logo_path', ''),
      v_industry,
      nullif(btrim(coalesce(p_payload->>'description', '')), ''),
      nullif(btrim(coalesce(p_payload->>'headquarters', '')), ''),
      v_active,
      auth.uid()
    )
    RETURNING id INTO v_existing;
  ELSE
    UPDATE public.companies
    SET name = v_name,
        normalized_name = v_norm,
        slug = v_slug,
        website_url = nullif(btrim(coalesce(p_payload->>'website_url', '')), ''),
        logo_path = nullif(p_payload->>'logo_path', ''),
        industry_id = coalesce(v_industry, industry_id),
        description = nullif(btrim(coalesce(p_payload->>'description', '')), ''),
        headquarters = nullif(btrim(coalesce(p_payload->>'headquarters', '')), ''),
        is_active = v_active,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = v_existing;
  END IF;

  PERFORM public.write_audit_log(
    'COMPANY_SAVED', 'companies', v_existing, NULL, NULL,
    NULL, jsonb_build_object('name', v_name, 'slug', v_slug)
  );

  RETURN (
    SELECT jsonb_build_object(
      'success', true,
      'id', c.id,
      'slug', c.slug,
      'name', c.name
    )
    FROM public.companies c
    WHERE c.id = v_existing
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.delete_directory_company(p_id UUID, p_slug TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_id UUID;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a company';
  END IF;

  SELECT id INTO v_id
  FROM public.companies
  WHERE (p_id IS NOT NULL AND id = p_id)
     OR (p_slug IS NOT NULL AND btrim(p_slug) <> '' AND slug = btrim(p_slug))
  LIMIT 1;

  IF v_id IS NULL THEN
    RETURN jsonb_build_object('success', true, 'deleted', false);
  END IF;

  DELETE FROM public.companies WHERE id = v_id;

  PERFORM public.write_audit_log(
    'COMPANY_DELETED', 'companies', v_id, NULL, NULL,
    NULL, jsonb_build_object('slug', p_slug)
  );

  RETURN jsonb_build_object('success', true, 'deleted', true, 'id', v_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.save_directory_company(JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_directory_company(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_directory_company(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_directory_company(UUID, TEXT) TO authenticated;

-- Public bucket: a known object URL loads with no session.
-- Anonymous clients have no SELECT policy, so they cannot list files.
-- Admins need SELECT because upload returns the inserted row.
DROP POLICY IF EXISTS "Public read company logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins read company logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins insert company logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins update company logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins delete company logos" ON storage.objects;

CREATE POLICY "Admins read company logos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'company-logos' AND public.is_admin_or_super());

CREATE POLICY "Admins insert company logos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'company-logos' AND public.is_admin_or_super());

CREATE POLICY "Admins update company logos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'company-logos' AND public.is_admin_or_super())
  WITH CHECK (bucket_id = 'company-logos' AND public.is_admin_or_super());

CREATE POLICY "Admins delete company logos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'company-logos' AND public.is_admin_or_super());

CREATE OR REPLACE FUNCTION public.save_directory_industry(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_id UUID;
  v_existing UUID;
  v_name TEXT;
  v_slug TEXT;
  v_description TEXT;
  v_active BOOLEAN;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can save a sector';
  END IF;

  v_name := btrim(coalesce(p_payload->>'name', ''));
  IF v_name = '' THEN
    RAISE EXCEPTION 'Sector name is required';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(
    lower(btrim(coalesce(nullif(p_payload->>'slug', ''), v_name))),
    '[^a-z0-9]+',
    '-',
    'g'
  ));
  IF v_slug = '' THEN
    RAISE EXCEPTION 'Sector slug is required';
  END IF;

  v_description := nullif(btrim(coalesce(p_payload->>'description', '')), '');
  v_active := coalesce((p_payload->>'is_active')::boolean, true);

  IF coalesce(p_payload->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_id := (p_payload->>'id')::uuid;
  END IF;

  IF v_id IS NOT NULL THEN
    SELECT id INTO v_existing FROM public.industries WHERE id = v_id;
    IF v_existing IS NULL THEN
      RAISE EXCEPTION 'Sector was not found';
    END IF;
    IF EXISTS (SELECT 1 FROM public.industries WHERE slug = v_slug AND id <> v_existing) THEN
      RAISE EXCEPTION 'A sector with this slug already exists';
    END IF;
    UPDATE public.industries
    SET name = v_name, slug = v_slug, description = v_description, is_active = v_active,
        updated_by = auth.uid(), updated_at = now()
    WHERE id = v_existing;
  ELSE
    SELECT id INTO v_existing FROM public.industries WHERE slug = v_slug;
    IF v_existing IS NULL THEN
      INSERT INTO public.industries (name, slug, description, is_active, created_by)
      VALUES (v_name, v_slug, v_description, v_active, auth.uid())
      RETURNING id INTO v_existing;
    ELSE
      UPDATE public.industries
      SET name = v_name, description = v_description, is_active = v_active,
          updated_by = auth.uid(), updated_at = now()
      WHERE id = v_existing;
    END IF;
  END IF;

  PERFORM public.write_audit_log(
    'SECTOR_SAVED', 'industries', v_existing, NULL, NULL,
    NULL, jsonb_build_object('name', v_name, 'slug', v_slug)
  );

  RETURN (
    SELECT jsonb_build_object('success', true, 'id', i.id, 'name', i.name, 'slug', i.slug, 'description', i.description, 'is_active', i.is_active)
    FROM public.industries i WHERE i.id = v_existing
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.save_directory_job_role(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_id UUID;
  v_existing UUID;
  v_name TEXT;
  v_norm TEXT;
  v_slug TEXT;
  v_description TEXT;
  v_active BOOLEAN;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can save a role';
  END IF;

  v_name := btrim(coalesce(p_payload->>'name', ''));
  v_norm := public.normalize_entity_name(v_name);
  IF v_norm IS NULL THEN
    RAISE EXCEPTION 'Role name is required';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(
    lower(btrim(coalesce(nullif(p_payload->>'slug', ''), v_norm))),
    '[^a-z0-9]+', '-', 'g'
  ));
  IF v_slug = '' THEN
    RAISE EXCEPTION 'Role slug is required';
  END IF;

  v_description := nullif(btrim(coalesce(p_payload->>'description', '')), '');
  v_active := coalesce((p_payload->>'is_active')::boolean, true);

  IF coalesce(p_payload->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_id := (p_payload->>'id')::uuid;
  END IF;

  IF v_id IS NOT NULL THEN
    SELECT id INTO v_existing FROM public.job_roles WHERE id = v_id;
    IF v_existing IS NULL THEN
      RAISE EXCEPTION 'Role was not found';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.job_roles
      WHERE id <> v_existing AND (slug = v_slug OR normalized_name = v_norm)
    ) THEN
      RAISE EXCEPTION 'A role with this name or slug already exists';
    END IF;
    UPDATE public.job_roles
    SET name = v_name, normalized_name = v_norm, slug = v_slug, description = v_description,
        is_active = v_active, updated_by = auth.uid(), updated_at = now()
    WHERE id = v_existing;
  ELSE
    SELECT id INTO v_existing FROM public.job_roles WHERE normalized_name = v_norm OR slug = v_slug LIMIT 1;
    IF v_existing IS NULL THEN
      INSERT INTO public.job_roles (name, normalized_name, slug, description, is_active, created_by)
      VALUES (v_name, v_norm, v_slug, v_description, v_active, auth.uid())
      RETURNING id INTO v_existing;
    ELSE
      UPDATE public.job_roles
      SET name = v_name, normalized_name = v_norm, slug = v_slug, description = v_description,
          is_active = v_active, updated_by = auth.uid(), updated_at = now()
      WHERE id = v_existing;
    END IF;
  END IF;

  PERFORM public.write_audit_log(
    'ROLE_SAVED', 'job_roles', v_existing, NULL, NULL,
    NULL, jsonb_build_object('name', v_name, 'slug', v_slug)
  );

  RETURN (
    SELECT jsonb_build_object('success', true, 'id', r.id, 'name', r.name, 'slug', r.slug, 'description', r.description, 'is_active', r.is_active)
    FROM public.job_roles r WHERE r.id = v_existing
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.save_directory_industry(JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_directory_job_role(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_directory_industry(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_directory_job_role(JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_directory_industry(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a sector';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Sector was not found';
  END IF;

  SELECT name INTO v_name FROM public.industries WHERE id = p_id;
  IF v_name IS NULL THEN
    RETURN jsonb_build_object('success', true, 'deleted', false);
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.reference_data_suggestions
    WHERE resolved_industry_id = p_id
  ) THEN
    RAISE EXCEPTION 'This sector is still attached to a reference suggestion';
  END IF;

  UPDATE public.companies
  SET industry_id = NULL, updated_by = auth.uid(), updated_at = now()
  WHERE industry_id = p_id;

  DELETE FROM public.industries WHERE id = p_id;

  PERFORM public.write_audit_log(
    'SECTOR_DELETED', 'industries', p_id, NULL, NULL,
    NULL, jsonb_build_object('name', v_name)
  );

  RETURN jsonb_build_object('success', true, 'deleted', true, 'id', p_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.delete_directory_job_role(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a role';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Role was not found';
  END IF;

  SELECT name INTO v_name FROM public.job_roles WHERE id = p_id;
  IF v_name IS NULL THEN
    RETURN jsonb_build_object('success', true, 'deleted', false);
  END IF;

  IF EXISTS (SELECT 1 FROM public.employment_records WHERE job_role_id = p_id) THEN
    RAISE EXCEPTION 'This role is still used by an employment record';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.reference_data_suggestions
    WHERE resolved_job_role_id = p_id
  ) THEN
    RAISE EXCEPTION 'This role is still attached to a reference suggestion';
  END IF;

  DELETE FROM public.job_roles WHERE id = p_id;

  PERFORM public.write_audit_log(
    'ROLE_DELETED', 'job_roles', p_id, NULL, NULL,
    NULL, jsonb_build_object('name', v_name)
  );

  RETURN jsonb_build_object('success', true, 'deleted', true, 'id', p_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.delete_directory_industry(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_directory_job_role(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_directory_industry(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_directory_job_role(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_registry_student(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.student_id_registry%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can delete a student';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Student was not found';
  END IF;

  SELECT * INTO v_row FROM public.student_id_registry WHERE id = p_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', true, 'deleted', false);
  END IF;
  IF v_row.claim_status = 'claimed' OR v_row.claimed_profile_id IS NOT NULL THEN
    RAISE EXCEPTION 'Reset this student claim before deleting the student';
  END IF;

  DELETE FROM public.student_id_claim_events WHERE student_id_registry_id = p_id;
  DELETE FROM public.student_id_registry WHERE id = p_id;

  PERFORM public.write_audit_log(
    'STUDENT_DELETED', 'student_id_registry', p_id, NULL, NULL,
    NULL, jsonb_build_object('student_id', v_row.student_id, 'batch_id', v_row.batch_id)
  );

  RETURN jsonb_build_object('success', true, 'deleted', true, 'id', p_id, 'student_id', v_row.student_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.delete_registry_student(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_registry_student(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_registry_student(
  p_id UUID,
  p_student_id TEXT,
  p_batch_id UUID,
  p_official_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.student_id_registry%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student_id TEXT := btrim(coalesce(p_student_id, ''));
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can edit a student ID';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Student was not found';
  END IF;
  IF v_student_id !~ '^[0-9]{7,12}$' THEN
    RAISE EXCEPTION 'Student ID must be 7 to 12 digits';
  END IF;
  IF p_batch_id IS NULL THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  SELECT * INTO v_row FROM public.student_id_registry WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student was not found';
  END IF;
  IF v_row.claim_status = 'claimed' OR v_row.claimed_profile_id IS NOT NULL THEN
    RAISE EXCEPTION 'Reset this student claim before editing the roster row';
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Batch was not found';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.student_id_registry
    WHERE student_id = v_student_id AND id <> p_id
  ) THEN
    RAISE EXCEPTION 'That student ID is already on the roster';
  END IF;

  UPDATE public.student_id_registry
  SET student_id = v_student_id,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      official_name = nullif(btrim(coalesce(p_official_name, '')), ''),
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = p_id;

  PERFORM public.write_audit_log(
    'STUDENT_EDITED', 'student_id_registry', p_id, NULL, NULL,
    jsonb_build_object('student_id', v_row.student_id, 'batch_id', v_row.batch_id, 'official_name', v_row.official_name),
    jsonb_build_object('student_id', v_student_id, 'batch_id', v_batch.id, 'official_name', p_official_name)
  );

  RETURN jsonb_build_object(
    'success', true,
    'id', p_id,
    'student_id', v_student_id,
    'batch_id', v_batch.id,
    'official_name', p_official_name
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.update_registry_student(UUID, TEXT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_registry_student(UUID, TEXT, UUID, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
-- The Activities tab reads audit_logs.
-- Every public-table write is logged. Rejections are logged even when the
-- published profile is left unchanged. A new auth account is logged as a signup.
-- Safe to re-run.

CREATE OR REPLACE FUNCTION public.audit_public_snapshot(p_row JSONB)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
DECLARE
  v_key TEXT;
  v_clean JSONB := '{}'::jsonb;
  v_value JSONB;
  v_text TEXT;
BEGIN
  IF p_row IS NULL THEN
    RETURN NULL;
  END IF;

  FOR v_key IN SELECT jsonb_object_keys(p_row) LOOP
    IF v_key ~* '(password|token|secret|hash|otp|jwt)' THEN
      CONTINUE;
    END IF;
    v_value := p_row -> v_key;
    IF jsonb_typeof(v_value) = 'string' THEN
      v_text := v_value #>> '{}';
      IF length(v_text) > 180 THEN
        v_value := to_jsonb(left(v_text, 180) || '…');
      END IF;
    ELSIF jsonb_typeof(v_value) IN ('object', 'array') THEN
      v_text := v_value::text;
      IF length(v_text) > 400 THEN
        v_value := to_jsonb(left(v_text, 400) || '…');
      END IF;
    END IF;
    v_clean := v_clean || jsonb_build_object(v_key, v_value);
  END LOOP;

  RETURN v_clean;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.audit_row_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_old JSONB;
  v_new JSONB;
  v_before JSONB := '{}'::jsonb;
  v_after JSONB := '{}'::jsonb;
  v_key TEXT;
  v_id UUID;
  v_profile_id UUID;
  v_submission_id UUID;
  v_row JSONB;
BEGIN
  IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'audit_logs' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_after := public.audit_public_snapshot(to_jsonb(NEW));
    v_row := v_after;
  ELSIF TG_OP = 'DELETE' THEN
    v_before := public.audit_public_snapshot(to_jsonb(OLD));
    v_row := v_before;
  ELSE
    v_old := public.audit_public_snapshot(to_jsonb(OLD));
    v_new := public.audit_public_snapshot(to_jsonb(NEW));
    FOR v_key IN
      SELECT jsonb_object_keys(v_old)
      UNION
      SELECT jsonb_object_keys(v_new)
    LOOP
      IF (v_old -> v_key) IS DISTINCT FROM (v_new -> v_key) THEN
        IF v_old ? v_key THEN
          v_before := v_before || jsonb_build_object(v_key, v_old -> v_key);
        END IF;
        IF v_new ? v_key THEN
          v_after := v_after || jsonb_build_object(v_key, v_new -> v_key);
        END IF;
      END IF;
    END LOOP;
    IF v_before = '{}'::jsonb AND v_after = '{}'::jsonb THEN
      RETURN NEW;
    END IF;
    v_row := v_new;
  END IF;

  v_id := public.safe_uuid(v_row ->> 'id');
  v_profile_id := public.safe_uuid(v_row ->> 'profile_id');
  v_submission_id := public.safe_uuid(v_row ->> 'submission_id');
  IF TG_TABLE_NAME = 'alumni_profiles' THEN
    v_profile_id := v_id;
  ELSIF TG_TABLE_NAME = 'submissions' THEN
    v_submission_id := v_id;
  END IF;

  PERFORM public.write_audit_log(
    TG_OP,
    TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME,
    v_id,
    v_profile_id,
    v_submission_id,
    NULLIF(v_before, '{}'::jsonb),
    NULLIF(v_after, '{}'::jsonb)
  );

  RETURN COALESCE(NEW, OLD);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.audit_auth_signup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.audit_logs (
    actor_user_id, actor_role, action, entity_type, entity_id, after_data, source
  ) VALUES (
    NEW.id,
    'signed_up',
    'USER_SIGNED_UP',
    'auth.users',
    NEW.id,
    jsonb_strip_nulls(jsonb_build_object('email', NEW.email, 'user_id', NEW.id)),
    'auth'
  );
  RETURN NEW;
END;
$fn$;

DO $attach$
DECLARE
  v_table TEXT;
BEGIN
  FOR v_table IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> 'audit_logs'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS audit_row_change ON public.%I', v_table);
    EXECUTE format(
      'CREATE TRIGGER audit_row_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_row_change()',
      v_table
    );
  END LOOP;
END;
$attach$;

DO $auth_signup$
BEGIN
  DROP TRIGGER IF EXISTS audit_auth_signup ON auth.users;
  CREATE TRIGGER audit_auth_signup
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.audit_auth_signup();
EXCEPTION WHEN insufficient_privilege OR undefined_table THEN
  RAISE NOTICE 'Signup audit trigger was not attached: %', SQLERRM;
END;
$auth_signup$;

DO $storage_audit$
BEGIN
  DROP TRIGGER IF EXISTS audit_row_change ON storage.objects;
  CREATE TRIGGER audit_row_change
    AFTER INSERT OR UPDATE OR DELETE ON storage.objects
    FOR EACH ROW EXECUTE FUNCTION public.audit_row_change();
EXCEPTION WHEN insufficient_privilege OR undefined_table THEN
  RAISE NOTICE 'Storage audit trigger was not attached: %', SQLERRM;
END;
$storage_audit$;

CREATE OR REPLACE FUNCTION public.record_activity(
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id UUID,
  p_after JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can record an activity';
  END IF;
  IF p_action NOT IN (
    'SUBMISSION_REJECTED',
    'SUBMISSION_RETURNED_FOR_CHANGES',
    'PROFILE_UPDATE_REJECTED',
    'PROFILE_UPDATE_CHANGES_REQUESTED'
  ) THEN
    RAISE EXCEPTION 'Unsupported activity';
  END IF;

  PERFORM public.write_audit_log(
    p_action,
    coalesce(nullif(btrim(p_entity_type), ''), 'decision'),
    p_entity_id,
    NULL,
    CASE WHEN p_entity_type = 'submissions' THEN p_entity_id ELSE NULL END,
    NULL,
    public.audit_public_snapshot(coalesce(p_after, '{}'::jsonb))
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.list_activity_log(p_limit INTEGER DEFAULT 200)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_limit INTEGER := least(greatest(coalesce(p_limit, 200), 1), 300);
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read the activity log';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(entry) ORDER BY entry.created_at DESC)
    FROM (
      SELECT
        a.id,
        a.actor_user_id,
        a.actor_role,
        u.email AS actor_email,
        a.action,
        a.entity_type,
        a.entity_id,
        a.profile_id,
        a.submission_id,
        a.before_data,
        a.after_data,
        a.source,
        a.metadata,
        a.created_at
      FROM public.audit_logs a
      LEFT JOIN auth.users u ON u.id = a.actor_user_id
      ORDER BY a.created_at DESC
      LIMIT v_limit
    ) entry
  ), '[]'::jsonb);
END;
$fn$;

DROP POLICY IF EXISTS "Super admins read audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Admins read audit logs" ON public.audit_logs;
CREATE POLICY "Admins read audit logs"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

REVOKE ALL ON FUNCTION public.audit_public_snapshot(JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.audit_row_change() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.audit_auth_signup() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_activity(TEXT, TEXT, UUID, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_activity_log(INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_activity(TEXT, TEXT, UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_activity_log(INTEGER) TO authenticated;

DO $realtime$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_logs;
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END;
$realtime$;

-- ------------------------------------------------------------------------------
-- Public roster signup, phone login, and achievements.
-- Same end state as migrations 013_phone_login.sql and 014_roster_signup_achievements.sql.
-- ------------------------------------------------------------------------------
-- Student accounts log in with student ID and phone. No email code.
-- Alumni use the hosted form and submit their own profile.
-- A person is described by batch name and graduation year.

ALTER TABLE public.alumni_profiles
  ADD COLUMN IF NOT EXISTS graduation_year INTEGER,
  ADD COLUMN IF NOT EXISTS headline TEXT;

CREATE OR REPLACE FUNCTION public.replace_submitted_roles(p_profile_id UUID, p_employment JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_item JSONB;
  v_index INTEGER := 0;
  v_type TEXT;
  v_type_id UUID;
  v_start DATE;
  v_end DATE;
  v_current BOOLEAN;
  v_comp_id UUID;
  v_role_id UUID;
BEGIN
  DELETE FROM public.employment_records WHERE profile_id = p_profile_id;
  IF p_employment IS NULL OR jsonb_typeof(p_employment) <> 'array' THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_employment)
  LOOP
    IF nullif(btrim(coalesce(v_item->>'organization_name', '')), '') IS NULL
       OR nullif(btrim(coalesce(v_item->>'job_title', '')), '') IS NULL THEN
      CONTINUE;
    END IF;

    v_type := replace(lower(btrim(coalesce(v_item->>'employment_type', ''))), '_', '-');
    IF v_type IN ('self-employed', 'freelance') THEN
      v_type := 'founder';
    END IF;
    SELECT id INTO v_type_id FROM public.employment_types WHERE slug = v_type AND is_active;

    v_current := coalesce((v_item->>'is_current')::boolean, false);
    v_start := NULL;
    v_end := NULL;
    IF coalesce(v_item->>'start_year', '') ~ '^[0-9]{4}$' THEN
      v_start := (v_item->>'start_year' || '-01-01')::date;
    END IF;
    IF NOT v_current AND coalesce(v_item->>'end_year', '') ~ '^[0-9]{4}$' THEN
      v_end := (v_item->>'end_year' || '-01-01')::date;
    END IF;

    -- Look up canonical company by id, or by name / normalized_name / slug
    v_comp_id := public.safe_uuid(v_item->>'company_id');
    IF v_comp_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.companies WHERE id = v_comp_id AND is_active) THEN
      SELECT id INTO v_comp_id FROM public.companies
      WHERE is_active AND (
        normalized_name = public.normalize_entity_name(v_item->>'organization_name')
        OR lower(btrim(name)) = lower(btrim(v_item->>'organization_name'))
        OR slug = lower(btrim(v_item->>'organization_name'))
      )
      LIMIT 1;
    END IF;

    -- Look up canonical job role by id, or by name / normalized_name / slug
    v_role_id := public.safe_uuid(v_item->>'job_role_id');
    IF v_role_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.job_roles WHERE id = v_role_id AND is_active) THEN
      SELECT id INTO v_role_id FROM public.job_roles
      WHERE is_active AND (
        normalized_name = public.normalize_entity_name(v_item->>'job_title')
        OR lower(btrim(name)) = lower(btrim(v_item->>'job_title'))
        OR slug = lower(btrim(v_item->>'job_title'))
      )
      LIMIT 1;
    END IF;

    INSERT INTO public.employment_records (
      profile_id, company_id, job_role_id, employment_type_id, custom_company_name, custom_job_title,
      start_date, end_date, is_current, canonical_exception, exception_reason, sort_order
    ) VALUES (
      p_profile_id, v_comp_id, v_role_id, v_type_id, btrim(v_item->>'organization_name'), btrim(v_item->>'job_title'),
      v_start, CASE WHEN v_current THEN NULL ELSE v_end END, v_current,
      (v_comp_id IS NULL OR v_role_id IS NULL),
      CASE WHEN (v_comp_id IS NULL OR v_role_id IS NULL) THEN 'Submitted by the person. Company and/or title are not catalogued yet.' ELSE NULL END,
      v_index
    );
    v_index := v_index + 1;
  END LOOP;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.profile_payload(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student TEXT;
  v_roles JSONB;
BEGIN
  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = v_profile.batch_id;
  SELECT student_id INTO v_student
  FROM public.student_id_registry
  WHERE id = v_profile.student_id_registry_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'organization_name', r.custom_company_name,
    'job_title', r.custom_job_title,
    'employment_type', replace(coalesce(t.slug, 'part-time'), '-', '_'),
    'start_year', to_char(r.start_date, 'YYYY'),
    'end_year', to_char(r.end_date, 'YYYY'),
    'is_current', r.is_current
  ) ORDER BY r.sort_order), '[]'::jsonb)
  INTO v_roles
  FROM public.employment_records r
  LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
  WHERE r.profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile.id,
    'slug', v_profile.public_slug,
    'student_id', v_student,
    'full_name', v_profile.full_name,
    'phone', v_profile.phone_local,
    'email', v_profile.contact_email,
    'headline', v_profile.headline,
    'bio', v_profile.bio,
    'batch_id', v_profile.batch_id,
    'batch_name', v_batch.display_name,
    'graduation_year', v_profile.graduation_year,
    'employment', v_roles
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.register_student_account(
  p_student_id TEXT,
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_student_id TEXT := btrim(coalesce(p_student_id, ''));
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_email TEXT := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_year INTEGER := p_graduation_year;
  v_batch public.batches%ROWTYPE;
  v_reg public.student_id_registry%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
BEGIN
  IF v_student_id = '' OR char_length(v_student_id) < 4 THEN
    RAISE EXCEPTION 'Student ID is required';
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF FOUND AND v_reg.normalized_phone IS NOT NULL AND v_reg.normalized_phone <> v_phone THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_registered');
  END IF;
  IF FOUND AND v_reg.claimed_profile_id IS NOT NULL AND v_reg.normalized_phone = v_phone THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_registered', 'profile_id', v_reg.claimed_profile_id);
  END IF;

  IF NOT FOUND THEN
    INSERT INTO public.student_id_registry (
      student_id, program_id, batch_id, claim_status, official_name, seed_phone, normalized_phone, enabled
    ) VALUES (
      v_student_id, v_batch.program_id, v_batch.id, 'available', v_name, v_phone, v_phone, true
    )
    RETURNING * INTO v_reg;
  ELSE
    UPDATE public.student_id_registry
    SET official_name = coalesce(official_name, v_name),
        seed_phone = v_phone,
        normalized_phone = v_phone,
        batch_id = v_batch.id,
        updated_at = now()
    WHERE id = v_reg.id
    RETURNING * INTO v_reg;
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'student';
  END IF;
  v_slug := v_slug || '-' || substr(v_reg.id::text, 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    headline, bio, contact_email, phone_local, graduation_year,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''), v_email, v_phone, v_year,
    NULL, NULL, 'active', 'pending_review', 'student_id_verified', 'student_onboarding'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_reg.id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'student_onboarding', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.login_student_account(p_student_id TEXT, p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL OR btrim(coalesce(p_student_id, '')) !~ '^[0-9]+$' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = btrim(p_student_id)
    AND normalized_phone = v_phone
    AND claim_status = 'claimed'
    AND claimed_profile_id IS NOT NULL;

  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.save_student_profile(
  p_student_id TEXT,
  p_phone TEXT,
  p_full_name TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = btrim(coalesce(p_student_id, ''))
    AND normalized_phone = v_phone
    AND claim_status = 'claimed';
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
      academic_status = NULL,
      career_status = NULL,
      updated_at = now()
  WHERE id = v_profile_id;

  UPDATE public.student_id_registry
  SET official_name = v_name, batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.submit_alumni_profile(
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_year INTEGER := p_graduation_year;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
BEGIN
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'alumnus';
  END IF;
  v_slug := v_slug || '-' || substr(md5(v_phone || clock_timestamp()::text), 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id,
    headline, bio, contact_email, phone_local, graduation_year,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''),
    nullif(lower(btrim(coalesce(p_email, ''))), ''), v_phone, v_year,
    NULL, NULL, 'active', 'pending_review', 'unverified', 'alumni_self_submission'
  )
  RETURNING id INTO v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'alumni_self_submission', v_name, v_phone, 1, now()
  );

  RETURN jsonb_build_object('success', true, 'profile_id', v_profile_id, 'slug', v_slug);
END;
$fn$;

REVOKE ALL ON FUNCTION public.replace_submitted_roles(UUID, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.profile_payload(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.login_student_account(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.login_student_account(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- A roll uploaded by a Super Admin stays unused until sign-up finishes.
-- Looking up a student ID does not create an account and does not count an attempt.
-- Achievements are campus-ambassador roles or competitions.

ALTER TABLE public.achievements
  ADD COLUMN IF NOT EXISTS kind TEXT,
  ADD COLUMN IF NOT EXISTS company_name TEXT,
  ADD COLUMN IF NOT EXISTS position TEXT,
  ADD COLUMN IF NOT EXISTS organizer TEXT,
  ADD COLUMN IF NOT EXISTS event_name TEXT,
  ADD COLUMN IF NOT EXISTS year INTEGER;

ALTER TABLE public.achievements
  DROP CONSTRAINT IF EXISTS achievements_kind_ok;
ALTER TABLE public.achievements
  ADD CONSTRAINT achievements_kind_ok CHECK (kind IS NULL OR kind IN ('campus_ambassador', 'competition'));

CREATE OR REPLACE FUNCTION public.campus_ambassador_title(p_company TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT CASE regexp_replace(
    replace(replace(lower(coalesce(p_company, '')), 'é', 'e'), 'è', 'e'),
    '[^a-z0-9]+', '', 'g'
  )
    WHEN 'grameenphone' THEN 'Campus Lead'
    WHEN 'unilever' THEN 'SPARKS'
    WHEN 'banglalink' THEN 'Aspire'
    WHEN 'robi' THEN 'CampGem'
    WHEN 'bat' THEN 'Xceed'
    WHEN 'bkash' THEN 'b-ACE'
    WHEN 'reckitt' THEN 'ASCEND'
    WHEN 'cocacola' THEN 'CCI CA'
    WHEN 'marico' THEN 'IGNITE'
    WHEN 'arlafoods' THEN 'Arla Stellar'
    WHEN 'dabur' THEN 'Campus Star'
    WHEN 'nestle' THEN 'YOUth Influencer'
    WHEN 'lotto' THEN 'Lotto Campus Icon'
    ELSE NULL
  END;
$fn$;

CREATE OR REPLACE FUNCTION public.replace_submitted_achievements(p_profile_id UUID, p_achievements JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_item JSONB;
  v_kind TEXT;
  v_company TEXT;
  v_fixed_title TEXT;
  v_title TEXT;
  v_year INTEGER;
  v_position TEXT;
BEGIN
  DELETE FROM public.achievements WHERE profile_id = p_profile_id;
  IF p_achievements IS NULL OR jsonb_typeof(p_achievements) <> 'array' THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_achievements)
  LOOP
    v_kind := v_item->>'kind';
    v_year := NULL;
    IF coalesce(v_item->>'year', '') ~ '^[0-9]{4}$' THEN
      v_year := (v_item->>'year')::integer;
    END IF;

    IF v_kind = 'campus_ambassador' THEN
      v_company := nullif(btrim(coalesce(v_item->>'company_name', '')), '');
      IF v_company IS NULL OR v_year IS NULL THEN
        CONTINUE;
      END IF;
      v_fixed_title := public.campus_ambassador_title(v_company);
      v_title := coalesce(v_fixed_title, nullif(btrim(coalesce(v_item->>'title', '')), ''));
      IF v_title IS NULL THEN
        CONTINUE;
      END IF;
      INSERT INTO public.achievements (
        profile_id, kind, title, company_name, issuer_or_organization, year, achievement_date, description
      ) VALUES (
        p_profile_id, 'campus_ambassador', v_title, v_company, v_company, v_year,
        make_date(v_year, 1, 1), nullif(btrim(coalesce(v_item->>'experience', '')), '')
      );
    ELSIF v_kind = 'competition' THEN
      v_title := nullif(btrim(coalesce(v_item->>'event_name', '')), '');
      v_position := btrim(coalesce(v_item->>'position', ''));
      IF v_title IS NULL OR v_year IS NULL OR nullif(btrim(coalesce(v_item->>'organizer', '')), '') IS NULL THEN
        CONTINUE;
      END IF;
      IF v_position NOT IN ('Champion', '1st Runner-up', '2nd Runner-up', 'Finalist', 'Semi-Finalist') THEN
        CONTINUE;
      END IF;
      INSERT INTO public.achievements (
        profile_id, kind, title, event_name, position, organizer, issuer_or_organization,
        year, achievement_date, description
      ) VALUES (
        p_profile_id, 'competition', v_title, v_title, v_position, btrim(v_item->>'organizer'), btrim(v_item->>'organizer'),
        v_year, make_date(v_year, 1, 1), nullif(btrim(coalesce(v_item->>'details', '')), '')
      );
    END IF;
  END LOOP;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.profile_payload(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student TEXT;
  v_roles JSONB;
  v_achievements JSONB;
BEGIN
  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = v_profile.batch_id;
  SELECT student_id INTO v_student
  FROM public.student_id_registry
  WHERE id = v_profile.student_id_registry_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'organization_name', r.custom_company_name,
    'job_title', r.custom_job_title,
    'employment_type', replace(coalesce(t.slug, 'part-time'), '-', '_'),
    'start_year', to_char(r.start_date, 'YYYY'),
    'end_year', to_char(r.end_date, 'YYYY'),
    'is_current', r.is_current
  ) ORDER BY r.sort_order), '[]'::jsonb)
  INTO v_roles
  FROM public.employment_records r
  LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
  WHERE r.profile_id = p_profile_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'kind', a.kind,
    'company_name', a.company_name,
    'title', a.title,
    'year', a.year,
    'experience', CASE WHEN a.kind = 'campus_ambassador' THEN a.description ELSE NULL END,
    'event_name', a.event_name,
    'position', a.position,
    'organizer', a.organizer,
    'details', CASE WHEN a.kind = 'competition' THEN a.description ELSE NULL END
  ) ORDER BY a.created_at), '[]'::jsonb)
  INTO v_achievements
  FROM public.achievements a
  WHERE a.profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile.id,
    'slug', v_profile.public_slug,
    'student_id', v_student,
    'full_name', v_profile.full_name,
    'phone', v_profile.phone_local,
    'email', v_profile.contact_email,
    'headline', v_profile.headline,
    'bio', v_profile.bio,
    'batch_id', v_profile.batch_id,
    'batch_name', v_batch.display_name,
    'graduation_year', v_profile.graduation_year,
    'employment', v_roles,
    'achievements', v_achievements
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.lookup_student_roll(p_student_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_batch_name TEXT;
  v_year INTEGER;
BEGIN
  IF btrim(coalesce(p_student_id, '')) !~ '^[0-9]+$' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = btrim(p_student_id);

  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_used');
  END IF;

  SELECT display_name, graduation_year INTO v_batch_name, v_year
  FROM public.batches WHERE id = v_reg.batch_id;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'available',
    'student_id', v_reg.student_id,
    'official_name', v_reg.official_name,
    'batch_id', v_reg.batch_id,
    'batch_name', v_batch_name,
    'graduation_year', v_year
  );
END;
$fn$;

DROP FUNCTION IF EXISTS public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.register_student_account(
  p_student_id TEXT,
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_student_id TEXT := btrim(coalesce(p_student_id, ''));
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_email TEXT := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_year INTEGER := p_graduation_year;
  v_reg public.student_id_registry%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
BEGIN
  IF v_student_id !~ '^[0-9]+$' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_used');
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = v_reg.batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This roll is not attached to an active batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'student';
  END IF;
  v_slug := v_slug || '-' || substr(v_reg.id::text, 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    headline, bio, contact_email, phone_local, graduation_year,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''), v_email, v_phone,
    coalesce(v_year, v_batch.graduation_year),
    NULL, NULL, 'active', 'pending_review', 'student_id_verified', 'student_onboarding'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET official_name = coalesce(official_name, v_name),
      seed_phone = coalesce(seed_phone, v_phone),
      normalized_phone = v_phone,
      claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_reg.id AND claimed_profile_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'student_onboarding', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

DROP FUNCTION IF EXISTS public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.save_student_profile(
  p_student_id TEXT,
  p_phone TEXT,
  p_full_name TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = btrim(coalesce(p_student_id, ''))
    AND normalized_phone = v_phone
    AND claimed_profile_id IS NOT NULL;
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
      academic_status = NULL,
      career_status = NULL,
      updated_at = now()
  WHERE id = v_profile_id;

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

DROP FUNCTION IF EXISTS public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.submit_alumni_profile(
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_year INTEGER := p_graduation_year;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
BEGIN
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'alumnus';
  END IF;
  v_slug := v_slug || '-' || substr(md5(v_phone || clock_timestamp()::text), 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id,
    headline, bio, contact_email, phone_local, graduation_year,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''),
    nullif(lower(btrim(coalesce(p_email, ''))), ''), v_phone, v_year,
    NULL, NULL, 'active', 'pending_review', 'unverified', 'alumni_self_submission'
  )
  RETURNING id INTO v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'alumni_self_submission', v_name, v_phone, 1, now()
  );

  RETURN jsonb_build_object('success', true, 'profile_id', v_profile_id, 'slug', v_slug);
END;
$fn$;

REVOKE ALL ON FUNCTION public.campus_ambassador_title(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.replace_submitted_achievements(UUID, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.profile_payload(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lookup_student_roll(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.lookup_student_roll(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ------------------------------------------------------------------------------
-- Unknown-company admin requests and admin profile editing.
-- Same end state as migration 016_company_requests_admin_edit.sql.
-- ------------------------------------------------------------------------------
-- A company typed during onboarding, and not already in the directory,
-- becomes a pending request every admin can see. Admins can edit any profile.

CREATE OR REPLACE FUNCTION public.notify_unknown_company()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT;
  v_normalized TEXT;
  v_person TEXT;
  v_source TEXT;
BEGIN
  IF TG_TABLE_NAME = 'employment_records' THEN
    v_name := nullif(btrim(coalesce(NEW.custom_company_name, '')), '');
    v_source := 'experience';
  ELSE
    v_name := nullif(btrim(coalesce(NEW.company_name, '')), '');
    v_source := 'achievement';
  END IF;
  IF v_name IS NULL THEN
    RETURN NEW;
  END IF;

  v_normalized := public.normalize_entity_name(v_name);
  IF v_normalized IS NULL THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.companies
    WHERE normalized_name = v_normalized AND is_active
  ) THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.reference_data_suggestions
    WHERE entity_type = 'company'
      AND normalized_name = v_normalized
      AND status = 'pending'
  ) THEN
    RETURN NEW;
  END IF;

  SELECT full_name INTO v_person FROM public.alumni_profiles WHERE id = NEW.profile_id;

  INSERT INTO public.reference_data_suggestions (
    entity_type, proposed_name, normalized_name, payload, status
  ) VALUES (
    'company',
    v_name,
    v_normalized,
    jsonb_build_object(
      'profile_id', NEW.profile_id,
      'person_name', v_person,
      'source', v_source
    ),
    'pending'
  );

  PERFORM public.write_audit_log(
    'COMPANY_DATA_REQUESTED',
    'companies',
    NULL,
    NEW.profile_id,
    NULL,
    NULL,
    jsonb_build_object(
      'company_name', v_name,
      'person_name', v_person,
      'source', v_source,
      'message', 'Add company data for ' || v_name || coalesce(' (' || v_person || ')', '')
    )
  );

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS employment_unknown_company ON public.employment_records;
CREATE TRIGGER employment_unknown_company
  AFTER INSERT ON public.employment_records
  FOR EACH ROW EXECUTE FUNCTION public.notify_unknown_company();

DROP TRIGGER IF EXISTS achievement_unknown_company ON public.achievements;
CREATE TRIGGER achievement_unknown_company
  AFTER INSERT ON public.achievements
  FOR EACH ROW EXECUTE FUNCTION public.notify_unknown_company();

CREATE OR REPLACE FUNCTION public.admin_company_requests()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read company requests';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id,
      'company_name', s.proposed_name,
      'profile_id', s.payload->>'profile_id',
      'person_name', s.payload->>'person_name',
      'source', s.payload->>'source',
      'created_at', s.created_at
    ) ORDER BY s.created_at DESC)
    FROM public.reference_data_suggestions s
    WHERE s.entity_type = 'company' AND s.status = 'pending'
  ), '[]'::jsonb);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_list_profiles()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can list profiles';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(row_data ORDER BY sort_at DESC)
    FROM (
      SELECT
        jsonb_build_object(
          'id', p.id,
          'full_name', p.full_name,
          'phone', p.phone_local,
          'batch_id', p.batch_id,
          'batch_name', b.display_name,
          'publication_status', p.publication_status,
          'student_id', r.student_id,
          'updated_at', p.updated_at,
          'signed_up', true
        ) AS row_data,
        p.updated_at AS sort_at
      FROM public.alumni_profiles p
      INNER JOIN public.student_id_registry r ON r.id = p.student_id_registry_id
      LEFT JOIN public.batches b ON b.id = p.batch_id
      WHERE p.profile_state = 'active'
        AND r.student_id IS NOT NULL
        AND r.student_id <> ''
    ) listed
  ), '[]'::jsonb);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_profile_payload(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read a profile';
  END IF;
  RETURN public.profile_payload(p_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_save_profile(
  p_profile_id UUID,
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can edit a profile';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.alumni_profiles WHERE id = p_profile_id) THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
      phone_local = v_phone,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = p_profile_id;

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id,
      normalized_phone = v_phone,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE claimed_profile_id = p_profile_id;

  PERFORM public.replace_submitted_roles(p_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(p_profile_id, p_achievements);

  PERFORM public.write_audit_log(
    'PROFILE_EDITED_BY_ADMIN', 'alumni_profiles', p_profile_id, p_profile_id, NULL,
    NULL, jsonb_build_object('full_name', v_name)
  );

  RETURN public.profile_payload(p_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_delete_profile_signup(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_reg_id UUID;
  v_student_id TEXT;
  v_official_name TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete sign-up status';
  END IF;

  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Profile not found');
  END IF;

  v_reg_id := v_profile.student_id_registry_id;
  IF v_reg_id IS NULL THEN
    SELECT id INTO v_reg_id FROM public.student_id_registry WHERE claimed_profile_id = p_profile_id LIMIT 1;
  END IF;

  -- Reset the student_id_registry entry (keeping student_id and official_name intact!)
  IF v_reg_id IS NOT NULL THEN
    UPDATE public.student_id_registry
    SET claimed_profile_id = NULL,
        claimed_auth_user_id = NULL,
        claim_status = 'available',
        claimed_at = NULL,
        seed_phone = NULL,
        normalized_phone = NULL,
        updated_at = now()
    WHERE id = v_reg_id
    RETURNING student_id, official_name INTO v_student_id, v_official_name;
  END IF;

  -- Also reset any other registry entries pointing to this profile just in case
  UPDATE public.student_id_registry
  SET claimed_profile_id = NULL,
      claimed_auth_user_id = NULL,
      claim_status = 'available',
      claimed_at = NULL,
      seed_phone = NULL,
      normalized_phone = NULL,
      updated_at = now()
  WHERE claimed_profile_id = p_profile_id;

  -- Delete related tables
  DELETE FROM public.approval_events WHERE submission_id IN (SELECT id FROM public.submissions WHERE profile_id = p_profile_id);
  DELETE FROM public.submission_versions WHERE submission_id IN (SELECT id FROM public.submissions WHERE profile_id = p_profile_id);
  DELETE FROM public.submissions WHERE profile_id = p_profile_id;
  DELETE FROM public.profile_account_events WHERE profile_id = p_profile_id;
  DELETE FROM public.profile_accounts WHERE profile_id = p_profile_id;

  -- Delete the alumni profile (cascading into social_links, employment, achievements, etc.)
  DELETE FROM public.alumni_profiles WHERE id = p_profile_id;

  PERFORM public.write_audit_log(
    'PROFILE_SIGNUP_DELETED', 'alumni_profiles', p_profile_id, NULL, NULL,
    NULL, jsonb_build_object(
      'profile_id', p_profile_id,
      'student_id', v_student_id,
      'official_name', v_official_name,
      'full_name', v_profile.full_name
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', p_profile_id,
    'student_id', v_student_id,
    'official_name', v_official_name
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_unknown_company() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_company_requests() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_list_profiles() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_profile_payload(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_save_profile(UUID, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_profile_signup(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_company_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_profiles() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_profile_payload(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_profile(UUID, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_profile_signup(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- Pending updates for the admin dashboard.
-- Same end state as migration 017_admin_pending_updates.sql.
-- Pending Updates on the admin dashboard reads live submissions.

CREATE OR REPLACE FUNCTION public.admin_pending_updates()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read pending updates';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id,
      'profile_id', s.profile_id,
      'person_name', coalesce(p.full_name, s.summary, 'Unnamed'),
      'batch_name', b.display_name,
      'source_type', s.source_type,
      'submission_type', s.submission_type,
      'headline', p.headline,
      'status', s.status,
      'current_version', s.current_version,
      'submitted_at', s.submitted_at
    ) ORDER BY s.submitted_at DESC NULLS LAST)
    FROM public.submissions s
    LEFT JOIN public.alumni_profiles p ON p.id = s.profile_id
    LEFT JOIN public.batches b ON b.id = p.batch_id
    WHERE s.status = 'pending'
  ), '[]'::jsonb);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_decide_submission(
  p_submission_id UUID,
  p_action TEXT,
  p_note TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_note TEXT := nullif(btrim(coalesce(p_note, '')), '');
  v_status TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can review a submission';
  END IF;
  IF p_action NOT IN ('approved', 'rejected', 'returned_for_changes') THEN
    RAISE EXCEPTION 'Unsupported review action';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be reviewed';
  END IF;

  v_status := CASE p_action
    WHEN 'approved' THEN 'approved'
    WHEN 'rejected' THEN 'rejected'
    ELSE 'in_review'
  END;

  UPDATE public.submissions
  SET status = v_status,
      review_note = coalesce(v_note, 'Reviewed by admin'),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_submission_id;

  IF p_action = 'approved' AND v_sub.profile_id IS NOT NULL THEN
    UPDATE public.alumni_profiles
    SET publication_status = 'published',
        published_by = auth.uid(),
        published_at = now(),
        updated_at = now()
    WHERE id = v_sub.profile_id;
  ELSIF p_action = 'rejected' AND v_sub.profile_id IS NOT NULL THEN
    UPDATE public.alumni_profiles
    SET publication_status = 'rejected',
        updated_at = now()
    WHERE id = v_sub.profile_id;
  END IF;

  PERFORM public.write_audit_log(
    'SUBMISSION_REVIEWED', 'submissions', p_submission_id, v_sub.profile_id, p_submission_id,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', v_status, 'note', coalesce(v_note, 'Reviewed by admin'))
  );

  RETURN jsonb_build_object('success', true, 'status', v_status);
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_pending_updates() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_decide_submission(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_pending_updates() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_decide_submission(UUID, TEXT, TEXT) TO authenticated;

-- Social links written during signup and profile edit.
-- Same end state as migration 017_social_links_sync.sql.

CREATE OR REPLACE FUNCTION public.replace_submitted_social_links(
  p_profile_id UUID,
  p_linkedin TEXT,
  p_facebook TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  DELETE FROM public.profile_social_links
  WHERE profile_id = p_profile_id AND platform IN ('linkedin', 'facebook');

  IF nullif(btrim(coalesce(p_linkedin, '')), '') IS NOT NULL THEN
    INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
    VALUES (p_profile_id, 'linkedin', btrim(p_linkedin), 'LinkedIn', 0);
  END IF;

  IF nullif(btrim(coalesce(p_facebook, '')), '') IS NOT NULL THEN
    INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
    VALUES (p_profile_id, 'facebook', btrim(p_facebook), 'Facebook', 1);
  END IF;
END;
$fn$;

REVOKE ALL ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- Same end state as migration 018_alumni_optional_student_id.sql.
-- Alumni may submit without a student ID. A roster student ID, on submit or later edit, unlocks the full directory.
-- Home district is stored on the profile. Phone-only login covers alumni who have no student ID yet.

CREATE OR REPLACE FUNCTION public.profile_payload(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student TEXT;
  v_roles JSONB;
  v_achievements JSONB;
BEGIN
  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = v_profile.batch_id;
  SELECT student_id INTO v_student
  FROM public.student_id_registry
  WHERE id = v_profile.student_id_registry_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'organization_name', r.custom_company_name,
    'job_title', r.custom_job_title,
    'employment_type', replace(coalesce(t.slug, 'part-time'), '-', '_'),
    'start_year', to_char(r.start_date, 'YYYY'),
    'end_year', to_char(r.end_date, 'YYYY'),
    'is_current', r.is_current
  ) ORDER BY r.sort_order), '[]'::jsonb)
  INTO v_roles
  FROM public.employment_records r
  LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
  WHERE r.profile_id = p_profile_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'kind', a.kind,
    'company_name', a.company_name,
    'title', a.title,
    'year', a.year,
    'experience', CASE WHEN a.kind = 'campus_ambassador' THEN a.description ELSE NULL END,
    'event_name', a.event_name,
    'position', a.position,
    'organizer', a.organizer,
    'details', CASE WHEN a.kind = 'competition' THEN a.description ELSE NULL END
  ) ORDER BY a.created_at), '[]'::jsonb)
  INTO v_achievements
  FROM public.achievements a
  WHERE a.profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile.id,
    'slug', v_profile.public_slug,
    'student_id', v_student,
    'full_name', v_profile.full_name,
    'phone', v_profile.phone_local,
    'email', v_profile.contact_email,
    'headline', v_profile.headline,
    'bio', v_profile.bio,
    'district', v_profile.district,
    'batch_id', v_profile.batch_id,
    'batch_name', v_batch.display_name,
    'graduation_year', v_profile.graduation_year,
    'employment', v_roles,
    'achievements', v_achievements
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.attach_optional_student_id(
  p_profile_id UUID,
  p_student_id TEXT,
  p_phone TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_student_id TEXT := nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
  v_reg public.student_id_registry%ROWTYPE;
  v_existing UUID;
BEGIN
  SELECT student_id_registry_id INTO v_existing
  FROM public.alumni_profiles WHERE id = p_profile_id;

  IF v_student_id IS NULL THEN
    IF v_existing IS NULL THEN
      RETURN NULL;
    END IF;
    SELECT student_id INTO v_student_id FROM public.student_id_registry WHERE id = v_existing;
    RETURN v_student_id;
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RAISE EXCEPTION 'This student ID is not on the roster';
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL AND v_reg.claimed_profile_id IS DISTINCT FROM p_profile_id THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;
  IF v_existing IS NOT NULL AND v_existing IS DISTINCT FROM v_reg.id THEN
    RAISE EXCEPTION 'This profile already has a student ID';
  END IF;

  UPDATE public.alumni_profiles
  SET student_id_registry_id = v_reg.id,
      verification_status = 'student_id_verified',
      updated_at = now()
  WHERE id = p_profile_id;

  UPDATE public.student_id_registry
  SET claim_status = 'claimed',
      claimed_profile_id = p_profile_id,
      claimed_at = coalesce(claimed_at, now()),
      normalized_phone = coalesce(normalized_phone, p_phone),
      seed_phone = coalesce(seed_phone, p_phone),
      updated_at = now()
  WHERE id = v_reg.id;

  RETURN v_reg.student_id;
END;
$fn$;

DROP FUNCTION IF EXISTS public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB);
DROP FUNCTION IF EXISTS public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.submit_alumni_profile(
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_student_id TEXT DEFAULT NULL,
  p_district TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_year INTEGER := p_graduation_year;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
  v_district TEXT := nullif(btrim(coalesce(p_district, '')), '');
BEGIN
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'alumnus';
  END IF;
  v_slug := v_slug || '-' || substr(md5(v_phone || clock_timestamp()::text), 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id,
    headline, bio, contact_email, phone_local, graduation_year, district,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''),
    nullif(lower(btrim(coalesce(p_email, ''))), ''), v_phone, v_year, v_district,
    NULL, NULL, 'active', 'pending_review', 'unverified', 'alumni_self_submission'
  )
  RETURNING id INTO v_profile_id;

  PERFORM public.attach_optional_student_id(v_profile_id, p_student_id, v_phone);
  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'alumni_self_submission', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

DROP FUNCTION IF EXISTS public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB);
DROP FUNCTION IF EXISTS public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.save_student_profile(
  p_student_id TEXT,
  p_phone TEXT,
  p_full_name TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_district TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
  v_district TEXT := nullif(btrim(coalesce(p_district, '')), '');
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;

  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '')
    AND normalized_phone = v_phone
    AND claimed_profile_id IS NOT NULL;

  IF v_profile_id IS NULL THEN
    SELECT id INTO v_profile_id
    FROM public.alumni_profiles
    WHERE phone_local = v_phone
    ORDER BY updated_at DESC
    LIMIT 1;
  END IF;

  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
      district = coalesce(v_district, district),
      academic_status = NULL,
      career_status = NULL,
      updated_at = now()
  WHERE id = v_profile_id;

  PERFORM public.attach_optional_student_id(v_profile_id, p_student_id, v_phone);

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.login_alumni_account(p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  SELECT id INTO v_profile_id
  FROM public.alumni_profiles
  WHERE phone_local = v_phone
  ORDER BY (student_id_registry_id IS NULL), updated_at DESC
  LIMIT 1;

  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.attach_optional_student_id(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.login_alumni_account(TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.login_alumni_account(TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- Same end state as migration 019_profile_photos.sql.
-- Profile photos: one compressed JPEG per profile, readable on the public directory.

UPDATE storage.buckets
SET public = true,
    file_size_limit = 1048576,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'profile-photos';

DROP POLICY IF EXISTS "Public read profile photos" ON storage.objects;
CREATE POLICY "Public read profile photos"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'profile-photos');

DROP POLICY IF EXISTS "Directory members upload profile photos" ON storage.objects;
CREATE POLICY "Directory members upload profile photos"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'profile-photos'
    AND name ~ '^[0-9a-fA-F-]{36}\.jpg$'
  );

DROP POLICY IF EXISTS "Directory members replace profile photos" ON storage.objects;
CREATE POLICY "Directory members replace profile photos"
  ON storage.objects FOR UPDATE
  TO anon, authenticated
  USING (
    bucket_id = 'profile-photos'
    AND name ~ '^[0-9a-fA-F-]{36}\.jpg$'
  )
  WITH CHECK (
    bucket_id = 'profile-photos'
    AND name ~ '^[0-9a-fA-F-]{36}\.jpg$'
  );

CREATE OR REPLACE FUNCTION public.set_profile_photo(
  p_profile_id UUID,
  p_phone TEXT,
  p_path TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_path TEXT := btrim(coalesce(p_path, ''));
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_path IS DISTINCT FROM p_profile_id::text || '.jpg' THEN
    RAISE EXCEPTION 'Photo path is not valid';
  END IF;
  UPDATE public.alumni_profiles
  SET profile_photo_path = v_path,
      updated_at = now()
  WHERE id = p_profile_id
    AND phone_local = v_phone;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  RETURN public.profile_payload(p_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.profile_payload(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student TEXT;
  v_roles JSONB;
  v_achievements JSONB;
BEGIN
  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = v_profile.batch_id;
  SELECT student_id INTO v_student
  FROM public.student_id_registry
  WHERE id = v_profile.student_id_registry_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'organization_name', r.custom_company_name,
    'job_title', r.custom_job_title,
    'employment_type', replace(coalesce(t.slug, 'part-time'), '-', '_'),
    'start_year', to_char(r.start_date, 'YYYY'),
    'end_year', to_char(r.end_date, 'YYYY'),
    'is_current', r.is_current
  ) ORDER BY r.sort_order), '[]'::jsonb)
  INTO v_roles
  FROM public.employment_records r
  LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
  WHERE r.profile_id = p_profile_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'kind', a.kind,
    'company_name', a.company_name,
    'title', a.title,
    'year', a.year,
    'experience', CASE WHEN a.kind = 'campus_ambassador' THEN a.description ELSE NULL END,
    'event_name', a.event_name,
    'position', a.position,
    'organizer', a.organizer,
    'details', CASE WHEN a.kind = 'competition' THEN a.description ELSE NULL END
  ) ORDER BY a.created_at), '[]'::jsonb)
  INTO v_achievements
  FROM public.achievements a
  WHERE a.profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile.id,
    'slug', v_profile.public_slug,
    'student_id', v_student,
    'full_name', v_profile.full_name,
    'phone', v_profile.phone_local,
    'email', v_profile.contact_email,
    'headline', v_profile.headline,
    'bio', v_profile.bio,
    'district', v_profile.district,
    'division', v_profile.division,
    'upazila', v_profile.upazila,
    'profile_photo_path', v_profile.profile_photo_path,
    'batch_id', v_profile.batch_id,
    'batch_name', v_batch.display_name,
    'graduation_year', v_profile.graduation_year,
    'employment', v_roles,
    'achievements', v_achievements
  );
END;
$fn$;

DROP FUNCTION IF EXISTS public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.submit_alumni_profile(
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_student_id TEXT DEFAULT NULL,
  p_district TEXT DEFAULT NULL,
  p_division TEXT DEFAULT NULL,
  p_upazila TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_year INTEGER := p_graduation_year;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
  v_student_id TEXT := nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
  v_reg public.student_id_registry%ROWTYPE;
BEGIN
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Student ID is required to sign up';
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RAISE EXCEPTION 'This student ID is not on the roster';
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;

  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = coalesce(p_batch_id, v_reg.batch_id) AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN v_slug := 'alumnus'; END IF;
  v_slug := v_slug || '-' || substr(md5(v_phone || clock_timestamp()::text), 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    headline, bio, contact_email, phone_local, graduation_year, division, district, upazila,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''),
    nullif(lower(btrim(coalesce(p_email, ''))), ''), v_phone, v_year,
    nullif(btrim(coalesce(p_division, '')), ''),
    nullif(btrim(coalesce(p_district, '')), ''),
    nullif(btrim(coalesce(p_upazila, '')), ''),
    NULL, NULL, 'active', 'pending_review', 'student_id_verified', 'alumni_self_submission'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = coalesce(claimed_at, now()),
      normalized_phone = coalesce(normalized_phone, v_phone),
      seed_phone = coalesce(seed_phone, v_phone),
      batch_id = v_batch.id,
      updated_at = now()
  WHERE id = v_reg.id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'alumni_self_submission', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

DROP FUNCTION IF EXISTS public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT);

CREATE OR REPLACE FUNCTION public.save_student_profile(
  p_student_id TEXT,
  p_phone TEXT,
  p_full_name TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_district TEXT DEFAULT NULL,
  p_division TEXT DEFAULT NULL,
  p_upazila TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;

  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '')
    AND normalized_phone = v_phone
    AND claimed_profile_id IS NOT NULL;

  IF v_profile_id IS NULL THEN
    SELECT id INTO v_profile_id
    FROM public.alumni_profiles
    WHERE phone_local = v_phone
    ORDER BY (student_id_registry_id IS NULL), updated_at DESC
    LIMIT 1;
  END IF;

  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
      division = coalesce(nullif(btrim(coalesce(p_division, '')), ''), division),
      district = coalesce(nullif(btrim(coalesce(p_district, '')), ''), district),
      upazila = coalesce(nullif(btrim(coalesce(p_upazila, '')), ''), upazila),
      academic_status = NULL,
      career_status = NULL,
      updated_at = now()
  WHERE id = v_profile_id;

  PERFORM public.attach_optional_student_id(v_profile_id, p_student_id, v_phone);

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.set_profile_photo(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_profile_photo(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT) TO anon, authenticated;

-- Admin Live Submissions & Realtime Publication
CREATE OR REPLACE FUNCTION public.admin_list_submissions()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read submissions';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id,
      'profile_id', s.profile_id,
      'submission_type', s.submission_type,
      'status', s.status,
      'source_type', s.source_type,
      'submitter_name', coalesce(p.full_name, s.summary, v.payload->>'submitter_name', 'Unnamed'),
      'submitter_email', coalesce(p.contact_email, v.payload->>'submitter_email', ''),
      'submitter_phone', coalesce(p.phone_local, s.normalized_phone, v.payload->>'submitter_phone', ''),
      'normalized_phone', coalesce(s.normalized_phone, p.phone_local, v.payload->>'normalized_phone', ''),
      'student_id', coalesce(reg.student_id, v.payload->>'student_id', ''),
      'batch_id', coalesce(p.batch_id, (v.payload->>'batch_id')::uuid, null),
      'batch_name', coalesce(b.display_name, v.payload->>'batch_name', ''),
      'batch_code', coalesce('BB' || lpad(b.batch_number::text, 2, '0'), v.payload->>'batch_code', b.display_name, ''),
      'reviewer_notes', s.review_note,
      'submitted_at', coalesce(s.submitted_at, s.created_at),
      'created_at', s.created_at,
      'current_version', s.current_version,
      'submission_data', jsonb_build_object(
        'headline', coalesce(p.headline, v.payload#>>'{submission_data,headline}'),
        'bio', coalesce(p.bio, v.payload#>>'{submission_data,bio}'),
        'current_company', coalesce(
          (SELECT r.custom_company_name FROM public.employment_records r WHERE r.profile_id = p.id AND r.is_current LIMIT 1),
          (SELECT r.custom_company_name FROM public.employment_records r WHERE r.profile_id = p.id ORDER BY r.sort_order LIMIT 1),
          v.payload#>>'{submission_data,current_company}',
          ''
        ),
        'current_company_id', coalesce(s.current_company_id, (v.payload#>>'{submission_data,current_company_id}')::uuid, null),
        'current_role', coalesce(
          (SELECT r.custom_job_title FROM public.employment_records r WHERE r.profile_id = p.id AND r.is_current LIMIT 1),
          (SELECT r.custom_job_title FROM public.employment_records r WHERE r.profile_id = p.id ORDER BY r.sort_order LIMIT 1),
          v.payload#>>'{submission_data,current_role}',
          ''
        ),
        'city', coalesce(p.district, v.payload#>>'{submission_data,city}', 'Dhaka'),
        'district', coalesce(p.district, v.payload#>>'{submission_data,district}'),
        'division', coalesce(p.division, v.payload#>>'{submission_data,division}'),
        'upazila', coalesce(p.upazila, v.payload#>>'{submission_data,upazila}'),
        'employment', coalesce(
          (
            SELECT jsonb_agg(jsonb_build_object(
              'organization_name', r.custom_company_name,
              'job_title', r.custom_job_title,
              'employment_type', replace(coalesce(t.slug, 'full-time'), '-', '_'),
              'start_year', to_char(r.start_date, 'YYYY'),
              'end_year', to_char(r.end_date, 'YYYY'),
              'is_current', r.is_current
            ) ORDER BY r.sort_order)
            FROM public.employment_records r
            LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
            WHERE r.profile_id = p.id
          ),
          v.payload#>'{submission_data,employment}',
          '[]'::jsonb
        )
      )
    ) ORDER BY coalesce(s.submitted_at, s.created_at) DESC)
    FROM public.submissions s
    LEFT JOIN public.alumni_profiles p ON p.id = s.profile_id
    LEFT JOIN public.batches b ON b.id = p.batch_id
    LEFT JOIN public.student_id_registry reg ON reg.id = p.student_id_registry_id
    LEFT JOIN LATERAL (
      SELECT payload FROM public.submission_versions sv
      WHERE sv.submission_id = s.id
      ORDER BY sv.version_number DESC
      LIMIT 1
    ) v ON true
  ), '[]'::jsonb);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_delete_submission(
  p_submission_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a submission';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;

  -- Delete approval events and versions
  DELETE FROM public.approval_events WHERE submission_id = p_submission_id;
  DELETE FROM public.submission_versions WHERE submission_id = p_submission_id;
  DELETE FROM public.submissions WHERE id = p_submission_id;

  PERFORM public.write_audit_log(
    'SUBMISSION_DELETED', 'submissions', p_submission_id, v_sub.profile_id, p_submission_id,
    jsonb_build_object('status', v_sub.status),
    jsonb_build_object('status', 'deleted', 'reason', coalesce(p_reason, 'Deleted by admin'))
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_list_submissions() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_delete_submission(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_submissions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_submission(UUID, TEXT) TO authenticated;

-- Add submissions table to Realtime publication
DO $rt$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'submissions'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.submissions;
    END IF;
  END IF;
EXCEPTION WHEN insufficient_privilege OR undefined_object OR undefined_table THEN
  NULL;
END;
$rt$;

ALTER TABLE public.submissions REPLICA IDENTITY FULL;

NOTIFY pgrst, 'reload schema';

-- Migration 027: Keep the student ID roster consistent with alumni profiles,
-- and remove database objects the app no longer uses.
--
-- Background
-- * Approving a submission used to run twice: once in the database and once in
--   an in-browser copy that invented a second profile (id "prof-sub-...") and
--   cached it in localStorage. That produced duplicate names in the directory.
--   The browser copy is removed in the app. The database itself only ever had one
--   profile per student ID (alumni_profiles_student_id_registry_id_key).
-- * The roster row and the profile point at each other. If a profile was ever
--   removed outside admin_delete_profile_signup / reset_student_id_claim, the
--   fk_claimed_profile ON DELETE SET NULL action left the roster row "claimed"
--   with no profile. This migration resets the roster row whenever a profile is
--   deleted, and adds a constraint so the two states cannot drift again.

-- ---------------------------------------------------------------------------
-- 1. Roster <-> profile consistency
-- ---------------------------------------------------------------------------

-- Repair any drift before adding the constraint.
UPDATE public.student_id_registry r
SET claim_status = 'available',
    claimed_profile_id = NULL,
    claimed_auth_user_id = NULL,
    claimed_at = NULL,
    updated_at = now()
WHERE r.claim_status = 'claimed'
  AND (
    r.claimed_profile_id IS NULL
    OR NOT EXISTS (SELECT 1 FROM public.alumni_profiles p WHERE p.id = r.claimed_profile_id)
  );

UPDATE public.student_id_registry r
SET claim_status = 'claimed',
    updated_at = now()
WHERE r.claimed_profile_id IS NOT NULL
  AND r.claim_status = 'available';

CREATE OR REPLACE FUNCTION public.release_roster_claim_on_profile_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  UPDATE public.student_id_registry
  SET claim_status = 'available',
      claimed_profile_id = NULL,
      claimed_auth_user_id = NULL,
      claimed_at = NULL,
      normalized_phone = NULL,
      updated_at = now()
  WHERE claimed_profile_id = OLD.id;
  RETURN OLD;
END;
$fn$;

REVOKE ALL ON FUNCTION public.release_roster_claim_on_profile_delete() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS release_roster_claim_on_profile_delete ON public.alumni_profiles;
CREATE TRIGGER release_roster_claim_on_profile_delete
  BEFORE DELETE ON public.alumni_profiles
  FOR EACH ROW EXECUTE FUNCTION public.release_roster_claim_on_profile_delete();

ALTER TABLE public.student_id_registry
  DROP CONSTRAINT IF EXISTS student_id_registry_claim_matches_profile;
ALTER TABLE public.student_id_registry
  ADD CONSTRAINT student_id_registry_claim_matches_profile
  CHECK ((claim_status = 'claimed') = (claimed_profile_id IS NOT NULL));

-- ---------------------------------------------------------------------------
-- 2. Functions the app no longer calls
--    (legacy approval path, retired import path, and unused admin tools).
--    RESTRICT is the default, so this aborts if anything still depends on them.
-- ---------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.save_and_approve_submission(uuid, jsonb);
DROP FUNCTION IF EXISTS public.delete_pending_submission(uuid, text, integer);
DROP FUNCTION IF EXISTS public.review_submission_decision(uuid, text, text, integer);
DROP FUNCTION IF EXISTS public.apply_submission_snapshot(uuid, jsonb, uuid, uuid);
DROP FUNCTION IF EXISTS public.safe_date(text);
DROP FUNCTION IF EXISTS public.safe_int(text);
DROP FUNCTION IF EXISTS public.manage_canonical_catalog(text, text, jsonb);
DROP FUNCTION IF EXISTS public.cancel_student_id_import(uuid);
DROP FUNCTION IF EXISTS public.import_student_ids(text, jsonb);
DROP FUNCTION IF EXISTS public.assign_user_role(uuid, text, text);
DROP FUNCTION IF EXISTS public.upsert_job_role(text, text, uuid, boolean);
DROP FUNCTION IF EXISTS public.resolve_reference_suggestion(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.relink_profile_account(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.upsert_custom_field(jsonb);
DROP FUNCTION IF EXISTS public.admin_read_profile(uuid);
DROP FUNCTION IF EXISTS public.read_own_profile();

-- The 3-argument overload shadows the 4-argument version (p_official_name has a
-- default), which makes 3-argument calls ambiguous.
DROP FUNCTION IF EXISTS public.update_registry_student(uuid, text, uuid);

-- ---------------------------------------------------------------------------
-- 3. Views the app never reads
-- ---------------------------------------------------------------------------

DROP VIEW IF EXISTS public.directory_shared_contacts;
DROP VIEW IF EXISTS public.directory_profiles;

-- ---------------------------------------------------------------------------
-- 4. Empty tables for features that were never built
--    (skills, certifications, custom fields, institution catalog, job functions,
--    role change log, site settings). Abort if any of them holds data.
-- ---------------------------------------------------------------------------

DO $guard$
DECLARE
  v_table TEXT;
  v_rows BIGINT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'alumni_skills', 'skills', 'alumni_certifications', 'certifications',
    'profile_field_values', 'custom_field_options', 'custom_field_definitions',
    'institutions', 'job_functions', 'role_change_logs'
  ] LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_table) INTO v_rows;
      IF v_rows > 0 THEN
        RAISE EXCEPTION 'Refusing to drop public.% because it has % rows', v_table, v_rows;
      END IF;
    END IF;
  END LOOP;
END;
$guard$;

ALTER TABLE IF EXISTS public.reference_data_suggestions
  DROP CONSTRAINT IF EXISTS reference_data_suggestions_resolved_skill_id_fkey,
  DROP CONSTRAINT IF EXISTS reference_data_suggestions_resolved_certification_id_fkey,
  DROP CONSTRAINT IF EXISTS reference_data_suggestions_resolved_institution_id_fkey;
ALTER TABLE IF EXISTS public.education_history
  DROP CONSTRAINT IF EXISTS education_history_institution_id_fkey;
ALTER TABLE IF EXISTS public.employment_records
  DROP CONSTRAINT IF EXISTS employment_records_job_function_id_fkey;

DROP TABLE IF EXISTS public.alumni_skills;
DROP TABLE IF EXISTS public.skills;
DROP TABLE IF EXISTS public.alumni_certifications;
DROP TABLE IF EXISTS public.certifications;
DROP TABLE IF EXISTS public.profile_field_values;
DROP TABLE IF EXISTS public.custom_field_options;
DROP TABLE IF EXISTS public.custom_field_definitions;
DROP TABLE IF EXISTS public.institutions;
DROP TABLE IF EXISTS public.job_functions;
DROP TABLE IF EXISTS public.role_change_logs;
DROP TABLE IF EXISTS public.site_settings;

-- ---------------------------------------------------------------------------
-- 5. Abandoned student ID import previews
-- ---------------------------------------------------------------------------

DELETE FROM public.student_id_imports i
WHERE i.status = 'preview'
  AND coalesce(i.expires_at, i.created_at + interval '1 day') < now()
  AND NOT EXISTS (SELECT 1 FROM public.student_id_registry r WHERE r.import_id = i.id);

-- Same end state as migration 023_dynamic_company_role_linking.sql.
-- ==============================================================================
-- Migration 023: Dynamic Automatic Company and Job Role Linking
-- Ensures all employment records automatically bind to canonical companies
-- and job roles, keeping Analytics and Directories fully dynamic and wired.
-- ==============================================================================

-- 1. Function to auto-link company_id and job_role_id before insert/update on employment_records
CREATE OR REPLACE FUNCTION public.sync_employment_company_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  -- Auto-link company_id if not explicitly provided
  IF NEW.company_id IS NULL AND nullif(btrim(coalesce(NEW.custom_company_name, '')), '') IS NOT NULL THEN
    SELECT id INTO NEW.company_id
    FROM public.companies
    WHERE is_active AND (
      normalized_name = public.normalize_entity_name(NEW.custom_company_name)
      OR lower(btrim(name)) = lower(btrim(NEW.custom_company_name))
      OR slug = lower(btrim(NEW.custom_company_name))
    )
    LIMIT 1;
  END IF;

  -- Auto-link job_role_id if not explicitly provided
  IF NEW.job_role_id IS NULL AND nullif(btrim(coalesce(NEW.custom_job_title, '')), '') IS NOT NULL THEN
    SELECT id INTO NEW.job_role_id
    FROM public.job_roles
    WHERE is_active AND (
      normalized_name = public.normalize_entity_name(NEW.custom_job_title)
      OR lower(btrim(name)) = lower(btrim(NEW.custom_job_title))
      OR slug = lower(btrim(NEW.custom_job_title))
    )
    LIMIT 1;
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_sync_employment_company_link ON public.employment_records;
CREATE TRIGGER trg_sync_employment_company_link
  BEFORE INSERT OR UPDATE ON public.employment_records
  FOR EACH ROW EXECUTE FUNCTION public.sync_employment_company_link();

-- 2. When a company is added or updated, retroactively link any unlinked employment records
CREATE OR REPLACE FUNCTION public.link_existing_employment_to_company()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.is_active THEN
    UPDATE public.employment_records
    SET company_id = NEW.id
    WHERE company_id IS NULL
      AND (
        public.normalize_entity_name(custom_company_name) = NEW.normalized_name
        OR lower(btrim(custom_company_name)) = lower(btrim(NEW.name))
        OR lower(btrim(custom_company_name)) = NEW.slug
      );
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_link_existing_employment_to_company ON public.companies;
CREATE TRIGGER trg_link_existing_employment_to_company
  AFTER INSERT OR UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.link_existing_employment_to_company();

-- 3. When a job role is added or updated, retroactively link any unlinked employment records
CREATE OR REPLACE FUNCTION public.link_existing_employment_to_job_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.is_active THEN
    UPDATE public.employment_records
    SET job_role_id = NEW.id
    WHERE job_role_id IS NULL
      AND (
        public.normalize_entity_name(custom_job_title) = NEW.normalized_name
        OR lower(btrim(custom_job_title)) = lower(btrim(NEW.name))
        OR lower(btrim(custom_job_title)) = NEW.slug
      );
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_link_existing_employment_to_job_role ON public.job_roles;
CREATE TRIGGER trg_link_existing_employment_to_job_role
  AFTER INSERT OR UPDATE ON public.job_roles
  FOR EACH ROW EXECUTE FUNCTION public.link_existing_employment_to_job_role();

-- 4. Update replace_submitted_roles to resolve companies and roles automatically
CREATE OR REPLACE FUNCTION public.replace_submitted_roles(p_profile_id UUID, p_employment JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_item JSONB;
  v_index INTEGER := 0;
  v_type TEXT;
  v_type_id UUID;
  v_start DATE;
  v_end DATE;
  v_current BOOLEAN;
  v_comp_id UUID;
  v_role_id UUID;
BEGIN
  DELETE FROM public.employment_records WHERE profile_id = p_profile_id;
  IF p_employment IS NULL OR jsonb_typeof(p_employment) <> 'array' THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_employment)
  LOOP
    IF nullif(btrim(coalesce(v_item->>'organization_name', '')), '') IS NULL
       OR nullif(btrim(coalesce(v_item->>'job_title', '')), '') IS NULL THEN
      CONTINUE;
    END IF;

    v_type := replace(lower(btrim(coalesce(v_item->>'employment_type', ''))), '_', '-');
    IF v_type IN ('self-employed', 'freelance') THEN
      v_type := 'founder';
    END IF;
    SELECT id INTO v_type_id FROM public.employment_types WHERE slug = v_type AND is_active;

    v_current := coalesce((v_item->>'is_current')::boolean, false);
    v_start := NULL;
    v_end := NULL;
    IF coalesce(v_item->>'start_year', '') ~ '^[0-9]{4}$' THEN
      v_start := (v_item->>'start_year' || '-01-01')::date;
    END IF;
    IF NOT v_current AND coalesce(v_item->>'end_year', '') ~ '^[0-9]{4}$' THEN
      v_end := (v_item->>'end_year' || '-01-01')::date;
    END IF;

    -- Look up canonical company by id, or by name / normalized_name / slug
    v_comp_id := public.safe_uuid(v_item->>'company_id');
    IF v_comp_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.companies WHERE id = v_comp_id AND is_active) THEN
      SELECT id INTO v_comp_id FROM public.companies
      WHERE is_active AND (
        normalized_name = public.normalize_entity_name(v_item->>'organization_name')
        OR lower(btrim(name)) = lower(btrim(v_item->>'organization_name'))
        OR slug = lower(btrim(v_item->>'organization_name'))
      )
      LIMIT 1;
    END IF;

    -- Look up canonical job role by id, or by name / normalized_name / slug
    v_role_id := public.safe_uuid(v_item->>'job_role_id');
    IF v_role_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.job_roles WHERE id = v_role_id AND is_active) THEN
      SELECT id INTO v_role_id FROM public.job_roles
      WHERE is_active AND (
        normalized_name = public.normalize_entity_name(v_item->>'job_title')
        OR lower(btrim(name)) = lower(btrim(v_item->>'job_title'))
        OR slug = lower(btrim(v_item->>'job_title'))
      )
      LIMIT 1;
    END IF;

    INSERT INTO public.employment_records (
      profile_id, company_id, job_role_id, employment_type_id, custom_company_name, custom_job_title,
      start_date, end_date, is_current, canonical_exception, exception_reason, sort_order
    ) VALUES (
      p_profile_id, v_comp_id, v_role_id, v_type_id, btrim(v_item->>'organization_name'), btrim(v_item->>'job_title'),
      v_start, CASE WHEN v_current THEN NULL ELSE v_end END, v_current,
      (v_comp_id IS NULL OR v_role_id IS NULL),
      CASE WHEN (v_comp_id IS NULL OR v_role_id IS NULL) THEN 'Submitted by the person. Company and/or title are not catalogued yet.' ELSE NULL END,
      v_index
    );
    v_index := v_index + 1;
  END LOOP;
END;
$fn$;

-- 5. Run immediate sync on existing records
UPDATE public.employment_records er
SET company_id = c.id
FROM public.companies c
WHERE er.company_id IS NULL
  AND c.is_active
  AND (
    public.normalize_entity_name(er.custom_company_name) = c.normalized_name
    OR lower(btrim(er.custom_company_name)) = lower(btrim(c.name))
    OR lower(btrim(er.custom_company_name)) = c.slug
  );

UPDATE public.employment_records er
SET job_role_id = jr.id
FROM public.job_roles jr
WHERE er.job_role_id IS NULL
  AND jr.is_active
  AND (
    public.normalize_entity_name(er.custom_job_title) = jr.normalized_name
    OR lower(btrim(er.custom_job_title)) = lower(btrim(jr.name))
    OR lower(btrim(er.custom_job_title)) = jr.slug
  );

-- Same end state as migration 028_public_job_role_read.sql.
-- ==============================================================================
-- Migration 028: Public read access to active job roles
-- The public signup and profile forms (RoleHistoryFields, CareerHistorySection)
-- read job_roles with the anon key to suggest role titles. Migration 003 limited
-- the policy to authenticated users and anon had no SELECT grant, so the
-- suggestions were always empty for alumni. Job roles are reference data like
-- industries and companies, which anon can already read.
-- ==============================================================================

GRANT SELECT ON public.job_roles TO anon, authenticated;

DROP POLICY IF EXISTS "Active job roles are readable" ON public.job_roles;
CREATE POLICY "Active job roles are readable"
  ON public.job_roles FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

-- Same end state as migration 029_batch_codes_and_profile_student_ids.sql.
-- ==============================================================================
-- Migration 029: Batch codes and public student IDs for profile URLs
-- 1. batches.code: the URL code for a batch (/batches/<code>). Filled in
--    automatically from the program and batch number (BBA 6 -> BB6,
--    MBA 1 -> MBA1) when left empty, so new programs need no code change.
--    An admin can set a different code; it must stay unique.
-- 2. alumni_profiles.student_id: copy of the linked roster student ID, kept in
--    sync by triggers. Published profiles are shown at /directories/<student_id>.
--    RLS on alumni_profiles already limits anon to published, active profiles,
--    so the roster table itself stays admin-only.
-- ==============================================================================

-- 1. Batch codes ---------------------------------------------------------------

ALTER TABLE public.batches ADD COLUMN IF NOT EXISTS code TEXT;

CREATE OR REPLACE FUNCTION public.default_batch_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_label TEXT;
BEGIN
  NEW.code := upper(regexp_replace(coalesce(NEW.code, ''), '\s+', '', 'g'));
  IF NEW.code <> '' THEN
    RETURN NEW;
  END IF;

  SELECT upper(coalesce(
           nullif(btrim(substring(p.name FROM '\(([^)]+)\)\s*$')), ''),
           p.slug
         ))
    INTO v_label
    FROM public.academic_programs p
   WHERE p.id = NEW.program_id;

  v_label := regexp_replace(coalesce(v_label, ''), '[^A-Z0-9]', '', 'g');
  -- BBA keeps the original BB<n> form used by existing links.
  IF v_label = '' OR v_label = 'BBA' THEN
    v_label := 'BB';
  END IF;

  NEW.code := v_label || NEW.batch_number::TEXT;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_default_batch_code ON public.batches;
CREATE TRIGGER trg_default_batch_code
  BEFORE INSERT OR UPDATE OF code, program_id, batch_number ON public.batches
  FOR EACH ROW EXECUTE FUNCTION public.default_batch_code();

-- Backfill existing batches (the trigger fills the code).
UPDATE public.batches SET code = NULL WHERE code IS NULL OR btrim(code) = '';

ALTER TABLE public.batches ALTER COLUMN code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS batches_code_key ON public.batches (upper(code));

GRANT SELECT (code) ON public.batches TO anon, authenticated;

-- 2. Public student ID on profiles ----------------------------------------------

ALTER TABLE public.alumni_profiles ADD COLUMN IF NOT EXISTS student_id TEXT;

CREATE OR REPLACE FUNCTION public.sync_profile_student_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.student_id_registry_id IS NULL THEN
    NEW.student_id := NULL;
  ELSE
    SELECT r.student_id INTO NEW.student_id
      FROM public.student_id_registry r
     WHERE r.id = NEW.student_id_registry_id;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_sync_profile_student_id ON public.alumni_profiles;
CREATE TRIGGER trg_sync_profile_student_id
  BEFORE INSERT OR UPDATE OF student_id_registry_id, student_id ON public.alumni_profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_student_id();

-- Keep the copy current when an admin edits a roster student ID.
CREATE OR REPLACE FUNCTION public.propagate_registry_student_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  UPDATE public.alumni_profiles
     SET student_id = NEW.student_id
   WHERE student_id_registry_id = NEW.id
     AND student_id IS DISTINCT FROM NEW.student_id;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_propagate_registry_student_id ON public.student_id_registry;
CREATE TRIGGER trg_propagate_registry_student_id
  AFTER UPDATE OF student_id ON public.student_id_registry
  FOR EACH ROW EXECUTE FUNCTION public.propagate_registry_student_id();

-- Backfill existing profiles.
UPDATE public.alumni_profiles p
   SET student_id = r.student_id
  FROM public.student_id_registry r
 WHERE r.id = p.student_id_registry_id
   AND p.student_id IS DISTINCT FROM r.student_id;

CREATE UNIQUE INDEX IF NOT EXISTS alumni_profiles_student_id_key
  ON public.alumni_profiles (student_id) WHERE student_id IS NOT NULL;

GRANT SELECT (student_id) ON public.alumni_profiles TO anon, authenticated;

-- Trigger functions are not API endpoints.
REVOKE EXECUTE ON FUNCTION public.default_batch_code() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_profile_student_id() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.propagate_registry_student_id() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Migration 030: Launch hardening
-- 1. Social links: replace_submitted_social_links now needs the owner's phone,
--    and only http(s) URLs are stored. Before, anyone could rewrite any
--    profile's links by profile id.
-- 2. Profile photos: uploads go to <profile_id>/<random>.jpg and existing
--    objects can no longer be overwritten by anon. set_profile_photo (which
--    checks the phone) is the only way to attach a photo to a profile.
-- 3. Login and save need student ID + phone. The phone-only login path
--    (login_alumni_account) is dropped; every signup now requires a student ID.
-- 4. Trigger functions and the Super Admin roster editor are no longer
--    callable by anon through /rest/v1/rpc.
-- 5. RLS policies call auth.uid() once per query instead of once per row.
-- 6. Covering indexes for the foreign keys used by directory reads and joins.
-- ==============================================================================

-- 1. Social links --------------------------------------------------------------

DROP FUNCTION IF EXISTS public.replace_submitted_social_links(UUID, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.replace_submitted_social_links(
  p_profile_id UUID,
  p_phone TEXT,
  p_linkedin TEXT,
  p_facebook TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT := public.normalize_phone_number(p_phone);
  v_linkedin TEXT := nullif(btrim(coalesce(p_linkedin, '')), '');
  v_facebook TEXT := nullif(btrim(coalesce(p_facebook, '')), '');
BEGIN
  IF v_phone IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.alumni_profiles WHERE id = p_profile_id AND phone_local = v_phone
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  IF v_linkedin IS NOT NULL AND v_linkedin !~* '^https?://' THEN
    v_linkedin := 'https://' || v_linkedin;
  END IF;
  IF v_facebook IS NOT NULL AND v_facebook !~* '^https?://' THEN
    v_facebook := 'https://' || v_facebook;
  END IF;
  IF (v_linkedin IS NOT NULL AND (v_linkedin ~ '\s' OR char_length(v_linkedin) > 500))
     OR (v_facebook IS NOT NULL AND (v_facebook ~ '\s' OR char_length(v_facebook) > 500)) THEN
    RAISE EXCEPTION 'Enter a valid profile link';
  END IF;

  DELETE FROM public.profile_social_links
  WHERE profile_id = p_profile_id AND platform IN ('linkedin', 'facebook');

  IF v_linkedin IS NOT NULL THEN
    INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
    VALUES (p_profile_id, 'linkedin', v_linkedin, 'LinkedIn', 0);
  END IF;
  IF v_facebook IS NOT NULL THEN
    INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
    VALUES (p_profile_id, 'facebook', v_facebook, 'Facebook', 1);
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$fn$;

REVOKE ALL ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT, TEXT) TO anon, authenticated;

-- Blocks javascript: and other non-web URLs from every write path.
ALTER TABLE public.profile_social_links DROP CONSTRAINT IF EXISTS profile_social_links_url_http;
ALTER TABLE public.profile_social_links
  ADD CONSTRAINT profile_social_links_url_http CHECK (url ~* '^https?://[^\s]+$');

-- 2. Profile photos ------------------------------------------------------------

DROP POLICY IF EXISTS "Directory members replace profile photos" ON storage.objects;
DROP POLICY IF EXISTS "Directory members upload profile photos" ON storage.objects;
CREATE POLICY "Directory members upload profile photos"
  ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'profile-photos'
    AND name ~ '^[0-9a-f-]{36}/[0-9a-z-]{8,64}\.jpg$'
  );

UPDATE storage.buckets SET allowed_mime_types = ARRAY['image/jpeg'] WHERE id = 'profile-photos';

CREATE OR REPLACE FUNCTION public.set_profile_photo(p_profile_id UUID, p_phone TEXT, p_path TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT := public.normalize_phone_number(p_phone);
  v_path TEXT := btrim(coalesce(p_path, ''));
BEGIN
  IF v_phone IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF p_profile_id IS NULL
     OR left(v_path, 37) IS DISTINCT FROM p_profile_id::text || '/'
     OR v_path !~ '^[0-9a-f-]{36}/[0-9a-z-]{8,64}\.jpg$' THEN
    RAISE EXCEPTION 'Photo path is not valid';
  END IF;
  UPDATE public.alumni_profiles
  SET profile_photo_path = v_path,
      updated_at = now()
  WHERE id = p_profile_id
    AND phone_local = v_phone;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  RETURN public.profile_payload(p_profile_id);
END;
$fn$;

-- 3. Student ID + phone for login and save -------------------------------------

DROP FUNCTION IF EXISTS public.login_alumni_account(TEXT);

CREATE OR REPLACE FUNCTION public.save_student_profile(
  p_student_id TEXT,
  p_phone TEXT,
  p_full_name TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_district TEXT DEFAULT NULL,
  p_division TEXT DEFAULT NULL,
  p_upazila TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;

  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '')
    AND normalized_phone = v_phone
    AND claimed_profile_id IS NOT NULL;

  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
      division = coalesce(nullif(btrim(coalesce(p_division, '')), ''), division),
      district = coalesce(nullif(btrim(coalesce(p_district, '')), ''), district),
      upazila = coalesce(nullif(btrim(coalesce(p_upazila, '')), ''), upazila),
      academic_status = NULL,
      career_status = NULL,
      updated_at = now()
  WHERE id = v_profile_id;

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

-- 4. Functions that should not be reachable through /rest/v1/rpc --------------

REVOKE EXECUTE ON FUNCTION public.link_existing_employment_to_company() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.link_existing_employment_to_job_role() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_employment_company_link() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_registry_student(UUID, TEXT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_registry_student(UUID, TEXT, UUID, TEXT) TO authenticated;

-- 5. RLS: evaluate auth.uid() once per statement ------------------------------

ALTER POLICY "Users read their own role" ON public.user_roles
  USING ((user_id = (SELECT auth.uid())) OR public.is_super_admin());

ALTER POLICY "Authors and admins read submissions" ON public.submissions
  USING ((submitted_by = (SELECT auth.uid())) OR public.is_admin_or_super());

ALTER POLICY "Authors and admins read submission versions" ON public.submission_versions
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.submissions s
      WHERE s.id = submission_versions.submission_id
        AND s.submitted_by = (SELECT auth.uid())
    )
  );

ALTER POLICY "Users read their profile link" ON public.profile_accounts
  USING ((auth_user_id = (SELECT auth.uid())) OR public.is_super_admin());

ALTER POLICY "Authors and admins read suggestions" ON public.reference_data_suggestions
  USING ((submitted_by = (SELECT auth.uid())) OR public.is_admin_or_super());

-- 6. Foreign-key indexes on read and join paths --------------------------------

CREATE INDEX IF NOT EXISTS achievements_profile_id_idx ON public.achievements (profile_id);
CREATE INDEX IF NOT EXISTS alumni_activities_profile_id_idx ON public.alumni_activities (profile_id);
CREATE INDEX IF NOT EXISTS alumni_activities_activity_id_idx ON public.alumni_activities (activity_id);
CREATE INDEX IF NOT EXISTS alumni_profiles_batch_id_idx ON public.alumni_profiles (batch_id);
CREATE INDEX IF NOT EXISTS alumni_profiles_program_id_idx ON public.alumni_profiles (program_id);
CREATE INDEX IF NOT EXISTS alumni_profiles_phone_local_idx ON public.alumni_profiles (phone_local);
CREATE INDEX IF NOT EXISTS approval_events_submission_id_idx ON public.approval_events (submission_id);
CREATE INDEX IF NOT EXISTS companies_industry_id_idx ON public.companies (industry_id);
CREATE INDEX IF NOT EXISTS education_history_profile_id_idx ON public.education_history (profile_id);
CREATE INDEX IF NOT EXISTS employment_records_profile_id_idx ON public.employment_records (profile_id);
CREATE INDEX IF NOT EXISTS employment_records_company_id_idx ON public.employment_records (company_id);
CREATE INDEX IF NOT EXISTS employment_records_job_role_id_idx ON public.employment_records (job_role_id);
CREATE INDEX IF NOT EXISTS employment_records_employment_type_id_idx ON public.employment_records (employment_type_id);
CREATE INDEX IF NOT EXISTS profile_account_events_profile_id_idx ON public.profile_account_events (profile_id);
CREATE INDEX IF NOT EXISTS student_id_claim_events_registry_id_idx ON public.student_id_claim_events (student_id_registry_id);
CREATE INDEX IF NOT EXISTS student_id_registry_batch_id_idx ON public.student_id_registry (batch_id);
CREATE INDEX IF NOT EXISTS student_id_registry_program_id_idx ON public.student_id_registry (program_id);
CREATE INDEX IF NOT EXISTS student_id_registry_import_id_idx ON public.student_id_registry (import_id);
CREATE INDEX IF NOT EXISTS student_id_registry_claimed_profile_id_idx ON public.student_id_registry (claimed_profile_id);
CREATE INDEX IF NOT EXISTS submissions_profile_id_idx ON public.submissions (profile_id);
CREATE INDEX IF NOT EXISTS student_id_imports_batch_id_idx ON public.student_id_imports (batch_id);

-- 7. profile_payload returns the member's own social links ---------------------
-- RLS hides links on unpublished profiles, so the browser cannot read them back
-- after login while a signup is pending review.

CREATE OR REPLACE FUNCTION public.profile_payload(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student TEXT;
  v_roles JSONB;
  v_achievements JSONB;
BEGIN
  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = v_profile.batch_id;
  SELECT student_id INTO v_student
  FROM public.student_id_registry
  WHERE id = v_profile.student_id_registry_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'organization_name', r.custom_company_name,
    'job_title', r.custom_job_title,
    'employment_type', replace(coalesce(t.slug, 'part-time'), '-', '_'),
    'start_year', to_char(r.start_date, 'YYYY'),
    'end_year', to_char(r.end_date, 'YYYY'),
    'is_current', r.is_current
  ) ORDER BY r.sort_order), '[]'::jsonb)
  INTO v_roles
  FROM public.employment_records r
  LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
  WHERE r.profile_id = p_profile_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'kind', a.kind,
    'company_name', a.company_name,
    'title', a.title,
    'year', a.year,
    'experience', CASE WHEN a.kind = 'campus_ambassador' THEN a.description ELSE NULL END,
    'event_name', a.event_name,
    'position', a.position,
    'organizer', a.organizer,
    'details', CASE WHEN a.kind = 'competition' THEN a.description ELSE NULL END
  ) ORDER BY a.created_at), '[]'::jsonb)
  INTO v_achievements
  FROM public.achievements a
  WHERE a.profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile.id,
    'slug', v_profile.public_slug,
    'student_id', v_student,
    'full_name', v_profile.full_name,
    'phone', v_profile.phone_local,
    'email', v_profile.contact_email,
    'headline', v_profile.headline,
    'bio', v_profile.bio,
    'district', v_profile.district,
    'division', v_profile.division,
    'upazila', v_profile.upazila,
    'profile_photo_path', v_profile.profile_photo_path,
    'batch_id', v_profile.batch_id,
    'batch_name', v_batch.display_name,
    'graduation_year', v_profile.graduation_year,
    'linkedin_url', (SELECT url FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'linkedin' LIMIT 1),
    'facebook_url', (SELECT url FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'facebook' LIMIT 1),
    'employment', v_roles,
    'achievements', v_achievements
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.profile_payload(UUID) FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Migration 031: Stop anon from listing the profile-photos bucket
-- The bucket is public, so photos load through /storage/v1/object/public/...
-- without any SELECT policy. The broad SELECT policy only let clients list
-- every object name, which exposes profile ids (including pending signups).
-- Uploads use upsert: false, which needs INSERT only.
-- ==============================================================================

DROP POLICY IF EXISTS "Public read profile photos" ON storage.objects;


-- ==============================================================================
-- Migration 032: Require a valid email on signup and profile save
-- The approval email goes to alumni_profiles.contact_email, so every signup
-- path and the profile editor now reject a missing or malformed address.
-- normalize_email() mirrors validateEmail() in src/lib/email-utils.ts.
-- Bodies are unchanged from the live definitions except for the email check.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.normalize_email(p_email text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE
  v_email TEXT := lower(btrim(coalesce(p_email, '')));
  v_local TEXT;
BEGIN
  IF v_email = '' OR char_length(v_email) > 254 THEN
    RETURN NULL;
  END IF;
  IF v_email !~ '^[a-z0-9._%+''-]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' THEN
    RETURN NULL;
  END IF;
  v_local := split_part(v_email, '@', 1);
  IF char_length(v_local) > 64 OR v_local LIKE '.%' OR v_local LIKE '%.' OR v_email LIKE '%..%' THEN
    RETURN NULL;
  END IF;
  RETURN v_email;
END;
$function$;

CREATE OR REPLACE FUNCTION public.register_student_account(p_student_id text, p_full_name text, p_phone text, p_batch_id uuid, p_graduation_year integer, p_email text, p_headline text, p_bio text, p_employment jsonb, p_achievements jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_student_id TEXT := btrim(coalesce(p_student_id, ''));
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_email TEXT := public.normalize_email(p_email);
  v_year INTEGER := p_graduation_year;
  v_reg public.student_id_registry%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
BEGIN
  IF v_student_id !~ '^[0-9]+$' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Enter a valid email address';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_used');
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = v_reg.batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This roll is not attached to an active batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'student';
  END IF;
  v_slug := v_slug || '-' || substr(v_reg.id::text, 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    headline, bio, contact_email, phone_local, graduation_year,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''), v_email, v_phone,
    coalesce(v_year, v_batch.graduation_year),
    NULL, NULL, 'active', 'pending_review', 'student_id_verified', 'student_onboarding'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET official_name = coalesce(official_name, v_name),
      seed_phone = coalesce(seed_phone, v_phone),
      normalized_phone = v_phone,
      claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_reg.id AND claimed_profile_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'student_onboarding', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.save_student_profile(p_student_id text, p_phone text, p_full_name text, p_batch_id uuid, p_graduation_year integer, p_email text, p_headline text, p_bio text, p_employment jsonb, p_achievements jsonb, p_district text DEFAULT NULL::text, p_division text DEFAULT NULL::text, p_upazila text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_email TEXT := public.normalize_email(p_email);
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;

  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '')
    AND normalized_phone = v_phone
    AND claimed_profile_id IS NOT NULL;

  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Enter a valid email address';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = v_email,
      division = coalesce(nullif(btrim(coalesce(p_division, '')), ''), division),
      district = coalesce(nullif(btrim(coalesce(p_district, '')), ''), district),
      upazila = coalesce(nullif(btrim(coalesce(p_upazila, '')), ''), upazila),
      academic_status = NULL,
      career_status = NULL,
      updated_at = now()
  WHERE id = v_profile_id;

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);
  RETURN public.profile_payload(v_profile_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_alumni_profile(p_full_name text, p_phone text, p_batch_id uuid, p_graduation_year integer, p_email text, p_headline text, p_bio text, p_employment jsonb, p_achievements jsonb, p_student_id text DEFAULT NULL::text, p_district text DEFAULT NULL::text, p_division text DEFAULT NULL::text, p_upazila text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_email TEXT := public.normalize_email(p_email);
  v_year INTEGER := p_graduation_year;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
  v_student_id TEXT := nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
  v_reg public.student_id_registry%ROWTYPE;
BEGIN
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Enter a valid email address';
  END IF;
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Student ID is required to sign up';
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RAISE EXCEPTION 'This student ID is not on the roster';
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;

  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = coalesce(p_batch_id, v_reg.batch_id) AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN v_slug := 'alumnus'; END IF;
  v_slug := v_slug || '-' || substr(md5(v_phone || clock_timestamp()::text), 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    headline, bio, contact_email, phone_local, graduation_year, division, district, upazila,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''),
    v_email, v_phone, v_year,
    nullif(btrim(coalesce(p_division, '')), ''),
    nullif(btrim(coalesce(p_district, '')), ''),
    nullif(btrim(coalesce(p_upazila, '')), ''),
    NULL, NULL, 'active', 'pending_review', 'student_id_verified', 'alumni_self_submission'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = coalesce(claimed_at, now()),
      normalized_phone = coalesce(normalized_phone, v_phone),
      seed_phone = coalesce(seed_phone, v_phone),
      batch_id = v_batch.id,
      updated_at = now()
  WHERE id = v_reg.id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'alumni_self_submission', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$function$;

-- ==============================================================================
-- Migration 033: Approval email support
-- 1. alumni_profiles.approval_email_sent_at: set by the send-approval-email
--    Edge Function after Gmail accepts the message, so a profile is welcomed
--    once even if an admin retries.
-- 2. get_gmail_credentials(): reads the Gmail OAuth client and refresh token
--    from Supabase Vault. Only the service role (used inside the Edge
--    Function) may call it; the browser keys cannot.
-- The secrets themselves are written to Vault separately and never committed.
-- ==============================================================================

ALTER TABLE public.alumni_profiles
  ADD COLUMN IF NOT EXISTS approval_email_sent_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.get_gmail_credentials()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb)
  FROM vault.decrypted_secrets
  WHERE name IN ('gmail_client_id', 'gmail_client_secret', 'gmail_refresh_token', 'gmail_sender');
$function$;

REVOKE ALL ON FUNCTION public.get_gmail_credentials() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_gmail_credentials() TO service_role;

-- ==============================================================================
-- Migration 033: Members-only profile data
-- Public visitors may see a published profile's name, batch and address only.
-- Before this migration the publishable (anon) key could read bio, headline,
-- employment, education, social links, activities and achievements for every
-- published profile straight from the tables.
--
-- 1. anon loses SELECT on the profile tables. Table policies only let admins
--    (and an authenticated owner) read rows directly.
-- 2. public_alumni_profiles: the narrow public view (name, batch, address).
-- 3. member_directory_profiles(student_id, phone): full published records for a
--    caller whose own profile is active and published (approved).
-- 4. public_directory_stats(): counts for the homepage (people, organizations,
--    alumni per company) without any per-person career data.
-- Safe to re-run.
-- ==============================================================================

-- 1. Lock the profile tables -----------------------------------------------------

REVOKE SELECT ON public.alumni_profiles FROM anon;
REVOKE SELECT (
  id, public_slug, full_name, preferred_name, program_id, batch_id,
  profile_photo_path, bio, headline, division, district, upazila, union_name,
  academic_status, career_status, profile_state, publication_status,
  verification_status, source_type, published_at, created_at, updated_at, student_id
) ON public.alumni_profiles FROM anon;

REVOKE SELECT ON
  public.employment_records,
  public.education_history,
  public.profile_social_links,
  public.alumni_activities,
  public.achievements
FROM anon;

ALTER POLICY "Published profiles are readable" ON public.alumni_profiles
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(id));

ALTER POLICY "Published employment is readable" ON public.employment_records
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(profile_id));

ALTER POLICY "Published education is readable" ON public.education_history
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(profile_id));

ALTER POLICY "Published social links are readable" ON public.profile_social_links
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(profile_id));

ALTER POLICY "Published activities are readable" ON public.alumni_activities
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(profile_id));

ALTER POLICY "Published achievements are readable" ON public.achievements
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(profile_id));

-- 2. Public view -----------------------------------------------------------------
-- The rows come from a SECURITY DEFINER function so the view itself can stay
-- security_invoker (no RLS bypass on the view, no base-table grant for anon).

DROP VIEW IF EXISTS public.public_alumni_profiles;
DROP FUNCTION IF EXISTS public.public_alumni_rows();

CREATE FUNCTION public.public_alumni_rows()
RETURNS TABLE (
  id UUID,
  public_slug TEXT,
  student_id TEXT,
  full_name TEXT,
  preferred_name TEXT,
  program_id UUID,
  batch_id UUID,
  batch_code TEXT,
  batch_number INTEGER,
  batch_display_name TEXT,
  program_name TEXT,
  program_slug TEXT,
  division TEXT,
  district TEXT,
  upazila TEXT,
  union_name TEXT,
  publication_status TEXT,
  profile_state TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT
    p.id, p.public_slug, p.student_id::text, p.full_name, p.preferred_name,
    p.program_id, p.batch_id,
    b.code, b.batch_number, b.display_name, ap.name, ap.slug,
    p.division, p.district, p.upazila, p.union_name,
    p.publication_status, p.profile_state
  FROM public.alumni_profiles p
  LEFT JOIN public.batches b ON b.id = p.batch_id
  LEFT JOIN public.academic_programs ap ON ap.id = b.program_id
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';
$fn$;

REVOKE ALL ON FUNCTION public.public_alumni_rows() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_alumni_rows() TO anon, authenticated;

CREATE VIEW public.public_alumni_profiles
WITH (security_invoker = true)
AS SELECT * FROM public.public_alumni_rows();

REVOKE ALL ON public.public_alumni_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_alumni_profiles TO anon, authenticated;

-- 3. Full records for approved members -------------------------------------------

CREATE OR REPLACE FUNCTION public.member_directory_profiles(p_student_id TEXT, p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT := public.normalize_phone_number(p_phone);
  v_student TEXT := nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
  v_profiles JSONB;
BEGIN
  IF v_phone IS NULL OR v_student IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.student_id_registry r
    JOIN public.alumni_profiles me ON me.id = r.claimed_profile_id
    WHERE r.student_id = v_student
      AND r.normalized_phone = v_phone
      AND r.claim_status = 'claimed'
      AND me.profile_state = 'active'
      AND me.publication_status = 'published'
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_member');
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'student_id', p.student_id,
    'full_name', p.full_name,
    'preferred_name', p.preferred_name,
    'program_id', p.program_id,
    'batch_id', p.batch_id,
    'profile_photo_path', p.profile_photo_path,
    'bio', p.bio,
    'headline', p.headline,
    'division', p.division,
    'district', p.district,
    'upazila', p.upazila,
    'union_name', p.union_name,
    'academic_status', p.academic_status,
    'career_status', p.career_status,
    'profile_state', p.profile_state,
    'publication_status', p.publication_status,
    'verification_status', p.verification_status,
    'source_type', p.source_type,
    'published_at', p.published_at,
    'created_at', p.created_at,
    'updated_at', p.updated_at,
    'batch', (
      SELECT jsonb_build_object(
        'id', b.id, 'code', b.code, 'batch_number', b.batch_number,
        'display_name', b.display_name, 'admission_year', b.admission_year,
        'graduation_year', b.graduation_year, 'is_active', b.is_active,
        'program', (SELECT jsonb_build_object('name', ap.name, 'slug', ap.slug)
                    FROM public.academic_programs ap WHERE ap.id = b.program_id)
      )
      FROM public.batches b WHERE b.id = p.batch_id
    ),
    'employment', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'profile_id', r.profile_id, 'company_id', r.company_id,
        'custom_company_name', r.custom_company_name, 'custom_job_title', r.custom_job_title,
        'location_text', r.location_text, 'start_date', r.start_date, 'end_date', r.end_date,
        'is_current', r.is_current, 'description', r.description,
        'company', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug,
                                              'website_url', c.website_url, 'logo_path', c.logo_path)
                    FROM public.companies c WHERE c.id = r.company_id)
      ) ORDER BY r.sort_order, r.created_at), '[]'::jsonb)
      FROM public.employment_records r WHERE r.profile_id = p.id
    ),
    'education', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'profile_id', e.profile_id, 'custom_institution_name', e.custom_institution_name,
        'degree', e.degree, 'field_of_study', e.field_of_study,
        'start_year', e.start_year, 'end_year', e.end_year, 'description', e.description
      ) ORDER BY e.sort_order, e.created_at), '[]'::jsonb)
      FROM public.education_history e WHERE e.profile_id = p.id
    ),
    'socials', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'profile_id', s.profile_id, 'platform', s.platform, 'url', s.url, 'label', s.label
      ) ORDER BY s.sort_order), '[]'::jsonb)
      FROM public.profile_social_links s WHERE s.profile_id = p.id
    ),
    'activities', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'profile_id', a.profile_id, 'custom_activity_name', a.custom_activity_name,
        'role_title', a.role_title, 'start_date', a.start_date, 'end_date', a.end_date,
        'is_current', a.is_current, 'description', a.description
      ) ORDER BY a.created_at), '[]'::jsonb)
      FROM public.alumni_activities a WHERE a.profile_id = p.id
    ),
    'achievements', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', ac.id, 'kind', ac.kind, 'title', ac.title, 'event_name', ac.event_name,
        'position', ac.position, 'organizer', ac.organizer, 'company_name', ac.company_name,
        'year', ac.year, 'description', ac.description
      ) ORDER BY ac.created_at), '[]'::jsonb)
      FROM public.achievements ac WHERE ac.profile_id = p.id
    )
  ) ORDER BY p.created_at DESC), '[]'::jsonb)
  INTO v_profiles
  FROM public.alumni_profiles p
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';

  RETURN jsonb_build_object('success', true, 'profiles', v_profiles);
END;
$fn$;

REVOKE ALL ON FUNCTION public.member_directory_profiles(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.member_directory_profiles(TEXT, TEXT) TO anon, authenticated;

-- 4. Homepage counts ---------------------------------------------------------------
-- organization_count mirrors analyticsService: active company names plus each
-- published profile's current (else first) employer, deduplicated by name.

CREATE OR REPLACE FUNCTION public.public_directory_stats()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH pub AS (
    SELECT id FROM public.alumni_profiles
    WHERE publication_status = 'published' AND profile_state = 'active'
  ),
  emp AS (
    SELECT r.profile_id, r.company_id, r.is_current, r.sort_order, r.created_at,
           lower(btrim(coalesce(nullif(btrim(r.custom_company_name), ''), c.name, ''))) AS company_name
    FROM public.employment_records r
    JOIN pub ON pub.id = r.profile_id
    LEFT JOIN public.companies c ON c.id = r.company_id
  ),
  primary_emp AS (
    SELECT DISTINCT ON (profile_id) profile_id, company_name
    FROM emp
    ORDER BY profile_id, is_current DESC, sort_order, created_at
  ),
  org_names AS (
    SELECT lower(btrim(name)) AS name FROM public.companies WHERE is_active
    UNION
    SELECT company_name FROM primary_emp WHERE company_name <> ''
  ),
  company_counts AS (
    SELECT c.id AS company_id, count(DISTINCT emp.profile_id) AS alumni_count
    FROM public.companies c
    JOIN emp ON emp.company_id = c.id OR emp.company_name = lower(btrim(c.name))
    WHERE c.is_active
    GROUP BY c.id
  )
  SELECT jsonb_build_object(
    'success', true,
    'total_alumni', (SELECT count(*) FROM pub),
    'organization_count', (SELECT count(*) FROM org_names),
    'companies', coalesce((
      SELECT jsonb_agg(jsonb_build_object('company_id', company_id, 'alumni_count', alumni_count))
      FROM company_counts
    ), '[]'::jsonb)
  );
$fn$;

REVOKE ALL ON FUNCTION public.public_directory_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_directory_stats() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Migration 034: Public profile IDs, roster names in the directory, role links
-- Student IDs are half of the member login, so they must never appear in a URL.
--
-- 1. public_uid: a random 4-character ID (a-z, 0-9) for every roster student,
--    assigned automatically when an admin adds the student. Profiles take the
--    ID of their roster row (or get their own when they have none). Profiles
--    are shown at /profile/<public_uid>.
-- 2. alumni_profiles.student_id (the copy used by /directories/<student_id>)
--    and its sync triggers are removed, so the old links stop working.
-- 3. public_alumni_profiles lists every roster name as soon as it is added.
--    Rows with an approved profile are is_verified = true and keep the
--    published name, batch and address. Other rows carry the name and batch only.
-- 4. member_directory_profiles returns public_uid instead of student_id and
--    the linked job role (id, name, slug) of each employment record.
-- 5. public_profile_card(uid): name, short bio and photo for link previews.
-- Safe to re-run.
-- ==============================================================================

-- 1. Public IDs -----------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.generate_public_uid()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_chars CONSTANT TEXT := 'abcdefghijklmnopqrstuvwxyz0123456789';
  v_uid TEXT;
BEGIN
  LOOP
    SELECT string_agg(substr(v_chars, 1 + floor(random() * 36)::INT, 1), '')
      INTO v_uid
      FROM generate_series(1, 4);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.student_id_registry WHERE public_uid = v_uid)
          AND NOT EXISTS (SELECT 1 FROM public.alumni_profiles WHERE public_uid = v_uid);
  END LOOP;
  RETURN v_uid;
END;
$fn$;

ALTER TABLE public.student_id_registry ADD COLUMN IF NOT EXISTS public_uid TEXT;
ALTER TABLE public.alumni_profiles ADD COLUMN IF NOT EXISTS public_uid TEXT;

-- One row per statement so each new ID sees the ones assigned before it.
DO $do$
DECLARE
  v_id UUID;
BEGIN
  FOR v_id IN SELECT id FROM public.student_id_registry WHERE public_uid IS NULL ORDER BY created_at LOOP
    UPDATE public.student_id_registry SET public_uid = public.generate_public_uid() WHERE id = v_id;
  END LOOP;
END;
$do$;

ALTER TABLE public.student_id_registry ALTER COLUMN public_uid SET DEFAULT public.generate_public_uid();
ALTER TABLE public.student_id_registry ALTER COLUMN public_uid SET NOT NULL;
ALTER TABLE public.student_id_registry DROP CONSTRAINT IF EXISTS student_id_registry_public_uid_format;
ALTER TABLE public.student_id_registry ADD CONSTRAINT student_id_registry_public_uid_format
  CHECK (public_uid ~ '^[a-z0-9]{4}$');
CREATE UNIQUE INDEX IF NOT EXISTS student_id_registry_public_uid_key ON public.student_id_registry (public_uid);

-- A profile linked to a roster row shares its ID. An unlinked profile gets its
-- own, and a fresh one when it is unlinked, so the roster row keeps its ID alone.
CREATE OR REPLACE FUNCTION public.sync_profile_public_uid()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.student_id_registry_id IS NOT NULL THEN
    SELECT r.public_uid INTO NEW.public_uid
      FROM public.student_id_registry r
     WHERE r.id = NEW.student_id_registry_id;
  ELSIF TG_OP = 'UPDATE' AND OLD.student_id_registry_id IS NOT NULL THEN
    NEW.public_uid := public.generate_public_uid();
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.public_uid := OLD.public_uid;
  END IF;
  IF NEW.public_uid IS NULL THEN
    NEW.public_uid := public.generate_public_uid();
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_sync_profile_public_uid ON public.alumni_profiles;
CREATE TRIGGER trg_sync_profile_public_uid
  BEFORE INSERT OR UPDATE OF student_id_registry_id, public_uid ON public.alumni_profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_public_uid();

UPDATE public.alumni_profiles p
   SET public_uid = r.public_uid
  FROM public.student_id_registry r
 WHERE r.id = p.student_id_registry_id
   AND p.public_uid IS DISTINCT FROM r.public_uid;

DO $do$
DECLARE
  v_id UUID;
BEGIN
  FOR v_id IN SELECT id FROM public.alumni_profiles WHERE public_uid IS NULL LOOP
    UPDATE public.alumni_profiles SET public_uid = public.generate_public_uid() WHERE id = v_id;
  END LOOP;
END;
$do$;

ALTER TABLE public.alumni_profiles ALTER COLUMN public_uid SET NOT NULL;
ALTER TABLE public.alumni_profiles DROP CONSTRAINT IF EXISTS alumni_profiles_public_uid_format;
ALTER TABLE public.alumni_profiles ADD CONSTRAINT alumni_profiles_public_uid_format
  CHECK (public_uid ~ '^[a-z0-9]{4}$');
CREATE UNIQUE INDEX IF NOT EXISTS alumni_profiles_public_uid_key ON public.alumni_profiles (public_uid);

-- Admins read the ID with the rest of the row; nobody else reads the tables.
GRANT SELECT (public_uid) ON public.alumni_profiles TO authenticated;

-- 2. Remove the student-ID copy on profiles --------------------------------------
-- The public view and the members RPC are replaced below without it.

DROP VIEW IF EXISTS public.public_alumni_profiles;
DROP FUNCTION IF EXISTS public.public_alumni_rows();

DROP TRIGGER IF EXISTS trg_sync_profile_student_id ON public.alumni_profiles;
DROP TRIGGER IF EXISTS trg_propagate_registry_student_id ON public.student_id_registry;
DROP FUNCTION IF EXISTS public.sync_profile_student_id();
DROP FUNCTION IF EXISTS public.propagate_registry_student_id();
DROP INDEX IF EXISTS public.alumni_profiles_student_id_key;
ALTER TABLE public.alumni_profiles DROP COLUMN IF EXISTS student_id;

-- 3. Public directory rows --------------------------------------------------------

CREATE FUNCTION public.public_alumni_rows()
RETURNS TABLE (
  id UUID,
  public_uid TEXT,
  is_verified BOOLEAN,
  full_name TEXT,
  preferred_name TEXT,
  program_id UUID,
  batch_id UUID,
  batch_code TEXT,
  batch_number INTEGER,
  batch_display_name TEXT,
  program_name TEXT,
  program_slug TEXT,
  division TEXT,
  district TEXT,
  upazila TEXT,
  union_name TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT
    p.id, p.public_uid, true, p.full_name, p.preferred_name,
    p.program_id, p.batch_id,
    b.code, b.batch_number, b.display_name, ap.name, ap.slug,
    p.division, p.district, p.upazila, p.union_name
  FROM public.alumni_profiles p
  LEFT JOIN public.batches b ON b.id = p.batch_id
  LEFT JOIN public.academic_programs ap ON ap.id = b.program_id
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active'
  UNION ALL
  SELECT
    r.id, r.public_uid, false, btrim(r.official_name), NULL,
    coalesce(r.program_id, b.program_id), r.batch_id,
    b.code, b.batch_number, b.display_name, ap.name, ap.slug,
    NULL, NULL, NULL, NULL
  FROM public.student_id_registry r
  LEFT JOIN public.batches b ON b.id = r.batch_id
  LEFT JOIN public.academic_programs ap ON ap.id = b.program_id
  WHERE r.enabled
    AND r.claim_status <> 'disabled'
    AND nullif(btrim(coalesce(r.official_name, '')), '') IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.alumni_profiles p
       WHERE p.student_id_registry_id = r.id
         AND p.publication_status = 'published'
         AND p.profile_state = 'active'
    );
$fn$;

REVOKE ALL ON FUNCTION public.public_alumni_rows() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_alumni_rows() TO anon, authenticated;

CREATE VIEW public.public_alumni_profiles
WITH (security_invoker = true)
AS SELECT * FROM public.public_alumni_rows();

REVOKE ALL ON public.public_alumni_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_alumni_profiles TO anon, authenticated;

-- 4. Full records for approved members -------------------------------------------

CREATE OR REPLACE FUNCTION public.member_directory_profiles(p_student_id TEXT, p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT := public.normalize_phone_number(p_phone);
  v_student TEXT := nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
  v_profiles JSONB;
BEGIN
  IF v_phone IS NULL OR v_student IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.student_id_registry r
    JOIN public.alumni_profiles me ON me.id = r.claimed_profile_id
    WHERE r.student_id = v_student
      AND r.normalized_phone = v_phone
      AND r.claim_status = 'claimed'
      AND me.profile_state = 'active'
      AND me.publication_status = 'published'
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_member');
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'public_uid', p.public_uid,
    'full_name', p.full_name,
    'preferred_name', p.preferred_name,
    'program_id', p.program_id,
    'batch_id', p.batch_id,
    'profile_photo_path', p.profile_photo_path,
    'bio', p.bio,
    'headline', p.headline,
    'division', p.division,
    'district', p.district,
    'upazila', p.upazila,
    'union_name', p.union_name,
    'academic_status', p.academic_status,
    'career_status', p.career_status,
    'profile_state', p.profile_state,
    'publication_status', p.publication_status,
    'verification_status', p.verification_status,
    'source_type', p.source_type,
    'published_at', p.published_at,
    'created_at', p.created_at,
    'updated_at', p.updated_at,
    'batch', (
      SELECT jsonb_build_object(
        'id', b.id, 'code', b.code, 'batch_number', b.batch_number,
        'display_name', b.display_name, 'admission_year', b.admission_year,
        'graduation_year', b.graduation_year, 'is_active', b.is_active,
        'program', (SELECT jsonb_build_object('name', ap.name, 'slug', ap.slug)
                    FROM public.academic_programs ap WHERE ap.id = b.program_id)
      )
      FROM public.batches b WHERE b.id = p.batch_id
    ),
    'employment', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'profile_id', r.profile_id, 'company_id', r.company_id, 'job_role_id', r.job_role_id,
        'custom_company_name', r.custom_company_name, 'custom_job_title', r.custom_job_title,
        'location_text', r.location_text, 'start_date', r.start_date, 'end_date', r.end_date,
        'is_current', r.is_current, 'description', r.description,
        'company', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug,
                                              'website_url', c.website_url, 'logo_path', c.logo_path)
                    FROM public.companies c WHERE c.id = r.company_id),
        'job_role', (SELECT jsonb_build_object('id', jr.id, 'name', jr.name, 'slug', jr.slug)
                     FROM public.job_roles jr WHERE jr.id = r.job_role_id AND jr.is_active)
      ) ORDER BY r.sort_order, r.created_at), '[]'::jsonb)
      FROM public.employment_records r WHERE r.profile_id = p.id
    ),
    'education', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'profile_id', e.profile_id, 'custom_institution_name', e.custom_institution_name,
        'degree', e.degree, 'field_of_study', e.field_of_study,
        'start_year', e.start_year, 'end_year', e.end_year, 'description', e.description
      ) ORDER BY e.sort_order, e.created_at), '[]'::jsonb)
      FROM public.education_history e WHERE e.profile_id = p.id
    ),
    'socials', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'profile_id', s.profile_id, 'platform', s.platform, 'url', s.url, 'label', s.label
      ) ORDER BY s.sort_order), '[]'::jsonb)
      FROM public.profile_social_links s WHERE s.profile_id = p.id
    ),
    'activities', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'profile_id', a.profile_id, 'custom_activity_name', a.custom_activity_name,
        'role_title', a.role_title, 'start_date', a.start_date, 'end_date', a.end_date,
        'is_current', a.is_current, 'description', a.description
      ) ORDER BY a.created_at), '[]'::jsonb)
      FROM public.alumni_activities a WHERE a.profile_id = p.id
    ),
    'achievements', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', ac.id, 'kind', ac.kind, 'title', ac.title, 'event_name', ac.event_name,
        'position', ac.position, 'organizer', ac.organizer, 'company_name', ac.company_name,
        'year', ac.year, 'description', ac.description
      ) ORDER BY ac.created_at), '[]'::jsonb)
      FROM public.achievements ac WHERE ac.profile_id = p.id
    )
  ) ORDER BY p.created_at DESC), '[]'::jsonb)
  INTO v_profiles
  FROM public.alumni_profiles p
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';

  RETURN jsonb_build_object('success', true, 'profiles', v_profiles);
END;
$fn$;

REVOKE ALL ON FUNCTION public.member_directory_profiles(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.member_directory_profiles(TEXT, TEXT) TO anon, authenticated;

-- 5. Link previews -----------------------------------------------------------------
-- Name, short bio and photo of one profile for its Open Graph tags. A roster
-- name without an approved profile returns the name only.

CREATE OR REPLACE FUNCTION public.public_profile_card(p_uid TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT coalesce(
    (SELECT jsonb_build_object(
              'found', true, 'verified', true, 'name', p.full_name,
              'bio', nullif(btrim(coalesce(p.bio, '')), ''),
              'photo_path', p.profile_photo_path)
       FROM public.alumni_profiles p
      WHERE p.public_uid = lower(btrim(p_uid))
        AND p.publication_status = 'published'
        AND p.profile_state = 'active'),
    (SELECT jsonb_build_object('found', true, 'verified', false, 'name', btrim(r.official_name))
       FROM public.student_id_registry r
      WHERE r.public_uid = lower(btrim(p_uid))
        AND r.enabled
        AND r.claim_status <> 'disabled'
        AND nullif(btrim(coalesce(r.official_name, '')), '') IS NOT NULL),
    jsonb_build_object('found', false)
  );
$fn$;

REVOKE ALL ON FUNCTION public.public_profile_card(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_profile_card(TEXT) TO anon, authenticated;

-- Helper and trigger functions are not API endpoints. The column default runs
-- as the inserting role, so admins keep EXECUTE on the generator.
REVOKE EXECUTE ON FUNCTION public.generate_public_uid() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_public_uid() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_profile_public_uid() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Migration 035: Public alumni profiles, contact details for members
-- The directory and approved profiles become public again (photo, bio,
-- career, education, achievements, social links). Only the phone number and
-- email address stay members-only.
--
-- 1. directory_profile_rows(include_contact): the published records, shared
--    by the two RPCs below. Not callable through the API.
-- 2. public_directory_profiles(): full published records without contact
--    details, for anyone.
-- 3. member_directory_profiles(student_id, phone): the same records plus
--    contact_email and phone_local, for a caller whose own profile is approved.
-- 4. public_directory_stats(): total_alumni counts every name in the directory
--    (approved profiles and roster names added by admins).
-- Tables stay locked: anon still has no SELECT on the profile tables.
-- Safe to re-run.
-- ==============================================================================

-- 1. Shared record builder -------------------------------------------------------

CREATE OR REPLACE FUNCTION public.directory_profile_rows(p_include_contact BOOLEAN)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'public_uid', p.public_uid,
    'contact_email', CASE WHEN p_include_contact THEN p.contact_email END,
    'phone_local', CASE WHEN p_include_contact THEN p.phone_local END,
    'full_name', p.full_name,
    'preferred_name', p.preferred_name,
    'program_id', p.program_id,
    'batch_id', p.batch_id,
    'profile_photo_path', p.profile_photo_path,
    'bio', p.bio,
    'headline', p.headline,
    'division', p.division,
    'district', p.district,
    'upazila', p.upazila,
    'union_name', p.union_name,
    'academic_status', p.academic_status,
    'career_status', p.career_status,
    'profile_state', p.profile_state,
    'publication_status', p.publication_status,
    'verification_status', p.verification_status,
    'source_type', p.source_type,
    'published_at', p.published_at,
    'created_at', p.created_at,
    'updated_at', p.updated_at,
    'batch', (
      SELECT jsonb_build_object(
        'id', b.id, 'code', b.code, 'batch_number', b.batch_number,
        'display_name', b.display_name, 'admission_year', b.admission_year,
        'graduation_year', b.graduation_year, 'is_active', b.is_active,
        'program', (SELECT jsonb_build_object('name', ap.name, 'slug', ap.slug)
                    FROM public.academic_programs ap WHERE ap.id = b.program_id)
      )
      FROM public.batches b WHERE b.id = p.batch_id
    ),
    'employment', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'profile_id', r.profile_id, 'company_id', r.company_id, 'job_role_id', r.job_role_id,
        'custom_company_name', r.custom_company_name, 'custom_job_title', r.custom_job_title,
        'location_text', r.location_text, 'start_date', r.start_date, 'end_date', r.end_date,
        'is_current', r.is_current, 'description', r.description,
        'company', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug,
                                              'website_url', c.website_url, 'logo_path', c.logo_path)
                    FROM public.companies c WHERE c.id = r.company_id),
        'job_role', (SELECT jsonb_build_object('id', jr.id, 'name', jr.name, 'slug', jr.slug)
                     FROM public.job_roles jr WHERE jr.id = r.job_role_id AND jr.is_active)
      ) ORDER BY r.sort_order, r.created_at), '[]'::jsonb)
      FROM public.employment_records r WHERE r.profile_id = p.id
    ),
    'education', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'profile_id', e.profile_id, 'custom_institution_name', e.custom_institution_name,
        'degree', e.degree, 'field_of_study', e.field_of_study,
        'start_year', e.start_year, 'end_year', e.end_year, 'description', e.description
      ) ORDER BY e.sort_order, e.created_at), '[]'::jsonb)
      FROM public.education_history e WHERE e.profile_id = p.id
    ),
    'socials', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'profile_id', s.profile_id, 'platform', s.platform, 'url', s.url, 'label', s.label
      ) ORDER BY s.sort_order), '[]'::jsonb)
      FROM public.profile_social_links s WHERE s.profile_id = p.id
    ),
    'activities', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'profile_id', a.profile_id, 'custom_activity_name', a.custom_activity_name,
        'role_title', a.role_title, 'start_date', a.start_date, 'end_date', a.end_date,
        'is_current', a.is_current, 'description', a.description
      ) ORDER BY a.created_at), '[]'::jsonb)
      FROM public.alumni_activities a WHERE a.profile_id = p.id
    ),
    'achievements', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', ac.id, 'kind', ac.kind, 'title', ac.title, 'event_name', ac.event_name,
        'position', ac.position, 'organizer', ac.organizer, 'company_name', ac.company_name,
        'year', ac.year, 'description', ac.description
      ) ORDER BY ac.created_at), '[]'::jsonb)
      FROM public.achievements ac WHERE ac.profile_id = p.id
    )
  ) ORDER BY p.created_at DESC), '[]'::jsonb)
  FROM public.alumni_profiles p
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';
$fn$;

REVOKE ALL ON FUNCTION public.directory_profile_rows(BOOLEAN) FROM PUBLIC, anon, authenticated;

-- 2. Public records ---------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.public_directory_profiles()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object('success', true, 'profiles', public.directory_profile_rows(false));
$fn$;

REVOKE ALL ON FUNCTION public.public_directory_profiles() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_directory_profiles() TO anon, authenticated;

-- 3. Member records (with contact details) -----------------------------------------

CREATE OR REPLACE FUNCTION public.member_directory_profiles(p_student_id TEXT, p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT := public.normalize_phone_number(p_phone);
  v_student TEXT := nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
BEGIN
  IF v_phone IS NULL OR v_student IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.student_id_registry r
    JOIN public.alumni_profiles me ON me.id = r.claimed_profile_id
    WHERE r.student_id = v_student
      AND r.normalized_phone = v_phone
      AND r.claim_status = 'claimed'
      AND me.profile_state = 'active'
      AND me.publication_status = 'published'
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_member');
  END IF;

  RETURN jsonb_build_object('success', true, 'profiles', public.directory_profile_rows(true));
END;
$fn$;

REVOKE ALL ON FUNCTION public.member_directory_profiles(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.member_directory_profiles(TEXT, TEXT) TO anon, authenticated;

-- 4. Homepage counts ----------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.public_directory_stats()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH pub AS (
    SELECT id FROM public.alumni_profiles
    WHERE publication_status = 'published' AND profile_state = 'active'
  ),
  emp AS (
    SELECT r.profile_id, r.company_id, r.is_current, r.sort_order, r.created_at,
           lower(btrim(coalesce(nullif(btrim(r.custom_company_name), ''), c.name, ''))) AS company_name
    FROM public.employment_records r
    JOIN pub ON pub.id = r.profile_id
    LEFT JOIN public.companies c ON c.id = r.company_id
  ),
  primary_emp AS (
    SELECT DISTINCT ON (profile_id) profile_id, company_name
    FROM emp
    ORDER BY profile_id, is_current DESC, sort_order, created_at
  ),
  org_names AS (
    SELECT lower(btrim(name)) AS name FROM public.companies WHERE is_active
    UNION
    SELECT company_name FROM primary_emp WHERE company_name <> ''
  ),
  company_counts AS (
    SELECT c.id AS company_id, count(DISTINCT emp.profile_id) AS alumni_count
    FROM public.companies c
    JOIN emp ON emp.company_id = c.id OR emp.company_name = lower(btrim(c.name))
    WHERE c.is_active
    GROUP BY c.id
  )
  SELECT jsonb_build_object(
    'success', true,
    -- Everyone in the directory: approved profiles plus roster names not signed up yet.
    'total_alumni', (SELECT count(*) FROM public.public_alumni_rows()),
    'organization_count', (SELECT count(*) FROM org_names),
    'companies', coalesce((
      SELECT jsonb_agg(jsonb_build_object('company_id', company_id, 'alumni_count', alumni_count))
      FROM company_counts
    ), '[]'::jsonb)
  );
$fn$;

REVOKE ALL ON FUNCTION public.public_directory_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_directory_stats() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Migration 036: Admins read profile contact details with the rest of the row
-- An admin signed in to the site loads profiles straight from alumni_profiles
-- (RLS: admins, or the authenticated owner of the row). The contact columns
-- were never granted, so profiles showed "No contact details listed" to admins.
-- Anon still has no SELECT on the table; visitors get no phone or email.
-- Safe to re-run.
-- ==============================================================================

GRANT SELECT (contact_email, phone_local) ON public.alumni_profiles TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Migration 037: Admins edit a profile's photo, location and social links
-- admin_save_profile only covered name, contact, batch, headline, bio, roles
-- and achievements, so photo, home location and LinkedIn/Facebook could only
-- be changed by the member. This adds them for admins.
--
-- New admin_save_profile parameters default to NULL, which leaves the column
-- unchanged, so callers that send the original 10 arguments keep working.
-- An empty string clears the value.
--
-- admin_set_profile_photo points a profile at a photo the admin uploaded to
-- the profile-photos bucket (same path rule as set_profile_photo), or clears
-- the photo when the path is empty.
-- Safe to re-run.
-- ==============================================================================

DROP FUNCTION IF EXISTS public.admin_save_profile(UUID, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB);

CREATE OR REPLACE FUNCTION public.admin_save_profile(
  p_profile_id UUID,
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_division TEXT DEFAULT NULL,
  p_district TEXT DEFAULT NULL,
  p_upazila TEXT DEFAULT NULL,
  p_linkedin TEXT DEFAULT NULL,
  p_facebook TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
  v_linkedin TEXT := nullif(btrim(coalesce(p_linkedin, '')), '');
  v_facebook TEXT := nullif(btrim(coalesce(p_facebook, '')), '');
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can edit a profile';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.alumni_profiles WHERE id = p_profile_id) THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  IF v_linkedin IS NOT NULL AND v_linkedin !~* '^https?://' THEN
    v_linkedin := 'https://' || v_linkedin;
  END IF;
  IF v_facebook IS NOT NULL AND v_facebook !~* '^https?://' THEN
    v_facebook := 'https://' || v_facebook;
  END IF;
  IF (v_linkedin IS NOT NULL AND (v_linkedin ~ '\s' OR char_length(v_linkedin) > 500))
     OR (v_facebook IS NOT NULL AND (v_facebook ~ '\s' OR char_length(v_facebook) > 500)) THEN
    RAISE EXCEPTION 'Enter a valid profile link';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
      phone_local = v_phone,
      division = CASE WHEN p_division IS NULL THEN division ELSE nullif(btrim(p_division), '') END,
      district = CASE WHEN p_district IS NULL THEN district ELSE nullif(btrim(p_district), '') END,
      upazila = CASE WHEN p_upazila IS NULL THEN upazila ELSE nullif(btrim(p_upazila), '') END,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = p_profile_id;

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id,
      normalized_phone = v_phone,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE claimed_profile_id = p_profile_id;

  PERFORM public.replace_submitted_roles(p_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(p_profile_id, p_achievements);

  IF p_linkedin IS NOT NULL THEN
    DELETE FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'linkedin';
    IF v_linkedin IS NOT NULL THEN
      INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
      VALUES (p_profile_id, 'linkedin', v_linkedin, 'LinkedIn', 0);
    END IF;
  END IF;
  IF p_facebook IS NOT NULL THEN
    DELETE FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'facebook';
    IF v_facebook IS NOT NULL THEN
      INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
      VALUES (p_profile_id, 'facebook', v_facebook, 'Facebook', 1);
    END IF;
  END IF;

  PERFORM public.write_audit_log(
    'PROFILE_EDITED_BY_ADMIN', 'alumni_profiles', p_profile_id, p_profile_id, NULL,
    NULL, jsonb_build_object('full_name', v_name)
  );

  RETURN public.profile_payload(p_profile_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_profile_photo(p_profile_id UUID, p_path TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_path TEXT := btrim(coalesce(p_path, ''));
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can change a profile photo';
  END IF;
  IF v_path <> '' AND (
    left(v_path, 37) IS DISTINCT FROM p_profile_id::text || '/'
    OR v_path !~ '^[0-9a-f-]{36}/[0-9a-z-]{8,64}\.jpg$'
  ) THEN
    RAISE EXCEPTION 'Photo path is not valid';
  END IF;

  UPDATE public.alumni_profiles
  SET profile_photo_path = nullif(v_path, ''),
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;

  PERFORM public.write_audit_log(
    CASE WHEN v_path = '' THEN 'PROFILE_PHOTO_REMOVED_BY_ADMIN' ELSE 'PROFILE_PHOTO_SET_BY_ADMIN' END,
    'alumni_profiles', p_profile_id, p_profile_id, NULL,
    NULL, jsonb_build_object('profile_photo_path', nullif(v_path, ''))
  );

  RETURN public.profile_payload(p_profile_id);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_save_profile(UUID, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_profile_photo(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_save_profile(UUID, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_profile_photo(UUID, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Migration 038: Company requests clear themselves once the company exists
-- When an alumnus enters a company that is not in the catalog, a pending row
-- lands in reference_data_suggestions and the admin dashboard warns about it.
-- Adding that company linked the employment records but left the request
-- pending, so the warning never went away.
--
-- - The companies trigger now also approves matching pending requests.
-- - Requests that already match an active company are approved now.
-- - admin_company_requests skips any request whose company already exists.
-- - admin_dismiss_company_request lets an admin clear a request for good.
-- Safe to re-run.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.link_existing_employment_to_company()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.is_active THEN
    UPDATE public.employment_records
    SET company_id = NEW.id
    WHERE company_id IS NULL
      AND (
        public.normalize_entity_name(custom_company_name) = NEW.normalized_name
        OR lower(btrim(custom_company_name)) = lower(btrim(NEW.name))
        OR lower(btrim(custom_company_name)) = NEW.slug
      );

    UPDATE public.reference_data_suggestions
    SET status = 'approved',
        resolved_company_id = NEW.id,
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        review_note = coalesce(review_note, 'Resolved when the company was added to the catalog'),
        updated_at = now()
    WHERE entity_type = 'company'
      AND status = 'pending'
      AND (
        public.normalize_entity_name(proposed_name) = NEW.normalized_name
        OR lower(btrim(proposed_name)) = lower(btrim(NEW.name))
        OR lower(btrim(proposed_name)) = NEW.slug
      );
  END IF;
  RETURN NEW;
END;
$$;

UPDATE public.reference_data_suggestions s
SET status = 'approved',
    resolved_company_id = c.id,
    reviewed_at = now(),
    review_note = coalesce(s.review_note, 'Resolved when the company was added to the catalog'),
    updated_at = now()
FROM public.companies c
WHERE s.entity_type = 'company'
  AND s.status = 'pending'
  AND c.is_active
  AND (
    public.normalize_entity_name(s.proposed_name) = c.normalized_name
    OR lower(btrim(s.proposed_name)) = lower(btrim(c.name))
    OR lower(btrim(s.proposed_name)) = c.slug
  );

CREATE OR REPLACE FUNCTION public.admin_company_requests()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read company requests';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id,
      'company_name', s.proposed_name,
      'profile_id', s.payload->>'profile_id',
      'person_name', s.payload->>'person_name',
      'source', s.payload->>'source',
      'created_at', s.created_at
    ) ORDER BY s.created_at DESC)
    FROM public.reference_data_suggestions s
    WHERE s.entity_type = 'company'
      AND s.status = 'pending'
      AND NOT EXISTS (
        SELECT 1 FROM public.companies c
        WHERE c.is_active
          AND (
            public.normalize_entity_name(s.proposed_name) = c.normalized_name
            OR lower(btrim(s.proposed_name)) = lower(btrim(c.name))
            OR lower(btrim(s.proposed_name)) = c.slug
          )
      )
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_dismiss_company_request(p_request_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can dismiss a company request';
  END IF;
  UPDATE public.reference_data_suggestions
  SET status = 'cancelled',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = coalesce(review_note, 'Dismissed by admin'),
      updated_at = now()
  WHERE id = p_request_id
    AND entity_type = 'company'
    AND status = 'pending';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_dismiss_company_request(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_dismiss_company_request(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Migration 039: Employment type on directory profiles
-- directory_profile_rows() now returns each role's employment type slug
-- ('full-time', 'part-time', 'contract', 'internship', 'founder') so the
-- profile page shows the type chosen in the form instead of a fixed
-- "Full-time". Same function as migration 035 plus that one field.
-- Safe to re-run.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.directory_profile_rows(p_include_contact BOOLEAN)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'public_uid', p.public_uid,
    'contact_email', CASE WHEN p_include_contact THEN p.contact_email END,
    'phone_local', CASE WHEN p_include_contact THEN p.phone_local END,
    'full_name', p.full_name,
    'preferred_name', p.preferred_name,
    'program_id', p.program_id,
    'batch_id', p.batch_id,
    'profile_photo_path', p.profile_photo_path,
    'bio', p.bio,
    'headline', p.headline,
    'division', p.division,
    'district', p.district,
    'upazila', p.upazila,
    'union_name', p.union_name,
    'academic_status', p.academic_status,
    'career_status', p.career_status,
    'profile_state', p.profile_state,
    'publication_status', p.publication_status,
    'verification_status', p.verification_status,
    'source_type', p.source_type,
    'published_at', p.published_at,
    'created_at', p.created_at,
    'updated_at', p.updated_at,
    'batch', (
      SELECT jsonb_build_object(
        'id', b.id, 'code', b.code, 'batch_number', b.batch_number,
        'display_name', b.display_name, 'admission_year', b.admission_year,
        'graduation_year', b.graduation_year, 'is_active', b.is_active,
        'program', (SELECT jsonb_build_object('name', ap.name, 'slug', ap.slug)
                    FROM public.academic_programs ap WHERE ap.id = b.program_id)
      )
      FROM public.batches b WHERE b.id = p.batch_id
    ),
    'employment', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'profile_id', r.profile_id, 'company_id', r.company_id, 'job_role_id', r.job_role_id,
        'custom_company_name', r.custom_company_name, 'custom_job_title', r.custom_job_title,
        'location_text', r.location_text, 'start_date', r.start_date, 'end_date', r.end_date,
        'is_current', r.is_current, 'description', r.description,
        'employment_type', (SELECT t.slug FROM public.employment_types t WHERE t.id = r.employment_type_id),
        'company', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug,
                                              'website_url', c.website_url, 'logo_path', c.logo_path)
                    FROM public.companies c WHERE c.id = r.company_id),
        'job_role', (SELECT jsonb_build_object('id', jr.id, 'name', jr.name, 'slug', jr.slug)
                     FROM public.job_roles jr WHERE jr.id = r.job_role_id AND jr.is_active)
      ) ORDER BY r.sort_order, r.created_at), '[]'::jsonb)
      FROM public.employment_records r WHERE r.profile_id = p.id
    ),
    'education', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'profile_id', e.profile_id, 'custom_institution_name', e.custom_institution_name,
        'degree', e.degree, 'field_of_study', e.field_of_study,
        'start_year', e.start_year, 'end_year', e.end_year, 'description', e.description
      ) ORDER BY e.sort_order, e.created_at), '[]'::jsonb)
      FROM public.education_history e WHERE e.profile_id = p.id
    ),
    'socials', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'profile_id', s.profile_id, 'platform', s.platform, 'url', s.url, 'label', s.label
      ) ORDER BY s.sort_order), '[]'::jsonb)
      FROM public.profile_social_links s WHERE s.profile_id = p.id
    ),
    'activities', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'profile_id', a.profile_id, 'custom_activity_name', a.custom_activity_name,
        'role_title', a.role_title, 'start_date', a.start_date, 'end_date', a.end_date,
        'is_current', a.is_current, 'description', a.description
      ) ORDER BY a.created_at), '[]'::jsonb)
      FROM public.alumni_activities a WHERE a.profile_id = p.id
    ),
    'achievements', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', ac.id, 'kind', ac.kind, 'title', ac.title, 'event_name', ac.event_name,
        'position', ac.position, 'organizer', ac.organizer, 'company_name', ac.company_name,
        'year', ac.year, 'description', ac.description
      ) ORDER BY ac.created_at), '[]'::jsonb)
      FROM public.achievements ac WHERE ac.profile_id = p.id
    )
  ) ORDER BY p.created_at DESC), '[]'::jsonb)
  FROM public.alumni_profiles p
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';
$fn$;

REVOKE ALL ON FUNCTION public.directory_profile_rows(BOOLEAN) FROM PUBLIC, anon, authenticated;

-- ==============================================================================
-- Migration 040: Stricter email checks
-- 1. normalize_email() also applies Gmail's username rule: only letters,
--    numbers and dots, 6-30 characters before any +tag. Gmail rejects other
--    addresses, so an approval email to them can never arrive.
-- 2. admin_save_profile() now runs the address through normalize_email()
--    instead of storing whatever the admin typed. An empty field still clears
--    the email. The body is otherwise unchanged from the live definition.
-- Every stored contact_email passed both rules when this was written.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.normalize_email(p_email text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE
  v_email TEXT := lower(btrim(coalesce(p_email, '')));
  v_local TEXT;
  v_domain TEXT;
  v_user TEXT;
BEGIN
  IF v_email = '' OR char_length(v_email) > 254 THEN
    RETURN NULL;
  END IF;
  IF v_email !~ '^[a-z0-9._%+''-]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' THEN
    RETURN NULL;
  END IF;
  v_local := split_part(v_email, '@', 1);
  v_domain := split_part(v_email, '@', 2);
  IF char_length(v_local) > 64 OR v_local LIKE '.%' OR v_local LIKE '%.' OR v_email LIKE '%..%' THEN
    RETURN NULL;
  END IF;
  IF v_domain IN ('gmail.com', 'googlemail.com') THEN
    v_user := split_part(v_local, '+', 1);
    IF v_user !~ '^[a-z0-9.]{6,30}$' THEN
      RETURN NULL;
    END IF;
  END IF;
  RETURN v_email;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_save_profile(p_profile_id uuid, p_full_name text, p_phone text, p_batch_id uuid, p_graduation_year integer, p_email text, p_headline text, p_bio text, p_employment jsonb, p_achievements jsonb, p_division text DEFAULT NULL::text, p_district text DEFAULT NULL::text, p_upazila text DEFAULT NULL::text, p_linkedin text DEFAULT NULL::text, p_facebook text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
  v_linkedin TEXT := nullif(btrim(coalesce(p_linkedin, '')), '');
  v_facebook TEXT := nullif(btrim(coalesce(p_facebook, '')), '');
  v_email TEXT := nullif(btrim(coalesce(p_email, '')), '');
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can edit a profile';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.alumni_profiles WHERE id = p_profile_id) THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_email IS NOT NULL THEN
    v_email := public.normalize_email(v_email);
    IF v_email IS NULL THEN
      RAISE EXCEPTION 'Enter a valid email address';
    END IF;
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  IF v_linkedin IS NOT NULL AND v_linkedin !~* '^https?://' THEN
    v_linkedin := 'https://' || v_linkedin;
  END IF;
  IF v_facebook IS NOT NULL AND v_facebook !~* '^https?://' THEN
    v_facebook := 'https://' || v_facebook;
  END IF;
  IF (v_linkedin IS NOT NULL AND (v_linkedin ~ '\s' OR char_length(v_linkedin) > 500))
     OR (v_facebook IS NOT NULL AND (v_facebook ~ '\s' OR char_length(v_facebook) > 500)) THEN
    RAISE EXCEPTION 'Enter a valid profile link';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = v_email,
      phone_local = v_phone,
      division = CASE WHEN p_division IS NULL THEN division ELSE nullif(btrim(p_division), '') END,
      district = CASE WHEN p_district IS NULL THEN district ELSE nullif(btrim(p_district), '') END,
      upazila = CASE WHEN p_upazila IS NULL THEN upazila ELSE nullif(btrim(p_upazila), '') END,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = p_profile_id;

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id,
      normalized_phone = v_phone,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE claimed_profile_id = p_profile_id;

  PERFORM public.replace_submitted_roles(p_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(p_profile_id, p_achievements);

  IF p_linkedin IS NOT NULL THEN
    DELETE FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'linkedin';
    IF v_linkedin IS NOT NULL THEN
      INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
      VALUES (p_profile_id, 'linkedin', v_linkedin, 'LinkedIn', 0);
    END IF;
  END IF;
  IF p_facebook IS NOT NULL THEN
    DELETE FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'facebook';
    IF v_facebook IS NOT NULL THEN
      INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
      VALUES (p_profile_id, 'facebook', v_facebook, 'Facebook', 1);
    END IF;
  END IF;

  PERFORM public.write_audit_log(
    'PROFILE_EDITED_BY_ADMIN', 'alumni_profiles', p_profile_id, p_profile_id, NULL,
    NULL, jsonb_build_object('full_name', v_name)
  );

  RETURN public.profile_payload(p_profile_id);
END;
$function$;

-- ==============================================================================
-- Migration 041: Members choose whether other members see their contact details
-- 1. alumni_profiles.contact_visible (default true: today's behaviour, approved
--    members see each other's phone and email).
-- 2. directory_profile_rows(include_contact): leaves out contact_email and
--    phone_local for a profile that turned contact_visible off, and returns
--    contact_visible so the page can say the details are private.
-- 3. profile_payload: returns contact_visible to the signed-in owner.
-- 4. set_contact_visibility(profile_id, phone, visible): the owner (matched by
--    phone, like set_profile_photo) turns it on or off.
-- Admins still read contact details from the table directly.
-- Safe to re-run.
-- ==============================================================================

-- 1. Column -------------------------------------------------------------------------

ALTER TABLE public.alumni_profiles
  ADD COLUMN IF NOT EXISTS contact_visible BOOLEAN NOT NULL DEFAULT true;

-- 2. Directory records ----------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.directory_profile_rows(p_include_contact boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'public_uid', p.public_uid,
    'contact_visible', p.contact_visible,
    'contact_email', CASE WHEN p_include_contact AND p.contact_visible THEN p.contact_email END,
    'phone_local', CASE WHEN p_include_contact AND p.contact_visible THEN p.phone_local END,
    'full_name', p.full_name,
    'preferred_name', p.preferred_name,
    'program_id', p.program_id,
    'batch_id', p.batch_id,
    'profile_photo_path', p.profile_photo_path,
    'bio', p.bio,
    'headline', p.headline,
    'division', p.division,
    'district', p.district,
    'upazila', p.upazila,
    'union_name', p.union_name,
    'academic_status', p.academic_status,
    'career_status', p.career_status,
    'profile_state', p.profile_state,
    'publication_status', p.publication_status,
    'verification_status', p.verification_status,
    'source_type', p.source_type,
    'published_at', p.published_at,
    'created_at', p.created_at,
    'updated_at', p.updated_at,
    'batch', (
      SELECT jsonb_build_object(
        'id', b.id, 'code', b.code, 'batch_number', b.batch_number,
        'display_name', b.display_name, 'admission_year', b.admission_year,
        'graduation_year', b.graduation_year, 'is_active', b.is_active,
        'program', (SELECT jsonb_build_object('name', ap.name, 'slug', ap.slug)
                    FROM public.academic_programs ap WHERE ap.id = b.program_id)
      )
      FROM public.batches b WHERE b.id = p.batch_id
    ),
    'employment', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'profile_id', r.profile_id, 'company_id', r.company_id, 'job_role_id', r.job_role_id,
        'custom_company_name', r.custom_company_name, 'custom_job_title', r.custom_job_title,
        'location_text', r.location_text, 'start_date', r.start_date, 'end_date', r.end_date,
        'is_current', r.is_current, 'description', r.description,
        'employment_type', (SELECT t.slug FROM public.employment_types t WHERE t.id = r.employment_type_id),
        'company', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug,
                                              'website_url', c.website_url, 'logo_path', c.logo_path)
                    FROM public.companies c WHERE c.id = r.company_id),
        'job_role', (SELECT jsonb_build_object('id', jr.id, 'name', jr.name, 'slug', jr.slug)
                     FROM public.job_roles jr WHERE jr.id = r.job_role_id AND jr.is_active)
      ) ORDER BY r.sort_order, r.created_at), '[]'::jsonb)
      FROM public.employment_records r WHERE r.profile_id = p.id
    ),
    'education', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'profile_id', e.profile_id, 'custom_institution_name', e.custom_institution_name,
        'degree', e.degree, 'field_of_study', e.field_of_study,
        'start_year', e.start_year, 'end_year', e.end_year, 'description', e.description
      ) ORDER BY e.sort_order, e.created_at), '[]'::jsonb)
      FROM public.education_history e WHERE e.profile_id = p.id
    ),
    'socials', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'profile_id', s.profile_id, 'platform', s.platform, 'url', s.url, 'label', s.label
      ) ORDER BY s.sort_order), '[]'::jsonb)
      FROM public.profile_social_links s WHERE s.profile_id = p.id
    ),
    'activities', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'profile_id', a.profile_id, 'custom_activity_name', a.custom_activity_name,
        'role_title', a.role_title, 'start_date', a.start_date, 'end_date', a.end_date,
        'is_current', a.is_current, 'description', a.description
      ) ORDER BY a.created_at), '[]'::jsonb)
      FROM public.alumni_activities a WHERE a.profile_id = p.id
    ),
    'achievements', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', ac.id, 'kind', ac.kind, 'title', ac.title, 'event_name', ac.event_name,
        'position', ac.position, 'organizer', ac.organizer, 'company_name', ac.company_name,
        'year', ac.year, 'description', ac.description
      ) ORDER BY ac.created_at), '[]'::jsonb)
      FROM public.achievements ac WHERE ac.profile_id = p.id
    )
  ) ORDER BY p.created_at DESC), '[]'::jsonb)
  FROM public.alumni_profiles p
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';
$function$
;

REVOKE ALL ON FUNCTION public.directory_profile_rows(BOOLEAN) FROM PUBLIC, anon, authenticated;

-- 3. Owner payload ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.profile_payload(p_profile_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student TEXT;
  v_roles JSONB;
  v_achievements JSONB;
BEGIN
  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = v_profile.batch_id;
  SELECT student_id INTO v_student
  FROM public.student_id_registry
  WHERE id = v_profile.student_id_registry_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'organization_name', r.custom_company_name,
    'job_title', r.custom_job_title,
    'employment_type', replace(coalesce(t.slug, 'part-time'), '-', '_'),
    'start_year', to_char(r.start_date, 'YYYY'),
    'end_year', to_char(r.end_date, 'YYYY'),
    'is_current', r.is_current
  ) ORDER BY r.sort_order), '[]'::jsonb)
  INTO v_roles
  FROM public.employment_records r
  LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
  WHERE r.profile_id = p_profile_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'kind', a.kind,
    'company_name', a.company_name,
    'title', a.title,
    'year', a.year,
    'experience', CASE WHEN a.kind = 'campus_ambassador' THEN a.description ELSE NULL END,
    'event_name', a.event_name,
    'position', a.position,
    'organizer', a.organizer,
    'details', CASE WHEN a.kind = 'competition' THEN a.description ELSE NULL END
  ) ORDER BY a.created_at), '[]'::jsonb)
  INTO v_achievements
  FROM public.achievements a
  WHERE a.profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile.id,
    'slug', v_profile.public_slug,
    'student_id', v_student,
    'full_name', v_profile.full_name,
    'phone', v_profile.phone_local,
    'email', v_profile.contact_email,
    'headline', v_profile.headline,
    'bio', v_profile.bio,
    'district', v_profile.district,
    'division', v_profile.division,
    'upazila', v_profile.upazila,
    'profile_photo_path', v_profile.profile_photo_path,
    'batch_id', v_profile.batch_id,
    'batch_name', v_batch.display_name,
    'graduation_year', v_profile.graduation_year,
    'contact_visible', v_profile.contact_visible,
    'linkedin_url', (SELECT url FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'linkedin' LIMIT 1),
    'facebook_url', (SELECT url FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'facebook' LIMIT 1),
    'employment', v_roles,
    'achievements', v_achievements
  );
END;
$function$
;

-- 4. Owner toggle ----------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_contact_visibility(p_profile_id UUID, p_phone TEXT, p_visible BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT := public.normalize_phone_number(p_phone);
BEGIN
  IF v_phone IS NULL OR p_profile_id IS NULL OR p_visible IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  UPDATE public.alumni_profiles
  SET contact_visible = p_visible,
      updated_at = now()
  WHERE id = p_profile_id
    AND phone_local = v_phone;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  RETURN public.profile_payload(p_profile_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.set_contact_visibility(UUID, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_contact_visibility(UUID, TEXT, BOOLEAN) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Migration 042: Remove the contact sharing switch (undoes 041)
-- Approved members see every published profile's phone number and email
-- again, with no per-member opt-out.
-- 1. directory_profile_rows and profile_payload go back to their pre-041
--    versions (no contact_visible).
-- 2. set_contact_visibility is dropped.
-- 3. alumni_profiles.contact_visible is dropped.
-- Safe to re-run.
-- ==============================================================================

-- 1. Functions without the flag --------------------------------------------------------

CREATE OR REPLACE FUNCTION public.directory_profile_rows(p_include_contact boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'public_uid', p.public_uid,
    'contact_email', CASE WHEN p_include_contact THEN p.contact_email END,
    'phone_local', CASE WHEN p_include_contact THEN p.phone_local END,
    'full_name', p.full_name,
    'preferred_name', p.preferred_name,
    'program_id', p.program_id,
    'batch_id', p.batch_id,
    'profile_photo_path', p.profile_photo_path,
    'bio', p.bio,
    'headline', p.headline,
    'division', p.division,
    'district', p.district,
    'upazila', p.upazila,
    'union_name', p.union_name,
    'academic_status', p.academic_status,
    'career_status', p.career_status,
    'profile_state', p.profile_state,
    'publication_status', p.publication_status,
    'verification_status', p.verification_status,
    'source_type', p.source_type,
    'published_at', p.published_at,
    'created_at', p.created_at,
    'updated_at', p.updated_at,
    'batch', (
      SELECT jsonb_build_object(
        'id', b.id, 'code', b.code, 'batch_number', b.batch_number,
        'display_name', b.display_name, 'admission_year', b.admission_year,
        'graduation_year', b.graduation_year, 'is_active', b.is_active,
        'program', (SELECT jsonb_build_object('name', ap.name, 'slug', ap.slug)
                    FROM public.academic_programs ap WHERE ap.id = b.program_id)
      )
      FROM public.batches b WHERE b.id = p.batch_id
    ),
    'employment', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'profile_id', r.profile_id, 'company_id', r.company_id, 'job_role_id', r.job_role_id,
        'custom_company_name', r.custom_company_name, 'custom_job_title', r.custom_job_title,
        'location_text', r.location_text, 'start_date', r.start_date, 'end_date', r.end_date,
        'is_current', r.is_current, 'description', r.description,
        'employment_type', (SELECT t.slug FROM public.employment_types t WHERE t.id = r.employment_type_id),
        'company', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug,
                                              'website_url', c.website_url, 'logo_path', c.logo_path)
                    FROM public.companies c WHERE c.id = r.company_id),
        'job_role', (SELECT jsonb_build_object('id', jr.id, 'name', jr.name, 'slug', jr.slug)
                     FROM public.job_roles jr WHERE jr.id = r.job_role_id AND jr.is_active)
      ) ORDER BY r.sort_order, r.created_at), '[]'::jsonb)
      FROM public.employment_records r WHERE r.profile_id = p.id
    ),
    'education', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'profile_id', e.profile_id, 'custom_institution_name', e.custom_institution_name,
        'degree', e.degree, 'field_of_study', e.field_of_study,
        'start_year', e.start_year, 'end_year', e.end_year, 'description', e.description
      ) ORDER BY e.sort_order, e.created_at), '[]'::jsonb)
      FROM public.education_history e WHERE e.profile_id = p.id
    ),
    'socials', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'profile_id', s.profile_id, 'platform', s.platform, 'url', s.url, 'label', s.label
      ) ORDER BY s.sort_order), '[]'::jsonb)
      FROM public.profile_social_links s WHERE s.profile_id = p.id
    ),
    'activities', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'profile_id', a.profile_id, 'custom_activity_name', a.custom_activity_name,
        'role_title', a.role_title, 'start_date', a.start_date, 'end_date', a.end_date,
        'is_current', a.is_current, 'description', a.description
      ) ORDER BY a.created_at), '[]'::jsonb)
      FROM public.alumni_activities a WHERE a.profile_id = p.id
    ),
    'achievements', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', ac.id, 'kind', ac.kind, 'title', ac.title, 'event_name', ac.event_name,
        'position', ac.position, 'organizer', ac.organizer, 'company_name', ac.company_name,
        'year', ac.year, 'description', ac.description
      ) ORDER BY ac.created_at), '[]'::jsonb)
      FROM public.achievements ac WHERE ac.profile_id = p.id
    )
  ) ORDER BY p.created_at DESC), '[]'::jsonb)
  FROM public.alumni_profiles p
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';
$function$
;

REVOKE ALL ON FUNCTION public.directory_profile_rows(BOOLEAN) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.profile_payload(p_profile_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student TEXT;
  v_roles JSONB;
  v_achievements JSONB;
BEGIN
  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = v_profile.batch_id;
  SELECT student_id INTO v_student
  FROM public.student_id_registry
  WHERE id = v_profile.student_id_registry_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'organization_name', r.custom_company_name,
    'job_title', r.custom_job_title,
    'employment_type', replace(coalesce(t.slug, 'part-time'), '-', '_'),
    'start_year', to_char(r.start_date, 'YYYY'),
    'end_year', to_char(r.end_date, 'YYYY'),
    'is_current', r.is_current
  ) ORDER BY r.sort_order), '[]'::jsonb)
  INTO v_roles
  FROM public.employment_records r
  LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
  WHERE r.profile_id = p_profile_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'kind', a.kind,
    'company_name', a.company_name,
    'title', a.title,
    'year', a.year,
    'experience', CASE WHEN a.kind = 'campus_ambassador' THEN a.description ELSE NULL END,
    'event_name', a.event_name,
    'position', a.position,
    'organizer', a.organizer,
    'details', CASE WHEN a.kind = 'competition' THEN a.description ELSE NULL END
  ) ORDER BY a.created_at), '[]'::jsonb)
  INTO v_achievements
  FROM public.achievements a
  WHERE a.profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile.id,
    'slug', v_profile.public_slug,
    'student_id', v_student,
    'full_name', v_profile.full_name,
    'phone', v_profile.phone_local,
    'email', v_profile.contact_email,
    'headline', v_profile.headline,
    'bio', v_profile.bio,
    'district', v_profile.district,
    'division', v_profile.division,
    'upazila', v_profile.upazila,
    'profile_photo_path', v_profile.profile_photo_path,
    'batch_id', v_profile.batch_id,
    'batch_name', v_batch.display_name,
    'graduation_year', v_profile.graduation_year,
    'linkedin_url', (SELECT url FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'linkedin' LIMIT 1),
    'facebook_url', (SELECT url FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'facebook' LIMIT 1),
    'employment', v_roles,
    'achievements', v_achievements
  );
END;
$function$
;

-- 2. Switch RPC ------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.set_contact_visibility(UUID, TEXT, BOOLEAN);

-- 3. Column ----------------------------------------------------------------------------

ALTER TABLE public.alumni_profiles DROP COLUMN IF EXISTS contact_visible;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Guidebook: internship and campus ambassador programmes students can browse
-- at /guidebook, plus the shared playbook and research queue.
-- Public read for active rows; only admins write. A programme links to a
-- directory company by company_id, so its page can show the IBA alumni there.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.guidebook_programmes (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    kind TEXT NOT NULL DEFAULT 'internship' CHECK (kind IN ('internship', 'campus_ambassador')),
    company_name TEXT NOT NULL,
    company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
    org_type TEXT,
    industry TEXT,
    programme TEXT NOT NULL,
    flagship BOOLEAN NOT NULL DEFAULT false,
    majors TEXT[] NOT NULL DEFAULT '{}',
    functions TEXT[] NOT NULL DEFAULT '{}',
    duration_months NUMERIC(4,1) CHECK (duration_months IS NULL OR duration_months > 0),
    duration_text TEXT,
    intakes TEXT[] NOT NULL DEFAULT '{}',
    last_deadline TEXT,
    work_setting TEXT NOT NULL DEFAULT 'Unknown' CHECK (work_setting IN ('HQ', 'Field', 'Plant', 'Mixed', 'Virtual', 'Unknown')),
    hq_location TEXT,
    work_locations TEXT[] NOT NULL DEFAULT '{}',
    stipend_bdt INTEGER CHECK (stipend_bdt IS NULL OR stipend_bdt >= 0),
    stipend_text TEXT,
    cgpa_min NUMERIC(3,2) CHECK (cgpa_min IS NULL OR (cgpa_min >= 0 AND cgpa_min <= 4)),
    eligibility TEXT,
    stages TEXT[] NOT NULL DEFAULT '{}',
    tips TEXT[] NOT NULL DEFAULT '{}',
    conversion TEXT,
    applicants TEXT,
    reviews TEXT[] NOT NULL DEFAULT '{}',
    sources TEXT[] NOT NULL DEFAULT '{}',
    verified BOOLEAN NOT NULL DEFAULT false,
    last_checked DATE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS guidebook_programmes_company_idx ON public.guidebook_programmes (company_id);
CREATE INDEX IF NOT EXISTS guidebook_programmes_kind_idx ON public.guidebook_programmes (kind, sort_order);

CREATE TABLE IF NOT EXISTS public.guidebook_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.guidebook_programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guidebook_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active guidebook programmes are readable" ON public.guidebook_programmes;
CREATE POLICY "Active guidebook programmes are readable" ON public.guidebook_programmes
    FOR SELECT USING (is_active = true OR public.is_admin_or_super());

DROP POLICY IF EXISTS "Admins manage guidebook programmes" ON public.guidebook_programmes;
CREATE POLICY "Admins manage guidebook programmes" ON public.guidebook_programmes
    FOR ALL TO authenticated
    USING (public.is_admin_or_super())
    WITH CHECK (public.is_admin_or_super());

DROP POLICY IF EXISTS "Guidebook settings are readable" ON public.guidebook_settings;
CREATE POLICY "Guidebook settings are readable" ON public.guidebook_settings
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage guidebook settings" ON public.guidebook_settings;
CREATE POLICY "Admins manage guidebook settings" ON public.guidebook_settings
    FOR ALL TO authenticated
    USING (public.is_admin_or_super())
    WITH CHECK (public.is_admin_or_super());

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.guidebook_programmes, public.guidebook_settings FROM anon;
GRANT SELECT ON public.guidebook_programmes, public.guidebook_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.guidebook_programmes, public.guidebook_settings TO authenticated;

-- ==============================================================================
-- Migration 044
-- ==============================================================================
-- Admin accounts with section-level access.
--
-- The super admin creates admin accounts (email + password) from /superadmin.
-- Each admin signs in at /admin and sees only the sections they were given.
-- The server enforces the same sections: every admin RPC checks
-- has_admin_access(<sections>) instead of the old any-admin check.
--
-- Account creation itself runs in the manage-admin Edge Function, because
-- creating an auth user needs the service-role key. That function calls
-- admin_register_admin / admin_remove_admin below as the signed-in super
-- admin, so the role rows and audit entries are written here.

-- ---------------------------------------------------------------------------
-- 1. Access table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admin_access (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  full_access BOOLEAN NOT NULL DEFAULT false,
  permissions TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT admin_access_known_sections CHECK (
    permissions <@ ARRAY['dashboard','people','companies','catalog','batches','submissions','roster','activities','database']::TEXT[]
  )
);

ALTER TABLE public.admin_access ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read their own access" ON public.admin_access;
CREATE POLICY "Admins read their own access"
  ON public.admin_access
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_super_admin());

REVOKE ALL ON public.admin_access FROM anon, authenticated;
GRANT SELECT ON public.admin_access TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. Role checks
-- ---------------------------------------------------------------------------

-- An 'admin' role only counts while its admin_access row is active, so a
-- disabled admin loses every admin read policy at once.
CREATE OR REPLACE FUNCTION public.is_admin_or_super()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles r
    WHERE r.user_id = auth.uid()
      AND (
        r.role = 'super_admin'
        OR (
          r.role = 'admin'
          AND EXISTS (
            SELECT 1 FROM public.admin_access a
            WHERE a.user_id = r.user_id AND a.is_active
          )
        )
      )
  );
$fn$;

-- True for the super admin, and for an active admin with full access or with
-- any of the given sections.
CREATE OR REPLACE FUNCTION public.has_admin_access(p_sections TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1
    FROM public.user_roles r
    JOIN public.admin_access a ON a.user_id = r.user_id
    WHERE r.user_id = auth.uid()
      AND r.role = 'admin'
      AND a.is_active
      AND (a.full_access OR a.permissions && p_sections)
  );
$fn$;

REVOKE ALL ON FUNCTION public.has_admin_access(TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_admin_access(TEXT[]) TO authenticated;

-- What the signed-in user may open in the admin area.
CREATE OR REPLACE FUNCTION public.current_admin_access()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT CASE
    WHEN r.role = 'super_admin' THEN jsonb_build_object(
      'role', 'super_admin',
      'display_name', '',
      'full_access', true,
      'permissions', '[]'::jsonb,
      'is_active', true
    )
    WHEN r.role = 'admin' AND a.user_id IS NOT NULL THEN jsonb_build_object(
      'role', 'admin',
      'display_name', a.display_name,
      'full_access', a.full_access,
      'permissions', to_jsonb(a.permissions),
      'is_active', a.is_active
    )
    ELSE NULL
  END
  FROM public.user_roles r
  LEFT JOIN public.admin_access a ON a.user_id = r.user_id
  WHERE r.user_id = auth.uid()
  LIMIT 1;
$fn$;

REVOKE ALL ON FUNCTION public.current_admin_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_admin_access() TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Section checks on existing admin RPCs
-- ---------------------------------------------------------------------------
-- Rewrites the role check inside each function to has_admin_access(...).
-- Functions that were super-admin only (batches, student IDs) become open to
-- admins given that section.

DO $do$
DECLARE
  v_map CONSTANT JSONB := $map$
  {
    "admin_list_profiles": ["people"],
    "admin_save_profile": ["people"],
    "admin_delete_profile_signup": ["people"],
    "admin_profile_payload": ["people","submissions"],
    "admin_set_profile_photo": ["people","submissions"],
    "admin_pending_updates": ["dashboard","submissions"],
    "admin_list_submissions": ["submissions"],
    "admin_decide_submission": ["submissions"],
    "admin_delete_submission": ["submissions"],
    "create_company_for_submission": ["submissions","companies"],
    "admin_company_requests": ["dashboard","companies","submissions"],
    "admin_dismiss_company_request": ["companies","submissions"],
    "save_directory_company": ["companies","submissions"],
    "delete_directory_company": ["companies"],
    "save_directory_industry": ["catalog","companies"],
    "delete_directory_industry": ["catalog"],
    "save_directory_job_role": ["catalog","companies","submissions"],
    "delete_directory_job_role": ["catalog"],
    "upsert_batch": ["batches"],
    "preview_student_id_import": ["batches","roster"],
    "commit_student_id_import": ["batches","roster"],
    "delete_registry_student": ["batches","roster"],
    "update_registry_student": ["batches","roster"],
    "reset_student_id_claim": ["roster"],
    "list_activity_log": ["activities"]
  }
  $map$::JSONB;
  v_name TEXT;
  v_sections TEXT;
  v_fn RECORD;
  v_def TEXT;
  v_new TEXT;
BEGIN
  FOR v_name IN SELECT jsonb_object_keys(v_map) LOOP
    SELECT string_agg(quote_literal(s), ',')
      INTO v_sections
      FROM jsonb_array_elements_text(v_map -> v_name) s;

    FOR v_fn IN
      SELECT p.oid
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = v_name AND p.prokind = 'f'
    LOOP
      v_def := pg_get_functiondef(v_fn.oid);
      v_new := regexp_replace(
        v_def,
        '(public\.)?is_(admin_or_super|super_admin)\(\)',
        format('public.has_admin_access(ARRAY[%s]::TEXT[])', v_sections),
        'g'
      );
      IF v_new = v_def THEN
        RAISE EXCEPTION 'No role check found in %', v_name;
      END IF;
      EXECUTE v_new;
    END LOOP;
  END LOOP;
END;
$do$;

-- Roster screens read these tables directly.
DROP POLICY IF EXISTS "Super admins read student imports" ON public.student_id_imports;
DROP POLICY IF EXISTS "Admins read student imports" ON public.student_id_imports;
CREATE POLICY "Admins read student imports"
  ON public.student_id_imports
  FOR SELECT
  TO authenticated
  USING (public.has_admin_access(ARRAY['batches','roster']::TEXT[]));

DROP POLICY IF EXISTS "Super admins read claim attempts" ON public.student_id_claim_attempts;
DROP POLICY IF EXISTS "Admins read claim attempts" ON public.student_id_claim_attempts;
CREATE POLICY "Admins read claim attempts"
  ON public.student_id_claim_attempts
  FOR SELECT
  TO authenticated
  USING (public.has_admin_access(ARRAY['roster']::TEXT[]));

-- ---------------------------------------------------------------------------
-- 4. Admin management (super admin only)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_clean_permissions(p_permissions TEXT[])
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT coalesce(array_agg(DISTINCT s ORDER BY s), '{}')
  FROM unnest(coalesce(p_permissions, '{}')) s
  WHERE s = ANY (ARRAY['dashboard','people','companies','catalog','batches','submissions','roster','activities','database']);
$fn$;

CREATE OR REPLACE FUNCTION public.admin_list_admins()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(row_data) ORDER BY row_data.created_at DESC)
    FROM (
      SELECT
        a.user_id,
        u.email,
        a.display_name,
        a.full_access,
        a.permissions,
        a.is_active,
        a.created_at,
        a.updated_at,
        u.last_sign_in_at
      FROM public.admin_access a
      JOIN public.user_roles r ON r.user_id = a.user_id AND r.role = 'admin'
      JOIN auth.users u ON u.id = a.user_id
    ) row_data
  ), '[]'::jsonb);
END;
$fn$;

-- Called by the manage-admin Edge Function right after it creates the auth user.
CREATE OR REPLACE FUNCTION public.admin_register_admin(
  p_user_id UUID,
  p_display_name TEXT,
  p_full_access BOOLEAN,
  p_permissions TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_perms TEXT[] := public.admin_clean_permissions(p_permissions);
  v_row public.admin_access;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Account not found';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'This account already has a role';
  END IF;
  IF NOT coalesce(p_full_access, false) AND cardinality(v_perms) = 0 THEN
    RAISE EXCEPTION 'Choose at least one section, or give full access';
  END IF;

  INSERT INTO public.user_roles (user_id, role, granted_by)
  VALUES (p_user_id, 'admin', auth.uid());

  INSERT INTO public.admin_access (user_id, display_name, full_access, permissions, created_by)
  VALUES (p_user_id, left(btrim(coalesce(p_display_name, '')), 120), coalesce(p_full_access, false), v_perms, auth.uid())
  RETURNING * INTO v_row;

  PERFORM public.write_audit_log(
    'ADMIN_CREATED', 'admin_access', p_user_id, NULL, NULL, NULL,
    jsonb_build_object('display_name', v_row.display_name, 'full_access', v_row.full_access, 'permissions', v_row.permissions)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_update_admin(
  p_user_id UUID,
  p_display_name TEXT,
  p_full_access BOOLEAN,
  p_permissions TEXT[],
  p_is_active BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_perms TEXT[] := public.admin_clean_permissions(p_permissions);
  v_before public.admin_access;
  v_after public.admin_access;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
  END IF;

  SELECT a.* INTO v_before
  FROM public.admin_access a
  JOIN public.user_roles r ON r.user_id = a.user_id AND r.role = 'admin'
  WHERE a.user_id = p_user_id
  FOR UPDATE OF a;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;
  IF NOT coalesce(p_full_access, false) AND cardinality(v_perms) = 0 THEN
    RAISE EXCEPTION 'Choose at least one section, or give full access';
  END IF;

  UPDATE public.admin_access
  SET display_name = left(btrim(coalesce(p_display_name, '')), 120),
      full_access = coalesce(p_full_access, false),
      permissions = v_perms,
      is_active = coalesce(p_is_active, true),
      updated_at = now()
  WHERE user_id = p_user_id
  RETURNING * INTO v_after;

  PERFORM public.write_audit_log(
    'ADMIN_UPDATED', 'admin_access', p_user_id, NULL, NULL,
    jsonb_build_object('display_name', v_before.display_name, 'full_access', v_before.full_access, 'permissions', v_before.permissions, 'is_active', v_before.is_active),
    jsonb_build_object('display_name', v_after.display_name, 'full_access', v_after.full_access, 'permissions', v_after.permissions, 'is_active', v_after.is_active)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

-- Removes the admin role. The Edge Function then deletes the auth account.
CREATE OR REPLACE FUNCTION public.admin_remove_admin(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_before public.admin_access;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
  END IF;

  SELECT a.* INTO v_before
  FROM public.admin_access a
  JOIN public.user_roles r ON r.user_id = a.user_id AND r.role = 'admin'
  WHERE a.user_id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  DELETE FROM public.admin_access WHERE user_id = p_user_id;
  DELETE FROM public.user_roles WHERE user_id = p_user_id AND role = 'admin';

  PERFORM public.write_audit_log(
    'ADMIN_REMOVED', 'admin_access', p_user_id, NULL, NULL,
    jsonb_build_object('display_name', v_before.display_name, 'full_access', v_before.full_access, 'permissions', v_before.permissions),
    NULL
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

-- Lets the Edge Function confirm a target is a removable admin before it
-- touches the auth account (never the super admin or an alumni account).
CREATE OR REPLACE FUNCTION public.admin_is_managed_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.is_super_admin() AND EXISTS (
    SELECT 1 FROM public.user_roles r
    JOIN public.admin_access a ON a.user_id = r.user_id
    WHERE r.user_id = p_user_id AND r.role = 'admin'
  );
$fn$;

REVOKE ALL ON FUNCTION public.admin_clean_permissions(TEXT[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_list_admins() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_register_admin(UUID, TEXT, BOOLEAN, TEXT[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_update_admin(UUID, TEXT, BOOLEAN, TEXT[], BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_remove_admin(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_is_managed_admin(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_clean_permissions(TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_admins() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_register_admin(UUID, TEXT, BOOLEAN, TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_admin(UUID, TEXT, BOOLEAN, TEXT[], BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_is_managed_admin(UUID) TO authenticated;

-- Ends every session of an admin after a password reset. Service role only:
-- the manage-admin Edge Function calls it once the new password is set.
CREATE OR REPLACE FUNCTION public.admin_end_sessions(p_user_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  DELETE FROM auth.sessions
  WHERE user_id = p_user_id
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id AND role = 'admin');
$fn$;

REVOKE ALL ON FUNCTION public.admin_end_sessions(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_end_sessions(UUID) TO service_role;

-- ==============================================================================
-- Migration 045
-- ==============================================================================
-- Activity log polish for admin accounts.
--
-- 1. Admin account entries (ADMIN_CREATED / UPDATED / REMOVED) now store the
--    admin's email, so the log still names them after the login is deleted.
-- 2. Admin sign-ins are logged as ADMIN_SIGNED_IN, with the panel used.

-- What the log keeps about an admin account. Email is read now, while the
-- auth account still exists.
CREATE OR REPLACE FUNCTION public.admin_audit_payload(p_row public.admin_access)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'email', (SELECT u.email FROM auth.users u WHERE u.id = p_row.user_id),
    'display_name', p_row.display_name,
    'full_access', p_row.full_access,
    'permissions', to_jsonb(p_row.permissions),
    'is_active', p_row.is_active
  );
$fn$;

REVOKE ALL ON FUNCTION public.admin_audit_payload(public.admin_access) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_register_admin(
  p_user_id UUID,
  p_display_name TEXT,
  p_full_access BOOLEAN,
  p_permissions TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_perms TEXT[] := public.admin_clean_permissions(p_permissions);
  v_row public.admin_access;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Account not found';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'This account already has a role';
  END IF;
  IF NOT coalesce(p_full_access, false) AND cardinality(v_perms) = 0 THEN
    RAISE EXCEPTION 'Choose at least one section, or give full access';
  END IF;

  INSERT INTO public.user_roles (user_id, role, granted_by)
  VALUES (p_user_id, 'admin', auth.uid());

  INSERT INTO public.admin_access (user_id, display_name, full_access, permissions, created_by)
  VALUES (p_user_id, left(btrim(coalesce(p_display_name, '')), 120), coalesce(p_full_access, false), v_perms, auth.uid())
  RETURNING * INTO v_row;

  PERFORM public.write_audit_log(
    'ADMIN_CREATED', 'admin_access', p_user_id, NULL, NULL, NULL,
    public.admin_audit_payload(v_row)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;


CREATE OR REPLACE FUNCTION public.admin_update_admin(
  p_user_id UUID,
  p_display_name TEXT,
  p_full_access BOOLEAN,
  p_permissions TEXT[],
  p_is_active BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_perms TEXT[] := public.admin_clean_permissions(p_permissions);
  v_before public.admin_access;
  v_after public.admin_access;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
  END IF;

  SELECT a.* INTO v_before
  FROM public.admin_access a
  JOIN public.user_roles r ON r.user_id = a.user_id AND r.role = 'admin'
  WHERE a.user_id = p_user_id
  FOR UPDATE OF a;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;
  IF NOT coalesce(p_full_access, false) AND cardinality(v_perms) = 0 THEN
    RAISE EXCEPTION 'Choose at least one section, or give full access';
  END IF;

  UPDATE public.admin_access
  SET display_name = left(btrim(coalesce(p_display_name, '')), 120),
      full_access = coalesce(p_full_access, false),
      permissions = v_perms,
      is_active = coalesce(p_is_active, true),
      updated_at = now()
  WHERE user_id = p_user_id
  RETURNING * INTO v_after;

  PERFORM public.write_audit_log(
    'ADMIN_UPDATED', 'admin_access', p_user_id, NULL, NULL,
    public.admin_audit_payload(v_before),
    public.admin_audit_payload(v_after)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;


CREATE OR REPLACE FUNCTION public.admin_remove_admin(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_before public.admin_access;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
  END IF;

  SELECT a.* INTO v_before
  FROM public.admin_access a
  JOIN public.user_roles r ON r.user_id = a.user_id AND r.role = 'admin'
  WHERE a.user_id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  DELETE FROM public.admin_access WHERE user_id = p_user_id;
  DELETE FROM public.user_roles WHERE user_id = p_user_id AND role = 'admin';

  PERFORM public.write_audit_log(
    'ADMIN_REMOVED', 'admin_access', p_user_id, NULL, NULL,
    public.admin_audit_payload(v_before),
    NULL
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;


-- Called by the admin panel right after a successful sign-in.
CREATE OR REPLACE FUNCTION public.record_admin_sign_in(p_panel TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can record a sign-in';
  END IF;

  PERFORM public.write_audit_log(
    'ADMIN_SIGNED_IN', 'admin_session', auth.uid(), NULL, NULL, NULL,
    jsonb_build_object(
      'email', (SELECT u.email FROM auth.users u WHERE u.id = auth.uid()),
      'panel', CASE WHEN p_panel = 'super' THEN '/superadmin' ELSE '/admin' END
    )
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

REVOKE ALL ON FUNCTION public.record_admin_sign_in(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_admin_sign_in(TEXT) TO authenticated;

-- ==============================================================================
-- Migration 046
-- ==============================================================================
-- Student sign-in with an email code (OTP) and a password.
--
-- Before: student ID + phone number was the password, and the phone number was
-- sent with every save / member RPC.
--
-- Now:
--   * Existing accounts: student ID -> email code -> set a password. After that,
--     student ID + password. "Forgot password" is the same email-code route.
--   * New accounts: the last sign-up step emails a code; the code plus a chosen
--     password create the account. The profile is live at once, without the
--     verified badge. An admin verifying the ID (approving the submission) sets
--     verification_status = 'admin_verified', which shows the badge and opens the
--     members-only pages.
--   * Every RPC that used the phone number as a credential takes a server-issued
--     session token instead. Only a hash of the token is stored.
--
-- Codes are emailed by the send-otp-email edge function, which is the only
-- caller of issue_auth_otp / invalidate_auth_otp (service role).

-- ---------------------------------------------------------------- tables

CREATE TABLE IF NOT EXISTS public.student_credentials (
  registry_id UUID PRIMARY KEY REFERENCES public.student_id_registry(id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL,
  password_set_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.auth_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose TEXT NOT NULL CHECK (purpose IN ('login', 'signup')),
  student_id TEXT NOT NULL,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_otps_lookup_idx ON public.auth_otps (purpose, student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.student_sessions (
  token_hash TEXT PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS student_sessions_profile_idx ON public.student_sessions (profile_id);

-- Reachable only through the SECURITY DEFINER functions below.
ALTER TABLE public.student_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_credentials, public.auth_otps, public.student_sessions FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------- helpers

CREATE OR REPLACE FUNCTION public.auth_normalize_student_id(p_student_id TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
$fn$;

CREATE OR REPLACE FUNCTION public.auth_hash_token(p_token TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$fn$;

/** The profile a live session token belongs to, or NULL. */
CREATE OR REPLACE FUNCTION public.auth_session_profile(p_token TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT s.profile_id
  FROM public.student_sessions s
  JOIN public.student_id_registry r
    ON r.claimed_profile_id = s.profile_id AND r.claim_status = 'claimed'
  WHERE s.token_hash = public.auth_hash_token(p_token)
    AND s.expires_at > now();
$fn$;

/** Opens a session for a profile and returns the raw token (shown once). */
CREATE OR REPLACE FUNCTION public.auth_issue_session(p_profile_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_token TEXT := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
BEGIN
  DELETE FROM public.student_sessions WHERE profile_id = p_profile_id AND expires_at < now();
  -- Keep the 9 newest, so the new one makes 10.
  DELETE FROM public.student_sessions
  WHERE profile_id = p_profile_id
    AND token_hash NOT IN (
      SELECT token_hash FROM public.student_sessions
      WHERE profile_id = p_profile_id ORDER BY created_at DESC LIMIT 9
    );
  INSERT INTO public.student_sessions (token_hash, profile_id, expires_at)
  VALUES (public.auth_hash_token(v_token), p_profile_id, now() + interval '30 days');
  RETURN v_token;
END;
$fn$;

/** The profile payload the browser stores, plus its token and verification state. */
CREATE OR REPLACE FUNCTION public.auth_payload(p_profile_id UUID, p_token TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.profile_payload(p_profile_id) || jsonb_build_object(
    'session_token', p_token,
    'verification_status', (SELECT verification_status FROM public.alumni_profiles WHERE id = p_profile_id)
  );
$fn$;

/**
 * Checks the newest unused code for a student. A wrong guess counts against the
 * code (5 guesses), so this never raises: a raise would roll the count back.
 */
CREATE OR REPLACE FUNCTION public.auth_check_otp(
  p_purpose TEXT, p_student_id TEXT, p_code TEXT, p_email TEXT, p_consume BOOLEAN
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v public.auth_otps%ROWTYPE;
BEGIN
  SELECT * INTO v
  FROM public.auth_otps
  WHERE purpose = p_purpose AND student_id = p_student_id AND used_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;
  IF NOT FOUND OR v.expires_at < now() THEN
    RETURN 'expired';
  END IF;
  IF v.attempts >= 5 THEN
    RETURN 'too_many_attempts';
  END IF;
  IF p_email IS NOT NULL AND v.email <> p_email THEN
    RETURN 'email_changed';
  END IF;
  IF encode(sha256(convert_to(btrim(coalesce(p_code, '')) || v.id::text, 'UTF8')), 'hex') <> v.code_hash THEN
    UPDATE public.auth_otps SET attempts = attempts + 1 WHERE id = v.id;
    RETURN 'wrong_code';
  END IF;
  IF p_consume THEN
    UPDATE public.auth_otps SET used_at = now() WHERE id = v.id;
  END IF;
  RETURN 'ok';
END;
$fn$;

CREATE OR REPLACE FUNCTION public.auth_password_problem(p_password TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT CASE
    WHEN p_password IS NULL OR char_length(p_password) < 8 THEN 'Use at least 8 characters.'
    WHEN octet_length(p_password) > 72 THEN 'Use at most 72 characters.'
    ELSE NULL
  END;
$fn$;

CREATE OR REPLACE FUNCTION public.auth_store_password(p_registry_id UUID, p_password TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  INSERT INTO public.student_credentials (registry_id, password_hash)
  VALUES (p_registry_id, extensions.crypt(p_password, extensions.gen_salt('bf', 10)))
  ON CONFLICT (registry_id) DO UPDATE
  SET password_hash = excluded.password_hash,
      password_set_at = now(),
      failed_attempts = 0,
      locked_until = NULL;
$fn$;

-- ------------------------------------------------- service role: email codes

/**
 * Creates a code and hands it to the edge function that emails it. The code
 * never goes back to the browser. 60 seconds between codes, 5 per hour.
 */
CREATE OR REPLACE FUNCTION public.issue_auth_otp(p_purpose TEXT, p_student_id TEXT, p_email TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_reg public.student_id_registry%ROWTYPE;
  v_email TEXT;
  v_name TEXT;
  v_last TIMESTAMPTZ;
  v_recent INTEGER;
  v_id UUID := gen_random_uuid();
  v_code TEXT;
  v_rnd BYTEA;
BEGIN
  IF p_purpose NOT IN ('login', 'signup') OR v_sid IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_sid;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF p_purpose = 'login' THEN
    IF v_reg.claimed_profile_id IS NULL OR v_reg.claim_status <> 'claimed' THEN
      RETURN jsonb_build_object('status', 'not_registered');
    END IF;
    SELECT contact_email, full_name INTO v_email, v_name
    FROM public.alumni_profiles WHERE id = v_reg.claimed_profile_id;
    v_email := public.normalize_email(v_email);
    IF v_email IS NULL THEN
      RETURN jsonb_build_object('status', 'no_email');
    END IF;
  ELSE
    IF v_reg.claimed_profile_id IS NOT NULL THEN
      RETURN jsonb_build_object('status', 'already_used');
    END IF;
    v_email := public.normalize_email(p_email);
    IF v_email IS NULL THEN
      RETURN jsonb_build_object('status', 'invalid_email');
    END IF;
    v_name := v_reg.official_name;
  END IF;

  SELECT max(created_at) INTO v_last
  FROM public.auth_otps WHERE purpose = p_purpose AND student_id = v_sid;
  IF v_last IS NOT NULL AND v_last > now() - interval '60 seconds' THEN
    RETURN jsonb_build_object(
      'status', 'wait',
      'retry_after', greatest(1, ceil(extract(epoch FROM (v_last + interval '60 seconds' - now())))::integer)
    );
  END IF;
  SELECT count(*) INTO v_recent
  FROM public.auth_otps
  WHERE purpose = p_purpose AND student_id = v_sid AND created_at > now() - interval '1 hour';
  IF v_recent >= 5 THEN
    RETURN jsonb_build_object('status', 'too_many');
  END IF;

  DELETE FROM public.auth_otps WHERE created_at < now() - interval '1 day';
  UPDATE public.auth_otps SET used_at = now()
  WHERE purpose = p_purpose AND student_id = v_sid AND used_at IS NULL;

  v_rnd := extensions.gen_random_bytes(4);
  v_code := lpad((
    (get_byte(v_rnd, 0)::bigint * 16777216
     + get_byte(v_rnd, 1)::bigint * 65536
     + get_byte(v_rnd, 2)::bigint * 256
     + get_byte(v_rnd, 3)::bigint) % 1000000
  )::text, 6, '0');

  INSERT INTO public.auth_otps (id, purpose, student_id, email, code_hash, expires_at)
  VALUES (
    v_id, p_purpose, v_sid, v_email,
    encode(sha256(convert_to(v_code || v_id::text, 'UTF8')), 'hex'),
    now() + interval '10 minutes'
  );

  RETURN jsonb_build_object(
    'status', 'ok', 'otp_id', v_id, 'code', v_code, 'email', v_email, 'name', coalesce(v_name, '')
  );
END;
$fn$;

/** The email could not be sent: the code must not stay usable or count toward the limit. */
CREATE OR REPLACE FUNCTION public.invalidate_auth_otp(p_otp_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  DELETE FROM public.auth_otps WHERE id = p_otp_id;
$fn$;

-- ------------------------------------------------------------ sign in (anon)

/** What the login form should ask for next. */
CREATE OR REPLACE FUNCTION public.auth_login_state(p_student_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_reg public.student_id_registry%ROWTYPE;
BEGIN
  IF v_sid IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;
  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_sid;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;
  IF v_reg.claimed_profile_id IS NULL OR v_reg.claim_status <> 'claimed' THEN
    RETURN jsonb_build_object('status', 'not_registered');
  END IF;
  IF EXISTS (SELECT 1 FROM public.student_credentials WHERE registry_id = v_reg.id) THEN
    RETURN jsonb_build_object('status', 'has_password');
  END IF;
  RETURN jsonb_build_object('status', 'needs_otp');
END;
$fn$;

CREATE OR REPLACE FUNCTION public.auth_login_password(p_student_id TEXT, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_reg public.student_id_registry%ROWTYPE;
  v_cred public.student_credentials%ROWTYPE;
BEGIN
  IF v_sid IS NULL OR coalesce(p_password, '') = '' THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid');
  END IF;
  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = v_sid AND claim_status = 'claimed' AND claimed_profile_id IS NOT NULL;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid');
  END IF;
  SELECT * INTO v_cred FROM public.student_credentials WHERE registry_id = v_reg.id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'password_not_set');
  END IF;
  IF v_cred.locked_until IS NOT NULL AND v_cred.locked_until > now() THEN
    RETURN jsonb_build_object(
      'success', false, 'status', 'locked',
      'retry_minutes', greatest(1, ceil(extract(epoch FROM (v_cred.locked_until - now())) / 60)::integer)
    );
  END IF;

  IF v_cred.password_hash = extensions.crypt(p_password, v_cred.password_hash) THEN
    UPDATE public.student_credentials SET failed_attempts = 0, locked_until = NULL WHERE registry_id = v_reg.id;
    RETURN public.auth_payload(v_reg.claimed_profile_id, public.auth_issue_session(v_reg.claimed_profile_id))
      || jsonb_build_object('success', true);
  END IF;

  IF v_cred.failed_attempts + 1 >= 5 THEN
    UPDATE public.student_credentials
    SET failed_attempts = 0, locked_until = now() + interval '15 minutes'
    WHERE registry_id = v_reg.id;
    RETURN jsonb_build_object('success', false, 'status', 'locked', 'retry_minutes', 15);
  END IF;
  UPDATE public.student_credentials SET failed_attempts = failed_attempts + 1 WHERE registry_id = v_reg.id;
  RETURN jsonb_build_object('success', false, 'status', 'invalid');
END;
$fn$;

/** Step "paste the code": checks it without using it up. */
CREATE OR REPLACE FUNCTION public.auth_check_login_otp(p_student_id TEXT, p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_status TEXT;
BEGIN
  IF v_sid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'expired');
  END IF;
  v_status := public.auth_check_otp('login', v_sid, p_code, NULL, false);
  RETURN jsonb_build_object('success', v_status = 'ok', 'status', v_status);
END;
$fn$;

/** Step "set a password": the code is used up, the password replaces any old one. */
CREATE OR REPLACE FUNCTION public.auth_set_password_with_otp(p_student_id TEXT, p_code TEXT, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_reg public.student_id_registry%ROWTYPE;
  v_problem TEXT := public.auth_password_problem(p_password);
  v_status TEXT;
BEGIN
  IF v_sid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'expired');
  END IF;
  IF v_problem IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'weak_password', 'message', v_problem);
  END IF;
  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = v_sid AND claim_status = 'claimed' AND claimed_profile_id IS NOT NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'expired');
  END IF;

  v_status := public.auth_check_otp('login', v_sid, p_code, NULL, true);
  IF v_status <> 'ok' THEN
    RETURN jsonb_build_object('success', false, 'status', v_status);
  END IF;

  PERFORM public.auth_store_password(v_reg.id, p_password);
  -- A new password signs every other device out.
  DELETE FROM public.student_sessions WHERE profile_id = v_reg.claimed_profile_id;
  RETURN public.auth_payload(v_reg.claimed_profile_id, public.auth_issue_session(v_reg.claimed_profile_id))
    || jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.auth_logout(p_token TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  DELETE FROM public.student_sessions WHERE token_hash = public.auth_hash_token(p_token);
$fn$;

/** Re-reads the profile for a stored session; fails when the session is gone. */
CREATE OR REPLACE FUNCTION public.auth_session_refresh(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile_id UUID := public.auth_session_profile(p_token);
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  RETURN public.auth_payload(v_profile_id, p_token) || jsonb_build_object('success', true);
END;
$fn$;

-- ----------------------------------------------------------- sign up (anon)

DROP FUNCTION IF EXISTS public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB);

/**
 * Creates the account once the emailed code and a password check out. The
 * profile is published at once and stays unverified until an admin approves the
 * pending submission (admin_decide_submission), which sets the verified badge.
 */
CREATE OR REPLACE FUNCTION public.register_student_account(
  p_student_id TEXT,
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_code TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_student_id TEXT := public.auth_normalize_student_id(p_student_id);
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_email TEXT := public.normalize_email(p_email);
  v_year INTEGER := p_graduation_year;
  v_reg public.student_id_registry%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
  v_problem TEXT := public.auth_password_problem(p_password);
  v_status TEXT;
BEGIN
  IF v_student_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Enter a valid email address';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  IF v_problem IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'weak_password', 'message', v_problem);
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_used');
  END IF;

  v_status := public.auth_check_otp('signup', v_student_id, p_code, v_email, true);
  IF v_status <> 'ok' THEN
    RETURN jsonb_build_object('success', false, 'status', v_status);
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = v_reg.batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This roll is not attached to an active batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'student';
  END IF;
  v_slug := v_slug || '-' || substr(v_reg.id::text, 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    headline, bio, contact_email, phone_local, graduation_year,
    academic_status, career_status, profile_state, publication_status, verification_status,
    source_type, published_at
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''), v_email, v_phone,
    coalesce(v_year, v_batch.graduation_year),
    NULL, NULL, 'active', 'published', 'unverified',
    'student_onboarding', now()
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET official_name = coalesce(official_name, v_name),
      seed_phone = coalesce(seed_phone, v_phone),
      normalized_phone = v_phone,
      claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_reg.id AND claimed_profile_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;

  PERFORM public.auth_store_password(v_reg.id, p_password);
  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  -- The admin queue: approving this submission is "verify this student ID".
  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'student_onboarding', v_name, v_phone, 1, now()
  );

  RETURN public.auth_payload(v_profile_id, public.auth_issue_session(v_profile_id))
    || jsonb_build_object('success', true);
END;
$fn$;

-- --------------------------------- signed-in RPCs: token instead of phone

DROP FUNCTION IF EXISTS public.login_student_account(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.member_directory_profiles(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.set_profile_photo(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.replace_submitted_social_links(UUID, TEXT, TEXT, TEXT);

/** Members only: a live session whose profile an admin has verified. */
CREATE OR REPLACE FUNCTION public.member_directory_profiles(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile_id UUID := public.auth_session_profile(p_token);
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.alumni_profiles me
    WHERE me.id = v_profile_id
      AND me.profile_state = 'active'
      AND me.publication_status = 'published'
      AND me.verification_status = 'admin_verified'
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_member');
  END IF;
  RETURN jsonb_build_object('success', true, 'profiles', public.directory_profile_rows(true));
END;
$fn$;

CREATE OR REPLACE FUNCTION public.save_student_profile(
  p_token TEXT,
  p_full_name TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_district TEXT DEFAULT NULL,
  p_division TEXT DEFAULT NULL,
  p_upazila TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile_id UUID := public.auth_session_profile(p_token);
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_email TEXT := public.normalize_email(p_email);
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Enter a valid email address';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = v_email,
      division = coalesce(nullif(btrim(coalesce(p_division, '')), ''), division),
      district = coalesce(nullif(btrim(coalesce(p_district, '')), ''), district),
      upazila = coalesce(nullif(btrim(coalesce(p_upazila, '')), ''), upazila),
      academic_status = NULL,
      career_status = NULL,
      updated_at = now()
  WHERE id = v_profile_id;

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);
  RETURN public.auth_payload(v_profile_id, p_token) || jsonb_build_object('success', true);
END;
$fn$;

/** Writes a profile's photo path after the caller has been authorized. */
CREATE OR REPLACE FUNCTION public.auth_write_photo_path(p_profile_id UUID, p_path TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_path TEXT := btrim(coalesce(p_path, ''));
BEGIN
  IF left(v_path, 37) IS DISTINCT FROM p_profile_id::text || '/'
     OR v_path !~ '^[0-9a-f-]{36}/[0-9a-z-]{8,64}\.jpg$' THEN
    RAISE EXCEPTION 'Photo path is not valid';
  END IF;
  UPDATE public.alumni_profiles
  SET profile_photo_path = v_path, updated_at = now()
  WHERE id = p_profile_id;
END;
$fn$;

/** Writes a profile's LinkedIn / Facebook links after the caller has been authorized. */
CREATE OR REPLACE FUNCTION public.auth_write_social_links(p_profile_id UUID, p_linkedin TEXT, p_facebook TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_linkedin TEXT := nullif(btrim(coalesce(p_linkedin, '')), '');
  v_facebook TEXT := nullif(btrim(coalesce(p_facebook, '')), '');
BEGIN
  IF v_linkedin IS NOT NULL AND v_linkedin !~* '^https?://' THEN
    v_linkedin := 'https://' || v_linkedin;
  END IF;
  IF v_facebook IS NOT NULL AND v_facebook !~* '^https?://' THEN
    v_facebook := 'https://' || v_facebook;
  END IF;
  IF (v_linkedin IS NOT NULL AND (v_linkedin ~ '\s' OR char_length(v_linkedin) > 500))
     OR (v_facebook IS NOT NULL AND (v_facebook ~ '\s' OR char_length(v_facebook) > 500)) THEN
    RAISE EXCEPTION 'Enter a valid profile link';
  END IF;

  DELETE FROM public.profile_social_links
  WHERE profile_id = p_profile_id AND platform IN ('linkedin', 'facebook');

  IF v_linkedin IS NOT NULL THEN
    INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
    VALUES (p_profile_id, 'linkedin', v_linkedin, 'LinkedIn', 0);
  END IF;
  IF v_facebook IS NOT NULL THEN
    INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
    VALUES (p_profile_id, 'facebook', v_facebook, 'Facebook', 1);
  END IF;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.set_profile_photo(p_profile_id UUID, p_token TEXT, p_path TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF p_profile_id IS NULL OR public.auth_session_profile(p_token) IS DISTINCT FROM p_profile_id THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  PERFORM public.auth_write_photo_path(p_profile_id, p_path);
  RETURN public.auth_payload(p_profile_id, p_token) || jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.replace_submitted_social_links(
  p_profile_id UUID, p_token TEXT, p_linkedin TEXT, p_facebook TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF p_profile_id IS NULL OR public.auth_session_profile(p_token) IS DISTINCT FROM p_profile_id THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  PERFORM public.auth_write_social_links(p_profile_id, p_linkedin, p_facebook);
  RETURN jsonb_build_object('success', true);
END;
$fn$;

-- ------------------------------------------------------ admin verification

/** Approving a submission also verifies the student ID: the badge and members-only access. */
CREATE OR REPLACE FUNCTION public.admin_decide_submission(p_submission_id UUID, p_action TEXT, p_note TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_note TEXT := nullif(btrim(coalesce(p_note, '')), '');
  v_status TEXT;
BEGIN
  IF NOT public.has_admin_access(ARRAY['submissions']::TEXT[]) THEN
    RAISE EXCEPTION 'Only an Admin can review a submission';
  END IF;
  IF p_action NOT IN ('approved', 'rejected', 'returned_for_changes') THEN
    RAISE EXCEPTION 'Unsupported review action';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be reviewed';
  END IF;

  v_status := CASE p_action
    WHEN 'approved' THEN 'approved'
    WHEN 'rejected' THEN 'rejected'
    ELSE 'in_review'
  END;

  UPDATE public.submissions
  SET status = v_status,
      review_note = coalesce(v_note, 'Reviewed by admin'),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_submission_id;

  IF p_action = 'approved' AND v_sub.profile_id IS NOT NULL THEN
    UPDATE public.alumni_profiles
    SET publication_status = 'published',
        verification_status = 'admin_verified',
        published_by = auth.uid(),
        published_at = coalesce(published_at, now()),
        updated_at = now()
    WHERE id = v_sub.profile_id;
  ELSIF p_action = 'rejected' AND v_sub.profile_id IS NOT NULL THEN
    UPDATE public.alumni_profiles
    SET publication_status = 'rejected',
        updated_at = now()
    WHERE id = v_sub.profile_id;
  END IF;

  PERFORM public.write_audit_log(
    'SUBMISSION_REVIEWED', 'submissions', p_submission_id, v_sub.profile_id, p_submission_id,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', v_status, 'note', coalesce(v_note, 'Reviewed by admin'))
  );

  RETURN jsonb_build_object('success', true, 'status', v_status);
END;
$fn$;

-- Everyone published before this change was approved by an admin: they keep the
-- badge and members-only access.
UPDATE public.alumni_profiles
SET verification_status = 'admin_verified'
WHERE publication_status = 'published' AND verification_status <> 'admin_verified';

-- ---------------------------------------------------------------- grants

REVOKE ALL ON FUNCTION public.auth_normalize_student_id(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_hash_token(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_session_profile(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_issue_session(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_payload(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_check_otp(TEXT, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_password_problem(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_store_password(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_write_photo_path(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_write_social_links(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.issue_auth_otp(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.invalidate_auth_otp(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_auth_otp(TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.invalidate_auth_otp(UUID) TO service_role;

REVOKE ALL ON FUNCTION public.auth_login_state(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_login_password(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_check_login_otp(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_set_password_with_otp(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_logout(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_session_refresh(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.member_directory_profiles(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_student_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_profile_photo(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.auth_login_state(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_login_password(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_check_login_otp(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_set_password_with_otp(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_logout(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_session_refresh(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_directory_profiles(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_student_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_profile_photo(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT, TEXT) TO anon, authenticated;

-- /join and /claim both create the account through register_student_account now
-- (emailed code + password). submit_alumni_profile claimed a roll with only a phone
-- number, so it is closed to the public.
REVOKE ALL ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- Migration 047
-- ==============================================================================
-- Admins can add and manage their own admins.
--
-- An admin may create an admin with at most the access they have: a
-- full-access admin can give anything; any other admin can give only sections
-- they have themselves. An admin can edit, re-key, turn off and delete only
-- the admins they created. The Super Admin still manages every admin.
--
-- The manage-admin Edge Function now accepts any active admin as caller and
-- relies on these checks.

-- ---------------------------------------------------------------------------
-- Checks
-- ---------------------------------------------------------------------------

-- Whether the caller may give this access to another admin.
CREATE OR REPLACE FUNCTION public.admin_can_grant(p_full_access BOOLEAN, p_permissions TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1
    FROM public.user_roles r
    JOIN public.admin_access a ON a.user_id = r.user_id
    WHERE r.user_id = auth.uid()
      AND r.role = 'admin'
      AND a.is_active
      AND (
        a.full_access
        OR (
          NOT coalesce(p_full_access, false)
          AND public.admin_clean_permissions(p_permissions) <@ a.permissions
        )
      )
  );
$fn$;

-- Whether the caller may change or remove this admin: the Super Admin for
-- any admin, an active admin only for admins they created.
CREATE OR REPLACE FUNCTION public.admin_can_manage(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_access t
    JOIN public.user_roles tr ON tr.user_id = t.user_id AND tr.role = 'admin'
    WHERE t.user_id = p_user_id
      AND (
        public.is_super_admin()
        OR (
          t.created_by = auth.uid()
          AND t.user_id <> auth.uid()
          AND public.is_admin_or_super()
        )
      )
  );
$fn$;

-- Kept for the Edge Function: now means "the caller may manage this admin".
CREATE OR REPLACE FUNCTION public.admin_is_managed_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.admin_can_manage(p_user_id);
$fn$;

-- ---------------------------------------------------------------------------
-- Management functions
-- ---------------------------------------------------------------------------

-- The Super Admin sees every admin; an admin sees the admins they created.
CREATE OR REPLACE FUNCTION public.admin_list_admins()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_super BOOLEAN := public.is_super_admin();
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can manage admins';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(row_data) ORDER BY row_data.created_at DESC)
    FROM (
      SELECT
        a.user_id,
        u.email,
        a.display_name,
        a.full_access,
        a.permissions,
        a.is_active,
        a.created_at,
        a.updated_at,
        u.last_sign_in_at,
        a.created_by,
        -- Only the Super Admin is told who added each admin.
        CASE WHEN v_super THEN cu.email END AS created_by_email,
        CASE WHEN v_super THEN ca.display_name END AS created_by_name
      FROM public.admin_access a
      JOIN public.user_roles r ON r.user_id = a.user_id AND r.role = 'admin'
      JOIN auth.users u ON u.id = a.user_id
      LEFT JOIN auth.users cu ON cu.id = a.created_by
      LEFT JOIN public.admin_access ca ON ca.user_id = a.created_by
      WHERE v_super OR (a.created_by = auth.uid() AND a.user_id <> auth.uid())
    ) row_data
  ), '[]'::jsonb);
END;
$fn$;

-- Called by the manage-admin Edge Function right after it creates the auth user.
CREATE OR REPLACE FUNCTION public.admin_register_admin(
  p_user_id UUID,
  p_display_name TEXT,
  p_full_access BOOLEAN,
  p_permissions TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_perms TEXT[] := public.admin_clean_permissions(p_permissions);
  v_row public.admin_access;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can manage admins';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Account not found';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'This account already has a role';
  END IF;
  IF NOT coalesce(p_full_access, false) AND cardinality(v_perms) = 0 THEN
    RAISE EXCEPTION 'Choose at least one section';
  END IF;
  IF NOT public.admin_can_grant(p_full_access, v_perms) THEN
    RAISE EXCEPTION 'You can only give sections you can open yourself';
  END IF;

  INSERT INTO public.user_roles (user_id, role, granted_by)
  VALUES (p_user_id, 'admin', auth.uid());

  INSERT INTO public.admin_access (user_id, display_name, full_access, permissions, created_by)
  VALUES (p_user_id, left(btrim(coalesce(p_display_name, '')), 120), coalesce(p_full_access, false), v_perms, auth.uid())
  RETURNING * INTO v_row;

  PERFORM public.write_audit_log(
    'ADMIN_CREATED', 'admin_access', p_user_id, NULL, NULL, NULL,
    public.admin_audit_payload(v_row)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_update_admin(
  p_user_id UUID,
  p_display_name TEXT,
  p_full_access BOOLEAN,
  p_permissions TEXT[],
  p_is_active BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_perms TEXT[] := public.admin_clean_permissions(p_permissions);
  v_before public.admin_access;
  v_after public.admin_access;
BEGIN
  IF NOT public.admin_can_manage(p_user_id) THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  SELECT a.* INTO v_before
  FROM public.admin_access a
  WHERE a.user_id = p_user_id
  FOR UPDATE;

  IF NOT coalesce(p_full_access, false) AND cardinality(v_perms) = 0 THEN
    RAISE EXCEPTION 'Choose at least one section';
  END IF;
  -- Unchanged access is allowed, so a name fix or turning an admin off still
  -- works after the caller's own access was narrowed.
  IF NOT (
    (coalesce(p_full_access, false) = v_before.full_access AND v_perms = v_before.permissions)
    OR public.admin_can_grant(p_full_access, v_perms)
  ) THEN
    RAISE EXCEPTION 'You can only give sections you can open yourself';
  END IF;

  UPDATE public.admin_access
  SET display_name = left(btrim(coalesce(p_display_name, '')), 120),
      full_access = coalesce(p_full_access, false),
      permissions = v_perms,
      is_active = coalesce(p_is_active, true),
      updated_at = now()
  WHERE user_id = p_user_id
  RETURNING * INTO v_after;

  PERFORM public.write_audit_log(
    'ADMIN_UPDATED', 'admin_access', p_user_id, NULL, NULL,
    public.admin_audit_payload(v_before),
    public.admin_audit_payload(v_after)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

-- Removes the admin role. The Edge Function then deletes the auth account.
-- Admins this admin had created stay, and the Super Admin keeps managing them.
CREATE OR REPLACE FUNCTION public.admin_remove_admin(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_before public.admin_access;
BEGIN
  IF NOT public.admin_can_manage(p_user_id) THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  SELECT a.* INTO v_before FROM public.admin_access a WHERE a.user_id = p_user_id;

  UPDATE public.admin_access SET created_by = NULL WHERE created_by = p_user_id;
  DELETE FROM public.admin_access WHERE user_id = p_user_id;
  DELETE FROM public.user_roles WHERE user_id = p_user_id AND role = 'admin';

  PERFORM public.write_audit_log(
    'ADMIN_REMOVED', 'admin_access', p_user_id, NULL, NULL,
    public.admin_audit_payload(v_before),
    NULL
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_can_grant(BOOLEAN, TEXT[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_can_manage(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_can_grant(BOOLEAN, TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_can_manage(UUID) TO authenticated;

-- ==============================================================================
-- Migration 048
-- ==============================================================================
-- Main Super Admin, more Super Admins, and a private main account.
--
-- - The account that was the only Super Admin when this ran becomes the
--   main Super Admin (admin_owner). It is never listed, changed or removed
--   through the admin functions.
-- - Only the main Super Admin can make an admin a Super Admin, make a Super
--   Admin an admin again, or change or delete a Super Admin.
-- - Other Super Admins never see the main account: it is left out of the
--   admin list and "added by", and its activity is hidden in the activity
--   log unless the main Super Admin turns on show_activity. Even then its
--   email is left out.
-- - A Super Admin other than the main one can be turned off like an admin.

-- ---------------------------------------------------------------------------
-- 1. Main Super Admin
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admin_owner (
  singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  -- Whether other admins see the main Super Admin's entries in Activities.
  show_activity BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_owner ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_owner FROM anon, authenticated;

DO $do$
DECLARE
  v_count INTEGER;
BEGIN
  IF EXISTS (SELECT 1 FROM public.admin_owner) THEN
    RETURN;
  END IF;
  SELECT count(*) INTO v_count FROM public.user_roles WHERE role = 'super_admin';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one Super Admin to make the main one, found %', v_count;
  END IF;
  INSERT INTO public.admin_owner (user_id)
  SELECT user_id FROM public.user_roles WHERE role = 'super_admin';
END;
$do$;

CREATE OR REPLACE FUNCTION public.admin_owner_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT user_id FROM public.admin_owner LIMIT 1;
$fn$;

CREATE OR REPLACE FUNCTION public.is_main_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT auth.uid() IS NOT NULL AND auth.uid() = public.admin_owner_id();
$fn$;

-- ---------------------------------------------------------------------------
-- 2. Role checks: a Super Admin other than the main one needs an active
--    admin_access row, so turning one off works like turning off an admin.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles r
    WHERE r.user_id = auth.uid()
      AND r.role = 'super_admin'
      AND (
        r.user_id = public.admin_owner_id()
        OR EXISTS (SELECT 1 FROM public.admin_access a WHERE a.user_id = r.user_id AND a.is_active)
      )
  );
$fn$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1
    FROM public.user_roles r
    JOIN public.admin_access a ON a.user_id = r.user_id
    WHERE r.user_id = auth.uid() AND r.role = 'admin' AND a.is_active
  );
$fn$;

CREATE OR REPLACE FUNCTION public.current_admin_access()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT CASE
    WHEN r.role = 'super_admin' AND r.user_id = o.user_id THEN jsonb_build_object(
      'role', 'super_admin',
      'display_name', '',
      'full_access', true,
      'permissions', '[]'::jsonb,
      'is_active', true,
      'is_main', true,
      'show_activity', o.show_activity
    )
    WHEN r.role = 'super_admin' AND a.user_id IS NOT NULL THEN jsonb_build_object(
      'role', 'super_admin',
      'display_name', a.display_name,
      'full_access', true,
      'permissions', '[]'::jsonb,
      'is_active', a.is_active,
      'is_main', false
    )
    WHEN r.role = 'admin' AND a.user_id IS NOT NULL THEN jsonb_build_object(
      'role', 'admin',
      'display_name', a.display_name,
      'full_access', a.full_access,
      'permissions', to_jsonb(a.permissions),
      'is_active', a.is_active,
      'is_main', false
    )
    ELSE NULL
  END
  FROM public.user_roles r
  LEFT JOIN public.admin_access a ON a.user_id = r.user_id
  LEFT JOIN public.admin_owner o ON true
  WHERE r.user_id = auth.uid()
  LIMIT 1;
$fn$;

-- ---------------------------------------------------------------------------
-- 3. Who may manage whom
-- ---------------------------------------------------------------------------

-- Main Super Admin: every admin and Super Admin except itself.
-- Other Super Admins: admins only.
-- Admins: only admins they created.
CREATE OR REPLACE FUNCTION public.admin_can_manage(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_access t
    JOIN public.user_roles tr ON tr.user_id = t.user_id AND tr.role IN ('admin', 'super_admin')
    WHERE t.user_id = p_user_id
      AND t.user_id <> auth.uid()
      AND t.user_id IS DISTINCT FROM public.admin_owner_id()
      AND (
        public.is_main_super_admin()
        OR (public.is_super_admin() AND tr.role = 'admin')
        OR (
          tr.role = 'admin'
          AND t.created_by = auth.uid()
          AND public.is_admin_or_super()
        )
      )
  );
$fn$;

CREATE OR REPLACE FUNCTION public.admin_audit_payload(p_row public.admin_access)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'email', (SELECT u.email FROM auth.users u WHERE u.id = p_row.user_id),
    'display_name', p_row.display_name,
    'role', (SELECT r.role FROM public.user_roles r WHERE r.user_id = p_row.user_id),
    'full_access', p_row.full_access,
    'permissions', to_jsonb(p_row.permissions),
    'is_active', p_row.is_active
  );
$fn$;

-- Super Admins see every admin and Super Admin except the main one; admins
-- see the admins they created. can_manage says which rows the caller may change.
CREATE OR REPLACE FUNCTION public.admin_list_admins()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_super BOOLEAN := public.is_super_admin();
  v_main BOOLEAN := public.is_main_super_admin();
  v_owner UUID := public.admin_owner_id();
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can manage admins';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(row_data) ORDER BY row_data.role DESC, row_data.created_at DESC)
    FROM (
      SELECT
        a.user_id,
        u.email,
        r.role,
        a.display_name,
        a.full_access,
        a.permissions,
        a.is_active,
        a.created_at,
        a.updated_at,
        u.last_sign_in_at,
        public.admin_can_manage(a.user_id) AS can_manage,
        -- Only Super Admins are told who added each admin, and only the main
        -- Super Admin is told when it was the main account.
        CASE WHEN v_super AND (v_main OR a.created_by IS DISTINCT FROM v_owner) THEN cu.email END AS created_by_email,
        CASE WHEN v_super AND (v_main OR a.created_by IS DISTINCT FROM v_owner) THEN ca.display_name END AS created_by_name
      FROM public.admin_access a
      JOIN public.user_roles r ON r.user_id = a.user_id AND r.role IN ('admin', 'super_admin')
      JOIN auth.users u ON u.id = a.user_id
      LEFT JOIN auth.users cu ON cu.id = a.created_by
      LEFT JOIN public.admin_access ca ON ca.user_id = a.created_by
      WHERE a.user_id IS DISTINCT FROM v_owner
        AND a.user_id <> auth.uid()
        AND (
          v_super
          OR (r.role = 'admin' AND a.created_by = auth.uid())
        )
    ) row_data
  ), '[]'::jsonb);
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 4. Changing roles (main Super Admin only)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_set_role(p_user_id UUID, p_role TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_before public.admin_access;
  v_old_role TEXT;
BEGIN
  IF NOT public.is_main_super_admin() THEN
    RAISE EXCEPTION 'Only the main Super Admin can change roles';
  END IF;
  IF p_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Unknown role';
  END IF;
  IF NOT public.admin_can_manage(p_user_id) THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  SELECT role INTO v_old_role FROM public.user_roles WHERE user_id = p_user_id FOR UPDATE;
  IF v_old_role = p_role THEN
    RETURN jsonb_build_object('success', true);
  END IF;

  SELECT a.* INTO v_before FROM public.admin_access a WHERE a.user_id = p_user_id;
  UPDATE public.user_roles SET role = p_role WHERE user_id = p_user_id;
  UPDATE public.admin_access SET updated_at = now() WHERE user_id = p_user_id;

  PERFORM public.write_audit_log(
    CASE WHEN p_role = 'super_admin' THEN 'ADMIN_PROMOTED' ELSE 'ADMIN_DEMOTED' END,
    'admin_access', p_user_id, NULL, NULL,
    public.admin_audit_payload(v_before) || jsonb_build_object('role', v_old_role),
    public.admin_audit_payload(v_before) || jsonb_build_object('role', p_role)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

-- Removes the admin or Super Admin role. The Edge Function then deletes the
-- auth account. admin_can_manage keeps Super Admins to the main account.
CREATE OR REPLACE FUNCTION public.admin_remove_admin(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_before public.admin_access;
  v_payload JSONB;
BEGIN
  IF NOT public.admin_can_manage(p_user_id) THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  SELECT a.* INTO v_before FROM public.admin_access a WHERE a.user_id = p_user_id;
  v_payload := public.admin_audit_payload(v_before);

  UPDATE public.admin_access SET created_by = NULL WHERE created_by = p_user_id;
  DELETE FROM public.admin_access WHERE user_id = p_user_id;
  DELETE FROM public.user_roles WHERE user_id = p_user_id AND role IN ('admin', 'super_admin');

  PERFORM public.write_audit_log('ADMIN_REMOVED', 'admin_access', p_user_id, NULL, NULL, v_payload, NULL);

  RETURN jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_end_sessions(p_user_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  DELETE FROM auth.sessions
  WHERE user_id = p_user_id
    AND p_user_id IS DISTINCT FROM public.admin_owner_id()
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = p_user_id AND role IN ('admin', 'super_admin')
    );
$fn$;

REVOKE ALL ON FUNCTION public.admin_end_sessions(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_end_sessions(UUID) TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Activity log privacy for the main Super Admin
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_set_owner_activity_visible(p_visible BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_main_super_admin() THEN
    RAISE EXCEPTION 'Only the main Super Admin can change this';
  END IF;
  UPDATE public.admin_owner SET show_activity = coalesce(p_visible, false), updated_at = now();
  RETURN jsonb_build_object('success', true, 'show_activity', coalesce(p_visible, false));
END;
$fn$;

-- The main Super Admin sees everything. Everyone else does not see entries
-- made by or about the main account, unless show_activity is on; then they
-- see them without its email.
CREATE OR REPLACE FUNCTION public.list_activity_log(p_limit INTEGER DEFAULT 200)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_limit INTEGER := least(greatest(coalesce(p_limit, 200), 1), 300);
  v_main BOOLEAN := public.is_main_super_admin();
  v_owner UUID := public.admin_owner_id();
  v_show BOOLEAN := coalesce((SELECT show_activity FROM public.admin_owner LIMIT 1), false);
BEGIN
  IF NOT public.has_admin_access(ARRAY['activities']::TEXT[]) THEN
    RAISE EXCEPTION 'Only an Admin can read the activity log';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(entry) ORDER BY entry.created_at DESC)
    FROM (
      SELECT
        a.id,
        a.actor_user_id,
        a.actor_role,
        CASE WHEN NOT v_main AND a.actor_user_id = v_owner THEN NULL ELSE u.email END AS actor_email,
        a.action,
        a.entity_type,
        a.entity_id,
        a.profile_id,
        a.submission_id,
        CASE WHEN NOT v_main AND (a.actor_user_id = v_owner OR a.entity_id = v_owner)
          THEN a.before_data - 'email' ELSE a.before_data END AS before_data,
        CASE WHEN NOT v_main AND (a.actor_user_id = v_owner OR a.entity_id = v_owner)
          THEN a.after_data - 'email' ELSE a.after_data END AS after_data,
        a.source,
        a.metadata,
        a.created_at
      FROM public.audit_logs a
      LEFT JOIN auth.users u ON u.id = a.actor_user_id
      WHERE v_main
        OR v_show
        OR (
          a.actor_user_id IS DISTINCT FROM v_owner
          AND a.entity_id IS DISTINCT FROM v_owner
        )
      ORDER BY a.created_at DESC
      LIMIT v_limit
    ) entry
  ), '[]'::jsonb);
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_owner_id() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_main_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_role(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_owner_activity_visible(BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_main_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_role(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_owner_activity_visible(BOOLEAN) TO authenticated;
