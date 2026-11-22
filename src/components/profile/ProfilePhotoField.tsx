import React, { useRef, useState } from 'react';
import { User, Upload } from 'lucide-react';
import { compressProfilePhoto } from '../../lib/compress-image';

interface ProfilePhotoFieldProps {
  preview?: string;
  onChange: (photo: Blob, previewUrl: string) => void;
}

export const ProfilePhotoField: React.FC<ProfilePhotoFieldProps> = ({ preview, onChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const choose = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const photo = await compressProfilePhoto(file);
      onChange(photo, URL.createObjectURL(photo));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Choose a photo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-brand-500/25 bg-slate-900/50 p-4">
      <div className="mb-3">
        <p className="text-xs font-semibold text-slate-200">Profile photo</p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Any image size is fine. It is compressed automatically below 900 KB.
        </p>
      </div>
      <div className="flex items-center gap-4">
        <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#18181b] border border-white/10 flex-shrink-0">
          {preview ? (
            <img src={preview} alt="" className="w-full h-full object-cover object-top" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-600">
              <User className="w-8 h-8" strokeWidth={1.75} />
            </div>
          )}
        </div>
        <div>
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={choose} />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-60 text-white text-sm font-semibold"
          >
            <Upload className="w-4 h-4" />
            {busy ? 'Preparing photo...' : preview ? 'Change photo' : 'Upload photo'}
          </button>
          {error && <p className="mt-1.5 text-[11px] text-rose-300">{error}</p>}
        </div>
      </div>
    </div>
  );
};
