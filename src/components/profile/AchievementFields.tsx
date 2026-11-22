import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { getSupabase } from '../../lib/supabase';
import { CAMPUS_AMBASSADOR_TITLES, companyKey, fixedCampusTitle } from './campus-ambassador-titles';

export type AchievementKind = 'campus_ambassador' | 'competition' | 'other';

export interface AchievementDraft {
  key: string;
  kind: AchievementKind;
  company_name: string;
  title: string;
  year: string;
  experience: string;
  event_name: string;
  position: string;
  organizer: string;
  details: string;
  other_description: string;
}

const POSITIONS = ['Champion', '1st Runner-up', '2nd Runner-up', 'Finalist', 'Semi-Finalist'];

export function emptyAchievement(kind: AchievementKind): AchievementDraft {
  return {
    key: `ach-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    company_name: '',
    title: '',
    year: '',
    experience: '',
    event_name: '',
    position: 'Champion',
    organizer: '',
    details: '',
    other_description: '',
  };
}

function CompanyField({
  value,
  companies,
  onChange,
}: {
  value: string;
  companies: string[];
  onChange: (company: string, title: string | null) => void;
}) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const names = needle
      ? companies.filter((name) => name.toLowerCase().includes(needle))
      : companies;
    return names.slice(0, 8);
  }, [companies, query]);
  const exact = companies.some((name) => companyKey(name) === companyKey(query));

  return (
    <div className="relative">
      <input
        value={query}
        placeholder="Search a company"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500/50"
      />
      {open && (matches.length > 0 || query.trim()) && (
        <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-700 bg-[#0F0F11]/75 shadow-xl max-h-48 overflow-auto">
          {matches.map((name) => (
            <button
              key={name}
              type="button"
              onMouseDown={() => {
                setQuery(name);
                setOpen(false);
                onChange(name, fixedCampusTitle(name));
              }}
              className="block w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
            >
              {name}
            </button>
          ))}
          {query.trim() && !exact && (
            <button
              type="button"
              onMouseDown={() => {
                const name = query.trim();
                setOpen(false);
                onChange(name, fixedCampusTitle(name));
              }}
              className="block w-full text-left px-3 py-2 text-xs text-brand-300 hover:bg-slate-800"
            >
              Add '{query.trim()}'
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export const AchievementFields: React.FC<{
  items: AchievementDraft[];
  onChange: (items: AchievementDraft[]) => void;
  onAdd?: (kind: AchievementKind) => void;
}> = ({ items, onChange, onAdd }) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [companies, setCompanies] = useState<string[]>(CAMPUS_AMBASSADOR_TITLES.map((row) => row.company));

  useEffect(() => {
    const client = getSupabase();
    if (!client) return;
    client.from('companies').select('name').eq('is_active', true).then(({ data }) => {
      const names = new Map<string, string>();
      for (const row of CAMPUS_AMBASSADOR_TITLES) names.set(companyKey(row.company), row.company);
      for (const row of data || []) {
        if (typeof row.name === 'string' && row.name.trim()) {
          const key = companyKey(row.name);
          if (!names.has(key)) names.set(key, row.name);
        }
      }
      setCompanies([...names.values()].sort((a, b) => a.localeCompare(b)));
    });
  }, []);

  const update = (key: string, patch: Partial<AchievementDraft>) => {
    onChange(items.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  };

  const add = (kind: AchievementKind) => {
    if (onAdd) onAdd(kind);
    else onChange([emptyAchievement(kind), ...items]);
    setPickerOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-300 block">
              Extracurriculars
            </span>
            {items.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-brand-500/15 text-brand-300 border border-brand-500/25">
                {items.length}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400">Add campus ambassador roles, competitions, or other extracurriculars.</p>
        </div>
        <button
          type="button"
          onClick={() => setPickerOpen((open) => !open)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-500/15 text-brand-200 border border-brand-500/30 text-[11px] font-semibold hover:bg-brand-500/25 transition-colors flex-shrink-0"
        >
          <Plus className="w-3 h-3" />
          Add
        </button>
      </div>

      {pickerOpen && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button type="button" onClick={() => add('campus_ambassador')} className="px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-200 hover:border-brand-500/50">
            Campus Ambassador
          </button>
          <button type="button" onClick={() => add('competition')} className="px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-200 hover:border-brand-500/50">
            Competition
          </button>
          <button type="button" onClick={() => add('other')} className="px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-200 hover:border-brand-500/50">
            Other
          </button>
        </div>
      )}

      {items.length === 0 && <p className="text-[11px] text-slate-500">No achievements added yet.</p>}

      {items.map((item, index) => {
        const lockedTitle = item.kind === 'campus_ambassador' ? fixedCampusTitle(item.company_name) : null;
        return (
          <div key={item.key} className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-300">
                {index + 1}. {item.kind === 'campus_ambassador' ? 'Campus Ambassador' : item.kind === 'competition' ? 'Competition' : 'Other'}
              </span>
              <button
                type="button"
                aria-label="Remove achievement"
                onClick={() => onChange(items.filter((entry) => entry.key !== item.key))}
                className="text-slate-500 hover:text-red-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {item.kind === 'campus_ambassador' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-[11px] text-slate-400">
                  Company
                  <div className="mt-1">
                    <CompanyField
                      value={item.company_name}
                      companies={companies}
                      onChange={(company, title) => update(item.key, {
                        company_name: company,
                        title: title ?? item.title,
                      })}
                    />
                  </div>
                </label>
                <label className="block text-[11px] text-slate-400">
                  Title
                  <input
                    value={lockedTitle ?? item.title}
                    readOnly={Boolean(lockedTitle)}
                    onChange={(event) => update(item.key, { title: event.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white read-only:text-slate-400"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  Year
                  <input
                    value={item.year}
                    onChange={(event) => update(item.key, { year: event.target.value })}
                    placeholder="2025"
                    className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
                  />
                </label>
                <label className="block text-[11px] text-slate-400 sm:col-span-2">
                  Experience (optional)
                  <textarea
                    rows={2}
                    value={item.experience}
                    onChange={(event) => update(item.key, { experience: event.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </label>
              </div>
            ) : item.kind === 'competition' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-[11px] text-slate-400">
                  Event name
                  <input
                    value={item.event_name}
                    onChange={(event) => update(item.key, { event_name: event.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  Position
                  <select
                    value={item.position}
                    onChange={(event) => update(item.key, { position: event.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    {POSITIONS.map((position) => (
                      <option key={position} value={position}>{position}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] text-slate-400">
                  Organizer
                  <input
                    value={item.organizer}
                    onChange={(event) => update(item.key, { organizer: event.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  Year
                  <input
                    value={item.year}
                    onChange={(event) => update(item.key, { year: event.target.value })}
                    placeholder="2025"
                    className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
                  />
                </label>
                <label className="block text-[11px] text-slate-400 sm:col-span-2">
                  Details (optional)
                  <textarea
                    rows={2}
                    value={item.details}
                    onChange={(event) => update(item.key, { details: event.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block text-[11px] text-slate-400">
                  Description
                  <textarea
                    rows={4}
                    value={item.other_description}
                    onChange={(event) => update(item.key, { other_description: event.target.value })}
                    placeholder="Describe your achievement…"
                    className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-600 resize-none"
                  />
                </label>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
