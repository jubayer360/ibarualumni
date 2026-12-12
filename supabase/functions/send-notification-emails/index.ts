// Sends the queued notification emails (migration 060) through the active
// email sender set (Super Admin > Email sending), falling back to the next set.
//
// Only things a member has to act on are ever queued: a flag or suggestion on
// their own profile, and a job or internship matched to them. Everything else
// stays in the bell. Members turn email off in the bell's settings or with the
// Unsubscribe link at the bottom of every email.
//
// Request:  POST {} with the publishable key. The site calls it right after a
//           correction or an opening is posted. It takes no input and only
//           sends what the database queued, so calling it more often sends
//           nothing extra.
// Response: { sent, failed }
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { NOTIFICATION_TEMPLATE } from './template.ts';
import { sendEmail } from '../_shared/mailer.ts';

// www is the host Vercel serves; the bare domain redirects to it.
const SITE_URL = 'https://www.helloiba.com';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const HONORIFICS = new Set(['md', 'md.', 'mohd', 'mohd.', 'mst', 'mst.', 'mrs', 'mrs.', 'mr', 'mr.', 'ms', 'ms.', 'dr', 'dr.', 'sk', 'sk.']);

function firstName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.find((word) => !HONORIFICS.has(word.toLowerCase())) || name.trim();
}

interface Queued {
  id: string;
  kind: 'profile_flag' | 'profile_suggestion' | 'opening';
  title: string;
  body: string | null;
  link_tab: string | null;
  link_param: string | null;
  to: string;
  name: string;
  unsubscribe: string;
}

/** Same paths as pathForRoute() in src/lib/router.ts. */
function linkFor(n: Queued): string {
  const param = encodeURIComponent(n.link_param || '');
  if (n.link_tab === 'tools') return `${SITE_URL}/tools/${param || 'opportunities'}`;
  if (n.link_tab === 'alumni') return `${SITE_URL}/profile/${param}`;
  if (n.link_tab === 'companies') return `${SITE_URL}/companies/${param}`;
  return SITE_URL;
}

function build(n: Queued): { subject: string; html: string; text: string } {
  const opening = n.kind === 'opening';
  const flag = n.kind === 'profile_flag';
  const greeting = n.name ? `Hi ${firstName(n.name)},` : 'Hi,';
  const values: Record<string, string> = {
    headline: opening ? 'An opening for you' : flag ? 'Check a detail on your profile' : 'A suggestion for your profile',
    intro: opening
      ? 'An alumnus shared an opening that matches your profile.'
      : 'A fellow member left a note on your profile. Only you can update it.',
    greeting,
    reason: opening
      ? 'Here are the details. Open it on the site to read the full post and apply.'
      : flag
        ? 'Someone who knows you thinks a detail on your profile is out of date. Take a look and edit your profile if it needs a change.'
        : 'Someone suggested an update to your profile. Take a look and edit your profile if it helps.',
    label: opening ? (n.title.startsWith('Internship') ? 'Internship' : 'Job') : flag ? 'Flagged detail' : 'Suggestion',
    title: opening ? n.title.replace(/^(Internship|Job) for you: /, '') : n.title,
    body: n.body || '',
    action: opening ? 'View the opening' : 'Open my profile',
    action_url: linkFor(n),
    why: opening
      ? 'a new opening on the IBA RU Network matches your profile.'
      : 'a member left a note on your IBA RU Network profile.',
    settings_url: `${SITE_URL}/?notifications=settings`,
    unsubscribe_url: `${SITE_URL}/?unsubscribe=${encodeURIComponent(n.unsubscribe)}`,
    site_url: SITE_URL,
    year: String(new Date().getFullYear()),
  };
  const html = NOTIFICATION_TEMPLATE.replace(/\{\{([a-z_]+)\}\}/g, (match, key: string) =>
    key in values ? escapeHtml(values[key]) : match);
  const text = [
    greeting,
    '',
    values.reason,
    '',
    `${values.label}: ${values.title}`,
    values.body,
    '',
    `${values.action}: ${values.action_url}`,
    '',
    'With warm regards,',
    'IBA RU Network',
    'Institute of Business Administration, University of Rajshahi',
    '',
    '--',
    `You get this email because ${values.why}`,
    `Email settings: ${values.settings_url}`,
    `Unsubscribe: ${values.unsubscribe_url}`,
  ].join('\r\n');
  const subject = opening ? `${values.label}: ${values.title}` : `${values.headline} | IBA RU Network`;
  return { subject: subject.slice(0, 180), html, text };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  let sent = 0;
  let failed = 0;
  // Up to 3 rounds of 20, so one call clears a normal-sized queue.
  for (let round = 0; round < 3; round += 1) {
    const { data, error } = await db.rpc('notification_email_claim', { p_limit: 20 });
    if (error) {
      console.error('notification_email_claim failed', error.message);
      return json({ error: 'Could not read the email queue' }, 500);
    }
    const batch = (data || []) as Queued[];
    if (!batch.length) break;
    for (const n of batch) {
      try {
        const { subject, html, text } = build(n);
        await sendEmail(db, { to: n.to, toName: n.name, subject, html, text });
        await db.rpc('notification_email_done', { p_id: n.id, p_ok: true });
        sent += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('notification email failed', n.id, message);
        await db.rpc('notification_email_done', { p_id: n.id, p_ok: false, p_error: message });
        failed += 1;
      }
    }
    if (batch.length < 20) break;
  }
  return json({ sent, failed });
});
