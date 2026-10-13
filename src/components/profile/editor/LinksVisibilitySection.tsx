import React, { useState } from 'react';
import { Globe, Linkedin, ShieldCheck, Lock, Eye, EyeOff, Plus, Trash2, ShieldAlert } from 'lucide-react';
import { SocialLink, AlumniProfile } from '../../../types/database.types';

interface LinksVisibilitySectionProps {
  socials: SocialLink[];
  profile: Partial<AlumniProfile>;
  onSocialsChange: (socials: SocialLink[]) => void;
  onProfileChange: (updates: Partial<AlumniProfile>) => void;
}

const SUPPORTED_PLATFORMS = [
  { id: 'facebook', label: 'Facebook', icon: Globe, placeholder: 'https://facebook.com/username' },
  { id: 'github', label: 'GitHub', icon: Globe, placeholder: 'https://github.com/username' },
  { id: 'linkedin', label: 'LinkedIn', icon: Linkedin, placeholder: 'https://linkedin.com/in/username' },
  { id: 'website', label: 'Personal Website / Portfolio', icon: Globe, placeholder: 'https://mywebsite.com' },
  { id: 'twitter', label: 'Twitter / X', icon: Globe, placeholder: 'https://x.com/username' }
];

export const LinksVisibilitySection: React.FC<LinksVisibilitySectionProps> = ({
  socials,
  profile,
  onSocialsChange,
  onProfileChange
}) => {
  const [newPlatform, setNewPlatform] = useState('linkedin');
  const [newUrl, setNewUrl] = useState('');

  const handleAddSocial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl.trim()) return;

    let formattedUrl = newUrl.trim();
    if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
      formattedUrl = `https://${formattedUrl}`;
    }

    const newLink: SocialLink = {
      id: `soc-${Date.now()}`,
      profile_id: profile.id || 'current-profile',
      platform: newPlatform as any,
      url: formattedUrl,
      is_public: true,
      created_at: new Date().toISOString()
    };

    onSocialsChange([...socials.filter(s => s.platform !== newPlatform), newLink]);
    setNewUrl('');
  };

  const handleRemoveSocial = (id: string) => {
    onSocialsChange(socials.filter(s => s.id !== id));
  };

  const handleUpdateUrl = (id: string, url: string) => {
    onSocialsChange(socials.map(s => s.id === id ? { ...s, url } : s));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Globe className="w-4 h-4 text-emerald-400" />
          <span>Links & Privacy Visibility</span>
        </h3>
        <p className="text-xs text-slate-400 mt-1">
          Manage your external professional links and institutional data privacy controls.
        </p>
      </div>

      {/* Social Links Manager */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-4">
        <label className="block text-xs font-semibold text-slate-300">
          Professional Links & Social Profiles
        </label>

        {/* Existing Links List */}
        <div className="space-y-2.5">
          {socials.map(s => {
            const platformInfo = SUPPORTED_PLATFORMS.find(p => p.id === s.platform) || SUPPORTED_PLATFORMS[0];
            return (
              <div key={s.id} className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-blue-400 flex-shrink-0">
                  <platformInfo.icon className="w-4 h-4" />
                </div>
                <div className="w-32 flex-shrink-0 text-xs font-medium text-slate-300 hidden sm:block truncate">
                  {platformInfo.label}
                </div>
                <input
                  type="url"
                  value={s.url}
                  onChange={(e) => handleUpdateUrl(s.id, e.target.value)}
                  placeholder={platformInfo.placeholder}
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveSocial(s.id)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-rose-400 transition-colors"
                  title="Remove link"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Add New Link */}
        <form onSubmit={handleAddSocial} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-800/60">
          <select
            value={newPlatform}
            onChange={(e) => setNewPlatform(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
          >
            {SUPPORTED_PLATFORMS.map(p => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
          <input
            type="text"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="Paste link URL (e.g. linkedin.com/in/...)"
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Link</span>
          </button>
        </form>
      </div>

      {/* Institutional Privacy & Visibility Settings */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
            Privacy & Directory Visibility Controls
          </h4>
        </div>

        {/* Directory Visibility Toggle */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800">
          <div>
            <div className="text-xs font-semibold text-white flex items-center gap-2">
              <span>Directory Discoverability</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                profile.is_directory_visible !== false
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              }`}>
                {profile.is_directory_visible !== false ? 'Public' : 'Hidden'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Allow other verified IBA RU alumni to discover your profile in search, batch, and company rosters.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onProfileChange({ is_directory_visible: profile.is_directory_visible === false ? true : false })}
            className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
              profile.is_directory_visible !== false ? 'bg-blue-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                profile.is_directory_visible !== false ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Email Visibility */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800">
          <div>
            <div className="text-xs font-semibold text-white flex items-center gap-1.5">
              <span>Show Email to Logged-in Alumni</span>
              <span className="text-[10px] font-mono text-slate-500">🔒 Private by Default</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              If disabled, alumni can only connect with you via LinkedIn or your approved social links.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onProfileChange({ is_email_public: !profile.is_email_public })}
            className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
              profile.is_email_public ? 'bg-blue-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                profile.is_email_public ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Protected Institutional Identifiers Notice */}
        <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800/80 text-[11px] text-slate-400 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
            <Lock className="w-3.5 h-3.5 text-blue-400" />
            <span>Institutional Data Protection Policy</span>
          </div>
          <p>
            • Student ID and institutional registrar roll numbers are strictly encrypted and never published in the public directory.
          </p>
          <p>
            • Residential home addresses are never requested or stored; only City and Country are displayed.
          </p>
        </div>
      </div>
    </div>
  );
};
