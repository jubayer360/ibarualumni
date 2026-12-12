// Sends one email through the sender sets managed in the Super Admin panel
// (Email sending). Used by send-otp-email, send-approval-email and
// email-sender-admin. See supabase/migrations/059_email_sender_sets.sql.
//
// The active set is tried first. If it fails, the same email is tried with the
// next set in the fallback order (when automatic switching is on). A set whose
// provider says it hit its sending limit is paused for the hours set in the
// panel, so later emails skip it until the pause ends. Every attempt is
// recorded on the set (last sent, sent today, last error).
//
// If no set exists at all (the table is empty), the old Vault secrets read by
// get_gmail_credentials() are used, so email never stops because of this.
import nodemailer from 'npm:nodemailer@6.9.16';

// deno-lint-ignore no-explicit-any
type Db = any;

export interface MailMessage {
  to: string;
  toName?: string;
  subject: string;
  html: string;
  text: string;
}

export interface SenderSet {
  id: string | null;
  label: string;
  kind: 'gmail_api' | 'smtp';
  sender_email: string;
  sender_name: string;
  smtp_host?: string | null;
  smtp_port?: number | null;
  smtp_secure?: boolean | null;
  smtp_username?: string | null;
  paused?: boolean;
  secrets: Record<string, string | null | undefined>;
}

export interface SendResult {
  set_id: string | null;
  label: string;
  sender_email: string;
  /** Sets that failed before the one that worked. */
  failed: Array<{ label: string; error: string; limit: boolean }>;
}

export class SendFailure extends Error {
  attempts: Array<{ label: string; error: string; limit: boolean }>;
  constructor(message: string, attempts: Array<{ label: string; error: string; limit: boolean }>) {
    super(message);
    this.attempts = attempts;
  }
}

class ProviderError extends Error {
  limit: boolean;
  constructor(message: string, limit = false) {
    super(message);
    this.limit = limit;
  }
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

function cleanName(name: string): string {
  return name.replace(/["\r\n<>]/g, '').trim();
}

function rawMessage(set: SenderSet, msg: MailMessage): string {
  const boundary = `iba-ru-${crypto.randomUUID()}`;
  const to = msg.toName ? `${encodeHeader(cleanName(msg.toName))} <${msg.to}>` : `<${msg.to}>`;
  const message = [
    `From: ${encodeHeader(cleanName(set.sender_name || 'IBA RU Network'))} <${set.sender_email}>`,
    `To: ${to}`,
    `Subject: ${encodeHeader(msg.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    base64Lines(msg.text),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    base64Lines(msg.html),
    `--${boundary}--`,
    '',
  ].join('\r\n');
  return base64(new TextEncoder().encode(message)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const GMAIL_LIMIT = /dailyLimitExceeded|userRateLimitExceeded|rateLimitExceeded|quotaExceeded|sending limit|Daily user sending/i;

async function sendGmailApi(set: SenderSet, msg: MailMessage): Promise<void> {
  const { client_id, client_secret, refresh_token } = set.secrets;
  if (!client_id || !client_secret || !refresh_token) throw new ProviderError('Gmail keys are missing in this set');

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id, client_secret, refresh_token, grant_type: 'refresh_token' }),
  });
  const token = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !token.access_token) {
    const reason = token.error_description || token.error || tokenResponse.status;
    const hint = token.error === 'invalid_grant'
      ? ' (the refresh token expired or was revoked: make a new one, see the guide)'
      : '';
    throw new ProviderError(`Google sign-in failed: ${reason}${hint}`);
  }

  const sendResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: rawMessage(set, msg) }),
  });
  if (!sendResponse.ok) {
    const detail = (await sendResponse.text()).slice(0, 300);
    const limit = sendResponse.status === 429 || GMAIL_LIMIT.test(detail);
    throw new ProviderError(`Gmail send failed (${sendResponse.status}): ${detail}`, limit);
  }
}

const SMTP_LIMIT = /5\.4\.5|4\.7\.0|limit|quota|too many|rate/i;

async function sendSmtp(set: SenderSet, msg: MailMessage): Promise<void> {
  const password = set.secrets.password;
  if (!set.smtp_host || !set.smtp_port || !set.smtp_username || !password) {
    throw new ProviderError('SMTP server, port, username or password is missing in this set');
  }
  const transport = nodemailer.createTransport({
    host: set.smtp_host,
    port: set.smtp_port,
    secure: set.smtp_secure !== false,
    auth: { user: set.smtp_username, pass: password },
    connectionTimeout: 15000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
  try {
    await transport.sendMail({
      from: { name: cleanName(set.sender_name || 'IBA RU Network'), address: set.sender_email },
      to: msg.toName ? { name: cleanName(msg.toName), address: msg.to } : msg.to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
  } catch (error) {
    // deno-lint-ignore no-explicit-any
    const e = error as any;
    const code = Number(e?.responseCode || 0);
    const text = String(e?.response || e?.message || e).slice(0, 300);
    const limit = code === 421 || code === 450 || code === 451 || code === 452 || code === 454 ||
      (code >= 500 && code < 600 && SMTP_LIMIT.test(text) && !/auth|password|credentials|535/i.test(text));
    throw new ProviderError(`SMTP send failed${code ? ` (${code})` : ''}: ${text}`, limit);
  } finally {
    transport.close();
  }
}

export async function sendWithSet(set: SenderSet, msg: MailMessage): Promise<void> {
  if (set.kind === 'smtp') return sendSmtp(set, msg);
  return sendGmailApi(set, msg);
}

async function legacySet(db: Db): Promise<SenderSet | null> {
  const { data } = await db.rpc('get_gmail_credentials');
  if (!data?.gmail_refresh_token) return null;
  return {
    id: null,
    label: 'Gmail (Vault)',
    kind: 'gmail_api',
    sender_email: data.gmail_sender,
    sender_name: 'IBA RU Network',
    secrets: {
      client_id: data.gmail_client_id,
      client_secret: data.gmail_client_secret,
      refresh_token: data.gmail_refresh_token,
    },
  };
}

/** Loads the chain of sets to try. p_only_id limits it to one set (test emails). */
export async function loadChain(db: Db, onlyId?: string): Promise<SenderSet[]> {
  const { data, error } = await db.rpc('email_sender_chain', { p_only_id: onlyId ?? null });
  if (error) {
    // The migration may not be applied yet: keep sending the old way.
    console.error('email_sender_chain failed', error.message);
    const legacy = onlyId ? null : await legacySet(db);
    return legacy ? [legacy] : [];
  }
  const sets = (data || []) as SenderSet[];
  if (sets.length === 0 && !onlyId) {
    const legacy = await legacySet(db);
    return legacy ? [legacy] : [];
  }
  return sets;
}

async function report(db: Db, set: SenderSet, ok: boolean, error?: string, limit = false) {
  if (!set.id) return;
  const { error: rpcError } = await db.rpc('email_sender_report', {
    p_id: set.id,
    p_ok: ok,
    p_error: error ?? null,
    p_limit: limit,
  });
  if (rpcError) console.error('email_sender_report failed', rpcError.message);
}

/**
 * Sends msg with the first set that works. Throws SendFailure when every set failed.
 */
export async function sendEmail(db: Db, msg: MailMessage, onlyId?: string): Promise<SendResult> {
  const chain = await loadChain(db, onlyId);
  if (chain.length === 0) throw new SendFailure('No email sender is set up', []);

  const failed: Array<{ label: string; error: string; limit: boolean }> = [];
  for (const set of chain) {
    try {
      await sendWithSet(set, msg);
      await report(db, set, true);
      return { set_id: set.id, label: set.label, sender_email: set.sender_email, failed };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const limit = error instanceof ProviderError ? error.limit : false;
      console.error(`email set "${set.label}" failed${limit ? ' (limit)' : ''}:`, message);
      failed.push({ label: set.label, error: message, limit });
      await report(db, set, false, message, limit);
    }
  }
  throw new SendFailure(failed.map((f) => `${f.label}: ${f.error}`).join(' | '), failed);
}
