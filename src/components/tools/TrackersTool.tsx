import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Columns3, ExternalLink, List, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Tracker,
  TrackerItem,
  TrackerTemplate,
  createTracker,
  deleteTracker,
  deleteTrackerItem,
  listTrackers,
  renameTracker,
  saveTrackerItem,
  toolErrorMessage,
} from '../../services/member-tools-service';
import { EmptyState, Field, Notice, Panel, SectionTitle, dangerBtn, formatDate, ghostBtn, greenBtn, inputCls } from './ui';
import { TEMPLATES, TONE_CLS, TemplateDef, templateOf, todayIso } from './trackerTemplates';

export const TrackersTool: React.FC = () => {
  const [trackers, setTrackers] = useState<Tracker[] | null>(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const refresh = async () => {
    try {
      setTrackers(await listTrackers());
      setError('');
    } catch (e) {
      setError(toolErrorMessage(e));
      setTrackers((t) => t ?? []);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const open = trackers?.find((t) => t.id === openId) || null;

  if (trackers === null) return <div className="min-h-[30vh]" role="status" aria-label="Loading" />;

  if (open) {
    return <TrackerDetail tracker={open} onBack={() => setOpenId(null)} onChanged={refresh} onDeleted={() => { setOpenId(null); void refresh(); }} />;
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="error">{error}</Notice>}

      {creating ? (
        <CreateTracker
          onCancel={() => setCreating(false)}
          onCreated={async (id) => {
            setCreating(false);
            await refresh();
            setOpenId(id);
          }}
        />
      ) : (
        <div className="flex justify-between items-center gap-3">
          <p className="text-xs sm:text-sm text-slate-400">{trackers.length ? `${trackers.length} tracker${trackers.length === 1 ? '' : 's'}` : ''}</p>
          <button type="button" onClick={() => setCreating(true)} className={greenBtn}>
            <Plus className="w-3.5 h-3.5" /> New tracker
          </button>
        </div>
      )}

      {!creating && trackers.length === 0 && !error && (
        <EmptyState
          title="No trackers yet"
          body="Start from a template: exam week, internship applications, job hunt or a goal."
          action={<button type="button" onClick={() => setCreating(true)} className={greenBtn}><Plus className="w-3.5 h-3.5" /> New tracker</button>}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {trackers.map((t) => {
          const def = templateOf(t.template);
          const done = t.items.filter((i) => def.statuses.find((s) => s.id === i.status)?.done).length;
          const pct = t.items.length ? Math.round((done / t.items.length) * 100) : 0;
          const next = t.items
            .filter((i) => i.due_date && !def.statuses.find((s) => s.id === i.status)?.done)
            .sort((a, b) => (a.due_date! < b.due_date! ? -1 : 1))[0];
          return (
            <button key={t.id} type="button" onClick={() => setOpenId(t.id)} className="surface-card surface-card--interactive p-4 text-left cursor-pointer">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-400">{def.label}</p>
              <p className="font-display text-base font-bold text-white mt-1 truncate">{t.title}</p>
              <div className="mt-3 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-brand-500 rounded-full" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-xs text-slate-400 mt-2">
                {done}/{t.items.length} done
                {next && <> · next: {formatDate(next.due_date)}</>}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const CreateTracker: React.FC<{ onCancel: () => void; onCreated: (id: string) => void }> = ({ onCancel, onCreated }) => {
  const [template, setTemplate] = useState<TrackerTemplate>('exam');
  const def = templateOf(template);
  const [title, setTitle] = useState(def.defaultTitle);
  const [start, setStart] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = (t: TemplateDef) => {
    if (!title || TEMPLATES.some((x) => x.defaultTitle === title)) setTitle(t.defaultTitle);
    setTemplate(t.id);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const id = await createTracker(title.trim() || def.defaultTitle, template, def.starter(start));
      onCreated(id);
    } catch (err) {
      setError(toolErrorMessage(err));
      setBusy(false);
    }
  };

  const showsDates = template === 'exam' || template === 'goal';

  return (
    <Panel>
      <SectionTitle>New tracker</SectionTitle>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => pick(t)}
              aria-pressed={template === t.id}
              className={`rounded-xl border px-3.5 py-3 text-left cursor-pointer transition-colors ${
                template === t.id ? 'border-brand-500/60 bg-brand-500/10' : 'border-slate-800 bg-slate-950/40 hover:border-slate-700'
              }`}
            >
              <p className="text-sm font-bold text-white">{t.label}</p>
              <p className="text-xs text-slate-400 mt-0.5">{t.blurb}</p>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Name">
            <input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          </Field>
          {showsDates && (
            <Field label={template === 'exam' ? 'First day' : 'Start date'}>
              <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={inputCls} />
            </Field>
          )}
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={greenBtn}>{busy ? 'Creating…' : 'Create tracker'}</button>
          <button type="button" onClick={onCancel} className={ghostBtn}>Cancel</button>
        </div>
      </form>
    </Panel>
  );
};

const TrackerDetail: React.FC<{ tracker: Tracker; onBack: () => void; onChanged: () => Promise<void>; onDeleted: () => void }> = ({ tracker, onBack, onChanged, onDeleted }) => {
  const def = templateOf(tracker.template);
  const [filter, setFilter] = useState<string>('all');
  const [editingTitle, setEditingTitle] = useState(false);
  const [title, setTitle] = useState(tracker.title);
  const [error, setError] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  // Applications default to a board (Huntr/Teal style); task lists to a dated list (Todoist style).
  const [layout, setLayout] = useState<'list' | 'board'>(() => {
    try { return (localStorage.getItem(`iba_tracker_layout_${tracker.id}`) as 'list' | 'board') || (def.applications ? 'board' : 'list'); } catch { return def.applications ? 'board' : 'list'; }
  });
  const chooseLayout = (l: 'list' | 'board') => {
    setLayout(l);
    try { localStorage.setItem(`iba_tracker_layout_${tracker.id}`, l); } catch { /* ignore */ }
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const i of tracker.items) c[i.status] = (c[i.status] || 0) + 1;
    return c;
  }, [tracker.items]);

  const items = filter === 'all' ? tracker.items : tracker.items.filter((i) => i.status === filter);

  const run = async (fn: () => Promise<unknown>) => {
    try {
      setError('');
      await fn();
      await onChanged();
    } catch (e) {
      setError(toolErrorMessage(e));
    }
  };

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className={ghostBtn}><ArrowLeft className="w-3.5 h-3.5" /> All trackers</button>

      <Panel>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-400">{def.label}</p>
            {editingTitle ? (
              <form
                className="flex gap-2 mt-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(() => renameTracker(tracker.id, title)).then(() => setEditingTitle(false));
                }}
              >
                <input autoFocus maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={`${inputCls} mt-0`} />
                <button type="submit" className={greenBtn}>Save</button>
              </form>
            ) : (
              <h2 className="font-display text-xl font-bold text-white mt-1 flex items-center gap-2">
                <span className="truncate">{tracker.title}</span>
                <button type="button" aria-label="Rename tracker" onClick={() => setEditingTitle(true)} className="text-slate-500 hover:text-white cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
              </h2>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Delete "${tracker.title}" and all its items?`)) void deleteTracker(tracker.id).then(onDeleted).catch((e) => setError(toolErrorMessage(e)));
            }}
            className={dangerBtn}
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>

        <div className="no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto">
          {[{ id: 'all', label: 'All' }, ...def.statuses].map((s) => {
            const n = s.id === 'all' ? tracker.items.length : counts[s.id] || 0;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setFilter(s.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === s.id ? 'bg-[#157F4A] text-white' : 'bg-slate-900/80 text-slate-300 border border-slate-800'
                }`}
              >
                {s.label} <span className="opacity-70">{n}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full bg-slate-900/80 border border-slate-800 p-1">
            {([['list', 'List', List], ['board', 'Board', Columns3]] as const).map(([id, label, Icon]) => (
              <button key={id} type="button" aria-pressed={layout === id} onClick={() => chooseLayout(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${layout === id ? 'bg-[#fbbf24]/20 text-white' : 'text-slate-300'}`}>
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>
          <ProgressSummary tracker={tracker} />
        </div>
      </Panel>

      {def.applications && <PipelineStats tracker={tracker} />}

      {error && <Notice tone="error">{error}</Notice>}

      <AddItem def={def} onAdd={(item) => run(() => saveTrackerItem(tracker.id, item))} />

      {layout === 'board' ? (
        <Board
          def={def}
          items={tracker.items}
          onStatus={(item, status) => run(() => saveTrackerItem(tracker.id, { ...item, status }))}
          onEdit={(id) => { setEditId(id); chooseLayout('list'); }}
        />
      ) : items.length === 0 ? (
        <EmptyState title={tracker.items.length ? 'Nothing in this stage' : 'No items yet'} body={tracker.items.length ? undefined : 'Add your first item above.'} />
      ) : (
        <div className="space-y-4">
          {groupByDate(items, def).map((group) => (
            <div key={group.label}>
              {group.label && <p className={`mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] ${group.tone}`}>{group.label} <span className="text-slate-500">{group.items.length}</span></p>}
              <div className="space-y-2">
                {group.items.map((item) =>
                  editId === item.id ? (
                    <ItemEditor
                      key={item.id}
                      def={def}
                      item={item}
                      onCancel={() => setEditId(null)}
                      onSave={(patch) => run(() => saveTrackerItem(tracker.id, { ...item, ...patch })).then(() => setEditId(null))}
                      onDelete={() => run(() => deleteTrackerItem(item.id)).then(() => setEditId(null))}
                    />
                  ) : (
                    <ItemRow
                      key={item.id}
                      def={def}
                      item={item}
                      onStatus={(status) => run(() => saveTrackerItem(tracker.id, { ...item, status }))}
                      onEdit={() => setEditId(item.id)}
                    />
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ------------------------------------------------------ grouping and views

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Todoist-style buckets: Overdue, Today, This week, Later, No date, Done. */
function groupByDate(items: TrackerItem[], def: TemplateDef): Array<{ label: string; tone: string; items: TrackerItem[] }> {
  const today = todayIso();
  const week = addDaysIso(today, 7);
  const isDone = (i: TrackerItem) => !!def.statuses.find((s) => s.id === i.status)?.done;
  const byDate = (a: TrackerItem, b: TrackerItem) => (a.due_date || '9999') < (b.due_date || '9999') ? -1 : (a.due_date || '9999') > (b.due_date || '9999') ? 1 : a.sort_order - b.sort_order;
  const open = items.filter((i) => !isDone(i));
  const groups = [
    { label: 'Overdue', tone: 'text-red-300', items: open.filter((i) => i.due_date && i.due_date < today) },
    { label: 'Today', tone: 'text-amber-200', items: open.filter((i) => i.due_date === today) },
    { label: 'Next 7 days', tone: 'text-slate-300', items: open.filter((i) => i.due_date && i.due_date > today && i.due_date <= week) },
    { label: 'Later', tone: 'text-slate-400', items: open.filter((i) => i.due_date && i.due_date > week) },
    { label: 'No date', tone: 'text-slate-400', items: open.filter((i) => !i.due_date) },
    { label: 'Done', tone: 'text-brand-300', items: items.filter(isDone) },
  ].map((g) => ({ ...g, items: [...g.items].sort(byDate) }));
  return groups.filter((g) => g.items.length);
}

const ProgressSummary: React.FC<{ tracker: Tracker }> = ({ tracker }) => {
  const def = templateOf(tracker.template);
  const done = tracker.items.filter((i) => def.statuses.find((s) => s.id === i.status)?.done).length;
  const pct = tracker.items.length ? Math.round((done / tracker.items.length) * 100) : 0;
  return (
    <div className="flex items-center gap-2 text-xs text-slate-400">
      <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full bg-[#fbbf24]" style={{ width: `${pct}%` }} /></div>
      {done}/{tracker.items.length} {def.applications ? 'closed' : 'done'}
    </div>
  );
};

/** Pipeline metrics, like Huntr's job-search metrics: how far applications get. */
const PipelineStats: React.FC<{ tracker: Tracker }> = ({ tracker }) => {
  const c = (ids: string[]) => tracker.items.filter((i) => ids.includes(i.status)).length;
  const applied = c(['applied', 'test', 'interview', 'offer', 'rejected']);
  const progressed = c(['test', 'interview', 'offer']);
  const interviews = c(['interview', 'offer']);
  const offers = c(['offer']);
  const rate = (x: number) => (applied ? `${Math.round((x / applied) * 100)}%` : '—');
  const tiles = [
    { label: 'Wishlist', value: String(c(['wishlist'])) },
    { label: 'Applied', value: String(applied) },
    { label: 'Response rate', value: rate(progressed + c(['rejected'])) },
    { label: 'Interview rate', value: rate(interviews) },
    { label: 'Offers', value: String(offers) },
  ];
  return (
    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
      {tiles.map((t) => (
        <div key={t.label} className="surface-card px-3 py-2.5">
          <p className="font-display text-lg sm:text-xl font-black text-white tabular-nums">{t.value}</p>
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400 leading-tight">{t.label}</p>
        </div>
      ))}
    </div>
  );
};

/** Kanban board: one column per stage; move cards with the arrows or the stage menu. */
const Board: React.FC<{ def: TemplateDef; items: TrackerItem[]; onStatus: (item: TrackerItem, status: string) => void; onEdit: (id: string) => void }> = ({ def, items, onStatus, onEdit }) => {
  const today = todayIso();
  return (
    <div className="no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-3 overflow-x-auto snap-x pb-2">
      {def.statuses.map((s, si) => {
        const col = items.filter((i) => i.status === s.id).sort((a, b) => (a.due_date || '9999') < (b.due_date || '9999') ? -1 : 1);
        return (
          <section key={s.id} aria-label={s.label} className="snap-start shrink-0 w-[78vw] sm:w-64 rounded-2xl border border-slate-800 bg-slate-950/50 p-2.5">
            <header className="flex items-center justify-between px-1 mb-2">
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TONE_CLS[s.tone]}`}>{s.label}</span>
              <span className="text-xs text-slate-500">{col.length}</span>
            </header>
            <div className="space-y-2 min-h-[3rem]">
              {col.map((item) => {
                const overdue = item.due_date && !s.done && item.due_date < today;
                return (
                  <article key={item.id} className="rounded-xl border border-white/[0.07] bg-[#121417] p-2.5">
                    <button type="button" onClick={() => onEdit(item.id)} className="block w-full text-left cursor-pointer">
                      <p className="text-sm font-semibold text-white leading-snug">{item.title}</p>
                      {item.organization && <p className="text-xs text-slate-400 truncate">{item.organization}</p>}
                      {item.due_date && (
                        <p className={`mt-1 inline-flex items-center gap-1 text-[11px] ${overdue ? 'text-red-300' : 'text-slate-500'}`}>
                          <CalendarDays className="w-3 h-3" /> {formatDate(item.due_date)}
                        </p>
                      )}
                    </button>
                    <div className="mt-2 flex items-center gap-1">
                      <button type="button" aria-label="Move to previous stage" disabled={si === 0} onClick={() => onStatus(item, def.statuses[si - 1].id)} className="w-7 h-7 rounded-lg border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30 flex items-center justify-center cursor-pointer"><ChevronLeft className="w-3.5 h-3.5" /></button>
                      <button type="button" aria-label="Move to next stage" disabled={si === def.statuses.length - 1} onClick={() => onStatus(item, def.statuses[si + 1].id)} className="w-7 h-7 rounded-lg border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30 flex items-center justify-center cursor-pointer"><ChevronRight className="w-3.5 h-3.5" /></button>
                      {item.link && <a href={item.link} target="_blank" rel="noopener noreferrer" aria-label="Open link" className="ml-auto text-slate-400 hover:text-white"><ExternalLink className="w-3.5 h-3.5" /></a>}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};

const AddItem: React.FC<{ def: TemplateDef; onAdd: (item: { title: string; organization?: string; due_date?: string; status: string }) => Promise<void> }> = ({ def, onAdd }) => {
  const [title, setTitle] = useState('');
  const [org, setOrg] = useState('');
  const [due, setDue] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="glass-panel rounded-2xl p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_150px_auto] gap-2 items-end"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim()) return;
        setBusy(true);
        await onAdd({ title: title.trim(), organization: org.trim() || undefined, due_date: due || undefined, status: def.statuses[0].id });
        setTitle('');
        setOrg('');
        setDue('');
        setBusy(false);
      }}
    >
      <Field label={def.applications ? 'Role' : 'Task'}>
        <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder={def.applications ? 'Management Trainee' : 'What needs doing?'} className={inputCls} />
      </Field>
      {def.applications ? (
        <Field label="Organization">
          <input value={org} maxLength={160} onChange={(e) => setOrg(e.target.value)} placeholder="Company" className={inputCls} />
        </Field>
      ) : <div className="hidden sm:block" />}
      <Field label={def.applications ? 'Deadline' : 'Due'}>
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inputCls} />
      </Field>
      <button type="submit" disabled={busy || !title.trim()} className={`${greenBtn} py-2.5`}><Plus className="w-3.5 h-3.5" /> Add</button>
    </form>
  );
};

const ItemRow: React.FC<{ def: TemplateDef; item: TrackerItem; onStatus: (s: string) => void; onEdit: () => void }> = ({ def, item, onStatus, onEdit }) => {
  const status = def.statuses.find((s) => s.id === item.status) || def.statuses[0];
  const overdue = item.due_date && !status.done && item.due_date < todayIso();
  return (
    <div className="glass-panel-subtle rounded-xl px-3 py-2.5 flex items-center gap-3">
      <select
        aria-label="Status"
        value={item.status}
        onChange={(e) => onStatus(e.target.value)}
        className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold cursor-pointer focus:outline-none ${TONE_CLS[status.tone]}`}
      >
        {def.statuses.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left cursor-pointer">
        <p className={`text-sm font-semibold truncate ${status.done ? 'text-slate-400 line-through decoration-slate-600' : 'text-white'}`}>{item.title}</p>
        <p className="text-xs text-slate-400 truncate flex items-center gap-1.5">
          {item.organization && <span className="truncate">{item.organization}</span>}
          {item.due_date && (
            <span className={`inline-flex items-center gap-1 shrink-0 ${overdue ? 'text-red-300' : ''}`}>
              <CalendarDays className="w-3 h-3" /> {formatDate(item.due_date)}
            </span>
          )}
        </p>
      </button>
      {item.link && (
        <a href={item.link} target="_blank" rel="noopener noreferrer" aria-label="Open link" className="text-slate-400 hover:text-white shrink-0"><ExternalLink className="w-4 h-4" /></a>
      )}
    </div>
  );
};

const ItemEditor: React.FC<{ def: TemplateDef; item: TrackerItem; onCancel: () => void; onSave: (patch: Partial<TrackerItem>) => void; onDelete: () => void }> = ({ def, item, onCancel, onSave, onDelete }) => {
  const [f, setF] = useState({
    title: item.title,
    organization: item.organization || '',
    status: item.status,
    due_date: item.due_date || '',
    link: item.link || '',
    notes: item.notes || '',
  });
  return (
    <form
      className="glass-panel rounded-xl p-3 sm:p-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...f, organization: f.organization || null, due_date: f.due_date || null, link: f.link || null, notes: f.notes || null });
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label={def.applications ? 'Role' : 'Task'}>
          <input required maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Organization">
          <input maxLength={160} value={f.organization} onChange={(e) => setF({ ...f, organization: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Status">
          <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className={inputCls}>
            {def.statuses.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </Field>
        <Field label={def.applications ? 'Deadline' : 'Due date'}>
          <input type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Link" className="sm:col-span-2">
          <input type="url" maxLength={500} placeholder="https://" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <textarea rows={3} maxLength={2000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className={inputCls} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={greenBtn}>Save</button>
        <button type="button" onClick={onCancel} className={ghostBtn}>Cancel</button>
        <button type="button" onClick={onDelete} className={`${dangerBtn} ml-auto`}><Trash2 className="w-3.5 h-3.5" /> Delete</button>
      </div>
    </form>
  );
};
