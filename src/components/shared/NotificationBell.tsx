import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, FileText, Handshake, MessageCircleQuestion, CheckCircle2, XCircle, Flag, Lightbulb } from 'lucide-react';
import { AdviceRequest, loadAdviceInbox, personPhoto } from '../../services/member-tools-service';
import { loadMyCorrectionNotices, CorrectionNotice } from '../../services/corrections-service';
import { getStudentSession } from '../../lib/session';

/**
 * The bell in the header. It shows what needs the member: requests from juniors
 * or anyone else (advice, CV review, reference), answers to their own requests,
 * and suggestions or flags on profiles they are linked to. "New" means newer
 * than the last time the member opened the bell on this device.
 */

type Item = {
  id: string;
  at: string;
  icon: React.ElementType;
  tone: string;
  title: string;
  text: string;
  photo?: string;
  tab: string;
  param?: string;
};

const KIND_LABEL: Record<string, string> = { advice: 'career advice', cv_review: 'a CV review', reference: 'a reference' };
const KIND_ICON: Record<string, React.ElementType> = { advice: MessageCircleQuestion, cv_review: FileText, reference: Handshake };

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function toItems(received: AdviceRequest[], sent: AdviceRequest[], notices: CorrectionNotice[]): Item[] {
  const out: Item[] = [];
  received.forEach((r) => {
    if (r.status !== 'pending') return;
    out.push({
      id: `in-${r.id}`,
      at: r.created_at,
      icon: KIND_ICON[r.kind] || MessageCircleQuestion,
      tone: 'text-teal-300 bg-teal-400/10',
      title: `${r.person.full_name} asked you for ${KIND_LABEL[r.kind] || 'help'}`,
      text: r.subject,
      photo: personPhoto(r.person),
      tab: 'tools',
      param: 'ask',
    });
  });
  sent.forEach((r) => {
    if (r.status === 'pending') return;
    const ok = r.status !== 'declined';
    out.push({
      id: `out-${r.id}-${r.status}`,
      at: r.updated_at,
      icon: ok ? CheckCircle2 : XCircle,
      tone: ok ? 'text-brand-300 bg-brand-400/10' : 'text-slate-300 bg-white/5',
      title: `${r.person.full_name} ${r.status === 'answered' ? 'replied to' : r.status === 'accepted' ? 'accepted' : 'declined'} your request`,
      text: r.subject,
      photo: personPhoto(r.person),
      tab: 'tools',
      param: 'ask',
    });
  });
  notices.forEach((n) => {
    const flag = n.kind === 'flag';
    out.push({
      id: `fix-${n.id}`,
      at: n.created_at,
      icon: flag ? Flag : Lightbulb,
      tone: flag ? 'text-amber-300 bg-amber-400/10' : 'text-sky-300 bg-sky-400/10',
      title: flag ? `A linked alumnus flagged ${n.target_label}` : `New suggestion for ${n.target_label}`,
      text: n.message,
      tab: n.target_type === 'company' ? 'companies' : 'alumni',
      param: n.target_slug || undefined,
    });
  });
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20);
}

export const NotificationBell: React.FC<{ onNavigate: (tab: string, param?: string) => void; align?: 'left' | 'right' }> = ({ onNavigate, align = 'right' }) => {
  const profileId = getStudentSession()?.profileId || 'guest';
  const seenKey = `iba_notif_seen_${profileId}`;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [seen, setSeen] = useState<string>(() => {
    try { return localStorage.getItem(seenKey) || ''; } catch { return ''; }
  });
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const [inbox, notices] = await Promise.all([
      loadAdviceInbox().catch(() => ({ is_alumnus: false, sent: [], received: [] })),
      loadMyCorrectionNotices().catch(() => [] as CorrectionNotice[]),
    ]);
    setItems(toItems(inbox.received || [], inbox.sent || [], notices));
  }, []);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 120_000);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => { window.clearInterval(t); window.removeEventListener('focus', onFocus); };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  const unread = (items || []).filter((i) => i.at > seen).length;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      load();
      // Opening the bell marks everything as seen (the dot clears; items stay listed).
      const now = new Date().toISOString();
      window.setTimeout(() => {
        setSeen(now);
        try { localStorage.setItem(seenKey, now); } catch { /* ignore */ }
      }, 1500);
    }
  };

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
          aria-label="Notifications"
          className={`absolute ${align === 'right' ? 'right-0' : '-right-12'} top-full mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl bg-[#0F0F11]/95 backdrop-blur-xl border border-slate-800 shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150`}
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2">
            <span className="text-xs font-bold text-white">Notifications</span>
            {unread > 0 && <span className="text-[10px] font-semibold text-brand-400">{unread} new</span>}
          </div>
          {items === null ? (
            <p className="py-6 text-center text-xs text-slate-500">Loading…</p>
          ) : items.length === 0 ? (
            <div className="py-6 text-center">
              <Bell className="w-5 h-5 mx-auto text-slate-600" />
              <p className="mt-2 text-xs text-slate-300 font-medium">You're all caught up</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Requests for advice, CV reviews or references will show up here.</p>
            </div>
          ) : (
            <ul className="max-h-[60vh] overflow-y-auto space-y-1.5 -mx-1 px-1">
              {items.map((it) => {
                const Icon = it.icon;
                const isNew = it.at > seen;
                return (
                  <li key={it.id}>
                    <button
                      type="button"
                      onClick={() => { setOpen(false); onNavigate(it.tab, it.param); }}
                      className={`w-full text-left flex gap-2.5 p-2 rounded-xl border transition-colors ${isNew ? 'bg-brand-500/[0.07] border-brand-500/20' : 'bg-slate-900/60 border-slate-800/60'} hover:border-slate-600`}
                    >
                      <span className={`relative shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${it.tone}`}>
                        {it.photo ? <img src={it.photo} alt="" className="w-8 h-8 rounded-full object-cover" /> : <Icon className="w-4 h-4" />}
                        {it.photo && <span className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-[#0F0F11] ${it.tone} bg-[#0F0F11]`}><Icon className="w-2.5 h-2.5" /></span>}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px] leading-snug text-slate-100 font-medium">{it.title}</span>
                        {it.text && <span className="block text-[11px] text-slate-400 mt-0.5 truncate">{it.text}</span>}
                        <span className="block text-[10px] text-slate-500 mt-0.5">{ago(it.at)}</span>
                      </span>
                      {isNew && <span className="mt-1.5 w-2 h-2 rounded-full bg-brand-400 shrink-0" aria-label="New" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
