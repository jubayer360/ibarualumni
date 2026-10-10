import React from 'react';
import { Shield, Sparkles } from 'lucide-react';

interface FooterProps {
  onNavigate: (tab: string, param?: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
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
              <span className="text-xs text-blue-400 font-mono">BBA 01 – BBA 11+</span>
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
            <button onClick={() => onNavigate('claim')} className="hover:text-blue-400 transition-colors text-blue-400/90 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Claim Profile
            </button>
            <button onClick={() => onNavigate('submit')} className="hover:text-blue-400 transition-colors">
              Public Submission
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

        <div className="mt-8 pt-6 border-t border-slate-900 text-center flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-600">
          <span>© {new Date().getFullYear()} IBA RU Alumni Directory. All institutional rights reserved.</span>
          <span className="mt-2 sm:mt-0 font-mono text-[10px]">
            Privacy & Field-Level Security Enforced
          </span>
        </div>
      </div>
    </footer>
  );
};
