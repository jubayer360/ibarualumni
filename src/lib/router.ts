/**
 * Path-based routing for the public site. The URL is the source of truth for
 * which view is shown, so every view can be bookmarked, shared, and reached
 * with the browser back/forward buttons.
 */

export type AppTab =
  | 'home'
  | 'directory'
  | 'alumni'
  | 'companies'
  | 'batches'
  | 'roles'
  | 'analytics'
  | 'guidebook'
  | 'login'
  | 'alumni_link'
  | 'claim'
  | 'update_profile'
  | 'privacy'
  | 'tools'
  | 'admin'
  | 'admin_panel';

export interface AppRoute {
  tab: AppTab;
  /**
   * Public profile ID, slug, batch code, or directory search text, depending on the tab.
   * For the guidebook it is the sub-path: '', 'campus-ambassador', 'resources' or 'internships/<id>'.
   */
  param: string;
}

export const SUPERADMIN_PATH = '/superadmin';
/** Panel for admins the Super Admin created, with the sections they were given. */
export const ADMIN_PATH = '/admin';

/** True inside /superadmin or /admin. */
export function isAdminAreaPath(pathname: string): boolean {
  const head = pathname.split('/').filter(Boolean)[0]?.toLowerCase() ?? '';
  return head === SUPERADMIN_PATH.slice(1) || head === ADMIN_PATH.slice(1);
}

/** Top-level path for each tab. Tabs with a param append `/<param>`, except the directory, which uses `?q=`. */
const TAB_PATHS: Record<AppTab, string> = {
  home: '/',
  directory: '/alumni',
  // A profile is /profile/<public_uid>; /profile alone is the signed-in member's editor.
  alumni: '/profile',
  companies: '/companies',
  batches: '/batches',
  roles: '/roles',
  analytics: '/analytics',
  guidebook: '/guidebook',
  login: '/login',
  alumni_link: '/join',
  claim: '/signup',
  update_profile: '/profile',
  privacy: '/privacy',
  // Member tools: /tools, /tools/<tool>
  tools: '/tools',
  admin: SUPERADMIN_PATH,
  admin_panel: ADMIN_PATH,
};

/** Old or alternative spellings that should land on a canonical path. */
const PATH_ALIASES: Record<string, AppTab> = {
  directory: 'directory',
  directories: 'directory',
  company: 'companies',
  batch: 'batches',
  role: 'roles',
  claim: 'claim',
  'sign-in': 'login',
  signin: 'login',
  'privacy-policy': 'privacy',
  guide: 'guidebook',
  knowledge: 'guidebook',
  internships: 'guidebook',
  tool: 'tools',
};

/** Guidebook sub-paths, so /guidebook/<section> and /guidebook/internships/<id> resolve. */
function guidebookParam(segments: string[]): string {
  const [section, id] = segments.map((s) => safeDecode(s).toLowerCase());
  if (section === 'campus-ambassador' || section === 'resources') return section;
  if (section === 'internships' && id && /^[a-z0-9-]+$/.test(id)) return `internships/${id}`;
  return '';
}

const SEGMENT_TO_TAB: Record<string, AppTab> = Object.fromEntries(
  (Object.entries(TAB_PATHS) as Array<[AppTab, string]>)
    .filter(([tab]) => tab !== 'home' && tab !== 'alumni')
    .map(([tab, path]) => [path.slice(1), tab])
);

export function pathForRoute(tab: AppTab, param = ''): string {
  const base = TAB_PATHS[tab];
  const value = param.trim();
  if (!value) return base;
  if (tab === 'directory') return `${base}?q=${encodeURIComponent(value)}`;
  if (tab === 'guidebook') return `${base}/${value.split('/').map(encodeURIComponent).join('/')}`;
  if (tab === 'tools') return `${base}/${encodeURIComponent(value)}`;
  if (tab === 'alumni' || tab === 'companies' || tab === 'batches' || tab === 'roles') {
    return `${base}/${encodeURIComponent(value)}`;
  }
  return base;
}

/** Tabs that keep their param in the route state. */
export function tabHasParam(tab: AppTab): boolean {
  return tab === 'directory' || tab === 'tools' || tab === 'alumni' || tab === 'companies' || tab === 'batches' || tab === 'roles' || tab === 'guidebook';
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseLocation(loc: Pick<Location, 'pathname' | 'search'> = window.location): AppRoute {
  const segments = loc.pathname.split('/').filter(Boolean);
  if (segments.length === 0) return { tab: 'home', param: '' };

  const head = segments[0].toLowerCase();
  const tab = SEGMENT_TO_TAB[head] ?? PATH_ALIASES[head];
  if (!tab) return { tab: 'home', param: '' };

  if (tab === 'directory') {
    // Old /directories and /directory links land on /alumni; old /directories/<student_id> profile links are retired and fall back to the list.
    if (segments[1]) return { tab, param: '' };
    const query = new URLSearchParams(loc.search).get('q') ?? '';
    return { tab, param: query };
  }
  if (tab === 'update_profile') {
    // /profile/<public_uid> is a public profile; /profile is the member's own editor.
    return segments[1] ? { tab: 'alumni', param: safeDecode(segments[1]).toLowerCase() } : { tab, param: '' };
  }
  if (tab === 'guidebook') {
    // Old /internships/<id> and /knowledge/internships/<id> links keep working.
    const rest = head === 'internships' ? segments : segments.slice(1);
    return { tab, param: guidebookParam(rest) };
  }
  if (tab === 'tools') {
    const tool = segments[1] ? safeDecode(segments[1]).toLowerCase() : '';
    return { tab, param: /^[a-z-]+$/.test(tool) ? tool : '' };
  }
  if (tab === 'companies' || tab === 'batches' || tab === 'roles') {
    return { tab, param: segments[1] ? safeDecode(segments[1]) : '' };
  }
  return { tab, param: '' };
}

/** The canonical URL for the current location, or null if it is already canonical. */
export function canonicalPath(loc: Pick<Location, 'pathname' | 'search'> = window.location): string | null {
  const route = parseLocation(loc);
  // The admin areas own everything under /superadmin and /admin.
  if (route.tab === 'admin' || route.tab === 'admin_panel') return null;
  const target = pathForRoute(route.tab, route.param);
  return target === `${loc.pathname}${loc.search}` ? null : target;
}

/**
 * Props for an `<a>` that navigates in-app on a plain click but still behaves
 * like a normal link for ctrl/cmd/shift/middle clicks and "copy link".
 */
export function linkProps(tab: AppTab, onNavigate: (tab: AppTab, param?: string) => void, param = '') {
  return {
    href: pathForRoute(tab, param),
    onClick: (event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; preventDefault: () => void }) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onNavigate(tab, param);
    },
  };
}
