import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Copy, Mail, MessageCircle, Phone, X } from 'lucide-react';
import { getStudentSession } from '../../lib/session';
import { PersonCard, personPhoto, personRole } from '../../services/member-tools-service';
import { Avatar, ghostBtn, greenBtn, inputCls } from './ui';
import { ModalPortal } from '../shared/ModalPortal';

type Channel = 'message' | 'email' | 'whatsapp' | 'call';
type Greeting = 'Assalamu Alaikum' | 'Hello' | 'Hi';
const GREETINGS: Greeting[] = ['Assalamu Alaikum', 'Hello', 'Hi'];
const PURPOSE = '[Write your question here, short and specific.]';
const CALL_PURPOSE = '[one line on what you need].';

const ETIQUETTE: Record<Channel, { title: string; points: string[] }> = {
  message: {
    title: 'Before you message',
    points: [
      "Don't send just \"Hi\" or \"Hello\" and wait for a reply.",
      'Greet first, then introduce yourself with your name and batch.',
      'Ask your question in one message, clearly and to the point.',
    ],
  },
  email: {
    title: 'Before you email',
    points: [
      'Write a clear subject line.',
      'Greet, introduce yourself, and state your purpose in a few lines.',
      'Attach only what is needed, like your CV as a PDF.',
      'Send one email and give them a few days to reply.',
    ],
  },
  whatsapp: {
    title: 'Before you WhatsApp',
    points: [
      "Please don't call directly. Text first and ask for a convenient time.",
      'Be formal, precise and to the point.',
      "Don't talk about anything irrelevant or unnecessary.",
    ],
  },
  call: {
    title: 'Before you call',
    points: [
      'Greet first.',
      'Introduce yourself in short, in two lines: your name, batch and why you are calling.',
      "Ask if they are free now and can spare a few minutes. If not, ask when suits them.",
    ],
  },
};

function me() {
  const s = getStudentSession();
  return { name: s?.displayName || '[Your name]', batch: s?.batchName || 'BBA [XX]' };
}

function template(channel: Channel, greeting: Greeting): { subject: string; body: string } {
  const { name, batch } = me();
  const intro = `I'm ${name} from ${batch} batch, Institute of Business Administration, University of Rajshahi.`;
  if (channel === 'email') {
    return {
      subject: `[Topic]: query from a ${batch} student, IBA RU`,
      body: [`${greeting},`, "I hope you're doing well.", intro, PURPOSE, 'Thank you for your time.', `Regards,\n${name}\n${batch}, IBA, University of Rajshahi`].join('\n\n'),
    };
  }
  if (channel === 'whatsapp') {
    return {
      subject: '',
      body: [`${greeting},`, intro, PURPOSE, 'If a short call suits you, please let me know a convenient time.', 'Thank you.'].join('\n\n'),
    };
  }
  if (channel === 'call') {
    return {
      subject: '',
      body: [`${greeting}.`, `I'm ${name} from ${batch} batch, IBA, University of Rajshahi.\nI'm calling about ${CALL_PURPOSE}`, 'Are you free now? May I have a few minutes of your time?'].join('\n\n'),
    };
  }
  return {
    subject: '',
    body: [`${greeting},`, intro, PURPOSE, 'Thank you for your time.'].join('\n\n'),
  };
}

/** Bangladeshi local numbers (01XXXXXXXXX) to the international form wa.me needs. */
function waNumber(phone: string): string {
  const d = phone.replace(/\D/g, '');
  if (d.startsWith('880')) return d;
  if (d.startsWith('0')) return `88${d}`;
  if (d.length === 10 && d.startsWith('1')) return `880${d}`;
  return d;
}

function httpUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url.replace(/^\/+/, '')}`;
}

// Skip prefixes such as "Md." or "S. M." so the pop-up says "Ibrahim", not "Md.".
const NAME_PREFIXES = new Set(['md', 'mohammad', 'mohammed', 'muhammad', 'mohd', 'mst', 'mosammat', 'mossammat', 'most', 'sk', 'sheikh', 'syed', 'sm', 'akm', 'abm', 'a', 'b', 'k', 'm', 's', 'dr', 'mr', 'mrs', 'ms']);
const friendlyFirstName = (fullName: string) => {
  const parts = fullName.trim().split(/\s+/);
  const pick = parts.find((part) => {
    const bare = part.replace(/[^a-z]/gi, '').toLowerCase();
    return bare.length > 1 && !NAME_PREFIXES.has(bare) && !/^([a-z]\.){2,}$/i.test(part);
  }) || parts[parts.length - 1] || fullName;
  return pick === pick.toUpperCase() ? pick.charAt(0) + pick.slice(1).toLowerCase() : pick;
};

export const ContactAlumnus: React.FC<{ person: PersonCard; onClose: () => void; photoUrl?: string }> = ({ person, onClose, photoUrl }) => {
  const [channel, setChannel] = useState<Channel | null>(null);
  const [greeting, setGreeting] = useState<Greeting>('Assalamu Alaikum');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [note, setNote] = useState('');
  const first = friendlyFirstName(person.full_name);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = (c: Channel) => {
    const t = template(c, greeting);
    setChannel(c);
    setSubject(t.subject);
    setBody(t.body);
    setNote('');
  };

  const changeGreeting = (g: Greeting) => {
    setBody((b) => b.replace(new RegExp(`^(${GREETINGS.join('|')})`), g));
    setGreeting(g);
  };

  const unfilled = body.includes(PURPOSE) || body.includes(CALL_PURPOSE) || subject.includes('[Topic]');

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
  };

  const go = async () => {
    if (channel === 'message' && person.facebook_url) {
      const ok = await copy(body);
      setNote(ok ? 'Message copied. Paste it in their Messenger.' : 'Copy the message above, then paste it in their Messenger.');
      window.open(httpUrl(person.facebook_url), '_blank', 'noopener,noreferrer');
    } else if (channel === 'email' && person.contact_email) {
      window.location.href = `mailto:${person.contact_email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    } else if (channel === 'whatsapp' && person.phone) {
      window.open(`https://wa.me/${waNumber(person.phone)}?text=${encodeURIComponent(body)}`, '_blank', 'noopener,noreferrer');
    } else if (channel === 'call' && person.phone) {
      window.location.href = `tel:${person.phone.replace(/[^\d+]/g, '')}`;
    }
  };

  const onWhatsapp = person.phone_is_whatsapp !== false;
  const options: Array<{ id: Channel; label: string; hint: string; icon: React.ElementType; show: boolean }> = [
    { id: 'message', label: 'Message', hint: 'On Facebook', icon: MessageCircle, show: !!person.facebook_url },
    { id: 'email', label: 'Email', hint: person.contact_email || '', icon: Mail, show: !!person.contact_email },
    { id: 'whatsapp', label: 'WhatsApp', hint: 'Text first, no direct calls', icon: Phone, show: !!person.phone && onWhatsapp },
    { id: 'call', label: 'Call', hint: 'Phone call, not on WhatsApp', icon: Phone, show: !!person.phone && !onWhatsapp },
  ];
  const visible = options.filter((o) => o.show);
  const rules = channel ? ETIQUETTE[channel] : null;
  const actionLabel = channel === 'message' ? 'Copy & open Facebook' : channel === 'email' ? 'Open email' : channel === 'call' ? 'Call now' : 'Open WhatsApp';

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4" onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Contact ${person.full_name}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-slate-800 bg-[#121214] p-5 space-y-4"
      >
        <div className="flex items-center gap-3">
          {channel && (
            <button type="button" aria-label="Back" onClick={() => setChannel(null)} className="text-slate-400 hover:text-white cursor-pointer">
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <Avatar name={person.full_name} src={photoUrl || personPhoto(person)} size={40} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-white truncate">{person.full_name}</p>
            <p className="text-xs text-slate-400 truncate">{personRole(person) || person.batch_name}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!channel && (
          <div className="space-y-2">
            <p className="text-xs text-slate-400">How would you like to reach {first}?</p>
            {visible.length === 0 && <p className="text-sm text-slate-300">No contact details are available for {first} yet.</p>}
            {visible.map((o) => (
              <button key={o.id} type="button" onClick={() => pick(o.id)}
                className="w-full flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-left hover:border-[#157F4A] cursor-pointer">
                <o.icon className="w-5 h-5 text-[#2dd4bf] shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-white">{o.label}</span>
                  {o.hint && <span className="block text-[11px] text-slate-500 truncate">{o.hint}</span>}
                </span>
              </button>
            ))}
          </div>
        )}

        {channel && rules && (
          <div className="space-y-3">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                <AlertTriangle className="w-4 h-4" /> {rules.title}
              </p>
              <ul className="mt-2 space-y-1 text-xs text-amber-100/90 list-disc pl-5">
                {rules.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Greeting">
              {GREETINGS.map((g) => (
                <button key={g} type="button" aria-pressed={greeting === g} onClick={() => changeGreeting(g)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${greeting === g ? 'border-[#2dd4bf]/60 bg-[#2dd4bf]/15 text-white' : 'border-slate-800 bg-slate-900/70 text-slate-300'}`}>
                  {g}
                </button>
              ))}
            </div>

            {channel === 'email' && (
              <label className="block text-xs text-slate-400">Subject
                <input value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls} />
              </label>
            )}
            <label className="block text-xs text-slate-400">{channel === 'call' ? 'What to say when they pick up (fill in the part in brackets)' : 'Your message (replace the part in brackets with your question)'}
              <textarea rows={channel === 'email' ? 13 : channel === 'call' ? 6 : 9} value={body} onChange={(e) => setBody(e.target.value)} className={inputCls} />
            </label>
            {unfilled && <p className="text-[11px] text-amber-300">Replace the text in [brackets] before you send.</p>}
            {note && <p className="text-[11px] text-[#2dd4bf]">{note}</p>}

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void go()} className={greenBtn}>{actionLabel}</button>
              <button type="button" onClick={() => void copy(channel === 'email' ? `Subject: ${subject}\n\n${body}` : body).then((ok) => setNote(ok ? 'Template copied.' : 'Could not copy. Select the text and copy it.'))} className={ghostBtn}>
                <Copy className="w-3.5 h-3.5" /> Copy template
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    </ModalPortal>
  );
};
