import React from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface ContactVisibilityToggleProps {
  visible: boolean;
  onChange: (visible: boolean) => void;
}

/**
 * Lets a member choose whether other signed-in members see their phone number and email.
 * Visitors who are not signed in never see them either way.
 */
export const ContactVisibilityToggle: React.FC<ContactVisibilityToggleProps> = ({ visible, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={visible}
    onClick={() => onChange(!visible)}
    className={`w-full flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
      visible
        ? 'border-emerald-500/30 bg-emerald-500/[0.06] hover:bg-emerald-500/10'
        : 'border-slate-700 bg-slate-900/70 hover:bg-slate-900'
    }`}
  >
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
        visible ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-800 text-slate-400'
      }`}
    >
      {visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-xs font-semibold text-white">Show my phone and email to members</span>
      <span className="mt-0.5 block text-[11px] leading-snug text-slate-400">
        {visible
          ? 'Signed-in alumni can see and contact you. Never shown to the public.'
          : 'Hidden. Members see that your contact details are private.'}
      </span>
    </span>
    <span
      aria-hidden="true"
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${visible ? 'bg-emerald-500' : 'bg-slate-700'}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          visible ? 'translate-x-[22px]' : 'translate-x-0.5'
        }`}
      />
    </span>
  </button>
);
