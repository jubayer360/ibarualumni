import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Renders a pop-up at the end of <body> so it centres on the screen.
 * A `fixed` element inside a card that uses backdrop-blur, filter or transform
 * is positioned against that card instead of the screen, which put pop-ups in
 * the middle of the whole page. Every pop-up goes through here to avoid that.
 * Also stops the page behind from scrolling while the pop-up is open.
 */
export const ModalPortal: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return createPortal(children, document.body);
};
