import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, CalendarDays, EyeOff, ExternalLink, MapPin, Plus, ListPlus, Pencil, Search, Trash2 } from 'lucide-react';
import { getStudentSession } from '../../lib/session';
import {
  Opportunity,
  OpportunityInput,
  OpportunityKind,
  ToolError,
  deleteOpportunity,
  listOpportunities,
  personPhoto,
  saveOpportunity,
  toolErrorMessage,
} from '../../services/member-tools-service';
import { Avatar, EmptyState, Field, Notice, Panel, SectionTitle, dangerBtn, formatDate, ghostBtn, greenBtn, inputCls } from './ui';
import { addToApplicationTracker, todayIso } from './trackerTemplates';
import { sendQueuedEmails } from '../../services/notifications-service';

type Filter = 'all' | OpportunityKind | 'saved' | 'mine';
type Sort = 'newest' | 'deadline';

// Saved and hidden posts are personal and light, so they live on this device
// (like Handshake's saved jobs, without needing a new table).
const prefKey = (k: string) => `iba_opps_${k}_${getStudentSession()?.profileId || 'guest'}`;
function loadSet(k: string): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(prefKey(k)) || '[]')); } catch { return new Set(); }
}
function storeSet(k: string, v: Set<string>) {
  try { localStorage.setItem(prefKey(k), JSON.stringify([...v])); } catch { /* ignore */ }
}

export const OpportunitiesBoard: React.FC<{ onOpenTrackers?: () => void }> = ({ onOpenTrackers }) => {
  const [data, setData] = useState<{ can_post: boolean; opportunities: Opportunity[] } | null>(null);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<OpportunityInput | null>(null);
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const [flash, setFlash] = useState('');
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [saved, setSaved] = useState(() => loadSet('saved'));
  const [hidden, setHidden] = useState(() => loadSet('hidden'));
  const [showHidden, setShowHidden] = useState(false);
  const toggle = (k: 'saved' | 'hidden', id: string) => {
    const set = k === 'saved' ? setSaved : setHidden;
    set((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); storeSet(k, next); return next; });
  };

  const refresh = async () => {
    try {
      setData(await listOpportunities());
    } catch (e) {
      if (e instanceof ToolError && e.status === 'not_member') setBlocked(true);
      else setError(toolErrorMessage(e));
      setData((d) => d ?? { can_post: false, opportunities: [] });
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const places = useMemo(() => [...new Set((data?.opportunities || []).map((o) => o.location?.split(',')[0].trim()).filter(Boolean) as string[])].sort(), [data]);

  if (blocked) return <EmptyState title="For verified members" body="The opportunities board opens once an admin verifies your profile." />;
  if (!data) return <div className="min-h-[30vh]" role="status" aria-label="Loading" />;

  const q = query.trim().toLowerCase();
  const base = data.opportunities
    .filter((o) => (filter === 'all' ? o.is_open || o.is_mine : filter === 'mine' ? o.is_mine : filter === 'saved' ? saved.has(o.id) : o.kind === filter && o.is_open))
    .filter((o) => !q || [o.title, o.organization, o.location, o.description].some((v) => v?.toLowerCase().includes(q)))
    .filter((o) => !place || o.location?.toLowerCase().startsWith(place.toLowerCase()));
  const hiddenCount = filter === 'saved' || filter === 'mine' ? 0 : base.filter((o) => hidden.has(o.id)).length;
  const list = base
    .filter((o) => showHidden || filter === 'saved' || filter === 'mine' || !hidden.has(o.id))
    .sort((a, b) => sort === 'deadline'
      ? (a.deadline && a.deadline >= todayIso() ? a.deadline : '9999') < (b.deadline && b.deadline >= todayIso() ? b.deadline : '9999') ? -1 : 1
      : a.created_at < b.created_at ? 1 : -1);

  const addToTracker = async (o: Opportunity) => {
    try {
      await addToApplicationTracker(o.kind, {
        title: o.title,
        organization: o.organization,
        due_date: o.deadline || undefined,
        link: o.apply_url || undefined,
        status: 'wishlist',
      });
      setAdded((a) => ({ ...a, [o.id]: true }));
      setFlash(`Added "${o.title}" to your ${o.kind === 'internship' ? 'internship' : 'job hunt'} tracker.`);
    } catch (e) {
      setError(toolErrorMessage(e));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto">
          {([
            ['all', 'All'],
            ['job', 'Jobs'],
            ['internship', 'Internships'],
            ['saved', `Saved${saved.size ? ` ${saved.size}` : ''}`],
            ...(data.can_post ? [['mine', 'My posts']] : []),
          ] as Array<[Filter, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                filter === id ? 'bg-[#157F4A] text-white' : 'bg-slate-900/80 text-slate-300 border border-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {data.can_post && !editing && (
          <button type="button" onClick={() => setEditing({ kind: 'job', title: '', organization: '' })} className={greenBtn}>
            <Plus className="w-3.5 h-3.5" /> Post an opportunity
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_auto] gap-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search role, company or keyword" className={`${inputCls} mt-0 pl-9`} />
        </div>
        <div className="grid grid-cols-2 sm:contents gap-2">
          <select aria-label="Location" value={place} onChange={(e) => setPlace(e.target.value)} className={`${inputCls} mt-0 sm:w-40`}>
            <option value="">All locations</option>
            {places.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={`${inputCls} mt-0 sm:w-44`}>
            <option value="newest">Newest first</option>
            <option value="deadline">Deadline soonest</option>
          </select>
        </div>
      </div>
      {hiddenCount > 0 && (
        <p className="text-[11px] text-slate-500">
          {hiddenCount} hidden. <button type="button" onClick={() => setShowHidden((v) => !v)} className="underline cursor-pointer hover:text-white">{showHidden ? 'Hide them again' : 'Show them'}</button>
        </p>
      )}

      {error && <Notice tone="error">{error}</Notice>}
      {flash && (
        <Notice tone="success">
          {flash}{' '}
          {onOpenTrackers && <button type="button" onClick={onOpenTrackers} className="font-semibold underline cursor-pointer">Open trackers</button>}
        </Notice>
      )}

      {editing && (
        <PostForm
          initial={editing}
          onCancel={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await refresh();
          }}
        />
      )}

      {list.length === 0 ? (
        <EmptyState
          title={filter === 'mine' ? 'You have not posted yet' : filter === 'saved' ? 'Nothing saved yet' : q || place ? 'No matches' : 'No open opportunities right now'}
          body={filter === 'saved' ? 'Tap the bookmark on a post to keep it here.' : q || place ? 'Try another keyword or location.' : data.can_post ? 'Know of a role at your company? Post it for IBA students.' : 'Alumni share jobs and internships here. Check back soon.'}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {list.map((o) => {
            const closingSoon = o.deadline && o.deadline >= todayIso() && (new Date(`${o.deadline}T00:00:00`).getTime() - Date.now()) / 86400000 <= 7;
            const past = o.deadline && o.deadline < todayIso();
            return (
              <article key={o.id} className="surface-card p-4 sm:p-5 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${o.kind === 'internship' ? 'bg-blue-500/15 text-blue-200 border-blue-500/30' : 'bg-brand-500/15 text-brand-200 border-brand-500/30'}`}>
                        {o.kind === 'internship' ? 'Internship' : 'Job'}
                      </span>
                      {!o.is_open && <span className="rounded-full border px-2 py-0.5 text-[11px] font-semibold bg-slate-800 text-slate-300 border-slate-700">Closed</span>}
                      {closingSoon && o.is_open && <span className="text-[11px] font-semibold text-amber-300">Closing soon</span>}
                      {(Date.now() - new Date(o.created_at).getTime()) / 86400000 < 3 && <span className="text-[11px] font-semibold text-[#38bdf8]">New</span>}
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-bold text-white mt-2">{o.title}</h3>
                    <p className="text-sm text-slate-300">{o.organization}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" aria-label={saved.has(o.id) ? 'Remove from saved' : 'Save'} aria-pressed={saved.has(o.id)} onClick={() => toggle('saved', o.id)}
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${saved.has(o.id) ? 'border-[#38bdf8]/50 text-[#38bdf8] bg-[#38bdf8]/10' : 'border-slate-800 text-slate-400 hover:text-white'}`}>
                      {saved.has(o.id) ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                    </button>
                    {!o.is_mine && (
                      <button type="button" aria-label={hidden.has(o.id) ? 'Unhide' : 'Hide this post'} title={hidden.has(o.id) ? 'Unhide' : 'Not for me'} onClick={() => toggle('hidden', o.id)}
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${hidden.has(o.id) ? 'border-amber-400/50 text-amber-300' : 'border-slate-800 text-slate-400 hover:text-white'}`}>
                        <EyeOff className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-slate-400">
                  {o.location && <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" /> {o.location}</span>}
                  {o.deadline && <span className={`inline-flex items-center gap-1 ${past ? 'text-red-300' : ''}`}><CalendarDays className="w-3 h-3" /> Deadline {formatDate(o.deadline)}</span>}
                </div>
                {o.description && <p className="text-sm text-slate-300 mt-3 whitespace-pre-line break-words line-clamp-6">{o.description}</p>}
                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/[0.07]">
                  <Avatar name={o.poster?.full_name || '?'} src={personPhoto(o.poster)} size={28} />
                  <p className="text-xs text-slate-400 min-w-0 truncate">
                    Shared by <span className="text-slate-200 font-semibold">{o.poster?.full_name}</span>
                    {o.poster?.batch_name ? ` · ${o.poster.batch_name}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {o.apply_url && (
                    <a href={o.apply_url} target="_blank" rel="noopener noreferrer" className={greenBtn}>Apply <ExternalLink className="w-3.5 h-3.5" /></a>
                  )}
                  <button type="button" disabled={added[o.id]} onClick={() => addToTracker(o)} className={ghostBtn}>
                    <ListPlus className="w-3.5 h-3.5" /> {added[o.id] ? 'In your tracker' : 'Add to tracker'}
                  </button>
                  {o.is_mine && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing({
                            id: o.id, kind: o.kind, title: o.title, organization: o.organization,
                            location: o.location || '', apply_url: o.apply_url || '', deadline: o.deadline || '',
                            description: o.description || '', is_open: o.is_open,
                          });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={ghostBtn}
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this post?')) void deleteOpportunity(o.id).then(refresh).catch((e) => setError(toolErrorMessage(e)));
                        }}
                        className={dangerBtn}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

const PostForm: React.FC<{ initial: OpportunityInput; onCancel: () => void; onSaved: () => void }> = ({ initial, onCancel, onSaved }) => {
  const [f, setF] = useState<OpportunityInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (patch: Partial<OpportunityInput>) => setF((p) => ({ ...p, ...patch }));

  return (
    <Panel>
      <SectionTitle>{f.id ? 'Edit post' : 'Post an opportunity'}</SectionTitle>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            await saveOpportunity(f);
            if (!f.id) sendQueuedEmails();
            onSaved();
          } catch (err) {
            setError(toolErrorMessage(err));
            setBusy(false);
          }
        }}
      >
        <div className="inline-flex rounded-full bg-slate-900/80 border border-slate-800 p-1">
          {(['job', 'internship'] as OpportunityKind[]).map((k) => (
            <button key={k} type="button" onClick={() => set({ kind: k })} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${f.kind === k ? 'bg-[#157F4A] text-white' : 'text-slate-300'}`}>
              {k === 'job' ? 'Job' : 'Internship'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Title">
            <input required maxLength={160} value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Management Trainee Officer" className={inputCls} />
          </Field>
          <Field label="Organization">
            <input required maxLength={160} value={f.organization} onChange={(e) => set({ organization: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Location">
            <input maxLength={120} value={f.location || ''} onChange={(e) => set({ location: e.target.value })} placeholder="Dhaka" className={inputCls} />
          </Field>
          <Field label="Deadline">
            <input type="date" value={f.deadline || ''} onChange={(e) => set({ deadline: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Apply link" className="sm:col-span-2">
            <input type="url" maxLength={500} value={f.apply_url || ''} onChange={(e) => set({ apply_url: e.target.value })} placeholder="https://" className={inputCls} />
          </Field>
          <Field label="Details" className="sm:col-span-2" hint="Who should apply, requirements, how the process works.">
            <textarea rows={5} maxLength={5000} value={f.description || ''} onChange={(e) => set({ description: e.target.value })} className={inputCls} />
          </Field>
        </div>
        {f.id && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={f.is_open !== false} onChange={(e) => set({ is_open: e.target.checked })} className="accent-[#157F4A] w-4 h-4" />
            Still accepting applications
          </label>
        )}
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={greenBtn}>{busy ? 'Saving…' : f.id ? 'Save changes' : 'Post'}</button>
          <button type="button" onClick={onCancel} className={ghostBtn}>Cancel</button>
        </div>
      </form>
    </Panel>
  );
};
