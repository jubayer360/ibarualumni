import React, { useEffect, useState } from 'react';
import { Briefcase, Layers, Pencil, Plus, Trash2, X } from 'lucide-react';
import { supabaseDataService } from '../../services/supabase-data-service';
import { organizationService } from '../../services/organization-service';
import { adminAuthService } from '../../services/admin-auth-service';
import { Industry, JobRole } from '../../types/database.types';
import { useConfirm } from '../shared/ConfirmDialog';
import { SavedDialog } from '../shared/SavedDialog';

interface CatalogForm {
  id: string | null;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  slugEdited: boolean;
}

const emptyForm = (): CatalogForm => ({
  id: null,
  name: '',
  slug: '',
  description: '',
  isActive: true,
  slugEdited: false,
});

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

interface CatalogEditorProps {
  title: string;
  noun: string;
  icon: React.ReactNode;
  items: Array<{ id: string; name: string; slug: string; description?: string; is_active: boolean }>;
  onSave: (form: CatalogForm) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const CatalogEditor: React.FC<CatalogEditorProps> = ({ title, noun, icon, items, onSave, onDelete }) => {
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<CatalogForm>(emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState<{ title: string; message: string } | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const visible = items.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return item.name.toLowerCase().includes(q) || item.slug.includes(q);
  });

  const startEdit = (item: CatalogEditorProps['items'][number]) => {
    setForm({
      id: item.id,
      name: item.name,
      slug: item.slug,
      description: item.description || '',
      isActive: item.is_active,
      slugEdited: true,
    });
    setError('');
  };

  const handleName = (name: string) => {
    setForm((current) => ({
      ...current,
      name,
      slug: current.slugEdited ? current.slug : slugify(name),
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const name = form.name.trim();
    const slug = form.slug.trim() || slugify(name);
    if (!name) {
      setError(`${noun} name is required.`);
      return;
    }
    const clash = items.find((item) => item.slug === slug && item.id !== form.id);
    if (clash) {
      setError(`A ${noun.toLowerCase()} with slug "${slug}" already exists.`);
      return;
    }
    setSaving(true);
    try {
      await onSave({ ...form, name, slug });
      setSavedNote({
        title: form.id ? 'Changes saved' : `${noun} added`,
        message: `${name} is up to date.`,
      });
      setForm(emptyForm());
    } catch (err: any) {
      setError(err?.message || `Could not save the ${noun.toLowerCase()}.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <h2 className="text-lg font-bold text-white tracking-tight">{title}</h2>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-500/10 text-brand-300 border border-brand-500/20 font-mono">
          {items.length}
        </span>
      </div>
      <p className="text-xs text-slate-400 mb-4">Changes upload to Supabase as soon as you save.</p>

      <form onSubmit={handleSubmit} className="space-y-3 mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-[11px] text-slate-300 space-y-1">
            <span>Name</span>
            <input
              required
              value={form.name}
              onChange={(event) => handleName(event.target.value)}
              placeholder={noun === 'Sector' ? 'Pharmaceuticals' : 'Brand Manager'}
              className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </label>
          <label className="text-[11px] text-slate-300 space-y-1">
            <span>Slug</span>
            <input
              required
              value={form.slug}
              onChange={(event) => setForm((current) => ({ ...current, slug: slugify(event.target.value), slugEdited: true }))}
              placeholder="pharmaceuticals"
              className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none"
            />
          </label>
        </div>
        <label className="text-[11px] text-slate-300 space-y-1 block">
          <span>Description</span>
          <input
            value={form.description}
            onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            placeholder="Optional"
            className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
          />
        </label>
        <div className="flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))}
              className="w-4 h-4 rounded bg-[#141416]/70 border-slate-700 text-brand-600"
            />
            Active in the directory
          </label>
          <div className="flex items-center gap-2">
            {form.id && (
              <button
                type="button"
                onClick={() => { setForm(emptyForm()); setError(''); }}
                className="px-3 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5 inline mr-1" />
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white cursor-pointer disabled:opacity-50"
            >
              {form.id ? <Pencil className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {saving ? 'Uploading...' : form.id ? `Save ${noun.toLowerCase()}` : `Add ${noun.toLowerCase()}`}
            </button>
          </div>
        </div>
        {error && <p className="text-xs text-red-300">{error}</p>}
      </form>

      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={`Search ${title.toLowerCase()}...`}
        className="w-full mb-3 bg-[#141416]/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
      />

      <ul className="divide-y divide-slate-800/80 max-h-[420px] overflow-y-auto">
        {visible.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-white truncate">{item.name}</p>
                {!item.is_active && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">Inactive</span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 font-mono truncate">{item.slug}</p>
              {item.description && <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{item.description}</p>}
            </div>
            <div className="shrink-0 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => startEdit(item)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-brand-300 border border-brand-500/30 hover:bg-brand-500/10 cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                Edit
              </button>
              <button
                type="button"
                onClick={async () => {
                  const confirmed = await confirm({
                    title: `Delete ${item.name}?`,
                    message: `This removes the ${noun.toLowerCase()} from the database.`,
                    confirmLabel: 'Delete',
                  });
                  if (!confirmed) return;
                  setError('');
                  void onDelete(item.id).then(() => {
                    setForm((current) => current.id === item.id ? emptyForm() : current);
                  }).catch((err: any) => {
                    setError(err?.message || `Could not delete the ${noun.toLowerCase()}.`);
                  });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-red-300 border border-red-500/30 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Delete
              </button>
            </div>
          </li>
        ))}
        {visible.length === 0 && (
          <li className="py-6 text-center text-xs text-slate-500">No {title.toLowerCase()} match that search.</li>
        )}
      </ul>
      {savedNote && (
        <SavedDialog title={savedNote.title} message={savedNote.message} onClose={() => setSavedNote(null)} />
      )}
      {confirmDialog}
    </section>
  );
};

export const AdminCatalogView: React.FC = () => {
  const [sectors, setSectors] = useState<Industry[]>([]);
  const [roles, setRoles] = useState<JobRole[]>([]);
  const [loadError, setLoadError] = useState('');

  const load = async () => {
    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) {
      setLoadError(session.error || 'Sign in as Super Admin to manage sectors and roles.');
      return;
    }
    const [sectorResult, roleResult] = await Promise.all([
      supabaseDataService.fetchIndustries({ includeInactive: true }),
      supabaseDataService.fetchJobRoles({ includeInactive: true }),
    ]);
    if (!sectorResult.ok || !roleResult.ok) {
      setLoadError('Could not load sectors and roles from Supabase.');
      return;
    }
    setLoadError('');
    setSectors(sectorResult.data);
    setRoles(roleResult.data);
    void organizationService.refreshFromSupabase();
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {loadError && <p className="text-xs text-red-300">{loadError}</p>}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <CatalogEditor
          title="Sectors"
          noun="Sector"
          icon={<Layers className="w-5 h-5 text-brand-400" />}
          items={sectors}
          onSave={async (form) => {
            const result = await supabaseDataService.saveIndustry({
              id: form.id || '',
              name: form.name,
              slug: form.slug,
              description: form.description || undefined,
              is_active: form.isActive,
              created_at: new Date().toISOString(),
            });
            if (!result.ok) throw new Error(result.error);
            await load();
          }}
          onDelete={async (id) => {
            const result = await supabaseDataService.deleteIndustry(id);
            if (!result.ok) throw new Error(result.error);
            await load();
          }}
        />
        <CatalogEditor
          title="Roles"
          noun="Role"
          icon={<Briefcase className="w-5 h-5 text-brand-400" />}
          items={roles}
          onSave={async (form) => {
            const result = await supabaseDataService.saveJobRole({
              id: form.id || '',
              name: form.name,
              slug: form.slug,
              description: form.description || undefined,
              is_active: form.isActive,
            });
            if (!result.ok) throw new Error(result.error);
            await load();
          }}
          onDelete={async (id) => {
            const result = await supabaseDataService.deleteJobRole(id);
            if (!result.ok) throw new Error(result.error);
            await load();
          }}
        />
      </div>
    </div>
  );
};
