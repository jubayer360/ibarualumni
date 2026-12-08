/**
 * Usage counting for the admin Analytics section (migration 053).
 *
 * Sends only what happened (a visit, a page, a tool opened, a tool action),
 * the kind of device, and whether it runs as the installed app. Never names,
 * CV text, job posts or anything typed. Logged-in members are counted by their
 * session; logged-out visitors by a random id this browser makes for itself.
 * Fire and forget: a failed call never affects the page.
 */
import { getSupabase } from './supabase';
import { getStudentSession } from './session';
import { isStandalone } from './app-shell';

type UsageEvent = 'open' | 'page' | 'tool' | 'action' | 'install';

const VISITOR_KEY = 'iba_visitor_id';
const OPENED_KEY = 'iba_visit_counted';

function visitorId(): string | null {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

function device(): 'phone' | 'tablet' | 'desktop' {
  const w = window.innerWidth;
  const coarse = !!window.matchMedia?.('(pointer: coarse)').matches;
  if (w < 768) return 'phone';
  if (coarse && w < 1280) return 'tablet';
  return 'desktop';
}

/** Admin pages and local development are never counted. */
function counting(): boolean {
  if (typeof window === 'undefined') return false;
  if (/^\/(superadmin|admin)(\/|$)/.test(window.location.pathname)) return false;
  return !/^(localhost|127\.)/.test(window.location.hostname) || localStorage.getItem('iba_count_local') === '1';
}

export function trackUsage(event: UsageEvent, name = ''): void {
  try {
    if (!counting()) return;
    const client = getSupabase();
    if (!client) return;
    const token = getStudentSession()?.token || null;
    void client
      .rpc('usage_track', {
        p_token: token,
        p_visitor: token ? null : visitorId(),
        p_event: event,
        p_name: name.toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40),
        p_device: device(),
        p_app: isStandalone(),
      })
      .then(() => undefined, () => undefined);
  } catch {
    // Counting must never break the page.
  }
}

/** Counts a visit once per browser tab. */
export function trackVisit(): void {
  try {
    if (sessionStorage.getItem(OPENED_KEY)) return;
    sessionStorage.setItem(OPENED_KEY, '1');
  } catch {
    // Private mode: count it anyway.
  }
  trackUsage('open');
}

/** A page view, or a tool opened when the page is a member tool. */
export function trackRoute(tab: string, param: string): void {
  if (tab === 'tools' && param) trackUsage('tool', param);
  else trackUsage('page', tab || 'home');
}

if (typeof window !== 'undefined') {
  window.addEventListener('appinstalled', () => trackUsage('install'));
}
