import React from 'react';
import { ArrowRight, Check, GraduationCap } from 'lucide-react';
import { useGuidebook } from '../../hooks/useGuidebook';
import {
  EMPTY_PLACEHOLDER,
  formatCardStipendShort,
  formatField,
  getInternshipsForCompany,
  getShortProgrammeName,
} from './logic';
import { ProgrammeLogo } from './ProgrammeLogo';

export interface CompanyInternshipsProps {
  /** Directory company id (public.companies.id). */
  companyId: string;
  companyName: string;
  onSelectInternship: (id: string) => void;
  onBrowseAll: () => void;
}

/** Guidebook programmes at one company, for its company page. Renders nothing when there are none. */
export const CompanyInternships: React.FC<CompanyInternshipsProps> = ({
  companyId,
  companyName,
  onSelectInternship,
  onBrowseAll,
}) => {
  const { content } = useGuidebook();
  const matches = getInternshipsForCompany(content.internships, companyId);
  if (matches.length === 0) return null;

  return (
    <section aria-label={`Internships at ${companyName}`} className="glass-panel rounded-2xl p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <GraduationCap className="w-5 h-5 text-brand-400 shrink-0" />
          <h2 className="text-base sm:text-lg font-bold text-white tracking-tight truncate">
            Internships at {companyName}
          </h2>
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-brand-500/10 text-brand-300 border border-brand-500/25 tabular-nums shrink-0">
            {matches.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onBrowseAll}
          className="text-xs font-medium text-brand-400 hover:text-brand-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Guidebook →
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {matches.map((entry) => {
          const setting = entry.work_setting && entry.work_setting !== 'Unknown' ? entry.work_setting : EMPTY_PLACEHOLDER;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => onSelectInternship(entry.id)}
              className="w-full text-left bg-[#141416]/70 hover:bg-white/[0.03] border border-slate-800 hover:border-brand-500/40 rounded-xl p-4 transition-all group flex items-start justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                <ProgrammeLogo entry={entry} size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="text-sm sm:text-base font-bold text-white group-hover:text-brand-300 transition-colors">
                      {getShortProgrammeName(entry.programme)}
                    </span>
                    {entry.flagship && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#241b12] text-[#f59e0b] border border-[#784912]">
                        Flagship
                      </span>
                    )}
                    {entry.verified && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#0b2420] text-[#34d399] border border-[#125846]">
                        <Check className="w-3 h-3" /> Verified
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {formatField(entry.duration_text)} · {setting} · {formatField(entry.hq_location)}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">Stipend: {formatCardStipendShort(entry)}</p>
                </div>
              </div>
              <span className="w-8 h-8 rounded-full bg-slate-800/80 border border-slate-700/80 group-hover:bg-[#157F4A] group-hover:border-transparent text-slate-400 group-hover:text-white flex items-center justify-center shrink-0 transition-all mt-1">
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
