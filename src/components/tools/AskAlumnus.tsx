import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { getStudentSession } from '../../lib/session';
import {
  PersonCard,
  ToolError,
  listAlumniForAdvice,
  personPhoto,
  personRole,
  toolErrorMessage,
} from '../../services/member-tools-service';
import { SECTORS, sectorOfRole } from '../../lib/sectors';
import { ContactAlumnus } from './ContactAlumnus';
import { Avatar, EmptyState, Notice, greenBtn, inputCls } from './ui';

export const AskAlumnus: React.FC = () => {
  const [alumni, setAlumni] = useState<PersonCard[] | null>(null);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [query, setQuery] = useState('');
  const [composeTo, setComposeTo] = useState<PersonCard | null>(null);
  const [flash, setFlash] = useState('');

  useEffect(() => {
    listAlumniForAdvice()
      .then(setAlumni)
      .catch((e) => {
        if (e instanceof ToolError && e.status === 'not_member') setBlocked(true);
        else setError(toolErrorMessage(e));
        setAlumni([]);
      });
  }, []);

  const [sector, setSector] = useState('');
  const [batch, setBatch] = useState('');
  const [working, setWorking] = useState(false);

  const batches = useMemo(() => [...new Set((alumni || []).map((a) => a.batch_name).filter(Boolean) as string[])].sort(byBatch), [alumni]);
  const sectorCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const a of alumni || []) { const s = sectorOf(a); if (s) c[s] = (c[s] || 0) + 1; }
    return c;
  }, [alumni]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!alumni) return [];
    return alumni
      .filter((a) => !q || [a.full_name, a.batch_name, a.current_role?.title, a.current_role?.organization].some((v) => v?.toLowerCase().includes(q)))
      .filter((a) => !sector || sectorOf(a) === sector)
      .filter((a) => !batch || a.batch_name === batch)
      .filter((a) => !working || !!personRole(a))
      // People with a current role first: they are the ones students most want to reach.
      .sort((a, b) => Number(!!personRole(b)) - Number(!!personRole(a)) || a.full_name.localeCompare(b.full_name));
  }, [alumni, query, sector, batch, working]);
  const filtering = !!(query.trim() || sector || batch || working);

  // You are left out of this list (you can't ask yourself), which looks like a
  // broken search when you type your own name, so say so.
  const searchedSelf = useMemo(() => {
    const q = query.trim().toLowerCase();
    const me = (getStudentSession()?.displayName || '').toLowerCase();
    return q.length >= 3 && me.includes(q);
  }, [query]);

  if (blocked) {
    return <EmptyState title="For verified members" body="Ask an alumnus opens once an admin verifies your profile. Check back soon." />;
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="error">{error}</Notice>}
      {flash && <Notice tone="success">{flash}</Notice>}

      <>
          {composeTo && <ContactAlumnus person={composeTo} onClose={() => setComposeTo(null)} />}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, company, role or batch" className={`${inputCls} mt-0 pl-9`} />
          </div>
          {alumni && alumni.length > 0 && (
            <div className="space-y-2">
              <div className="no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-1.5 overflow-x-auto">
                {SECTORS.filter((x) => sectorCounts[x.id]).map((x) => (
                  <button key={x.id} type="button" aria-pressed={sector === x.id} onClick={() => setSector(sector === x.id ? '' : x.id)}
                    className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${sector === x.id ? 'border-[#2dd4bf]/60 bg-[#2dd4bf]/15 text-white' : 'border-slate-800 bg-slate-900/70 text-slate-300'}`}>
                    {x.label} <span className="text-slate-500">{sectorCounts[x.id]}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Batch" value={batch} onChange={(e) => setBatch(e.target.value)} className={`${inputCls} mt-0 w-auto py-1.5 text-xs`}>
                  <option value="">All batches</option>
                  {batches.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={working} onChange={(e) => setWorking(e.target.checked)} className="accent-[#157F4A]" /> Currently working
                </label>
                {filtering && <button type="button" onClick={() => { setQuery(''); setSector(''); setBatch(''); setWorking(false); }} className="text-xs text-slate-400 hover:text-white underline cursor-pointer">Clear</button>}
              </div>
            </div>
          )}
          {alumni && alumni.length > 0 && (
            <p className="text-[11px] text-slate-500">
              {filtering ? `${filtered.length} of ${alumni.length} alumni` : `${alumni.length} alumni you can ask`}
            </p>
          )}
          {alumni === null ? (
            <div className="min-h-[30vh]" role="status" aria-label="Loading" />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={searchedSelf ? 'That looks like you' : 'No alumni found'}
              body={searchedSelf
                ? `You don't appear in this list, since you can't ask yourself. ${alumni.length} other alumni are available to ask.`
                : query ? `Try another name, company or batch. ${alumni.length} alumni are available to ask.` : 'Verified alumni will show here.'}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.slice(0, 120).map((a) => (
                <div key={a.id} className="surface-card p-4 flex items-center gap-3">
                  <Avatar name={a.full_name} src={personPhoto(a)} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white truncate">{a.full_name}</p>
                    <p className="text-xs text-slate-400 truncate">{personRole(a) || a.batch_name}</p>
                    {personRole(a) && <p className="text-[11px] text-slate-500">{a.batch_name}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFlash('');
                      setComposeTo(a);
                    }}
                    className={greenBtn}
                  >
                    Ask
                  </button>
                </div>
              ))}
            </div>
          )}
      </>
    </div>
  );
};

// ------------------------------------------------------------ helpers

function sectorOf(a: PersonCard): string {
  return sectorOfRole(a.current_role?.title, a.current_role?.organization);
}

/** Oldest batch number first is less useful than newest: sort by the number in the name, descending. */
function byBatch(a: string, b: string): number {
  const n = (s: string) => Number((s.match(/\d+/) || ['0'])[0]);
  return n(b) - n(a) || a.localeCompare(b);
}
