import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Copy, Check, Lock, Mail } from 'lucide-react';
import { FROZEN_ID_PREFIX, OFFICIAL_EMAIL } from '../../services/directory-account-service';

/** Roster names are often in capitals: show them as "Md. Abdur Rahim". */
function displayName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (!name) return '';
  if (name !== name.toUpperCase()) return name;
  return name.toLowerCase().replace(/(^|[\s.\-'])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** The frozen-ID notice: a BBA 07+ student who did not send their email through the batch form in time. */
function FrozenIdNotice({ name }: { name: string }) {
  const [copied, setCopied] = useState(false);
  const shown = displayName(name);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the address is still on screen */
    }
  };
  return (
    <motion.div
      role="alert"
      className="rounded-2xl border border-amber-500/30 bg-amber-950/30 p-4 sm:p-5 text-left space-y-3"
      initial={{ opacity: 0, y: -5 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="flex items-center gap-2 text-amber-300">
        <Lock className="w-4 h-4 shrink-0" />
        <p className="text-[11px] font-bold uppercase tracking-wider">Student ID frozen</p>
      </div>
      <p className="text-sm font-semibold text-white">Dear {shown || 'student'},</p>
      <p className="text-[13px] leading-relaxed text-slate-300">
        You did not sign up through the email form circulated in your batch group in time, so your student ID has been
        frozen for security.
      </p>
      <div className="space-y-1.5">
        <p className="text-[13px] text-slate-300">To unlock it, send an email to:</p>
        <div className="flex items-stretch gap-2">
          <a
            href={`mailto:${OFFICIAL_EMAIL}?subject=${encodeURIComponent('Unlock my student ID')}`}
            className="flex-1 min-w-0 flex items-center gap-2 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 py-2.5 text-sm font-bold text-brand-300 hover:bg-brand-500/20 transition-colors"
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span className="truncate">{OFFICIAL_EMAIL}</span>
          </a>
          <button
            type="button"
            onClick={copy}
            aria-label="Copy email address"
            className="shrink-0 rounded-xl border border-slate-700 bg-slate-900/80 px-3 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-brand-400" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </div>
      <div className="space-y-1.5">
        <p className="text-[13px] text-slate-300">Attach these two documents:</p>
        <ul className="space-y-1 text-[13px] text-white">
          <li className="flex gap-2"><span className="text-brand-400">•</span>Your student ID card</li>
          <li className="flex gap-2"><span className="text-brand-400">•</span>The admit card from your latest exam</li>
        </ul>
      </div>
    </motion.div>
  );
}

/** The error under a sign-up step: the frozen-ID notice when that is the reason, a plain red line otherwise. */
export function SignupErrorBox({ message }: { message: string }) {
  if (!message) return null;
  if (message.startsWith(FROZEN_ID_PREFIX)) {
    return <FrozenIdNotice name={message.slice(FROZEN_ID_PREFIX.length)} />;
  }
  return (
    <motion.div
      className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs"
      initial={{ opacity: 0, y: -5 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {message}
    </motion.div>
  );
}
