import React, { useState } from 'react';
import { Landmark, KeyRound, Lock, Eye, EyeOff, ArrowRight, ArrowLeft, ShieldAlert, ShieldCheck } from 'lucide-react';
import { adminAuthService } from '../../services/admin-auth-service';

interface AdminLoginViewProps {
  onLoginSuccess: () => void;
  onBackToPublic: () => void;
}

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({
  onLoginSuccess,
  onBackToPublic
}) => {
  const [keyOrEmail, setKeyOrEmail] = useState('superadmin');
  const [password, setPassword] = useState('ibaisascam!');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage('');

    try {
      const res = await adminAuthService.login(keyOrEmail, password, rememberMe);
      if (res.success) {
        onLoginSuccess();
      } else {
        setErrorMessage(res.error || 'Authentication failed. Please verify credentials.');
      }
    } catch {
      setErrorMessage('An unexpected error occurred during authentication.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#040711] flex flex-col justify-center items-center px-4 sm:px-6 relative selection:bg-blue-600 selection:text-white overflow-hidden py-10">
      {/* Planetary Orbitals Background matching reference image */}
      <div className="celestial-orbit-left" />
      <div className="celestial-orbit-right" />

      {/* Back to Public Site link */}
      <div className="absolute top-6 left-6 z-20">
        <button
          onClick={onBackToPublic}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer group"
        >
          <ArrowLeft className="w-3.5 h-3.5 stroke-[2] group-hover:-translate-x-1 transition-transform" />
          <span>Back to Alumni Network</span>
        </button>
      </div>

      {/* Centered Glass Login Card */}
      <div className="w-full max-w-md relative z-10 animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-[#070D1F]/90 border border-blue-500/25 rounded-3xl p-8 sm:p-10 backdrop-blur-xl shadow-[0_16px_48px_-12px_rgba(0,0,0,0.8)]">
          {/* Institutional Logo / Brand */}
          <div className="flex flex-col items-center text-center mb-7">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center text-white mb-3.5 shadow-inner">
              <Landmark className="w-7 h-7 text-white stroke-[1.75]" />
            </div>
            <div className="font-extrabold text-white tracking-wider text-base leading-tight">
              IBA RU
            </div>
            <p className="text-[10px] text-slate-400 font-mono tracking-[0.25em] uppercase font-semibold mt-0.5">
              Alumni Network
            </p>
          </div>

          {/* Heading & Subtitle */}
          <div className="text-center mb-7">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-2">
              Superadmin Portal
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-xs mx-auto">
              Sign in to manage companies, alumni records, and database configuration.
            </p>
          </div>

          {/* Error Alert */}
          {errorMessage && (
            <div className="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2.5 text-xs text-red-300">
              <ShieldAlert className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
            {/* Superadmin Key / Email Field */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Superadmin Key or Username
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={keyOrEmail}
                  onChange={(e) => setKeyOrEmail(e.target.value)}
                  placeholder="superadmin"
                  className="w-full bg-[#0A1224] border border-slate-800 focus:border-blue-500 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none transition-colors font-mono"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="ibaisascam!"
                  className="w-full bg-[#0A1224] border border-slate-800 focus:border-blue-500 rounded-xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none transition-colors font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-500 hover:text-slate-300 absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer p-1"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded bg-[#0A1224] border-slate-700 text-blue-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                />
                <span>Keep session active</span>
              </label>

              <div className="flex items-center gap-1 text-[11px] text-blue-400/80 font-mono">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                <span>Default Access Ready</span>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm bg-[#0066FF] hover:bg-[#0055DD] text-white flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-600/30 cursor-pointer disabled:opacity-60 active:scale-[0.99]"
            >
              <span>{isLoading ? 'Authenticating...' : 'Sign In as Superadmin'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Credential Hint */}
          <div className="mt-6 pt-5 border-t border-slate-800/80 text-center">
            <p className="text-[11px] text-slate-400">
              Default Superadmin Key: <span className="font-mono text-blue-400 font-bold">superadmin</span> • Password: <span className="font-mono text-blue-400 font-bold">ibaisascam!</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
