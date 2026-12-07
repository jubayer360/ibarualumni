import React, { useState, useMemo, useCallback, useRef } from 'react';
import { useDismissOnOutside } from '../../hooks/useDismissOnOutside';
import { 
  Building2, 
  MapPin, 
  ExternalLink, 
  ArrowLeft, 
  ArrowRight, 
  Users, 
  GraduationCap, 
  Briefcase, 
  ChevronDown,
  Search
} from 'lucide-react';
import { sortByLabel } from '../../lib/sort-alpha';
import { organizationService } from '../../services/organization-service';
import { profileService } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';
import { CompanyLogo } from '../shared/CompanyLogo';
import { isVerifiedProfile, VerifiedBadge } from '../shared/VerifiedBadge';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { useFullDirectory } from '../../lib/directory-access';
import { AppTab } from '../../lib/router';
import { MembersOnlyCard } from '../shared/MembersOnlyGate';
import { EMPLOYMENT_TYPE_LABELS } from '../../types/database.types';
import { CorrectionsPanel } from '../shared/CorrectionsPanel';
import { CompanyInternships } from '../guidebook/CompanyInternships';

interface CompanyProfileViewProps {
  selectedSlug?: string;
  onSelectCompany: (slug: string) => void;
  onSelectProfile: (slug: string) => void;
  onSelectBatch: (code: string) => void;
  onBackToDirectory: () => void;
  onSelectInternship: (id: string) => void;
  onNavigate: (tab: AppTab, param?: string) => void;
}

export const CompanyProfileView: React.FC<CompanyProfileViewProps> = ({
  selectedSlug,
  onSelectCompany,
  onSelectProfile,
  onSelectBatch,
  onBackToDirectory,
  onSelectInternship,
  onNavigate
}) => {
  const [sortBy, setSortBy] = useState<'batch_desc' | 'batch_asc' | 'name' | 'role'>('batch_desc');
  const [showAllAlumni, setShowAllAlumni] = useState(false);
  const [companySwitcherOpen, setCompanySwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const closeSwitcher = useCallback(() => setCompanySwitcherOpen(false), []);
  useDismissOnOutside(switcherRef, companySwitcherOpen, closeSwitcher);
  const [companySearchQuery, setCompanySearchQuery] = useState('');
  const liveTick = useLiveRecords();
  const fullDirectory = useFullDirectory();

  const allOrganizations = organizationService.getAllOrganizations();
  const industries = organizationService.getAllIndustries();
  const batches = batchService.getAllBatches();

  // Resolve current organization
  const currentSlug = selectedSlug || '';
  const org = (currentSlug ? (organizationService.getOrganizationBySlug(currentSlug) || organizationService.findCanonicalOrganization(currentSlug)) : undefined) || allOrganizations[0];

  const industry = industries.find(i => i.id === org?.industry_id);

  // Derive alumni for this organization
  const alumni = useMemo(() => {
    if (!org) return [];
    return profileService.getAlumniByOrganization(org.id);
  }, [org?.id, liveTick]);

  // Compute analytics dynamically from real relational data
  const analytics = useMemo(() => {
    if (!org) {
      return {
        batchList: [],
        roleList: [],
        rolesCount: 0,
      };
    }

    // 1. Batches representation
    const batchMap = new Map<string, number>();
    alumni.forEach(a => {
      batchMap.set(a.batch_id, (batchMap.get(a.batch_id) || 0) + 1);
    });

    const batchList = batches
      .map(b => ({
        batch: b,
        count: batchMap.get(b.id) || 0
      }))
      .filter(item => item.count > 0)
      .sort((a, b) => a.batch.code.localeCompare(b.batch.code));

    // 2. Roles breakdown - completely dynamic based on alumni roles at this company
    const roleCounts = new Map<string, number>();
    alumni.forEach(a => {
      const full = profileService.getFullRecordById(a.id);
      const emp = full?.employment.find(e => 
        e.organization_id === org.id 
        || e.company_id === org.id 
        || (org.name && e.custom_company_name?.toLowerCase() === org.name.toLowerCase())
      );
      const rawTitle = (emp?.job_title || a.current_job_title || '').trim();
      if (rawTitle && rawTitle.toLowerCase() !== 'alumnus') {
        roleCounts.set(rawTitle, (roleCounts.get(rawTitle) || 0) + 1);
      } else {
        roleCounts.set('Other Roles', (roleCounts.get('Other Roles') || 0) + 1);
      }
    });

    const colorPalette = [
      '#157F4A', '#8B5CF6', '#06B6D4', '#10B981', '#F59E0B', 
      '#EC4899', '#6366F1', '#14B8A6', '#F97316', '#737373'
    ];

    const sortedRoles = Array.from(roleCounts.entries())
      .sort((a, b) => b[1] - a[1]);

    const dynamicRoles = sortedRoles.map(([name, count], idx) => ({
      name,
      count,
      color: colorPalette[idx % colorPalette.length]
    }));

    return {
      batchList,
      roleList: dynamicRoles,
      rolesCount: roleCounts.size
    };
  }, [alumni, batches, org?.id, org?.name]);

  // Sorted Alumni List
  const sortedAlumni = useMemo(() => {
    const list = [...alumni];
    if (sortBy === 'name') {
      list.sort((a, b) => a.display_name.localeCompare(b.display_name));
    } else if (sortBy === 'role') {
      list.sort((a, b) => (a.current_job_title || '').localeCompare(b.current_job_title || ''));
    } else if (sortBy === 'batch_asc') {
      list.sort((a, b) => a.batch_id.localeCompare(b.batch_id));
    } else {
      list.sort((a, b) => b.batch_id.localeCompare(a.batch_id));
    }
    return list;
  }, [alumni, sortBy]);

  const displayedAlumni = showAllAlumni ? sortedAlumni : sortedAlumni.slice(0, 5);
  const maxBatchCount = Math.max(...analytics.batchList.map(b => b.count), 1);

  const totalAlumniCount = alumni.length || 1;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let accumulatedOffset = 0;

  const filteredOrgs = sortByLabel(
    allOrganizations.filter(o =>
      o.name.toLowerCase().includes(companySearchQuery.toLowerCase()) ||
      o.slug.includes(companySearchQuery.toLowerCase())
    ),
    (o) => o.name
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 animate-in fade-in duration-200">
      {/* 1. Back to Search Header */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <button
          onClick={onBackToDirectory}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer group"
        >
          <ArrowLeft className="w-3.5 h-3.5 stroke-[2] group-hover:-translate-x-1 transition-transform" />
          <span>Back to companies</span>
        </button>

        {/* Company Switcher Trigger */}
        <div className="relative" ref={switcherRef}>
          <button
            onClick={() => setCompanySwitcherOpen(!companySwitcherOpen)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-brand-300 bg-[#141416]/70 border border-slate-800 hover:border-slate-700 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 text-brand-400" />
            <span>Switch company</span>
            <ChevronDown className="w-3 h-3 text-slate-500" />
          </button>

          {companySwitcherOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-[#0F0F11]/95 backdrop-blur-xl border border-slate-700 rounded-xl shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search companies..."
                  value={companySearchQuery}
                  onChange={(e) => setCompanySearchQuery(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
                />
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1">
                {filteredOrgs.map(o => (
                  <button
                    key={o.id}
                    onClick={() => {
                      onSelectCompany(o.slug);
                      setCompanySwitcherOpen(false);
                      setCompanySearchQuery('');
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                      o.id === org.id
                        ? 'bg-brand-600/20 text-brand-300 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span className="truncate">{o.name}</span>
                    {fullDirectory && (
                      <span className="text-[10px] font-mono text-slate-500">
                        {profileService.getAlumniByOrganization(o.id).length}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Company Profile Header */}
      <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl sm:rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-[0_12px_40px_-15px_rgba(0,0,0,0.6)] mb-6 sm:mb-8 backdrop-blur-md">
        <div className="absolute -top-24 -right-24 w-80 h-80 bg-brand-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6 min-w-0">
            <div className="w-28 h-28 sm:w-32 sm:h-32 bg-white rounded-2xl p-4 shadow-xl flex items-center justify-center flex-shrink-0 overflow-hidden border border-slate-200">
              <CompanyLogo companyName={org.name} logoUrl={org.logo_url} size="fill" className="w-full h-full" />
            </div>

            {/* Company Metadata */}
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight mb-2">
                {org.name}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mb-3">
                <span className="flex items-center gap-1.5 font-medium">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>{industry?.name ? industry.name.split(' ')[0] : 'FMCG'}</span>
                </span>
                {org.country?.trim() && (
                  <>
                    <span className="text-slate-600">•</span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{org.country.trim()}</span>
                    </span>
                  </>
                )}
                {org.website && (
                  <>
                    <span className="text-slate-600">•</span>
                    <a
                      href={org.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[#3B82F6] hover:underline font-medium"
                    >
                      <ExternalLink className="w-3 h-3 text-[#3B82F6]" />
                      <span>{org.website.replace('https://', '').replace('http://', '').replace('www.', '')}</span>
                    </a>
                  </>
                )}
              </div>

              {org.description?.trim() && (
                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed font-normal">
                  {org.description}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Guidebook programmes at this company are public, like the company itself. */}
      <div className="mb-6 sm:mb-8">
        <CompanyInternships
          companyId={org.id}
          companyName={org.name}
          onSelectInternship={onSelectInternship}
          onBrowseAll={() => onNavigate('guidebook')}
        />
      </div>

      {/* Visitors see the company itself; its IBA alumni and counts are for members. */}
      {!fullDirectory ? (
        <MembersOnlyCard
          onNavigate={onNavigate}
          message={`Join or log in to see how many IBA alumni work at ${org.name}, who they are, and their roles.`}
        />
      ) : (
      <>
      {/* 3. Statistics Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 mb-6 sm:mb-8">
        <div className="bg-[#0F0F11]/80 border border-slate-800/80 rounded-2xl p-4 flex items-center gap-3.5 backdrop-blur-sm shadow-sm">
          <div className="w-11 h-11 flex items-center justify-center flex-shrink-0 icon-tile icon-tile--brand">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white leading-none font-sans">
              {alumni.length}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-normal">
              IBA Alumni
            </div>
          </div>
        </div>

        <div className="bg-[#0F0F11]/80 border border-slate-800/80 rounded-2xl p-4 flex items-center gap-3.5 backdrop-blur-sm shadow-sm">
          <div className="w-11 h-11 flex items-center justify-center flex-shrink-0 icon-tile icon-tile--purple">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white leading-none font-sans">
              {analytics.batchList.length}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-normal">
              Batches
            </div>
          </div>
        </div>

        <div className="bg-[#0F0F11]/80 border border-slate-800/80 rounded-2xl p-4 flex items-center gap-3.5 backdrop-blur-sm shadow-sm">
          <div className="w-11 h-11 flex items-center justify-center flex-shrink-0 icon-tile icon-tile--teal">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white leading-none font-sans">
              {analytics.rolesCount}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-normal">
              Different Roles
            </div>
          </div>
        </div>
      </div>

      {/* 4. Analytics Panels: Batch Distribution & Dynamic Roles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-8">
        {/* Panel 1: Alumni by Batch */}
        <div className="bg-[#0F0F11]/80 border border-slate-800/80 rounded-2xl sm:rounded-3xl p-5 sm:p-6 backdrop-blur-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-6">
              <h3 className="font-bold text-white text-sm sm:text-base tracking-tight">
                Alumni by Batch
              </h3>
              <button
                onClick={onBackToDirectory}
                className="text-xs text-brand-400 hover:text-brand-300 font-medium cursor-pointer"
              >
                View all →
              </button>
            </div>

            <div className="h-40 flex items-end justify-between gap-2 px-1 pt-6 pb-2 border-b border-slate-800/80">
              {analytics.batchList.map((item) => {
                const heightPct = Math.round((item.count / maxBatchCount) * 100);
                return (
                  <div
                    key={item.batch.id}
                    onClick={() => onSelectBatch(item.batch.code.toLowerCase())}
                    className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-slate-200 mb-1.5 group-hover:text-brand-300 transition-colors">
                      {item.count}
                    </span>
                    <div
                      style={{ height: `${heightPct}%`, minHeight: '12px' }}
                      className="w-full max-w-[42px] bg-[#2563EB] group-hover:bg-[#3B82F6] rounded-t-md transition-all shadow-sm"
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 px-1 pt-2">
              {analytics.batchList.map((item) => (
                <div
                  key={item.batch.id}
                  onClick={() => onSelectBatch(item.batch.code.toLowerCase())}
                  className="flex-1 text-center text-[11px] font-mono text-slate-400 hover:text-white cursor-pointer transition-colors"
                >
                  {item.batch.name}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Panel 2: Dynamic Roles at Company */}
        <div className="bg-[#0F0F11]/80 border border-slate-800/80 rounded-2xl sm:rounded-3xl p-5 sm:p-6 backdrop-blur-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="font-bold text-white text-sm sm:text-base tracking-tight">
                Roles at {org.name}
              </h3>
              <span className="text-xs text-slate-400 font-normal">
                {analytics.rolesCount} {analytics.rolesCount === 1 ? 'Role' : 'Unique Roles'}
              </span>
            </div>

            {analytics.roleList.length === 0 ? (
              <div className="h-40 flex items-center justify-center text-xs text-slate-500">
                No roles recorded yet
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-6 py-2">
                <div className="relative w-36 h-36 flex-shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="transparent"
                      stroke="#262626"
                      strokeWidth="13"
                    />
                    {(() => {
                      let offsetAcc = 0;
                      return analytics.roleList.map((role) => {
                        const pct = role.count / totalAlumniCount;
                        const strokeLength = pct * circumference;
                        const offset = offsetAcc;
                        offsetAcc += strokeLength;

                        return (
                          <circle
                            key={role.name}
                            cx="50"
                            cy="50"
                            r={radius}
                            fill="transparent"
                            stroke={role.color}
                            strokeWidth="13"
                            strokeDasharray={`${strokeLength} ${circumference}`}
                            strokeDashoffset={-offset}
                            className="transition-all duration-300 hover:opacity-90"
                          />
                        );
                      });
                    })()}
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="text-xl sm:text-2xl font-extrabold text-white leading-none">
                      {alumni.length}
                    </span>
                    <span className="text-[11px] text-slate-400 font-normal mt-0.5">
                      Alumni
                    </span>
                  </div>
                </div>

                <div className="flex-1 w-full space-y-2 min-w-0 max-h-48 overflow-y-auto pr-1">
                  {analytics.roleList.map((role) => (
                    <div key={role.name} className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: role.color }}
                        />
                        <span className="text-slate-300 font-medium truncate" title={role.name}>
                          {role.name}
                        </span>
                      </div>
                      <span className="text-slate-200 font-semibold font-mono text-right flex-shrink-0">
                        {role.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 5. Alumni List */}
      <div className="bg-[#0F0F11]/80 border border-slate-800/90 rounded-2xl sm:rounded-3xl p-5 sm:p-7 backdrop-blur-sm shadow-xl mb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/70">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              People at {org.name}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-slate-800/90 border border-slate-700/80 text-slate-300">
              {alumni.length}
            </span>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-xs text-slate-400 font-medium">Sort by:</span>
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="appearance-none bg-[#141416]/70 border border-slate-700/80 hover:border-slate-600 rounded-lg pl-3 pr-8 py-1.5 text-xs font-medium text-white focus:outline-none focus:border-brand-500 cursor-pointer transition-colors shadow-sm"
              >
                <option value="batch_desc">Batch (Newest)</option>
                <option value="batch_asc">Batch (Oldest)</option>
                <option value="name">Name (A–Z)</option>
                <option value="role">Role</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="space-y-3 pt-5">
          {displayedAlumni.map((alumnus) => {
            const batch = batches.find(b => b.id === alumnus.batch_id);
            const fullRecord = profileService.getFullRecordById(alumnus.id);
            const emp = fullRecord?.employment.find(e => e.organization_id === org.id);
            const dept = emp?.department || 'Operations';

            return (
              <div
                key={alumnus.id}
                onClick={() => onSelectProfile(alumnus.slug)}
                className="w-full min-w-0 rounded-xl p-3.5 sm:p-4 bg-[#141416]/75 border border-slate-800/80 hover:border-brand-500/40 hover:bg-[#18181B]/75 transition-all flex items-center justify-between gap-4 cursor-pointer group select-none shadow-sm"
              >
                <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden bg-slate-800 border border-slate-700/60 flex-shrink-0 relative">
                    {alumnus.avatar_url ? (
                      <img
                        src={alumnus.avatar_url}
                        alt={alumnus.display_name}
                        className="w-full h-full object-cover object-top"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-tr from-brand-900 to-indigo-900 flex items-center justify-center font-bold text-white text-lg font-mono">
                        {alumnus.display_name.charAt(0)}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <h3 className="break-words font-bold leading-snug text-white text-sm sm:text-base group-hover:text-brand-300 transition-colors tracking-tight">
                      {alumnus.official_name || alumnus.display_name}
                      {isVerifiedProfile(alumnus) && <VerifiedBadge className="ml-1.5 w-4 h-4 align-[-2px]" />}
                    </h3>
                    {fullDirectory && (
                    <div className="text-xs text-slate-400 font-medium">
                      {batch ? batch.name : 'IBA Alumnus'}
                    </div>
                    )}
                  </div>
                </div>

                {fullDirectory && (
                <div className="hidden sm:block min-w-0 text-left space-y-0.5 max-w-[240px]">
                  <div className="text-xs sm:text-sm font-semibold text-slate-200 truncate">
                    {emp?.job_title || alumnus.current_job_title}
                  </div>
                  <div className="text-xs text-slate-400 font-normal truncate">
                    {(emp?.employment_type && EMPLOYMENT_TYPE_LABELS[emp.employment_type]) || dept}
                  </div>
                </div>
                )}

                {fullDirectory && (
                <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400 flex-shrink-0">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 stroke-[2]" />
                  <span>{alumnus.location_city || 'Dhaka'}</span>
                </div>
                )}

                <div className="flex-shrink-0 pl-1">
                  <div className="w-9 h-9 rounded-full bg-[#18181B] group-hover:bg-[#157F4A] border border-slate-800/80 group-hover:border-transparent text-slate-400 group-hover:text-white flex items-center justify-center transition-all shadow-sm">
                    <ArrowRight className="w-4 h-4 stroke-[2]" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {alumni.length > 5 && (
          <div className="text-center pt-7">
            <button
              onClick={() => setShowAllAlumni(!showAllAlumni)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-xs font-semibold bg-[#18181B] border border-brand-500/40 hover:bg-[#157F4A] hover:border-transparent text-white shadow-lg transition-all cursor-pointer"
            >
              <span>{showAllAlumni ? 'Show less' : `View all ${alumni.length} alumni`}</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>
        )}
      </div>
      </>
      )}

      {org && <CorrectionsPanel type="company" targetKey={org.slug} label={org.name} />}
    </div>
  );
};
