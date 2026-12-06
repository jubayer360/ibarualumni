import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDismissOnOutside } from '../../hooks/useDismissOnOutside';
import {
  InternshipEntry,
  MatchPreferences,
  RecommenderWeights,
  ScoredMatch,
} from './types';
import { getCompanyForEntry, getShortProgrammeName, scoreInternshipsForMatch } from './logic';
import { Sparkles, ArrowRight, RotateCcw, SlidersHorizontal, ChevronDown, ChevronUp } from 'lucide-react';

const STORAGE_KEY = 'iba_ru_kb_internship_match_prefs_v1';
const OPEN_KEY = 'iba_ru_kb_internship_match_open_v1';

const DEFAULT_PREFS: MatchPreferences = {
  major: 'MKT',
  industries: ['FMCG', 'Telecommunication'],
  orgType: 'All',
  workSetting: 'All',
  seasonAvailable: 'Summer',
  maxDurationMonths: null,
  location: 'All',
  minStipendBdt: null,
};

function loadSavedPreferences(): MatchPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      major: typeof parsed.major === 'string' ? parsed.major : DEFAULT_PREFS.major,
      industries: Array.isArray(parsed.industries)
        ? parsed.industries
        : DEFAULT_PREFS.industries,
      orgType: typeof parsed.orgType === 'string' ? parsed.orgType : DEFAULT_PREFS.orgType,
      workSetting:
        typeof parsed.workSetting === 'string'
          ? parsed.workSetting
          : DEFAULT_PREFS.workSetting,
      seasonAvailable:
        typeof parsed.seasonAvailable === 'string'
          ? parsed.seasonAvailable
          : DEFAULT_PREFS.seasonAvailable,
      maxDurationMonths:
        typeof parsed.maxDurationMonths === 'number' ? parsed.maxDurationMonths : null,
      location:
        typeof parsed.location === 'string' ? parsed.location : DEFAULT_PREFS.location,
      minStipendBdt:
        typeof parsed.minStipendBdt === 'number' ? parsed.minStipendBdt : null,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePreferences(prefs: MatchPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore localStorage quota or privacy errors
  }
}

interface FindMyMatchProps {
  entries: InternshipEntry[];
  weights: RecommenderWeights;
  allIndustries: string[];
  allMajors: string[];
  onSelectInternship: (id: string) => void;
}

const MAJOR_LABELS: Record<string, string> = {
  All: 'Any Major',
  MKT: 'Marketing (MKT)',
  FIN: 'Finance (FIN)',
  HRM: 'HR Management (HRM)',
  MIS: 'Management Info Systems (MIS)',
  ACC: 'Accounting (ACC)',
  SCM: 'Supply Chain (SCM)',
  MGT: 'Management (MGT)',
  IB: 'International Business (IB)',
  CSE: 'Computer Science (CSE)',
  LAW: 'Law (LAW)',
  AGRI: 'Agribusiness (AGRI)',
  ANY: 'Open to All (ANY)',
};

export const FindMyMatch: React.FC<FindMyMatchProps> = ({
  entries,
  weights,
  allIndustries,
  allMajors,
  onSelectInternship,
}) => {
  // Collapsed by default so people who just want to browse land on the list;
  // the matcher opens on demand and remembers if it was left open.
  const [open, setOpen] = useState<boolean>(() => {
    try { return window.localStorage.getItem(OPEN_KEY) === '1'; } catch { return false; }
  });
  const setOpenSaved = (v: boolean) => {
    setOpen(v);
    try { window.localStorage.setItem(OPEN_KEY, v ? '1' : '0'); } catch { /* ignore */ }
  };
  const [prefs, setPrefs] = useState<MatchPreferences>(() => loadSavedPreferences());
  const [appliedPrefs, setAppliedPrefs] = useState<MatchPreferences>(() =>
    loadSavedPreferences()
  );
  const [showIndustryMenu, setShowIndustryMenu] = useState(false);
  const industryMenuRef = useRef<HTMLDivElement>(null);
  const closeIndustryMenu = useCallback(() => setShowIndustryMenu(false), []);
  useDismissOnOutside(industryMenuRef, showIndustryMenu, closeIndustryMenu);
  const advancedCount = [
    prefs.workSetting !== 'All',
    prefs.orgType !== 'All',
    prefs.maxDurationMonths !== null,
    prefs.location !== 'All',
    prefs.minStipendBdt !== null,
  ].filter(Boolean).length;
  // Saved advanced filters open the panel, so nothing narrows the results unseen.
  const [showMore, setShowMore] = useState(() => advancedCount > 0);

  useEffect(() => {
    savePreferences(prefs);
  }, [prefs]);

  const topMatches: ScoredMatch[] = scoreInternshipsForMatch(
    entries,
    appliedPrefs,
    weights
  );

  const handleSuggest = (e: React.FormEvent) => {
    e.preventDefault();
    savePreferences(prefs);
    setAppliedPrefs({ ...prefs });
    setShowIndustryMenu(false);
  };

  const toggleIndustry = (ind: string) => {
    setPrefs((prev) => {
      const exists = prev.industries.includes(ind);
      const nextIndustries = exists
        ? prev.industries.filter((i) => i !== ind)
        : [...prev.industries, ind];
      const next = { ...prev, industries: nextIndustries };
      setAppliedPrefs(next);
      return next;
    });
  };

  const updateField = <K extends keyof MatchPreferences>(
    key: K,
    value: MatchPreferences[K]
  ) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      setAppliedPrefs(next);
      return next;
    });
  };

  const handleReset = () => {
    setPrefs(DEFAULT_PREFS);
    setAppliedPrefs(DEFAULT_PREFS);
    savePreferences(DEFAULT_PREFS);
  };

  const industrySummary =
    prefs.industries.length === 0
      ? 'All industries'
      : prefs.industries
          .map((i) => (i === 'Telecommunication' ? 'Telecom' : i))
          .join(', ');

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpenSaved(true)}
        aria-expanded={false}
        aria-controls="find-my-match"
        className="group mb-4 w-full text-left rounded-2xl border border-brand-500/35 bg-gradient-to-r from-brand-500/15 via-[#141416] to-[#5b9cf8]/10 p-4 sm:p-5 flex items-center gap-3.5 cursor-pointer hover:border-brand-400/60 transition-colors shadow-lg"
      >
        <span className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-xl bg-gradient-to-br from-brand-400 to-[#11663c] flex items-center justify-center shadow-[0_8px_20px_-8px_rgba(34,197,94,0.8)]">
          <Sparkles className="w-5 h-5 text-white" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-base sm:text-lg font-bold text-white">Find my match</span>
          <span className="block text-xs sm:text-sm text-slate-400 mt-0.5">A few quick questions, your top 3 programmes. Just browsing? Skip this and scroll.</span>
        </span>
        <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#157F4A] group-hover:bg-[#11663C] px-3 py-1.5 text-xs font-bold text-white">
          Start <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      </button>
    );
  }

  return (
    <section
      id="find-my-match"
      aria-label="Find my match preference recommender"
      className="relative rounded-2xl bg-gradient-to-br from-[#18181B] via-[#141416] to-[#18181B] border border-[#27272A] p-5 md:p-7 shadow-lg mb-6"
    >
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2 text-white font-bold text-lg tracking-tight">
            <Sparkles className="w-4 h-4 text-brand-300" />
            <h2>Find my match</h2>
          </div>
          <p className="text-xs md:text-sm text-slate-400 mt-0.5">
            Tell us what you want — we suggest the 3 best-fitting programmes.
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors px-2.5 py-1.5 rounded-lg border border-transparent hover:border-[#27272A] cursor-pointer whitespace-nowrap shrink-0"
          title="Reset match preferences"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenSaved(false)}
          aria-expanded={true}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg border border-[#27272A] hover:border-slate-600 cursor-pointer whitespace-nowrap shrink-0"
          title="Hide Find my match and just browse"
        >
          Hide <ChevronUp className="w-3.5 h-3.5" />
        </button>
        </div>
      </div>

      <form onSubmit={handleSuggest} className="space-y-4">
        {/* Key preferences: major, industry, free-in season */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {/* Major */}
          <div className="bg-[#0F0F11]/90 border border-[#27272A] rounded-xl px-3.5 py-2.5 flex flex-col justify-center">
            <label
              htmlFor="match-major"
              className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block"
            >
              MAJOR
            </label>
            <select
              id="match-major"
              value={prefs.major}
              onChange={(e) => updateField('major', e.target.value)}
              className="bg-transparent text-xs md:text-sm font-medium text-white focus:outline-none mt-0.5 cursor-pointer w-full"
            >
              <option value="All" className="bg-[#141416]/70 text-white">
                Any Major
              </option>
              {allMajors
                .filter((m) => m !== 'ANY')
                .map((m) => (
                  <option key={m} value={m} className="bg-[#141416]/70 text-white">
                    {MAJOR_LABELS[m] || m}
                  </option>
                ))}
            </select>
          </div>

          {/* Industries (multi-select) */}
          <div ref={industryMenuRef} className="relative bg-[#0F0F11]/90 border border-[#27272A] rounded-xl px-3.5 py-2.5 flex flex-col justify-center">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
              INDUSTRY (MULTI)
            </span>
            <button
              type="button"
              onClick={() => setShowIndustryMenu((v) => !v)}
              aria-expanded={showIndustryMenu}
              aria-label={`Preferred industries: ${industrySummary}`}
              className="text-left text-xs md:text-sm font-medium text-white truncate mt-0.5 focus:outline-none cursor-pointer flex items-center justify-between gap-2"
            >
              <span className="truncate">{industrySummary}</span>
              <ChevronDown className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
            </button>

            {showIndustryMenu && (
              <div className="absolute left-0 top-full mt-1.5 z-30 w-64 max-h-60 overflow-y-auto rounded-xl bg-[#141416]/95 backdrop-blur-xl border border-[#27272A] shadow-2xl p-2 space-y-1">
                <div className="flex items-center justify-between px-2 py-1 border-b border-[#27272A] mb-1">
                  <span className="text-[11px] font-semibold text-slate-400">
                    Select industries
                  </span>
                  <button
                    type="button"
                    onClick={() => updateField('industries', [])}
                    className="text-[11px] text-brand-400 hover:underline cursor-pointer"
                  >
                    Clear all
                  </button>
                </div>
                {allIndustries.map((ind) => {
                  const checked = prefs.industries.includes(ind);
                  return (
                    <label
                      key={ind}
                      className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#1F1F23] text-xs text-white cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleIndustry(ind)}
                        className="rounded border-[#404040] text-[#157F4A] focus:ring-0"
                      />
                      <span className="truncate">{ind}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Free in (season) */}
          <div className="bg-[#0F0F11]/90 border border-[#27272A] rounded-xl px-3.5 py-2.5 flex flex-col justify-center">
            <label
              htmlFor="match-season"
              className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block"
            >
              FREE IN
            </label>
            <select
              id="match-season"
              value={prefs.seasonAvailable}
              onChange={(e) => updateField('seasonAvailable', e.target.value)}
              className="bg-transparent text-xs md:text-sm font-medium text-white focus:outline-none mt-0.5 cursor-pointer w-full"
            >
              <option value="All" className="bg-[#141416]/70 text-white">
                Any Season
              </option>
              <option value="Spring" className="bg-[#141416]/70 text-white">
                Spring
              </option>
              <option value="Summer" className="bg-[#141416]/70 text-white">
                Summer
              </option>
              <option value="Fall" className="bg-[#141416]/70 text-white">
                Fall
              </option>
              <option value="Rolling" className="bg-[#141416]/70 text-white">
                Rolling
              </option>
              <option value="Q1" className="bg-[#141416]/70 text-white">
                Q1
              </option>
              <option value="Q2" className="bg-[#141416]/70 text-white">
                Q2
              </option>
              <option value="Q3" className="bg-[#141416]/70 text-white">
                Q3
              </option>
            </select>
          </div>

        </div>

        {/* Optional preferences, tucked away until asked for */}
        {showMore && (
          <div id="match-more-filters" className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Work setting */}
            <div className="bg-[#0F0F11]/75 border border-[#27272A] rounded-xl px-3.5 py-2">
              <label
                htmlFor="match-setting"
                className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block"
              >
                SETTING
              </label>
              <select
                id="match-setting"
                value={prefs.workSetting}
                onChange={(e) => updateField('workSetting', e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none mt-0.5 cursor-pointer w-full"
              >
                <option value="All" className="bg-[#141416]/70 text-white">
                  Any Setting
                </option>
                <option value="HQ" className="bg-[#141416]/70 text-white">
                  HQ
                </option>
                <option value="Field" className="bg-[#141416]/70 text-white">
                  Field
                </option>
                <option value="Plant" className="bg-[#141416]/70 text-white">
                  Plant
                </option>
                <option value="Mixed" className="bg-[#141416]/70 text-white">
                  Mixed
                </option>
                <option value="Virtual" className="bg-[#141416]/70 text-white">
                  Virtual
                </option>
              </select>
            </div>

            {/* 5. ORG TYPE */}
            <div className="bg-[#0F0F11]/75 border border-[#27272A] rounded-xl px-3.5 py-2">
              <label
                htmlFor="match-orgtype"
                className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block"
              >
                ORG TYPE
              </label>
              <select
                id="match-orgtype"
                value={prefs.orgType}
                onChange={(e) => updateField('orgType', e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none mt-0.5 cursor-pointer w-full"
              >
                <option value="All" className="bg-[#141416]/70 text-white">
                  Any Org Type
                </option>
                <option value="MNC" className="bg-[#141416]/70 text-white">
                  MNC
                </option>
                <option value="Local" className="bg-[#141416]/70 text-white">
                  Local
                </option>
                <option value="Local conglomerate" className="bg-[#141416]/70 text-white">
                  Local conglomerate
                </option>
                <option value="NBFI" className="bg-[#141416]/70 text-white">
                  NBFI
                </option>
                <option value="NGO" className="bg-[#141416]/70 text-white">
                  NGO
                </option>
              </select>
            </div>

            {/* 6. MAX DURATION */}
            <div className="bg-[#0F0F11]/75 border border-[#27272A] rounded-xl px-3.5 py-2">
              <label
                htmlFor="match-duration"
                className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block"
              >
                MAX DURATION
              </label>
              <select
                id="match-duration"
                value={prefs.maxDurationMonths ?? ''}
                onChange={(e) =>
                  updateField(
                    'maxDurationMonths',
                    e.target.value ? Number(e.target.value) : null
                  )
                }
                className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none mt-0.5 cursor-pointer w-full"
              >
                <option value="" className="bg-[#141416]/70 text-white">
                  Any Duration
                </option>
                <option value="3" className="bg-[#141416]/70 text-white">
                  Up to 3 months
                </option>
                <option value="4" className="bg-[#141416]/70 text-white">
                  Up to 4 months
                </option>
                <option value="5" className="bg-[#141416]/70 text-white">
                  Up to 5 months
                </option>
                <option value="6" className="bg-[#141416]/70 text-white">
                  Up to 6 months
                </option>
              </select>
            </div>

            {/* 7. LOCATION */}
            <div className="bg-[#0F0F11]/75 border border-[#27272A] rounded-xl px-3.5 py-2">
              <label
                htmlFor="match-location"
                className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block"
              >
                LOCATION
              </label>
              <select
                id="match-location"
                value={prefs.location}
                onChange={(e) => updateField('location', e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none mt-0.5 cursor-pointer w-full"
              >
                <option value="All" className="bg-[#141416]/70 text-white">
                  Any Location
                </option>
                <option value="Dhaka" className="bg-[#141416]/70 text-white">
                  Dhaka
                </option>
                <option value="Chattogram" className="bg-[#141416]/70 text-white">
                  Chattogram
                </option>
                <option value="Remote" className="bg-[#141416]/70 text-white">
                  Remote
                </option>
                <option value="Nationwide" className="bg-[#141416]/70 text-white">
                  Nationwide
                </option>
              </select>
            </div>

            {/* 8. MIN STIPEND */}
            <div className="bg-[#0F0F11]/75 border border-[#27272A] rounded-xl px-3.5 py-2">
              <label
                htmlFor="match-stipend"
                className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block"
              >
                MIN STIPEND
              </label>
              <select
                id="match-stipend"
                value={prefs.minStipendBdt ?? ''}
                onChange={(e) =>
                  updateField(
                    'minStipendBdt',
                    e.target.value ? Number(e.target.value) : null
                  )
                }
                className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none mt-0.5 cursor-pointer w-full tabular-nums"
              >
                <option value="" className="bg-[#141416]/70 text-white">
                  Any / Unknown OK
                </option>
                <option value="8000" className="bg-[#141416]/70 text-white">
                  BDT 8,000+/mo
                </option>
                <option value="10000" className="bg-[#141416]/70 text-white">
                  BDT 10,000+/mo
                </option>
                <option value="15000" className="bg-[#141416]/70 text-white">
                  BDT 15,000+/mo
                </option>
                <option value="18000" className="bg-[#141416]/70 text-white">
                  BDT 18,000+/mo
                </option>
                <option value="20000" className="bg-[#141416]/70 text-white">
                  BDT 20,000+/mo
                </option>
              </select>
            </div>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
            aria-controls="match-more-filters"
            className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors px-1 py-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {showMore ? 'Fewer filters' : 'More filters'}
            {advancedCount > 0 && (
              <span className="ml-0.5 rounded-full bg-brand-500/15 border border-brand-500/30 px-1.5 text-[10px] font-semibold text-brand-300 tabular-nums">
                {advancedCount}
              </span>
            )}
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMore ? 'rotate-180' : ''}`} />
          </button>
          <button
            type="submit"
            className="w-full sm:w-auto bg-[#157F4A] hover:bg-[#11663C] text-white font-semibold text-sm rounded-xl px-6 py-2.5 flex items-center justify-center gap-2 transition-colors shadow-md cursor-pointer whitespace-nowrap"
          >
            <span>Suggest</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </form>

      {/* Top 3 Suggestions Grid matching list.png */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 mt-6 pt-5 border-t border-[#27272A]/70">
        {topMatches.map(({ entry, score, whyLine }) => {
          const shortProg = getShortProgrammeName(entry.programme);
          const shortCompany = getCompanyForEntry(entry)?.name || entry.company.replace(' Bangladesh', '');
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => onSelectInternship(entry.id)}
              className="text-left bg-[#0F0F11]/95 hover:bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] rounded-xl p-3.5 transition-all group cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white group-hover:text-brand-300 transition-colors truncate">
                  {shortCompany} · {shortProg}
                </span>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                  {Math.round(score)} pts
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 truncate">{whyLine}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
};
