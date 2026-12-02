/**
 * Glossy app-style icons (iOS / macOS "big icon" look): a rounded tile with a
 * deep gradient, a soft top glow and rim light, and layered objects with their
 * own gradients and drop shadows. Original artwork, drawn in a 100x100 box.
 * Plain SVG strings so they work anywhere (React, emails, previews).
 */

export type AppIconId =
  | 'cgpa' | 'trackers' | 'ask' | 'opportunities' | 'cv' | 'ats' | 'cover'
  | 'alumni' | 'organizations' | 'industries' | 'roles';

const lg = (id: string, stops: Array<[number, string, number?]>, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops
    .map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`)
    .join('')}</linearGradient>`;

/** Shared gradients and filters, namespaced per icon so many icons can share a page. */
function defs(p: string, top: string, bottom: string): string {
  return `<defs>
    ${lg(`${p}bg`, [[0, top], [1, bottom]])}
    <radialGradient id="${p}glow" cx="0.5" cy="0" r="0.8"><stop offset="0" stop-color="#fff" stop-opacity="0.6"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    ${lg(`${p}rim`, [[0, '#ffffff', 0.85], [0.3, '#ffffff', 0.12], [0.75, '#000000', 0.05], [1, '#000000', 0.35]])}
    ${lg(`${p}shade`, [[0, '#000000', 0], [0.55, '#000000', 0], [1, '#000000', 0.28]])}
    ${lg(`${p}slab`, [[0, bottom], [1, '#000000']])}
    ${lg(`${p}paper`, [[0, '#ffffff'], [1, '#e6ebf1']])}
    ${lg(`${p}line`, [[0, '#cfd6df'], [1, '#b7c0cc']])}
    ${lg(`${p}metal`, [[0, '#f8fafc'], [0.5, '#cbd5e1'], [1, '#94a3b8']])}
    ${lg(`${p}gold`, [[0, '#fde68a'], [0.5, '#f5b83d'], [1, '#c98a12']])}
    <filter id="${p}sh" x="-30%" y="-30%" width="160%" height="170%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="1.5" result="b"/>
      <feOffset in="b" dy="1.7" result="bd"/><feComposite in="SourceAlpha" in2="bd" operator="out" result="topEdge"/>
      <feFlood flood-color="#fff" flood-opacity="0.85" result="w"/><feComposite in="w" in2="topEdge" operator="in" result="hl"/>
      <feOffset in="b" dy="-1.7" result="bu"/><feComposite in="SourceAlpha" in2="bu" operator="out" result="botEdge"/>
      <feFlood flood-color="#000" flood-opacity="0.3" result="k"/><feComposite in="k" in2="botEdge" operator="in" result="dk"/>
      <feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="sb"/><feOffset in="sb" dy="2.8" result="so"/>
      <feFlood flood-color="#000" flood-opacity="0.38" result="sk"/><feComposite in="sk" in2="so" operator="in" result="drop"/>
      <feMerge><feMergeNode in="drop"/><feMergeNode in="SourceGraphic"/><feMergeNode in="dk"/><feMergeNode in="hl"/></feMerge>
    </filter>
    <filter id="${p}soft" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="1.2" stdDeviation="1" flood-color="#000" flood-opacity="0.25"/></filter>
  </defs>`;
}

function tile(p: string): string {
  // A thick rounded slab (the darker base peeking out below), then the face
  // with a soft top glow, a bottom shade and a bright rim along the top edge.
  return `<rect x="4" y="6.5" width="92" height="90" rx="24" fill="url(#${p}slab)" opacity="0.9"/>
    <rect x="4" y="4" width="92" height="90" rx="24" fill="url(#${p}bg)"/>
    <rect x="4" y="4" width="92" height="90" rx="24" fill="url(#${p}glow)"/>
    <rect x="4" y="4" width="92" height="90" rx="24" fill="url(#${p}shade)"/>
    <rect x="4.7" y="4.7" width="90.6" height="88.6" rx="23.3" fill="none" stroke="url(#${p}rim)" stroke-width="1.4"/>`;
}

const ICONS: Record<AppIconId, { top: string; bottom: string; art: (p: string) => string }> = {
  cgpa: {
    top: '#8b92ff', bottom: '#3a3fb4',
    art: (p) => `<defs>${lg(`${p}b1`, [[0, '#a5b4fc'], [1, '#6366f1']])}${lg(`${p}b2`, [[0, '#7dd3fc'], [1, '#0ea5e9']])}${lg(`${p}cap`, [[0, '#334a8f'], [1, '#18234d']])}</defs>
      <g filter="url(#${p}sh)"><rect x="20" y="32" width="58" height="50" rx="9" fill="url(#${p}paper)"/></g>
      <rect x="29" y="58" width="9" height="15" rx="3" fill="url(#${p}b1)"/>
      <rect x="43" y="49" width="9" height="24" rx="3" fill="url(#${p}b2)"/>
      <rect x="57" y="40" width="9" height="33" rx="3" fill="url(#${p}gold)"/>
      <rect x="27" y="74" width="44" height="2.2" rx="1.1" fill="url(#${p}line)"/>
      <g filter="url(#${p}sh)">
        <path d="M58 30 v7 c0 4.5 22 4.5 22 0 v-7 l-11 4.5z" fill="url(#${p}cap)"/>
        <path d="M69 13 L90 22 L69 31 L48 22 Z" fill="url(#${p}cap)"/>
        <path d="M69 13 L90 22 L69 24 L48 22 Z" fill="#ffffff" opacity="0.14"/>
        <path d="M69 22 L85 25 L85 35" fill="none" stroke="url(#${p}gold)" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="85" cy="37" r="2.6" fill="url(#${p}gold)"/>
      </g>`,
  },
  trackers: {
    top: '#ffd76a', bottom: '#d97706',
    art: (p) => `<defs>${lg(`${p}board`, [[0, '#8b5a2b'], [1, '#5a3614']])}${lg(`${p}ok`, [[0, '#4ade80'], [1, '#15803d']])}</defs>
      <g filter="url(#${p}sh)"><rect x="22" y="19" width="56" height="67" rx="9" fill="url(#${p}board)"/></g>
      <rect x="22.6" y="19.6" width="54.8" height="65.8" rx="8.4" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1"/>
      <rect x="28" y="28" width="44" height="52" rx="4.5" fill="url(#${p}paper)"/>
      <g filter="url(#${p}soft)"><rect x="37" y="13" width="26" height="13" rx="4.5" fill="url(#${p}metal)"/></g>
      <circle cx="50" cy="17.5" r="2.2" fill="#64748b"/>
      ${[40, 52].map((y) => `<circle cx="37" cy="${y}" r="5" fill="url(#${p}ok)"/><path d="M34.6 ${y} l1.8 1.9 l3.4 -3.8" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><rect x="46" y="${y - 2}" width="20" height="4" rx="2" fill="url(#${p}line)"/>`).join('')}
      <circle cx="37" cy="64" r="4.3" fill="none" stroke="#c7cfd9" stroke-width="1.6"/><rect x="46" y="62" width="16" height="4" rx="2" fill="url(#${p}line)"/>`,
  },
  ask: {
    top: '#5ff0d8', bottom: '#0b6e66',
    art: (p) => `<defs>${lg(`${p}back`, [[0, '#d5fbf3'], [1, '#86e9d6']])}${lg(`${p}q`, [[0, '#14b8a6'], [1, '#0f766e']])}</defs>
      <g filter="url(#${p}sh)"><path d="M52 18 h22 a12 12 0 0 1 12 12 v6 a12 12 0 0 1 -12 12 h-2 l1 7 l-9 -7 h-12 a12 12 0 0 1 -12 -12 v-6 a12 12 0 0 1 12 -12z" fill="url(#${p}back)"/></g>
      <g filter="url(#${p}sh)"><path d="M32 33 h24 a15 15 0 0 1 15 15 v8 a15 15 0 0 1 -15 15 h-16 l-12 10 l2.5 -10.6 a15 15 0 0 1 -13.5 -14.4 v-8 a15 15 0 0 1 15 -15z" fill="url(#${p}paper)"/></g>
      <text x="44" y="63" text-anchor="middle" font-family="ui-rounded, 'SF Pro Rounded', system-ui, sans-serif" font-size="27" font-weight="900" fill="url(#${p}q)">?</text>
      <circle cx="64" cy="33" r="1.9" fill="#0f766e" opacity="0.55"/><circle cx="70" cy="33" r="1.9" fill="#0f766e" opacity="0.55"/><circle cx="76" cy="33" r="1.9" fill="#0f766e" opacity="0.55"/>`,
  },
  opportunities: {
    top: '#7fd3ff', bottom: '#075f9a',
    art: (p) => `<defs>${lg(`${p}case`, [[0, '#34579e'], [1, '#14275a']])}${lg(`${p}lid`, [[0, '#ffffff', 0.22], [1, '#ffffff', 0]])}</defs>
      <path d="M39 31 v-5 a5 5 0 0 1 5 -5 h12 a5 5 0 0 1 5 5 v5" fill="none" stroke="#14275a" stroke-width="4.2"/>
      <g filter="url(#${p}sh)"><rect x="17" y="30" width="66" height="48" rx="10" fill="url(#${p}case)"/></g>
      <rect x="17" y="30" width="66" height="20" rx="10" fill="url(#${p}lid)"/>
      <path d="M17.5 50 h65" stroke="#0b1838" stroke-opacity="0.55" stroke-width="1.4"/>
      <g filter="url(#${p}soft)"><rect x="43" y="45" width="14" height="10" rx="2.6" fill="url(#${p}gold)"/></g>
      <path d="M79 11 l2.3 6.2 l6.2 2.3 l-6.2 2.3 l-2.3 6.2 l-2.3 -6.2 l-6.2 -2.3 l6.2 -2.3z" fill="#fff8d6"/>
      <circle cx="88" cy="32" r="1.8" fill="#fff8d6" opacity="0.85"/>`,
  },
  cv: {
    top: '#ff9aab', bottom: '#b3133c',
    art: (p) => `<defs>${lg(`${p}av`, [[0, '#fb7185'], [1, '#be123c']])}${lg(`${p}pen`, [[0, '#fde047'], [1, '#e0a106']], 0, 1)}</defs>
      <g filter="url(#${p}sh)"><rect x="22" y="15" width="48" height="66" rx="7" fill="url(#${p}paper)"/></g>
      <circle cx="35" cy="30" r="7" fill="url(#${p}av)"/><circle cx="35" cy="28" r="2.6" fill="#ffe4e6"/><path d="M30.2 34.4 a5 4 0 0 1 9.6 0" fill="#ffe4e6"/>
      <rect x="46" y="25" width="17" height="3.6" rx="1.8" fill="#9aa5b4"/><rect x="46" y="32" width="12" height="3" rx="1.5" fill="url(#${p}line)"/>
      ${[46, 54, 62, 70].map((y, i) => `<rect x="29" y="${y}" width="${[34, 28, 32, 22][i]}" height="3.2" rx="1.6" fill="url(#${p}line)"/>`).join('')}
      <g filter="url(#${p}sh)" transform="rotate(-42 70 70)">
        <path d="M50 70 l8 -5 v10z" fill="#f6d2a8"/><path d="M50 70 l3 -1.9 v3.8z" fill="#334155"/>
        <rect x="58" y="65" width="24" height="10" fill="url(#${p}pen)"/><rect x="58" y="65" width="24" height="3.2" fill="#fff" opacity="0.35"/>
        <rect x="82" y="65" width="4" height="10" fill="url(#${p}metal)"/><rect x="86" y="65" width="6" height="10" rx="2.4" fill="#fb7185"/>
      </g>`,
  },
  ats: {
    top: '#d6a6ff', bottom: '#6b21a8',
    art: (p) => `<defs>
        <radialGradient id="${p}lens" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="#eaf4ff"/><stop offset="0.6" stop-color="#8ec5ff"/><stop offset="1" stop-color="#3b82f6"/></radialGradient>
        ${lg(`${p}ring`, [[0, '#fff1dc'], [1, '#e9b98a']])}${lg(`${p}ok`, [[0, '#4ade80'], [1, '#16a34a']])}</defs>
      <g filter="url(#${p}sh)"><rect x="17" y="15" width="46" height="62" rx="7" fill="url(#${p}paper)"/></g>
      ${[26, 34, 42, 50].map((y, i) => `<rect x="24" y="${y}" width="${[22, 32, 26, 18][i]}" height="3.4" rx="1.7" fill="url(#${p}line)"/>`).join('')}
      <g filter="url(#${p}sh)">
        <path d="M70 69 l13 13" stroke="url(#${p}ring)" stroke-width="9" stroke-linecap="round"/>
        <circle cx="60" cy="58" r="16" fill="url(#${p}lens)" stroke="url(#${p}ring)" stroke-width="5.5"/>
      </g>
      <path d="M53.5 58.5 l4.4 4.4 l8.6 -9" fill="none" stroke="url(#${p}ok)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="54" cy="50" rx="6" ry="3.2" fill="#fff" opacity="0.6" transform="rotate(-30 54 50)"/>`,
  },
  cover: {
    top: '#52e08b', bottom: '#11663c',
    art: (p) => `<defs>${lg(`${p}cream`, [[0, '#fffdf4'], [1, '#efe4c4']])}${lg(`${p}spine`, [[0, '#1d7a48'], [1, '#0b3d22']], 1, 0)}${lg(`${p}rib`, [[0, '#f87171'], [1, '#b91c1c']])}</defs>
      <g filter="url(#${p}sh)"><rect x="29" y="19" width="48" height="66" rx="5" fill="#ffffff" opacity="0.9"/></g>
      <g filter="url(#${p}sh)"><rect x="23" y="15" width="48" height="66" rx="5" fill="url(#${p}cream)"/></g>
      <rect x="23" y="15" width="9" height="66" rx="4" fill="url(#${p}spine)"/>
      <circle cx="51.5" cy="38" r="9.5" fill="url(#${p}gold)"/><circle cx="51.5" cy="38" r="6" fill="none" stroke="#fff7d6" stroke-width="1.3"/><circle cx="51.5" cy="38" r="2.4" fill="#fff7d6"/>
      <rect x="40" y="55" width="23" height="3.4" rx="1.7" fill="#1d7a48"/><rect x="43" y="62" width="17" height="2.8" rx="1.4" fill="#9aa5b4"/>
      <g filter="url(#${p}soft)"><path d="M61 13 h8 v22 l-4 -4 l-4 4z" fill="url(#${p}rib)"/></g>`,
  },
  alumni: {
    top: '#45e3a8', bottom: '#06704f',
    art: (p) => `<defs>${lg(`${p}back`, [[0, '#c8f7e5'], [1, '#7fd8b6']])}${lg(`${p}cap`, [[0, '#2c3e66'], [1, '#141d36']])}</defs>
      <g filter="url(#${p}sh)"><circle cx="66" cy="38" r="10" fill="url(#${p}back)"/><path d="M48 76 c0 -16 8 -24 18 -24 s18 8 18 24z" fill="url(#${p}back)"/></g>
      <g filter="url(#${p}sh)"><circle cx="42" cy="46" r="12" fill="url(#${p}paper)"/><path d="M18 84 c0 -18 10 -27 24 -27 s24 9 24 27z" fill="url(#${p}paper)"/></g>
      <g filter="url(#${p}soft)">
        <path d="M33 36 v5 c0 3.4 18 3.4 18 0 v-5 l-9 3.6z" fill="url(#${p}cap)"/>
        <path d="M42 25 L59 32 L42 39 L25 32 Z" fill="url(#${p}cap)"/>
        <path d="M42 32 L55 34.5 L55 42" fill="none" stroke="url(#${p}gold)" stroke-width="1.6" stroke-linecap="round"/><circle cx="55" cy="43.6" r="2" fill="url(#${p}gold)"/>
      </g>`,
  },
  organizations: {
    top: '#8ec5ff', bottom: '#1d4ed8',
    art: (p) => `<defs>${lg(`${p}glass`, [[0, '#e8f3ff'], [1, '#a9cdf5']])}${lg(`${p}win`, [[0, '#2f5ea8'], [1, '#1b3a73']])}</defs>
      <g filter="url(#${p}sh)"><rect x="56" y="38" width="26" height="46" rx="4" fill="url(#${p}paper)"/></g>
      ${[46, 56, 66].map((y) => `<rect x="61" y="${y}" width="6" height="6" rx="1.2" fill="#93a8c6"/><rect x="71" y="${y}" width="6" height="6" rx="1.2" fill="#93a8c6"/>`).join('')}
      <g filter="url(#${p}sh)"><rect x="22" y="16" width="38" height="68" rx="5" fill="url(#${p}glass)"/></g>
      <rect x="22" y="16" width="38" height="8" rx="4" fill="#ffffff" opacity="0.5"/>
      ${[28, 38, 48, 58].map((y) => [29, 38, 47].map((x) => `<rect x="${x}" y="${y}" width="6" height="6" rx="1.2" fill="url(#${p}win)"/>`).join('')).join('')}
      <rect x="35" y="70" width="12" height="14" rx="2" fill="url(#${p}win)"/>
      <rect x="16" y="83" width="70" height="3" rx="1.5" fill="#0b2a6b" opacity="0.45"/>`,
  },
  industries: {
    top: '#c4a8ff', bottom: '#5b21b6',
    art: (p) => `<defs>${lg(`${p}win`, [[0, '#8b5cf6'], [1, '#5b21b6']])}${lg(`${p}chim`, [[0, '#e2e8f0'], [1, '#94a3b8']], 1, 0)}</defs>
      <circle cx="74" cy="20" r="5" fill="#fff" opacity="0.55"/><circle cx="82" cy="14" r="3.6" fill="#fff" opacity="0.4"/>
      <g filter="url(#${p}sh)"><rect x="68" y="26" width="10" height="30" rx="2" fill="url(#${p}chim)"/></g>
      <g filter="url(#${p}sh)"><path d="M16 82 V46 L32 36 V46 L48 36 V46 L64 36 V48 H84 V82 Z" fill="url(#${p}paper)"/></g>
      ${[24, 40, 56, 72].map((x) => `<rect x="${x}" y="56" width="8" height="8" rx="1.6" fill="url(#${p}win)"/>`).join('')}
      <rect x="16" y="70" width="68" height="2" fill="#cdd5df"/>
      <g filter="url(#${p}soft)" transform="translate(30 76)"><circle r="8.5" fill="url(#${p}gold)"/><circle r="3.2" fill="#fff4cc"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="-2" y="-11.5" width="4" height="4.5" rx="1" fill="url(#${p}gold)" transform="rotate(${a})"/>`).join('')}</g>`,
  },
  roles: {
    top: '#5ff0d8', bottom: '#0b6e66',
    art: (p) => `<defs>${lg(`${p}strap`, [[0, '#1f3b7a'], [1, '#13285a']])}${lg(`${p}band`, [[0, '#2dd4bf'], [1, '#0f766e']])}${lg(`${p}av`, [[0, '#99f6e4'], [1, '#14b8a6']])}</defs>
      <path d="M38 9 L46 28 M62 9 L54 28" stroke="url(#${p}strap)" stroke-width="7" stroke-linecap="round"/>
      <g filter="url(#${p}soft)"><rect x="43" y="24" width="14" height="10" rx="3" fill="url(#${p}metal)"/></g>
      <g filter="url(#${p}sh)"><rect x="25" y="30" width="50" height="56" rx="8" fill="url(#${p}paper)"/></g>
      <path d="M25 38 a8 8 0 0 1 8 -8 h34 a8 8 0 0 1 8 8 v4 h-50z" fill="url(#${p}band)"/>
      <rect x="44" y="33" width="12" height="3" rx="1.5" fill="#ffffff" opacity="0.8"/>
      <circle cx="50" cy="56" r="9" fill="url(#${p}av)"/><circle cx="50" cy="53.5" r="3.4" fill="#f0fdfa"/><path d="M43.8 61.5 a6.4 5 0 0 1 12.4 0" fill="#f0fdfa"/>
      <rect x="35" y="70" width="30" height="3.4" rx="1.7" fill="#9aa5b4"/><rect x="40" y="77" width="20" height="2.8" rx="1.4" fill="url(#${p}line)"/>`,
  },
};

let seq = 0;

/** Full SVG markup for an icon. Each call gets its own id prefix. */
export function appIconSvg(id: AppIconId, title?: string): string {
  const icon = ICONS[id];
  const p = `ai${id}${++seq}-`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" ${title ? `role="img" aria-label="${title}"` : 'aria-hidden="true"'}>${defs(p, icon.top, icon.bottom)}${tile(p)}${icon.art(p)}</svg>`;
}

export const APP_ICON_IDS = Object.keys(ICONS) as AppIconId[];
