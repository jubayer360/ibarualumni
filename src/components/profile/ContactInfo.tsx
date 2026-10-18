import React from 'react';
import { Lock, Mail, Phone } from 'lucide-react';
import { AppTab, linkProps } from '../../lib/router';
import { getStudentSession } from '../../lib/session';

interface ContactInfoProps {
  email?: string;
  phone?: string;
  /** True for approved members and admins; everyone else sees the sign-in prompt. */
  canSee: boolean;
  onNavigate: (tab: AppTab, param?: string) => void;
}

/** Phone and email on a profile. Visitors see a blurred placeholder that asks them to log in. */
export const ContactInfo: React.FC<ContactInfoProps> = ({ email, phone, canSee, onNavigate }) => {
  if (canSee) {
    if (!email && !phone) return null;
    return (
      <div className="mt-2 flex flex-col gap-1 text-xs">
        {email && (
          <a href={`mailto:${email}`} className="inline-flex min-w-0 items-center gap-1.5 text-slate-200 hover:text-blue-300">
            <Mail className="h-3.5 w-3.5 flex-shrink-0 text-slate-500" />
            <span className="break-all">{email}</span>
          </a>
        )}
        {phone && (
          <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 text-slate-200 hover:text-blue-300">
            <Phone className="h-3.5 w-3.5 flex-shrink-0 text-slate-500" />
            <span>{phone}</span>
          </a>
        )}
      </div>
    );
  }

  const pending = Boolean(getStudentSession());

  return (
    <div className="mt-2.5 rounded-xl border border-blue-500/25 bg-blue-500/[0.06] p-2.5">
      <div className="flex flex-col gap-1 text-xs text-slate-300 select-none" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <Mail className="h-3.5 w-3.5 text-slate-500" />
          <span className="blur-[5px]">alumni.contact@gmail.com</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Phone className="h-3.5 w-3.5 text-slate-500" />
          <span className="blur-[5px]">01700 000000</span>
        </span>
      </div>
      {pending ? (
        <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-slate-400">
          <Lock className="h-3 w-3 text-blue-400" />
          Contact details open once your profile is approved.
        </p>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
            <Lock className="h-3 w-3 text-blue-400" />
            Log in to see contact info
          </span>
          <a
            {...linkProps('login', onNavigate)}
            className="rounded-full bg-[#0066FF] px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-600"
          >
            Log in
          </a>
          <a
            {...linkProps('alumni_link', onNavigate)}
            className="rounded-full border border-slate-700 px-3 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.08]"
          >
            Join
          </a>
        </div>
      )}
    </div>
  );
};
