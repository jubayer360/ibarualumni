import React from 'react';
import { User, Lock } from 'lucide-react';
import { AlumniProfile } from '../../../types/database.types';
import { ProfilePhotoField } from '../ProfilePhotoField';

interface BasicInfoSectionProps {
  profile: Partial<AlumniProfile>;
  batchName?: string;
  batchCode?: string;
  studentId?: string;
  onChange: (updates: Partial<AlumniProfile>) => void;
}

export const BasicInfoSection: React.FC<BasicInfoSectionProps> = ({
  profile,
  batchName = '',
  batchCode: _batchCode = '',
  studentId = '',
  onChange
}) => {
  const bioLength = profile.bio?.length || 0;
  const maxBioLength = 500;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <User className="w-4 h-4 text-blue-400" />
          <span>Basic Information</span>
        </h3>
        <p className="text-xs text-slate-400 mt-1">
          Your official institutional identity and introductory bio visible to the IBA network.
        </p>
      </div>

      <ProfilePhotoField
        preview={profile.avatar_url}
        onChange={(_photo, previewUrl) => onChange({ avatar_url: previewUrl })}
      />

      {/* Full Official Name */}
      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
          Full Official Name
        </label>
        <input
          type="text"
          value={profile.official_name || profile.display_name || ''}
          onChange={(e) => onChange({ 
            official_name: e.target.value,
            display_name: e.target.value
          })}
          placeholder="Your full name"
          className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
        />
        <p className="text-[11px] text-slate-500 mt-1">
          Your canonical name as recognized by IBA and professional peers.
        </p>
      </div>

      {/* Verified Batch (Read-Only) */}
      <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <span>Academic Batch Association</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                {batchName || 'Not linked'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 font-mono">
              Institute of Business Administration, University of Rajshahi
            </p>
          </div>
          {(batchName || studentId) && (
            <div className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20 flex-shrink-0">
              <Lock className="w-3 h-3 text-emerald-400" />
              <span>Verified Identity</span>
            </div>
          )}
        </div>
        <p className="text-[11px] text-slate-500 mt-2 border-t border-slate-800/60 pt-2">
          Batch is linked to official registrar archives and cannot be modified arbitrarily.
        </p>
      </div>

      {/* Institutional Contact Email & Student ID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center justify-between">
            <span>Contact Email</span>
            <span className="text-[10px] font-mono text-slate-500">🔒 Private by default</span>
          </label>
          <input
            type="email"
            value={profile.private_email || ''}
            onChange={(e) => onChange({ private_email: e.target.value })}
            placeholder="name@email.com"
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center justify-between">
            <span>Institutional Student ID</span>
            <span className="text-[10px] font-mono text-slate-500">🔒 Encrypted</span>
          </label>
          <div className="relative">
            <input
              type="text"
              readOnly
              value={studentId}
              className="w-full bg-slate-900/60 border border-slate-800/80 rounded-xl px-3.5 py-2.5 text-sm text-slate-400 font-mono cursor-not-allowed"
            />
            <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3.5 top-3.5" />
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">
            Protected under IBA RU Directory Privacy Policies. Never shown on the public directory.
          </span>
        </div>
      </div>

      {/* Short Bio */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-slate-300">
            Professional Bio
          </label>
          <span className={`text-[11px] font-mono ${bioLength > maxBioLength ? 'text-rose-400 font-bold' : 'text-slate-400'}`}>
            {bioLength} / {maxBioLength}
          </span>
        </div>
        <textarea
          rows={4}
          value={profile.bio || ''}
          onChange={(e) => onChange({ bio: e.target.value })}
          placeholder="Tell the IBA network about your professional journey, interests, or what you currently work on."
          className="w-full bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60 resize-none leading-relaxed"
        />
        <p className="text-[11px] text-slate-500 mt-1">
          A concise summary of your current professional focus, expertise, and leadership endeavors.
        </p>
      </div>
    </div>
  );
};
