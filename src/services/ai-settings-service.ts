import { getSupabase } from '../lib/supabase';
import { adminAuthService } from './admin-auth-service';

/** What admins see about the CV checker's Gemini key. The key itself never comes back. */
export interface AiSettings {
  configured: boolean;
  /** Last 4 characters of the saved key. */
  key_hint: string | null;
  model: string;
  updated_at: string | null;
  updated_by: string | null;
}

export type KeyTestStatus = 'ok' | 'not_configured' | 'invalid_key' | 'model_unavailable' | 'busy' | 'forbidden' | 'error';

/** Gemini models offered in the panel. Any other model name can be typed in. */
export const GEMINI_MODELS: Array<{ id: string; label: string; note: string }> = [
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', note: 'Recommended. Fast and accurate.' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', note: 'Cheapest, with the highest free limits.' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', note: 'Older. Only for keys that used it before.' },
];

async function asAdmin() {
  const session = await adminAuthService.ensureSupabaseSession();
  if (!session.ok) throw new Error(session.error || 'Sign in as an admin.');
  const client = getSupabase();
  if (!client) throw new Error('The directory database is not connected.');
  return client;
}

function clean(message: string): string {
  if (/admin_ai_settings|function .* does not exist|schema cache/i.test(message)) {
    return 'This setting is not switched on in the database yet (migration 051).';
  }
  return message.replace(/^.*?ERROR:\s*/i, '');
}

export const aiSettingsService = {
  async get(): Promise<AiSettings> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_ai_settings_get');
    if (error) throw new Error(clean(error.message));
    return data as AiSettings;
  },

  /** An empty key keeps the saved key and only changes the model. */
  async save(key: string, model: string): Promise<AiSettings> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_ai_settings_save', { p_key: key, p_model: model });
    if (error) throw new Error(clean(error.message));
    return data as AiSettings;
  },

  async clear(): Promise<AiSettings> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_ai_settings_clear');
    if (error) throw new Error(clean(error.message));
    return data as AiSettings;
  },

  /** Sends one tiny request to Gemini with the saved key and model. */
  async test(): Promise<KeyTestStatus> {
    const client = await asAdmin();
    const { data, error } = await client.functions.invoke('ats-check', { body: { action: 'test' } });
    if (error) return 'error';
    return ((data as { status?: KeyTestStatus })?.status || 'error') as KeyTestStatus;
  },
};
