import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  ArrowUpCircle,
  ArrowDownCircle,
  Power,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { ADMIN_SECTIONS, ADMIN_SECTION_LABELS, AdminSection, adminAuthService } from '../../services/admin-auth-service';
import { adminAccountsService, ManagedAdmin } from '../../services/admin-accounts-service';
import { ADMIN_PATH } from '../../lib/router';
import { useConfirm } from '../shared/ConfirmDialog';

const SECTION_HINTS: Record<AdminSection, string> = {
  dashboard: 'Overview and pending updates',
  analytics: 'Usage numbers: logins, tools, batches',
  people: 'Edit and delete alumni profiles',
  companies: 'Add, edit and delete companies',
  catalog: 'Sectors and job roles',
  batches: 'Cohorts and their student IDs',
  submissions: 'Approve or reject sign-ups',
  roster: 'Import, edit and reset IDs',
  activities: 'Read the activity log',
  database: 'Connection diagnostics',
  ai: 'Add or change the Gemini key for the CV checker',
};

const MIN_PASSWORD = 8;
const inputClass =
  'w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors';
const cardClass = 'bg-[#0F0F11]/90 border border-slate-800 rounded-2xl backdrop-blur-xl';

function generatePassword(): string {
  // No look-alike characters (0/O, 1/l/I), so it can be read out or typed from a note.
  const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint32Array(14);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => alphabet[n % alphabet.length]).join('');
}

function formatDate(value: string | null): string {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function signInUrl(): string {
  return typeof window === 'undefined' ? ADMIN_PATH : `${window.location.origin}${ADMIN_PATH}`;
}

/** What the signed-in user may give: everything, or only their own sections. */
interface Grantable {
  isSuper: boolean;
  full: boolean;
  sections: AdminSection[];
}

function grantableFor(): Grantable {
  const user = adminAuthService.getCurrentUser();
  const isSuper = user?.role === 'super_admin';
  if (isSuper || user?.fullAccess) return { isSuper, full: true, sections: [...ADMIN_SECTIONS] };
  return { isSuper: false, full: false, sections: ADMIN_SECTIONS.filter((s) => user?.permissions.includes(s)) };
}

/**
 * Full access, or a set of sections. An admin without full access sees only
 * their own sections as checkboxes, with no access-level wording.
 */
const AccessPicker: React.FC<{
  fullAccess: boolean;
  permissions: AdminSection[];
  grantable: Grantable;
  onChange: (fullAccess: boolean, permissions: AdminSection[]) => void;
}> = ({ fullAccess, permissions, grantable, onChange }) => {
  const toggle = (section: AdminSection) => {
    const next = permissions.includes(section)
      ? permissions.filter((s) => s !== section)
      : [...permissions, section];
    onChange(false, next);
  };

  return (
    <div className="space-y-3">
      {grantable.full && (
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Access level">
        {[
          { value: true, title: 'Full access', text: 'Every section' },
          { value: false, title: 'Limited', text: 'Only chosen sections' },
        ].map((option) => {
          const selected = fullAccess === option.value;
          return (
            <button
              key={option.title}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value, permissions)}
              className={`text-left rounded-xl border px-3.5 py-3 min-h-[56px] cursor-pointer transition-colors ${
                selected
                  ? 'border-brand-500 bg-brand-600/15 text-white'
                  : 'border-slate-800 bg-[#141416]/70 text-slate-300 hover:border-slate-600'
              }`}
            >
              <span className="block text-sm font-semibold">{option.title}</span>
              <span className="block text-[11px] text-slate-400 mt-0.5">{option.text}</span>
            </button>
          );
        })}
      </div>
      )}

      {!fullAccess && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {grantable.sections.map((section) => {
            const checked = permissions.includes(section);
            return (
              <label
                key={section}
                className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 cursor-pointer select-none transition-colors ${
                  checked ? 'border-brand-500/60 bg-brand-600/10' : 'border-slate-800 bg-[#141416]/50 hover:border-slate-600'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(section)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-700 bg-[#141416] text-brand-600 focus:ring-0 cursor-pointer"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-100">{ADMIN_SECTION_LABELS[section]}</span>
                  <span className="block text-[11px] text-slate-400">{SECTION_HINTS[section]}</span>
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
};

const PasswordField: React.FC<{
  value: string;
  onChange: (value: string) => void;
  label: string;
  autoFocus?: boolean;
}> = ({ value, onChange, label, autoFocus }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="block text-xs font-medium text-slate-300 mb-1.5">{label}</label>
      <div className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <input
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            value={value}
            autoFocus={autoFocus}
            onChange={(e) => onChange(e.target.value)}
            placeholder={`At least ${MIN_PASSWORD} characters`}
            className={`${inputClass} pr-10 font-mono`}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-300 cursor-pointer"
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            onChange(generatePassword());
            setVisible(true);
          }}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 rounded-xl border border-slate-800 bg-[#141416]/70 text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-600 cursor-pointer"
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>Generate</span>
        </button>
      </div>
    </div>
  );
};

const CopyButton: React.FC<{ text: string; label: string }> = ({ text, label }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-xs font-semibold text-slate-200 hover:text-white hover:border-slate-500 cursor-pointer"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
};

function accessProblem(fullAccess: boolean, permissions: AdminSection[]): string | null {
  return !fullAccess && permissions.length === 0 ? 'Choose at least one section.' : null;
}

/** Credentials to hand over after creating an admin or resetting a password. */
interface Handover {
  email: string;
  password: string;
  title: string;
}

const HandoverCard: React.FC<{ handover: Handover; onClose: () => void }> = ({ handover, onClose }) => {
  const text = `Admin panel: ${signInUrl()}\nEmail: ${handover.email}\nPassword: ${handover.password}`;
  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-emerald-200">{handover.title}</p>
          <p className="text-xs text-emerald-100/80 mt-1">
            Share these details with the admin privately. The password is not shown again.
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Dismiss" className="p-1.5 text-emerald-200/70 hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>
      <dl className="mt-3 space-y-1.5 text-xs font-mono text-slate-100 break-all">
        <div><dt className="inline text-slate-400">Sign in: </dt><dd className="inline">{signInUrl()}</dd></div>
        <div><dt className="inline text-slate-400">Email: </dt><dd className="inline">{handover.email}</dd></div>
        <div><dt className="inline text-slate-400">Password: </dt><dd className="inline">{handover.password}</dd></div>
      </dl>
      <div className="mt-3">
        <CopyButton text={text} label="Copy sign-in details" />
      </div>
    </div>
  );
};

const CreateAdminForm: React.FC<{
  onCreated: (handover: Handover) => void;
  onCancel: () => void;
}> = ({ onCreated, onCancel }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const grantable = useMemo(grantableFor, []);
  // An admin starts from their own access; the Super Admin starts from nothing.
  const [fullAccess, setFullAccess] = useState(!grantable.isSuper && grantable.full);
  const [permissions, setPermissions] = useState<AdminSection[]>(grantable.isSuper ? [] : grantable.sections);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) return setError('Enter a valid email address.');
    if (password.length < MIN_PASSWORD) return setError(`Password must be at least ${MIN_PASSWORD} characters.`);
    const problem = accessProblem(fullAccess, permissions);
    if (problem) return setError(problem);

    setSaving(true);
    setError('');
    try {
      await adminAccountsService.create(cleanEmail, password, { display_name: name.trim(), full_access: fullAccess, permissions });
      onCreated({ email: cleanEmail, password, title: `Admin account created for ${name.trim() || cleanEmail}.` });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className={`${cardClass} p-4 sm:p-6 space-y-4`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-white">New admin</h2>
        <button type="button" onClick={onCancel} aria-label="Close" className="p-1.5 text-slate-400 hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Name (optional)</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rahim Uddin" className={inputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
          <input
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@example.com"
            className={inputClass}
          />
        </div>
      </div>

      <PasswordField label="Password" value={password} onChange={setPassword} />

      <div>
        <p className="text-xs font-medium text-slate-300 mb-2">Access</p>
        <AccessPicker
          grantable={grantable}
          fullAccess={fullAccess}
          permissions={permissions}
          onChange={(full, perms) => {
            setFullAccess(full);
            setPermissions(perms);
          }}
        />
      </div>

      {error && <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{error}</p>}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <button type="button" onClick={onCancel} className="px-4 py-2.5 rounded-xl text-sm text-slate-300 hover:text-white border border-slate-800 cursor-pointer">
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Creating…' : 'Create admin'}
        </button>
      </div>
    </form>
  );
};

const AdminCard: React.FC<{
  admin: ManagedAdmin;
  onChanged: () => void;
  onHandover: (handover: Handover) => void;
  confirm: ReturnType<typeof useConfirm>[0];
}> = ({ admin, onChanged, onHandover, confirm }) => {
  const grantable = useMemo(grantableFor, []);
  const [mode, setMode] = useState<'view' | 'edit' | 'password'>('view');
  const [name, setName] = useState(admin.display_name);
  const [fullAccess, setFullAccess] = useState(admin.full_access);
  const [permissions, setPermissions] = useState<AdminSection[]>(admin.permissions);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setName(admin.display_name);
    setFullAccess(admin.full_access);
    setPermissions(admin.permissions);
    setPassword('');
    setError('');
    setMode('view');
  };

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const saveAccess = () => {
    const problem = accessProblem(fullAccess, permissions);
    if (problem) return setError(problem);
    void run(async () => {
      await adminAccountsService.update(admin.user_id, { display_name: name.trim(), full_access: fullAccess, permissions, is_active: admin.is_active });
      setMode('view');
      onChanged();
    });
  };

  const savePassword = () => {
    if (password.length < MIN_PASSWORD) return setError(`Password must be at least ${MIN_PASSWORD} characters.`);
    void run(async () => {
      await adminAccountsService.setPassword(admin.user_id, password);
      onHandover({ email: admin.email, password, title: `New password set for ${admin.display_name || admin.email}. Their old sessions were signed out.` });
      setPassword('');
      setMode('view');
    });
  };

  const toggleActive = async () => {
    if (admin.is_active) {
      const ok = await confirm({
        title: 'Turn off this admin?',
        message: `${admin.display_name || admin.email} will lose access to the admin panel until you turn the account back on.`,
        confirmLabel: 'Turn off',
      });
      if (!ok) return;
    }
    void run(async () => {
      await adminAccountsService.update(admin.user_id, {
        display_name: admin.display_name,
        full_access: admin.full_access,
        permissions: admin.permissions,
        is_active: !admin.is_active,
      });
      onChanged();
    });
  };

  const isSuperTarget = admin.role === 'super_admin';
  const viewerIsMain = adminAuthService.getCurrentUser()?.isMain === true;

  const changeRole = async () => {
    const promote = !isSuperTarget;
    const who = admin.display_name || admin.email;
    const ok = await confirm({
      title: promote ? 'Make this admin a Super Admin?' : 'Make this Super Admin an admin?',
      message: promote
        ? `${who} will sign in at /superadmin with every section, and can add, change and delete admins. Only you can change or delete a Super Admin.`
        : `${who} will sign in at /admin again, with the sections they had before.`,
      confirmLabel: promote ? 'Make Super Admin' : 'Make admin',
      danger: false,
    });
    if (!ok) return;
    void run(async () => {
      await adminAccountsService.setRole(admin.user_id, promote ? 'super_admin' : 'admin');
      onChanged();
    });
  };

  const remove = async () => {
    const ok = await confirm({
      title: isSuperTarget ? 'Delete this Super Admin?' : 'Delete this admin?',
      message: `This removes ${admin.email}'s admin access and deletes their login. It cannot be undone; you would need to create the admin again.`,
      confirmLabel: 'Delete admin',
    });
    if (!ok) return;
    void run(async () => {
      await adminAccountsService.remove(admin.user_id);
      onChanged();
    });
  };

  const sections = isSuperTarget
    ? 'Every section, and can manage admins'
    : admin.full_access
    ? 'All sections'
    : admin.permissions.map((s) => ADMIN_SECTION_LABELS[s] ?? s).join(' · ');

  return (
    <li className={`${cardClass} p-4 sm:p-5 ${admin.is_active ? '' : 'opacity-80'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-white truncate">{admin.display_name || admin.email}</p>
            {/* Only the Super Admin sees access-level tags; admins see just "Off". */}
            {(grantable.isSuper || !admin.is_active) && (
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                  !admin.is_active
                    ? 'bg-slate-500/15 text-slate-300 border-slate-500/30'
                    : isSuperTarget
                      ? 'bg-violet-500/15 text-violet-300 border-violet-500/30'
                      : admin.full_access
                      ? 'bg-brand-500/15 text-brand-300 border-brand-500/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                {!admin.is_active ? 'Off' : isSuperTarget ? 'Super Admin' : admin.full_access ? 'Full access' : 'Limited'}
              </span>
            )}
          </div>
          {admin.display_name && <p className="text-xs text-slate-400 font-mono truncate mt-0.5">{admin.email}</p>}
          <p className="text-xs text-slate-300 mt-2">{sections}</p>
          <p className="text-[11px] text-slate-500 mt-1">Last sign-in: {formatDate(admin.last_sign_in_at)}</p>
          {grantable.isSuper && admin.created_by_email && (
            <p className="text-[11px] text-slate-500 mt-0.5">
              Added by {admin.created_by_name ? `${admin.created_by_name} (${admin.created_by_email})` : admin.created_by_email}
            </p>
          )}
        </div>
      </div>

      {mode === 'edit' && (
        <div className="mt-4 space-y-4 border-t border-slate-800 pt-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </div>
          {/* A Super Admin always has every section, so only the name is edited. */}
          {!isSuperTarget && (
            <AccessPicker
              grantable={grantable}
              fullAccess={fullAccess}
              permissions={permissions}
              onChange={(full, perms) => {
                setFullAccess(full);
                setPermissions(perms);
              }}
            />
          )}
        </div>
      )}

      {mode === 'password' && (
        <div className="mt-4 border-t border-slate-800 pt-4">
          <PasswordField label="New password" value={password} onChange={setPassword} autoFocus />
        </div>
      )}

      {error && <p className="mt-3 text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{error}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {!admin.can_manage ? (
          <p className="text-[11px] text-slate-500">Only the main Super Admin can change a Super Admin.</p>
        ) : mode === 'view' ? (
          <>
            <ActionButton icon={Pencil} label={isSuperTarget ? 'Edit name' : 'Edit access'} onClick={() => setMode('edit')} disabled={busy} />
            {viewerIsMain && (
              <ActionButton
                icon={isSuperTarget ? ArrowDownCircle : ArrowUpCircle}
                label={isSuperTarget ? 'Make admin' : 'Make Super Admin'}
                onClick={() => void changeRole()}
                disabled={busy}
              />
            )}
            <ActionButton icon={KeyRound} label="Reset password" onClick={() => setMode('password')} disabled={busy} />
            <ActionButton icon={Power} label={admin.is_active ? 'Turn off' : 'Turn on'} onClick={() => void toggleActive()} disabled={busy} />
            <ActionButton icon={Trash2} label="Delete" onClick={() => void remove()} disabled={busy} danger />
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={mode === 'edit' ? saveAccess : savePassword}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Saving…' : mode === 'edit' ? (isSuperTarget ? 'Save name' : 'Save access') : 'Set password'}
            </button>
            <button type="button" onClick={reset} disabled={busy} className="px-4 py-2 rounded-lg text-xs text-slate-300 border border-slate-800 hover:text-white cursor-pointer">
              Cancel
            </button>
          </>
        )}
      </div>
    </li>
  );
};

const ActionButton: React.FC<{
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}> = ({ icon: Icon, label, onClick, disabled, danger }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold disabled:opacity-60 cursor-pointer transition-colors ${
      danger
        ? 'border-red-500/30 text-red-300 hover:bg-red-500/10'
        : 'border-slate-800 text-slate-300 hover:text-white hover:border-slate-600'
    }`}
  >
    <Icon className="w-3.5 h-3.5" />
    <span>{label}</span>
  </button>
);

export const AdminAccountsView: React.FC = () => {
  const [admins, setAdmins] = useState<ManagedAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [handover, setHandover] = useState<Handover | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const isSuper = adminAuthService.getCurrentUser()?.role === 'super_admin';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAdmins(await adminAccountsService.list());
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5 max-w-4xl">
      <div className={`${cardClass} p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="flex items-start gap-3 min-w-0">
          <ShieldCheck className="w-5 h-5 text-brand-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm text-slate-200">
              Admins sign in at{' '}
              <a href={ADMIN_PATH} target="_blank" rel="noreferrer" className="font-mono text-brand-300 hover:text-brand-200 break-all">
                {signInUrl()}
              </a>{' '}
              with the email and password you set.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {isSuper
                ? adminAuthService.getCurrentUser()?.isMain
                  ? 'You can manage every admin and Super Admin, and make an admin a Super Admin. Admins can also add admins with sections they have.'
                  : 'You can manage every admin. Admins can also add admins with sections they have, and manage the ones they added.'
                : 'You can change, turn off or delete the admins you add.'}
            </p>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {!creating && (
            <button
              type="button"
              onClick={() => {
                setCreating(true);
                setHandover(null);
              }}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New admin</span>
            </button>
          )}
        </div>
      </div>

      {handover && <HandoverCard handover={handover} onClose={() => setHandover(null)} />}

      {creating && (
        <CreateAdminForm
          onCancel={() => setCreating(false)}
          onCreated={(created) => {
            setCreating(false);
            setHandover(created);
            void load();
          }}
        />
      )}

      {error && <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{error}</p>}

      {!loading && !error && admins.length === 0 && !creating && (
        <div className={`${cardClass} p-8 text-center`}>
          <p className="text-sm text-slate-300">No admins yet.</p>
          <p className="text-xs text-slate-500 mt-1">Create one with an email and password, then choose what they can open.</p>
        </div>
      )}

      {admins.length > 0 && (
        <ul className="space-y-3">
          {admins.map((admin) => (
            <AdminCard
              key={`${admin.user_id}-${admin.updated_at}`}
              admin={admin}
              onChanged={() => void load()}
              onHandover={setHandover}
              confirm={confirm}
            />
          ))}
        </ul>
      )}

      {confirmDialog}
    </div>
  );
};
