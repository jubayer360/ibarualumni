import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { AppTab, linkProps } from '../../lib/router';
import { getStudentSession } from '../../lib/session';

interface MembersOnlyProps {
  onNavigate: (tab: AppTab, param?: string) => void;
  message?: string;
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

const GateContent: React.FC<MembersOnlyProps> = ({ onNavigate, message }) => {
  const signedIn = useSignedIn();

  if (signedIn) {
    return (
      <>
        <h2 className="text-base font-bold text-white">Awaiting approval</h2>
        <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
          Your profile is under review. Contact details, batches, analytics, and company alumni open once an admin approves it.
        </p>
      </>
    );
  }

  return (
    <>
      <h2 className="text-base font-bold text-white">Members only</h2>
      <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
        {message || 'Join or log in to see contact details, batches, analytics, and who works where.'}
      </p>
      <div className="mt-4 flex flex-col gap-2">
        <a
          {...linkProps('alumni_link', onNavigate)}
          className="block text-center rounded-xl bg-[#0066FF] hover:bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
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

/** Card for the right-hand column of a page (sticks while scrolling); a bottom sheet on small screens. */
export const JoinOrLoginPanel: React.FC<MembersOnlyProps> = (props) => (
  <aside className="fixed z-30 inset-x-3 bottom-3 sm:sticky sm:inset-x-auto sm:bottom-auto sm:top-6 sm:self-start sm:w-72 sm:flex-shrink-0 rounded-2xl border border-blue-500/30 bg-[#070D1F]/95 p-5 shadow-2xl shadow-black/60 backdrop-blur-md">
    <div className="w-8 h-8 mb-3 rounded-lg bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400">
      <Lock className="w-4 h-4" />
    </div>
    <GateContent {...props} />
  </aside>
);

/** Replaces a whole members-only page. */
export const MembersOnlyPage: React.FC<MembersOnlyProps> = (props) => (
  <div className="flex-1 flex items-center justify-center px-4 py-16">
    <div className="w-full max-w-sm rounded-2xl border border-blue-500/30 bg-[#070D1F]/95 p-6 text-center shadow-2xl shadow-black/60">
      <div className="w-10 h-10 mx-auto mb-3 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400">
        <Lock className="w-5 h-5" />
      </div>
      <GateContent {...props} />
    </div>
  </div>
);

/** Members-only box inside a page, in the normal flow. */
export const MembersOnlyCard: React.FC<MembersOnlyProps & { className?: string }> = ({ className = '', ...props }) => (
  <div className={`rounded-2xl border border-blue-500/30 bg-[#070D1F]/95 p-5 sm:p-6 text-center shadow-xl shadow-black/40 ${className}`}>
    <div className="w-10 h-10 mx-auto mb-3 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400">
      <Lock className="w-5 h-5" />
    </div>
    <div className="mx-auto max-w-sm">
      <GateContent {...props} />
    </div>
  </div>
);
