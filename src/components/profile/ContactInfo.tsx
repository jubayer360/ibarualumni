import React from 'react';
import { Contact, Lock, Mail, Phone } from 'lucide-react';
import { AppTab, linkProps } from '../../lib/router';
import { getStudentSession } from '../../lib/session';
import { profileService } from '../../services/profile-service';

interface ContactInfoProps {
  name: string;
  email?: string;
  phone?: string;
  /** True for approved members and admins; everyone else sees the sign-in prompt. */
  canSee: boolean;
  /** A roster name with no profile yet: there are no contact details to unlock. */
  notSignedUp?: boolean;
  onNavigate: (tab: AppTab, param?: string) => void;
}

const SignInButtons: React.FC<{ onNavigate: ContactInfoProps['onNavigate'] }> = ({ onNavigate }) => (
  <div className="mt-3 flex flex-wrap items-center gap-2">
    <a
      {...linkProps('login', onNavigate)}
      className="rounded-full bg-[#0066FF] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-600"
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
export const ContactInfo: React.FC<ContactInfoProps> = ({ name, email, phone, canSee, notSignedUp = false, onNavigate }) => {
  const signedIn = Boolean(getStudentSession());

  let body: React.ReactNode;
  if (notSignedUp) {
    body = (
      <>
        <p className="text-xs text-slate-300 leading-relaxed">
          {name} hasn&apos;t signed up yet. Once they do, members can see their phone number and email here.
        </p>
        {!signedIn && <SignInButtons onNavigate={onNavigate} />}
      </>
    );
  } else if (canSee) {
    // An admin logged in to /superadmin sees contact details on the public site too; say so.
    const asAdmin = profileService.getAccessMode() === 'admin';
    body = email || phone ? (
      <div className="flex flex-col gap-1.5 text-sm">
        {asAdmin && (
          <p className="mb-1 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
            <Lock className="h-3 w-3 flex-shrink-0" />
            Visible to you because you're logged in as an admin. Visitors see this blurred.
          </p>
        )}
        {email && (
          <a href={`mailto:${email}`} className="inline-flex min-w-0 items-center gap-2 text-slate-100 hover:text-blue-300">
            <Mail className="h-4 w-4 flex-shrink-0 text-slate-500" />
            <span className="break-all">{email}</span>
          </a>
        )}
        {phone && (
          <a href={`tel:${phone}`} className="inline-flex items-center gap-2 text-slate-100 hover:text-blue-300">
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
          <Lock className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-blue-400" />
          {signedIn
            ? `You can see ${name}'s contact details once your profile is approved.`
            : `Log in to see ${name}'s phone number and email.`}
        </p>
        {!signedIn && <SignInButtons onNavigate={onNavigate} />}
      </>
    );
  }

  return (
    <section className="mb-3 rounded-xl border border-blue-500/30 bg-[#070D1F]/90 p-3.5 sm:p-4 backdrop-blur-sm" aria-label="Contact">
      <div className="mb-2.5 flex items-center gap-2">
        <div className="flex h-5 w-5 items-center justify-center rounded-md border border-blue-500/25 bg-blue-500/10 text-blue-400">
          <Contact className="h-3 w-3" />
        </div>
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-400">Contact</h2>
      </div>
      {body}
    </section>
  );
};
