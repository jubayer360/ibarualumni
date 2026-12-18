import React, { useEffect, useRef } from 'react';
import { ModalPortal } from './ModalPortal';

interface SavedDialogProps {
  title?: string;
  message?: string;
  /** Closes by itself after this many milliseconds; 0 keeps it open until dismissed. */
  autoCloseMs?: number;
  onClose: () => void;
}

/** A short "Saved" confirmation with an animated tick. */
export const SavedDialog: React.FC<SavedDialogProps> = ({
  title = 'Saved',
  message = 'Your profile is up to date.',
  autoCloseMs = 2400,
  onClose,
}) => {
  const doneRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    doneRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    const timer = autoCloseMs > 0 ? window.setTimeout(() => onCloseRef.current(), autoCloseMs) : undefined;
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [autoCloseMs]);

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto bg-black/70 backdrop-blur-sm animate-overlay-fade"
      onClick={onClose}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="saved-dialog-title"
        aria-describedby="saved-dialog-message"
        className="my-auto w-full max-w-[300px] bg-[#0F0F11]/75 border border-emerald-500/30 rounded-2xl px-6 pt-7 pb-5 text-center shadow-2xl shadow-black/60 animate-pop-in"
        onClick={(event) => event.stopPropagation()}
      >
        <svg viewBox="0 0 52 52" className="w-16 h-16 mx-auto" aria-hidden="true">
          <circle cx="26" cy="26" r="24" className="fill-emerald-500/10" />
          <circle
            cx="26"
            cy="26"
            r="24"
            fill="none"
            className="tick-circle stroke-emerald-400"
            strokeWidth="2.5"
            strokeLinecap="round"
            transform="rotate(-90 26 26)"
          />
          <path
            d="M15 27 l7 7 l15 -15"
            fill="none"
            className="tick-check stroke-emerald-300"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <h3 id="saved-dialog-title" className="mt-3 text-lg font-bold text-white">{title}</h3>
        <p id="saved-dialog-message" className="mt-1 text-xs text-slate-400">{message}</p>
        <button
          ref={doneRef}
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/60"
        >
          Done
        </button>
      </div>
    </div>
    </ModalPortal>
  );
};
