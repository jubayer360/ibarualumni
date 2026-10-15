import React, { useEffect, useId, useMemo, useState } from 'react';
import { Briefcase, Building2, Plus, Trash2, Edit2, ArrowUp, ArrowDown, ChevronDown } from 'lucide-react';
import { EmploymentHistory, Organization } from '../../../types/database.types';
import { sortByLabel } from '../../../lib/sort-alpha';
import { organizationService } from '../../../services/organization-service';
import { CompanyLogo } from '../../shared/CompanyLogo';
import { getSupabase } from '../../../lib/supabase';

interface JobRoleOption {
  id: string;
  name: string;
}

const JobRoleSuggestInput: React.FC<{
  value: string;
  roles: JobRoleOption[];
  onChange: (name: string) => void;
  placeholder?: string;
}> = ({ value, roles, onChange, placeholder = 'Job title' }) => {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const needle = value.trim().toLowerCase();

  const matches = useMemo(() => {
    const list = needle ? roles.filter((r) => r.name.toLowerCase().includes(needle)) : roles;
    return list.slice(0, 8);
  }, [roles, needle]);
  const exact = roles.some((r) => r.name.toLowerCase() === value.trim().toLowerCase());
  const showAdd = Boolean(value.trim()) && !exact;

  useEffect(() => { setActive(0); }, [needle, open]);

  const choose = (name: string) => { onChange(name); setOpen(false); };

  return (
    <div className="relative">
      <input
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onMouseDown={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) setOpen(true); else setActive((i) => (i + 1) % matches.length); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + matches.length) % matches.length); }
          if (e.key === 'Escape') setOpen(false);
          if (e.key === 'Enter' && open) { e.preventDefault(); if (matches[active]) choose(matches[active].name); else if (showAdd) choose(value.trim()); }
        }}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls={listId}
        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3 pr-8 py-2 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
      />
      <button
        type="button" tabIndex={-1}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => !o)}
        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
      >
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul id={listId} role="listbox" className="absolute z-40 mt-1 max-h-52 w-full overflow-auto rounded-xl border border-slate-700 bg-[#0B1224] py-1 shadow-xl">
          {matches.map((role, index) => (
            <li key={role.id} role="option" aria-selected={index === active}>
              <button
                type="button"
                className={`w-full px-3 py-2 text-left text-xs cursor-pointer ${
                  index === active ? 'bg-blue-600/20 text-white' : 'text-slate-200 hover:bg-blue-600/20'
                }`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(role.name)}
              >{role.name}</button>
            </li>
          ))}
          {showAdd && (
            <li role="option" aria-selected={matches.length === 0}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-xs text-blue-300 hover:bg-blue-600/20 cursor-pointer"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(value.trim())}
              >Add '{value.trim()}'</button>
            </li>
          )}
          {roles.length === 0 && !showAdd && (
            <li className="px-3 py-2 text-[11px] text-slate-400">Roles loading. You can type a custom title.</li>
          )}
        </ul>
      )}
    </div>
  );
};

interface CareerHistorySectionProps {
  employment: EmploymentHistory[];
  currentOrgName?: string;
  onChange: (records: EmploymentHistory[]) => void;
}

export const CareerHistorySection: React.FC<CareerHistorySectionProps> = ({
  employment,
  currentOrgName,
  onChange
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [jobRoles, setJobRoles] = useState<JobRoleOption[]>([]);

  const [formData, setFormData] = useState<{
    job_title: string;
    organization_name: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
    location_city: string;
    description: string;
  }>({
    job_title: '',
    organization_name: '',
    start_date: '',
    end_date: '',
    is_current: false,
    location_city: '',
    description: ''
  });

  const organizations = organizationService.getAllOrganizations();

  // Fetch job roles from Supabase
  useEffect(() => {
    const client = getSupabase();
    void client?.from('job_roles').select('id, name').eq('is_active', true).order('name', { ascending: true }).then(({ data }) => {
      if (data) setJobRoles(data.map((r: any) => ({ id: String(r.id), name: String(r.name) })));
    });
  }, []);

  const handleStartAdd = () => {
    setEditingId(null);
    setFormData({
      job_title: '',
      organization_name: '',
      start_date: '',
      end_date: '',
      is_current: false,
      location_city: '',
      description: ''
    });
    setIsAdding(true);
  };

  const handleStartEdit = (emp: EmploymentHistory) => {
    const org = organizationService.getOrganizationById(emp.organization_id);
    setEditingId(emp.id);
    setFormData({
      job_title: emp.job_title,
      organization_name: org?.name || emp.organization_id,
      start_date: emp.start_date,
      end_date: emp.end_date || '',
      is_current: Boolean(emp.is_current),
      location_city: emp.location_city || '',
      description: emp.description || ''
    });
    setIsAdding(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.job_title.trim() || !formData.organization_name.trim()) return;

    let org = organizationService.findCanonicalOrganization(formData.organization_name);
    if (!org) {
      org = organizationService.createOrganization({
        name: formData.organization_name.trim(),
        normalized_name: formData.organization_name.trim().toLowerCase(),
        slug: formData.organization_name.trim().toLowerCase().replace(/[^a-z0-9]/g, '-'),
        country: 'Bangladesh',
        industry_id: 'ind-fmcg',
        is_active: true,
        is_verified: false
      });
    }

    if (editingId) {
      const updated = employment.map(item => {
        if (item.id === editingId) {
          return {
            ...item,
            organization_id: org.id,
            job_title: formData.job_title.trim(),
            start_date: formData.start_date.trim(),
            end_date: formData.is_current ? null : (formData.end_date.trim() || null),
            is_current: formData.is_current,
            location_city: formData.location_city.trim() || undefined,
            description: formData.description.trim() || undefined
          };
        }
        return item;
      });
      onChange(updated);
    } else {
      const newRecord: EmploymentHistory = {
        id: `emp-${Date.now()}`,
        profile_id: 'current-profile',
        organization_id: org.id,
        job_title: formData.job_title.trim(),
        employment_type: 'full_time',
        start_date: formData.start_date.trim(),
        end_date: formData.is_current ? null : (formData.end_date.trim() || null),
        is_current: formData.is_current,
        location_city: formData.location_city.trim() || undefined,
        description: formData.description.trim() || undefined,
        verification_status: 'unverified',
        created_at: new Date().toISOString()
      };
      onChange([newRecord, ...employment]);
    }

    setIsAdding(false);
    setEditingId(null);
  };

  const handleDelete = (id: string) => {
    onChange(employment.filter(e => e.id !== id));
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= employment.length) return;
    const copy = [...employment];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;
    onChange(copy);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-400" />
            <span>Career History</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Build your professional journey across multinational corporations, startups, and institutions.
          </p>
        </div>
        {!isAdding && (
          <button
            type="button"
            onClick={handleStartAdd}
            className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-blue-600/30"
          >
            <Plus className="w-4 h-4" />
            <span>Add Position</span>
          </button>
        )}
      </div>

      {/* Add / Edit Form Modal / Inline Box */}
      {isAdding && (
        <form onSubmit={handleSaveForm} className="bg-slate-900/80 border border-blue-500/40 rounded-xl p-4.5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h4 className="text-xs font-bold text-white flex items-center gap-2">
              <Briefcase className="w-3.5 h-3.5 text-blue-400" />
              <span>{editingId ? 'Edit Career Position' : 'Add Previous Position'}</span>
            </h4>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Organization Name *
              </label>
              <input
                type="text"
                required
                value={formData.organization_name}
                onChange={(e) => setFormData({ ...formData, organization_name: e.target.value })}
                placeholder="e.g. British American Tobacco"
                list="org-suggestions"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
              />
              <datalist id="org-suggestions">
                {sortByLabel(organizations, (o: Organization) => o.name).map((o: Organization) => (
                  <option key={o.id} value={o.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Job Title *
              </label>
              <JobRoleSuggestInput
                value={formData.job_title}
                roles={jobRoles}
                onChange={(title) => setFormData({ ...formData, job_title: title })}
                placeholder="e.g. Assistant Brand Manager"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Start Year
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                placeholder="2018"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                End Year
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                disabled={formData.is_current}
                value={formData.is_current ? 'Present' : formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                placeholder="2021"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 disabled:opacity-40 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                City Location
              </label>
              <input
                type="text"
                value={formData.location_city}
                onChange={(e) => setFormData({ ...formData, location_city: e.target.value })}
                placeholder="Dhaka"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="is_current"
              checked={formData.is_current}
              onChange={(e) => setFormData({ ...formData, is_current: e.target.checked })}
              className="rounded border-slate-700 text-blue-600 focus:ring-0"
            />
            <label htmlFor="is_current" className="text-xs text-slate-300 cursor-pointer">
              I am currently working in this role
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Description / Key Responsibilities (Optional)
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Highlights of key accomplishments or leadership scope..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3.5 py-1.5 rounded-xl border border-slate-800 text-slate-400 hover:text-white text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-600/30"
            >
              {editingId ? 'Update' : 'Add'}
            </button>
          </div>
        </form>
      )}

      {/* List of Positions */}
      {employment.length > 0 ? (
        <div className="space-y-3">
          {employment.map((emp, index) => {
            const org = organizationService.getOrganizationById(emp.organization_id);
            const orgName = org?.name || emp.organization_id || currentOrgName || 'Organization';

            return (
              <div
                key={emp.id}
                className="bg-slate-900/60 border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CompanyLogo companyName={orgName} size="md" />
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                      {emp.job_title}
                    </h4>
                    <p className="text-xs text-blue-400 font-medium truncate">
                      {orgName}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 mt-0.5">
                      <span>{emp.start_date} – {emp.is_current ? 'Present' : emp.end_date || 'Past'}</span>
                      {emp.location_city && (
                        <>
                          <span>•</span>
                          <span>{emp.location_city}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-auto flex-shrink-0">
                  {/* Reorder controls */}
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMove(index, 'up')}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white disabled:opacity-20"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === employment.length - 1}
                    onClick={() => handleMove(index, 'down')}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white disabled:opacity-20"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartEdit(emp)}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                    title="Edit role"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(emp.id)}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-rose-400"
                    title="Delete role"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-6 text-center text-slate-400">
          <p className="text-xs">
            Add your career journey to help the IBA network discover your professional experience.
          </p>
          <button
            type="button"
            onClick={handleStartAdd}
            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/30 text-xs font-semibold hover:bg-blue-600/30 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Position</span>
          </button>
        </div>
      )}
    </div>
  );
};
