import React from 'react';
import { InternshipEntry } from './types';
import {
  EMPTY_PLACEHOLDER,
  formatCardStipendShort,
  formatField,
  getAlumniCountForEntry,
  getShortProgrammeName,
} from './logic';
import { ProgrammeLogo } from './ProgrammeLogo';
import { Users, ArrowRight, Check } from 'lucide-react';
import { useFullDirectory } from '../../lib/directory-access';

interface InternshipCardProps {
  entry: InternshipEntry;
  viewMode: 'grid' | 'list';
  onSelect: (id: string) => void;
}

export const InternshipCard: React.FC<InternshipCardProps> = ({
  entry,
  viewMode,
  onSelect,
}) => {
  const shortProgramme = getShortProgrammeName(entry.programme);
  const fullDirectory = useFullDirectory();
  const alumniCount = getAlumniCountForEntry(entry);
  const hasSiteCompany = alumniCount > 0;
  // How many alumni work where is for members, as on company pages.
  const alumniLabel = !hasSiteCompany ? 'No IBA alumni yet' : fullDirectory ? `${alumniCount} IBA alumni` : 'IBA alumni here';

  const durationStr = formatField(
    entry.duration_text ||
      (entry.duration_months ? `${entry.duration_months} months` : '')
  );
  const settingStr =
    entry.work_setting && entry.work_setting !== 'Unknown'
      ? entry.work_setting
      : EMPTY_PLACEHOLDER;
  const hqStr = formatField(entry.hq_location);
  const stipendStr = formatCardStipendShort(entry);

  const displayMajors = entry.majors.length > 0 ? entry.majors.slice(0, 4) : [];

  const metaLine1Parts = [durationStr, settingStr, hqStr];
  if (entry.intakes && entry.intakes.length >= 3) {
    metaLine1Parts.push(`${entry.intakes.length} intakes`);
  }
  const metaLine1 = metaLine1Parts.join(' · ');

  const metaLine2Parts = [stipendStr];
  if (entry.cgpa_min !== null && entry.cgpa_min !== undefined) {
    metaLine2Parts.push(`CGPA ${entry.cgpa_min.toFixed(1)}`);
  }
  const metaLine2 = metaLine2Parts.join(' · ');

  if (viewMode === 'list') {
    return (
      <button
        type="button"
        onClick={() => onSelect(entry.id)}
        className="w-full text-left bg-[#141416]/90 hover:bg-white/[0.03] border border-slate-800 hover:border-brand-500/40 rounded-2xl p-4 sm:p-5 transition-all group flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer"
      >
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <ProgrammeLogo entry={entry} size="md" />
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2">
              <h3 className="text-base font-bold text-white group-hover:text-brand-300 transition-colors">
                {shortProgramme}
              </h3>
              {entry.flagship && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#241b12] text-[#f59e0b] border border-[#784912] whitespace-nowrap">
                  Flagship
                </span>
              )}
              {entry.verified && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#0b2420] text-[#34d399] border border-[#125846] whitespace-nowrap">
                  <Check className="w-3 h-3" /> Verified
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {entry.company} · {entry.industry} · {entry.org_type}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {displayMajors.map((m) => (
                <span
                  key={m}
                  className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#18181B] text-slate-300 border border-[#27272A]"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col md:items-end justify-between gap-2 shrink-0 border-t md:border-t-0 border-slate-800 pt-3 md:pt-0">
          <div className="text-xs text-slate-300 md:text-right">
            <div>{metaLine1}</div>
            <div className="text-slate-400 mt-0.5 tabular-nums">{metaLine2}</div>
          </div>
          <div className="flex items-center gap-3 mt-1">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${
                hasSiteCompany ? 'text-brand-400' : 'text-slate-500'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              {alumniLabel}
            </span>
            <ArrowRight className="w-4 h-4 text-brand-400 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(entry.id)}
      className="w-full text-left bg-[#141416]/90 hover:bg-white/[0.03] border border-slate-800 hover:border-brand-500/40 rounded-2xl p-5 transition-all group flex flex-col justify-between cursor-pointer"
    >
      <div>
        {/* Top Header: Logo + Programme + Company/Industry/OrgType */}
        <div className="flex items-start gap-3.5">
          <ProgrammeLogo entry={entry} size="md" />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-white group-hover:text-brand-300 transition-colors leading-snug truncate">
              {shortProgramme}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {entry.company} · {entry.industry} · {entry.org_type}
            </p>
          </div>
        </div>

        {/* Chips row: Majors + Flagship + Verified */}
        <div className="flex items-center flex-wrap gap-1.5 mt-4">
          {displayMajors.map((major) => (
            <span
              key={major}
              className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#18181B] text-slate-300 border border-[#27272A] whitespace-nowrap"
            >
              {major}
            </span>
          ))}
          {entry.flagship && (
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#241b12] text-[#f59e0b] border border-[#784912] whitespace-nowrap">
              Flagship
            </span>
          )}
          {entry.verified && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#0b2420] text-[#34d399] border border-[#125846] whitespace-nowrap">
              <Check className="w-3 h-3" /> Verified
            </span>
          )}
        </div>

        {/* Metadata lines */}
        <div className="mt-3.5 space-y-1">
          <p className="text-xs text-slate-200 truncate">{metaLine1}</p>
          <p className="text-xs text-slate-400 truncate tabular-nums">
            {metaLine2}
          </p>
        </div>
      </div>

      {/* Footer: Divider + X IBA alumni here + Arrow */}
      <div className="mt-4 pt-3.5 border-t border-slate-800 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${
            hasSiteCompany ? 'text-brand-400' : 'text-slate-500'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span>
            {alumniLabel}
          </span>
        </span>
        <ArrowRight className="w-4 h-4 text-brand-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
      </div>
    </button>
  );
};
