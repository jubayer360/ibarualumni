import React, { useEffect, useState } from 'react';
import { X, Share, SquarePlus } from 'lucide-react';
import {
  OPEN_INSTALL_EVENT,
  canPromptInstall,
  isIos,
  isPhone,
  isStandalone,
  onInstallAvailabilityChange,
  promptInstall,
} from '../../lib/app-shell';

/**
 * "Install the app" card for phone visitors in the browser. Android/Chrome gets
 * the system install dialog in one tap; iPhone gets the two Safari steps, since
 * Safari has no install button of its own. Hidden once installed, on desktop,
 * and for 14 days after "Not now".
 */

const SNOOZE_KEY = 'iba_install_snoozed_until';
const SNOOZE_DAYS = 14;

function snoozed(): boolean {
  try {
    return Number(localStorage.getItem(SNOOZE_KEY) || 0) > Date.now();
  } catch {
    return false;
  }
}

export const InstallPrompt: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [iosSteps, setIosSteps] = useState(false);
  const [, rerender] = useState(0);

  useEffect(() => {
    if (isStandalone()) return;
    const ios = isIos();
    // Show after a short pause, so it never covers the page as it opens.
    const timer = window.setTimeout(() => {
      // Wait while another pop-up is open, so the card never stacks on top of it.
      if (document.body.style.overflow === 'hidden') return;
      // Only on the home page, so it never interrupts someone browsing profiles or tools.
      if (window.location.pathname !== '/') return;
      if (isPhone() && !snoozed() && (ios || canPromptInstall())) setVisible(true);
    }, 4000);
    const off = onInstallAvailabilityChange(() => {
      rerender((n) => n + 1);
      if (isStandalone()) setVisible(false);
    });
    const openGuide = () => {
      setVisible(true);
      if (ios || !canPromptInstall()) setIosSteps(true);
    };
    window.addEventListener(OPEN_INSTALL_EVENT, openGuide);
    return () => {
      window.clearTimeout(timer);
      off();
      window.removeEventListener(OPEN_INSTALL_EVENT, openGuide);
    };
  }, []);

  if (!visible || isStandalone()) return null;

  const notNow = () => {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 86400000));
    } catch {
      // Private mode: the card simply comes back next visit.
    }
    setVisible(false);
    setIosSteps(false);
  };

  const install = async () => {
    if (canPromptInstall()) {
      const accepted = await promptInstall();
      if (accepted) setVisible(false);
      return;
    }
    setIosSteps(true);
  };

  return (
    <div className="md:hidden fixed z-[44] inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] sheet-rise" role="dialog" aria-label="Install the IBA RU Network app">
      <div className="rounded-3xl border border-white/[0.08] bg-[#111113]/95 backdrop-blur-md shadow-[0_24px_48px_-20px_rgba(0,0,0,0.9)] p-4">
        <div className="flex items-start gap-3">
          <img src="/icons/icon-192.png" alt="" width={52} height={52} className="w-[52px] h-[52px] rounded-[14px] shrink-0 shadow-[0_8px_18px_-8px_rgba(0,0,0,0.8)]" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-white leading-snug">Get IBA RU Network on your phone</p>
            <p className="text-[13px] text-slate-400 leading-snug mt-0.5">Opens from your home screen like an app, with the bottom menu.</p>
          </div>
          <button type="button" onClick={notNow} aria-label="Close" className="-m-1 p-2 rounded-full text-slate-400 hover:bg-white/[0.06]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {iosSteps ? (
          <ol className="mt-3 grid gap-2 text-[14px] text-slate-200">
            <li className="flex items-center gap-3 rounded-2xl bg-white/[0.04] border border-white/[0.06] px-3 py-2.5">
              <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-bold grid place-items-center shrink-0">1</span>
              <span>Tap <Share className="inline w-4 h-4 -mt-0.5 text-[#5b9cf8]" aria-label="Share" /> Share in Safari's bar</span>
            </li>
            <li className="flex items-center gap-3 rounded-2xl bg-white/[0.04] border border-white/[0.06] px-3 py-2.5">
              <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-bold grid place-items-center shrink-0">2</span>
              <span>Choose <SquarePlus className="inline w-4 h-4 -mt-0.5" aria-hidden="true" /> <b>Add to Home Screen</b>, then Add</span>
            </li>
          </ol>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={notNow} className="btn-secondary w-full">Not now</button>
            <button type="button" onClick={install} className="btn-primary w-full">Install app</button>
          </div>
        )}
      </div>
    </div>
  );
};
