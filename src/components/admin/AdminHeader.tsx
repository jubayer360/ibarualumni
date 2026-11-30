import React, { useCallback, useRef, useState } from 'react';
import { useDismissOnOutside } from '../../hooks/useDismissOnOutside';
import { ChevronDown, Shield, LogOut, ExternalLink, Database, Menu } from 'lucide-react';
import { adminAuthService } from '../../services/admin-auth-service';

interface AdminHeaderProps {
  title: string;
  subtitle: string;
  onLogout: () => void;
  onBackToPublic: () => void;
  onNavigateToDatabase?: () => void;
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  title,
  subtitle,
  onLogout,
  onBackToPublic,
  onNavigateToDatabase,
  showMenuButton = false,
  onOpenMenu,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setDropdownOpen(false), []);
  useDismissOnOutside(menuRef, dropdownOpen, closeMenu);
  const currentUser = adminAuthService.getCurrentUser();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-20">
      <div className="flex items-start gap-3 min-w-0">
        {showMenuButton && onOpenMenu && (
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open menu"
            className="mt-0.5 shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0F0F11]/90 border border-slate-800 text-slate-200 hover:text-white hover:border-slate-600 cursor-pointer"
          >
            <Menu className="w-5 h-5" strokeWidth={2.25} />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-1">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Admin Header Right Section */}
      <div className="flex items-center gap-3">
        {onNavigateToDatabase && (
          <button
            onClick={onNavigateToDatabase}
            title="Inspect Supabase PostgreSQL Database Status"
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0F0F11]/90 hover:bg-[#141416]/70 border border-slate-800 hover:border-slate-700 text-xs font-mono text-slate-300 transition-all cursor-pointer shadow-sm group"
          >
            <Database className="w-3.5 h-3.5 text-brand-400 group-hover:text-brand-300" />
            <span className="text-[11px] font-sans">Supabase DB</span>
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse ring-2 ring-amber-400/20" />
          </button>
        )}

        {/* Admin User Profile Affordance */}
        <div className="relative" ref={menuRef}>
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-2.5 bg-[#0F0F11]/90 hover:bg-[#141416]/70 border border-slate-800 hover:border-slate-700 py-1.5 pl-2 pr-3.5 rounded-full transition-all cursor-pointer shadow-sm group"
        >
          {/* Avatar circle */}
          <div className="w-8 h-8 rounded-full bg-brand-600/30 border border-brand-500/40 text-brand-300 font-mono text-xs font-bold flex items-center justify-center flex-shrink-0">
            {currentUser?.initials || 'AA'}
          </div>

          <span className="text-xs font-semibold text-slate-200 group-hover:text-white">
            {currentUser?.name || 'Admin'}
          </span>

          <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-200 transition-transform" />
        </button>

        {dropdownOpen && (
          <div className="absolute right-0 top-full mt-2 w-56 bg-[#0F0F11]/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-3 py-2 border-b border-slate-800 mb-1">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-brand-400" />
                {/* Every admin sees the same title, whatever sections they were given. */}
                <span>{currentUser?.role === 'super_admin' ? 'Super Administrator' : 'Administrator'}</span>
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5 font-mono">
                {currentUser?.email || ''}
              </div>
            </div>

            <button
              onClick={() => {
                setDropdownOpen(false);
                onBackToPublic();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer text-left"
            >
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              <span>Public Directory</span>
            </button>

            <button
              onClick={() => {
                setDropdownOpen(false);
                onLogout();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-red-300 hover:text-red-200 hover:bg-red-500/15 transition-colors cursor-pointer text-left"
            >
              <LogOut className="w-3.5 h-3.5 text-red-400" />
              <span>Sign out</span>
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
