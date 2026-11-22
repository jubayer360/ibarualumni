import React, { useEffect, useId, useMemo, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { sortByLabel } from '../../lib/sort-alpha';
import { getSupabase } from '../../lib/supabase';
import { organizationService } from '../../services/organization-service';
import { companyKey } from '../profile/campus-ambassador-titles';
import { EmploymentType, Organization } from '../../types/database.types';

export interface RoleDraft {
  key: string;
  organization_name: string;
  job_title: string;
  employment_type: EmploymentType;
  start_year: string;
  end_year: string;
  is_current: boolean;
}

interface RoleHistoryFieldsProps {
  roles: RoleDraft[];
  organizations: Organization[];
  mode: 'student' | 'alumni';
  onChange: (roles: RoleDraft[]) => void;
  onAdd?: () => void;
}

const EXPERIENCE_TYPES: EmploymentType[] = ['full_time', 'part_time', 'internship', 'contract', 'founder'];

const TYPE_LABEL: Record<string, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  internship: 'Internship',
  contract: 'Contract',
  founder: 'Founder',
  campus_ambassador: 'Campus ambassador',
};

export function emptyRole(mode: 'student' | 'alumni'): RoleDraft {
  return {
    key: `role-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    organization_name: '',
    job_title: mode === 'student' ? '' : '',
    employment_type: 'full_time',
    start_year: '',
    end_year: '',
    is_current: true,
  };
}

/* ─── Company suggestion combobox ─── */
const CompanySuggestInput: React.FC<{
  value: string;
  organizations: Organization[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (name: string) => void;
}> = ({ value, organizations, open, onOpenChange, onChange }) => {
  const listId = useId();
  const [active, setActive] = useState(0);
  const needle = value.trim().toLowerCase();

  const matches = useMemo(() => {
    const list = needle
      ? organizations.filter((org) => org.name.toLowerCase().includes(needle))
      : organizations;
    return sortByLabel(list, (org) => org.name).slice(0, 8);
  }, [organizations, needle]);
  const exact = organizations.some((org) => companyKey(org.name) === companyKey(value));
  const showAdd = Boolean(value.trim()) && !exact;

  useEffect(() => {
    setActive(0);
  }, [needle, open]);

  const choose = (name: string) => {
    onChange(name);
    onOpenChange(false);
  };

  return (
    <div className="relative">
      <input
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          onOpenChange(true);
        }}
        onMouseDown={() => onOpenChange(true)}
        onFocus={() => onOpenChange(true)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!open) onOpenChange(true);
            else if (matches.length > 0) setActive((index) => (index + 1) % matches.length);
            return;
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (matches.length > 0) setActive((index) => (index - 1 + matches.length) % matches.length);
            return;
          }
          if (event.key === 'Escape') {
            onOpenChange(false);
            return;
          }
          if (event.key === 'Enter' && open) {
            event.preventDefault();
            if (matches[active]) choose(matches[active].name);
            else if (showAdd) choose(value.trim());
          }
        }}
        placeholder="Company name"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls={listId}
        className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-3 pr-8 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-brand-500/50"
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={open ? 'Hide companies' : 'Show companies'}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onOpenChange(!open)}
        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
      >
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-52 w-full overflow-auto rounded-lg border border-slate-700 bg-[#141416]/70 py-1 shadow-xl"
        >
          {matches.map((org, index) => (
            <li key={org.id} role="option" aria-selected={index === active}>
              <button
                type="button"
                className={`w-full px-3 py-2 text-left text-xs cursor-pointer ${
                  index === active ? 'bg-brand-600/20 text-white' : 'text-slate-200 hover:bg-brand-600/20'
                }`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(org.name)}
              >
                {org.name}
              </button>
            </li>
          ))}
          {showAdd && (
            <li role="option" aria-selected={matches.length === 0}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-xs text-brand-300 hover:bg-brand-600/20 cursor-pointer"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(value.trim())}
              >
                Add '{value.trim()}'
              </button>
            </li>
          )}
          {organizations.length === 0 && !showAdd && (
            <li className="px-3 py-2 text-[11px] text-slate-400">
              Company list is still loading. You can type a name.
            </li>
          )}
        </ul>
      )}
    </div>
  );
};

/* ─── Job Role suggestion combobox ─── */
interface JobRoleOption {
  id: string;
  name: string;
}

const JobRoleSuggestInput: React.FC<{
  value: string;
  roles: JobRoleOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (name: string) => void;
  placeholder?: string;
}> = ({ value, roles, open, onOpenChange, onChange, placeholder = 'Job title' }) => {
  const listId = useId();
  const [active, setActive] = useState(0);
  const needle = value.trim().toLowerCase();

  const matches = useMemo(() => {
    const list = needle
      ? roles.filter((r) => r.name.toLowerCase().includes(needle))
      : roles;
    return list.slice(0, 8);
  }, [roles, needle]);
  const exact = roles.some((r) => r.name.toLowerCase() === value.trim().toLowerCase());
  const showAdd = Boolean(value.trim()) && !exact;

  useEffect(() => {
    setActive(0);
  }, [needle, open]);

  const choose = (name: string) => {
    onChange(name);
    onOpenChange(false);
  };

  return (
    <div className="relative">
      <input
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          onOpenChange(true);
        }}
        onMouseDown={() => onOpenChange(true)}
        onFocus={() => onOpenChange(true)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!open) onOpenChange(true);
            else if (matches.length > 0) setActive((i) => (i + 1) % matches.length);
            return;
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (matches.length > 0) setActive((i) => (i - 1 + matches.length) % matches.length);
            return;
          }
          if (event.key === 'Escape') {
            onOpenChange(false);
            return;
          }
          if (event.key === 'Enter' && open) {
            event.preventDefault();
            if (matches[active]) choose(matches[active].name);
            else if (showAdd) choose(value.trim());
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls={listId}
        className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-3 pr-8 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-brand-500/50"
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={open ? 'Hide roles' : 'Show roles'}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onOpenChange(!open)}
        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
      >
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-52 w-full overflow-auto rounded-lg border border-slate-700 bg-[#141416]/70 py-1 shadow-xl"
        >
          {matches.map((role, index) => (
            <li key={role.id} role="option" aria-selected={index === active}>
              <button
                type="button"
                className={`w-full px-3 py-2 text-left text-xs cursor-pointer ${
                  index === active ? 'bg-teal-600/20 text-white' : 'text-slate-200 hover:bg-teal-600/20'
                }`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(role.name)}
              >
                {role.name}
              </button>
            </li>
          ))}
          {showAdd && (
            <li role="option" aria-selected={matches.length === 0}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-xs text-teal-300 hover:bg-teal-600/20 cursor-pointer"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(value.trim())}
              >
                Add '{value.trim()}'
              </button>
            </li>
          )}
          {roles.length === 0 && !showAdd && (
            <li className="px-3 py-2 text-[11px] text-slate-400">
              Role list loading. You can type a custom title.
            </li>
          )}
        </ul>
      )}
    </div>
  );
};

/* ─── Main RoleHistoryFields component ─── */
export const RoleHistoryFields: React.FC<RoleHistoryFieldsProps> = ({
  roles,
  organizations,
  mode,
  onChange,
  onAdd,
}) => {
  const types = EXPERIENCE_TYPES;
  const [companies, setCompanies] = useState(organizations);
  const [jobRoles, setJobRoles] = useState<JobRoleOption[]>([]);
  const [openCompanyKey, setOpenCompanyKey] = useState<string | null>(null);
  const [openRoleKey, setOpenRoleKey] = useState<string | null>(null);
  const listTopRef = React.useRef<HTMLDivElement | null>(null);

  const handleAdd = () => {
    if (onAdd) onAdd();
    else onChange([emptyRole(mode), ...roles]);
    window.requestAnimationFrame(() => {
      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  // Load companies from Supabase
  useEffect(() => {
    const sync = () => setCompanies(organizationService.getAllOrganizations());
    sync();
    const client = getSupabase();
    void client?.from('companies').select('id, name').eq('is_active', true).then(({ data }) => {
      if (!data) return;
      setCompanies((current) => {
        const seen = new Set(current.map((org) => companyKey(org.name)));
        const extras = data.flatMap((row) => {
          if (typeof row.name !== 'string' || !row.name.trim() || seen.has(companyKey(row.name))) return [];
          seen.add(companyKey(row.name));
          return [{
            id: String(row.id),
            industry_id: null,
            name: row.name,
            normalized_name: row.name.toLowerCase(),
            slug: String(row.id),
            country: 'Bangladesh',
            is_active: true,
            is_verified: true,
            created_at: '',
            updated_at: '',
          } satisfies Organization];
        });
        return [...current, ...extras];
      });
    });
    return organizationService.subscribe(sync);
  }, []);

  // Load job roles from Supabase
  useEffect(() => {
    const client = getSupabase();
    void client?.from('job_roles').select('id, name').eq('is_active', true).order('name', { ascending: true }).then(({ data }) => {
      if (data) {
        setJobRoles(data.map((r: any) => ({ id: String(r.id), name: String(r.name) })));
      }
    });
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    if (!openCompanyKey && !openRoleKey) return;
    const close = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('[data-company-suggest]')) setOpenCompanyKey(null);
      if (!target?.closest('[data-role-suggest]')) setOpenRoleKey(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [openCompanyKey, openRoleKey]);

  const update = (key: string, patch: Partial<RoleDraft>) => {
    onChange(roles.map((role) => (role.key === key ? { ...role, ...patch } : role)));
  };

  const suggestionSource = companies.length > 0 ? companies : organizations;

  return (
    <div className={`space-y-3 ${(openCompanyKey || openRoleKey) ? 'relative z-30' : ''}`}>
      {/* Section Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold uppercase tracking-widest text-teal-300 block">
              Experience
            </span>
            {roles.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-teal-500/15 text-teal-300 border border-teal-500/25">
                {roles.length}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            Add full-time roles, part-time work, internships, or other experience. Newest first.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-500/15 text-teal-200 border border-teal-500/30 text-[11px] font-semibold cursor-pointer hover:bg-teal-500/25 transition-colors flex-shrink-0"
        >
          <Plus className="w-3 h-3" />
          Add
        </button>
      </div>

      <div ref={listTopRef} />

      {roles.length === 0 && (
        <p className="text-[11px] text-slate-500 italic">No experience added yet.</p>
      )}

      {roles.map((role, index) => (
        <div key={role.key} className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-300">
              {index === 0 ? 'Newest experience' : `Experience ${index + 1}`}
            </span>
            <button
              type="button"
              onClick={() => onChange(roles.filter((item) => item.key !== role.key))}
              className="text-slate-500 hover:text-red-300 cursor-pointer"
              aria-label="Remove experience"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Company suggestion input */}
            <div data-company-suggest>
              <label className="block text-[10px] text-slate-500 mb-1 uppercase tracking-wider font-semibold">Company</label>
              <CompanySuggestInput
                value={role.organization_name}
                organizations={suggestionSource}
                open={openCompanyKey === role.key}
                onOpenChange={(next) => setOpenCompanyKey(next ? role.key : null)}
                onChange={(name) => update(role.key, { organization_name: name })}
              />
            </div>
            {/* Job role suggestion input */}
            <div data-role-suggest>
              <label className="block text-[10px] text-slate-500 mb-1 uppercase tracking-wider font-semibold">Job Title</label>
              <JobRoleSuggestInput
                value={role.job_title}
                roles={jobRoles}
                open={openRoleKey === role.key}
                onOpenChange={(next) => setOpenRoleKey(next ? role.key : null)}
                onChange={(title) => update(role.key, { job_title: title })}
                placeholder={role.employment_type === 'campus_ambassador' ? 'Campus Ambassador' : 'Job title'}
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-1 uppercase tracking-wider font-semibold">Type</label>
              <select
                value={role.employment_type}
                onChange={(event) => update(role.key, { employment_type: event.target.value as EmploymentType })}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500/50"
              >
                {sortByLabel(types, (type) => TYPE_LABEL[type]).map((type) => (
                  <option key={type} value={type}>{TYPE_LABEL[type]}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-300 self-end pb-2">
              <input
                type="checkbox"
                checked={role.is_current}
                onChange={(event) => update(role.key, { is_current: event.target.checked, end_year: event.target.checked ? '' : role.end_year })}
              />
              Current role
            </label>
            <div>
              <label className="block text-[10px] text-slate-500 mb-1 uppercase tracking-wider font-semibold">Start Year</label>
              <input
                inputMode="numeric"
                pattern="[0-9]*"
                value={role.start_year}
                onChange={(event) =>
                  update(role.key, { start_year: event.target.value.replace(/\D/g, '').slice(0, 4) })
                }
                placeholder="e.g. 2021"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-brand-500/50"
              />
            </div>
            {!role.is_current && (
              <div>
                <label className="block text-[10px] text-slate-500 mb-1 uppercase tracking-wider font-semibold">End Year</label>
                <input
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={role.end_year}
                  onChange={(event) =>
                    update(role.key, { end_year: event.target.value.replace(/\D/g, '').slice(0, 4) })
                  }
                  placeholder="e.g. 2024"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-brand-500/50"
                />
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
