// Creates, re-keys and removes admin accounts for the /admin panel.
// The Super Admin may manage every admin. Any other active admin may create
// admins with at most their own access and manage only the admins they
// created. The database functions called as the caller enforce both rules.
//
// Request: POST, with the caller's session JWT, one of
//   { action: 'create', email, password, display_name, full_access, permissions }
//   { action: 'set_password', user_id, password }
//   { action: 'delete', user_id }
// Response: { status: 'created' | 'password_set' | 'deleted' | 'disabled', user_id? }
//           or { error } with a 4xx/5xx status.
//
// Creating or deleting an auth user needs the service-role key, which only
// lives here. The role rows, section access and audit entries are written by
// admin_register_admin / admin_remove_admin, called as the caller.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SECTIONS = ['dashboard', 'analytics', 'people', 'companies', 'catalog', 'batches', 'submissions', 'roster', 'activities', 'database', 'ai'];
/** About 100 years: used only when an account cannot be deleted outright. */
const PERMANENT_BAN = '876000h';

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

function passwordProblem(password: unknown): string | null {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    return `Password must be at least ${MIN_PASSWORD} characters.`;
  }
  if (password.length > MAX_PASSWORD) return `Password must be at most ${MAX_PASSWORD} characters.`;
  return null;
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
    return json({ error: 'Only an admin can manage admins.' }, 403);
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const action = String(body.action || '');

  if (action === 'create') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = body.password;
    const displayName = String(body.display_name || '').trim().slice(0, 120);
    const fullAccess = body.full_access === true;
    const permissions = Array.isArray(body.permissions)
      ? [...new Set(body.permissions.map(String).filter((s) => SECTIONS.includes(s)))]
      : [];

    if (!EMAIL_PATTERN.test(email)) return json({ error: 'Enter a valid email address.' }, 400);
    const badPassword = passwordProblem(password);
    if (badPassword) return json({ error: badPassword }, 400);
    if (!fullAccess && permissions.length === 0) {
      return json({ error: 'Choose at least one section.' }, 400);
    }
    // Checked before the login exists, so a refused request leaves nothing behind.
    const { data: canGrant, error: grantError } = await asCaller.rpc('admin_can_grant', {
      p_full_access: fullAccess,
      p_permissions: permissions,
    });
    if (grantError) return json({ error: grantError.message }, 500);
    if (canGrant !== true) return json({ error: 'You can only give sections you can open yourself.' }, 403);

    const created = await admin.auth.admin.createUser({
      email,
      password: password as string,
      email_confirm: true,
      user_metadata: displayName ? { full_name: displayName } : {},
      app_metadata: { admin_panel: true },
    });
    if (created.error || !created.data.user) {
      const message = created.error?.message || 'The account could not be created.';
      const exists = /already|registered|exists/i.test(message);
      return json(
        { error: exists ? 'An account with this email already exists. Use a different email.' : message },
        exists ? 409 : 500
      );
    }

    const userId = created.data.user.id;
    const { error: registerError } = await asCaller.rpc('admin_register_admin', {
      p_user_id: userId,
      p_display_name: displayName,
      p_full_access: fullAccess,
      p_permissions: permissions,
    });
    if (registerError) {
      // Do not leave a login behind that has no admin role.
      await admin.auth.admin.deleteUser(userId);
      return json({ error: registerError.message }, 400);
    }
    return json({ status: 'created', user_id: userId });
  }

  const userId = String(body.user_id || '');
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return json({ error: 'user_id is required.' }, 400);

  // Only admins the caller may manage: never the Super Admin, the caller, or a member account.
  const { data: managed, error: managedError } = await asCaller.rpc('admin_is_managed_admin', { p_user_id: userId });
  if (managedError) return json({ error: managedError.message }, 500);
  if (managed !== true) return json({ error: 'Admin not found.' }, 404);

  if (action === 'set_password') {
    const badPassword = passwordProblem(body.password);
    if (badPassword) return json({ error: badPassword }, 400);
    const { error } = await admin.auth.admin.updateUserById(userId, { password: body.password as string });
    if (error) return json({ error: error.message }, 500);
    // Sign the admin out everywhere so the old password's sessions end.
    await admin.rpc('admin_end_sessions', { p_user_id: userId }).then(() => undefined, () => undefined);
    return json({ status: 'password_set', user_id: userId });
  }

  if (action === 'delete') {
    const { error: removeError } = await asCaller.rpc('admin_remove_admin', { p_user_id: userId });
    if (removeError) return json({ error: removeError.message }, 400);

    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (!deleteError) return json({ status: 'deleted', user_id: userId });

    // Rows elsewhere (audit history, reviews) may still point at the account.
    // The role is already gone; block the login so it cannot be used again.
    const { error: banError } = await admin.auth.admin.updateUserById(userId, { ban_duration: PERMANENT_BAN });
    if (banError) return json({ error: banError.message }, 500);
    return json({ status: 'disabled', user_id: userId });
  }

  return json({ error: 'Unknown action.' }, 400);
});
