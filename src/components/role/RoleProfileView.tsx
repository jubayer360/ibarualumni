import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Briefcase, Calendar } from 'lucide-react';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { isCurrentRole, profileService } from '../../services/profile-service';
import { supabaseDataService } from '../../services/supabase-data-service';
import { batchService } from '../../services/batch-service';
import { organizationService } from '../../services/organization-service';
import { CompanyLogo } from '../shared/CompanyLogo';
import { isVerifiedProfile, VerifiedBadge } from '../shared/VerifiedBadge';
import { pathForRoute } from '../../lib/router';
import { EmploymentHistory } from '../../types/database.types';

interface RoleProfileViewProps {
  selectedSlug?: string;
  onSelectRole: (slug: string) => void;
  onSelectProfile: (slug: string) => void;
}

/** In-app navigation for a plain click; ctrl/cmd/middle clicks open the link normally. */
function plainClick(event: React.MouseEvent, action: () => void) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  action();
}

/** Green "active now" dot, like the online indicator in Messenger. */
const ActiveDot: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`absolute flex h-3.5 w-3.5 ${className}`} title="In this role now">
    <span className="absolute inset-0 rounded-full bg-emerald-400/60 animate-ping" />
    <span className="relative h-3.5 w-3.5 rounded-full border-2 border-[#0F0F11] bg-emerald-400" />
  </span>
);

function roleYears(role: EmploymentHistory): string {
  const start = role.start_date || '';
  const end = isCurrentRole(role) ? 'Present' : role.end_date || '';
  return [start, end].filter(Boolean).join(' – ');
}

export const RoleProfileView: React.FC<RoleProfileViewProps> = ({
  selectedSlug = '',
  onSelectRole,
  onSelectProfile,
}) => {
  const liveTick = useLiveRecords();
  const slug = selectedSlug.trim().toLowerCase();
  const [catalogName, setCatalogName] = useState('');

  const holders = useMemo(() => profileService.getRoleHolders(slug), [slug, liveTick]);
  const summaries = useMemo(() => profileService.getRoleSummaries(), [liveTick]);

  // The role's name comes from the profiles that hold it, or the catalog when nobody does yet.
  const holderRoleName = holders.flatMap((holder) => holder.roles).find((role) => role.job_role_name)?.job_role_name;
  useEffect(() => {
    setCatalogName('');
    if (!slug || holderRoleName) return;
    let cancelled = false;
    void supabaseDataService.fetchJobRoles().then((result) => {
      if (!cancelled) setCatalogName(result.data.find((role) => role.slug.toLowerCase() === slug)?.name || '');
    });
    return () => {
      cancelled = true;
    };
  }, [slug, holderRoleName]);

  const roleName = holderRoleName || catalogName;
  const currentCount = holders.filter((holder) => holder.isCurrent).length;

  // /roles: every role that appears on a profile.
  if (!slug) {
    return (
      <div className="w-full max-w-4xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-10 animate-in fade-in duration-200">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">Roles</h1>
        <p className="text-sm text-slate-400 mt-1 mb-6">Roles IBA alumni hold or have held.</p>
        {summaries.length === 0 ? (
          <div className="glass-panel p-10 rounded-2xl text-center border border-slate-800 text-sm text-slate-400">
            No roles linked to profiles yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {summaries.map((summary) => (
              <a
                key={summary.slug}
                href={pathForRoute('roles', summary.slug)}
                onClick={(event) => plainClick(event, () => onSelectRole(summary.slug))}
                className="group flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#0F0F11]/75 p-4 transition-colors hover:border-brand-500/40"
              >
                <div className="min-w-0">
                  <h2 className="truncate text-sm sm:text-base font-bold text-white group-hover:text-brand-300">{summary.name}</h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {summary.total} {summary.total === 1 ? 'person' : 'people'}
                    {summary.current > 0 && <span className="text-emerald-400"> · {summary.current} now</span>}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 flex-shrink-0 text-slate-500 group-hover:text-brand-300" />
              </a>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-10 animate-in fade-in duration-200">
      <a
        href={pathForRoute('roles')}
        onClick={(event) => plainClick(event, () => onSelectRole(''))}
        className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors group"
      >
        <ArrowLeft className="w-3.5 h-3.5 stroke-[2] group-hover:-translate-x-1 transition-transform" />
        <span>All roles</span>
      </a>

      <div className="mb-7 flex items-start gap-3">
        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center icon-tile icon-tile--brand">
          <Briefcase className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="break-words text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            {roleName || 'Role'}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {holders.length} {holders.length === 1 ? 'person is or was' : 'people are or were'} in this role
            {currentCount > 0 && (
              <span className="text-emerald-400"> · {currentCount} now</span>
            )}
          </p>
        </div>
      </div>

      {holders.length === 0 ? (
        <div className="glass-panel p-10 rounded-2xl text-center border border-slate-800">
          <p className="text-sm text-slate-300 font-medium">
            {roleName ? 'Nobody in the directory holds this role yet.' : 'This role does not exist.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3 w-full min-w-0">
          {holders.map(({ profile, roles, isCurrent }) => {
            const batch = batchService.getBatchById(profile.batch_id);
            const latest = roles.find(isCurrentRole) || roles[0];
            const companyName = latest.custom_company_name
              || organizationService.getOrganizationById(latest.organization_id)?.name
              || '';
            const org = latest.company_id ? organizationService.getOrganizationById(latest.company_id) : undefined;

            return (
              <a
                key={profile.id}
                href={pathForRoute('alumni', profile.slug)}
                onClick={(event) => plainClick(event, () => onSelectProfile(profile.slug))}
                className="group flex w-full min-w-0 items-center gap-3 sm:gap-4 rounded-2xl border border-slate-800/80 bg-[#0F0F11]/75 p-3.5 sm:p-4 transition-colors hover:border-brand-500/40 hover:bg-[#18181B]/80"
              >
                <div className="relative flex-shrink-0">
                  <div className="h-14 w-14 sm:h-16 sm:w-16 overflow-hidden rounded-xl border border-slate-700/60 bg-slate-800">
                    {profile.avatar_url ? (
                      <img src={profile.avatar_url} alt={profile.display_name} className="h-full w-full object-cover object-top" loading="lazy" decoding="async" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-tr from-brand-900 to-indigo-900 font-mono text-xl font-bold text-white">
                        {profile.display_name.charAt(0)}
                      </div>
                    )}
                  </div>
                  {isCurrent && <ActiveDot className="-bottom-1 -right-1" />}
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <h2 className="min-w-0 truncate text-[15px] sm:text-lg font-bold tracking-tight text-white group-hover:text-brand-300">
                      {profile.official_name || profile.display_name}
                    </h2>
                    {isVerifiedProfile(profile) && <VerifiedBadge className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />}
                  </div>
                  {batch && <div className="truncate text-xs font-medium text-slate-400">{batch.name}</div>}
                  {companyName && (
                    <div className="flex min-w-0 items-center gap-1.5 pt-0.5 text-xs text-slate-300">
                      <CompanyLogo companyName={companyName} logoUrl={org?.logo_url} size="sm" />
                      <span className="truncate">{companyName}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 pt-0.5 text-[11px] font-mono text-slate-400">
                    <Calendar className="h-3 w-3 flex-shrink-0 text-slate-500" />
                    <span className="truncate">{roleYears(latest)}</span>
                    {isCurrent ? (
                      <span className="ml-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 text-[9px] uppercase text-emerald-300">Current</span>
                    ) : (
                      <span className="ml-1 rounded border border-slate-700 bg-slate-800 px-1.5 text-[9px] uppercase text-slate-400">Former</span>
                    )}
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
};
