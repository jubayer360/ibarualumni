// Emails a 6-digit sign-in code through the active email sender set (Super
// Admin > Email sending), falling back to the next set if it fails.
//
// Request:  POST { purpose: 'login' | 'signup', student_id: string, email?: string }
//           (email is the address typed at sign-up; a login code always goes to
//           the address already on the account.)
//           POST { purpose: 'email_change', token: string, email: string }
//           (a logged-in member confirming a new address; the code goes to it.)
//           Called by the public site with the publishable key, so there is no admin check.
// Response: { status: 'sent', email: '<masked>' }
//           | { status: 'wait', retry_after } | 'too_many' | 'not_found'
//           | 'not_registered' | 'already_used' | 'no_email' | 'invalid_email'
//
// The code is created and stored (hashed) by public.issue_auth_otp, which only
// the service role can call, and it never goes back to the browser: it exists in
// this function and in the email.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { CODE_TEMPLATE } from './template.ts';
import { sendEmail } from '../_shared/mailer.ts';

// www is the host Vercel serves; the bare domain redirects to it, and a redirect on the logo can stop it loading in some mail apps.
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

/** "jubayer@gmail.com" → "ju•••@gmail.com" */
function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  return `${local.slice(0, Math.min(2, local.length))}•••@${domain}`;
}

const HONORIFICS = new Set(['md', 'md.', 'mohd', 'mohd.', 'mst', 'mst.', 'mrs', 'mrs.', 'mr', 'mr.', 'ms', 'ms.', 'dr', 'dr.', 'sk', 'sk.']);

function firstName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.find((word) => !HONORIFICS.has(word.toLowerCase())) || name.trim();
}

function buildBodies(code: string, name: string, purpose: string): { subject: string; html: string; text: string } {
  const greeting = name ? `Hi ${firstName(name)},` : 'Hi,';
  const reason = purpose === 'signup'
    ? 'Use this code to finish creating your IBA RU Network account.'
    : purpose === 'email_change'
      ? 'Use this code to make this the email on your IBA RU Network account. If you did not ask for this, ignore this email.'
      : 'Use this code to log in to the IBA RU Network and set your password.';
  const text = [
    greeting,
    '',
    reason,
    '',
    `Your code: ${code}`,
    '',
    'It works for 10 minutes. Paste it on the page you came from.',
    '',
    'IBA RU Network',
    'Institute of Business Administration, University of Rajshahi',
  ].join('\r\n');
  const values: Record<string, string> = {
    headline: purpose === 'signup' || purpose === 'email_change' ? 'Confirm your email' : 'Your sign-in code',
    intro: purpose === 'signup'
      ? 'One last step before your profile joins the IBA RU Network.'
      : purpose === 'email_change'
        ? 'Confirm this address to make it the email on your account.'
        : 'Use the code below to sign in and set your password.',
    greeting,
    reason,
    code,
    site_url: SITE_URL,
    year: String(new Date().getFullYear()),
  };
  const html = CODE_TEMPLATE.replace(/\{\{([a-z_]+)\}\}/g, (match, key: string) =>
    key in values ? escapeHtml(values[key]) : match);
  return { subject: `${code} is your IBA RU Network code`, html, text };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let purpose = '';
  let studentId = '';
  let email = '';
  let token = '';
  try {
    const body = await req.json();
    purpose = String(body?.purpose || '');
    studentId = String(body?.student_id || '');
    email = String(body?.email || '');
    token = String(body?.token || '');
  } catch {
    // handled below
  }
  if (purpose === 'email_change') {
    if (!token || !email) return json({ error: 'token and email are required' }, 400);
  } else if ((purpose !== 'login' && purpose !== 'signup') || !studentId) {
    return json({ error: 'purpose and student_id are required' }, 400);
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  const { data: issued, error: issueError } = purpose === 'email_change'
    ? await db.rpc('issue_email_change_otp', { p_token: token, p_new_email: email })
    : await db.rpc('issue_auth_otp', {
      p_purpose: purpose,
      p_student_id: studentId,
      p_email: email || null,
    });
  if (issueError) {
    console.error('issue_auth_otp failed', issueError.message);
    return json({ error: 'Could not create a code. Try again.' }, 500);
  }
  if (issued?.status !== 'ok') return json(issued ?? { status: 'not_found' });

  try {
    const { subject, html, text } = buildBodies(String(issued.code), String(issued.name || ''), purpose);
    await sendEmail(db, { to: String(issued.email), subject, html, text });
  } catch (error) {
    await db.rpc('invalidate_auth_otp', { p_otp_id: issued.otp_id });
    console.error('otp email failed', error instanceof Error ? error.message : String(error));
    return json({ error: 'The code could not be emailed. Try again in a minute.' }, 502);
  }

  return json({ status: 'sent', email: maskEmail(String(issued.email)) });
});
