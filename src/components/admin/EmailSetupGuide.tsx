import React from 'react';
import { ExternalLink } from 'lucide-react';

const H: React.FC<{ children: React.ReactNode }> = ({ children }) => <h3 className="text-sm font-bold text-white mt-6 mb-2">{children}</h3>;
const P: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="text-xs text-slate-300 leading-relaxed mb-2">{children}</p>;
const C: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code className="font-mono text-[11px] bg-slate-800/70 text-slate-100 rounded px-1 py-0.5 break-all">{children}</code>
);
const L: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-brand-300 hover:text-brand-200 underline-offset-2 hover:underline">
    {children}
    <ExternalLink className="w-3 h-3" />
  </a>
);
const Steps: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ol className="list-decimal pl-5 space-y-1.5 text-xs text-slate-300 leading-relaxed mb-3 marker:text-slate-500">{children}</ol>
);
const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100 leading-relaxed mb-3">{children}</div>
);

const ROWS: Array<[string, string, string]> = [
  ['Set name', 'Any name you like, e.g. "Backup Gmail 2"', 'Set name'],
  ['Sender email', 'The Gmail (or mailbox) the email is sent from. For Gmail API it must be the account you signed in with in step 5.', 'Sender email'],
  ['Sender name', 'What people see as the sender, e.g. IBA RU Network', 'Sender name'],
  ['OAuth client ID', 'Google Cloud > Google Auth Platform > Clients > your Web client (ends in .apps.googleusercontent.com)', 'OAuth client ID'],
  ['OAuth client secret', 'Same client page > Client secrets (starts with GOCSPX-)', 'OAuth client secret'],
  ['Refresh token', 'OAuth 2.0 Playground, step 5 below (starts with 1//)', 'Refresh token'],
  ['SMTP server / port', 'Your provider. Gmail: smtp.gmail.com, 465, SSL on', 'SMTP server, Port, Use SSL'],
  ['SMTP username', 'Usually the full email address', 'Username'],
  ['SMTP password', 'Gmail: a 16-letter app password (not your Gmail password). Others: the SMTP key from the provider', 'SMTP password / app password'],
];

export const EmailSetupGuide: React.FC = () => (
  <div className="mt-4">
    <H>How email works on this site</H>
    <P>
      The site sends three kinds of email: sign-in and sign-up codes (Supabase Edge Function <C>send-otp-email</C>), the welcome email when a
      profile is approved (<C>send-approval-email</C>), and test emails from this page (<C>email-sender-admin</C>). All three read the sets on this
      page through the database, so a change here works on the very next email, with no redeploy.
    </P>
    <P>
      Order of sending: the active set first; if it fails, each fallback set in order (when automatic switching is on). A set whose provider
      says it hit its daily limit is paused for the hours you chose, and comes back by itself after that. Links in the emails point to{' '}
      <C>https://www.helloiba.com</C> (the site is also served at <C>helloiba.vercel.app</C>).
    </P>
    <P>
      Rough daily limits: a normal Gmail account sends about 500 emails a day (Gmail API or SMTP), a Google Workspace account about 2,000. Brevo's
      free plan is 300 a day; Resend's free plan 100 a day. Two or three Gmail sets in the fallback order are usually enough for this site.
    </P>

    <H>Option A: Gmail API (recommended for a Gmail account)</H>
    <P>You need: the Gmail account that will send, and about 15 minutes. Do every step signed in to that Gmail account.</P>

    <p className="text-xs font-semibold text-slate-200 mb-1">1. Create a Google Cloud project</p>
    <Steps>
      <li>
        Open <L href="https://console.cloud.google.com/">Google Cloud Console</L>. Accept the terms if it is your first time.
      </li>
      <li>
        Click the project picker at the top &gt; <b>New project</b>. Name it, e.g. <C>IBA RU Mailer</C>. Organization: "No organization" is fine.
        Click <b>Create</b>, then select the new project.
      </li>
      <li>No billing account is needed. The Gmail API is free.</li>
    </Steps>

    <p className="text-xs font-semibold text-slate-200 mb-1">2. Turn on the Gmail API</p>
    <Steps>
      <li>
        Go to <L href="https://console.cloud.google.com/apis/library/gmail.googleapis.com">APIs &amp; Services &gt; Library &gt; Gmail API</L>.
      </li>
      <li>
        Click <b>Enable</b>.
      </li>
    </Steps>

    <p className="text-xs font-semibold text-slate-200 mb-1">3. Set up the OAuth consent screen (Google Auth Platform)</p>
    <Steps>
      <li>
        Open <L href="https://console.cloud.google.com/auth/overview">Google Auth Platform</L> and click <b>Get started</b>.
      </li>
      <li>
        <b>App information</b>: app name <C>IBA RU Network</C>, support email = the sending Gmail. <b>Audience</b>: <b>External</b>.{' '}
        <b>Contact information</b>: the same Gmail. Agree to the policy and click <b>Create</b>.
      </li>
      <li>
        <b>Data access</b> &gt; <b>Add or remove scopes</b> &gt; paste <C>https://www.googleapis.com/auth/gmail.send</C> in "Manually add scopes" &gt;{' '}
        <b>Add to table</b> &gt; <b>Update</b> &gt; <b>Save</b>. This scope can only send email; it cannot read the inbox.
      </li>
      <li>
        <b>Audience</b> &gt; <b>Publish app</b> &gt; <b>Confirm</b>, so the status reads <b>In production</b>.
      </li>
    </Steps>
    <Note>
      Publish the app. While it is in "Testing", Google cancels the refresh token after 7 days and emails stop. You do not need Google's
      verification: you only authorise your own account, and you will see a "Google hasn't verified this app" warning once in step 5.
    </Note>

    <p className="text-xs font-semibold text-slate-200 mb-1">4. Create the OAuth client (client ID and client secret)</p>
    <Steps>
      <li>
        Open <L href="https://console.cloud.google.com/auth/clients">Google Auth Platform &gt; Clients</L> &gt; <b>Create client</b>.
      </li>
      <li>
        Application type: <b>Web application</b>. Name: <C>IBA RU site mailer</C>.
      </li>
      <li>
        Under <b>Authorized redirect URIs</b> click <b>Add URI</b> and enter exactly <C>https://developers.google.com/oauthplayground</C>. Leave
        "Authorized JavaScript origins" empty: the site sends email from the server, so <C>helloiba.com</C> does not go here.
      </li>
      <li>
        Click <b>Create</b>. Copy the <b>Client ID</b> and the <b>Client secret</b> (the secret is shown in full only now; download the JSON
        if you want a copy and keep it private).
      </li>
    </Steps>

    <p className="text-xs font-semibold text-slate-200 mb-1">5. Get the refresh token (OAuth 2.0 Playground)</p>
    <Steps>
      <li>
        Open <L href="https://developers.google.com/oauthplayground">OAuth 2.0 Playground</L>.
      </li>
      <li>
        Click the gear icon (top right) &gt; tick <b>Use your own OAuth credentials</b> &gt; paste the client ID and client secret from step 4.
        Leave "Access type: Offline". Close the box.
      </li>
      <li>
        In <b>Step 1</b>, type <C>https://www.googleapis.com/auth/gmail.send</C> in the box at the bottom ("Input your own scopes") and click{' '}
        <b>Authorize APIs</b>.
      </li>
      <li>
        Sign in with the sending Gmail. On "Google hasn't verified this app" click <b>Advanced</b> &gt; <b>Go to IBA RU Network (unsafe)</b> &gt;{' '}
        <b>Continue</b> (it is your own app). Allow "Send email on your behalf".
      </li>
      <li>
        Back in the Playground, <b>Step 2</b> &gt; <b>Exchange authorization code for tokens</b>. Copy the <b>Refresh token</b> (starts with{' '}
        <C>1//</C>). The access token is not needed.
      </li>
    </Steps>

    <p className="text-xs font-semibold text-slate-200 mb-1">6. Save it here</p>
    <Steps>
      <li>
        At the top of this page click <b>Add set</b> &gt; <b>Gmail API</b>.
      </li>
      <li>Fill in the set name, sender email (the same Gmail), sender name, and paste the client ID, client secret and refresh token. Save.</li>
      <li>
        Click <b>Send test</b> on the new set and send to your own address. When it arrives, either <b>Make active</b> or add it under{' '}
        <b>Automatic switching</b> as a fallback, then <b>Save switching</b>.
      </li>
    </Steps>

    <H>Option B: Gmail with SMTP and an app password (quicker)</H>
    <Steps>
      <li>
        Sign in to the sending Gmail and turn on <L href="https://myaccount.google.com/signinoptions/twosv">2-Step Verification</L> (app passwords
        need it).
      </li>
      <li>
        Open <L href="https://myaccount.google.com/apppasswords">App passwords</L>, type a name such as <C>IBA RU site</C> and click{' '}
        <b>Create</b>. Copy the 16-letter password (spaces do not matter).
      </li>
      <li>
        Here: <b>Add set</b> &gt; <b>SMTP</b> &gt; quick fill <b>Gmail</b> (server <C>smtp.gmail.com</C>, port <C>465</C>, SSL on). Username and
        sender email = the full Gmail address. Paste the app password. Save, then <b>Send test</b>.
      </li>
    </Steps>
    <Note>
      Changing the Gmail password cancels every app password and every refresh token for that account. After a password change, make a new app
      password or refresh token and paste it into the set with <b>Edit</b>.
    </Note>

    <H>Option C: another provider (Zoho, Brevo, Resend, SendGrid, Mailgun)</H>
    <Steps>
      <li>Create the account and verify the sender address (or your domain) in the provider's dashboard.</li>
      <li>Find its SMTP settings: server, a port with SSL (465), username and an SMTP key or password.</li>
      <li>
        Here: <b>Add set</b> &gt; <b>SMTP</b>, use quick fill if your provider is listed, check the values against the provider's page, paste the
        key, save and send a test.
      </li>
      <li>
        For email from your own domain (for example <C>noreply@helloiba.com</C>), add the SPF and DKIM records the provider gives you in your
        domain's DNS (wherever helloiba.com's DNS is managed, e.g. Vercel &gt; Domains), or emails land in spam.
      </li>
    </Steps>
    <Note>Supabase Edge Functions cannot open ports 25 and 587, so this page refuses them. Use 465 with SSL on (or 2465 if your provider offers it).</Note>

    <H>Where each value goes</H>
    <div className="overflow-x-auto mb-3">
      <table className="w-full text-[11px] text-left border-collapse">
        <thead>
          <tr className="text-slate-400">
            <th className="py-1.5 pr-3 font-semibold">Value</th>
            <th className="py-1.5 pr-3 font-semibold">Where you get it</th>
            <th className="py-1.5 font-semibold">Field on this page</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([value, where, field]) => (
            <tr key={value} className="border-t border-slate-800 align-top text-slate-300">
              <td className="py-1.5 pr-3 font-semibold text-slate-200">{value}</td>
              <td className="py-1.5 pr-3">{where}</td>
              <td className="py-1.5">{field}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <H>What lives where (for whoever maintains the site)</H>
    <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-300 leading-relaxed mb-3 marker:text-slate-500">
      <li>
        Sets (names, addresses, SMTP server): table <C>email_sender_sets</C>; switching settings: <C>email_sender_settings</C>. Only Super Admin
        functions can read them.
      </li>
      <li>
        Keys and passwords: Supabase Vault (Supabase dashboard &gt; Project Settings &gt; Vault). The first set uses the original secrets{' '}
        <C>gmail_client_id</C>, <C>gmail_client_secret</C>, <C>gmail_refresh_token</C> and <C>gmail_sender</C>; new sets get secrets named{' '}
        <C>email_set_…</C>. Edit them here, not in Vault.
      </li>
      <li>
        Edge Functions: <C>send-otp-email</C>, <C>send-approval-email</C>, <C>email-sender-admin</C>, sharing <C>supabase/functions/_shared/mailer.ts</C>.
        They use the automatic <C>SUPABASE_URL</C>, <C>SUPABASE_ANON_KEY</C> and <C>SUPABASE_SERVICE_ROLE_KEY</C>; no email secret is set on
        the functions themselves.
      </li>
      <li>
        The website calls the functions with the Supabase URL and publishable key (<C>VITE_SUPABASE_URL</C>, <C>VITE_SUPABASE_PUBLISHABLE_KEY</C>,
        built into <C>src/lib/supabase.ts</C>; Supabase dashboard &gt; Project Settings &gt; API Keys). The publishable key is safe in the browser;
        the service role (secret) key must never go there. Neither key needs changing when you switch email accounts.
      </li>
      <li>
        The BBA 07–11 waitlist form (mail-iba-ru.vercel.app) is a separate Supabase project with its own Gmail secrets (Edge Functions &gt;
        Secrets: <C>GMAIL_CLIENT_ID</C>, <C>GMAIL_CLIENT_SECRET</C>, <C>GMAIL_REFRESH_TOKEN</C>, <C>GMAIL_SENDER</C>, or <C>SMTP_USER</C> and{' '}
        <C>SMTP_PASS</C>). This page does not change it.
      </li>
    </ul>

    <H>When something goes wrong</H>
    <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-300 leading-relaxed marker:text-slate-500">
      <li>
        <b>invalid_grant</b> / "Google sign-in failed": the refresh token expired or was cancelled (app left in Testing, password changed, access
        removed). Repeat step 5 and paste the new token with <b>Edit</b>.
      </li>
      <li>
        <b>unauthorized_client</b> or <b>invalid_client</b>: the client ID and secret do not match each other, or the refresh token was made with
        a different client. Make the token again with this client.
      </li>
      <li>
        <b>Gmail send failed (403)</b> with "insufficient permissions": the token was made without the <C>gmail.send</C> scope.
      </li>
      <li>
        <b>SMTP (535)</b> "Username and Password not accepted": use an app password, not the Gmail password, and check the username is the full
        address.
      </li>
      <li>
        <b>Paused until …</b>: the provider said the daily limit was reached. Emails go out from the next set meanwhile. Use <b>Resume now</b> only
        if you know the limit has reset.
      </li>
      <li>Emails in spam: send from the same address the account owns, keep the sender name steady, and for your own domain add SPF and DKIM.</li>
    </ul>
  </div>
);
