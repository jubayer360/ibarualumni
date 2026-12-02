import React, { useState } from 'react';
import {
  MapPin,
  Calendar,
  GraduationCap,
  Trophy,
  Briefcase,
  User,
  Tag
} from 'lucide-react';
import { CompanyLogo } from '../shared/CompanyLogo';
import { isVerifiedProfile, VerifiedBadge } from '../shared/VerifiedBadge';
import { SocialLinks } from '../shared/SocialLinks';
import { organizationService } from '../../services/organization-service';
import { PhotoLightbox } from './PhotoLightbox';
import { 
  AlumniProfile, 
  EMPLOYMENT_TYPE_LABELS,
  EmploymentHistory, 
  EducationHistory, 
  SocialLink, 
  IBAJourneyItem, 
  ProfileActivity 
} from '../../types/database.types';

export interface AlumniProfileDisplayData {
  profile: Partial<AlumniProfile> & {
    display_name: string;
    official_name?: string;
    avatar_url?: string;
    bio?: string;
    current_job_title?: string;
    current_organization_name?: string;
    current_organization_id?: string;
    location_city?: string;
    location_country?: string;
    verification_status?: string;
    is_email_public?: boolean;
    private_email?: string;
  };
  batch?: {
    id: string;
    name: string;
    code: string;
    graduation_year?: number | null;
  } | null;
  employment?: EmploymentHistory[];
  education?: EducationHistory[];
  activities?: (IBAJourneyItem | ProfileActivity)[];
  skills?: string[];
  interests?: string[];
  languages?: string[];
  socials?: SocialLink[];
  jobFunction?: string;
  studentId?: string;
}

interface AlumniProfileDisplayProps {
  data: AlumniProfileDisplayData;
  isPreview?: boolean;
  isMobilePreview?: boolean;
  limited?: boolean;
  onSelectBatch?: (code: string) => void;
  onSelectCompany?: (slug: string) => void;
  onSelectRole?: (slug: string) => void;
  onSuggestRole?: () => void;
  /** Shown right under the header card: phone and email, or a sign-in prompt. */
  contactSlot?: React.ReactNode;
  /** Let a click on the photo open it larger. Only the public full profile turns this on. */
  enlargePhoto?: boolean;
}

/** Current roles first, then the most recent start year. */
function sortByRecency(employment: EmploymentHistory[]): EmploymentHistory[] {
  const year = (value?: string | null) => Number.parseInt(String(value || '').slice(0, 4), 10) || 0;
  return [...employment].sort((a, b) =>
    Number(b.is_current) - Number(a.is_current)
    || year(b.end_date || (b.is_current ? '9999' : '')) - year(a.end_date || (a.is_current ? '9999' : ''))
    || year(b.start_date) - year(a.start_date)
  );
}

/** A role title that opens /roles/<slug> when it is linked to a catalog role. */
const RoleTitle: React.FC<{ title: string; slug?: string; onSelectRole?: (slug: string) => void; className: string }> = ({
  title,
  slug,
  onSelectRole,
  className,
}) => {
  if (!slug || !onSelectRole) return <span className={className}>{title}</span>;
  return (
    <a
      href={`/roles/${encodeURIComponent(slug)}`}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onSelectRole(slug);
      }}
      className={`${className} hover:text-brand-300 hover:underline underline-offset-2 cursor-pointer`}
      title={`See everyone who is or was ${title}`}
    >
      {title}
    </a>
  );
};

export const AlumniProfileDisplay: React.FC<AlumniProfileDisplayProps> = ({
  data,
  isPreview = false,
  isMobilePreview = false,
  limited = false,
  onSelectBatch,
  onSelectCompany,
  onSelectRole,
  onSuggestRole,
  contactSlot,
  enlargePhoto = false
}) => {
  const [photoOpen, setPhotoOpen] = useState(false);
  const {
    profile,
    batch,
    employment: rawEmployment = [],
    education = [],
    activities = [],
    skills = [],
    interests = [],
    languages = [],
    socials = []
  } = data;

  const employment = sortByRecency(rawEmployment);
  const linkedinUrl = socials.find(s => s.platform === 'linkedin')?.url || '';
  const facebookUrl = socials.find(s => s.platform === 'facebook')?.url || '';
  // Roster names with no approved profile yet show the name and batch only.
  const rosterOnly = profile.is_verified === false;
  const showBadge = !isPreview && !rosterOnly && isVerifiedProfile(profile);
  const currentRoleSlug = (rawEmployment.find(e => e.is_current && e.job_title === profile.current_job_title)
    ?? rawEmployment.find(e => e.job_title === profile.current_job_title))?.job_role_slug;

  const address = profile.district
    ? [profile.union_name, profile.upazila, profile.district].filter(Boolean).join(', ')
    : (profile.location_city
        ? `${profile.location_city}${profile.location_country && profile.location_country !== 'Bangladesh' ? `, ${profile.location_country}` : ''}`
        : profile.location_country);

  const openCompany = () => {
    if (!onSelectCompany || !profile.current_organization_name) return;
    const org = profile.current_organization_id
      ? organizationService.getOrganizationById(profile.current_organization_id)
      : organizationService.findCanonicalOrganization(profile.current_organization_name);
    onSelectCompany(org ? org.slug : profile.current_organization_name.toLowerCase().replace(/\s+/g, '-'));
  };

  const heroCard = (
    <div className="bg-[#0F0F11]/95 border border-brand-500/25 rounded-2xl p-4 sm:p-5 relative overflow-hidden shadow-[0_8px_32px_-10px_rgba(0,0,0,0.7)] mb-3 backdrop-blur-md">
      {/* Soft atmospheric ambient glow */}
      <div className="absolute -top-16 -right-16 w-60 h-60 bg-brand-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-52 h-52 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Identity: name, batch, address */}
        <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden flex-shrink-0 bg-slate-800 border-2 border-brand-500/35 ring-2 ring-brand-500/15 shadow-md shadow-brand-950/40 relative">
            {profile.avatar_url && !limited && !rosterOnly ? (
              enlargePhoto ? (
                <button
                  type="button"
                  onClick={() => setPhotoOpen(true)}
                  aria-label={`View ${profile.display_name || 'profile'} photo larger`}
                  className="block w-full h-full cursor-zoom-in"
                >
                  <img
                    src={profile.avatar_url}
                    alt={profile.display_name || 'Alumnus'}
                    className="w-full h-full object-cover object-top"
                    loading="lazy"
                  />
                </button>
              ) : (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name || 'Alumnus'}
                  className="w-full h-full object-cover object-top"
                  loading="lazy"
                />
              )
            ) : (
              <div className="w-full h-full bg-gradient-to-tr from-brand-700 via-indigo-600 to-sky-500 flex items-center justify-center font-extrabold text-white text-2xl font-mono">
                {profile.display_name ? profile.display_name.charAt(0).toUpperCase() : ''}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <h1 className="min-w-0 break-words text-lg sm:text-2xl font-bold text-white tracking-tight leading-snug">
                {profile.official_name || profile.display_name || (isPreview ? 'Your name' : 'Alumni')}
                {showBadge && <VerifiedBadge className="w-[18px] h-[18px] sm:w-[22px] sm:h-[22px] ml-1.5 align-[-3px] sm:align-[-4px]" />}
              </h1>

              {isPreview && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Live
                </span>
              )}
            </div>

            {!limited && !rosterOnly && profile.headline && (
              <p className="text-xs text-slate-300 mb-1">{profile.headline}</p>
            )}

            <div className="flex items-center gap-2 text-xs font-mono text-purple-300 mb-1">
              {batch ? (
                limited || rosterOnly ? (
                  <span className="font-semibold">{batch.name}</span>
                ) : (
                  <button
                    onClick={() => onSelectBatch && onSelectBatch(batch.code.toLowerCase())}
                    className="hover:underline hover:text-purple-200 cursor-pointer font-semibold"
                  >
                    {batch.name}
                  </button>
                )
              ) : (
                <span className="font-semibold text-purple-400">IBA, University of Rajshahi</span>
              )}
            </div>

            {address && !rosterOnly && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                <MapPin className="w-3 h-3 text-slate-500" />
                <span>{address}</span>
              </span>
            )}

            {rosterOnly && (
              <p className="text-[11px] text-slate-500">Not signed up</p>
            )}

            {!limited && !rosterOnly && (
              <SocialLinks linkedinUrl={linkedinUrl} facebookUrl={facebookUrl} className="mt-2" />
            )}
          </div>
        </div>

        {/* Right side: current role and company only */}
        {!limited && !rosterOnly && (profile.current_job_title || profile.current_organization_name || isPreview) && (
          <div className="flex flex-col items-start md:items-end gap-1 pt-3 md:pt-0 border-t md:border-t-0 border-slate-800/60 md:text-right flex-shrink-0 md:max-w-[45%]">
            {profile.current_job_title && (
              <RoleTitle
                title={profile.current_job_title}
                slug={currentRoleSlug}
                onSelectRole={onSelectRole}
                className="text-sm font-semibold text-slate-100"
              />
            )}
            {profile.current_organization_name && (
              <button
                onClick={openCompany}
                className="inline-flex items-center gap-1.5 text-xs text-slate-200 hover:text-brand-400 transition-colors cursor-pointer group"
              >
                <CompanyLogo
                  companyName={profile.current_organization_name}
                  logoUrl={profile.current_organization_id ? organizationService.getOrganizationById(profile.current_organization_id)?.logo_url : undefined}
                  size="sm"
                />
                <span className="group-hover:underline">{profile.current_organization_name}</span>
              </button>
            )}
            {!profile.current_job_title && !profile.current_organization_name && isPreview && (
              <span className="text-slate-500 italic text-[11px]">No current role specified</span>
            )}
          </div>
        )}
      </div>

      {photoOpen && profile.avatar_url && (
        <PhotoLightbox
          src={profile.avatar_url}
          alt={profile.official_name || profile.display_name || 'Profile photo'}
          onClose={() => setPhotoOpen(false)}
        />
      )}
    </div>
  );

  if (limited || rosterOnly) {
    return <div className="w-full">{heroCard}{contactSlot}</div>;
  }

  return (
    <div className={`w-full ${isMobilePreview ? 'max-w-[420px] mx-auto text-xs' : 'text-sm'} transition-all`}>
      {/* 1. Profile Hero Card */}
      {heroCard}
      {contactSlot}

      {/* 2. Main Body: one column, so every card shares the hero's width */}
      <div className={`flex flex-col ${isMobilePreview ? 'gap-2.5' : 'gap-3'}`}>
        {/* ================= Bio, Career Experience & Education ================= */}
        <div className="contents">
          {/* About / Bio */}
          {profile.bio ? (
            <div className="bg-[#0F0F11]/80 border border-slate-800/80 rounded-xl p-3.5 sm:p-4 backdrop-blur-sm shadow-xs">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-5 h-5 rounded-md bg-brand-500/10 border border-brand-500/25 flex items-center justify-center text-brand-400">
                  <User className="w-3 h-3" />
                </div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
                  About
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-normal whitespace-pre-line">
                {profile.bio}
              </p>
            </div>
          ) : isPreview ? (
            <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-3 text-center text-slate-400 text-xs">
              <span className="font-mono text-[11px] text-slate-400 block mb-0.5">ABOUT · EMPTY</span>
              Enter your bio in the editor to summarize your career journey and professional focus.
            </div>
          ) : null}

          {/* Career Timeline & Experience */}
          {employment.length > 0 ? (
            <div className="bg-[#0F0F11]/80 border border-brand-500/20 rounded-xl p-3.5 sm:p-4 backdrop-blur-sm shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-md bg-brand-500/10 border border-brand-500/25 flex items-center justify-center text-brand-400">
                    <Briefcase className="w-3 h-3" />
                  </div>
                  <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                    Experience
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {onSuggestRole && (
                    <button
                      type="button"
                      onClick={onSuggestRole}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 hover:border-brand-500/50 hover:text-white cursor-pointer"
                    >
                      Suggest a role update
                    </button>
                  )}
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-brand-500/10 text-brand-400 border border-brand-500/20">
                    {employment.length} {employment.length === 1 ? 'Role' : 'Roles'}
                  </span>
                </div>
              </div>

              {/* Compact Timeline: the line runs through the centre of every node (x = 9px). */}
              <div className="space-y-3 relative pl-6 before:absolute before:top-[22px] before:bottom-10 before:left-[8px] before:w-0.5 before:rounded-full before:bg-gradient-to-b before:from-brand-500 before:via-brand-500/40 before:to-slate-700/40">
                {employment.map((emp, index) => {
                  const org = organizationService.getOrganizationById(emp.organization_id);
                  const orgName = org?.name || emp.organization_id || profile.current_organization_name || 'Organization';
                  const isLatest = index === 0;

                  return (
                    <div key={emp.id} className="relative group">
                      {/* Timeline node, centred on the line; the latest role pulses. */}
                      <span className="absolute -left-6 top-[22px] flex w-[18px] -translate-y-1/2 justify-center" aria-hidden="true">
                        <span className="relative flex h-3 w-3">
                          {isLatest && (
                            <span className={`absolute inset-0 rounded-full animate-ping ${emp.is_current ? 'bg-emerald-400/70' : 'bg-brand-400/70'}`} />
                          )}
                          <span className={`relative h-3 w-3 rounded-full border-2 ${
                            isLatest
                              ? (emp.is_current ? 'bg-emerald-400 border-emerald-200' : 'bg-brand-500 border-brand-300')
                              : 'bg-slate-800 border-slate-500'
                          }`} />
                        </span>
                      </span>

                      {/* Card Content */}
                      <div className="bg-slate-900/60 p-3 rounded-lg border border-slate-800/90 group-hover:border-brand-500/40 transition-colors">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
                          <div className="flex items-start gap-2 min-w-0">
                            <CompanyLogo companyName={orgName} size="sm" />
                            <div className="min-w-0">
                              <h3 className="font-bold text-slate-100 text-xs sm:text-sm leading-5 break-words">
                                <RoleTitle
                                  title={emp.job_title}
                                  slug={emp.job_role_slug}
                                  onSelectRole={onSelectRole}
                                  className=""
                                />
                              </h3>
                              <button
                                onClick={() => {
                                  if (org && onSelectCompany) onSelectCompany(org.slug);
                                }}
                                className="text-[13px] sm:text-sm leading-5 text-brand-400 hover:underline font-medium text-left break-words block"
                              >
                                {orgName}
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 self-start sm:self-auto flex-shrink-0">
                            <Calendar className="w-3 h-3 text-slate-500" />
                            <span>{emp.start_date} – {emp.is_current ? 'Present' : emp.end_date || 'Past'}</span>
                            {emp.employment_type && EMPLOYMENT_TYPE_LABELS[emp.employment_type] && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] uppercase bg-slate-800 text-slate-300 border border-slate-700 ml-1">
                                {EMPLOYMENT_TYPE_LABELS[emp.employment_type]}
                              </span>
                            )}
                            {emp.is_current && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] uppercase bg-brand-500/15 text-brand-400 border border-brand-500/30 ml-1">
                                Present
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Department & Location */}
                        {(emp.department || emp.location_city) && (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-1 pt-1 border-t border-slate-800/40">
                            {emp.department && (
                              <span>Dept: <span className="text-slate-300">{emp.department}</span></span>
                            )}
                            {emp.location_city && (
                              <span className="flex items-center gap-0.5">
                                <MapPin className="w-2.5 h-2.5 text-slate-500" />
                                {emp.location_city}
                              </span>
                            )}
                          </div>
                        )}

                        {emp.description && (
                          <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
                            {emp.description}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-[#0F0F11]/80 border border-brand-500/20 rounded-xl p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight">Experience</h2>
                {onSuggestRole && (
                  <button
                    type="button"
                    onClick={onSuggestRole}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 hover:border-brand-500/50 hover:text-white cursor-pointer"
                  >
                    Suggest a role update
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-2">
                {isPreview
                  ? 'Add career history in the editor. Approved roles appear here as a timeline.'
                  : 'No published roles yet. A suggested update stays private until an admin approves it.'}
              </p>
            </div>
          )}

          {/* Education & Academic Credentials */}
          {education.length > 0 ? (
            <div className="bg-[#0F0F11]/80 border border-brand-500/20 rounded-xl p-3.5 sm:p-4 backdrop-blur-sm shadow-xs">
              <div className="flex items-center gap-2 mb-2.5">
                <div className="w-5 h-5 rounded-md bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-purple-400">
                  <GraduationCap className="w-3 h-3" />
                </div>
                <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                  Education
                </h2>
              </div>

              <div className="space-y-2">
                {education.map(edu => (
                  <div key={edu.id} className="p-2.5 sm:p-3 rounded-lg bg-slate-900/60 border border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-100 text-xs sm:text-sm">
                        {edu.institution}
                      </h3>
                      <div className="text-xs text-brand-300 font-medium">
                        {edu.degree} {edu.field_of_study ? `— ${edu.field_of_study}` : ''}
                      </div>
                      {batch && edu.institution.includes('IBA') && (
                        <div className="text-[11px] text-slate-400 font-mono pt-0.5">
                          {batch.name} · Institute of Business Administration
                        </div>
                      )}
                    </div>

                    <div className="text-[11px] font-mono text-slate-400 bg-slate-800/60 border border-slate-700/60 px-2.5 py-1 rounded-md self-start sm:self-auto flex-shrink-0">
                      {edu.end_year ? `Class of ${edu.end_year}` : `${edu.start_year} – Present`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : isPreview ? (
            <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-3 text-center text-slate-400 text-xs">
              <span className="font-mono text-[11px] text-slate-400 block mb-0.5">EDUCATION · EMPTY</span>
              Add your degrees (BBA, MBA, or graduate study) to appear in the alumni academic directory.
            </div>
          ) : null}
        </div>

        {/* ================= Journey, Activities & Skills ================= */}
        <div className="contents">
          {/* IBA Journey & Campus Activities */}
          {activities.length > 0 ? (
            <div className="bg-[#0F0F11]/80 border border-brand-500/20 rounded-xl p-3.5 sm:p-4 backdrop-blur-sm shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-md bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
                    <Trophy className="w-3 h-3" />
                  </div>
                  <div>
                    <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                      IBA Journey & Activities
                    </h2>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-amber-400">
                  RU Campus
                </span>
              </div>

              <div className="space-y-2">
                {activities.map((act, idx) => (
                  <div
                    key={`${act.name}-${idx}`}
                    className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800/90 hover:border-brand-500/30 transition-all"
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        {act.activity_type}
                      </span>
                      {act.result && (
                        <span className="text-[11px] font-semibold text-emerald-400">
                          {act.result}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-slate-100 text-xs">
                      {act.name}
                    </h3>
                    {act.role && (
                      <p className="text-[11px] text-brand-300 mt-0.5">
                        Role: <span className="font-medium text-slate-300">{act.role}</span>
                      </p>
                    )}
                    {act.organization && (
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Organized by: {act.organization}
                      </p>
                    )}
                    {(act.start_date || act.end_date) && (
                      <div className="text-[10px] font-mono text-slate-500 mt-1.5 pt-1 border-t border-slate-800/60">
                        {act.start_date} {act.end_date ? `– ${act.end_date}` : ''}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : isPreview ? (
            <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-3 text-center text-slate-400 text-xs">
              <span className="font-mono text-[11px] text-slate-400 block mb-0.5">IBA JOURNEY · OPTIONAL</span>
              Add case competitions, clubs, leadership, awards, or student leadership.
            </div>
          ) : null}

          {/* Skills & Interests Chips */}
          {(skills.length > 0 || interests.length > 0 || languages.length > 0) ? (
            <div className="bg-[#0F0F11]/80 border border-brand-500/20 rounded-xl p-3.5 sm:p-4 backdrop-blur-sm shadow-xs">
              <div className="flex items-center gap-2 mb-2.5">
                <div className="w-5 h-5 rounded-md bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-400">
                  <Tag className="w-3 h-3" />
                </div>
                <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                  Skills & Interests
                </h2>
              </div>

              {skills.length > 0 && (
                <div className="mb-2.5">
                  <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 block mb-1.5">
                    Core Competencies
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-brand-500/10 text-brand-300 border border-brand-500/25"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {interests.length > 0 && (
                <div className={languages.length > 0 ? 'mb-2.5' : ''}>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 block mb-1.5">
                    Focus Areas & Passions
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {interests.map((interest) => (
                      <span
                        key={interest}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-900/80 text-slate-300 border border-slate-700/80"
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {languages.length > 0 && (
                <div>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 block mb-1.5">
                    Languages
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {languages.map((lang) => (
                      <span
                        key={lang}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 font-mono"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : isPreview ? (
            <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-3 text-center text-slate-400 text-xs">
              <span className="font-mono text-[11px] text-slate-400 block mb-0.5">SKILLS & INTERESTS · EMPTY</span>
              Add skills and functional specialties to be discoverable by industry peers.
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
