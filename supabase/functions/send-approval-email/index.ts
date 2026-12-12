// Sends the "profile approved" welcome email through the active email sender
// set (Super Admin > Email sending), falling back to the next set if it fails. Called by the admin panel right after
// admin_decide_submission approves a submission, and again from the profile
// editor when an admin resends it (after fixing an address, or when Gmail
// bounced the first one).
//
// Request:  POST { submission_id: string }
//           or   { profile_id: string, resend: true }, with the admin's session JWT.
// Response: { status: 'sent' | 'already_sent' | 'no_email', to?: string }
//
// Sender sets and their secrets (Vault) are read in ../_shared/mailer.ts through
// public.email_sender_chain(), which only the service role may call.
//
// Gmail's outgoing filter once blocked this email ("appears suspicious and
// wasn't delivered"). The design stays, but these were taken out and should
// stay out: hidden preview text, a "Verified" badge and a verification table
// with the student ID, a logo hosted on Google Drive, a remote web font, extra
// footer links and an "if you did not request this" line. The logo is served
// from the site itself, and the plain-text part says what the HTML says.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { APPROVAL_TEMPLATE } from './template.ts';
import { sendEmail } from '../_shared/mailer.ts';

// www is the host Vercel serves; the bare domain redirects to it, and a redirect on the logo can stop it loading in some mail apps.
const SITE_URL = 'https://www.helloiba.com';
/** A resend within this window is treated as a double click. */
const RESEND_GAP_MS = 2 * 60 * 1000;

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

/** Same rule as publicBatchName() in src/lib/batch-label.ts. */
function publicBatchName(name: string): string {
  const trimmed = name.trim();
  const raw = trimmed.match(/^BB0*(\d+)$/i);
  if (raw) return `BBA ${raw[1].padStart(2, '0')}`;
  return trimmed.replace(/\s*\(\s*BB\d+\s*\)\s*$/i, '').trim();
}

const HONORIFICS = new Set(['md', 'md.', 'mohd', 'mohd.', 'mst', 'mst.', 'mrs', 'mrs.', 'mr', 'mr.', 'ms', 'ms.', 'dr', 'dr.', 'sk', 'sk.']);

/** "Md. Karim Uddin" → "Karim". Falls back to the full name. */
function firstName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words.find((word) => !HONORIFICS.has(word.toLowerCase()));
  return first || name.trim();
}

function formatDate(value: string | null): string {
  const date = value ? new Date(value) : new Date();
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  }).format(date);
}

function fillTemplate(values: Record<string, string>): string {
  return APPROVAL_TEMPLATE.replace(/\{\{([a-z_]+)\}\}/g, (match, key: string) =>
    key in values ? escapeHtml(values[key]) : match
  );
}

/** Same wording as the HTML template; Gmail compares the two parts. */
function plainText(values: Record<string, string>): string {
  return [
    `Dear ${values.full_name},`,
    '',
    'We are pleased to let you know that your profile is now published in the official IBA RU Network, where your fellow graduates can find and connect with you.',
    '',
    'Thank you for being part of the IBA RU Network. We look forward to working together with you for the betterment of the whole IBA RU community.',
    '',
    'Your profile',
    `Name: ${values.full_name}`,
    `Batch: ${values.batch_name}`,
    `Approved on: ${values.approved_date}`,
    '',
    `View your profile: ${values.profile_url}`,
    '',
    'A request from us: keep your profile current. Add your current role, organization, and location so batchmates can reach you. Whenever there is an update in your professional life, you are requested to edit your profile:',
    `${values.site_url}/profile`,
    '',
    'With warm regards,',
    'IBA RU Network',
    'Institute of Business Administration, University of Rajshahi',
    '',
    '--',
    'Institute of Business Administration (IBA)',
    'University of Rajshahi, Rajshahi-6205, Bangladesh',
    'You are receiving this one-time message because you created a profile in the IBA RU Network.',
  ].join('\r\n');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const asCaller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  });
  const { data: isAdmin, error: adminError } = await asCaller.rpc('is_admin_or_super');
  if (adminError || isAdmin !== true) {
    return json({ error: 'Only an Admin can send approval emails' }, 403);
  }

  let submissionId = '';
  let profileId = '';
  let resend = false;
  try {
    const body = await req.json();
    submissionId = String(body?.submission_id || '');
    profileId = String(body?.profile_id || '');
    resend = body?.resend === true;
  } catch {
    // handled below
  }
  if (!submissionId && !(profileId && resend)) {
    return json({ error: 'submission_id, or profile_id with resend, is required' }, 400);
  }

  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  if (submissionId) {
    const { data: submission, error: submissionError } = await db
      .from('submissions')
      .select('status, profile_id')
      .eq('id', submissionId)
      .maybeSingle();
    if (submissionError) return json({ error: submissionError.message }, 500);
    if (!submission?.profile_id) return json({ error: 'Submission not found' }, 404);
    if (submission.status !== 'approved') return json({ error: 'Submission is not approved' }, 409);
    profileId = submission.profile_id;
  }

  const { data: profile, error: profileError } = await db
    .from('alumni_profiles')
    .select('id, full_name, preferred_name, contact_email, public_uid, publication_status, published_at, approval_email_sent_at, batches(display_name)')
    .eq('id', profileId)
    .maybeSingle();
  if (profileError) return json({ error: profileError.message }, 500);
  if (!profile) return json({ error: 'Profile not found' }, 404);
  if (profile.publication_status !== 'published') return json({ error: 'Profile is not published' }, 409);
  if (profile.approval_email_sent_at && !resend) return json({ status: 'already_sent' });
  if (!profile.contact_email) return json({ status: 'no_email' });

  // Claim the send first so two clicks cannot both email the same person.
  // A resend may replace an earlier send, but not one from the last two minutes.
  const previousSentAt: string | null = profile.approval_email_sent_at;
  let claim = db
    .from('alumni_profiles')
    .update({ approval_email_sent_at: new Date().toISOString() })
    .eq('id', profile.id);
  claim = previousSentAt
    ? claim.eq('approval_email_sent_at', previousSentAt).lt('approval_email_sent_at', new Date(Date.now() - RESEND_GAP_MS).toISOString())
    : claim.is('approval_email_sent_at', null);
  const { data: claimed, error: claimError } = await claim.select('id');
  if (claimError) return json({ error: claimError.message }, 500);
  if (!claimed?.length) return json({ status: 'already_sent' });

  const name = (profile.preferred_name || profile.full_name || '').trim();
  const batch = Array.isArray(profile.batches) ? profile.batches[0] : profile.batches;
  const values: Record<string, string> = {
    first_name: firstName(name),
    full_name: name,
    batch_name: publicBatchName(batch?.display_name || '') || '—',
    approved_date: formatDate(profile.published_at),
    profile_url: `${SITE_URL}/profile/${encodeURIComponent(profile.public_uid)}`,
    site_url: SITE_URL,
    year: String(new Date().getFullYear()),
  };
  const subject = `Welcome to the IBA RU Network, ${values.first_name}`;

  try {
    await sendEmail(db, { to: profile.contact_email, toName: name, subject, html: fillTemplate(values), text: plainText(values) });
  } catch (error) {
    await db.from('alumni_profiles').update({ approval_email_sent_at: previousSentAt }).eq('id', profile.id);
    const message = error instanceof Error ? error.message : String(error);
    console.error('approval email failed', profile.id, message);
    return json({ error: message }, 502);
  }

  return json({ status: 'sent', to: profile.contact_email });
});
