import React, { useState } from 'react';
import { Contact, Lock, Mail, Phone } from 'lucide-react';
import { AppTab, linkProps } from '../../lib/router';
import { getStudentSession } from '../../lib/session';
import { ContactAlumnus } from '../tools/ContactAlumnus';

interface ContactInfoProps {
  name: string;
  email?: string;
  phone?: string;
  phoneIsWhatsapp?: boolean;
  /** True for approved members and admins; everyone else sees the sign-in prompt. */
  canSee: boolean;
  /** A roster name with no profile yet: there are no contact details to unlock. */
  notSignedUp?: boolean;
  /** The member check or the member records are still loading: show placeholders, not a prompt. */
  loading?: boolean;
  onNavigate: (tab: AppTab, param?: string) => void;
  /** For the Ask pop-up: whose profile this is, and how to reach them. */
  profileId?: string;
  facebookUrl?: string;
  batchName?: string;
  photoUrl?: string;
  role?: { title: string | null; organization: string | null } | null;
}

const SignInButtons: React.FC<{ onNavigate: ContactInfoProps['onNavigate'] }> = ({ onNavigate }) => (
  <div className="mt-3 flex flex-wrap items-center gap-2">
    <a
      {...linkProps('login', onNavigate)}
      className="rounded-full bg-[#157F4A] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-600"
    >
      Log in
    </a>
    <a
      {...linkProps('alumni_link', onNavigate)}
      className="rounded-full border border-slate-700 bg-white/[0.04] px-4 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
    >
      Join the Network
    </a>
  </div>
);

/**
 * Contact card under a profile's header. Members see the phone and email;
 * visitors see them blurred with a prompt to log in or join.
 */
export const ContactInfo: React.FC<ContactInfoProps> = ({ name, email, phone, phoneIsWhatsapp, canSee, notSignedUp = false, loading = false, onNavigate, profileId, facebookUrl, batchName, photoUrl, role }) => {
  const session = getStudentSession();
  const signedIn = Boolean(session);
  const [asking, setAsking] = useState(false);
  // Members get the same Ask pop-up as the Ask Alumni page, except on their own profile.
  const canAsk = canSee && !notSignedUp && !loading && Boolean(email || phone || facebookUrl) && (!profileId || session?.profileId !== profileId);

  let body: React.ReactNode;
  if (loading && !notSignedUp) {
    body = (
      <div className="flex flex-col gap-2.5 py-0.5" role="status" aria-label="Loading contact details">
        <span className="h-3.5 w-48 max-w-full rounded bg-slate-800/80 animate-pulse" />
        <span className="h-3.5 w-32 rounded bg-slate-800/80 animate-pulse" />
      </div>
    );
  } else if (notSignedUp) {
    body = (
      <>
        <p className="text-xs text-slate-300 leading-relaxed">
          {name} hasn&apos;t signed up yet. Once they do, members can see their phone number and email here.
        </p>
        {!signedIn && <SignInButtons onNavigate={onNavigate} />}
      </>
    );
  } else if (canSee) {
    body = email || phone ? (
      <div className="flex flex-col gap-1.5 text-sm">

        {email && (
          <a href={`mailto:${email}`} className="inline-flex min-w-0 items-center gap-2 text-slate-100 hover:text-brand-300">
            <Mail className="h-4 w-4 flex-shrink-0 text-slate-500" />
            <span className="break-all">{email}</span>
          </a>
        )}
        {phone && (
          <a href={`tel:${phone}`} className="inline-flex items-center gap-2 text-slate-100 hover:text-brand-300">
            <Phone className="h-4 w-4 flex-shrink-0 text-slate-500" />
            <span>{phone}</span>
          </a>
        )}
      </div>
    ) : (
      <p className="text-xs text-slate-400">No contact details listed.</p>
    );
  } else {
    body = (
      <>
        <div className="flex flex-col gap-1.5 text-sm text-slate-300 select-none" aria-hidden="true">
          <span className="inline-flex items-center gap-2">
            <Mail className="h-4 w-4 text-slate-500" />
            <span className="blur-[5px]">alumni.contact@gmail.com</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <Phone className="h-4 w-4 text-slate-500" />
            <span className="blur-[5px]">01700 000000</span>
          </span>
        </div>
        <p className="mt-3 inline-flex items-start gap-1.5 text-xs text-slate-300">
          <Lock className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-brand-400" />
          {signedIn
            ? `You can see ${name}'s contact details once your profile is approved.`
            : `Log in to see ${name}'s phone number and email.`}
        </p>
        {!signedIn && <SignInButtons onNavigate={onNavigate} />}
      </>
    );
  }

  return (
    <section className="mb-3 rounded-xl border border-brand-500/30 bg-[#0F0F11]/90 p-3.5 sm:p-4 backdrop-blur-sm" aria-label="Contact">
      <div className="mb-2.5 flex items-center gap-2">
        <div className="flex h-5 w-5 items-center justify-center rounded-md border border-brand-500/25 bg-brand-500/10 text-brand-400">
          <Contact className="h-3 w-3" />
        </div>
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-400">Contact</h2>
        {canAsk && (
          <button type="button" onClick={() => setAsking(true)} className="ml-auto rounded-full bg-[#157F4A] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-600 cursor-pointer">
            Ask
          </button>
        )}
      </div>
      {body}
      {asking && (
        <ContactAlumnus
          onClose={() => setAsking(false)}
          photoUrl={photoUrl}
          person={{
            id: profileId || '',
            public_uid: null,
            full_name: name,
            batch_name: batchName || null,
            photo_path: null,
            current_role: role || null,
            contact_email: email || null,
            phone: phone || null,
            phone_is_whatsapp: phoneIsWhatsapp !== false,
            facebook_url: facebookUrl || null,
          }}
        />
      )}
    </section>
  );
};
