# IBA University of Rajshahi Alumni Directory

## Master Implementation Specification for the Coding Agent

**Document status:** Implementation source of truth\
**Audience:** Coding agent, backend engineer, frontend engineer, QA
engineer\
**Product:** Private, approval-controlled alumni directory for IBA,
University of Rajshahi\
**Initial scale:** Approximately 1,000 profiles; design for growth\
**Preferred stack:** Next.js + TypeScript, Supabase (Postgres, Auth,
Storage), GitHub, Vercel\
**Primary rule:** Do not begin with UI polish. Build the data model,
authorization, approval workflow, audit trail, and tests first.

------------------------------------------------------------------------

# 0. Instructions to the coding agent

Treat this document as the product requirements document and
implementation contract. Implement the system end-to-end, not as a
mockup.

## 0.1 Required working style

1.  Inspect the repository before changing it. If it is empty, scaffold
    the application. If it already contains code, preserve useful work
    and explain any major restructuring.
2.  Create a `README.md`, `.env.example`, database migrations, seed
    data, tests, and deployment instructions.
3.  Use TypeScript in strict mode. Prefer small modules, explicit types,
    schema validation, and server-side authorization.
4.  Use Supabase migrations as the source of truth for database
    structure. Never rely on manually editing production tables.
5.  Never put Supabase service-role keys or other secrets in browser
    code, `NEXT_PUBLIC_*`, source control, logs, or generated client
    bundles.
6.  Do not rely on UI hiding alone for security. Enforce access through
    PostgreSQL Row Level Security (RLS), database constraints, and
    trusted server-side actions.
7.  Do not use display names as foreign keys. Canonical entities must be
    linked by UUID foreign keys.
8.  Preserve leading zeroes in student IDs and Bangladeshi phone
    numbers. Store student IDs as text, never numeric.
9.  All writes that approve submissions, claim a student ID, reset a
    claim, or change a user's role must be atomic and auditable.
10. Pending edits must not leak into the public/approved directory.
11. Implement useful empty, loading, validation, permission-denied, and
    error states. Never report success before the server confirms
    success.
12. Add automated tests for permissions and workflow invariants, not
    only rendering.
13. If a requirement is ambiguous or technically unsafe, implement the
    safest reasonable interpretation and document the decision. Do not
    silently invent a weaker security model.
14. Work in small, coherent milestones. At each milestone run lint,
    type-check, tests, and build. Fix failures before proceeding.
15. Do not mark a feature complete merely because its UI exists. It is
    complete only when persistence, authorization, validation, audit
    logging, and tests work.

## 0.2 Product principles

-   Approved data is the only data visible in the directory.
-   A profile is a durable person record, independent of whether that
    person has an account.
-   An account can be linked to an existing profile later; linking must
    not create a duplicate profile.
-   A profile may have many employment records, activities, education
    records, skills, certifications, social links, and achievements.
-   Companies, job roles, industries, batches, activity types, and other
    controlled values are canonical records.
-   Admin and Super Admin can resolve canonical values; non-admin
    suggestions require review.
-   The schema must support future additions without turning every
    attribute into an unstructured JSON blob.
-   Custom fields are for genuinely dynamic attributes only. Core
    directory fields remain relational and typed.
-   Admins may delete a pending submission from its Details workflow.
    They may also delete a company, sector, or job role through the
    directory admin functions when nothing still depends on that row.
    They cannot arbitrarily delete profiles, audit events, or claimed
    student ID records. Super Admin may delete an unclaimed roster
    student through `delete_registry_student`.
-   Super Admin is the only role that can grant Admin/Super Admin roles,
    manage batch master data, import student IDs, and reset student ID
    claims.
-   Audit history is append-only to normal application workflows.

## 0.3 Current system

This section records the database behavior after the 2026-10-10 SQL alignment. `supabase/migrations/003_sql_alignment.sql` is the alignment change. Later same-day migrations `004` through `010` adjust public directory reads, instant catalog writes, logo storage, sector/role deletion, unclaimed-student removal, and the activity log. `supabase/schema.sql` is the clean-install snapshot of that result. `supabase/governance.sql` is retired and is not a second copy.

-   The publishable key can read published directory rows: active academic programs, companies, industries, batches, and published profile, employment, education, activity, and social-link rows. The readable profile columns are the public allowlist in migration `004_restore_public_directory_read.sql`. Contact columns, student IDs, `job_roles`, and admin tables stay hidden from anonymous clients. `job_roles` is readable only after an Admin or Super Admin Supabase session exists. Writes still require that signed-in session.
-   `009_batch_students.sql` adds `delete_registry_student`. Super Admin only. An unclaimed registry row can be deleted. A claimed student must be reset first. Claim-event rows for that unclaimed student are removed with the registry row so the restrict foreign key does not block the delete. The function does not delete profiles, audit logs, or claimed students.
-   `010_activity_log.sql` is the activity log in section 4.14.
-   Ordinary users receive an allowlist of public profile columns. `contact_email`, `phone_local`, and student ID are not granted on `alumni_profiles`. Opted-in contact values are exposed only through `directory_shared_contacts`, and only when `share_contact_email` or `share_phone` is true on a published profile. Admins read private fields through `admin_read_profile`.
-   Phone numbers are stored as Bangladesh local `01XXXXXXXXX`. `+880` input is converted at the boundary. Other international numbers are rejected.
-   `claim_student_id` uses the signed-in user's confirmed auth email. It does not trust a client-supplied email. If the registry has no seed or secondary email, the claim returns `manual_verification_required` and does not claim the SID. A successful claim creates the profile as `pending_review`, links the account, and opens a `new_profile` submission with source `student_onboarding`. It does not set `published_by` or `published_at`.
-   `save_and_approve_submission` requires `expected_version`, writes the exact approved version onto `approval_events.submission_version_id`, and applies the snapshot to the profile and present related sections in one transaction. Employment rows need `company_id` and `job_role_id` unless a Super Admin records a canonical exception with a reason. The profile's `source_type` comes from the submission row. Publication happens only at the end of that transaction.
-   Student ID import is split into `preview_student_id_import` and `commit_student_id_import`. Preview writes an import batch only. Commit is a separate Super Admin action, revalidates, and is safe to repeat. There is no implicit BB6 default. Batches are resolved by `batch_id` or `(program_id, batch_number)`.
-   `reset_student_id_claim` is Super Admin only, requires a reason, revokes the active account link, unpublishes the profile, and keeps the profile row and the registry link so the same profile can be claimed again. Active account links are unique; revoked links are kept.
-   Suggestion resolution uses typed foreign keys (`resolved_company_id`, `resolved_job_role_id`, and the same pattern for industry, organization, activity, institution, skill, and certification) with a check that the populated key matches `entity_type`.
-   Claim events, submission versions, approval events, and role-change logs use `ON DELETE RESTRICT`. Pending-submission delete sets status `deleted` and does not remove those rows.
-   Production seed data contains the program, batches 1–11 without unverified admission or graduation years, industries, and job roles. It does not contain sample companies or sample student IDs. Companies are created in the admin app.
-   Realtime, when the publication exists, carries companies, industries, batches, and job roles. Profile and history tables are not added to it.

## 0.4 Directory admin updates, 2026-10-10

These decisions supersede earlier notes that sample companies stay seeded, that company writes wait for a manual sync, or that sectors and roles cannot be deleted from the admin app.

-   The publishable key can read the public directory. It cannot insert or update `companies`, `industries`, or `job_roles` directly. Those writes go through security-definer functions that require a signed-in Admin or Super Admin: `save_directory_company`, `delete_directory_company`, `save_directory_industry`, `delete_directory_industry`, `save_directory_job_role`, and `delete_directory_job_role`. Each successful change writes an audit log row.
-   The local Super Admin portal signs into Supabase as `jubayerahmad.c@gmail.com` before a catalog write. The browser still uses only the publishable key plus that session. There is no service-role key in the client.
-   Creating, editing, or deleting a company, sector, or role uploads immediately. The admin Database screen no longer has a "Push Datasets to Supabase" button, and `syncAllDataToSupabase` is removed.
-   The company list shown in the app is the Supabase `companies` table. The old local sample catalog (`INITIAL_ORGANIZATIONS` and the `iba_ru_organizations_v2` browser cache) is not merged into the directory. Company counts, the homepage marquee, and the companies page use that live list.
-   The ten sample employers that were seeded with ids `44444444-4444-4444-4444-000000000001` through `...0010` were removed from the live database by `006_company_logos_and_remove_seed_companies.sql`. `supabase/seed.sql` no longer inserts companies.
-   A company logo is an image file in the public Storage bucket `company-logos`. `companies.logo_path` stores the object name, such as `ubl.png`, not a base64 data URL. The app loads a logo only from the public object URL `storage/v1/object/public/company-logos/<object>`, built from that stored path. The bucket stays public so a known URL loads without a session. Anonymous clients have no SELECT policy on `storage.objects` for this bucket, so they cannot list every object. A public image load does not need that policy. Admin and Super Admin do have a SELECT policy, `Admins read company logos`, because Storage upload returns the inserted row and Postgres rejects the insert when the new row is not visible. They can also insert, update, and delete objects. The public client does not call Storage list on `company-logos`. `011_drop_company_logo_list_policy.sql` drops the old public SELECT policy `Public read company logos`. `012_admin_company_logo_read.sql` adds the admin SELECT. `006` and `schema.sql` keep that same split.
-   Admin **Sectors & Roles** manages `industries` (shown as sectors) and `job_roles`. Add and edit set name, slug, description, and `is_active`, then call the save functions above.
-   Delete is available on that same screen. Deleting a sector clears `companies.industry_id` for companies that used it, and is refused while a reference suggestion still points at the sector. Deleting a role is refused while an employment record or a reference suggestion still points at the role. Profiles, audit rows, and student ID records stay undeletable from this screen.

## 0.5 Company page and review queue, 2026-10-10

These decisions supersede any company-page mock that treats the directory as a social network, and any admin screen that ships with sample profile updates.

-   A company page is a directory record. It shows the company name, logo, sector, location, website, description, and the alumni who work there. It does not offer Follow, Following, or any other social subscription.
-   The logo tile shows only the logo image, scaled to the tile. If the image file itself contains a wordmark, that wordmark stays because it is part of the asset. Do not add a second company-name label inside or under the tile. The page heading is the company name. A missing logo uses the placeholder initial, still without a name caption in the tile.
-   The admin dashboard **Pending Updates** list is not seeded. `INITIAL_PROFILE_UPDATES` is removed. The list starts empty and shows "No pending profile updates at this time." A row appears only after someone submits a real profile update for review.

## 0.6 Directory presentation and access, 2026-10-10

These decisions supersede earlier notes that anonymous visitors see no directory data, that a batch is labeled a current batch, or that student ID records can never be removed.

-   The site renders the approved directory with the publishable key and no visitor login. That does not publish contact email, phone, student ID, or admin tables. Unpublished profiles stay hidden.
-   The project URL and publishable key ship in `src/lib/supabase.ts` so a fresh clone connects. `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` override them. The database URL stays in gitignored `.env.db`. The service-role key is never placed in frontend source or a `VITE_` variable. Retired browser keys `iba_supabase_url` and `iba_supabase_anon_key` are cleared and are not a credential store.
-   The Super Admin account email is `jubayerahmad.c@gmail.com`. Do not invent or display an `@iba-ru.ac.bd` address. That domain is not a mailbox for this project.
-   The homepage marquee title is "IBA ALUMNI WORK AT". It lists at most 15 live companies, ranked by how many alumni work there, then by name. The scroll starts at the center and loops, so the company with the fewest alumni in that list is followed by the company with the most. The marquee shows the logo and the company name.
-   `companies.headquarters` is one "City, Country" string. Saving a company does not append the country again when it is already present.
-   Super Admin batch management can create and edit a cohort, open its roster, add one student ID, upload a list of student IDs into that batch, and delete an unclaimed student. The only roster field is the student ID. Name, email, and phone stay empty until that student signs up. The upload uses `preview_student_id_import` and then `commit_student_id_import` for that batch. There is no separate hard-delete of a batch from this screen.
-   The Student IDs screen adds the same ID-only rows. Target Batch Code is a dropdown of existing batches. It is not a free-text code.

## 0.7 Public accounts, roster signup, and achievements, 2026-10-13

These decisions supersede the public email-code claim for students and alumni. `claim_student_id` remains the authenticated staff claim path. The public site uses the functions in `supabase/migrations/013_phone_login.sql` and `supabase/migrations/014_roster_signup_achievements.sql`.

-   A Super Admin roster upload creates the `student_id_registry` row. That row is a batch student with blank account fields. It is not an account yet.
-   Sign up asks for the student ID first. `lookup_student_roll` only reads. It does not write, and it does not count an attempt. The ID must be digits. Letters are stripped in the sign-up and log-in fields and rejected by the database. When the ID is not on the roster, the page says: "This student ID is not found. Send an Email to hi@jubayer.pro, attaching your student id, admit card and HSC registration number." The same sentence is shown if registration itself returns `not_found`.
-   The form opens only when that ID is on the roster, enabled, and `claimed_profile_id` is null. The batch shown is the roster batch. The Super Admin does not enter a name. The student types their own name on the sign-up form.
-   Finishing sign up calls `register_student_account`. That creates the profile, stores the phone used to log in, and sets `claim_status` to `claimed` with `claimed_profile_id`. A roll is used only when that account exists. A second sign-up for the same ID returns `already_used`.
-   Log in is `login_student_account`: student ID plus that phone. There is no email code. Edit Profile is shown only after that session exists and saves through `save_student_profile`.
-   Alumni is a hosted form, not an emailed link. `submit_alumni_profile` stores a pending profile. The visitor does not receive a sign-in.
-   Profiles from either path stay `pending_review` until an admin approves them. Batch name and graduation year are stored. The form does not ask for a graduated or current status.
-   Experience accepts full-time, part-time, internship, contract, and founder for students and alumni.
-   Achievements are rows on `achievements` with `kind` of `campus_ambassador` or `competition`. A known campus company locks the title: Grameenphone Campus Lead, Unilever SPARKS, Banglalink Aspire, Robi CampGem, BAT Xceed, bKash b-ACE, Reckitt ASCEND, Coca-Cola CCI CA, Marico IGNITE, Arla Foods Arla Stellar, Dabur Campus Star, Nestlé YOUth Influencer, Lotto Lotto Campus Icon. A company the person adds keeps an editable title. A competition stores event name, position (Champion, 1st Runner-up, 2nd Runner-up, Finalist, Semi-Finalist), organizer, year, and optional details.
-   `lookup_student_roll`, `register_student_account`, `login_student_account`, `save_student_profile`, and `submit_alumni_profile` are granted to `anon`. Anonymous clients do not get direct write access to `student_id_registry`, `alumni_profiles`, or `achievements`. Those writes happen inside the security-definer functions. Checked on the live database on 2026-10-13: a second lookup stays `available`, a letter ID is `not_found`, signup sets `claimed` and links the profile, login with that phone succeeds, and a known campus company stores its fixed title.
-   `supabase/schema.sql` includes the same profile columns, achievement columns, functions, and grants, so a clean install matches the live database. The versioned changes remain `013_phone_login.sql`, `014_roster_signup_achievements.sql`, `015_student_id_only_roster.sql`, and `016_company_requests_admin_edit.sql`. `015` accepts a roster row with a student ID and a batch, and stores a null name until sign-up.
-   Experience uses the same company search as achievements, including `Add '{typed name}'` when the name is not already listed. Inserting that name, in experience or in a campus-ambassador achievement, creates one pending company request and an audit entry `COMPANY_DATA_REQUESTED` that every admin can read. Repeating the same name does not create a second request.
-   An admin can list and edit every active profile at any time through `admin_list_profiles`, `admin_profile_payload`, and `admin_save_profile`, including profiles still pending review.

------------------------------------------------------------------------

# 1. Product scope

## 1.1 Core capabilities

1.  Authenticated directory with search and filters.
2.  Approved alumni profiles with rich professional and campus
    histories.
3.  Alumni self-service profile creation and editing.
4.  Viewer-submitted alumni data, without ownership of the submitted
    profile.
5.  Submission review queue for Admin and Super Admin.
6.  Details modal/page for full submission editing, Save & Approve, and
    Delete.
7.  Missing company/role/other canonical-value detection and resolution.
8.  Canonical company catalogue with logo upload and autocomplete.
9.  Independent job-role catalogue.
10. Student ID CSV import and secure student onboarding.
11. Batch master-data management by Super Admin.
12. Account-to-profile linking.
13. Role management by Super Admin.
14. Audit log and approval attribution.
15. Custom profile fields with definitions, types, options, and
    validation.
16. Responsive, accessible interface.
17. Published directory fields render without a visitor login. Contact
    details, student IDs, job roles, and admin data stay hidden from
    the publishable key.
18. Database backups/export and operational documentation.

## 1.2 Not in the first release unless explicitly requested

-   Showing unpublished or unapproved profiles to anonymous visitors.
-   Open self-registration that bypasses the student ID or
    invitation/onboarding policy.
-   Automated scraping of LinkedIn or other sites.
-   Direct public writes to canonical company/job-role tables.
-   Arbitrary deletion of approved profiles by Admin.
-   Messaging, job board, event ticketing, recommendation algorithms, or social actions such as following a company or an alumnus.
-   Multi-tenant support for unrelated institutions. Keep the schema
    extensible, but do not add multi-tenancy complexity without a real
    requirement.

------------------------------------------------------------------------

# 2. Technology and architecture

## 2.1 Stack

-   Next.js App Router
-   TypeScript with strict mode
-   React
-   Supabase Postgres
-   Supabase Auth
-   Supabase Storage
-   Supabase-generated database types
-   Zod (or an equivalent maintained schema validator)
-   A maintained form library if useful
-   A maintained table/grid component or accessible native components
-   GitHub for version control and pull requests
-   Vercel for application deployment
-   Supabase CLI for local development and migrations

Choose stable, mutually compatible package versions at implementation
time and commit the lockfile. Do not use deprecated APIs.

## 2.2 Logical architecture

``` text
Browser
  └── Next.js UI
       ├── Public-to-authenticated landing/login
       ├── Directory and profile views
       ├── Profile editor and submission portal
       ├── Admin review queue and Details workflow
       └── Super Admin management
             |
             v
       Next.js Server Actions / Route Handlers
       - authenticate session
       - validate input
       - authorize actor and target
       - execute transaction/RPC where atomicity matters
       - write audit events
             |
             v
       Supabase Postgres + RLS
       ├── approved profile data
       ├── pending submissions and versions
       ├── canonical reference data
       ├── student ID registry and claims
       ├── accounts/roles
       └── append-only audit trail
             |
             └── Supabase Storage
                  ├── profile photos
                  └── company logos
```

## 2.3 Environments

Maintain separate development, preview/staging, and production
environments where practical. Do not use real student personal data in
local seeds or automated tests.

Required environment variables should be documented in `.env.example`,
such as:

-   `NEXT_PUBLIC_SUPABASE_URL`
-   `NEXT_PUBLIC_SUPABASE_ANON_KEY`
-   `SUPABASE_SERVICE_ROLE_KEY` (server-only, never public)
-   Any deployment-specific URL or auth redirect configuration

Use Supabase Auth for credentials and sessions. Never implement custom
password storage.

------------------------------------------------------------------------

# 3. Application roles and permissions

Exactly four application roles are required:

-   `super_admin`
-   `admin`
-   `alumni`
-   `viewer`

A role is application authorization metadata. It is not the same thing
as whether a profile is approved or whether an account is linked to a
profile.

## 3.1 Permission matrix

  --------------------------------------------------------------------------------------------------
  Capability              Super Admin                  Admin               Alumni             Viewer
  -------------------- -------------- ---------------------- -------------------- ------------------
  View approved                   Yes                    Yes                  Yes                Yes
  directory                                                                       

  Create a profile                Yes                    Yes                  Yes                Yes
  submission                                                                      

  Submit data about               Yes                    Yes   Policy-controlled;                Yes
  another person                                                   own profile by 
                                                                          default 

  Edit own linked                 Yes                    Yes                  Yes         No, unless
  profile                                                                                 separately
                                                                                    linked/converted
                                                                                           to Alumni

  Create/edit any                 Yes                    Yes                   No                 No
  profile data                                                                    

  Approve/reject                  Yes                    Yes                   No                 No
  submissions                                                                     

  Edit every field in             Yes                    Yes                   No                 No
  a pending submission                                                            
  Details view                                                                    

  Delete a pending                Yes                    Yes                   No                 No
  submission from its                                                             
  Details workflow                                                                

  Delete arbitrary          Yes, with                     No                   No                 No
  profiles/reference        audit and                                             
  data                     safeguards                                             

  Create canonical                Yes                    Yes                   No                 No
  companies/roles                                                                 
  directly                                                                        

  Upload/manage                   Yes                    Yes                   No                 No
  company logos                                                                   

  Manage batch master             Yes                     No                   No                 No
  data                                                                            

  Import student ID               Yes                     No                   No                 No
  CSV                                                                             

  Reset/re-enable a               Yes                     No                   No                 No
  student ID claim                                                                

  Assign/revoke Admin             Yes                     No                   No                 No
  or Super Admin roles                                                            

  View audit history              Yes                Limited                   No                 No
                                        operational/approval                      
                                          history as granted                      

  Edit site-wide                  Yes   No unless explicitly                   No                 No
  settings                                         delegated                      
  --------------------------------------------------------------------------------------------------

**Important:** Admin's Delete button is narrowly scoped to deleting the
pending submission currently opened in the Details workflow. This must
not grant general delete permissions through other pages, API endpoints,
or direct database access. The approved directory is also readable with
the publishable key before any visitor login, limited to the columns and
tables in section 0.3. `job_roles` still requires a signed-in Admin or
Super Admin.

## 3.2 Role assignment

-   Bootstrap the first Super Admin using a documented, one-time setup
    procedure.
-   Only Super Admin can assign or revoke `admin` and `super_admin`.
-   Do not permit a user to promote themselves.
-   Protect against removing/demoting the last active Super Admin.
-   Record every role change in both the audit trail and a dedicated
    role-change record.
-   Do not trust a role value supplied by the browser. Resolve it from
    the database on the server.
-   If the application supports a separate `alumni` or `viewer` role
    assignment workflow, it must also be server-authorized and audited.

## 3.3 Account and profile are separate concepts

An authenticated account may exist without a linked alumni profile. An
alumni profile may exist before the person claims an account. Linking
must be an explicit, authorized, audited action.

------------------------------------------------------------------------

# 4. Data model

Use UUID primary keys for entities and foreign keys. Use `timestamptz`
for timestamps. Use `text` for student IDs and phone numbers. Use
constraints and indexes. Avoid cascading deletion of important history.

The table definitions below describe the required logical model. The
coding agent must implement concrete SQL migrations, appropriate
indexes, constraints, policies, and generated TypeScript types.

## 4.1 Accounts and authorization

### `user_roles`

-   `id uuid primary key`
-   `user_id uuid not null references auth.users(id)`
-   `role text not null check role in ('super_admin','admin','alumni','viewer')`
-   `granted_by uuid null references auth.users(id)`
-   `created_at timestamptz not null default now()`
-   Unique constraint on `user_id` if exactly one role per account is
    implemented.
-   If multiple roles are needed in the future, replace the single-role
    assumption deliberately; do not accidentally permit conflicting role
    precedence.

Recommended initial behavior: one active application role per account.
Enforce this consistently.

### `profile_accounts`

Connects a durable alumni profile to an authenticated account.

-   `id uuid primary key`
-   `profile_id uuid not null unique references alumni_profiles(id)`
-   `auth_user_id uuid not null unique references auth.users(id)`
-   `status text not null check status in ('active','revoked')`
-   `linked_by uuid null references auth.users(id)`
-   `linked_at timestamptz not null default now()`
-   `revoked_by uuid null references auth.users(id)`
-   `revoked_at timestamptz null`
-   `created_at`, `updated_at`

The unique constraints mean one active identity per profile and one
profile per account in the initial product. If later supporting multiple
account identities per person is necessary, migrate intentionally.

## 4.2 Academic programs and batches

### `academic_programs`

-   `id uuid primary key`
-   `name text not null`
-   `slug text not null unique`
-   `is_active boolean not null default true`
-   `created_at`, `updated_at`

Seed the relevant program as a normal row rather than hard-coding
program names throughout the application.

### `batches`

-   `id uuid primary key`
-   `program_id uuid not null references academic_programs(id)`
-   `batch_number integer not null`
-   `display_name text not null`
-   `admission_year integer null`
-   `graduation_year integer null`
-   `is_active boolean not null default true`
-   `created_by uuid null references auth.users(id)`
-   `updated_by uuid null references auth.users(id)`
-   `created_at`, `updated_at`
-   Unique `(program_id, batch_number)`

Only Super Admin can create or edit batches, through `upsert_batch`.
Do not hard-code batches 1--11 in business logic. Seed known batches as
migration/seed data. The batch screen can also add student IDs, one at
a time or one per line, and remove an unclaimed student. A claimed
student stays until the claim is reset.

A batch is a cohort in the alumni directory. Do not label a batch as a
"current batch." Student and alumni signup both choose a batch from one
searchable list of every batch. Academic status and career status stay
on the person, not on the batch name.

Do not derive a person's career status from their batch. Batch, academic
status, and career status are separate concepts.

## 4.3 Student ID import and onboarding

### `student_id_imports`

-   `id uuid primary key`
-   `file_name text not null`
-   `uploaded_by uuid not null references auth.users(id)`
-   `status text not null check status in ('preview','completed','completed_with_errors','failed','cancelled')`
-   `total_rows integer not null default 0`
-   `valid_rows integer not null default 0`
-   `inserted_rows integer not null default 0`
-   `updated_rows integer not null default 0`
-   `duplicate_rows integer not null default 0`
-   `invalid_rows integer not null default 0`
-   `error_report jsonb not null default '[]'`
-   `created_at timestamptz not null default now()`
-   `completed_at timestamptz null`
-   `batch_id uuid null`
-   `preview_payload jsonb null` — validated rows only; preview does not insert registry rows
-   `result_summary jsonb null`
-   `expires_at timestamptz null`

### `student_id_registry`

-   `id uuid primary key`
-   `student_id text not null unique`
-   `program_id uuid not null references academic_programs(id)`
-   `batch_id uuid not null references batches(id)`
-   `import_id uuid null references student_id_imports(id)`
-   `claim_status text not null default 'available' check claim_status in ('available','claimed','disabled')`
-   `claimed_profile_id uuid null references alumni_profiles(id)`
-   `claimed_auth_user_id uuid null references auth.users(id)`
-   `claimed_at timestamptz null`
-   `enabled boolean not null default true`
-   `admin_notes text null`
-   `created_by uuid null references auth.users(id)`
-   `updated_by uuid null references auth.users(id)`
-   `created_at`, `updated_at`

Requirements: - Treat `student_id` as text to preserve leading zeroes. -
Normalize whitespace but do not strip meaningful leading zeroes. -
Validate duplicates within the CSV and against the database before
import. - Import must have preview, row-level validation errors, a
summary, and explicit confirmation. - Super Admin can disable a SID,
correct associated data, and reset a claim. - A SID can be claimed by
only one current profile/account at a time. - Claiming must be
concurrency-safe, using a transaction and row lock or equivalent
database-enforced atomic operation. - Never allow the browser to set
`claim_status='claimed'` directly.

### `student_id_claim_events`

-   `id uuid primary key`
-   `student_id_registry_id uuid not null references student_id_registry(id)`
-   `event_type text not null check event_type in ('claim_started','claim_completed','claim_failed','claim_reset','disabled','enabled','corrected')`
-   `actor_user_id uuid null references auth.users(id)`
-   `related_profile_id uuid null references alumni_profiles(id)`
-   `related_auth_user_id uuid null references auth.users(id)`
-   `reason text null`
-   `metadata jsonb not null default '{}'`
-   `created_at timestamptz not null default now()`

This history is append-only through the app.

## 4.4 Alumni profiles

### `alumni_profiles`

This is the durable canonical record for a person.

-   `id uuid primary key`
-   `public_slug text not null unique`
-   `full_name text not null`
-   `preferred_name text null`
-   `program_id uuid not null references academic_programs(id)`
-   `batch_id uuid not null references batches(id)`
-   `student_id_registry_id uuid null unique references student_id_registry(id)`
-   `profile_photo_path text null`
-   `bio text null`
-   `district text null`
-   `upazila text null`
-   `union_name text null`
-   `contact_email text null`
-   `phone_local text null`
-   `academic_status text null` --- controlled values should be
    managed/validated, not inferred from batch.
-   `career_status text null` --- controlled values, independent of
    batch.
-   `profile_state text not null default 'active' check profile_state in ('active','archived','merged')`
-   `publication_status text not null default 'draft' check publication_status in ('draft','pending_review','published','rejected','archived')`
-   `verification_status text not null default 'unverified' check verification_status in ('unverified','student_id_verified','admin_verified')`
-   `source_type text not null check source_type in ('student_onboarding','alumni_self_submission','viewer_submission','admin_entry','super_admin_entry','import')`
-   `created_by uuid null references auth.users(id)`
-   `updated_by uuid null references auth.users(id)`
-   `created_at`, `updated_at`
-   `published_at timestamptz null`
-   `published_by uuid null references auth.users(id)`

Privacy requirements: - `publication_status='published'` means the
profile has an approved, visible version. - Do not expose drafts,
rejected profiles, pending submissions, private contact fields, SID
registry data, or internal notes in directory queries. - `share_contact_email` and `share_phone` default to false. Directory clients read public columns from `directory_profiles` or the column grant on `alumni_profiles`. Opted-in email and phone come from `directory_shared_contacts`. - Keep a
profile's last approved version visible while edits to it are pending.
Do not change its public fields until the new version is approved. - A
profile being published does not mean every field is public. - Never show student IDs in the directory.

## 4.5 Profile social links

### `profile_social_links`

-   `id uuid primary key`
-   `profile_id uuid not null references alumni_profiles(id)`
-   `platform text not null`
-   `url text not null`
-   `label text null`
-   `sort_order integer not null default 0`
-   `created_by uuid null references auth.users(id)`
-   `updated_by uuid null references auth.users(id)`
-   `created_at`, `updated_at`

Validate URLs, allow only supported protocols, and consider a unique
constraint on `(profile_id, platform, url)`.

## 4.6 Companies and canonical job roles

### `industries`

-   `id uuid primary key`
-   `name text not null`
-   `slug text not null unique`
-   `description text null`
-   `is_active boolean not null default true`
-   `created_by`, `updated_by` nullable references auth.users(id)
-   `created_at`, `updated_at`

### `companies`

-   `id uuid primary key`
-   `name text not null`
-   `normalized_name text not null unique`
-   `slug text not null unique`
-   `logo_path text null`
-   `website_url text null`
-   `industry_id uuid null references industries(id)`
-   `description text null`
-   `headquarters text null`
-   `is_active boolean not null default true`
-   `created_by uuid null references auth.users(id)`
-   `updated_by uuid null references auth.users(id)`
-   `created_at`, `updated_at`

Requirements: - Company values are canonical and managed by Admin/Super
Admin through `save_directory_company` and `delete_directory_company`.
The save happens when the admin form is submitted. - Store approved
company logos in the public `company-logos` bucket and keep only the
object path in `logo_path`. Serve each logo by its public object URL.
Do not add a SELECT policy that lets anonymous clients list the bucket.
Admin and Super Admin need a SELECT policy so logo upload can return
the new object. -
Normalize names consistently for duplicate detection, but preserve the
human-readable display name. - Do not silently merge similarly named
companies. Provide a duplicate review/merge workflow later if needed. -
Never link employment records by company name text. Use `company_id`. -
A non-admin's `Add '{typed_data}'` action creates a suggestion, not a
canonical company. - An Admin/Super Admin may create the canonical
company directly after validation.

### `job_roles`

Job roles are independent canonical entities, not nested under
companies.

-   `id uuid primary key`
-   `name text not null`
-   `normalized_name text not null unique`
-   `slug text not null unique`
-   `description text null`
-   `is_active boolean not null default true`
-   `created_by uuid null references auth.users(id)`
-   `updated_by uuid null references auth.users(id)`
-   `created_at`, `updated_at`

The same job role can be associated with employment records at many
companies. Never create a separate role record per company. Admin
creates, edits, and deletes sectors and roles from **Sectors & Roles**
through `save_directory_industry`, `delete_directory_industry`,
`save_directory_job_role`, and `delete_directory_job_role`.

### `job_functions`

-   `id uuid primary key`
-   `name text not null`
-   `slug text not null unique`
-   `is_active boolean not null default true`
-   `created_at`, `updated_at`

### `employment_types`

-   `id uuid primary key`
-   `name text not null`
-   `slug text not null unique`
-   `is_active boolean not null default true`
-   `created_at`, `updated_at`

Seed sensible initial values but make the catalogue manageable by
Admin/Super Admin. Job function and employment type are not substitutes
for the canonical job role.

## 4.7 Employment history

### `employment_records`

-   `id uuid primary key`
-   `profile_id uuid not null references alumni_profiles(id)`
-   `company_id uuid null references companies(id)`
-   `job_role_id uuid null references job_roles(id)`
-   `job_function_id uuid null references job_functions(id)`
-   `employment_type_id uuid null references employment_types(id)`
-   `custom_company_name text null` --- only for an unresolved
    submission; must not appear on approved public data unless
    explicitly supported as a special exception.
-   `custom_job_title text null` --- optional descriptive title
    alongside canonical role; never a substitute for a role FK when a
    canonical role exists.
-   `location_text text null`
-   `start_date date null`
-   `end_date date null`
-   `is_current boolean not null default false`
-   `description text null`
-   `sort_order integer not null default 0`
-   `created_by uuid null references auth.users(id)`
-   `updated_by uuid null references auth.users(id)`
-   `created_at`, `updated_at`

Validation: - `end_date` cannot be earlier than `start_date`. - If
`is_current=true`, `end_date` should be null. - On approved employment
records, require a canonical company and canonical job role unless an
explicitly designed exception is approved. - Missing canonical
company/role values must be highlighted and resolved before approval. -
A profile may have many employment records. Do not put a single company
or job role directly on `alumni_profiles` as the sole employment
representation.

The public profile shows that history as a timeline, in the same way a
professional profile lists each role with company, title, type, and
dates. Part-time work, internships, and campus ambassador appointments
are employment records when they are held at a company. After approval
they appear on that same company profile, with the role title and
employment type, alongside full-time roles. Campus clubs that are not a
company appointment stay in activities.

Anyone may suggest a role update for a published person. The suggestion
is an `employment_update` submission and stays pending. Admin or Super
Admin approval appends the role to that person's history and to the
company profile. It does not overwrite the profile before approval.

## 4.8 Activities, clubs, competitions, ambassador programs, volunteering

Use a general activity model to support many activity categories without
schema redesign.

### `activity_types`

-   `id uuid primary key`
-   `name text not null`
-   `slug text not null unique`
-   `is_active boolean not null default true`
-   `created_at`, `updated_at`

Seed examples: club, competition, campus ambassador, volunteering,
leadership, student organization, event, fellowship, other.

### `organizations`

-   `id uuid primary key`
-   `name text not null`
-   `normalized_name text not null unique`
-   `website_url text null`
-   `logo_path text null`
-   `description text null`
-   `is_active boolean not null default true`
-   `created_by`, `updated_by` nullable references auth.users(id)
-   `created_at`, `updated_at`

### `activities`

-   `id uuid primary key`
-   `activity_type_id uuid not null references activity_types(id)`
-   `name text not null`
-   `normalized_name text not null`
-   `organization_id uuid null references organizations(id)`
-   `description text null`
-   `website_url text null`
-   `is_active boolean not null default true`
-   `created_by`, `updated_by` nullable references auth.users(id)
-   `created_at`, `updated_at`
-   Add a deliberate uniqueness rule suitable for type + normalized
    name + organization. Do not use a fragile case-sensitive name-only
    rule.

### `alumni_activities`

-   `id uuid primary key`
-   `profile_id uuid not null references alumni_profiles(id)`
-   `activity_id uuid null references activities(id)`
-   `custom_activity_name text null`
-   `role_title text null`
-   `start_date date null`
-   `end_date date null`
-   `is_current boolean not null default false`
-   `description text null`
-   `created_by`, `updated_by` nullable references auth.users(id)
-   `created_at`, `updated_at`

Require either `activity_id` or a non-empty `custom_activity_name`
during a draft/submission. Approved rows should link to canonical
activity records unless a documented exception is accepted. Validate
dates and current status.

## 4.9 Education history

### `institutions`

-   `id uuid primary key`
-   `name text not null`
-   `normalized_name text not null unique`
-   `website_url text null`
-   `is_active boolean not null default true`
-   `created_at`, `updated_at`

### `education_history`

-   `id uuid primary key`
-   `profile_id uuid not null references alumni_profiles(id)`
-   `institution_id uuid null references institutions(id)`
-   `custom_institution_name text null`
-   `degree text null`
-   `field_of_study text null`
-   `start_year integer null`
-   `end_year integer null`
-   `description text null`
-   `sort_order integer not null default 0`
-   `created_by`, `updated_by` nullable references auth.users(id)
-   `created_at`, `updated_at`

Validate reasonable year ranges and ordering. Canonical institution
suggestions can use the same reference-suggestion workflow as companies.

## 4.10 Skills, certifications, achievements

### `skills`

-   `id uuid primary key`
-   `name text not null`
-   `normalized_name text not null unique`
-   `is_active boolean not null default true`
-   `created_at`, `updated_at`

### `alumni_skills`

-   `id uuid primary key`
-   `profile_id uuid not null references alumni_profiles(id)`
-   `skill_id uuid not null references skills(id)`
-   `proficiency text null`
-   `sort_order integer not null default 0`
-   `created_at`, `updated_at`
-   Unique `(profile_id, skill_id)`

### `certifications`

-   `id uuid primary key`
-   `name text not null`
-   `normalized_name text not null unique`
-   `issuer text null`
-   `is_active boolean not null default true`
-   `created_at`, `updated_at`

### `alumni_certifications`

-   `id uuid primary key`
-   `profile_id uuid not null references alumni_profiles(id)`
-   `certification_id uuid null references certifications(id)`
-   `custom_name text null`
-   `issuer text null`
-   `issue_date date null`
-   `expiry_date date null`
-   `credential_url text null`
-   `credential_id text null`
-   `created_at`, `updated_at`

### `achievements`

-   `id uuid primary key`
-   `profile_id uuid not null references alumni_profiles(id)`
-   `title text not null`
-   `issuer_or_organization text null`
-   `achievement_date date null`
-   `description text null`
-   `url text null`
-   `created_at`, `updated_at`

## 4.11 Custom fields

Use typed custom-field definitions only for attributes that
administrators may add without a deployment. Core identity, academic,
employment, activity, approval, and authentication data must remain
relational.

### `custom_field_definitions`

-   `id uuid primary key`
-   `entity_type text not null` (initially `alumni_profile`; extensible
    later)
-   `field_key text not null`
-   `label text not null`
-   `description text null`
-   `value_type text not null check value_type in ('text','long_text','integer','decimal','boolean','date','url','single_select','multi_select')`
-   `is_required boolean not null default false`
-   `is_public boolean not null default false`
-   `is_searchable boolean not null default false`
-   `is_active boolean not null default true`
-   `sort_order integer not null default 0`
-   `validation_rules jsonb not null default '{}'`
-   `created_by`, `updated_by` nullable references auth.users(id)
-   `created_at`, `updated_at`
-   Unique `(entity_type, field_key)`

### `custom_field_options`

-   `id uuid primary key`
-   `field_definition_id uuid not null references custom_field_definitions(id)`
-   `value text not null`
-   `label text not null`
-   `sort_order integer not null default 0`
-   `is_active boolean not null default true`
-   Unique `(field_definition_id, value)`

### `profile_field_values`

-   `id uuid primary key`
-   `profile_id uuid not null references alumni_profiles(id)`
-   `field_definition_id uuid not null references custom_field_definitions(id)`
-   `value_json jsonb not null`
-   `created_by`, `updated_by` nullable references auth.users(id)
-   `created_at`, `updated_at`
-   Unique `(profile_id, field_definition_id)`

Validate `value_json` against the field definition on the server. Do not
treat arbitrary JSON as trusted. Public queries must only return active
fields where `is_public=true`. Searchable custom fields need a
deliberately designed indexing strategy; do not promise arbitrary
full-text search across all JSON values.

## 4.12 Submissions and versioned approval

Use an explicit submission system. Do not directly overwrite published
profile data when a user submits an edit.

### `submissions`

-   `id uuid primary key`
-   `profile_id uuid null references alumni_profiles(id)` --- null for a
    new profile until created/linked by the workflow.
-   `submission_type text not null check submission_type in ('new_profile','profile_update','employment_update','activity_update','education_update','reference_suggestion','other')`
-   `status text not null default 'pending' check status in ('draft','pending','in_review','approved','rejected','deleted','withdrawn')`
-   `submitted_by uuid null references auth.users(id)`
-   `submitted_as_role text null`
-   `source_type text not null check source_type in ('student_onboarding','alumni_self_submission','viewer_submission','admin_entry','super_admin_entry','import')`
-   `summary text null`
-   `current_version integer not null default 1`
-   `reviewed_by uuid null references auth.users(id)`
-   `reviewed_at timestamptz null`
-   `review_note text null`
-   `created_at`, `updated_at`
-   `submitted_at timestamptz null`

### `submission_versions`

-   `id uuid primary key`
-   `submission_id uuid not null references submissions(id)`
-   `version_number integer not null`
-   `payload jsonb not null`
-   `validation_result jsonb not null default '{}'`
-   `created_by uuid null references auth.users(id)`
-   `created_at timestamptz not null default now()`
-   Unique `(submission_id, version_number)`

The payload contains the proposed profile values and related records as
a validated, versioned snapshot. Keep payload shape versioned in
application code. Do not store credentials, access tokens, or
unnecessary sensitive data in snapshots.

### `approval_events`

-   `id uuid primary key`
-   `submission_id uuid not null references submissions(id)`
-   `submission_version_id uuid null references submission_versions(id)`
-   `action text not null check action in ('approved','rejected','deleted','returned_for_changes','reopened')`
-   `actor_user_id uuid not null references auth.users(id)`
-   `note text null`
-   `metadata jsonb not null default '{}'`
-   `created_at timestamptz not null default now()`

Approval rules: - Admin/Super Admin can review. - Every decision must
create an `approval_events` row and an audit log. - Approving a new
profile creates/updates the canonical profile and related rows in one
transaction, links canonical company/role/activity references, and marks
the profile published. - Approving an edit updates approved rows only
after the transaction succeeds. - Rejection leaves the previously
approved version intact. A rejected new profile stays invisible. -
Deleting a pending submission from the Details workflow sets the
submission to `deleted` and records the actor/reason/event. Do not
physically erase audit or approval history. - Prevent double approval
and race conditions with row locks or equivalent optimistic concurrency
checks. - Require a note for high-impact actions if configured. - Do not
allow a reviewer to approve a version different from the one they
inspected without detecting the version change.

## 4.13 Canonical-value suggestions

### `reference_data_suggestions`

-   `id uuid primary key`
-   `entity_type text not null check entity_type in ('company','job_role','industry','organization','activity','institution','skill','certification')`
-   `proposed_name text not null`
-   `normalized_name text not null`
-   `payload jsonb not null default '{}'`
-   `status text not null default 'pending' check status in ('pending','approved','rejected','merged','cancelled')`
-   `submitted_by uuid null references auth.users(id)`
-   `reviewed_by uuid null references auth.users(id)`
-   `reviewed_at timestamptz null`
-   `resolved_entity_id uuid null` --- use entity-specific nullable FKs
    or a dedicated typed mapping design; do not pretend a polymorphic
    UUID is a database-enforced FK.
-   `review_note text null`
-   `created_at`, `updated_at`

Because a polymorphic `resolved_entity_id` cannot enforce a foreign key
to several tables, the implementation must use one of these safe
approaches: 1. Separate suggestion tables per entity type; or 2. A
shared suggestion table plus typed nullable FK columns
(e.g. `resolved_company_id`, `resolved_job_role_id`) and a CHECK
constraint ensuring only the correct one is populated; or 3. A canonical
entity registry table with real foreign keys, if its extra complexity is
justified.

The implementation uses option 2. `reference_data_suggestions` has a nullable foreign key for each supported entity type and `suggestion_resolved_fk_matches_type` requires exactly the key that matches `entity_type` when the suggestion is approved or merged. `resolve_reference_suggestion` checks the reviewer's role, links or creates the canonical row, and writes an audit record.

## 4.14 Audit trail and role changes

### `audit_logs`

-   `id uuid primary key`
-   `actor_user_id uuid null references auth.users(id)`
-   `actor_role text null`
-   `action text not null`
-   `entity_type text not null`
-   `entity_id uuid null`
-   `profile_id uuid null references alumni_profiles(id)`
-   `submission_id uuid null references submissions(id)`
-   `before_data jsonb null`
-   `after_data jsonb null`
-   `source text not null default 'application'`
-   `request_id text null`
-   `ip_hash text null` --- only if justified, documented, and
    privacy-reviewed; never store raw IP by default.
-   `metadata jsonb not null default '{}'`
-   `created_at timestamptz not null default now()`

### `role_change_logs`

-   `id uuid primary key`
-   `target_user_id uuid not null references auth.users(id)`
-   `old_role text null`
-   `new_role text not null`
-   `changed_by uuid not null references auth.users(id)`
-   `reason text null`
-   `created_at timestamptz not null default now()`

Audit requirements: - Log who submitted, created, edited, approved,
rejected, deleted, imported, reset, linked, merged, changed roles, and
signed up. - Include before/after snapshots for meaningful changes,
excluding secrets and unnecessary personal data. - For unauthenticated
actions, `actor_user_id` may be null, but include a truthful source and
request context. - The application must not provide an audit-log
deletion UI. Protect audit tables from normal update/delete operations.
Prefer database triggers or trusted server-side functions for critical
events. - Admin and Super Admin read the activity log. Audit data is
itself sensitive; authorize and paginate it carefully.

### Activity log

The admin **Activities** tab is the activity log. It reads `audit_logs`.
It is not an approval list. It includes:

1.  **Every database write.** An `audit_row_change` trigger writes one
    audit row for each insert, update, and delete on every public table
    except `audit_logs`. Storage object uploads are included when the
    database role can attach that trigger. The log stores the changed
    fields. Passwords, tokens, secrets, and hashes are omitted, and long
    values are shortened. Logging does not recurse, because `audit_logs`
    has no audit trigger.
2.  **Rejections.** Rejecting a submission or a profile update writes
    `SUBMISSION_REJECTED` or `PROFILE_UPDATE_REJECTED` even when the
    published profile is left unchanged. A rejection that also updates a
    row appears both as that decision and as the row write. Returning a
    submission for changes is logged the same way.
3.  **Signups.** Inserting `auth.users` writes `USER_SIGNED_UP` with the
    new account email. The password is never copied into the log.

`list_activity_log` returns the newest 300 rows to Admin and Super
Admin, including the actor email. `record_activity` is only for the
rejection and changes-requested decisions above. A new public table must
receive the same `audit_row_change` trigger.

## 4.15 Settings

### `site_settings`

-   `id uuid primary key`
-   `setting_key text not null unique`
-   `setting_value jsonb not null`
-   `description text null`
-   `updated_by uuid null references auth.users(id)`
-   `updated_at timestamptz not null default now()`

Only store non-secret operational settings here. Secrets belong in
environment/secret management.

## 4.16 Optional aliases and merges

If implemented, use a `reference_aliases` table with typed foreign keys
or a robust canonical entity registry. Aliases are useful for spelling
variations and old company names. A merge must: 1. Be Super Admin-only
or explicitly delegated. 2. Repoint foreign keys transactionally. 3.
Preserve aliases and audit history. 4. Avoid deleting a canonical entity
still referenced by history. 5. Log before/after mappings.

Do not implement a generic polymorphic alias FK that cannot enforce
referential integrity.

------------------------------------------------------------------------

# 5. Student onboarding and authentication

## 5.1 Student ID CSV workflow

1.  Super Admin opens Student ID Management.
2.  Add student IDs only. One ID per line, or one ID typed on a batch
    roster. Do not collect a name, email, or phone. Choose the batch from
    a dropdown of existing batches. Do not type a batch code.
3.  Parse the file server-side. Reject unsupported file types and
    enforce file-size/row limits.
4.  Treat every student ID as a string.
5.  Show a preview with valid rows, duplicates in the file, existing
    records, invalid rows, and batch/program mismatches.
6.  Require explicit confirmation.
7.  Import in a transaction or safe chunked process with idempotency. Do
    not create duplicate SIDs.
8.  Show an import summary and downloadable error report.
9.  Audit uploader, file name, counts, and outcome. Avoid retaining the
    raw CSV indefinitely if it contains unnecessary data.
10. A failed import must not leave a misleading partially completed
    state.

## 5.2 Claiming a student ID

1.  Student enters their SID on the onboarding page.
2.  Server checks that the SID exists, is enabled, and is available.
3.  Do not reveal whether arbitrary SIDs belong to a named person. Use
    generic error messages where appropriate to reduce enumeration.
4.  The student verifies control of an approved contact channel or
    completes the institution's chosen verification process.
5.  Collect required fields:
    -   full name
    -   email
    -   local Bangladeshi phone number
    -   batch, chosen from a searchable list of all batches when it is not
        already fixed by the student ID registry
    -   district (Zila)
    -   upazila
    -   union
    -   formal profile photo
    -   optional biography and zero or more roles held while studying
        (part-time, internship, or campus ambassador), each with a
        company and title
6.  Validate all input server-side.
7.  Create or reuse the profile as `pending_review`, link the confirmed auth account, and insert a pending `new_profile` submission whose snapshot contains the onboarding fields. Do not publish. Batch and program come from the student ID registry.
8.  The verified email is the confirmed Supabase Auth email. A client-supplied email is not proof. If the registry row has no seed email and no secondary email, return manual verification required and do not claim the SID.
9.  If the claim fails at any point, roll back or leave a recoverable state. Never leave a SID claimed by a nonexistent or unrelated profile.
10. Record claim events and audit history. Rate-limit attempts and use a generic unavailable response when the SID cannot be claimed.
11. Send the user through secure password setup/recovery. Publication still waits for Admin or Super Admin approval.

## 5.3 Login credential safety

**Do not use a student ID or phone number as a permanent password.** A
student ID is an identifier, not a secret, and phone numbers can be
guessed, recycled, or exposed.

Recommended behavior: - Use SID as the username/lookup identifier if
desired. - Use Supabase Auth with a user-chosen password plus email
verification, or a secure OTP/invitation flow that verifies control of a
contact channel. - Do not store passwords in application tables. - Do
not silently set a user's permanent password to their phone number. -
Provide password reset/recovery and rate-limit attempts. - If the
product owner specifically requires SID + phone as the initial sign-in
step, treat it only as a temporary identity-check step followed by
secure password setup or verified OTP, not as a long-term password.

## 5.4 Phone format

For this product's input/storage convention, accept and store a
normalized Bangladesh local mobile number in the form `01XXXXXXXXX` (11
digits, leading zero retained), without `+88`, as requested. Validate
the chosen prefix rules in one shared validator. If a future SMS
provider requires E.164, convert to `+8801XXXXXXXXX` at the integration
boundary; do not silently change the database display convention.

## 5.5 Claim reset and correction

Only Super Admin can reset or re-enable a claim.

-   Require a reason.
-   Revoke the previous active profile-account link immediately and record the revocation.
-   Keep the profile row and its registry link so the same profile can be claimed again. Do not delete the profile, claim events, or audit rows.
-   Remove the profile from the directory by returning it to `pending_review` and clearing `published_by` and `published_at`.
-   Active links are unique per profile and per account. Revoked link rows remain.
-   Re-enable the SID only after confirming the intended correction.
-   Never "fix" a bad claim by deleting its audit trail.
-   Deleting an unclaimed roster student is a different operation, `delete_registry_student`. It does not apply to a claimed student and does not replace a claim reset.

------------------------------------------------------------------------

# 6. Submission portal and approval UX

## 6.1 Submission sources

Submissions can originate from: - student onboarding - an Alumni editing
their linked profile - a Viewer submitting alumni information - Admin
entering or editing information - Super Admin entering or editing
information

A Viewer can submit data about an alumnus, but that does not link the
Viewer to that profile and does not grant ownership or edit access. The
submission must still be approved before it becomes public.

## 6.2 Admin dashboard

Build a Pending Submissions page with: - paginated list/table - search
by name, submission ID, batch, submitter, date, and status - clear
status and source labels - submitted timestamp and submitter
attribution - **Approve** action - **Details** action - visible
validation/missing-reference warnings - loading, empty, and error states

Do not load every submission into the browser at once.

The dashboard **Pending Updates** table is a separate list from this submissions queue. It shows profile updates that were actually submitted for review. Do not preload it with sample people, sample employment changes, or stock photos. When it is empty, say so. Approving, requesting changes, or rejecting a row removes it from the pending list and records the review.

## 6.3 Details workflow

When the reviewer clicks **Details**, open a modal or dedicated detail
page containing every field in the submitted snapshot, including nested
employment, activity, education, social link, skill, certification, and
custom-field data.

At the bottom, show: - **Save & Approve** - **Delete**

Rules: - Both Admin and Super Admin may use these two actions in this
exact pending-submission workflow. - Save & Approve validates every
field, resolves all required canonical references, applies the approved
snapshot transactionally, records approval and audit events, and then
closes/refreshes the view. - Delete marks the submission as deleted and
records the action; it does not erase the audit log or physically delete
the profile's unrelated history. - If validation fails, keep the modal
open and identify fields needing attention. - If another reviewer
changed the submission after it was opened, detect the version conflict
and require refresh/review. - Do not permit a submission to be approved
if required canonical values remain unresolved.

## 6.4 Missing company/job-role detection

For every employment row: - If `company_id` is null and a custom company
value is present, display the company value in red and show an **Edit**
button near the row's Approve action. - If `job_role_id` is null and a
custom role value is present, display the role value in red and show an
**Edit** button near the row's Approve action. - Apply equivalent
warning behavior to other canonical entities that must be resolved
before publication. - Do not mark a company/role resolved merely because
a similarly named string exists. It must link to the selected canonical
UUID. - A submission can only be approved when all required references
are resolved.

## 6.5 Create a canonical entity and return to approval

The reviewer must be able to leave the submission editor, create the
missing company or job role in the canonical management area, and return
to the same submission without losing work.

Recommended implementation: - Keep a stable submission ID and version. -
Save the current draft/editor state server-side before navigating away,
or keep it in a robust client state with recovery. Server-side draft
persistence is safer. - Open canonical creation in a new tab or nested
route. - After creating a company/role, return to the submission. - The
Edit action refreshes canonical choices and allows selecting the newly
created entity. - Save the canonical UUID FK, not its name. - Revalidate
and show the chosen company name/logo or job role label. - Ensure
duplicate prevention works under concurrent creation. - Do not create a
duplicate canonical company merely because a pending submission contains
an unresolved string.

## 6.6 Approve button behavior

The quick Approve button may approve only submissions that have already
passed all required validation and canonical-link checks. If unresolved
required references exist, disable quick approval or route the reviewer
to Details with an explicit explanation.

------------------------------------------------------------------------

# 7. Company and job-role autocomplete

## 7.1 Company autocomplete

While the user types: 1. Search active canonical companies. 2. Show
matching canonical companies first, including logos when available. 3.
Show a final option such as `Add "Typed Name"`. 4. If Alumni/Viewer
selects Add, create a `reference_data_suggestions` row and keep the
associated submission's unresolved company value linked to that
suggestion. 5. If Admin/Super Admin selects Add, create a canonical
company directly after validation and authorization. 6. Do not create a
canonical record from every keystroke. Only act on explicit selection.
7. Prevent duplicate creation with normalized-name checks and a database
unique constraint. 8. Show pending-suggestion status to the submitter
where appropriate. 9. When the suggestion is approved, resolve the
suggestion to the canonical company UUID and link relevant pending
submissions in a deliberate, auditable transaction or reviewer workflow.
10. If the same proposed company already exists, let the reviewer map
the submission to the existing canonical record rather than create a
duplicate.

## 7.2 Job-role autocomplete

Follow the same UX and permission model as companies, but roles are
independent of companies. Do not include company IDs as a required field
in `job_roles`.

## 7.3 Logo management

-   Admin/Super Admin can upload, replace, and remove company logos.
-   Validate MIME type, size, dimensions where practical, and file
    extension.
-   Use randomized storage object names; never trust the user-provided
    path.
-   Keep storage path in `companies.logo_path`.
-   The `company-logos` bucket is public. Visitors fetch a logo by the
    public URL for a known `logo_path`. Grant SELECT on
    `storage.objects` only to Admin and Super Admin, so an upload can
    return the new object. Do not grant that SELECT to anonymous
    clients, and do not list the bucket from the public client.
-   Delete/replace storage objects safely and audit the change.
-   Render a consistent placeholder when a logo is missing.
-   Do not let untrusted users overwrite an existing canonical company's
    logo.
-   On a company page, the logo tile contains the image only. Do not
    print the company name inside or under that tile. The heading next
    to the tile is the name.

------------------------------------------------------------------------

# 8. Directory search and profile presentation

## 8.1 Directory filters

At minimum support: - name - batch - company - job role/title -
industry - employment type or job function if populated - activity type
and activity/organization - skills - location (district/upazila if
public and appropriate)

Search only published profiles and approved related records.

## 8.2 Search implementation

-   Add indexes for common filters and joins.
-   Use Postgres full-text search or trigram indexes where appropriate.
-   Normalize names for exact/autocomplete lookup.
-   Avoid fetching every row and filtering in the browser.
-   Paginate server-side and make sort order deterministic.
-   For company/job-role filters, query canonical IDs and approved
    related records.
-   Do not search or return private custom fields.
-   If full-text search is added, configure it for relevant language
    needs; do not assume English-only normalization solves every
    Bangla/English name case.
-   Keep query parameters validated and bounded to prevent expensive
    unbounded requests.

## 8.3 Public fields and contact privacy

Even authenticated viewers should only see fields explicitly approved
for directory display. By default: - Hide SID. - Hide internal reviewer
notes, submission payloads, import metadata, claim state, and audit
details. - Treat phone and email as private or opt-in fields; make
public exposure an explicit policy and UI setting. - Do not expose
Storage bucket paths or private URLs that bypass authorization.

------------------------------------------------------------------------

# 9. Security and Row Level Security

RLS is mandatory for every table reachable from the browser.

## 9.1 Core security model

-   Anonymous clients: can read the published directory rows and active
    reference rows listed in section 0.3, and can load a company logo
    by its known public object URL. They cannot list objects in
    `company-logos`. They cannot read contact columns, student IDs,
    `job_roles`, or admin tables, and they cannot write directory data.
-   Authenticated Viewer/Alumni: can read published directory data,
    subject to field privacy rules; can create submissions; can read
    their own submission status.
-   Alumni: can create a submission to edit their linked profile; cannot
    directly overwrite published tables.
-   Admin: can review/edit/approve pending submissions, manage canonical
    entities, and delete a pending submission only through the approval
    workflow.
-   Super Admin: all Admin capabilities plus role management, batch
    management, SID imports, claim resets, deletion of an unclaimed
    roster student, and permitted administrative operations.
-   No client can write arbitrary `user_roles`, `audit_logs`, approval
    outcomes, claim status, or published data directly.

## 9.2 RLS and trusted server operations

Implement authorization in layers: 1. RLS policies as database
guardrails. 2. Server-side role and ownership checks. 3. Database
functions/RPC for operations requiring atomicity. 4. UI permission
checks for usability only.

Use narrowly scoped `SECURITY DEFINER` functions only when required. Fix
their `search_path`, validate all parameters, revoke default public
execute privileges, and grant execute only to the correct role. Do not
use a service-role client for every ordinary request.

## 9.3 Required database invariants

-   One SID can have at most one current claim.
-   One profile is linked to at most one active auth account in the
    initial design.
-   One account is linked to at most one profile in the initial design.
-   Published records have valid required canonical references.
-   Pending edits do not mutate the currently approved public snapshot.
-   Only authorized reviewers can change submission status to
    approved/rejected/deleted.
-   Only Super Admin can grant Admin/Super Admin or reset a SID claim.
-   Admin cannot delete arbitrary records.
-   Audit records cannot be updated/deleted by normal application
    actors.
-   Canonical normalized names are unique where required.
-   Date and required-field validations are enforced server-side and,
    where practical, in the database.

## 9.4 Threats to test

-   Viewer calls an Admin API directly.
-   Alumni edits another person's profile.
-   Admin attempts to delete an approved profile through a crafted
    request.
-   User modifies their own role in a request payload.
-   User attempts to publish their own submission.
-   Two users claim the same SID simultaneously.
-   Two reviewers approve or delete the same submission concurrently.
-   User uploads an oversized or executable file as a photo/logo.
-   User attempts path traversal or replaces another user's storage
    object.
-   Anonymous or non-admin client lists every object in `company-logos`.
-   User enumerates SIDs or profile IDs.
-   A pending value appears in directory search before approval.
-   A revoked profile-account link continues to grant access.
-   A canonical entity is deleted while still referenced.

------------------------------------------------------------------------

# 10. File uploads and storage

## 10.1 Profile photos

-   Accept only allowed raster formats (e.g. JPEG, PNG, WebP); do not
    accept SVG for profile photos unless a robust sanitization policy
    exists.
-   Enforce file-size and image-dimension limits.
-   Validate actual file content, not just filename/declared MIME type.
-   Use generated object names and user-scoped upload paths.
-   Consider image re-encoding to remove metadata.
-   Apply a consistent crop/aspect ratio in UI.
-   Do not expose a profile photo for an unpublished profile to
    unauthorized users.

## 10.2 Company logos

-   Use the public bucket `company-logos`, with access separate from
    profile photos.
-   A logo loads from `storage/v1/object/public/company-logos/<object>`
    using the path stored on the company row. The bucket being public
    is what makes that URL work.
-   Do not create a SELECT policy for anonymous clients. That is what
    lets them list every file. Public object URLs do not need it.
-   Do create a SELECT policy for Admin and Super Admin. Storage upload
    returns the inserted row, and Postgres rejects the insert when that
    row is not selectable.
-   Keep insert, update, and delete limited to Admin and Super Admin.
-   Logos must be approved brand assets and contain no sensitive
    content.
-   Use placeholders for missing logos.
-   Ensure upload/replace/delete is authorized and audited.
-   Do not call Storage list from the client for this bucket.

------------------------------------------------------------------------

# 11. API/server-action design

The exact endpoint names may vary, but preserve the separation of
responsibilities. All input must be validated with schemas.

Suggested operations: - `getDirectoryPage(filters, cursor/page)` -
`getPublishedProfile(slug)` - `createProfileSubmission(payload)` -
`createProfileUpdateSubmission(profileId, payload)` -
`updateOwnDraftSubmission(submissionId, payload)` -
`listPendingSubmissions(filters)` -
`getSubmissionDetails(submissionId)` -
`saveSubmissionDraft(submissionId, expectedVersion, payload)` -
`approveSubmission(submissionId, expectedVersion, reviewerNote?)` -
`rejectSubmission(submissionId, expectedVersion, reason)` -
`deletePendingSubmission(submissionId, expectedVersion, reason?)` -
`createCanonicalCompany(payload)` -
`updateCanonicalCompany(companyId, payload)` -
`createCanonicalJobRole(payload)` -
`createReferenceSuggestion(payload)` -
`resolveReferenceSuggestion(suggestionId, resolution)` -
`previewStudentIdImport(file)` - `commitStudentIdImport(importId)` -
`claimStudentId(studentId, verificationProof, profilePayload)` -
`resetStudentIdClaim(registryId, reason)` -
`linkProfileAccount(profileId, authUserId)` -
`changeUserRole(targetUserId, newRole, reason)` -
`getAuditLog(filters)` - `create/update/deactivate batch` (Super Admin
only)

These are logical operations, not permission-free public APIs. Each must
authenticate, authorize, validate, execute, and audit as appropriate.

------------------------------------------------------------------------

# 12. UI routes and page requirements

Use a clean, responsive design. Prefer simple, accessible patterns over
decorative complexity.

## 12.1 Routes

Suggested routes: - `/login` - `/onboarding/student-id` -
`/onboarding/complete-profile` - `/directory` - `/directory/[slug]` -
`/my-profile` - `/my-submissions` - `/submit-alumni` -
`/admin/submissions` - `/admin/submissions/[submissionId]` -
`/admin/companies` - `/admin/companies/new` - `/admin/job-roles` -
`/admin/industries` - `/admin/activities` - `/admin/organizations` -
`/admin/institutions` - `/admin/batches` - `/admin/student-ids` -
`/admin/student-ids/imports/[importId]` - `/admin/users` -
`/admin/audit-log` - `/admin/settings`

Route names may differ, but preserve all functionality and guard every
protected route.

## 12.2 Profile editor

Organize fields into sections: - Basic information - Academic
information - Location - Contact and social links - Employment history -
Education history - Activities and leadership - Skills -
Certifications - Achievements - Custom fields

Support adding/removing multiple repeatable rows. Show validation at
field and section level. Save drafts without publishing. Explain that
changes become public only after approval.

## 12.3 Submission Details UI

-   Show submitter, source, submission date, status, current version,
    and associated profile.
-   Show all submitted data, grouped by section.
-   Support editing nested repeatable records.
-   Highlight unresolved canonical references in red, with accessible
    text/icon cues so color is not the only signal.
-   Provide Edit next to unresolved company/job role; route to canonical
    creation or selection and return without losing draft state.
-   Bottom buttons: Save & Approve and Delete.
-   Confirm Delete in a dialog; communicate that the submission will be
    removed from the queue but the audit record remains.
-   Disable buttons during server actions and handle conflicts/errors.

## 12.4 Super Admin pages

### Student ID management

-   Add student IDs only. Paste one ID per line, or upload a list with
    one ID per line. Do not collect a name, email, or phone.
-   Target Batch Code is a dropdown of existing batches.
-   Preview, then commit. Show a validation summary. Require a reason
    for claim reset.

### Batch management

-   Create and edit a batch: display name, code such as `BB12`, and
    optional admission and graduation years.
-   Avoid hard deletion of batches referenced by profiles or SIDs. This
    screen does not offer batch deletion.
-   Open the roster for a batch. Show the student ID and whether that
    roll has signed up.
-   Add one student ID, or upload a list with one student ID per line.
    Do not collect a name, email, or phone on this screen. Preview, then
    commit through the student ID import functions.
-   Delete an unclaimed roster student. Refuse the delete while the
    student is claimed, and tell the Super Admin to reset the claim
    first.

### User and role management

-   Search users.
-   View role and linked profile.
-   Assign/revoke roles with confirmation and reason.
-   Protect last Super Admin.
-   Show role-change history.

### Audit log

-   Filter by actor, action, entity type, entity ID, profile,
    submission, and date.
-   Paginate and avoid rendering secrets or excessive personal data.
-   Show before/after diffs in a readable format.

## 12.5 Company page

-   Show the company as a directory record: name, logo, sector,
    location, website, description, and the alumni who list that
    company.
-   Do not add Follow, Following, follower counts, or any other social
    subscription. This is not a social network.
-   The logo tile shows the logo image, or the placeholder initial when
    no logo exists. Do not repeat the company name inside the tile.
-   Keep logo upload available to an authorized admin. Upload does not
    require a follow action.

------------------------------------------------------------------------

# 13. Data migration, seed data, and integrity

## 13.1 Migrations

-   Apply `supabase/migrations` in numeric order. `003_sql_alignment.sql` is the alignment migration. `004` through `010` are the later same-day adjustments.
-   `supabase/schema.sql` is the clean-install snapshot and must match the result of those migrations.
-   `supabase/governance.sql` is retired. Do not edit it as a second copy of policies or functions.
-   `supabase/accessgrantor.sql` only drops retired open policies.
-   Include constraints, indexes, functions, grants, and RLS policies.
-   Do not drop every policy in `public`. Drop known policy names for this application.
-   Test migrations from a clean database and against a representative existing database if one exists.

## 13.2 Seed data

Seed: - the IBA RU academic program - batches 1–11 as data rows, without treating unverified admission or graduation years as facts - starter activity types - starter employment types - companies linked to an industry only where that industry is identified by the same catalog

Do not seed sample student IDs or other personal records. Keep career status off the batch row. Use clearly synthetic test fixtures only in development/test environments, and label them as synthetic. Do not ship sample rows in the admin Pending Updates list.

## 13.3 Referential integrity and deletion policy

-   Prefer soft-deactivation for companies, job roles, activities,
    institutions, skills, and batches.
-   Use `RESTRICT` or equivalent behavior when deletion would destroy
    meaningful history.
-   Never cascade-delete audit events, approval events, or import
    history. Claim events for an unclaimed student are removed only by
    `delete_registry_student`, and only so that delete can succeed.
    Claim events for a claimed student stay.
-   Merge/retire canonical entities with an explicit audited operation.
-   Admin's pending-submission Delete operation is a status change, not
    unrestricted physical deletion.

------------------------------------------------------------------------

# 14. Observability and operational requirements

-   Use structured server logs with request/correlation IDs.
-   Never log passwords, OTPs, auth tokens, service-role keys, or full
    sensitive submission payloads.
-   Report useful error messages to users and keep diagnostic details
    server-side.
-   Track failed login/onboarding attempts and rate-limit sensitive
    endpoints.
-   Set up database backups and test restore procedures.
-   Document how to rotate secrets and revoke compromised sessions.
-   Keep production error reporting free of private profile data
    wherever possible.
-   Add a health/readiness check that does not reveal secrets.
-   Document production deployment, Supabase migrations, auth redirect
    URLs, Storage policies, and rollback procedures.

------------------------------------------------------------------------

# 15. Testing requirements

Use unit, integration, and end-to-end tests where appropriate.

## 15.1 Unit tests

-   Student ID normalization preserves leading zeroes.
-   Local phone normalization and validation.
-   Canonical-name normalization.
-   Submission payload validation.
-   Employment date validation.
-   Custom field type validation.
-   Public-field allowlist.
-   Permission helper functions.

## 15.2 Database/integration tests

-   RLS prevents anonymous directory reads.
-   Viewer can submit but cannot publish or edit a profile directly.
-   Alumni can submit edits only to their linked profile.
-   Admin can approve and delete a pending submission through authorized
    workflow.
-   Admin cannot delete an approved profile or arbitrary canonical
    record.
-   Super Admin can manage batches, import SIDs, reset claims, and
    assign roles.
-   Non-Super Admin cannot elevate roles.
-   Published data remains unchanged while a profile update is pending.
-   Approval atomically applies profile and nested data.
-   Rejection preserves the last approved version.
-   Audit and approval events are created for every decision.
-   Audit records cannot be changed by ordinary application roles.
-   Duplicate normalized companies/job roles are blocked.
-   A SID can be claimed only once, including concurrent attempts.
-   Resetting a claim revokes the prior link and preserves history.
-   Unresolved canonical references block approval.
-   Pending suggestions do not become canonical until approved.
-   Public queries do not expose contact fields or SIDs by default.

## 15.3 End-to-end tests

1.  Super Admin signs in, creates batches, imports a CSV, previews
    errors, and commits valid SIDs.
2.  A student claims an available SID, completes required fields,
    verifies the intended auth flow, and sees the submission/pending
    state.
3.  Viewer signs in, submits an alumni profile, and cannot edit it as
    its owner.
4.  Admin sees the pending row, opens Details, edits fields, creates a
    missing company, returns, selects the canonical company, and Save &
    Approves.
5.  Directory shows the newly approved profile and canonical
    company/logo.
6.  An Alumni edits an already published profile; the directory still
    shows the old approved data until approval.
7.  Admin deletes a pending submission from Details; it disappears from
    the pending queue but remains in audit history.
8.  Super Admin resets a claimed SID with a reason and the old account
    loses access.
9.  Unauthorized role/API requests are rejected.
10. Keyboard-only use of primary workflows works and dialogs have
    accessible names/focus behavior.

## 15.4 Quality gates

Before each milestone is considered done: - formatting passes - lint
passes - type-check passes - unit/integration tests pass - production
build passes - migrations apply from a clean database - no secret is
committed - authorization tests pass - critical flows are documented

------------------------------------------------------------------------

# 16. Implementation plan from zero to production

Work in the following order. Do not jump directly to polished UI.

## Phase 0 --- Repository and decision log

-   Inspect repository and current dependencies.
-   Create README, `.env.example`, architecture note, decision log, and
    initial checklist.
-   Confirm Next.js, TypeScript, Supabase CLI, lint/test tooling.
-   Establish local development and CI commands.
-   Commit a clean scaffold.

**Exit criteria:** A developer can clone the repo, configure environment
variables, run the app, run checks, and understand the architecture.

## Phase 1 --- Database foundation

-   Create migrations for programs, batches, users/roles,
    profiles/accounts, canonical tables, related history,
    submissions/versions, SID registry/imports/events, suggestions,
    audit logs, and custom fields.
-   Add indexes, constraints, foreign keys, and deletion policy.
-   Add triggers/functions for timestamps and critical audit events
    where appropriate.
-   Generate TypeScript database types.
-   Add seed data for the program and known batches.
-   Add migration tests.

**Exit criteria:** A clean Supabase database can be created from
migrations alone; constraints and core relationships are tested.

## Phase 2 --- Auth, role checks, and RLS

-   Configure Supabase Auth.
-   Implement role resolution on the server.
-   Implement route guards and permission helpers.
-   Apply RLS to all browser-accessible tables.
-   Secure Storage buckets.
-   Bootstrap first Super Admin using documented one-time process.
-   Add tests for privilege escalation and direct API access.

**Exit criteria:** Unauthorized operations fail even when attempted
without the UI.

## Phase 3 --- Student ID onboarding

-   Implement CSV upload, parsing, preview, duplicate checks, commit,
    import history, and error report.
-   Implement SID lookup and claim transaction.
-   Implement profile onboarding fields and local phone validation.
-   Implement secure password setup/OTP/recovery flow.
-   Implement claim reset and claim-event history.
-   Add Super Admin batch and SID management pages.

**Exit criteria:** SID import and claiming work end-to-end, preserve
leading zeroes, and resist concurrent claims.

## Phase 4 --- Submission engine

-   Implement versioned submission creation/editing.
-   Build server-side validation.
-   Implement pending, approved, rejected, deleted, and draft states.
-   Implement transactional approve/reject/delete operations.
-   Implement conflict detection.
-   Ensure public queries use only approved state.
-   Add audit/approval events.

**Exit criteria:** Pending changes cannot leak to the directory, and
every review action is auditable.

## Phase 5 --- Canonical reference data

-   Build company and job-role CRUD.
-   Build logo upload and Storage policy.
-   Build autocomplete.
-   Build reference suggestions and reviewer resolution.
-   Ensure canonical UUID foreign keys are used in related records.
-   Build the leave-and-return flow from submission Details to canonical
    creation.
-   Add duplicate prevention and unresolved-reference validation.

**Exit criteria:** Missing references can be resolved without losing
submission edits or creating duplicate canonical entities.

## Phase 6 --- Admin review UI

-   Build pending queue, filters, pagination, and attribution.
-   Build Details editor with all supported nested fields.
-   Build red unresolved-reference cues and Edit controls.
-   Implement Save & Approve and Delete at the bottom.
-   Add quick Approve only when all required validation passes.
-   Add review conflict and error states.

**Exit criteria:** Admin and Super Admin can review a complete
submission from queue to approved publication.

## Phase 7 --- Alumni profile editor and directory

-   Build profile editor with all related entities.
-   Build directory filters/search/pagination.
-   Build published profile view.
-   Build my submissions/status view.
-   Ensure privacy allowlists and authenticated access.
-   Optimize query plans and indexes.

**Exit criteria:** Authenticated viewers can find and view approved
alumni; Alumni can submit profile edits safely.

## Phase 8 --- Remaining management and audit UI

-   Add activity/organization/institution/skill/certification
    catalogues.
-   Add custom field management and validation.
-   Add role management, audit log, and operational settings.
-   Add account/profile linking and safe unlinking.
-   Add merge/deactivation workflows only if needed.

**Exit criteria:** Required administrative workflows are available and
secured.

## Phase 9 --- Hardening and release

-   Run the complete test suite and threat checklist.
-   Check accessibility and mobile layouts.
-   Check storage limits and file validation.
-   Review RLS policy coverage table by table.
-   Verify production environment variables and auth redirects.
-   Test database backup and restore.
-   Perform staged deployment and smoke tests.
-   Document admin operations, import format, onboarding, recovery, and
    incident response.

**Exit criteria:** Production release checklist is complete and no known
critical authorization/data-integrity bug remains.

------------------------------------------------------------------------

# 17. Acceptance criteria: definition of done

The project is not done until all of these are true:

-   [ ] The app builds and deploys.
-   [ ] Database can be created entirely from committed migrations.
-   [ ] Auth and all four roles work.
-   [ ] Anonymous visitors cannot read the directory.
-   [ ] Viewer can submit alumni data but does not own the profile.
-   [ ] Alumni can edit their linked profile only by creating a pending
    submission.
-   [ ] Published profile data stays unchanged until an edit is
    approved.
-   [ ] Admin and Super Admin can review every field in Details.
-   [ ] Admin and Super Admin can Save & Approve or Delete only within
    the pending-submission workflow.
-   [ ] Admin cannot delete arbitrary application records.
-   [ ] Super Admin can manage roles, batches, SID imports, and SID
    claim resets.
-   [ ] SID import preview identifies invalid/duplicate rows.
-   [ ] SID claims are atomic and preserve leading zeroes.
-   [ ] Secure account setup and recovery are implemented; phone is not
    a permanent password.
-   [ ] Company autocomplete shows canonical values first and supports
    the Add suggestion/direct-create permission split.
-   [ ] Job roles are independent of companies.
-   [ ] Canonical values are linked by UUID foreign keys.
-   [ ] Unresolved required references block approval.
-   [ ] Reviewer can create a missing canonical entity and return to the
    same submission.
-   [ ] Audit history identifies who submitted, edited, approved,
    rejected, deleted, imported, reset, linked, or changed roles.
-   [ ] Audit history cannot be erased through normal UI/API actions.
-   [ ] Public/directory queries return only approved fields.
-   [ ] Search and filters are server-side and indexed.
-   [ ] Upload validation and Storage permissions are tested.
-   [ ] Critical security, concurrency, and workflow tests pass.
-   [ ] README covers local setup, migrations, seed data, deployment,
    and admin operations.
-   [ ] `.env.example` exists and no secrets are committed.

------------------------------------------------------------------------

# 18. Required repository deliverables

At minimum, create and maintain:

``` text
/
├── README.md
├── .env.example
├── package.json
├── lockfile
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   ├── seed.sql
│   └── tests/                  # if using Supabase database tests
├── src/
│   ├── app/
│   ├── components/
│   ├── features/
│   │   ├── auth/
│   │   ├── directory/
│   │   ├── profiles/
│   │   ├── submissions/
│   │   ├── companies/
│   │   ├── job-roles/
│   │   ├── student-ids/
│   │   ├── admin/
│   │   └── audit/
│   ├── lib/
│   │   ├── supabase/
│   │   ├── auth/
│   │   ├── permissions/
│   │   ├── validation/
│   │   └── audit/
│   └── types/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/
│   ├── architecture.md
│   ├── data-model.md
│   ├── security-and-rls.md
│   ├── student-id-import.md
│   ├── operations.md
│   └── decision-log.md
└── .github/
    └── workflows/
```

This is a recommended structure, not a reason to create empty folders
with no implementation. Adapt names if the existing repo has a sound
structure.

------------------------------------------------------------------------

# 19. Final directives

1.  Start by inspecting the repository and reporting the current state
    in a concise checklist.
2.  Then implement Phase 0 and Phase 1. Do not spend the first milestone
    on decorative UI.
3.  Create a decision log for unresolved implementation choices,
    especially:
    -   whether one account can ever be linked to multiple profiles
    -   exact SID CSV format
    -   exact secure onboarding/verification mechanism
    -   public visibility of email/phone
    -   whether approved profiles require canonical company/job-role
        links in every employment row
4.  Choose secure defaults and keep moving when a decision does not
    block implementation.
5.  Do not fabricate real alumni, company logos, student IDs, or
    production credentials.
6.  Keep the database normalized, preserve history, and use explicit
    migrations for future changes.
7.  Deliver working software with tests and documentation---not just a
    design, mock data, or UI prototype.
