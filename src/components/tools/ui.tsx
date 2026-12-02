import React from 'react';

/** Shared bits for the member tools, in the site's existing dark/glass style. */

// 16px text on phones stops iOS from zooming into a focused field.
export const inputCls =
  'mt-1 w-full bg-slate-900 border border-slate-800 focus:border-brand-500/60 focus:outline-none rounded-lg px-3 py-2 text-base sm:text-sm text-white placeholder:text-slate-500';

export const smallBtn =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const greenBtn = `${smallBtn} bg-[#157F4A] hover:bg-[#11663C] text-white`;
export const ghostBtn = `${smallBtn} bg-white/5 border border-white/15 hover:bg-white/10 text-white`;
export const dangerBtn = `${smallBtn} text-red-400 hover:bg-red-500/10`;

export const Field: React.FC<{ label: string; hint?: string; className?: string; children: React.ReactNode }> = ({ label, hint, className = '', children }) => (
  <label className={`block text-xs font-semibold text-slate-300 ${className}`}>
    {label}
    {children}
    {hint && <span className="mt-1 block text-[11px] font-normal text-slate-500">{hint}</span>}
  </label>
);

export const Panel: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <section className={`glass-panel rounded-2xl p-4 sm:p-6 ${className}`}>{children}</section>
);

export const SectionTitle: React.FC<{ children: React.ReactNode; action?: React.ReactNode }> = ({ children, action }) => (
  <div className="mb-4 flex items-center justify-between gap-3">
    <h2 className="text-base sm:text-lg font-bold text-white">{children}</h2>
    {action}
  </div>
);

export const Notice: React.FC<{ tone?: 'info' | 'error' | 'success'; children: React.ReactNode }> = ({ tone = 'info', children }) => {
  const toneCls =
    tone === 'error'
      ? 'border-red-500/30 bg-red-500/10 text-red-200'
      : tone === 'success'
        ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
        : 'border-white/10 bg-white/[0.04] text-slate-300';
  return <div className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${toneCls}`}>{children}</div>;
};

export const EmptyState: React.FC<{ title: string; body?: string; action?: React.ReactNode }> = ({ title, body, action }) => (
  <div className="glass-panel rounded-2xl p-8 text-center">
    <p className="text-base font-bold text-white">{title}</p>
    {body && <p className="text-xs sm:text-sm text-slate-400 mt-1">{body}</p>}
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const Avatar: React.FC<{ name: string; src?: string; size?: number }> = ({ name, src, size = 40 }) => (
  <div
    className="rounded-full overflow-hidden bg-slate-800 border border-brand-500/40 flex items-center justify-center text-sm font-bold text-white shrink-0"
    style={{ width: size, height: size }}
  >
    {src ? <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" /> : (name || '?').charAt(0)}
  </div>
);

export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Prints one block of HTML in a hidden frame, so the browser's print dialog
 * can save it as a PDF without the site's dark page around it.
 */
export function printHtml(title: string, bodyHtml: string, css: string) {
  const docHtml = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title><style>${css}</style></head><body>${bodyHtml}</body></html>`;

  // Phones and tablets often ignore print() inside a hidden frame (or print
  // the whole site), so there the page opens in its own tab and prints there.
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  if (touch) {
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(docHtml.replace('</body>', '<script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script></body>'));
      win.document.close();
      return;
    }
  }

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) return;
  doc.open();
  doc.write(docHtml);
  doc.close();
  const run = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1500);
  };
  // Give web fonts and images a moment to load.
  setTimeout(run, 350);
}

/**
 * The tool's main actions, pinned to the bottom of the screen while the member
 * scrolls through a long form, so Download is always one tap away.
 */
export const StickyActions: React.FC<{ children: React.ReactNode; note?: React.ReactNode }> = ({ children, note }) => (
  <div className="sticky bottom-3 z-30 mt-4">
    <div className="rounded-2xl border border-white/10 bg-[#0d0f10]/95 backdrop-blur-md px-3 py-2.5 flex flex-wrap items-center gap-2 shadow-xl shadow-black/50">
      {children}
      {note && <span className="ml-auto text-[11px] text-slate-400">{note}</span>}
    </div>
  </div>
);

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
