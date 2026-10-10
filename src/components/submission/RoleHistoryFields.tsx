import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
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
}

const STUDENT_TYPES: EmploymentType[] = ['part_time', 'internship', 'campus_ambassador'];
const ALUMNI_TYPES: EmploymentType[] = ['full_time', 'part_time', 'internship', 'contract', 'campus_ambassador'];

const TYPE_LABEL: Record<string, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  internship: 'Internship',
  contract: 'Contract',
  campus_ambassador: 'Campus ambassador',
};

export function emptyRole(mode: 'student' | 'alumni'): RoleDraft {
  return {
    key: `role-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    organization_name: '',
    job_title: mode === 'student' ? '' : '',
    employment_type: mode === 'student' ? 'part_time' : 'full_time',
    start_year: '',
    end_year: '',
    is_current: true,
  };
}

export const RoleHistoryFields: React.FC<RoleHistoryFieldsProps> = ({
  roles,
  organizations,
  mode,
  onChange,
}) => {
  const types = mode === 'student' ? STUDENT_TYPES : ALUMNI_TYPES;

  const update = (key: string, patch: Partial<RoleDraft>) => {
    onChange(roles.map((role) => (role.key === key ? { ...role, ...patch } : role)));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono uppercase text-blue-400 block">
            {mode === 'student' ? 'Roles while studying' : 'Experience'}
          </span>
          <p className="text-[11px] text-slate-400 mt-1">
            {mode === 'student'
              ? 'Part-time work, internships, and campus ambassador roles are listed on that company profile after approval.'
              : 'Add each role, newest first. This is the public job history.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange([...roles, emptyRole(mode)])}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600/20 text-blue-200 border border-blue-500/30 text-[11px] font-semibold cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          Add role
        </button>
      </div>

      {roles.length === 0 && (
        <p className="text-[11px] text-slate-500">No roles added yet.</p>
      )}

      {roles.map((role, index) => (
        <div key={role.key} className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-300">Role {index + 1}</span>
            <button
              type="button"
              onClick={() => onChange(roles.filter((item) => item.key !== role.key))}
              className="text-slate-500 hover:text-red-300 cursor-pointer"
              aria-label="Remove role"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              value={role.organization_name}
              onChange={(event) => update(role.key, { organization_name: event.target.value })}
              list="signup-org-suggestions"
              placeholder="Company"
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            />
            <input
              value={role.job_title}
              onChange={(event) => update(role.key, { job_title: event.target.value })}
              placeholder={role.employment_type === 'campus_ambassador' ? 'Campus Ambassador' : 'Job title'}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            />
            <select
              value={role.employment_type}
              onChange={(event) => update(role.key, { employment_type: event.target.value as EmploymentType })}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            >
              {types.map((type) => (
                <option key={type} value={type}>{TYPE_LABEL[type]}</option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-[11px] text-slate-300">
              <input
                type="checkbox"
                checked={role.is_current}
                onChange={(event) => update(role.key, { is_current: event.target.checked, end_year: event.target.checked ? '' : role.end_year })}
              />
              Current role
            </label>
            <input
              value={role.start_year}
              onChange={(event) => update(role.key, { start_year: event.target.value })}
              placeholder="Start year"
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            />
            {!role.is_current && (
              <input
                value={role.end_year}
                onChange={(event) => update(role.key, { end_year: event.target.value })}
                placeholder="End year"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
              />
            )}
          </div>
        </div>
      ))}
      <datalist id="signup-org-suggestions">
        {organizations.map((org) => (
          <option key={org.id} value={org.name} />
        ))}
      </datalist>
    </div>
  );
};
