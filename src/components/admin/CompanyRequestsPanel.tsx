import React, { useEffect, useState } from 'react';
import { adminProfileService, CompanyRequest } from '../../services/admin-profile-service';
import { AlertTriangle, Building2, Briefcase, ArrowRight, X } from 'lucide-react';
import { getSupabase } from '../../lib/supabase';

interface CustomRoleRequest {
  id: string;
  job_title: string;
  person_name?: string;
  profile_id?: string;
  submitted_at?: string;
}

export const CompanyRequestsPanel: React.FC<{
  onGoToCompanies?: () => void;
  onGoToRoles?: () => void;
  onOpenProfile?: (profileId: string) => void;
}> = ({ onGoToCompanies, onGoToRoles, onOpenProfile }) => {
  const [companyRequests, setCompanyRequests] = useState<CompanyRequest[]>([]);
  const [roleRequests, setRoleRequests] = useState<CustomRoleRequest[]>([]);
  const [error, setError] = useState('');
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    // Load company requests
    adminProfileService.companyRequests()
      .then(setCompanyRequests)
      .catch((err: Error) => setError(err.message));

    // Load custom (non-catalog) job titles from recent submissions
    const client = getSupabase();
    if (!client) return;
    void client
      .from('staging_submissions')
      .select('id, profile_id, submission_data, submitted_at')
      .eq('status', 'pending')
      .order('submitted_at', { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (!data) return;
        const custom: CustomRoleRequest[] = [];
        for (const row of data) {
          try {
            const parsed = typeof row.submission_data === 'string'
              ? JSON.parse(row.submission_data)
              : row.submission_data;
            const roles: any[] = parsed?.roles || parsed?.employment_history || [];
            for (const r of roles) {
              if (r?.job_title && typeof r.job_title === 'string') {
                custom.push({
                  id: `${row.id}-${r.job_title}`,
                  job_title: r.job_title,
                  person_name: parsed?.full_name || parsed?.name || undefined,
                  profile_id: row.profile_id || undefined,
                  submitted_at: row.submitted_at || undefined,
                });
              }
            }
          } catch {
            // ignore parse errors
          }
        }
        // Deduplicate by job_title
        const seen = new Set<string>();
        setRoleRequests(
          custom.filter((r) => {
            const key = r.job_title.toLowerCase().trim();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          }).slice(0, 5)
        );
      });
  }, []);

  const visibleCompany = companyRequests.filter((r) => !dismissed.has(`company-${r.id}`));
  const visibleRoles = roleRequests.filter((r) => !dismissed.has(`role-${r.id}`));

  if (error) return <p className="text-xs text-rose-300 mb-4">{error}</p>;
  if (visibleCompany.length === 0 && visibleRoles.length === 0) return null;

  return (
    <div className="space-y-3">
      {/* Company data needed */}
      {visibleCompany.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Building2 className="w-4 h-4 text-amber-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-amber-100">New companies need data</h3>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-200 border border-amber-400/30">
                    {visibleCompany.length}
                  </span>
                </div>
                <p className="text-[11px] text-amber-200/70 mt-0.5">
                  Alumni entered companies not yet in the catalog. Add them under <strong className="text-amber-100">Companies</strong> so analytics stay accurate.
                </p>
              </div>
            </div>
            {onGoToCompanies && (
              <button
                type="button"
                onClick={onGoToCompanies}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-100 text-[11px] font-semibold transition-colors flex-shrink-0 cursor-pointer"
              >
                Go to Companies
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
          <ul className="mt-3 space-y-1.5">
            {visibleCompany.map((req) => (
              <li
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-400/15 text-xs text-amber-50"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Building2 className="w-3 h-3 text-amber-400 flex-shrink-0" />
                  <strong className="truncate">{req.company_name}</strong>
                  {req.person_name && <span className="text-amber-300/60 truncate">· {req.person_name}</span>}
                  {req.source && <span className="text-amber-300/40 truncate">· {req.source}</span>}
                </span>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {req.profile_id && onOpenProfile && (
                    <button
                      type="button"
                      onClick={() => onOpenProfile(req.profile_id as string)}
                      className="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-400/30 text-amber-100 text-[10px] font-semibold hover:bg-amber-500/30 cursor-pointer transition-colors"
                    >
                      Edit profile
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDismissed((prev) => new Set([...prev, `company-${req.id}`]))}
                    className="text-amber-400/50 hover:text-amber-200 cursor-pointer"
                    aria-label="Dismiss"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Custom role titles need cataloging */}
      {visibleRoles.length > 0 && (
        <div className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-500/10 to-purple-500/5 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-violet-500/20 border border-violet-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Briefcase className="w-4 h-4 text-violet-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-violet-100">New job titles need cataloging</h3>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-violet-500/20 text-violet-200 border border-violet-400/30">
                    {visibleRoles.length}
                  </span>
                </div>
                <p className="text-[11px] text-violet-200/70 mt-0.5">
                  Alumni used custom job titles not in the catalog. Add them under <strong className="text-violet-100">Sectors &amp; Roles</strong> for accurate analytics.
                </p>
              </div>
            </div>
            {onGoToRoles && (
              <button
                type="button"
                onClick={onGoToRoles}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/30 text-violet-100 text-[11px] font-semibold transition-colors flex-shrink-0 cursor-pointer"
              >
                Go to Roles
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
          <ul className="mt-3 space-y-1.5">
            {visibleRoles.map((req) => (
              <li
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-violet-500/10 border border-violet-400/15 text-xs text-violet-50"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Briefcase className="w-3 h-3 text-violet-400 flex-shrink-0" />
                  <strong className="truncate">{req.job_title}</strong>
                  {req.person_name && <span className="text-violet-300/60 truncate">· {req.person_name}</span>}
                </span>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {req.profile_id && onOpenProfile && (
                    <button
                      type="button"
                      onClick={() => onOpenProfile(req.profile_id as string)}
                      className="px-2 py-1 rounded-lg bg-violet-500/20 border border-violet-400/30 text-violet-100 text-[10px] font-semibold hover:bg-violet-500/30 cursor-pointer transition-colors"
                    >
                      Edit profile
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDismissed((prev) => new Set([...prev, `role-${req.id}`]))}
                    className="text-violet-400/50 hover:text-violet-200 cursor-pointer"
                    aria-label="Dismiss"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Action guide */}
      {(visibleCompany.length > 0 || visibleRoles.length > 0) && (
        <div className="rounded-xl border border-slate-700/50 bg-slate-900/40 px-4 py-3 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
          <div className="text-[11px] text-slate-400 leading-relaxed">
            <strong className="text-slate-300">Admin action needed:</strong>{' '}
            1. Go to <strong className="text-amber-300">Companies</strong> or <strong className="text-violet-300">Sectors &amp; Roles</strong> to add the missing data.{' '}
            2. Open the alumni profile to update their record.{' '}
            3. Approve the profile to make it live.
          </div>
        </div>
      )}
    </div>
  );
};
