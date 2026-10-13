import React from 'react';
import { Shield } from 'lucide-react';
import { getStudentSession } from '../../lib/session';

interface FooterProps {
  onNavigate: (tab: string, param?: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const signedIn = Boolean(getStudentSession());
  return (
    <footer className="w-full border-t border-slate-800/80 bg-slate-950/70 text-slate-400 py-10 mt-20 relative z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Institutional Info */}
          <div className="text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-2 mb-1">
              <span className="font-semibold text-slate-200 text-sm tracking-tight">
                IBA RU Alumni Directory
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Institute of Business Administration (IBA) • University of Rajshahi, Rajshahi-6205, Bangladesh.
            </p>
            <p className="text-[11px] text-slate-600 mt-1">
              A career intelligence network connecting graduates, organizations, and institutional leadership.
            </p>
          </div>

          {/* Quick Navigation Links */}
          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-400">
            <button onClick={() => onNavigate('directory')} className="hover:text-blue-400 transition-colors">
              Directory
            </button>
            <button onClick={() => onNavigate('companies')} className="hover:text-blue-400 transition-colors">
              Companies
            </button>
            <button onClick={() => onNavigate('batches')} className="hover:text-blue-400 transition-colors">
              Batches
            </button>
            <button onClick={() => onNavigate('analytics')} className="hover:text-blue-400 transition-colors">
              Career Landscape
            </button>
            <button onClick={() => onNavigate('claim')} className="hover:text-blue-400 transition-colors">
              Sign up
            </button>
            <button onClick={() => onNavigate('login')} className="hover:text-blue-400 transition-colors">
              Log in
            </button>
            {signedIn && (
              <button onClick={() => onNavigate('update_profile')} className="hover:text-blue-400 transition-colors">
                Edit Profile
              </button>
            )}
            <button onClick={() => onNavigate('alumni_link')} className="hover:text-blue-400 transition-colors">
              Alumni
            </button>
          </div>

          {/* Discreet Admin Link */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate('admin')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono text-slate-500 hover:text-slate-300 hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-all"
              title="Restricted Staff & Administrator Access"
            >
              <Shield className="w-3 h-3 text-slate-500" />
              <span>Admin Access</span>
            </button>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-900 text-[11px] text-slate-600">
          <span>© {new Date().getFullYear()} IBA RU Alumni Directory.</span>
        </div>
      </div>
    </footer>
  );
};
