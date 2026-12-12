import { getSupabase } from '../lib/supabase';
import { adminAuthService } from './admin-auth-service';

export type SenderKind = 'gmail_api' | 'smtp';
export type SecretField = 'client_id' | 'client_secret' | 'refresh_token' | 'password';

export const SECRET_FIELDS: Record<SenderKind, SecretField[]> = {
  gmail_api: ['client_id', 'client_secret', 'refresh_token'],
  smtp: ['password'],
};

export const SECRET_LABELS: Record<SecretField, string> = {
  client_id: 'OAuth client ID',
  client_secret: 'OAuth client secret',
  refresh_token: 'Refresh token',
  password: 'SMTP password / app password',
};

/** What a Super Admin sees about one set. Secrets come back only as "saved" plus their last 4 characters. */
export interface SenderSet {
  id: string;
  label: string;
  kind: SenderKind;
  sender_email: string;
  sender_name: string;
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_secure: boolean;
  smtp_username: string | null;
  is_active: boolean;
  fallback_rank: number | null;
  secrets: Partial<Record<SecretField, { saved: boolean; hint: string | null }>>;
  paused_until: string | null;
  last_sent_at: string | null;
  last_error: string | null;
  last_error_at: string | null;
  sent_today: number;
  updated_at: string | null;
  updated_by: string | null;
}

export interface EmailSenderState {
  sets: SenderSet[];
  auto_switch: boolean;
  pause_hours: number;
  /** The set the next email goes out from. */
  now_sending: string | null;
}

export interface SenderSetInput {
  id: string | null;
  label: string;
  kind: SenderKind;
  sender_email: string;
  sender_name: string;
  smtp_host: string;
  smtp_port: number | null;
  smtp_secure: boolean;
  smtp_username: string;
  /** Empty values keep the saved secret. */
  secrets: Partial<Record<SecretField, string>>;
}

export type TestResult = { status: 'sent'; from: string } | { status: 'failed'; error: string; limit?: boolean } | { status: 'forbidden' };

async function asAdmin() {
  const session = await adminAuthService.ensureSupabaseSession();
  if (!session.ok) throw new Error(session.error || 'Sign in as the Super Admin.');
  const client = getSupabase();
  if (!client) throw new Error('The directory database is not connected.');
  return client;
}

function clean(message: string): string {
  if (/admin_email_|function .* does not exist|schema cache/i.test(message)) {
    return 'Email sending settings are not switched on in the database yet (migration 059).';
  }
  return message.replace(/^.*?ERROR:\s*/i, '');
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const client = await asAdmin();
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(clean(error.message));
  return data as T;
}

export const emailSenderService = {
  get: () => call<EmailSenderState>('admin_email_sets_get'),

  save: (input: SenderSetInput) =>
    call<EmailSenderState>('admin_email_set_save', {
      p_id: input.id,
      p_label: input.label,
      p_kind: input.kind,
      p_sender_email: input.sender_email,
      p_sender_name: input.sender_name,
      p_smtp_host: input.smtp_host,
      p_smtp_port: input.smtp_port,
      p_smtp_secure: input.smtp_secure,
      p_smtp_username: input.smtp_username,
      p_secrets: input.secrets,
    }),

  activate: (id: string) => call<EmailSenderState>('admin_email_set_activate', { p_id: id }),
  order: (ids: string[]) => call<EmailSenderState>('admin_email_set_order', { p_ids: ids }),
  saveSettings: (autoSwitch: boolean, pauseHours: number) =>
    call<EmailSenderState>('admin_email_settings_save', { p_auto_switch: autoSwitch, p_pause_hours: pauseHours }),
  resume: (id: string) => call<EmailSenderState>('admin_email_set_resume', { p_id: id }),
  remove: (id: string) => call<EmailSenderState>('admin_email_set_delete', { p_id: id }),
  reveal: (id: string, field: SecretField) => call<string | null>('admin_email_set_reveal', { p_id: id, p_field: field }),

  async test(setId: string, to: string): Promise<TestResult> {
    const client = await asAdmin();
    const { data, error } = await client.functions.invoke('email-sender-admin', { body: { action: 'test', set_id: setId, to } });
    if (error) {
      // Non-2xx answers still carry a JSON body.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const body = await (error as any)?.context?.json?.().catch(() => null);
      if (body?.status) return body as TestResult;
      return { status: 'failed', error: error.message };
    }
    return data as TestResult;
  },
};
