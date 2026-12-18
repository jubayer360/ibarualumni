import React from 'react';
import { getStudentSession } from '../../lib/session';
import { AppTab, linkProps } from '../../lib/router';

interface FooterProps {
  onNavigate: (tab: AppTab, param?: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const signedIn = Boolean(getStudentSession());
  return (
    // Transparent, fading into the page colour, so the background orbits carry on behind it instead of ending at a black band
    <footer className="w-full flex-shrink-0 bg-gradient-to-b from-transparent to-[#0A0A0B]/80 text-slate-400 py-5 mt-8 relative z-10">
      {/* Hairline that fades out at both ends instead of a hard full-width border */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-700/40 to-transparent" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3 md:gap-6">
          {/* Institutional Info */}
          <div className="text-center md:text-left">
            <span className="font-semibold text-slate-200 text-sm tracking-tight">
              IBA RU Network
            </span>
            <p className="text-xs text-slate-500 mt-0.5">
              Institute of Business Administration (IBA)
              <br />
              University of Rajshahi, Rajshahi-6205, Bangladesh.
            </p>
          </div>

          {/* Quick Navigation Links */}
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-400">
            <a {...linkProps('directory', onNavigate)} className="hover:text-brand-400 transition-colors">
              Alumni
            </a>
            <a {...linkProps('companies', onNavigate)} className="hover:text-brand-400 transition-colors">
              Companies
            </a>
            <a {...linkProps('batches', onNavigate)} className="hover:text-brand-400 transition-colors">
              Batches
            </a>
            <a {...linkProps('analytics', onNavigate)} className="hover:text-brand-400 transition-colors">
              Career Landscape
            </a>
            <a {...linkProps('guidebook', onNavigate)} className="hover:text-brand-400 transition-colors">
              Guidebook
            </a>
            {signedIn ? (
              <a {...linkProps('update_profile', onNavigate)} className="hover:text-brand-400 transition-colors">
                Edit Profile
              </a>
            ) : (
              <>
                <a {...linkProps('claim', onNavigate)} className="hover:text-brand-400 transition-colors">
                  Sign up
                </a>
                <a {...linkProps('login', onNavigate)} className="hover:text-brand-400 transition-colors">
                  Log in
                </a>
                <a {...linkProps('alumni_link', onNavigate)} className="hover:text-brand-400 transition-colors">
                  Join the Network
                </a>
              </>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center md:justify-between gap-x-4 gap-y-1 text-[11px] text-slate-600">
          <span className="text-center md:text-left">
            © {new Date().getFullYear()} IBA RU Network.
            <span className="hidden sm:inline"> A career intelligence network connecting graduates, organizations, and institutional leadership.</span>
          </span>
          <a {...linkProps('privacy', onNavigate)} className="hover:text-brand-400 transition-colors">
            Privacy
          </a>
        </div>
      </div>
    </footer>
  );
};
