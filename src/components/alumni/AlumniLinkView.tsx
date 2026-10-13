import React, { useState } from 'react';
import { CheckCircle2, Copy, Mail } from 'lucide-react';
import { alumniInviteService } from '../../services/alumni-invite-service';

export const AlumniLinkView: React.FC = () => {
  const [email, setEmail] = useState('');
  const [sentLink, setSentLink] = useState('');
  const [sentEmail, setSentEmail] = useState('');
  const [copied, setCopied] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const invite = alumniInviteService.create(email);
    setSentEmail(invite.email);
    setSentLink(alumniInviteService.linkFor(invite.token));
    setCopied(false);
    setEmail('');
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(sentLink);
    setCopied(true);
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-12 animate-in fade-in duration-200">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-300 text-xs font-medium mb-3">
          <Mail className="w-3.5 h-3.5 text-blue-400" />
          <span>Alumni submission link</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Alumni</h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
          Send a private link. The alumnus opens it and submits their own profile.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-panel p-6 sm:p-8 rounded-2xl border border-blue-500/25 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Alumni email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="alumnus@email.com"
            className="w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
          />
        </div>
        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-[#0066FF] hover:bg-blue-600 text-white font-semibold text-sm"
        >
          Send link
        </button>
      </form>

      {sentLink && (
        <div className="mt-4 glass-panel p-5 rounded-2xl border border-emerald-500/30 space-y-3">
          <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            <span>Link sent to {sentEmail}</span>
          </div>
          <p className="text-xs text-slate-400">
            They open this link and fill in their own details. This browser has no mail server, so the link is shown here as well.
          </p>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={sentLink}
              className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-[11px] text-slate-200 font-mono"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-200 hover:text-white flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
