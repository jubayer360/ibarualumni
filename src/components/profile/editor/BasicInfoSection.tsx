import React, { useRef } from 'react';
import { User, Lock, Upload, Trash2 } from 'lucide-react';
import { AlumniProfile } from '../../../types/database.types';

interface BasicInfoSectionProps {
  profile: Partial<AlumniProfile>;
  batchName?: string;
  batchCode?: string;
  studentId?: string;
  onChange: (updates: Partial<AlumniProfile>) => void;
}

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=300',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=300',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=300',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=300'
];

export const BasicInfoSection: React.FC<BasicInfoSectionProps> = ({
  profile,
  batchName = 'BBA 04',
  batchCode = 'BB4',
  studentId = '04021',
  onChange
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('File size exceeds 5MB limit. Please select a smaller JPG or PNG image.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          onChange({ avatar_url: event.target.result as string });
        }
      };
      reader.readAsDataURL(file);
    }
  };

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

      {/* Profile Photo Management */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
        <label className="block text-xs font-semibold text-slate-300 mb-2">
          Profile Photo
        </label>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-20 h-20 rounded-2xl overflow-hidden bg-slate-800 border-2 border-blue-500/30 flex-shrink-0 shadow-lg relative flex items-center justify-center">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Profile avatar preview"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-tr from-blue-700 via-indigo-600 to-sky-500 flex items-center justify-center font-bold text-white text-2xl font-mono">
                {profile.display_name?.charAt(0) || 'A'}
              </div>
            )}
          </div>

          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/png, image/jpeg, image/webp"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload New</span>
              </button>

              {profile.avatar_url && (
                <button
                  type="button"
                  onClick={() => onChange({ avatar_url: undefined })}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-rose-400 text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Photo</span>
                </button>
              )}
            </div>

            <p className="text-[11px] text-slate-400">
              JPG or PNG format. Maximum 5MB. Photo updates in real time in your live public preview.
            </p>

            {/* Quick avatar presets for demo convenience */}
            <div className="flex items-center gap-2 pt-1">
              <span className="text-[10px] font-mono text-slate-500 uppercase">Presets:</span>
              <div className="flex items-center gap-1.5">
                {AVATAR_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onChange({ avatar_url: preset })}
                    className="w-6 h-6 rounded-full overflow-hidden border border-slate-700 hover:border-blue-400 transition-all hover:scale-110"
                    title={`Select preset ${idx + 1}`}
                  >
                    <img src={preset} alt={`Preset ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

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
          placeholder="e.g. Tanveer Rahman"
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
                {batchName} ({batchCode})
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 font-mono">
              Institute of Business Administration, University of Rajshahi
            </p>
          </div>
          <div className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20 flex-shrink-0">
            <Lock className="w-3 h-3 text-emerald-400" />
            <span>Verified Identity</span>
          </div>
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
            value={profile.private_email || 'tanveer.rahman@iba.edu.bd'}
            onChange={(e) => onChange({ private_email: e.target.value })}
            placeholder="tanveer.rahman@iba.edu.bd"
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
