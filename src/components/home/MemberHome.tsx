import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Check, ExternalLink, Loader2, PenLine, Plus, Bookmark, Users,
} from 'lucide-react';
import { StudentSession } from '../../lib/session';
import { linkProps } from '../../lib/router';
import { TOOLS, ToolId, ToolMark } from '../tools/toolIdentity';
import { openToolsLauncher } from '../tools/ToolsLauncher';
import { LayoutGrid } from 'lucide-react';
import { Avatar, formatDate } from '../tools/ui';
import { TONE_CLS, addToApplicationTracker, templateOf, todayIso } from '../tools/trackerTemplates';
import {
  AdviceInbox, Opportunity, Tracker, TrackerItem, ToolError,
  createTracker, listOpportunities, listTrackers, loadAdviceInbox, personPhoto, personRole,
  respondToAdvice, saveTrackerItem, toolErrorMessage,
} from '../../services/member-tools-service';

/**
 * The home page for a logged-in member: their next tasks, Ask an alumnus
 * requests and fresh opportunities, each usable right here, plus a shortcut to
 * every tool. Everything loads through the member-tools RPCs (migration 049).
 */

interface MemberHomeProps {
  session: StudentSession;
  onNavigate: (tab: string, param?: string) => void;
}

type Load<T> = { state: 'loading' } | { state: 'ready'; data: T } | { state: 'error'; message: string; status: string };

function useLoad<T>(loader: () => Promise<T>) {
  const [value, setValue] = useState<Load<T>>({ state: 'loading' });
  const reload = useCallback(() => {
    loader()
      .then((data) => setValue({ state: 'ready', data }))
      .catch((error) => setValue({
        state: 'error',
        message: toolErrorMessage(error),
        status: error instanceof ToolError ? error.status : 'error',
      }));
  }, [loader]);
  useEffect(reload, [reload]);
  return [value, setValue, reload] as const;
}

const cardCls = 'glass-panel rounded-2xl p-4 sm:p-5 flex flex-col min-w-0 text-left';

const CardHeader: React.FC<{ tool: ToolId; title: string; href: ReturnType<typeof linkProps>; badge?: number }> = ({ tool, title, href, badge }) => (
  <div className="mb-3 flex items-center justify-between gap-2">
    <h2 className="flex items-center gap-2 text-sm sm:text-base font-bold text-white">
      <ToolMark tool={tool} size="sm" />
      {title}
      {!!badge && (
        <span className="rounded-full bg-brand-500/20 border border-brand-500/30 px-2 py-0.5 text-[11px] font-bold text-brand-200">{badge}</span>
      )}
    </h2>
    <a {...href} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white shrink-0">
      Open <ArrowRight className="w-3 h-3" aria-hidden="true" />
    </a>
  </div>
);

const Muted: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{children}</p>
);

const Loading = () => (
  <div className="flex items-center gap-2 text-xs text-slate-500" role="status">
    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> Loading
  </div>
);

// ------------------------------------------------------------------ trackers

type UpNext = { tracker: Tracker; item: TrackerItem };

function isDone(tracker: Tracker, item: TrackerItem): boolean {
  return !!templateOf(tracker.template).statuses.find((s) => s.id === item.status)?.done;
}

const QUICK_TRACKER_TITLE = 'My tasks';

const TrackersCard: React.FC<{ onNavigate: MemberHomeProps['onNavigate'] }> = ({ onNavigate }) => {
  const [trackers, setTrackers, reload] = useLoad(listTrackers);
  const [busy, setBusy] = useState<string | null>(null);
  const [newTask, setNewTask] = useState('');
  const [newDue, setNewDue] = useState('');
  const [error, setError] = useState('');

  const upNext = useMemo<UpNext[]>(() => {
    if (trackers.state !== 'ready') return [];
    const open: UpNext[] = [];
    for (const tracker of trackers.data) {
      for (const item of tracker.items) {
        if (!isDone(tracker, item)) open.push({ tracker, item });
      }
    }
    // Dated items first (soonest first), then undated in their list order.
    return open
      .sort((a, b) => {
        const ad = a.item.due_date || '9999-12-31';
        const bd = b.item.due_date || '9999-12-31';
        return ad === bd ? a.item.sort_order - b.item.sort_order : ad < bd ? -1 : 1;
      })
      .slice(0, 5);
  }, [trackers]);

  const setStatus = async (tracker: Tracker, item: TrackerItem, status: string) => {
    setBusy(item.id);
    setError('');
    try {
      await saveTrackerItem(tracker.id, { ...item, status });
      // Update in place so the row leaves the list without a reload flash.
      setTrackers((prev) => prev.state !== 'ready' ? prev : {
        state: 'ready',
        data: prev.data.map((t) => t.id !== tracker.id ? t : {
          ...t,
          items: t.items.map((i) => (i.id === item.id ? { ...i, status } : i)),
        }),
      });
    } catch (e) {
      setError(toolErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const addTask = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = newTask.trim();
    if (!title || trackers.state !== 'ready') return;
    setBusy('new');
    setError('');
    try {
      const item = { title, status: 'todo', due_date: newDue || null };
      const target = trackers.data.find((t) => t.template === 'custom' && t.title === QUICK_TRACKER_TITLE);
      if (target) await saveTrackerItem(target.id, item);
      else await createTracker(QUICK_TRACKER_TITLE, 'custom', [item]);
      setNewTask('');
      setNewDue('');
      reload();
    } catch (e) {
      setError(toolErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const today = todayIso();

  return (
    <section className={cardCls} aria-label="Up next">
      <CardHeader tool="trackers" title="Up next" href={linkProps('tools', onNavigate, 'trackers')} />
      {trackers.state === 'loading' && <Loading />}
      {trackers.state === 'error' && <Muted>{trackers.message}</Muted>}
      {trackers.state === 'ready' && (
        <>
          {upNext.length === 0 ? (
            <Muted>
              {trackers.data.length === 0
                ? 'Nothing planned yet. Add a task below, or start an exam, internship or job tracker.'
                : 'All caught up. Nothing open in your trackers.'}
            </Muted>
          ) : (
            <ul className="space-y-1.5">
              {upNext.map(({ tracker, item }) => {
                const def = templateOf(tracker.template);
                const overdue = !!item.due_date && item.due_date < today;
                const doneStatus = def.statuses.find((s) => s.done);
                return (
                  <li key={item.id} className="flex items-center gap-2.5 rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2">
                    {def.applications ? (
                      <select
                        aria-label={`Stage for ${item.title}`}
                        value={item.status}
                        disabled={busy === item.id}
                        onChange={(e) => setStatus(tracker, item, e.target.value)}
                        className={`shrink-0 rounded-lg border px-1.5 py-1 text-[11px] font-semibold cursor-pointer ${TONE_CLS[def.statuses.find((s) => s.id === item.status)?.tone || 'slate']}`}
                      >
                        {def.statuses.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Mark "${item.title}" done`}
                        disabled={busy === item.id || !doneStatus}
                        onClick={() => doneStatus && setStatus(tracker, item, doneStatus.id)}
                        className="group w-5 h-5 shrink-0 rounded-md border border-slate-600 hover:border-brand-400 hover:bg-brand-500/20 flex items-center justify-center cursor-pointer disabled:opacity-50"
                      >
                        {busy === item.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3 text-transparent group-hover:text-brand-300" />}
                      </button>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs sm:text-sm font-semibold text-white">
                        {item.title}{item.organization ? <span className="font-normal text-slate-400"> · {item.organization}</span> : null}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {tracker.title}
                        {item.due_date && (
                          <span className={overdue ? 'text-red-300' : item.due_date === today ? 'text-amber-200' : ''}>
                            {' · '}{overdue ? 'Overdue, ' : item.due_date === today ? 'Today, ' : ''}{formatDate(item.due_date)}
                          </span>
                        )}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <form onSubmit={addTask} className="mt-3 flex flex-wrap items-center gap-2">
            <input
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              maxLength={200}
              placeholder="Add a task"
              aria-label="New task"
              className="min-w-0 flex-[1_1_10rem] bg-slate-900 border border-slate-800 focus:border-brand-500/60 focus:outline-none rounded-lg px-3 py-2 text-base sm:text-sm text-white placeholder:text-slate-500"
            />
            <input
              type="date"
              value={newDue}
              onChange={(e) => setNewDue(e.target.value)}
              aria-label="Due date (optional)"
              className="flex-[0_1_9.5rem] bg-slate-900 border border-slate-800 focus:border-brand-500/60 focus:outline-none rounded-lg px-2 py-2 text-base sm:text-sm text-slate-300 [color-scheme:dark]"
            />
            <button
              type="submit"
              disabled={!newTask.trim() || busy === 'new'}
              className="inline-flex items-center gap-1 rounded-lg bg-[#157F4A] hover:bg-[#11663C] px-3 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy === 'new' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} Add
            </button>
          </form>
        </>
      )}
      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
    </section>
  );
};

// ------------------------------------------------------------ Ask an alumnus

const AdviceCard: React.FC<{ onNavigate: MemberHomeProps['onNavigate'] }> = ({ onNavigate }) => {
  const [inbox, setInbox] = useLoad<AdviceInbox>(loadAdviceInbox);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const pendingIn = inbox.state === 'ready' ? inbox.data.received.filter((r) => r.status === 'pending') : [];
  const acceptedIn = inbox.state === 'ready' ? inbox.data.received.filter((r) => r.status === 'accepted') : [];
  const sent = inbox.state === 'ready' ? inbox.data.sent.slice(0, 3) : [];

  const respond = async (id: string, status: 'accepted' | 'declined') => {
    setBusy(id);
    setError('');
    try {
      await respondToAdvice(id, status);
      setInbox((prev) => prev.state !== 'ready' ? prev : {
        state: 'ready',
        data: { ...prev.data, received: prev.data.received.map((r) => (r.id === id ? { ...r, status } : r)) },
      });
    } catch (e) {
      setError(toolErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const statusLabel: Record<string, string> = {
    pending: 'Waiting', accepted: 'Accepted', declined: 'Declined', answered: 'Replied',
  };

  return (
    <section className={cardCls} aria-label="Ask an alumnus">
      <CardHeader tool="ask" title="Ask an alumnus" href={linkProps('tools', onNavigate, 'ask')} badge={pendingIn.length} />
      {inbox.state === 'loading' && <Loading />}
      {inbox.state === 'error' && <Muted>{inbox.message}</Muted>}
      {inbox.state === 'ready' && (
        <div className="space-y-3">
          {pendingIn.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">New requests for you</p>
              <ul className="space-y-1.5">
                {pendingIn.slice(0, 3).map((r) => (
                  <li key={r.id} className="rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={r.person.full_name} src={personPhoto(r.person)} size={30} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs sm:text-sm font-semibold text-white">{r.subject}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {r.person.full_name} · {r.kind === 'cv_review' ? 'CV review' : 'Advice'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={busy === r.id} onClick={() => respond(r.id, 'accepted')}
                        className="flex-1 rounded-lg bg-[#157F4A] hover:bg-[#11663C] px-2 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50">
                        Accept
                      </button>
                      <button type="button" disabled={busy === r.id} onClick={() => respond(r.id, 'declined')}
                        className="flex-1 rounded-lg bg-white/5 border border-white/15 hover:bg-white/10 px-2 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50">
                        Decline
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {acceptedIn.length > 0 && (
            <a {...linkProps('tools', onNavigate, 'ask')}
              className="flex items-center justify-between gap-2 rounded-xl border border-brand-500/25 bg-brand-500/10 px-3 py-2 text-xs sm:text-sm font-semibold text-brand-100 hover:bg-brand-500/15">
              <span className="flex items-center gap-2"><PenLine className="w-3.5 h-3.5" aria-hidden="true" /> {acceptedIn.length} accepted {acceptedIn.length === 1 ? 'request needs' : 'requests need'} your reply</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
          {sent.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">Your requests</p>
              <ul className="space-y-1">
                {sent.map((r) => (
                  <li key={r.id}>
                    <a {...linkProps('tools', onNavigate, 'ask')} className="flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-white/[0.04]">
                      <span className="min-w-0 flex-1 truncate text-xs sm:text-sm text-slate-200">
                        {r.subject} <span className="text-slate-500">· {r.person.full_name}</span>
                      </span>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${r.status === 'answered' ? TONE_CLS.green : r.status === 'declined' ? TONE_CLS.red : r.status === 'accepted' ? TONE_CLS.blue : TONE_CLS.slate}`}>
                        {statusLabel[r.status]}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {pendingIn.length === 0 && acceptedIn.length === 0 && sent.length === 0 && (
            <Muted>Get career advice or a CV review from IBA alumni. Your requests and their replies show up here.</Muted>
          )}
          <a {...linkProps('tools', onNavigate, 'ask')}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/5 border border-white/15 hover:bg-white/10 px-3 py-2 text-xs font-semibold text-white">
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Ask an alumnus
          </a>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
    </section>
  );
};

// ------------------------------------------------------------- opportunities

const OpportunitiesCard: React.FC<{ onNavigate: MemberHomeProps['onNavigate'] }> = ({ onNavigate }) => {
  const [board] = useLoad(listOpportunities);
  const [saved, setSaved] = useState<Record<string, 'saving' | 'saved' | 'error'>>({});

  const latest: Opportunity[] = board.state === 'ready'
    ? board.data.opportunities.filter((o) => o.is_open && !o.is_mine).slice(0, 3)
    : [];

  const save = async (o: Opportunity) => {
    setSaved((s) => ({ ...s, [o.id]: 'saving' }));
    try {
      await addToApplicationTracker(o.kind, {
        title: o.title,
        organization: o.organization,
        due_date: o.deadline,
        link: o.apply_url,
      });
      setSaved((s) => ({ ...s, [o.id]: 'saved' }));
    } catch {
      setSaved((s) => ({ ...s, [o.id]: 'error' }));
    }
  };

  return (
    <section className={cardCls} aria-label="Opportunities">
      <CardHeader tool="opportunities" title="Opportunities" href={linkProps('tools', onNavigate, 'opportunities')} />
      {board.state === 'loading' && <Loading />}
      {board.state === 'error' && <Muted>{board.message}</Muted>}
      {board.state === 'ready' && (
        <div className="space-y-2">
          {latest.length === 0 ? (
            <Muted>No open jobs or internships right now. Alumni post them here as they come up.</Muted>
          ) : (
            <ul className="space-y-1.5">
              {latest.map((o) => (
                <li key={o.id} className="rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2">
                  <p className="truncate text-xs sm:text-sm font-semibold text-white">{o.title}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {o.organization} · {o.kind === 'internship' ? 'Internship' : 'Job'}
                    {o.deadline ? ` · Apply by ${formatDate(o.deadline)}` : ''}
                  </p>
                  <div className="mt-1.5 flex gap-2">
                    <button
                      type="button"
                      disabled={saved[o.id] === 'saving' || saved[o.id] === 'saved'}
                      onClick={() => save(o)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/15 hover:bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-60 disabled:cursor-default"
                    >
                      {saved[o.id] === 'saving' ? <Loader2 className="w-3 h-3 animate-spin" />
                        : saved[o.id] === 'saved' ? <Check className="w-3 h-3 text-brand-300" />
                        : <Bookmark className="w-3 h-3" />}
                      {saved[o.id] === 'saved' ? 'In your tracker' : saved[o.id] === 'error' ? 'Try again' : 'Track it'}
                    </button>
                    {o.apply_url && (
                      <a href={o.apply_url} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-brand-300 hover:bg-brand-500/10">
                        Apply <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {board.data.can_post && (
            <a {...linkProps('tools', onNavigate, 'opportunities')}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/5 border border-white/15 hover:bg-white/10 px-3 py-2 text-xs font-semibold text-white">
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Post an opportunity
            </a>
          )}
        </div>
      )}
    </section>
  );
};

// --------------------------------------------------------------------- page

export const MemberHome: React.FC<MemberHomeProps> = ({ session, onNavigate }) => {
  const firstName = (session.displayName || '').trim().split(/\s+/)[0] || 'there';
  const verified = session.verificationStatus === 'admin_verified';

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 animate-in fade-in duration-300">
      {/* Welcome bar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 text-left">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Avatar name={session.displayName} src={session.photoUrl} size={48} />
          <div className="min-w-0">
            <p className="font-display text-lg sm:text-xl font-extrabold text-white truncate">Welcome back, {firstName}</p>
            <p className="text-xs sm:text-sm text-slate-400 truncate">
              {[session.batchName, session.headline].filter(Boolean).join(' · ') || 'IBA RU member'}
              {!verified && <span className="text-amber-200"> · Waiting for an admin to verify your profile</span>}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
          <button type="button" onClick={openToolsLauncher}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#157F4A] hover:bg-[#11663C] px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand-600/25 cursor-pointer">
            <LayoutGrid className="w-4 h-4" aria-hidden="true" /> Open tools
          </button>
          <a {...linkProps('update_profile', onNavigate)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/5 border border-white/15 hover:bg-white/10 px-3 py-2 text-xs font-semibold text-white">
            <PenLine className="w-3.5 h-3.5" aria-hidden="true" /> My profile
          </a>
          <a {...linkProps('directory', onNavigate)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/5 border border-white/15 hover:bg-white/10 px-3 py-2 text-xs font-semibold text-white">
            <Users className="w-3.5 h-3.5" aria-hidden="true" /> Directory
          </a>
        </div>
      </div>

      {/* Your tools: an app-grid right under the greeting, like a phone home screen */}
      <section aria-label="Your tools" className="mt-3 sm:mt-4 glass-panel rounded-2xl p-3 sm:p-4 text-left">
        <p className="mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Your tools</p>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-x-2 gap-y-3">
          {TOOLS.map((t) => (
            <a key={t.id} {...linkProps('tools', onNavigate, t.id)} title={t.blurb}
              className="group flex flex-col items-center gap-1.5 rounded-xl p-1 text-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
              <span className="transition-transform group-hover:-translate-y-0.5 group-active:scale-95"><ToolMark tool={t} size="lg" /></span>
              <span className="text-[11px] sm:text-xs font-semibold leading-tight text-slate-200">{t.label}</span>
            </a>
          ))}
        </div>
      </section>

      {/* Live cards */}
      <div className="mt-3 sm:mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 items-start">
        <TrackersCard onNavigate={onNavigate} />
        <AdviceCard onNavigate={onNavigate} />
        <OpportunitiesCard onNavigate={onNavigate} />
      </div>

    </div>
  );
};
