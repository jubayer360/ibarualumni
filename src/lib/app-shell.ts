/**
 * Phone "app" helpers. The app is the website itself, installed to the home
 * screen (a PWA). These helpers cover the few things that differ on a phone:
 * the launch animation, install prompts and standalone detection.
 */

declare global {
  interface Window {
    /** Plays the crest launch animation (defined inline in index.html). Phones only unless forced. */
    ibaSplash?: (force?: boolean) => void;
  }
}

/** Chrome / Edge / Samsung Internet install event (not in the DOM typings yet). */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PHONE_QUERY = '(max-width: 767px)';

export function isPhone(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(PHONE_QUERY).matches;
}

/** True when opened from the home-screen icon (installed app), not a browser tab. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || !!window.matchMedia?.('(display-mode: standalone)').matches;
}

/** iPhone / iPad Safari, where installing goes through Share > Add to Home Screen. */
export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

/** Plays the crest launch animation on phones (after logging in, for example). */
export function playLaunchAnimation(): void {
  try {
    window.ibaSplash?.();
  } catch {
    // The animation is decoration; never let it break navigation.
  }
}

// The browser fires its install event once, often before React mounts, so keep it here.
let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    listeners.forEach((fn) => fn());
  });
}

export function canPromptInstall(): boolean {
  return deferredPrompt !== null;
}

export function onInstallAvailabilityChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Opens the browser's own install dialog. Returns true when the member installed. */
export async function promptInstall(): Promise<boolean> {
  const event = deferredPrompt;
  if (!event) return false;
  deferredPrompt = null;
  await event.prompt();
  const choice = await event.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
  listeners.forEach((fn) => fn());
  return choice.outcome === 'accepted';
}

/** Asks any open install card to show the install steps (used by the menu's "Install app" row). */
export const OPEN_INSTALL_EVENT = 'iba-open-install';
export function openInstallGuide(): void {
  window.dispatchEvent(new Event(OPEN_INSTALL_EVENT));
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline support is a bonus; the site works the same without it.
    });
  });
}
