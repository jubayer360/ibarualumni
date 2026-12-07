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

const FAB_KEY = 'iba_tools_fab_dock_v1';
type FabDock = { side: 'left' | 'right'; y: number };
function readDock(): FabDock | null {
  try {
    const v = JSON.parse(localStorage.getItem(FAB_KEY) || 'null');
    if (v && (v.side === 'left' || v.side === 'right') && typeof v.y === 'number' && v.y >= 0 && v.y <= 1) return v;
  } catch { /* ignore */ }
  return null;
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

  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Draggable button, like the iPhone AssistiveTouch circle: drag it anywhere, it snaps to the nearest
  // side edge and remembers where it was left. A drag never counts as a tap.
  const [dock, setDock] = useState<FabDock | null>(readDock);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ id: number; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  // "Live" feel while dragging: the button squashes and stretches along its direction of travel,
  // then springs back to a circle when it is let go.
  const [squash, setSquash] = useState<{ a: number; k: number }>({ a: 0, k: 0 });
  const lastMove = useRef<{ x: number; y: number; t: number; vx: number; vy: number } | null>(null);
  const settleTimer = useRef<number | undefined>(undefined);
  const [, setVp] = useState(0);
  useEffect(() => {
    const onResize = () => setVp((n) => n + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    dragRef.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8) return;
      d.moved = true;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    const size = e.currentTarget.offsetWidth;
    const x = Math.min(Math.max(e.clientX - d.ox, 4), window.innerWidth - size - 4);
    const y = Math.min(Math.max(e.clientY - d.oy, 4), window.innerHeight - size - 4);
    setDrag({ x, y });
    if (!reduced) {
      const now = performance.now();
      const lm = lastMove.current;
      if (lm) {
        const dt = Math.max(1, now - lm.t);
        // Smooth the velocity so the shape doesn't flicker.
        const vx = lm.vx * 0.6 + ((x - lm.x) / dt) * 0.4;
        const vy = lm.vy * 0.6 + ((y - lm.y) / dt) * 0.4;
        lastMove.current = { x, y, t: now, vx, vy };
        const speed = Math.hypot(vx, vy);
        setSquash({ a: Math.atan2(vy, vx), k: Math.min(0.24, speed * 0.09) });
      } else {
        lastMove.current = { x, y, t: now, vx: 0, vy: 0 };
      }
      window.clearTimeout(settleTimer.current);
      settleTimer.current = window.setTimeout(() => setSquash((q) => ({ ...q, k: 0 })), 90);
    }
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    dragRef.current = null;
    lastMove.current = null;
    window.clearTimeout(settleTimer.current);
    setSquash({ a: 0, k: 0 });
    if (!d.moved || !drag) { setDrag(null); return; }
    suppressClick.current = true;
    const size = e.currentTarget.offsetWidth;
    const side: FabDock['side'] = drag.x + size / 2 < window.innerWidth / 2 ? 'left' : 'right';
    const next = { side, y: (drag.y + size / 2) / window.innerHeight };
    setDock(next);
    setDrag(null);
    try { localStorage.setItem(FAB_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const onFabClick = () => {
    if (suppressClick.current) { suppressClick.current = false; return; }
    launch();
  };

  // Where the button sits: while dragging it follows the finger; at rest it hugs a side edge,
  // clear of the notch, the header and the home indicator.
  let fabStyle: React.CSSProperties | undefined;
  // Tablets and desktop only; phones open tools from the centre tab of the bottom menu.
  let fabPos = 'right-4 bottom-[calc(6.25rem+env(safe-area-inset-bottom))] sm:right-6 md:bottom-6';
  if (drag) {
    const { a, k } = squash;
    const lift = reduced ? 1.05 : 1.14;
    fabStyle = {
      left: drag.x,
      top: drag.y,
      transform: `rotate(${a}rad) scale(${lift + k}, ${lift - k * 0.8}) rotate(${-a}rad)`,
      transition: reduced ? 'none' : 'transform 110ms ease-out',
      boxShadow: '0 18px 40px -8px rgba(21,127,74,0.85), 0 0 0 6px rgba(21,127,74,0.18)',
      willChange: 'transform',
    };
    fabPos = '';
  } else if (dock && typeof window !== 'undefined') {
    const h = window.innerHeight;
    const size = window.innerWidth >= 640 ? 52 : 48;
    const phone = window.innerWidth < 768;
    const floor = phone ? 100 : 16; // clear of the phone bottom menu
    const top = Math.min(Math.max(dock.y * h - size / 2, 72), h - size - floor - 8);
    const edge = window.innerWidth >= 640 ? '24px' : '16px';
    fabStyle = {
      top: `min(${top}px, calc(100dvh - ${size}px - ${floor}px - env(safe-area-inset-bottom)))`,
      // Always position with "left" so the snap from the finger to the edge animates.
      left: dock.side === 'left'
        ? `calc(${edge} + env(safe-area-inset-left))`
        : `calc(${document.documentElement.clientWidth}px - ${size}px - ${edge} - env(safe-area-inset-right))`,
      // Springy settle: overshoots slightly, then rests as a circle at the edge.
      transition: reduced ? 'none' : 'left 320ms cubic-bezier(.34,1.56,.64,1), top 320ms cubic-bezier(.34,1.56,.64,1), transform 420ms cubic-bezier(.34,1.8,.64,1)',
    };
    fabPos = '';
  }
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

  const ease = reduced ? 'none' : 'transform 260ms cubic-bezier(.2,.9,.3,1.2), opacity 180ms ease';

  return (
    <>
      {showFab && !open && !footerVisible && (
        <button
          ref={fabRef}
          type="button"
          onClick={onFabClick}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          style={fabStyle}
          aria-haspopup="menu"
          aria-label="Open member tools"
          title="Member tools (drag to move)"
          className={`fixed z-40 ${fabPos} touch-none select-none hidden md:inline-flex items-center justify-center rounded-full bg-[#157F4A] hover:bg-[#11663C] w-12 h-12 sm:w-[52px] sm:h-[52px] text-white shadow-[0_12px_32px_-8px_rgba(21,127,74,0.7)] ring-1 ring-white/15 cursor-pointer transition-transform active:scale-95`}
        >
          <LayoutGrid className="w-5 h-5" aria-hidden="true" />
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
