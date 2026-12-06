import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutGrid, X } from 'lucide-react';
import { TOOLS, ToolIdentity } from './toolIdentity';
import { pathForRoute } from '../../lib/router';
import { AppIcon } from '../icons/AppIcon';

/**
 * Members' Tools launcher. A floating Tools button (Material "speed dial"
 * placement: bottom right, always in thumb reach) opens a radial menu: the
 * seven tools fan out evenly around a central close button, each in its own
 * color, like the classic radial menus in Path and game hotbars. Built for
 * phones first:
 *   - a full circle, not a quarter arc, so seven 56 px targets never overlap;
 *   - labels sit under every bubble (icons alone are ambiguous);
 *   - Esc, the backdrop and the centre button close it; arrow keys move
 *     between tools and Enter opens one; focus returns to the trigger;
 *   - reduced-motion users get an instant open; very small screens get a
 *     simple grid instead of the ring.
 * Anything can open it with `openToolsLauncher()`.
 */

const OPEN_EVENT = 'iba-open-tools';

export function openToolsLauncher() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

interface Props {
  onNavigate: (tab: string, param?: string) => void;
  /** Show the floating button (hidden on pages that have their own tool bar). */
  showFab: boolean;
}

export const ToolsLauncher: React.FC<Props> = ({ onNavigate, showFab }) => {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false); // drives the fan-out animation
  const [radius, setRadius] = useState(130);
  const [compact, setCompact] = useState(false);
  // Tuck the floating button away while the footer is on screen, so it never covers the footer links.
  const [footerVisible, setFooterVisible] = useState(false);
  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setFooterVisible(e.isIntersecting), { rootMargin: '0px 0px -40px 0px' });
    io.observe(footer);
    return () => io.disconnect();
  }, [showFab]);
  const fabRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const returnFocus = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setShown(false);
    setTimeout(() => setOpen(false), 160);
    setTimeout(() => (returnFocus.current || fabRef.current)?.focus(), 170);
  }, []);

  const launch = useCallback(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    const w = window.innerWidth;
    const h = window.innerHeight;
    setCompact(w < 330 || h < 480);
    // Ring fits the smaller side with room for labels.
    setRadius(Math.max(104, Math.min(150, Math.min(w, h) / 2 - 64)));
    setOpen(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
  }, []);

  useEffect(() => {
    window.addEventListener(OPEN_EVENT, launch);
    return () => window.removeEventListener(OPEN_EVENT, launch);
  }, [launch]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setTimeout(() => itemRefs.current[0]?.focus(), 60);
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    const idx = itemRefs.current.findIndex((el) => el === document.activeElement);
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (step) {
      e.preventDefault();
      const next = ((idx < 0 ? 0 : idx + step) + TOOLS.length) % TOOLS.length;
      itemRefs.current[next]?.focus();
    }
  };

  const go = (t: ToolIdentity) => (e: React.MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setShown(false);
    setOpen(false);
    onNavigate('tools', t.id);
  };

  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const ease = reduced ? 'none' : 'transform 260ms cubic-bezier(.2,.9,.3,1.2), opacity 180ms ease';

  return (
    <>
      {showFab && !open && !footerVisible && (
        <button
          ref={fabRef}
          type="button"
          onClick={launch}
          aria-haspopup="menu"
          aria-label="Open member tools"
          className="fixed z-40 right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:right-6 sm:bottom-6 hidden md:inline-flex items-center gap-1.5 rounded-full bg-[#157F4A] hover:bg-[#11663C] pl-3.5 pr-4 h-12 sm:h-14 sm:pl-4 sm:pr-5 sm:gap-2 text-sm font-bold text-white shadow-[0_12px_32px_-8px_rgba(21,127,74,0.7)] ring-1 ring-white/15 cursor-pointer transition-transform active:scale-95"
        >
          <LayoutGrid className="w-5 h-5" aria-hidden="true" />
          Tools
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Member tools"
          onKeyDown={onKeyDown}
        >
          <button
            type="button"
            aria-label="Close tools"
            tabIndex={-1}
            onClick={close}
            className="absolute inset-0 bg-[#060708]/80 backdrop-blur-md cursor-default"
            style={{ opacity: shown ? 1 : 0, transition: reduced ? 'none' : 'opacity 180ms ease' }}
          />

          {compact ? (
            <div role="menu" className="relative w-[min(92vw,22rem)] grid grid-cols-2 gap-2 p-3 rounded-2xl bg-[#0d0f10] border border-white/10">
              {TOOLS.map((t, i) => (
                <a
                  key={t.id}
                  ref={(el) => { itemRefs.current[i] = el; }}
                  role="menuitem"
                  href={pathForRoute('tools', t.id)}
                  onClick={go(t)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-3 text-xs font-semibold text-white focus:outline-none focus-visible:ring-2"
                  style={{ background: `${t.accent}1f` }}
                >
                  <AppIcon id={t.id} className="block w-7 h-7" />
                  {t.label}
                </a>
              ))}
              <button type="button" onClick={close} className="col-span-2 mt-1 rounded-xl border border-white/10 py-2.5 text-xs font-semibold text-slate-300">Close</button>
            </div>
          ) : (
            <div role="menu" className="relative" style={{ width: radius * 2 + 120, height: radius * 2 + 130 }}>
              {/* Faint guide ring */}
              <span
                aria-hidden="true"
                className="absolute rounded-full border border-white/10"
                style={{
                  left: '50%', top: '50%', width: radius * 2, height: radius * 2,
                  transform: `translate(-50%, -50%) scale(${shown ? 1 : 0.4})`, opacity: shown ? 1 : 0, transition: ease,
                }}
              />

              {TOOLS.map((t, i) => {
                // Start at 12 o'clock and go clockwise.
                const angle = (-90 + (360 / TOOLS.length) * i) * (Math.PI / 180);
                const x = Math.cos(angle) * radius;
                const y = Math.sin(angle) * radius;
                return (
                  <a
                    key={t.id}
                    ref={(el) => { itemRefs.current[i] = el; }}
                    role="menuitem"
                    href={pathForRoute('tools', t.id)}
                    onClick={go(t)}
                    className="group absolute left-1/2 top-1/2 flex flex-col items-center gap-1.5 w-24 -ml-12 -mt-[30px] focus:outline-none"
                    style={{
                      transform: shown ? `translate(${x}px, ${y}px) scale(1)` : 'translate(0, 0) scale(0.3)',
                      opacity: shown ? 1 : 0,
                      transition: ease,
                      transitionDelay: reduced ? '0ms' : `${i * 28}ms`,
                    }}
                  >
                    <span className="block transition-transform group-hover:scale-110 group-focus-visible:scale-110 rounded-[22%] group-focus-visible:ring-4 group-focus-visible:ring-white/40">
                      <AppIcon id={t.id} className="block w-[60px] h-[60px]" />
                    </span>
                    <span className="text-[11px] font-bold leading-tight text-center text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">{t.label}</span>
                  </a>
                );
              })}

              {/* Centre: close button that doubles as the hub */}
              <button
                type="button"
                onClick={close}
                aria-label="Close tools"
                className="absolute left-1/2 top-1/2 w-20 h-20 rounded-full bg-[#157F4A] text-white flex flex-col items-center justify-center gap-0.5 ring-4 ring-[#157F4A]/25 shadow-[0_12px_40px_-8px_rgba(21,127,74,0.8)] cursor-pointer"
                style={{ transform: `translate(-50%, -50%) rotate(${shown ? 0 : -90}deg)`, transition: ease }}
              >
                <X className="w-6 h-6" aria-hidden="true" />
                <span className="text-[10px] font-bold uppercase tracking-[0.12em]">Tools</span>
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
};
