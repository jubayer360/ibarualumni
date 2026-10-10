import React, { useState, useEffect } from 'react';
import { 
  Landmark, 
  ArrowRight, 
  Menu, 
  X, 
  Bell, 
  User, 
  ChevronDown, 
  LogOut, 
  ExternalLink,
  ShieldCheck,
  Check,
  Sparkles,
  Send
} from 'lucide-react';
import { profileService } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';

interface NavbarProps {
  currentTab: string;
  onNavigate: (tab: string, param?: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentTab, onNavigate }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);

  // Active user session (reactive to profileService updates)
  const [, setTick] = useState(0);

  useEffect(() => {
    return profileService.subscribe(() => setTick(t => t + 1));
  }, []);

  // PUBLIC VIEW MODE BY DEFAULT:
  // Only activate user record if an explicit verified session exists in localStorage
  const savedProfileId = localStorage.getItem('iba_active_profile_id');
  const activeRecord = savedProfileId 
    ? profileService.getFullRecordById(savedProfileId) 
    : undefined;
  const activeBatch = activeRecord ? batchService.getBatchById(activeRecord.profile.batch_id) : null;

  const navItems = [
    { id: 'directory', label: 'Directory' },
    { id: 'companies', label: 'Companies' },
    { id: 'batches', label: 'Batches' },
    { id: 'analytics', label: 'Analytics' }
  ];

  const handleExitToPublicMode = () => {
    localStorage.removeItem('iba_active_profile_id');
    setAccountMenuOpen(false);
    setTick(t => t + 1);
    onNavigate('home');
  };

  return (
    <header className="relative z-40 w-full bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Brand Logo (Matching reference design with institutional pillars icon) */}
          <div 
            onClick={() => onNavigate('home')} 
            className="flex items-center gap-3 cursor-pointer group select-none"
          >
            <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white transition-transform group-hover:scale-105">
              <Landmark className="w-7 h-7 text-white stroke-[1.75]" />
            </div>
            <div>
              <div className="font-extrabold text-white tracking-wider text-base leading-tight flex items-center gap-1.5">
                IBA RU
              </div>
              <p className="text-[10px] text-slate-400 font-mono tracking-[0.2em] uppercase font-medium">
                Alumni Network
              </p>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-8">
            {navItems.map(item => {
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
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
                </button>
              );
            })}
          </nav>

          {/* Right Header Area */}
          <div className="hidden md:flex items-center gap-3">
            {activeRecord ? (
              /* Authenticated User Mode */
              <div className="flex items-center gap-3">
                {/* Notification Bell */}
                <div className="relative">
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
                <div className="relative">
                  <button
                    onClick={() => {
                      setAccountMenuOpen(!accountMenuOpen);
                      setNotifMenuOpen(false);
                    }}
                    className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-800 hover:border-blue-500/40 text-slate-200 transition-all cursor-pointer group"
                  >
                    <div className="w-7 h-7 rounded-full overflow-hidden bg-slate-800 border border-blue-500/40 flex items-center justify-center text-xs font-bold font-mono text-white flex-shrink-0">
                      {activeRecord.profile.avatar_url ? (
                        <img
                          src={activeRecord.profile.avatar_url}
                          alt={activeRecord.profile.display_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        activeRecord.profile.display_name.charAt(0)
                      )}
                    </div>
                    <div className="text-left text-xs font-medium">
                      <div className="text-white font-semibold flex items-center gap-1 leading-tight">
                        <span>{activeRecord.profile.display_name.split(' ')[0]}</span>
                        <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-purple-500/20 text-purple-300">
                          {activeBatch ? activeBatch.code : 'BBA'}
                        </span>
                      </div>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-colors" />
                  </button>

                  {/* Account Menu */}
                  {accountMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-[#070D1F] border border-slate-800 shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="p-2.5 border-b border-slate-800/80 mb-1">
                        <p className="text-xs font-bold text-white truncate">{activeRecord.profile.display_name}</p>
                        <p className="text-[11px] font-mono text-purple-300">{activeBatch?.name || 'Alumnus'} · Verified</p>
                      </div>

                      <button
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onNavigate('update_profile');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-blue-300 hover:bg-blue-600/15 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Update Your Profile</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300">Editor</span>
                      </button>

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

                      <button
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onNavigate('submit');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs text-blue-300 hover:bg-blue-600/15 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Submit Alumni Data</span>
                        <Send className="w-3 h-3 text-blue-400" />
                      </button>

                      <button
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onNavigate('claim');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs text-slate-300 hover:bg-slate-800 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Claim Another Record</span>
                      </button>

                      <div className="my-1 border-t border-slate-800/80" />

                      <button
                        onClick={handleExitToPublicMode}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs text-red-400 hover:bg-red-500/10 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Exit to Public Mode</span>
                        <LogOut className="w-3.5 h-3.5 text-red-400" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Submit Alumni Data for Logged in viewer */}
                <button
                  onClick={() => onNavigate('submit')}
                  className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-slate-900/90 hover:bg-slate-800 text-blue-300 border border-blue-500/30 transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-blue-400" />
                  <span>Submit Alumni Data</span>
                </button>

                {/* Primary Update Profile CTA button */}
                <button
                  onClick={() => onNavigate('update_profile')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-md shadow-blue-600/25 ${
                    currentTab === 'update_profile'
                      ? 'bg-blue-500 text-white ring-2 ring-blue-400/40'
                      : 'bg-[#0066FF] hover:bg-blue-600 text-white'
                  }`}
                >
                  <span>Update Profile</span>
                  <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                </button>
              </div>
            ) : (
              /* Public View Mode (Default) */
              <div className="flex items-center gap-3">
                <button
                  onClick={() => onNavigate('claim')}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                  <span>Claim Profile</span>
                </button>

                <button
                  onClick={() => onNavigate('submit')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#0066FF] hover:bg-[#0055DD] text-white shadow-md shadow-blue-600/25 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <span>Join Directory</span>
                  <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                </button>

                <button
                  onClick={() => onNavigate('update_profile')}
                  className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1 transition-colors cursor-pointer"
                  title="Alumni Profile Editor"
                >
                  Alumni Portal
                </button>
              </div>
            )}
          </div>

          {/* Mobile menu trigger */}
          <div className="md:hidden flex items-center">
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
        <div className="md:hidden glass-panel border-b border-slate-800/80 px-4 pt-3 pb-5 space-y-2">
          {navItems.map(item => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
                  isActive
                    ? 'bg-blue-600/20 text-blue-300'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/40'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <div className="pt-3 border-t border-slate-800 space-y-2">
            <button
              onClick={() => {
                onNavigate('claim');
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-slate-200 bg-slate-900 border border-slate-800"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              <span>Claim Alumni Record</span>
            </button>

            <button
              onClick={() => {
                onNavigate('submit');
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#0066FF] text-white shadow-lg shadow-blue-600/20"
            >
              <span>Join Directory</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => {
                onNavigate('update_profile');
                setMobileMenuOpen(false);
              }}
              className="w-full text-center text-xs text-slate-400 hover:text-slate-200 py-1"
            >
              Alumni Profile Editor
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
