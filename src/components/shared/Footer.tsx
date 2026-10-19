import React from 'react';
import { getStudentSession } from '../../lib/session';
import { AppTab, linkProps } from '../../lib/router';

interface FooterProps {
  onNavigate: (tab: AppTab, param?: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const signedIn = Boolean(getStudentSession());
  return (
    <footer className="w-full flex-shrink-0 border-t border-slate-800/80 bg-[#030610] text-slate-400 py-10 mt-20 relative z-10">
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
            <a {...linkProps('directory', onNavigate)} className="hover:text-blue-400 transition-colors">
              Directory
            </a>
            <a {...linkProps('companies', onNavigate)} className="hover:text-blue-400 transition-colors">
              Companies
            </a>
            <a {...linkProps('batches', onNavigate)} className="hover:text-blue-400 transition-colors">
              Batches
            </a>
            <a {...linkProps('analytics', onNavigate)} className="hover:text-blue-400 transition-colors">
              Career Landscape
            </a>
            <a {...linkProps('claim', onNavigate)} className="hover:text-blue-400 transition-colors">
              Sign up
            </a>
            <a {...linkProps('login', onNavigate)} className="hover:text-blue-400 transition-colors">
              Log in
            </a>
            {signedIn && (
              <a {...linkProps('update_profile', onNavigate)} className="hover:text-blue-400 transition-colors">
                Edit Profile
              </a>
            )}
            <a {...linkProps('alumni_link', onNavigate)} className="hover:text-blue-400 transition-colors">
              Alumni
            </a>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-900 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600">
          <span>© {new Date().getFullYear()} IBA RU Alumni Directory.</span>
          <a {...linkProps('privacy', onNavigate)} className="hover:text-blue-400 transition-colors">
            Privacy
          </a>
        </div>
      </div>
    </footer>
  );
};
