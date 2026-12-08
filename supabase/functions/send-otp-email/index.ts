// Emails a 6-digit sign-in code through the Gmail API, as the directory's Gmail
// account (same Vault credentials as send-approval-email).
//
// Request:  POST { purpose: 'login' | 'signup', student_id: string, email?: string }
//           (email is the address typed at sign-up; a login code always goes to
//           the address already on the account.) Called by the public site with
//           the publishable key, so there is no admin check.
// Response: { status: 'sent', email: '<masked>' }
//           | { status: 'wait', retry_after } | 'too_many' | 'not_found'
//           | 'not_registered' | 'already_used' | 'no_email' | 'invalid_email'
//
// The code is created and stored (hashed) by public.issue_auth_otp, which only
// the service role can call, and it never goes back to the browser: it exists in
// this function and in the email.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { CODE_TEMPLATE } from './template.ts';

const SENDER_NAME = 'IBA RU Alliance';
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
    ? 'Use this code to finish creating your IBA RU Alliance account.'
    : 'Use this code to log in to the IBA RU Alliance and set your password.';
  const text = [
    greeting,
    '',
    reason,
    '',
    `Your code: ${code}`,
    '',
    'It works for 10 minutes. Paste it on the page you came from.',
    '',
    'IBA RU Alliance',
    'Institute of Business Administration, University of Rajshahi',
  ].join('\r\n');
  const values: Record<string, string> = {
    headline: purpose === 'signup' ? 'Confirm your email' : 'Your sign-in code',
    intro: purpose === 'signup'
      ? 'One last step before your profile joins the IBA RU Alliance.'
      : 'Use the code below to sign in and set your password.',
    greeting,
    reason,
    code,
    site_url: SITE_URL,
    year: String(new Date().getFullYear()),
  };
  const html = CODE_TEMPLATE.replace(/\{\{([a-z_]+)\}\}/g, (match, key: string) =>
    key in values ? escapeHtml(values[key]) : match);
  return { subject: `${code} is your IBA RU Alliance code`, html, text };
}

function base64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function base64Lines(text: string): string {
  return base64(new TextEncoder().encode(text)).replace(/.{1,76}/g, '$&\r\n');
}

function encodeHeader(text: string): string {
  return `=?UTF-8?B?${base64(new TextEncoder().encode(text))}?=`;
}

function buildMessage(from: string, toEmail: string, subject: string, html: string, text: string): string {
  const boundary = `iba-ru-${crypto.randomUUID()}`;
  const message = [
    `From: "${SENDER_NAME}" <${from}>`,
    `To: <${toEmail}>`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    base64Lines(text),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    base64Lines(html),
    `--${boundary}--`,
    '',
  ].join('\r\n');
  return base64(new TextEncoder().encode(message)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

interface GmailCredentials {
  gmail_client_id?: string;
  gmail_client_secret?: string;
  gmail_refresh_token?: string;
  gmail_sender?: string;
}

async function sendGmail(credentials: GmailCredentials, toEmail: string, subject: string, html: string, text: string): Promise<void> {
  const { gmail_client_id, gmail_client_secret, gmail_refresh_token, gmail_sender } = credentials;
  if (!gmail_client_id || !gmail_client_secret || !gmail_refresh_token || !gmail_sender) {
    throw new Error('Gmail credentials are not configured in Vault');
  }

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: gmail_client_id,
      client_secret: gmail_client_secret,
      refresh_token: gmail_refresh_token,
      grant_type: 'refresh_token',
    }),
  });
  const token = await tokenResponse.json();
  if (!tokenResponse.ok || !token.access_token) {
    throw new Error(`Google token refresh failed: ${token.error_description || token.error || tokenResponse.status}`);
  }

  const sendResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: buildMessage(gmail_sender, toEmail, subject, html, text) }),
  });
  if (!sendResponse.ok) {
    const detail = await sendResponse.text();
    throw new Error(`Gmail send failed (${sendResponse.status}): ${detail.slice(0, 300)}`);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let purpose = '';
  let studentId = '';
  let email = '';
  try {
    const body = await req.json();
    purpose = String(body?.purpose || '');
    studentId = String(body?.student_id || '');
    email = String(body?.email || '');
  } catch {
    // handled below
  }
  if ((purpose !== 'login' && purpose !== 'signup') || !studentId) {
    return json({ error: 'purpose and student_id are required' }, 400);
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  const { data: issued, error: issueError } = await db.rpc('issue_auth_otp', {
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
    const { data: credentials, error: credentialsError } = await db.rpc('get_gmail_credentials');
    if (credentialsError) throw new Error(credentialsError.message);
    const { subject, html, text } = buildBodies(String(issued.code), String(issued.name || ''), purpose);
    await sendGmail(credentials as GmailCredentials, String(issued.email), subject, html, text);
  } catch (error) {
    await db.rpc('invalidate_auth_otp', { p_otp_id: issued.otp_id });
    console.error('otp email failed', error instanceof Error ? error.message : String(error));
    return json({ error: 'The code could not be emailed. Try again in a minute.' }, 502);
  }

  return json({ status: 'sent', email: maskEmail(String(issued.email)) });
});
