import React, { useEffect, useMemo, useState } from 'react';
import { Search, Send, X } from 'lucide-react';
import { getStudentSession } from '../../lib/session';
import {
  AdviceInbox,
  AdviceKind,
  AdviceRequest,
  PersonCard,
  ToolError,
  listAlumniForAdvice,
  loadAdviceInbox,
  personPhoto,
  personRole,
  respondToAdvice,
  sendAdviceRequest,
  toolErrorMessage,
  withdrawAdvice,
} from '../../services/member-tools-service';
import { Avatar, EmptyState, Field, Notice, Panel, SectionTitle, dangerBtn, formatDate, ghostBtn, greenBtn, inputCls } from './ui';

type View = 'find' | 'sent' | 'inbox';

const STATUS_LABEL: Record<AdviceRequest['status'], { label: string; cls: string }> = {
  pending: { label: 'Waiting', cls: 'bg-slate-800 text-slate-200 border-slate-700' },
  accepted: { label: 'Accepted', cls: 'bg-blue-500/15 text-blue-200 border-blue-500/30' },
  declined: { label: 'Declined', cls: 'bg-red-500/15 text-red-200 border-red-500/30' },
  answered: { label: 'Answered', cls: 'bg-brand-500/15 text-brand-200 border-brand-500/30' },
};

const KIND_LABEL: Record<AdviceKind, string> = { advice: 'Career advice', cv_review: 'CV review', reference: 'Reference' };

export const AskAlumnus: React.FC = () => {
  const [view, setView] = useState<View>('find');
  const [alumni, setAlumni] = useState<PersonCard[] | null>(null);
  const [inbox, setInbox] = useState<AdviceInbox | null>(null);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [query, setQuery] = useState('');
  const [composeTo, setComposeTo] = useState<PersonCard | null>(null);
  const [flash, setFlash] = useState('');

  const refreshInbox = async () => {
    try {
      setInbox(await loadAdviceInbox());
    } catch (e) {
      if (e instanceof ToolError && e.status === 'not_member') setBlocked(true);
      else setError(toolErrorMessage(e));
    }
  };

  useEffect(() => {
    listAlumniForAdvice()
      .then(setAlumni)
      .catch((e) => {
        if (e instanceof ToolError && e.status === 'not_member') setBlocked(true);
        else setError(toolErrorMessage(e));
        setAlumni([]);
      });
    void refreshInbox();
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

  const pendingIn = inbox?.received.filter((r) => r.status === 'pending').length || 0;
  const showInbox = Boolean(inbox && (inbox.is_alumnus || inbox.received.length));

  const tabs: Array<{ id: View; label: string; badge?: number }> = [
    { id: 'find', label: 'Find an alumnus' },
    { id: 'sent', label: 'My requests', badge: inbox?.sent.length },
    ...(showInbox ? [{ id: 'inbox' as View, label: 'Requests to me', badge: pendingIn || undefined }] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setView(t.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              view === t.id ? 'bg-[#157F4A] text-white' : 'bg-slate-900/80 text-slate-300 border border-slate-800'
            }`}
          >
            {t.label}
            {t.badge ? <span className="ml-1.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px]">{t.badge}</span> : null}
          </button>
        ))}
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {flash && <Notice tone="success">{flash}</Notice>}

      {view === 'find' && (
        <>
          {composeTo && (
            <Compose
              to={composeTo}
              onClose={() => setComposeTo(null)}
              onSent={async () => {
                setFlash(`Request sent to ${composeTo.full_name}. You will see the reply under My requests.`);
                setComposeTo(null);
                await refreshInbox();
              }}
            />
          )}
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
                ? `You don't appear in this list, since you can't send a request to yourself. ${alumni.length} other alumni are available to ask.`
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
                      window.scrollTo({ top: 0, behavior: 'smooth' });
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
      )}

      {view === 'sent' && (
        <RequestList
          items={inbox?.sent}
          empty="You have not asked anyone yet. Find an alumnus to start."
          renderActions={(r) =>
            r.status === 'pending' || r.status === 'declined' ? (
              <button type="button" onClick={() => void withdrawAdvice(r.id).then(refreshInbox).catch((e) => setError(toolErrorMessage(e)))} className={dangerBtn}>
                {r.status === 'pending' ? 'Withdraw' : 'Remove'}
              </button>
            ) : null
          }
        />
      )}

      {view === 'inbox' && (
        <RequestList
          items={inbox?.received}
          empty="No requests yet. Students can ask you once your profile is verified."
          renderActions={(r) => <Respond request={r} onDone={refreshInbox} onError={setError} />}
        />
      )}
    </div>
  );
};

// ------------------------------------------------------------ helpers

/** Sector from the current employer and title, for the filter chips. */
const SECTORS: Array<{ id: string; label: string; re: RegExp }> = [
  { id: 'bank', label: 'Banking & finance', re: /bank|finance|financial|insurance|securities|capital|brokerage|leasing|investment|audit|accounts?/i },
  { id: 'fmcg', label: 'FMCG & retail', re: /unilever|nestl|bat\b|tobacco|reckitt|pran|akij|square (?:toiletries|food)|marico|fmcg|foods?|beverage|retail|consumer/i },
  { id: 'telco', label: 'Telecom & tech', re: /grameenphone|robi|banglalink|teletalk|telecom|software|tech|digital|it\b|bkash|nagad|developer|engineer|data/i },
  { id: 'pharma', label: 'Pharma & health', re: /pharma|health|hospital|medical|beximco|incepta|renata/i },
  { id: 'consult', label: 'Consulting', re: /consult|advis|kpmg|pwc|deloitte|ey\b|lightcastle/i },
  { id: 'gov', label: 'Government', re: /government|ministry|bcs|bangladesh bank|civil service|officer \(bcs\)|upazila|deputy commissioner/i },
  { id: 'edu', label: 'Academia', re: /university|lecturer|professor|school|college|teacher|faculty/i },
  { id: 'dev', label: 'NGO & development', re: /brac(?! bank)|ngo|foundation|unicef|undp|usaid|world bank|development|care bangladesh/i },
  { id: 'biz', label: 'Entrepreneurs', re: /founder|owner|entrepreneur|proprietor|ceo/i },
];

function sectorOf(a: PersonCard): string {
  const text = `${a.current_role?.title || ''} ${a.current_role?.organization || ''}`;
  if (!text.trim()) return '';
  return SECTORS.find((x) => x.re.test(text))?.id || '';
}

/** Oldest batch number first is less useful than newest: sort by the number in the name, descending. */
function byBatch(a: string, b: string): number {
  const n = (s: string) => Number((s.match(/\d+/) || ['0'])[0]);
  return n(b) - n(a) || a.localeCompare(b);
}

/** ADPList-style structured request: who you are, the ask, the context, and the time frame. */
function composeTemplate(kind: AdviceKind, to: PersonCard): { subject: string; message: string } {
  const me = getStudentSession();
  const first = to.full_name.split(' ')[0];
  const intro = `Dear ${first},\n\nI am ${me?.displayName || '[your name]'} from ${me?.batchName || '[your batch]'}, IBA RU.`;
  const org = to.current_role?.organization;
  if (kind === 'cv_review') {
    return {
      subject: 'CV review before applications',
      message: `${intro} I am applying for [role] at [companies] and would value your eye on my CV.\n\nWhat I'd like feedback on:\n1. Does the first half page show I fit the role?\n2. Which points are weak or missing?\n\nMy deadline is [date]. My CV link is below. Even a few lines would help a lot.\n\nThank you,\n${me?.displayName || ''}`,
    };
  }
  if (kind === 'reference') {
    return {
      subject: 'Request for a reference',
      message: `${intro} I am applying for [role] at [company] and would be grateful if you could act as a reference${org ? ` or refer me at ${org}` : ''}.\n\nWhy I think I fit:\n[two or three lines on your skills and experience]\n\nHow we know each other:\n[project, club, internship or class]\n\nThe deadline is [date]. My CV link is below. If now is not a good time, I completely understand.\n\nThank you,\n${me?.displayName || ''}`,
    };
  }
  return {
    subject: org ? `Advice on a career at ${org}` : 'Career advice',
    message: `${intro} I am interested in [field / role]${org ? ` and saw that you work at ${org}` : ''}.\n\nMy question:\n[one or two specific questions]\n\nWhat I have done so far:\n[courses, internships, what you have tried]\n\nIf you have 15 minutes for a short call or a few lines of reply in the next [two weeks], I would be very grateful.\n\nThank you,\n${me?.displayName || ''}`,
  };
}

const Compose: React.FC<{ to: PersonCard; onClose: () => void; onSent: () => void }> = ({ to, onClose, onSent }) => {
  const [kind, setKind] = useState<AdviceKind>('advice');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [cvLink, setCvLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const useTemplate = () => {
    const t = composeTemplate(kind, to);
    setSubject((s) => s || t.subject);
    setMessage(t.message);
  };

  return (
    <Panel>
      <SectionTitle action={<button type="button" aria-label="Close" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>}>
        Ask {to.full_name.split(' ')[0]}
      </SectionTitle>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            await sendAdviceRequest({ to: to.id, kind, subject, message, cvLink });
            onSent();
          } catch (err) {
            setError(toolErrorMessage(err));
            setBusy(false);
          }
        }}
      >
        <div className="inline-flex rounded-full bg-slate-900/80 border border-slate-800 p-1">
          {(Object.keys(KIND_LABEL) as AdviceKind[]).map((k) => (
            <button key={k} type="button" onClick={() => setKind(k)} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${kind === k ? 'bg-[#157F4A] text-white' : 'text-slate-300'}`}>
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
        <Field label="Subject">
          <input required maxLength={160} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={kind === 'cv_review' ? 'CV review for MTO applications' : kind === 'reference' ? 'Reference for the MTO programme' : 'Advice on starting a career in banking'} className={inputCls} />
        </Field>
        <Field label="Message" hint="Say who you are, what you need and by when. Short and specific gets answered.">
          <textarea required rows={7} maxLength={3000} value={message} onChange={(e) => setMessage(e.target.value)} className={inputCls} />
        </Field>
        <div className="flex flex-wrap items-center gap-3 -mt-1">
          <button type="button" onClick={useTemplate} className={ghostBtn}>Use a guided template</button>
          <span className={`text-[11px] ${message.length > 1200 ? 'text-amber-300' : 'text-slate-500'}`}>
            {message.trim() ? message.trim().split(/\s+/).length : 0} words{message.length > 1200 ? ': long messages get fewer replies' : ''}
          </span>
        </div>
        {(kind === 'cv_review' || kind === 'reference') && (
          <Field label="Link to your CV" hint="A Google Drive or Dropbox link set to 'anyone with the link can view'.">
            <input type="url" maxLength={500} value={cvLink} onChange={(e) => setCvLink(e.target.value)} placeholder="https://" className={inputCls} />
          </Field>
        )}
        {error && <Notice tone="error">{error}</Notice>}
        <p className="text-[11px] text-slate-500">They will see your name, batch and profile. You can send 5 requests a day.</p>
        <button type="submit" disabled={busy} className={greenBtn}><Send className="w-3.5 h-3.5" /> {busy ? 'Sending…' : 'Send request'}</button>
      </form>
    </Panel>
  );
};

const RequestList: React.FC<{ items?: AdviceRequest[]; empty: string; renderActions: (r: AdviceRequest) => React.ReactNode }> = ({ items, empty, renderActions }) => {
  if (!items) return <div className="min-h-[30vh]" role="status" aria-label="Loading" />;
  if (!items.length) return <EmptyState title="Nothing here yet" body={empty} />;
  return (
    <div className="space-y-3">
      {items.map((r) => {
        const s = STATUS_LABEL[r.status];
        return (
          <article key={r.id} className="glass-panel rounded-2xl p-4">
            <div className="flex items-start gap-3">
              <Avatar name={r.person?.full_name || '?'} src={personPhoto(r.person)} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-white">{r.person?.full_name}</p>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${s.cls}`}>{s.label}</span>
                  <span className="text-[11px] text-slate-500">{KIND_LABEL[r.kind]} · {formatDate(r.created_at)}</span>
                </div>
                <p className="text-xs text-slate-400">{personRole(r.person) || r.person?.batch_name}</p>
                <p className="text-sm font-semibold text-slate-100 mt-2">{r.subject}</p>
                <p className="text-sm text-slate-300 mt-1 whitespace-pre-line break-words">{r.message}</p>
                {r.cv_link && (
                  <a href={r.cv_link} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand-300 hover:text-brand-200 mt-1 inline-block break-all">Open CV</a>
                )}
                {r.reply && (
                  <div className="mt-3 rounded-xl border border-brand-500/25 bg-brand-500/[0.07] p-3">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-300">Reply</p>
                    <p className="text-sm text-slate-200 mt-1 whitespace-pre-line break-words">{r.reply}</p>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2">{renderActions(r)}</div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};

const Respond: React.FC<{ request: AdviceRequest; onDone: () => Promise<void>; onError: (m: string) => void }> = ({ request, onDone, onError }) => {
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState(request.reply || '');
  const [busy, setBusy] = useState(false);

  const act = async (status: 'accepted' | 'declined' | 'answered') => {
    setBusy(true);
    try {
      await respondToAdvice(request.id, status, status === 'answered' ? reply : undefined);
      setReplying(false);
      await onDone();
    } catch (e) {
      onError(toolErrorMessage(e));
    }
    setBusy(false);
  };

  if (replying) {
    return (
      <div className="w-full space-y-2">
        <textarea autoFocus rows={5} maxLength={5000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Your advice or CV feedback" className={inputCls} />
        <div className="flex gap-2">
          <button type="button" disabled={busy || !reply.trim()} onClick={() => act('answered')} className={greenBtn}><Send className="w-3.5 h-3.5" /> Send reply</button>
          <button type="button" onClick={() => setReplying(false)} className={ghostBtn}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <button type="button" disabled={busy} onClick={() => setReplying(true)} className={greenBtn}>{request.reply ? 'Edit reply' : 'Reply'}</button>
      {request.status === 'pending' && (
        <>
          <button type="button" disabled={busy} onClick={() => act('accepted')} className={ghostBtn}>Accept, reply later</button>
          <button type="button" disabled={busy} onClick={() => act('declined')} className={dangerBtn}>Decline</button>
        </>
      )}
    </>
  );
};
