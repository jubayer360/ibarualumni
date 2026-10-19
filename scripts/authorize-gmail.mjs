// One-time Gmail authorization for the approval email sender.
//
//   node scripts/authorize-gmail.mjs /path/to/client_secret_....json
//
// Opens Google sign-in, asks for permission to send mail as the directory's
// Gmail account, then stores the OAuth client and refresh token in Supabase
// Vault (read by public.get_gmail_credentials()). Nothing secret is printed or
// written to disk. Needs DATABASE_URL in .env.db and
// http://localhost:53682/oauth2callback as an authorized redirect URI on the
// OAuth client. Run again to replace the stored token.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import pg from 'pg';

const SENDER = 'alumni.iba.ru@gmail.com';
const PORT = 53682;
const REDIRECT_URI = `http://localhost:${PORT}/oauth2callback`;
const SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/gmail.send'];

const secretPath = process.argv[2];
if (!secretPath) {
  console.error('Usage: node scripts/authorize-gmail.mjs /path/to/client_secret.json');
  process.exit(1);
}
const client = JSON.parse(readFileSync(secretPath, 'utf8'));
const { client_id: clientId, client_secret: clientSecret } = client.web || client.installed || {};
if (!clientId || !clientSecret) throw new Error('No client_id/client_secret in that JSON file.');

const envDb = readFileSync(new URL('../.env.db', import.meta.url), 'utf8');
const databaseUrl = envDb.match(/DATABASE_URL\s*=\s*"?([^"\n]+)"?/)?.[1]?.replace(/[?&]sslmode=[^&]*/, '');
if (!databaseUrl) throw new Error('DATABASE_URL not found in .env.db');

const state = randomBytes(16).toString('hex');
const authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
  client_id: clientId,
  redirect_uri: REDIRECT_URI,
  response_type: 'code',
  scope: SCOPES.join(' '),
  access_type: 'offline',
  prompt: 'select_account consent',
  login_hint: SENDER,
  state,
});

async function storeInVault(values) {
  const db = new pg.Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
  await db.connect();
  try {
    await db.query('begin');
    for (const [name, value] of Object.entries(values)) {
      const existing = await db.query('select id from vault.secrets where name = $1', [name]);
      if (existing.rows.length) {
        await db.query('select vault.update_secret($1, $2)', [existing.rows[0].id, value]);
      } else {
        await db.query('select vault.create_secret($1, $2)', [value, name]);
      }
    }
    await db.query('commit');
  } catch (error) {
    await db.query('rollback');
    throw error;
  } finally {
    await db.end();
  }
}

function page(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><meta charset="utf-8"><title>Gmail authorization</title><body style="font-family:system-ui;padding:40px;max-width:560px"><p>${message}</p></body>`);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname !== '/oauth2callback') return page(res, 404, 'Not found.');
  try {
    if (url.searchParams.get('state') !== state) throw new Error('State mismatch; start again.');
    const oauthError = url.searchParams.get('error');
    if (oauthError) throw new Error(`Google returned: ${oauthError}`);

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: url.searchParams.get('code') || '',
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    });
    const token = await tokenResponse.json();
    if (!tokenResponse.ok) throw new Error(`Token exchange failed: ${token.error_description || token.error}`);
    if (!token.refresh_token) throw new Error('Google did not return a refresh token. Remove the app at myaccount.google.com/permissions and run again.');
    if (!String(token.scope || '').includes('gmail.send')) throw new Error('The Gmail send permission was not granted. Run again and tick it.');

    const claims = JSON.parse(Buffer.from(token.id_token.split('.')[1], 'base64url').toString('utf8'));
    if (String(claims.email).toLowerCase() !== SENDER) {
      throw new Error(`Signed in as ${claims.email}. Run again and choose ${SENDER}.`);
    }

    await storeInVault({
      gmail_client_id: clientId,
      gmail_client_secret: clientSecret,
      gmail_refresh_token: token.refresh_token,
      gmail_sender: SENDER,
    });
    page(res, 200, `Done. Approval emails will be sent from <b>${SENDER}</b>. You can close this tab.`);
    console.log(`Authorized ${SENDER}; credentials stored in Supabase Vault.`);
    server.close();
  } catch (error) {
    page(res, 400, `Authorization failed: ${error.message}`);
    console.error('Authorization failed:', error.message);
    server.close();
    process.exitCode = 1;
  }
});

server.listen(PORT, () => {
  console.log(`Opening Google sign-in. If no browser opens, visit:\n${authUrl}\n`);
  execFile('open', [authUrl], () => {});
});
