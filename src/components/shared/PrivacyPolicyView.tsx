import React from 'react';

const CONTACT_EMAIL = 'alumni.iba.ru@gmail.com';
const LAST_UPDATED = '19 October 2026';

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="pt-8 first:pt-0">
    <h2 className="text-base sm:text-lg font-semibold text-white">{title}</h2>
    <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-300">{children}</div>
  </section>
);

const ContactLink: React.FC = () => (
  <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-400 hover:text-brand-300 underline underline-offset-2 whitespace-nowrap">
    {CONTACT_EMAIL}
  </a>
);

/** Public privacy policy at /privacy. Also the policy URL listed for the directory's Google OAuth app. */
export const PrivacyPolicyView: React.FC = () => (
  <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 animate-in fade-in duration-300">
    <header>
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-400">IBA RU Alumni Directory</p>
      <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-white tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-xs text-slate-500">Last updated {LAST_UPDATED}</p>
      <p className="mt-5 text-sm leading-relaxed text-slate-300">
        The IBA RU Alumni Directory is a volunteer-run directory for graduates and students of the Institute of
        Business Administration (IBA), University of Rajshahi. This page explains what information the directory
        collects, who can see it, and how you can change or remove it.
      </p>
    </header>

    <div className="mt-8 rounded-2xl border border-slate-800 bg-[#0F0F11]/80 p-5 sm:p-8">
      <Section title="What we collect">
        <p>When you sign up or edit your profile, the directory stores what you enter:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Your name, student ID, batch, and graduation year</li>
          <li>Your phone number and email address</li>
          <li>A profile photo, if you upload one</li>
          <li>Your home district and area</li>
          <li>Career details such as your current and past roles, organizations, and education</li>
          <li>Achievements and a short bio or headline</li>
          <li>Links to your LinkedIn and Facebook profiles, if you choose to add them</li>
        </ul>
        <p>
          We do not use advertising or tracking cookies, and we do not sell or share your information with anyone
          outside the directory.
        </p>
      </Section>

      <Section title="Who can see your information">
        <p>
          Your profile appears in the directory only after an admin reviews and approves it.
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <span className="text-white font-medium">Anyone visiting the site</span> can see an approved profile: name,
            batch, home area, photo, bio, career and education details, achievements, and any LinkedIn or Facebook
            links. Names an admin adds to the directory are listed before the person signs up.
          </li>
          <li>
            <span className="text-white font-medium">Logged-in members</span> whose own profile has been approved can
            also see your phone number and email address, so alumni can reach each other.
          </li>
          <li>
            <span className="text-white font-medium">Your student ID is never shown</span> on the site. Profile links
            use a random code instead. Directory admins can see everything you enter, for verifying and managing
            profiles.
          </li>
        </ul>
        <p>Your student ID and phone number are used to log in to your own profile.</p>
      </Section>

      <Section title="How we use your email">
        <p>
          We use your email address to let you know when an admin approves your profile. We do not send newsletters
          or marketing email, and we do not give your address to anyone else.
        </p>
        <p>
          These notifications are sent from the directory's own Gmail account, <ContactLink />, through the Gmail API.
          The directory's access to that account is limited to sending email: it cannot read, change, or delete any
          messages. No one else's Google account is accessed.
        </p>
      </Section>

      <Section title="Where your information is stored">
        <p>
          Profile information and photos are stored in the directory's database and file storage, hosted by
          Supabase. The website itself is hosted by Vercel. Access to the stored data is restricted by the rules
          described above.
        </p>
      </Section>

      <Section title="Changing or removing your information">
        <p>
          You can update most of your profile at any time by logging in and choosing Edit Profile. To change details
          you cannot edit yourself, or to have your profile and data removed from the directory, email <ContactLink />{' '}
          from the address on your profile, or include your name and student ID so we can find it. We will act on
          your request as soon as we can.
        </p>
      </Section>

      <Section title="Changes to this policy">
        <p>
          If this policy changes, the updated version will be posted on this page with a new "last updated" date.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Questions about this policy or your data: <ContactLink />.
        </p>
      </Section>
    </div>
  </div>
);
