import React, { useEffect, useState } from 'react';
import { House, Users, LayoutGrid, UserRound, Menu, Building2, LogIn, X, Download, ChevronRight } from 'lucide-react';
import { AppTab, linkProps } from '../../lib/router';
import { openToolsLauncher } from '../tools/ToolsLauncher';
import { isStandalone, openInstallGuide } from '../../lib/app-shell';

/**
 * Bottom menu on phones (under 768px). It replaces the top hamburger there,
 * so the main places sit under the thumb, like an installed app. Same colours,
 * surfaces and icons as the rest of the site; tablets and desktop keep the top bar.
 */

interface Props {
  currentTab: AppTab;
  signedIn: boolean;
  onNavigate: (tab: string, param?: string) => void;
  onSignOut: () => void;
}

type Item = { key: string; label: string; icon: React.ElementType; tab?: AppTab; action?: () => void; active: boolean; featured?: boolean };

const MORE_LINKS: Array<{ tab: AppTab; label: string }> = [
  { tab: 'companies', label: 'Companies' },
  { tab: 'batches', label: 'Batches' },
  { tab: 'analytics', label: 'Analytics' },
  { tab: 'guidebook', label: 'Guidebook' },
  { tab: 'privacy', label: 'Privacy' },
];

export const MobileTabBar: React.FC<Props> = ({ currentTab, signedIn, onNavigate, onSignOut }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [installed, setInstalled] = useState(isStandalone);

  useEffect(() => setMenuOpen(false), [currentTab]);
  useEffect(() => {
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const sync = () => setInstalled(isStandalone());
    mq?.addEventListener?.('change', sync);
    return () => mq?.removeEventListener?.('change', sync);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const go = (tab: AppTab) => onNavigate(tab);
  const moreActive = menuOpen || MORE_LINKS.some((l) => l.tab === currentTab);

  const items: Item[] = signedIn
    ? [
        { key: 'home', label: 'Home', icon: House, tab: 'home', active: currentTab === 'home' && !menuOpen },
        { key: 'directory', label: 'Alumni', icon: Users, tab: 'directory', active: (currentTab === 'directory' || currentTab === 'alumni') && !menuOpen },
        { key: 'tools', label: 'Tools', icon: LayoutGrid, action: openToolsLauncher, active: currentTab === 'tools' && !menuOpen, featured: true },
        { key: 'profile', label: 'Profile', icon: UserRound, tab: 'update_profile', active: currentTab === 'update_profile' && !menuOpen },
        { key: 'more', label: 'Menu', icon: Menu, action: () => setMenuOpen((o) => !o), active: moreActive },
      ]
    : [
        { key: 'home', label: 'Home', icon: House, tab: 'home', active: currentTab === 'home' && !menuOpen },
        { key: 'directory', label: 'Alumni', icon: Users, tab: 'directory', active: (currentTab === 'directory' || currentTab === 'alumni') && !menuOpen },
        { key: 'companies', label: 'Companies', icon: Building2, tab: 'companies', active: currentTab === 'companies' && !menuOpen },
        { key: 'login', label: 'Log in', icon: LogIn, tab: 'login', active: (currentTab === 'login' || currentTab === 'alumni_link') && !menuOpen, featured: true },
        { key: 'more', label: 'Menu', icon: Menu, action: () => setMenuOpen((o) => !o), active: moreActive },
      ];

  return (
    <>
      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-[45]" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="absolute inset-0 bg-black/60 backdrop-blur-[2px] sheet-fade" />
          <div className="absolute inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] max-h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain rounded-3xl border border-white/[0.08] bg-[#111113]/95 backdrop-blur-md shadow-[0_24px_48px_-20px_rgba(0,0,0,0.9)] p-2 sheet-rise">
            <div className="flex items-center justify-between px-3 pt-2 pb-1">
              <span className="text-sm font-bold text-white">Menu</span>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="p-2 rounded-full text-slate-300 hover:bg-white/[0.06]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="grid">
              {MORE_LINKS.map((l) => (
                <a
                  key={l.tab}
                  {...linkProps(l.tab, (tab) => { go(tab); setMenuOpen(false); })}
                  aria-current={currentTab === l.tab ? 'page' : undefined}
                  className={`flex items-center justify-between px-4 py-3 rounded-2xl text-[15px] font-semibold ${
                    currentTab === l.tab ? 'bg-brand-500/15 text-brand-300' : 'text-slate-200 hover:bg-white/[0.05]'
                  }`}
                >
                  {l.label}
                  <ChevronRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
                </a>
              ))}
            </nav>
            {!installed && (
              <button
                type="button"
                onClick={() => { setMenuOpen(false); openInstallGuide(); }}
                className="mt-1 w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-[15px] font-semibold text-white bg-brand-600/15 border border-brand-500/25"
              >
                <Download className="w-5 h-5 text-brand-300" aria-hidden="true" />
                Install the app
              </button>
            )}
            <div className="mt-2 pt-2 border-t border-white/[0.07] grid gap-2 p-1">
              {signedIn ? (
                <>
                  <button type="button" onClick={() => { go('alumni_link'); setMenuOpen(false); }} className="btn-secondary w-full">Submit Alumni Data</button>
                  <button type="button" onClick={() => { setMenuOpen(false); onSignOut(); }} className="w-full text-center text-sm font-semibold text-red-400 py-2">Log out</button>
                </>
              ) : (
                <button type="button" onClick={() => { go('alumni_link'); setMenuOpen(false); }} className="btn-primary w-full">Join the Network</button>
              )}
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Main"
        className="md:hidden fixed z-[46] inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] h-[68px] rounded-full border border-white/[0.08] bg-[#111113]/85 backdrop-blur-md shadow-[0_20px_40px_-18px_rgba(0,0,0,0.95)] p-1.5 grid grid-cols-5"
      >
        {items.map((item) => {
          const Icon = item.icon;
          const cls = `flex flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors active:scale-95 ${
            item.active ? 'bg-white/[0.09] text-brand-300' : 'text-slate-300 hover:text-white'
          }`;
          if (item.featured) {
            // A green capsule with a light sweep, so it catches the eye: Tools when signed in, Log in when not.
            const capsule = (
              <span className="relative overflow-hidden w-full h-full rounded-full bg-[#157F4A] ring-1 ring-white/15 shadow-[0_8px_20px_-8px_rgba(21,127,74,0.9)] flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-white">
                <Icon className="w-[22px] h-[22px]" strokeWidth={2.2} aria-hidden="true" />
                <span>{item.label}</span>
                <span className="tab-sweep" aria-hidden="true" />
              </span>
            );
            return item.tab ? (
              <a key={item.key} {...linkProps(item.tab, (tab) => go(tab))} aria-current={item.active ? 'page' : undefined} className="relative flex items-center justify-center active:scale-95 transition-transform">
                {capsule}
              </a>
            ) : (
              <button key={item.key} type="button" onClick={item.action} aria-haspopup="menu" className="relative flex items-center justify-center active:scale-95 transition-transform">
                {capsule}
              </button>
            );
          }
          const inner = (
            <>
              <Icon className="w-[22px] h-[22px]" strokeWidth={item.active ? 2.4 : 1.9} aria-hidden="true" />
              <span>{item.label}</span>
            </>
          );
          return item.tab ? (
            <a key={item.key} {...linkProps(item.tab, (tab) => go(tab))} aria-current={item.active ? 'page' : undefined} className={cls}>
              {inner}
            </a>
          ) : (
            <button key={item.key} type="button" onClick={item.action} aria-expanded={item.key === 'more' ? menuOpen : undefined} className={cls}>
              {inner}
            </button>
          );
        })}
      </nav>
    </>
  );
};
