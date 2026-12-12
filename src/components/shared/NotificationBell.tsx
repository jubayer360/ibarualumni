import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, Briefcase, Flag, Lightbulb, Mail, Settings } from 'lucide-react';
import {
  loadNotifications,
  markNotificationsRead,
  MemberNotification,
  NotificationKind,
  NotificationPrefs,
  saveNotificationPrefs,
} from '../../services/notifications-service';
import { getStudentSession } from '../../lib/session';

/**
 * The bell in the header. It lists everything: suggestions and flags on the
 * member's profile or companies, and jobs or internships matched to them.
 * Email only goes out for things the member has to act on, and the gear opens
 * the member's email settings. Opening the bell marks everything read on every
 * device. An email's "Email settings" link (/?notifications=settings) opens the
 * bell straight on the settings.
 */

const KIND_STYLE: Record<NotificationKind, { icon: React.ElementType; tone: string }> = {
  opening: { icon: Briefcase, tone: 'text-emerald-300 bg-emerald-400/10' },
  profile_flag: { icon: Flag, tone: 'text-amber-300 bg-amber-400/10' },
  company_flag: { icon: Flag, tone: 'text-amber-300 bg-amber-400/10' },
  profile_suggestion: { icon: Lightbulb, tone: 'text-sky-300 bg-sky-400/10' },
  company_suggestion: { icon: Lightbulb, tone: 'text-sky-300 bg-sky-400/10' },
};

// Read once, so both header bells (desktop and phone) see it before the URL is cleaned.
const OPEN_SETTINGS_FROM_URL = (() => {
  try { return new URLSearchParams(window.location.search).get('notifications') === 'settings'; } catch { return false; }
})();

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const Toggle: React.FC<{
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, hint, checked, disabled, onChange }) => (
  <label className={`flex items-start justify-between gap-3 py-2 ${disabled ? 'opacity-45' : 'cursor-pointer'}`}>
    <span className="min-w-0">
      <span className="block text-[12px] font-medium text-slate-100 leading-snug">{label}</span>
      {hint && <span className="block text-[11px] text-slate-500 mt-0.5 leading-snug">{hint}</span>}
    </span>
    <span className="relative shrink-0 mt-0.5">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="block w-9 h-5 rounded-full bg-slate-700 peer-checked:bg-brand-500 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400" />
      <span className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
    </span>
  </label>
);

export const NotificationBell: React.FC<{ onNavigate: (tab: string, param?: string) => void; align?: 'left' | 'right' }> = ({ onNavigate, align = 'right' }) => {
  const profileId = getStudentSession()?.profileId || 'guest';
  const seenKey = `iba_notif_seen_${profileId}`;
  const [open, setOpen] = useState(OPEN_SETTINGS_FROM_URL);
  const [view, setView] = useState<'list' | 'settings'>(OPEN_SETTINGS_FROM_URL ? 'settings' : 'list');
  const [items, setItems] = useState<MemberNotification[] | null>(null);
  const [serverUnread, setServerUnread] = useState(0);
  const [live, setLive] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  // Before migration 062 is live, "new" is tracked per device, as before.
  const [seen, setSeen] = useState<string>(() => {
    try { return localStorage.getItem(seenKey) || ''; } catch { return ''; }
  });
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const feed = await loadNotifications();
      setItems(feed.items);
      setServerUnread(feed.unread);
      setLive(feed.live);
      setPrefs(feed.prefs);
    } catch {
      setItems((prev) => prev || []);
    }
  }, []);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 120_000);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => { window.clearInterval(t); window.removeEventListener('focus', onFocus); };
  }, [load]);

  // Drop ?notifications=settings from the address once the bell has opened.
  useEffect(() => {
    if (!OPEN_SETTINGS_FROM_URL) return;
    const url = new URL(window.location.href);
    if (url.searchParams.has('notifications')) {
      url.searchParams.delete('notifications');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  const isNew = (it: MemberNotification) => (live ? !it.read : it.created_at > seen);
  const unread = live ? serverUnread : (items || []).filter((i) => i.created_at > seen).length;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setView('list');
      load();
      // Opening the bell marks everything as seen (the dot clears; items stay listed).
      window.setTimeout(() => {
        const now = new Date().toISOString();
        setSeen(now);
        try { localStorage.setItem(seenKey, now); } catch { /* ignore */ }
        if (live && serverUnread > 0) {
          setServerUnread(0);
          void markNotificationsRead().catch(() => {});
        }
      }, 1500);
    }
  };

  const updatePrefs = async (patch: Partial<NotificationPrefs>) => {
    if (!prefs) return;
    const before = prefs;
    setPrefs({ ...prefs, ...patch });
    setSaving(true);
    setSaveError('');
    try {
      setPrefs(await saveNotificationPrefs(patch));
    } catch {
      setPrefs(before);
      setSaveError('Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const settings = (
    <div>
      <div className="flex items-center gap-2 pb-2 border-b border-slate-800/80 mb-2">
        <button
          type="button"
          onClick={() => setView('list')}
          aria-label="Back to notifications"
          className="w-6 h-6 -ml-1 rounded-lg text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <span className="text-xs font-bold text-white">Email settings</span>
        {saving && <span className="ml-auto text-[10px] text-slate-500">Saving…</span>}
      </div>
      {!live || !prefs ? (
        <p className="py-6 text-center text-[11px] text-slate-500">Email settings open here soon.</p>
      ) : (
        <>
          <p className="text-[11px] text-slate-400 leading-snug mb-1">
            Everything always shows here in the bell. We only email you when there is something for you to do.
          </p>
          <div className="divide-y divide-slate-800/70">
            <Toggle
              label="Email me"
              hint={prefs.email ? `Emails go to ${prefs.email}` : 'Add a contact email in Edit Profile to get emails.'}
              checked={prefs.email_enabled}
              disabled={!prefs.email}
              onChange={(v) => updatePrefs({ email_enabled: v })}
            />
            <Toggle
              label="Notes on my profile"
              hint="When someone flags or suggests a fix to your profile."
              checked={prefs.email_enabled && prefs.email_profile}
              disabled={!prefs.email || !prefs.email_enabled}
              onChange={(v) => updatePrefs({ email_profile: v })}
            />
            <Toggle
              label="Jobs and internships for me"
              hint="When an alumnus shares an opening that matches you."
              checked={prefs.email_enabled && prefs.email_openings}
              disabled={!prefs.email || !prefs.email_enabled}
              onChange={(v) => updatePrefs({ email_openings: v })}
            />
          </div>
          <div className="mt-2 pt-2 border-t border-slate-800/80">
            <Toggle
              label="I'm open to new jobs"
              hint="Match me with job posts even though I have a job. Internships go to current students."
              checked={prefs.open_to_jobs}
              onChange={(v) => updatePrefs({ open_to_jobs: v })}
            />
          </div>
          {saveError && <p className="mt-1 text-[11px] text-rose-300">{saveError}</p>}
        </>
      )}
    </div>
  );

  const list = (
    <>
      <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2">
        <span className="text-xs font-bold text-white">Notifications</span>
        <span className="flex items-center gap-2">
          {unread > 0 && <span className="text-[10px] font-semibold text-brand-400">{unread} new</span>}
          <button
            type="button"
            onClick={() => setView('settings')}
            aria-label="Email settings"
            title="Email settings"
            className="w-6 h-6 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 flex items-center justify-center cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </span>
      </div>
      {items === null ? (
        <p className="py-6 text-center text-xs text-slate-500">Loading…</p>
      ) : items.length === 0 ? (
        <div className="py-6 text-center">
          <Bell className="w-5 h-5 mx-auto text-slate-600" />
          <p className="mt-2 text-xs text-slate-300 font-medium">You're all caught up</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Openings matched to you and notes on your profile show up here.</p>
        </div>
      ) : (
        <ul className="max-h-[60vh] overflow-y-auto space-y-1.5 -mx-1 px-1">
          {items.map((it) => {
            const style = KIND_STYLE[it.kind] || KIND_STYLE.profile_suggestion;
            const Icon = style.icon;
            const fresh = isNew(it);
            return (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => { setOpen(false); if (it.link_tab) onNavigate(it.link_tab, it.link_param || undefined); }}
                  className={`w-full text-left flex gap-2.5 p-2 rounded-xl border transition-colors ${fresh ? 'bg-brand-500/[0.07] border-brand-500/20' : 'bg-slate-900/60 border-slate-800/60'} hover:border-slate-600`}
                >
                  <span className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${style.tone}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] leading-snug text-slate-100 font-medium">{it.title}</span>
                    {it.body && <span className="block text-[11px] text-slate-400 mt-0.5 line-clamp-2">{it.body}</span>}
                    <span className="flex items-center gap-1 text-[10px] text-slate-500 mt-0.5">
                      {ago(it.created_at)}
                      {it.emailed && (
                        <>
                          <span aria-hidden>·</span>
                          <Mail className="w-2.5 h-2.5" aria-hidden />
                          <span>Emailed</span>
                        </>
                      )}
                    </span>
                  </span>
                  {fresh && <span className="mt-1.5 w-2 h-2 rounded-full bg-brand-400 shrink-0" aria-label="New" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        className="w-9 h-9 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer relative"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-500 text-[10px] font-bold leading-[18px] text-white text-center ring-2 ring-[#0A0A0B]">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={view === 'settings' ? 'Email settings' : 'Notifications'}
          className={`absolute ${align === 'right' ? 'right-0' : '-right-12'} top-full mt-2 w-[min(21rem,calc(100vw-2rem))] rounded-2xl bg-[#0F0F11]/95 backdrop-blur-xl border border-slate-800 shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150`}
        >
          {view === 'settings' ? settings : list}
        </div>
      )}
    </div>
  );
};
