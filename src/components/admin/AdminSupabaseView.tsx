import React, { useState, useEffect } from 'react';
import { 
  Database, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  RefreshCw, 
  Check, 
  ExternalLink, 
  Key, 
  Globe, 
  ShieldCheck, 
  HelpCircle,
  Eye,
  EyeOff,
  Server
} from 'lucide-react';
import { 
  supabaseDataService, 
  SupabaseServiceStatus 
} from '../../services/supabase-data-service';
import { 
  getActiveSupabaseUrl, 
  getActiveSupabaseKey, 
  updateSupabaseCredentials, 
  resetSupabaseCredentials,
  isCustomCredentialsSet,
  SupabaseHealthReport
} from '../../lib/supabase';
import { ROLE_LABELS } from '../../lib/access';

export const AdminSupabaseView: React.FC = () => {
  const [report, setReport] = useState<SupabaseHealthReport | null>(null);
  const [isRunningDiag, setIsRunningDiag] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Form states for credentials
  const [urlInput, setUrlInput] = useState(() => getActiveSupabaseUrl());
  const [keyInput, setKeyInput] = useState(() => getActiveSupabaseKey());
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Run diagnostics on mount
  useEffect(() => {
    handleRunDiagnostics();
  }, []);

  const handleRunDiagnostics = async () => {
    setIsRunningDiag(true);
    try {
      const res = await supabaseDataService.runDiagnostics();
      setReport(res);
    } catch (err) {
      console.error('Error running diagnostics:', err);
    } finally {
      setIsRunningDiag(false);
    }
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateSupabaseCredentials(urlInput, keyInput);
    if (res.success) {
      setSaveError(null);
      setSaveSuccessMsg('Publishable credentials saved in this browser. Re-running diagnostics...');
      setTimeout(() => setSaveSuccessMsg(null), 3500);
      await handleRunDiagnostics();
    } else {
      setSaveSuccessMsg(null);
      setSaveError(res.message);
    }
  };

  const handleResetCredentials = async () => {
    resetSupabaseCredentials();
    setUrlInput(getActiveSupabaseUrl());
    setKeyInput(getActiveSupabaseKey());
    setSaveSuccessMsg('Reset to default environment variables.');
    setTimeout(() => setSaveSuccessMsg(null), 3000);
    await handleRunDiagnostics();
  };

  // Derive project reference from URL (e.g. hstjsaktlmvhwiqbirgh)
  const projectRef = (() => {
    const activeUrl = getActiveSupabaseUrl();
    try {
      const parsed = new URL(activeUrl);
      return parsed.hostname.split('.')[0] || 'default';
    } catch {
      return 'project';
    }
  })();

  const projectUrl = `https://supabase.com/dashboard/project/${projectRef}`;

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* 1. Header Overview Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-[#070E24] via-[#0B1536] to-[#070E24] border border-blue-500/20 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center flex-shrink-0 text-blue-400">
              <Database className="w-6 h-6 stroke-[1.8]" />
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-xl font-bold text-white tracking-tight">
                  Supabase Cloud Postgres Connection
                </h2>
                {report && (
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
                    report.overallStatus === 'connected'
                      ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-400'
                      : 'bg-red-500/15 border border-red-500/40 text-red-400'
                  }`}>
                    {report.overallStatus === 'connected' && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {report.overallStatus === 'missing_config' && <XCircle className="w-3.5 h-3.5" />}
                    {report.overallStatus === 'error' && <XCircle className="w-3.5 h-3.5" />}
                    <span>
                      {report.overallStatus === 'connected' && 'Connected'}
                      {report.overallStatus === 'missing_config' && 'Not Configured'}
                      {report.overallStatus === 'error' && 'Connection Error'}
                    </span>
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Direct integration with Supabase for canonical alumni records, companies, and batch datasets.
              </p>
              <div className="flex items-center gap-4 mt-3 text-xs font-mono text-slate-400">
                <span className="flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-slate-300 truncate max-w-xs">{getActiveSupabaseUrl()}</span>
                </span>
                <span className="text-slate-600">|</span>
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                  <span>Auth: {report?.connectionVerified ? 'Reachable' : 'Checking...'}</span>
                </span>
                <span className="text-slate-600">|</span>
                <span>
                  Role: {report?.sessionRole ? ROLE_LABELS[report.sessionRole] : 'Signed out'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleRunDiagnostics}
              disabled={isRunningDiag}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 hover:border-blue-500 flex items-center gap-2 transition-all cursor-pointer shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRunningDiag ? 'animate-spin' : ''}`} />
              <span>{isRunningDiag ? 'Testing Connection...' : 'Test Connection'}</span>
            </button>

            <a
              href={projectUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#0066FF] hover:bg-[#0055DD] text-white flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-blue-600/25"
            >
              <span>Open Supabase project</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {report && report.connectionVerified && report.hasPermissionIssues && (
        <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-700/80 shadow-xl space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center flex-shrink-0 text-blue-300">
              <ShieldCheck className="w-5 h-5 stroke-[2]" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-bold text-white">
                Row Level Security is active
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                The publishable key can reach Supabase, and protected tables stay hidden until someone signs in.
                Access is limited to Super Admin, Admin, Alumni, and Viewer through <code className="text-blue-300 font-mono">public.user_roles</code>.
                Schema changes belong in <code className="text-blue-300 font-mono">supabase/migrations</code>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Table Diagnostics Matrix */}
      <div className="bg-[#050A18]/90 border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
          <div>
            <h3 className="text-base font-bold text-white">Database Tables Health</h3>
            <p className="text-xs text-slate-400">Live query status on each Supabase table with the active API key.</p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {report?.tables.filter(t => t.status === 'ok').length || 0} / {report?.tables.length || 0} Tables Accessible
          </span>
        </div>

        {report && report.tables.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                  <th className="pb-3 font-semibold">Table Name</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Records</th>
                  <th className="pb-3 font-semibold">Details / Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {report.tables.map((t) => (
                  <tr key={t.tableName} className="hover:bg-slate-900/40 transition-colors">
                    <td className="py-3 font-semibold text-white">
                      {t.tableName}
                    </td>
                    <td className="py-3">
                      {t.status === 'ok' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" /> OK
                        </span>
                      )}
                      {t.status === 'protected' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                          <ShieldCheck className="w-3 h-3" /> RLS
                        </span>
                      )}
                      {t.status === 'missing' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/15 text-red-400 border border-red-500/30">
                          <XCircle className="w-3 h-3" /> Missing
                        </span>
                      )}
                      {t.status === 'error' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                          <XCircle className="w-3 h-3" /> Failed
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-slate-300">
                      {t.rowCount !== undefined ? `${t.rowCount} rows` : '-'}
                    </td>
                    <td className="py-3 text-slate-400 text-[11px] truncate max-w-md">
                      {t.hint || t.errorMessage || (t.status === 'ok' ? 'Visible to this session' : '-')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-400">
            Click "Test Connection" to inspect database tables.
          </div>
        )}
      </div>

      {/* 4. Custom Credentials Switcher */}
      <div className="p-6 rounded-2xl bg-[#060B1C]/90 border border-slate-800/80 shadow-xl space-y-4">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Key className="w-4 h-4 text-purple-400" />
            <span>Supabase Credentials Configuration</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Defaults come from .env.local. A browser override accepts the publishable key only.
          </p>
        </div>

        {saveSuccessMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium flex items-center gap-2">
            <Check className="w-4 h-4 flex-shrink-0" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {saveError && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        <form onSubmit={handleSaveCredentials} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              Supabase Project URL
            </label>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://your-project.supabase.co"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1 flex items-center justify-between">
              <span>Supabase publishable key</span>
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer"
              >
                {showKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showKey ? 'Hide Key' : 'Reveal Key'}</span>
              </button>
            </label>
            <input
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="sb_publishable_... or the legacy anon key"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#0066FF] hover:bg-[#0055DD] text-white transition-all cursor-pointer shadow-md shadow-blue-600/25"
            >
              Save & Test Credentials
            </button>

            {isCustomCredentialsSet() && (
              <button
                type="button"
                onClick={handleResetCredentials}
                className="px-4 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Reset to Default
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
