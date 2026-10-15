import React, { useState } from 'react';
import { 
  MapPin, 
  Calendar, 
  GraduationCap, 
  Trophy, 
  Linkedin, 
  Facebook,
  ShieldCheck, 
  Briefcase,
  User, 
  Lock, 
  ExternalLink,
  Tag,
  Sparkles,
  Globe,
  Share2,
  Check,
  Copy,
  Layers,
  MoreHorizontal
} from 'lucide-react';
import { CompanyLogo } from '../shared/CompanyLogo';
import { organizationService } from '../../services/organization-service';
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
  onSuggestRole?: () => void;
}

export const AlumniProfileDisplay: React.FC<AlumniProfileDisplayProps> = ({
  data,
  isPreview = false,
  isMobilePreview = false,
  limited = false,
  onSelectBatch,
  onSelectCompany,
  onSuggestRole
}) => {
  const {
    profile,
    batch,
    employment = [],
    education = [],
    activities = [],
    skills = [],
    interests = [],
    languages = [],
    socials = [],
    jobFunction = ''
  } = data;

  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Determine LinkedIn URL
  const linkedinSocial = socials.find(s => s.platform === 'linkedin');
  const linkedinUrl = linkedinSocial?.url || '';

  // Other social links
  const facebookSocial = socials.find(s => s.platform === 'facebook');
  const websiteSocial = socials.find(s => s.platform === 'website');
  const githubSocial = socials.find(s => s.platform === 'github');

  // Industry resolution
  const primaryEmp = employment.find(e => e.is_current) || employment[0];
  const industryName = primaryEmp?.industry_id === 'ind-fmcg' 
    ? 'FMCG' 
    : primaryEmp?.industry_id === 'ind-fintech' 
    ? 'FinTech' 
    : primaryEmp?.industry_id === 'ind-telecom' 
    ? 'Telecom' 
    : primaryEmp?.industry_id === 'ind-tech'
    ? 'Technology'
    : primaryEmp?.industry_id === 'ind-banking'
    ? 'Banking'
    : '—';

  // Calculate experience span
  const startYear = Number(String(primaryEmp?.start_date || '').slice(0, 4));
  const experienceYears = startYear >= 1950 && startYear <= new Date().getFullYear()
    ? `${Math.max(0, new Date().getFullYear() - startYear)}+ Years`
    : '—';

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setMenuOpen(false);
    setTimeout(() => setCopied(false), 2500);
  };

  const hasAnyContent = Boolean(
    profile.display_name || 
    profile.bio || 
    profile.current_job_title || 
    profile.current_organization_name || 
    employment.length > 0 || 
    education.length > 0 || 
    skills.length > 0
  );

  if (limited) {
    return (
      <div className="w-full max-w-xl">
        <div className="bg-[#070D1F]/95 border border-blue-500/25 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-800 flex-shrink-0">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="w-full h-full object-cover object-top" loading="lazy" decoding="async" />
            ) : (
              <div className="w-full h-full bg-gradient-to-tr from-blue-700 to-indigo-600 flex items-center justify-center text-white text-xl font-semibold">
                {profile.display_name?.charAt(0) || ''}
              </div>
            )}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {profile.display_name}
            </h1>
            {profile.current_organization_name ? (
              <p className="mt-1 text-sm text-slate-300">{profile.current_organization_name}</p>
            ) : (
              <p className="mt-1 text-sm text-slate-500">Company not listed</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full ${isMobilePreview ? 'max-w-[420px] mx-auto text-xs' : 'text-sm'} transition-all`}>
      {/* 1. Profile Hero Card */}
      <div className="bg-[#070D1F]/95 border border-blue-500/25 rounded-2xl p-4 sm:p-5 relative overflow-hidden shadow-[0_8px_32px_-10px_rgba(0,0,0,0.7)] mb-3 backdrop-blur-md">
        {/* Soft atmospheric ambient glow */}
        <div className="absolute -top-16 -right-16 w-60 h-60 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-52 h-52 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Identity & Main Info */}
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
            {/* Profile Avatar */}
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden flex-shrink-0 bg-slate-800 border-2 border-blue-500/35 ring-2 ring-blue-500/15 shadow-md shadow-blue-950/40 relative">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name || 'Alumnus'}
                  className="w-full h-full object-cover object-top"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-tr from-blue-700 via-indigo-600 to-sky-500 flex items-center justify-center font-extrabold text-white text-2xl font-mono">
                  {profile.display_name ? profile.display_name.charAt(0).toUpperCase() : ''}
                </div>
              )}
            </div>

            {/* Profile Text & Identifiers */}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-0.5">
                <h1 className="text-lg sm:text-2xl font-bold text-white tracking-tight leading-snug">
                  {profile.official_name || profile.display_name || (isPreview ? 'Your name' : 'Alumni')}
                </h1>
                
                {/* LinkedIn Badge */}
                {linkedinUrl && (
                  <a
                    href={linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-4 h-4 rounded-xs bg-[#0A66C2] text-white flex items-center justify-center font-bold text-[9px] hover:brightness-110 hover:scale-105 transition-all flex-shrink-0"
                    title="View LinkedIn Profile"
                  >
                    in
                  </a>
                )}

                {/* Facebook Badge */}
                {facebookSocial?.url && (
                  <a
                    href={facebookSocial.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-4 h-4 rounded-xs bg-[#1877F2] text-white flex items-center justify-center font-bold text-[9px] hover:brightness-110 hover:scale-105 transition-all flex-shrink-0"
                    title="View Facebook Profile"
                  >
                    f
                  </a>
                )}

                {/* Verified Alumnus Badge */}
                {(profile.verification_status === 'verified' || profile.verification_status === 'student_id_verified' || profile.verification_status === 'admin_verified') && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-blue-500/15 text-blue-400 border border-blue-500/30">
                    <ShieldCheck className="w-3 h-3 text-blue-400" />
                    Verified
                  </span>
                )}

                {isPreview && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    Live
                  </span>
                )}
              </div>

              {/* Batch & Institutional ID */}
              <div className="flex items-center gap-2 text-xs font-mono text-purple-300 mb-1">
                {batch ? (
                  <button
                    onClick={() => onSelectBatch && onSelectBatch(batch.code.toLowerCase())}
                    className="hover:underline hover:text-purple-200 cursor-pointer font-semibold"
                  >
                    {batch.name}
                  </button>
                ) : (
                  <span className="font-semibold text-purple-400">IBA, University of Rajshahi</span>
                )}
              </div>

              {/* Current Job Title & Organization Row */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                {profile.current_job_title && (
                  <span className="font-semibold text-slate-100">
                    {profile.current_job_title}
                  </span>
                )}

                {profile.current_organization_name && (
                  <button
                    onClick={() => {
                      if (onSelectCompany) {
                        const org = profile.current_organization_id
                          ? organizationService.getOrganizationById(profile.current_organization_id)
                          : organizationService.findCanonicalOrganization(profile.current_organization_name || '');
                        if (org) {
                          onSelectCompany(org.slug);
                          return;
                        }
                        onSelectCompany(profile.current_organization_name!.toLowerCase().replace(/\s+/g, '-'));
                      }
                    }}
                    className="inline-flex items-center gap-1.5 hover:text-blue-400 transition-colors cursor-pointer group"
                  >
                    <CompanyLogo
                      companyName={profile.current_organization_name}
                      logoUrl={profile.current_organization_id ? organizationService.getOrganizationById(profile.current_organization_id)?.logo_url : undefined}
                      size="sm"
                    />
                    <span className="text-slate-200 group-hover:underline">
                      {profile.current_organization_name}
                    </span>
                  </button>
                )}

                {!profile.current_job_title && !profile.current_organization_name && isPreview && (
                  <span className="text-slate-500 italic text-[11px]">
                    No current role specified
                  </span>
                )}

                {(profile.location_city || profile.location_country || profile.district || profile.upazila) && (
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <MapPin className="w-3 h-3 text-slate-500" />
                    <span>
                      {profile.district 
                        ? [profile.union_name, profile.upazila, profile.district].filter(Boolean).join(', ')
                        : (profile.location_city 
                            ? `${profile.location_city}${profile.location_country && profile.location_country !== 'Bangladesh' ? `, ${profile.location_country}` : ''}` 
                            : profile.location_country)}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Structured Metadata Tiles + Actions */}
          <div className="flex flex-wrap md:flex-nowrap items-center justify-between md:justify-end gap-3 pt-2 md:pt-0 border-t md:border-t-0 border-slate-800/60 flex-shrink-0">
            {/* Metadata Pills */}
            <div className="hidden lg:grid grid-cols-2 gap-x-3 gap-y-1 py-1 px-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-[11px] font-mono mr-1">
              <div>
                <span className="text-slate-400 text-[10px] block">INDUSTRY</span>
                <span className="text-blue-300 font-semibold">{industryName}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">FUNCTION</span>
                <span className="text-indigo-300 font-semibold">{jobFunction || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">EXP</span>
                <span className="text-slate-200 font-semibold">{experienceYears}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">BATCH</span>
                <span className="text-purple-300 font-semibold">{batch ? batch.name : '—'}</span>
              </div>
            </div>

            {/* CTAs */}
            <div className="flex items-center gap-2">
              {linkedinUrl ? (
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#0066FF] hover:bg-blue-600 text-white text-xs font-semibold shadow-md shadow-blue-950/50 hover:shadow-blue-500/25 transition-all cursor-pointer"
                >
                  <Linkedin className="w-3.5 h-3.5 fill-white" />
                  <span>Connect</span>
                  <ExternalLink className="w-3 h-3 opacity-80" />
                </a>
              ) : isPreview ? (
                <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-400 font-mono">
                  + Add LinkedIn
                </span>
              ) : null}

              {facebookSocial?.url && (
                <a
                  href={facebookSocial.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#1877F2]/15 hover:bg-[#1877F2]/25 text-[#1877F2] border border-[#1877F2]/30 text-xs font-semibold transition-all cursor-pointer"
                  title="View Facebook Profile"
                >
                  <Facebook className="w-3.5 h-3.5 fill-[#1877F2]" />
                  <span>Facebook</span>
                  <ExternalLink className="w-3 h-3 opacity-80" />
                </a>
              )}

              {/* Action Dropdown Menu */}
              <div className="relative">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(!menuOpen);
                  }}
                  className="w-8 h-8 rounded-xl bg-slate-900/90 border border-slate-700/80 hover:border-blue-500/50 text-slate-300 hover:text-white flex items-center justify-center transition-all cursor-pointer"
                  title="More actions"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>

                {menuOpen && (
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 top-full mt-1.5 w-48 rounded-xl bg-[#070D1F] border border-slate-700/80 shadow-2xl shadow-black p-1 z-50 animate-in fade-in zoom-in-95 duration-150"
                  >
                    <button
                      onClick={handleCopyLink}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                      <span>{copied ? 'Link Copied!' : 'Copy Profile Link'}</span>
                    </button>
                    {batch && onSelectBatch && (
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          onSelectBatch(batch.code.toLowerCase());
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5 text-purple-400" />
                        <span>View {batch.name}</span>
                      </button>
                    )}
                    {facebookSocial?.url && (
                      <a
                        href={facebookSocial.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition-colors"
                      >
                        <Facebook className="w-3.5 h-3.5 text-blue-400" />
                        <span>Facebook Profile</span>
                      </a>
                    )}
                    {websiteSocial?.url && (
                      <a
                        href={websiteSocial.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition-colors"
                      >
                        <Globe className="w-3.5 h-3.5 text-sky-400" />
                        <span>Personal Website</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main Body Grid */}
      <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-2.5' : 'lg:grid-cols-12 gap-3 sm:gap-3.5'} items-start`}>
        {/* ================= LEFT COLUMN: Career Experience, Education & Bio ================= */}
        <div className={`${isMobilePreview ? 'space-y-2.5' : 'lg:col-span-7 space-y-3'}`}>
          {/* About / Bio */}
          {profile.bio ? (
            <div className="bg-[#070D1F]/80 border border-slate-800/80 rounded-xl p-3.5 sm:p-4 backdrop-blur-sm shadow-xs">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-5 h-5 rounded-md bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400">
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
            <div className="bg-[#070D1F]/80 border border-blue-500/20 rounded-xl p-3.5 sm:p-4 backdrop-blur-sm shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-md bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400">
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
                      className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 hover:border-blue-500/50 hover:text-white cursor-pointer"
                    >
                      Suggest a role update
                    </button>
                  )}
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    {employment.length} {employment.length === 1 ? 'Role' : 'Roles'}
                  </span>
                </div>
              </div>

              {/* Compact Timeline */}
              <div className="space-y-3 relative pl-5 before:absolute before:inset-y-1.5 before:left-2 before:w-0.5 before:bg-gradient-to-b before:from-blue-500 before:via-blue-500/30 before:to-transparent">
                {employment.map(emp => {
                  const org = organizationService.getOrganizationById(emp.organization_id);
                  const orgName = org?.name || emp.organization_id || profile.current_organization_name || 'Organization';

                  return (
                    <div key={emp.id} className="relative group">
                      {/* Timeline node */}
                      <div className={`absolute -left-5 top-1.5 w-2.5 h-2.5 rounded-full border ${
                        emp.is_current 
                          ? 'bg-blue-500 border-blue-300 ring-2 ring-blue-500/25' 
                          : 'bg-slate-800 border-slate-600'
                      }`} />

                      {/* Card Content */}
                      <div className="bg-slate-900/60 p-3 rounded-lg border border-slate-800/90 group-hover:border-blue-500/40 transition-colors">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <CompanyLogo companyName={orgName} size="sm" />
                            <div className="min-w-0">
                              <h3 className="font-bold text-slate-100 text-xs sm:text-sm truncate">
                                {emp.job_title}
                              </h3>
                              <button
                                onClick={() => {
                                  if (org && onSelectCompany) onSelectCompany(org.slug);
                                }}
                                className="text-[11px] text-blue-400 hover:underline font-medium text-left truncate block"
                              >
                                {orgName}
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 self-start sm:self-auto flex-shrink-0">
                            <Calendar className="w-3 h-3 text-slate-500" />
                            <span>{emp.start_date} – {emp.is_current ? 'Present' : emp.end_date || 'Past'}</span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] uppercase bg-slate-800 text-slate-300 border border-slate-700 ml-1">
                              {EMPLOYMENT_TYPE_LABELS[emp.employment_type] || 'Role'}
                            </span>
                            {emp.is_current && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] uppercase bg-blue-500/15 text-blue-400 border border-blue-500/30 ml-1">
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
            <div className="bg-[#070D1F]/80 border border-blue-500/20 rounded-xl p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight">Experience</h2>
                {onSuggestRole && (
                  <button
                    type="button"
                    onClick={onSuggestRole}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 hover:border-blue-500/50 hover:text-white cursor-pointer"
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
            <div className="bg-[#070D1F]/80 border border-blue-500/20 rounded-xl p-3.5 sm:p-4 backdrop-blur-sm shadow-xs">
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
                      <div className="text-xs text-blue-300 font-medium">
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

        {/* ================= RIGHT COLUMN: Journey, Activities, Skills & Privacy ================= */}
        <div className={`${isMobilePreview ? 'space-y-2.5' : 'lg:col-span-5 space-y-3'}`}>
          {/* IBA Journey & Campus Activities */}
          {activities.length > 0 ? (
            <div className="bg-[#070D1F]/80 border border-blue-500/20 rounded-xl p-3.5 sm:p-4 backdrop-blur-sm shadow-xs">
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
                    className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800/90 hover:border-blue-500/30 transition-all"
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
                      <p className="text-[11px] text-blue-300 mt-0.5">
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
            <div className="bg-[#070D1F]/80 border border-blue-500/20 rounded-xl p-3.5 sm:p-4 backdrop-blur-sm shadow-xs">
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
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-blue-500/10 text-blue-300 border border-blue-500/25"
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

          {/* Institutional Privacy & Data Protection Banner */}
          <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800/80 text-slate-400 flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-md bg-slate-800 border border-slate-700/60 flex items-center justify-center text-slate-400 flex-shrink-0">
              <Lock className="w-3 h-3" />
            </div>
            <p className="text-[11px] leading-snug">
              Official registration and student ID credentials are encrypted & protected under IBA RU Directory Privacy Policies.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
