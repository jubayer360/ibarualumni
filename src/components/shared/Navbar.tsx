import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowRight, 
  Menu, 
  X, 
  Bell, 
  ChevronDown, 
  LogOut, 
  ExternalLink,
  Mail
} from 'lucide-react';
import ruLogo from '../../rulogo.png';
import { profileService } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';
import { publicBatchName } from '../../lib/batch-label';
import { getStudentSession } from '../../lib/session';
import { AppTab, linkProps } from '../../lib/router';

interface NavbarProps {
  currentTab: string;
  onNavigate: (tab: string, param?: string) => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentTab, onNavigate, onSignOut }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  // A click or tap anywhere outside an open menu, or Escape, closes it.
  useEffect(() => {
    if (!accountMenuOpen && !notifMenuOpen && !mobileMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (accountMenuOpen && !accountMenuRef.current?.contains(target)) setAccountMenuOpen(false);
      if (notifMenuOpen && !notifMenuRef.current?.contains(target)) setNotifMenuOpen(false);
      if (mobileMenuOpen && !headerRef.current?.contains(target)) setMobileMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
        setNotifMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen, notifMenuOpen, mobileMenuOpen]);

  // Active user session (reactive to profileService updates)
  const [, setTick] = useState(0);

  useEffect(() => {
    return profileService.subscribe(() => setTick(t => t + 1));
  }, []);

  // PUBLIC VIEW MODE BY DEFAULT:
  // Only activate user record if an explicit verified session exists in localStorage
  const studentSession = getStudentSession();
  const activeRecord = studentSession
    ? profileService.getFullRecordById(studentSession.profileId)
    : undefined;
  const signedInName = activeRecord?.profile.display_name || studentSession?.displayName || '';
  const signedInBatch = publicBatchName(
    activeRecord
      ? batchService.getBatchById(activeRecord.profile.batch_id)?.name || ''
      : studentSession?.batchName || ''
  );

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'directory', label: 'Directory' },
    { id: 'companies', label: 'Companies' },
    { id: 'batches', label: 'Batches' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'guidebook', label: 'Guidebook' }
  ];

  const handleLogOut = () => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    onSignOut();
  };

  return (
    <header ref={headerRef} className="relative z-40 w-full bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Brand Logo */}
          <a
            {...linkProps('home', onNavigate)}
            className="flex items-center gap-3 cursor-pointer group select-none"
          >
            <div className="w-10 h-10 rounded-lg flex items-center justify-center transition-transform group-hover:scale-105">
              <img 
                src={ruLogo} 
                alt="RU Logo" 
                className="w-10 h-10 object-contain drop-shadow-sm" 
              />
            </div>
            <div>
              <div className="font-extrabold text-white tracking-wider text-base leading-tight flex items-center gap-1.5">
                IBA RU
              </div>
              <p className="text-[10px] text-slate-400 font-mono tracking-[0.2em] uppercase font-medium">
                Alumni Network
              </p>
            </div>
          </a>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6">
            {navItems.map(item => {
              const isActive = currentTab === item.id;
              return (
                <a
                  key={item.id}
                  {...linkProps(item.id, onNavigate)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`text-sm transition-colors cursor-pointer relative py-1 ${
                    isActive
                      ? 'text-white font-medium'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute -bottom-1.5 left-0 right-0 h-[2px] bg-[#38BDF8] rounded-full shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Right Header Area */}
          <div className="hidden lg:flex items-center gap-3">
            {signedInName ? (
              /* Authenticated User Mode */
              <div className="flex items-center gap-3">
                {/* Notification Bell */}
                <div className="relative" ref={notifMenuRef}>
                  <button
                    onClick={() => {
                      setNotifMenuOpen(!notifMenuOpen);
                      setAccountMenuOpen(false);
                    }}
                    className="w-9 h-9 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer relative"
                    title="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-blue-500 ring-2 ring-[#040711]" />
                  </button>

                  {notifMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[#070D1F] border border-slate-800 shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2">
                        <span className="text-xs font-bold text-white">Alumni Notifications</span>
                        <span className="text-[10px] font-mono text-blue-400">2 New</span>
                      </div>
                      <div className="space-y-2 text-xs">
                        <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                          <p className="text-slate-200 font-medium">BBA Directory Sync</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Profile synced with institutional records.</p>
                        </div>
                        <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                          <p className="text-slate-200 font-medium">Verified Identity</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Your official institutional record is active.</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Authenticated User Capsule & Dropdown */}
                <div className="relative" ref={accountMenuRef}>
                  <button
                    onClick={() => {
                      setAccountMenuOpen(!accountMenuOpen);
                      setNotifMenuOpen(false);
                    }}
                    aria-haspopup="menu"
                    aria-expanded={accountMenuOpen}
                    className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-800 hover:border-blue-500/40 text-slate-200 transition-all cursor-pointer group"
                  >
                    <div className="w-7 h-7 rounded-full overflow-hidden bg-slate-800 border border-blue-500/40 flex items-center justify-center text-xs font-bold font-mono text-white flex-shrink-0">
                      {activeRecord?.profile.avatar_url ? (
                        <img
                          src={activeRecord.profile.avatar_url}
                          alt={signedInName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        signedInName.charAt(0)
                      )}
                    </div>
                    <div className="text-left text-xs font-medium">
                      <div className="text-white font-semibold flex items-center gap-1 leading-tight">
                        <span>{signedInName.split(' ')[0]}</span>
                        <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-purple-500/20 text-purple-300">
                          {signedInBatch || 'BBA'}
                        </span>
                      </div>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-colors" />
                  </button>

                  {/* Account Menu */}
                  {accountMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-[#070D1F] border border-slate-800 shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="p-2.5 border-b border-slate-800/80 mb-1">
                        <p className="text-xs font-bold text-white truncate">{signedInName}</p>
                        <p className="text-[11px] font-mono text-purple-300">{signedInBatch || 'Student'} · Signed in</p>
                      </div>

                      <button
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onNavigate('update_profile');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-blue-300 hover:bg-blue-600/15 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Edit Profile</span>
                      </button>

                      {activeRecord?.profile.slug && (
                      <button
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onNavigate('alumni', activeRecord.profile.slug);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs text-slate-300 hover:bg-slate-800 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>View Public Profile</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </button>
                      )}

                      <button
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onNavigate('alumni_link');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs text-blue-300 hover:bg-blue-600/15 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Submit Alumni Data</span>
                        <Mail className="w-3 h-3 text-blue-400" />
                      </button>

                      <div className="my-1 border-t border-slate-800/80" />

                      <button
                        onClick={handleLogOut}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs text-red-400 hover:bg-red-500/10 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Log out</span>
                        <LogOut className="w-3.5 h-3.5 text-red-400" />
                      </button>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => onNavigate('update_profile')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-md shadow-blue-600/25 ${
                    currentTab === 'update_profile'
                      ? 'bg-blue-500 text-white ring-2 ring-blue-400/40'
                      : 'bg-[#0066FF] hover:bg-blue-600 text-white'
                  }`}
                >
                  <span>Edit Profile</span>
                  <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                </button>
              </div>
            ) : (
              /* Public View Mode (Default) — Two buttons: Join the Network & Log In */
              <div className="flex items-center gap-2 shrink-0">
                <a
                  {...linkProps('alumni_link', onNavigate)}
                  className="whitespace-nowrap flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#0066FF] hover:bg-[#0055DD] text-white shadow-md shadow-blue-600/25 transition-all cursor-pointer"
                >
                  <span>Join the Network</span>
                  <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                </a>
                <a
                  {...linkProps('login', onNavigate)}
                  className="whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-slate-300 hover:text-white bg-transparent border border-slate-800 hover:border-slate-600 transition-all cursor-pointer"
                >
                  <span>Log in</span>
                </a>
              </div>
            )}
          </div>

          {/* Mobile menu trigger */}
          <div className="lg:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/60"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden glass-panel border-b border-slate-800/80 px-4 pt-3 pb-5 space-y-2">
          {navItems.map(item => {
            const isActive = currentTab === item.id;
            return (
              <a
                key={item.id}
                {...linkProps(item.id, (tab) => {
                  onNavigate(tab);
                  setMobileMenuOpen(false);
                })}
                aria-current={isActive ? 'page' : undefined}
                className={`block w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
                  isActive
                    ? 'bg-blue-600/20 text-blue-300'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/40'
                }`}
              >
                {item.label}
              </a>
            );
          })}

          <div className="pt-3 border-t border-slate-800 space-y-2">
            {signedInName ? (
              <>
                <button
                  onClick={() => {
                    onNavigate('update_profile');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#0066FF] text-white"
                >
                  Edit Profile
                </button>
                <button
                  onClick={() => {
                    onNavigate('alumni_link');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 rounded-xl text-xs font-medium text-slate-200 bg-slate-900 border border-slate-800"
                >
                  Submit Alumni Data
                </button>
                <button
                  onClick={handleLogOut}
                  className="w-full text-center text-xs text-red-400 py-1"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    onNavigate('alumni_link');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#0066FF] text-white"
                >
                  Join the Network
                </button>
                <button
                  onClick={() => {
                    onNavigate('login');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-center text-xs text-slate-300 hover:text-white py-2"
                >
                  Log in
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
