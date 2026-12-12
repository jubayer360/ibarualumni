import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { auditService } from '../../services/audit-service';
import { ADMIN_SECTION_LABELS, AdminSection, adminAuthService } from '../../services/admin-auth-service';
import { adminAccountsService } from '../../services/admin-accounts-service';
import { AuditLog } from '../../types/database.types';

type ActivityFilter = 'all' | 'writes' | 'by_admins' | 'admin_accounts' | 'rejections' | 'signups' | 'approvals';

const ADMIN_SIGN_IN = 'ADMIN_SIGNED_IN';

/** Creating, changing or removing an admin account, or an admin signing in. */
function isAdminAccountEntry(log: AuditLog): boolean {
  return log.action.toUpperCase().startsWith('ADMIN_');
}

/** Made by an admin the Super Admin created (not the Super Admin). */
function isByAdmin(log: AuditLog): boolean {
  return log.actor_role === 'admin';
}

function isWrite(log: AuditLog): boolean {
  const action = log.action.toUpperCase();
  if (action === ADMIN_SIGN_IN) return false;
  if (isAdminAccountEntry(log)) return true;
  if (action === 'INSERT' || action === 'UPDATE' || action === 'DELETE') return true;
  return /SAVE|DELETE|CREAT|UPSERT|IMPORT|CLAIM|LINK|MERGE|^AI_/.test(action);
}

function isRejection(log: AuditLog): boolean {
  const action = log.action.toUpperCase();
  const detail = JSON.stringify(log.new_data || {}).toLowerCase();
  return action.includes('REJECT') || detail.includes('"status":"rejected"') || detail.includes('"action":"rejected"');
}

function isSignup(log: AuditLog): boolean {
  const action = log.action.toUpperCase();
  if (action === ADMIN_SIGN_IN) return false;
  return action.includes('SIGN') || log.entity_type === 'auth.users';
}

function isApproval(log: AuditLog): boolean {
  return log.action.toUpperCase().includes('APPROV');
}

type AdminSnapshot = {
  email?: string;
  display_name?: string;
  full_access?: boolean;
  permissions?: string[];
  is_active?: boolean;
  panel?: string;
};

function accessText(snapshot: AdminSnapshot): string {
  if (snapshot.full_access) return 'full access';
  const sections = (snapshot.permissions || []).map((s) => ADMIN_SECTION_LABELS[s as AdminSection] ?? s);
  return sections.length ? sections.join(', ') : 'no sections';
}

function adminName(snapshot: AdminSnapshot): string {
  const name = snapshot.display_name?.trim();
  const email = snapshot.email?.trim();
  if (name && email) return `${name} (${email})`;
  return name || email || 'an admin';
}

/** Plain-language details for admin account entries; null for other entries. */
function adminSummary(log: AuditLog): string | null {
  const before = (log.old_data || {}) as AdminSnapshot;
  const after = (log.new_data || {}) as AdminSnapshot;
  switch (log.action.toUpperCase()) {
    case 'ADMIN_CREATED':
      return `Created admin ${adminName(after)} with ${accessText(after)}`;
    case 'ADMIN_REMOVED':
      return `Deleted ${(before as { role?: string }).role === 'super_admin' ? 'Super Admin' : 'admin'} ${adminName(before)}`;
    case 'ADMIN_PROMOTED':
      return `Made ${adminName(after)} a Super Admin`;
    case 'ADMIN_DEMOTED':
      return `Made ${adminName(after)} an admin again`;
    case 'AI_KEY_UPDATED': {
      const a = after as { key_hint?: string; model?: string };
      return `Changed the CV checker's Gemini key (now ending ${a.key_hint || '????'}, model ${a.model || '—'})`;
    }
    case 'AI_MODEL_UPDATED': {
      const a = after as { model?: string };
      const b = before as { model?: string };
      return `Changed the CV checker's Gemini model: ${b.model || '—'} → ${a.model || '—'}`;
    }
    case 'EMAIL_SET_CREATED':
    case 'EMAIL_SET_UPDATED':
    case 'EMAIL_SET_ACTIVATED':
    case 'EMAIL_SET_ORDER':
    case 'EMAIL_SET_DELETED':
    case 'EMAIL_SETTINGS_UPDATED':
    case 'EMAIL_SECRET_REVEALED':
      return (after as { message?: string }).message || null;
    case 'AI_KEY_REMOVED':
      return "Removed the CV checker's Gemini key (AI review off)";
    case ADMIN_SIGN_IN:
      return `Signed in at ${after.panel || 'the admin panel'}`;
    case 'ADMIN_UPDATED': {
      const changes: string[] = [];
      if (before.is_active !== after.is_active) changes.push(after.is_active ? 'turned on' : 'turned off');
      if (accessText(before) !== accessText(after)) changes.push(`access ${accessText(before)} → ${accessText(after)}`);
      if ((before.display_name || '') !== (after.display_name || '')) {
        changes.push(`name "${before.display_name || '—'}" → "${after.display_name || '—'}"`);
      }
      return `Updated admin ${adminName(after)}: ${changes.length ? changes.join('; ') : 'no changes'}`;
    }
    default:
      return null;
  }
}

function roleLabel(role?: string): string | null {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'admin') return 'Admin';
  return null;
}

function entityLabel(log: AuditLog): string {
  if (log.entity_type === 'admin_access') return 'admin account';
  if (log.entity_type === 'admin_session') return 'sign-in';
  if (log.entity_type === 'ai_settings') return 'CV checker AI key';
  if (log.entity_type === 'email_sender') return 'email sending';
  return log.entity_type;
}

function summary(log: AuditLog): string {
  const readable = adminSummary(log);
  if (readable) return readable;
  const data = (log.new_data || log.old_data || {}) as Record<string, unknown>;
  const parts = ['email', 'status', 'action', 'name', 'full_name', 'company_name', 'person_name', 'message', 'slug', 'reason', 'note', 'submitter_name']
    .filter((key) => data[key] !== undefined && data[key] !== null && String(data[key]).trim() !== '')
    .map((key) => `${key}: ${String(data[key])}`);
  if (parts.length > 0) return parts.join(' · ');
  const raw = JSON.stringify(data);
  return raw && raw !== '{}' ? raw : '—';
}

function badgeClass(log: AuditLog): string {
  if (log.action.toUpperCase() === ADMIN_SIGN_IN) return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
  if (isAdminAccountEntry(log)) return 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30';
  if (isRejection(log)) return 'bg-red-500/15 text-red-300 border-red-500/30';
  if (isSignup(log)) return 'bg-violet-500/15 text-violet-300 border-violet-500/30';
  if (isApproval(log)) return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  if (log.action === 'DELETE') return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  if (log.action === 'UPDATE') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  return 'bg-brand-500/15 text-brand-300 border-brand-500/30';
}

export const AdminActivitiesView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>(() => auditService.getLogs());
  const [error, setError] = useState<string | null>(() => auditService.getError());
  const [loading, setLoading] = useState(() => auditService.isLoading());
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  // Main Super Admin only: whether other admins see its own entries here.
  const isMain = adminAuthService.getCurrentUser()?.isMain === true;
  const [showMine, setShowMine] = useState(() => adminAuthService.getCurrentUser()?.showActivity === true);
  const [savingShowMine, setSavingShowMine] = useState(false);
  const [showMineError, setShowMineError] = useState('');

  const toggleShowMine = async (next: boolean) => {
    setSavingShowMine(true);
    setShowMineError('');
    try {
      await adminAccountsService.setOwnerActivityVisible(next);
      setShowMine(next);
    } catch (err) {
      setShowMineError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingShowMine(false);
    }
  };

  useEffect(() => {
    const unsub = auditService.subscribe(() => {
      setLogs(auditService.getLogs());
      setError(auditService.getError());
      setLoading(auditService.isLoading());
    });
    void auditService.refresh();
    return unsub;
  }, []);

  const filtered = useMemo(() => {
    return logs.filter((log) => {
      if (filter === 'writes' && !isWrite(log)) return false;
      if (filter === 'by_admins' && !isByAdmin(log)) return false;
      if (filter === 'admin_accounts' && !isAdminAccountEntry(log)) return false;
      if (filter === 'rejections' && !isRejection(log)) return false;
      if (filter === 'signups' && !isSignup(log)) return false;
      if (filter === 'approvals' && !isApproval(log)) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return [log.actor_name, roleLabel(log.actor_role), log.action, entityLabel(log), log.entity_id, summary(log)]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [logs, filter, searchQuery]);

  const filters: Array<{ id: ActivityFilter; label: string; count: number }> = [
    { id: 'all', label: 'Everything', count: logs.length },
    { id: 'writes', label: 'Database writes', count: logs.filter(isWrite).length },
    { id: 'by_admins', label: 'By admins', count: logs.filter(isByAdmin).length },
    { id: 'admin_accounts', label: 'Admin accounts & sign-ins', count: logs.filter(isAdminAccountEntry).length },
    { id: 'rejections', label: 'Rejections', count: logs.filter(isRejection).length },
    { id: 'signups', label: 'Signups', count: logs.filter(isSignup).length },
    { id: 'approvals', label: 'Approvals', count: logs.filter(isApproval).length },
  ];

  return (
    <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg animate-in fade-in duration-200">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Activity log</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Every database write, rejection, signup and admin sign-in, with who made it. Approvals are one kind of entry, not the whole log.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void auditService.refresh()}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {isMain && (
        <div className="mb-4 rounded-xl border border-slate-800 bg-[#141416]/60 px-3.5 py-3">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showMine}
              disabled={savingShowMine}
              onChange={(event) => void toggleShowMine(event.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-700 bg-[#141416] text-brand-600 focus:ring-0 cursor-pointer disabled:opacity-60"
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-slate-100">Show my activity to other admins</span>
              <span className="block text-[11px] text-slate-400 mt-0.5">
                {showMine
                  ? 'Other admins and Super Admins see your entries as "Super Admin", without your email.'
                  : 'Your entries are hidden from every other admin and Super Admin. You always see everything.'}
              </span>
            </span>
          </label>
          {showMineError && <p className="mt-2 text-xs text-red-300">{showMineError}</p>}
        </div>
      )}

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                filter === item.id
                  ? 'bg-brand-600 text-white'
                  : 'border border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search actor, action, or details"
            className="w-full rounded-xl border border-slate-800 bg-[#0F0F11]/75 py-1.5 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-brand-500 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <th className="py-3 px-3">Timestamp</th>
              <th className="py-3 px-3">Actor</th>
              <th className="py-3 px-3">Action</th>
              <th className="py-3 px-3">Entity</th>
              <th className="py-3 px-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-slate-500">
                  {loading ? 'Loading the activity log…' : 'No activity matches this view yet.'}
                </td>
              </tr>
            ) : (
              filtered.map((log) => (
                <tr key={log.id} className="hover:bg-slate-900/40">
                  <td className="py-3 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="block font-semibold text-white">{log.actor_name}</span>
                    {roleLabel(log.actor_role) && (
                      <span
                        className={`mt-1 inline-flex rounded-full border px-1.5 py-px text-[10px] font-semibold ${
                          log.actor_role === 'super_admin'
                            ? 'border-brand-500/30 bg-brand-500/10 text-brand-300'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                        }`}
                      >
                        {roleLabel(log.actor_role)}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <span className={`inline-flex rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${badgeClass(log)}`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-slate-300">
                    {entityLabel(log)}
                  </td>
                  <td className="max-w-md truncate py-3 px-3 text-slate-400" title={summary(log)}>
                    {summary(log)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
