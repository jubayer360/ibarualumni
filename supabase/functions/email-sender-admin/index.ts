// Super Admin tools for email sender sets (Super Admin > Email sending).
//
// Request:  POST { action: 'test', set_id: string, to: string } with the Super
//           Admin's session JWT. Sends one short test email with that set only
//           (no fallback), so a new set can be checked before it is used.
// Response: { status: 'sent', from } | { status: 'failed', error, limit }
//           | { status: 'forbidden' } | { error }
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { SendFailure, sendEmail } from '../_shared/mailer.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const asCaller = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  });
  const { data: isSuper, error: roleError } = await asCaller.rpc('is_super_admin');
  if (roleError || isSuper !== true) return json({ status: 'forbidden' }, 403);

  let body: { action?: string; set_id?: string; to?: string } = {};
  try {
    body = await req.json();
  } catch {
    // handled below
  }
  const to = String(body.to || '').trim().toLowerCase();
  if (body.action !== 'test' || !body.set_id || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
    return json({ error: 'action "test", set_id and a valid "to" address are required' }, 400);
  }

  const db = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const when = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' });
  try {
    const result = await sendEmail(db, {
      to,
      subject: 'IBA RU Network: test email',
      text: `This is a test email from the IBA RU Network Super Admin panel, sent ${when} (Dhaka time).\r\n\r\nIf you can read this, this email sender set works.`,
      html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:auto;padding:24px;color:#0f172a"><p>This is a test email from the IBA RU Network Super Admin panel, sent ${when} (Dhaka time).</p><p>If you can read this, this email sender set works.</p></div>`,
    }, body.set_id);
    return json({ status: 'sent', from: result.sender_email });
  } catch (error) {
    if (error instanceof SendFailure) {
      return json({ status: 'failed', error: error.attempts[0]?.error || error.message, limit: error.attempts[0]?.limit || false });
    }
    return json({ status: 'failed', error: error instanceof Error ? error.message : String(error), limit: false });
  }
});
