/**
 * Serves /profile/<public_uid> with Open Graph tags for that profile, so link
 * previews (WhatsApp, Facebook, LinkedIn, X) show the person instead of the
 * site defaults. The page itself is the normal SPA index.html.
 *
 * - og:title: the person's name
 * - og:description: their short bio (site description when there is none)
 * - og:image: their profile photo; without one, index.html's own og:image is
 *   left untouched, so a change to the site image applies here too.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Public client values, the same ones the browser bundle ships (src/lib/supabase.ts).
const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || 'https://hstjsaktlmvhwiqbirgh.supabase.co').replace(/\/$/, '');
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  || process.env.VITE_SUPABASE_ANON_KEY
  || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhzdGpzYWt0bG12aHdpcWJpcmdoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE2MDE3MDIsImV4cCI6MjEwNzE3NzcwMn0.cfG7adVP7p_WXfxu7bbpV9-8-rbcXVwIpMYJX6rgaBk';
const SITE_NAME = 'IBA RU Alliance';
const UID_PATTERN = /^[a-z0-9]{4}$/;
const MAX_DESCRIPTION = 200;

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function shorten(text) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= MAX_DESCRIPTION) return clean;
  return `${clean.slice(0, MAX_DESCRIPTION - 1).replace(/\s+\S*$/, '')}…`;
}

function photoUrl(photoPath) {
  if (!photoPath) return '';
  if (/^https?:\/\//.test(photoPath)) return photoPath;
  if (photoPath.startsWith('data:')) return '';
  const objectPath = photoPath.split('/').map(encodeURIComponent).join('/');
  return `${SUPABASE_URL}/storage/v1/object/public/profile-photos/${objectPath}`;
}

async function loadIndexHtml(origin) {
  try {
    return await readFile(path.join(process.cwd(), 'dist', 'index.html'), 'utf8');
  } catch {
    const response = await fetch(`${origin}/index.html`);
    if (!response.ok) throw new Error(`index.html: ${response.status}`);
    return response.text();
  }
}

async function loadCard(uid) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_profile_card`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_uid: uid }),
  });
  if (!response.ok) return null;
  const card = await response.json();
  return card && card.found ? card : null;
}

/** Replaces the content of a <meta> tag, or adds the tag before </head>. */
function setMeta(html, attr, key, content) {
  const tag = `<meta ${attr}="${key}" content="${escapeAttr(content)}" />`;
  const pattern = new RegExp(`<meta\\s+${attr}=["']${key.replace(/[.:]/g, '\\$&')}["'][^>]*>`, 'i');
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

function withProfileMeta(html, card, pageUrl) {
  const name = String(card.name || '').trim() || SITE_NAME;
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(`${name} · ${SITE_NAME}`)}</title>`);
  out = setMeta(out, 'property', 'og:title', name);
  out = setMeta(out, 'name', 'twitter:title', name);
  out = setMeta(out, 'property', 'og:type', 'profile');
  out = setMeta(out, 'property', 'og:url', pageUrl);

  if (card.bio) {
    const description = shorten(card.bio);
    out = setMeta(out, 'name', 'description', description);
    out = setMeta(out, 'property', 'og:description', description);
    out = setMeta(out, 'name', 'twitter:description', description);
  }

  const image = photoUrl(card.photo_path);
  if (image) {
    out = setMeta(out, 'property', 'og:image', image);
    out = setMeta(out, 'property', 'og:image:alt', name);
    // The site cover's size and type tags don't describe a profile photo.
    out = out.replace(/\s*<meta\s+property=["']og:image:(?:type|width|height)["'][^>]*>/gi, '');
    out = setMeta(out, 'name', 'twitter:image', image);
    // A portrait photo reads better as a square summary card than a cropped banner.
    out = setMeta(out, 'name', 'twitter:card', 'summary');
  }
  return out;
}

export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const origin = `${proto}://${host}`;
  const uid = String(req.query.uid || '').trim().toLowerCase();

  let html;
  try {
    html = await loadIndexHtml(origin);
  } catch {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('The page could not be loaded. Please try again.');
    return;
  }

  if (UID_PATTERN.test(uid)) {
    try {
      const card = await loadCard(uid);
      if (card) html = withProfileMeta(html, card, `${origin}/profile/${uid}`);
    } catch {
      // Fall back to the site defaults; the app still renders the profile.
    }
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
  res.end(html);
}
