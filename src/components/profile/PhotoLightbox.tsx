import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useScrollLock } from '../shared/ModalPortal';

interface PhotoLightboxProps {
  src: string;
  alt: string;
  onClose: () => void;
}

/** A profile photo shown larger in a pop-up. Closes on the backdrop, the X, or Escape. */
export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({ src, alt, onClose }) => {
  useScrollLock();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Portal to <body>: the profile header's backdrop blur would otherwise trap this fixed overlay inside the card.
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-6 overflow-y-auto bg-black/80 backdrop-blur-sm animate-overlay-fade"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={alt}
        className="relative my-auto animate-pop-in"
        onClick={(event) => event.stopPropagation()}
      >
        <img
          src={src}
          alt={alt}
          className="block w-[min(78vw,340px,70dvh)] aspect-square object-cover object-top rounded-2xl border-2 border-brand-500/35 shadow-2xl shadow-black/60"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo"
          className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-[#18181B] border border-slate-700 text-slate-200 hover:text-white hover:bg-slate-800 flex items-center justify-center shadow-lg cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[2.5]" />
        </button>
      </div>
    </div>,
    document.body
  );
};
