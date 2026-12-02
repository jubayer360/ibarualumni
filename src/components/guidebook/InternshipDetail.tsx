import React from 'react';
import { GuidebookPlaybook, InternshipEntry } from './types';
import {
  EMPTY_PLACEHOLDER,
  formatCardStipendShort,
  formatExternalLinkLabel,
  formatField,
  formatListField,
  formatStipendDisplay,
  getAlumniCountForEntry,
  getCompanyForEntry,
  getShortProgrammeName,
  WORK_SETTING_LABELS,
} from './logic';
import { ProgrammeLogo } from './ProgrammeLogo';
import { profileService } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';
import { publicBatchName } from '../../lib/batch-label';
import { useFullDirectory } from '../../lib/directory-access';
import { AppTab } from '../../lib/router';
import { MembersOnlyCard } from '../shared/MembersOnlyGate';
import { isVerifiedProfile, VerifiedBadge } from '../shared/VerifiedBadge';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  MapPin,
} from 'lucide-react';

interface InternshipDetailProps {
  entry: InternshipEntry;
  playbook: GuidebookPlaybook;
  onBack: () => void;
  onNavigateCompany: (slug: string) => void;
  onSelectProfile: (slug: string) => void;
  onNavigate: (tab: AppTab, param?: string) => void;
}

export const InternshipDetail: React.FC<InternshipDetailProps> = ({
  entry,
  playbook,
  onBack,
  onNavigateCompany,
  onSelectProfile,
  onNavigate,
}) => {
  const fullDirectory = useFullDirectory();
  const shortTitle = getShortProgrammeName(entry.programme);
  const siteCompanyRecord = getCompanyForEntry(entry);
  const alumniCount = getAlumniCountForEntry(entry);
  const alumni = siteCompanyRecord && fullDirectory ? profileService.getAlumniByOrganization(siteCompanyRecord.id) : [];

  const durationDisplay = formatField(
    entry.duration_text ||
      (entry.duration_months ? `${entry.duration_months} months` : '')
  );
  const stipendShort = formatCardStipendShort(entry);
  const cgpaDisplay =
    entry.cgpa_min !== null && entry.cgpa_min !== undefined
      ? entry.cgpa_min.toFixed(2)
      : EMPTY_PLACEHOLDER;
  const settingDisplay =
    entry.work_setting && entry.work_setting !== 'Unknown'
      ? entry.work_setting
      : EMPTY_PLACEHOLDER;
  const settingExplanation =
    WORK_SETTING_LABELS[entry.work_setting] || EMPTY_PLACEHOLDER;

  // Summary line under chips (derived strictly from entry fields in JSON)
  const summaryParts: string[] = [];
  if (entry.programme !== shortTitle) {
    summaryParts.push(entry.programme.replace(/^ULIP \((.*)\)$/, '$1'));
  }
  if (entry.stages.length > 0) {
    const lastStage = entry.stages[entry.stages.length - 1];
    if (lastStage && !lastStage.startsWith('(')) {
      summaryParts.push(lastStage);
    }
  } else if (entry.eligibility) {
    summaryParts.push(entry.eligibility);
  }
  const summaryLine =
    summaryParts.length > 0 ? summaryParts.join(' — ') : formatField(entry.eligibility);

  return (
    <div className="space-y-4">
      {/* Back navigation */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs md:text-sm text-slate-400 hover:text-white transition-colors py-1 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to internships</span>
        </button>
      </div>

      {/* Hero Header Card matching detail.png */}
      <section className="glass-panel rounded-2xl p-6 md:p-7">
        <div className="flex flex-col sm:flex-row sm:items-start gap-5">
          <ProgrammeLogo entry={entry} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              {shortTitle}
            </h1>

            <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs md:text-sm text-slate-400 mt-1.5">
              <span>{entry.company}</span>
              <span aria-hidden="true">·</span>
              <span>{entry.industry}</span>
              <span aria-hidden="true">·</span>
              <span>{entry.org_type}</span>
              {siteCompanyRecord ? (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onNavigateCompany(siteCompanyRecord.slug)}
                    className="inline-flex items-center gap-1 text-brand-400 hover:text-brand-300 font-medium transition-colors cursor-pointer"
                  >
                    <span>
                      {alumniCount > 0 && fullDirectory ? `${siteCompanyRecord.name} · ${alumniCount} IBA alumni` : `${siteCompanyRecord.name} company page`}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-500">No IBA alumni here yet</span>
                </>
              )}
            </div>

            {/* Badges row */}
            <div className="flex items-center flex-wrap gap-2 mt-3.5">
              {entry.flagship && (
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#241b12] text-[#f59e0b] border border-[#784912]">
                  Flagship
                </span>
              )}
              {entry.verified ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#0b2420] text-[#34d399] border border-[#125846]">
                  <Check className="w-3 h-3" /> Verified{entry.last_checked ? ` ${entry.last_checked.slice(0, 4)}` : ''}
                </span>
              ) : (
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#1F1F23] text-slate-400 border border-[#27272A]">
                  Unverified circular
                </span>
              )}
              {entry.stages[0] &&
                entry.stages[0].toLowerCase().includes('one function') && (
                  <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#18181B] text-slate-300 border border-[#27272A]">
                    {entry.stages[0]}
                  </span>
                )}
              {entry.majors.map((m) => (
                <span
                  key={m}
                  className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#18181B] text-slate-300 border border-[#27272A]"
                >
                  {m}
                </span>
              ))}
            </div>

            <p className="text-sm text-slate-300 mt-3.5 leading-relaxed">
              {summaryLine}
            </p>
          </div>
        </div>
      </section>

      {/* 4 Stat Boxes Row matching detail.png */}
      <section
        aria-label="Overview"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            DURATION
          </div>
          <div className="text-lg font-extrabold text-white mt-0.5 tabular-nums">
            {durationDisplay}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            STIPEND
          </div>
          <div className="text-lg font-extrabold text-white mt-0.5 tabular-nums">
            {stipendShort}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            MIN CGPA
          </div>
          <div className="text-lg font-extrabold text-white mt-0.5 tabular-nums">
            {cgpaDisplay}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            SETTING
          </div>
          <div className="text-lg font-extrabold text-white mt-0.5">
            {settingDisplay}
          </div>
        </div>
      </section>

      {/* Selection stages + Location & Overview Details 2-column row matching detail.png */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Selection stages (numbered steps) */}
        <section className="lg:col-span-6 glass-panel rounded-2xl p-5">
          <h2 className="text-base font-bold text-white mb-3.5">Selection stages</h2>
          {entry.stages && entry.stages.length > 0 ? (
            <ol className="space-y-2.5">
              {entry.stages.map((stage, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 text-xs md:text-sm text-slate-300"
                >
                  <span className="w-5 h-5 rounded-full border border-[#3F3F46] bg-[#18181B] text-brand-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{stage}</span>
                </li>
              ))}
            </ol>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs md:text-sm text-slate-400">
                Programme-specific stages: {EMPTY_PLACEHOLDER}
              </p>
              <div className="pt-2 border-t border-slate-800">
                <p className="text-xs font-semibold text-slate-400 mb-1.5">
                  Typical stages (General Playbook):
                </p>
                <ol className="space-y-1.5">
                  {playbook.typical_stages.map((stage, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-xs text-slate-400"
                    >
                      <span className="w-4 h-4 rounded-full border border-[#27272A] text-slate-500 text-[10px] font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{stage}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </section>

        {/* Location & Eligibility / Intake Details */}
        <section className="lg:col-span-6 glass-panel rounded-2xl p-5">
          <h2 className="text-base font-bold text-white mb-3.5">Location & Overview</h2>
          <div className="space-y-2 text-xs md:text-sm text-slate-300">
            <p>
              <span className="text-slate-400">HQ: </span>
              <span className="font-medium text-white">
                {formatField(entry.hq_location)}
              </span>
            </p>
            <p>
              <span className="text-slate-400">Work: </span>
              <span className="font-medium text-white">
                {formatListField(entry.work_locations, ' · ')}
              </span>
            </p>
            <p>
              <span className="text-slate-400">Setting: </span>
              <span className="font-medium text-white">
                {settingDisplay}
                {settingDisplay !== EMPTY_PLACEHOLDER &&
                settingExplanation !== EMPTY_PLACEHOLDER
                  ? ` (${settingExplanation})`
                  : ''}
              </span>
            </p>
            <p>
              <span className="text-slate-400">Intake: </span>
              <span className="font-medium text-white">
                {formatListField(entry.intakes, ', ')}
              </span>
              <span className="text-slate-500 mx-1.5">·</span>
              <span className="text-slate-400">Last deadline: </span>
              <span className="font-medium text-white tabular-nums">
                {formatField(entry.last_deadline)}
              </span>
            </p>
            <p>
              <span className="text-slate-400">Eligibility: </span>
              <span className="font-medium text-white">
                {formatField(entry.eligibility)}
              </span>
            </p>
            <p>
              <span className="text-slate-400">Stipend details: </span>
              <span className="font-medium text-white tabular-nums">
                {formatStipendDisplay(entry)}
              </span>
              {entry.functions.length > 0 && (
                <>
                  <span className="text-slate-500 mx-1.5">·</span>
                  <span className="text-slate-400">Functions: </span>
                  <span className="font-medium text-white">
                    {formatListField(entry.functions, ', ')}
                  </span>
                </>
              )}
            </p>
            {(entry.conversion || entry.applicants) && (
              <p>
                <span className="text-slate-400">Conversion / Notes: </span>
                <span className="font-medium text-white">
                  {[entry.conversion, entry.applicants].filter(Boolean).join(' · ')}
                </span>
              </p>
            )}
          </div>
        </section>
      </div>

      {/* How to crack it (tips + general_playbook) */}
      <section className="glass-panel rounded-2xl p-5 md:p-6">
        <h2 className="text-base font-bold text-white mb-3.5">How to crack it</h2>
        <div className="space-y-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Programme-specific tips
            </h3>
            {entry.tips && entry.tips.length > 0 ? (
              <ul className="space-y-2 text-xs md:text-sm text-slate-300">
                {entry.tips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="text-brand-400 font-bold">·</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs md:text-sm text-slate-400">{EMPTY_PLACEHOLDER}</p>
            )}
          </div>

          <div className="pt-3.5 border-t border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              General playbook — how to stand out
            </h3>
            <ul className="space-y-2 text-xs md:text-sm text-slate-300">
              {playbook.how_to_stand_out.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="text-slate-500 font-bold">·</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Bottom 2-column row: IBA alumni at the company + reviews and sources */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 glass-panel rounded-2xl p-5 md:p-6">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h2 className="text-base font-bold text-white">
              IBA alumni at {siteCompanyRecord?.name || entry.company}
            </h2>
            {siteCompanyRecord && (
              <button
                type="button"
                onClick={() => onNavigateCompany(siteCompanyRecord.slug)}
                className="text-xs font-medium text-brand-400 hover:text-brand-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                Company page →
              </button>
            )}
          </div>
          <p className="text-xs text-slate-400 mb-4">
            {alumniCount > 0
              ? 'Talk to them before the final round. Their contact details are on their profiles.'
              : 'No IBA alumni are listed here yet.'}
          </p>

          {alumniCount > 0 && !fullDirectory && (
            <MembersOnlyCard
              onNavigate={onNavigate}
              message={`IBA alumni work at ${siteCompanyRecord?.name || entry.company}. Join or log in to see who they are and how to reach them.`}
            />
          )}

          {alumni.length > 0 && (
            <div className="space-y-2">
              {alumni.map((alumnus) => {
                const batch = publicBatchName(batchService.getBatchById(alumnus.batch_id)?.name || '');
                return (
                  <button
                    key={alumnus.id}
                    type="button"
                    onClick={() => onSelectProfile(alumnus.slug)}
                    className="w-full text-left flex items-center justify-between gap-3 bg-[#141416]/70 hover:bg-white/[0.03] border border-slate-800 hover:border-brand-500/40 rounded-xl px-3.5 py-2.5 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg overflow-hidden bg-slate-800 border border-slate-700 text-brand-300 font-bold text-xs flex items-center justify-center shrink-0">
                        {alumnus.avatar_url ? (
                          <img src={alumnus.avatar_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                        ) : (
                          alumnus.display_name.charAt(0)
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white truncate group-hover:text-brand-300 transition-colors">
                            {alumnus.display_name}
                          </span>
                          {isVerifiedProfile(alumnus) && <VerifiedBadge className="w-3.5 h-3.5 shrink-0" />}
                        </div>
                        <p className="text-xs text-slate-400 truncate">
                          {[alumnus.current_job_title, batch].filter(Boolean).join(' · ') || EMPTY_PLACEHOLDER}
                        </p>
                      </div>
                    </div>
                    {alumnus.district && (
                      <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
                        <MapPin className="w-3 h-3" />
                        {alumnus.district}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 glass-panel rounded-2xl p-5 md:p-6 space-y-5">
          {/* Reviews & guides */}
          <div>
            <h3 className="text-xs font-bold text-white mb-2">Reviews & guides</h3>
            {entry.reviews && entry.reviews.length > 0 ? (
              <div className="flex items-center flex-wrap gap-2">
                {entry.reviews.map((url, idx) => (
                  <a
                    key={idx}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs md:text-sm font-medium text-brand-400 hover:text-brand-300 hover:underline"
                  >
                    <span>{formatExternalLinkLabel(url)}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs md:text-sm text-slate-400">{EMPTY_PLACEHOLDER}</p>
            )}
          </div>

          {/* Sources + Last checked */}
          <div className="pt-3.5 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-white mb-1.5">Sources</h3>
              {entry.sources && entry.sources.length > 0 ? (
                <div className="flex items-center flex-wrap gap-3">
                  {entry.sources.map((url, idx) => (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-brand-400 hover:text-brand-300 hover:underline"
                    >
                      <span>{formatExternalLinkLabel(url)}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-slate-400">{EMPTY_PLACEHOLDER}</span>
              )}
            </div>
            <div className="text-xs text-slate-500 tabular-nums shrink-0">
              Last checked: {formatField(entry.last_checked)}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
