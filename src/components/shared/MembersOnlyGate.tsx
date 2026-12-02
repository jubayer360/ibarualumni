import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { AppTab, linkProps } from '../../lib/router';
import { getStudentSession } from '../../lib/session';
import { useCheckingMemberAccess } from '../../lib/directory-access';

interface MembersOnlyProps {
  onNavigate: (tab: AppTab, param?: string) => void;
  message?: string;
  /** Heading for logged-out visitors; defaults to "Members only". */
  title?: string;
}

function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(() => Boolean(getStudentSession()));
  useEffect(() => {
    const sync = () => setSignedIn(Boolean(getStudentSession()));
    window.addEventListener('iba-session', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('iba-session', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return signedIn;
}

const GateContent: React.FC<MembersOnlyProps> = ({ onNavigate, message, title }) => {
  const signedIn = useSignedIn();

  if (signedIn) {
    return (
      <>
        <h2 className="text-base font-bold text-white">Awaiting verification</h2>
        <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
          Your profile is live. Full profiles, contact details, batches, analytics, and company alumni open once an admin verifies your student ID.
        </p>
      </>
    );
  }

  return (
    <>
      <h2 className="text-base font-bold text-white">{title || 'Members only'}</h2>
      <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
        {message || 'Join or log in to see full profiles, contact details, batches, analytics, and who works where.'}
      </p>
      <div className="mt-4 flex flex-col gap-2">
        <a
          {...linkProps('alumni_link', onNavigate)}
          className="block text-center rounded-xl bg-[#157F4A] hover:bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
        >
          Join the Network
        </a>
        <a
          {...linkProps('login', onNavigate)}
          className="block text-center rounded-xl border border-slate-700 bg-white/[0.04] hover:bg-white/[0.08] px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors"
        >
          Log in
        </a>
      </div>
    </>
  );
};

/** Replaces a whole members-only page. Blank while a logged-in student's access is being checked. */
export const MembersOnlyPage: React.FC<MembersOnlyProps> = (props) => {
  if (useCheckingMemberAccess()) return <div className="min-h-[40vh] flex-1" role="status" aria-label="Loading" />;
  return (
    <div className="flex-1 flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-brand-500/30 bg-[#0F0F11]/95 p-6 text-center shadow-2xl shadow-black/60">
        <div className="w-10 h-10 mx-auto mb-3 flex items-center justify-center icon-tile icon-tile--brand">
          <Lock className="w-5 h-5" />
        </div>
        <GateContent {...props} />
      </div>
    </div>
  );
};

/** Members-only box inside a page, in the normal flow. Blank while a logged-in student's access is being checked. */
export const MembersOnlyCard: React.FC<MembersOnlyProps & { className?: string }> = ({ className = '', ...props }) => {
  if (useCheckingMemberAccess()) return <div className={`min-h-[10rem] ${className}`} role="status" aria-label="Loading" />;
  return (
    <div className={`rounded-2xl border border-brand-500/30 bg-[#0F0F11]/95 p-5 sm:p-6 text-center shadow-xl shadow-black/40 ${className}`}>
      <div className="w-10 h-10 mx-auto mb-3 flex items-center justify-center icon-tile icon-tile--brand">
        <Lock className="w-5 h-5" />
      </div>
      <div className="mx-auto max-w-sm">
        <GateContent {...props} />
      </div>
    </div>
  );
};
