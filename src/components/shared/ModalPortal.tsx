import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Renders a pop-up at the end of <body> so it centres on the screen.
 * A `fixed` element inside a card that uses backdrop-blur, filter or transform
 * is positioned against that card instead of the screen, which put pop-ups in
 * the middle of the whole page. Every pop-up goes through here to avoid that.
 * Also stops the page behind from scrolling while the pop-up is open.
 */
// Pop-ups can overlap for a moment (one fading out while the next opens).
// Each one used to save and restore body overflow itself, so the last to close
// could put back "hidden" and leave the page unable to scroll. A shared count
// locks the page while any pop-up is open and always unlocks it after the last.
let openCount = 0;
let savedOverflow = '';

/** Locks page scroll while `active`; safe when several pop-ups overlap. */
export const useScrollLock = (active = true) => {
  useEffect(() => {
    if (!active) return;
    if (openCount === 0) {
      savedOverflow = document.body.style.overflow === 'hidden' ? '' : document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    openCount += 1;
    return () => {
      openCount = Math.max(0, openCount - 1);
      if (openCount === 0) document.body.style.overflow = savedOverflow;
    };
  }, [active]);
};

export const ModalPortal: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useScrollLock();
  return createPortal(children, document.body);
};
