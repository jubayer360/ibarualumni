import React, { lazy, Suspense } from 'react';
import { ArrowRight } from 'lucide-react';
import { linkProps } from '../../lib/router';
import { TOOLS, ToolId, ToolMark } from './toolIdentity';

export { TOOLS } from './toolIdentity';
export type { ToolId } from './toolIdentity';

const CgpaPlanner = lazy(() => import('./CgpaPlanner').then((m) => ({ default: m.CgpaPlanner })));
const TrackersTool = lazy(() => import('./TrackersTool').then((m) => ({ default: m.TrackersTool })));
const AskAlumnus = lazy(() => import('./AskAlumnus').then((m) => ({ default: m.AskAlumnus })));
const OpportunitiesBoard = lazy(() => import('./OpportunitiesBoard').then((m) => ({ default: m.OpportunitiesBoard })));
const CvBuilder = lazy(() => import('./CvBuilder').then((m) => ({ default: m.CvBuilder })));
const AtsChecker = lazy(() => import('./AtsChecker').then((m) => ({ default: m.AtsChecker })));
const CoverPageTool = lazy(() => import('./CoverPageTool').then((m) => ({ default: m.CoverPageTool })));

interface ToolsViewProps {
  tool: string;
  onNavigate: (tab: string, param?: string) => void;
}

export const ToolsView: React.FC<ToolsViewProps> = ({ tool, onNavigate }) => {
  const active = TOOLS.find((t) => t.id === tool);
  const open = (id: ToolId) => onNavigate('tools', id);

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 animate-in fade-in duration-200">
      <header className="mb-6">
        <div className="flex items-start gap-4">
          {active && <ToolMark tool={active} size="lg" className="mt-1 hidden sm:inline-flex" />}
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.2em] mb-2 text-brand-400" style={active ? { color: active.accent } : undefined}>
              Member tools{active ? ` · ${active.label}` : ''}
            </p>
            <h1 className="flex items-center gap-3 text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
              {active && <ToolMark tool={active} size="md" className="inline-flex sm:hidden" />}
              {active ? active.label : 'Plan, apply, get ahead.'}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 mt-2.5 max-w-3xl leading-relaxed">
              {active ? active.blurb : 'Tools for IBA RU students and alumni. Everything you save here is private to your account.'}
            </p>
          </div>
        </div>

        <div role="tablist" aria-label="Member tools" className="no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 mt-5 overflow-x-auto sm:flex-wrap">
          <a
            {...linkProps('tools', onNavigate)}
            role="tab"
            aria-selected={!active}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              !active
                ? 'bg-[#157F4A] text-white shadow-md shadow-brand-600/25'
                : 'bg-slate-900/80 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700'
            }`}
          >
            All tools
          </a>
          {TOOLS.map((t) => {
            const on = active?.id === t.id;
            return (
            <a
              key={t.id}
              {...linkProps('tools', onNavigate, t.id)}
              role="tab"
              aria-selected={on}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                on ? 'text-white' : 'bg-slate-900/80 text-slate-300 hover:text-white border-slate-800 hover:border-slate-700'
              }`}
              style={on ? { background: `${t.accent}26`, borderColor: `${t.accent}80` } : undefined}
            >
              <t.icon className="w-3.5 h-3.5" style={{ color: t.accent }} aria-hidden="true" />
              {t.label}
            </a>
            );
          })}
        </div>
      </header>

      {!active && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {TOOLS.map((t) => (
            <a
              key={t.id}
              {...linkProps('tools', onNavigate, t.id)}
              className="surface-card surface-card--interactive group relative overflow-hidden p-5 flex items-start gap-4 cursor-pointer"
            >
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-0.5" style={{ background: `linear-gradient(90deg, transparent, ${t.accent}, transparent)` }} />
              <ToolMark tool={t} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-bold text-white flex items-center gap-1.5">
                  {t.label}
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 transition-transform group-hover:translate-x-0.5" style={{ color: t.accent }} />
                </p>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">{t.blurb}</p>
              </div>
            </a>
          ))}
        </div>
      )}

      <Suspense fallback={<div className="min-h-[40vh]" role="status" aria-label="Loading" />}>
        {active?.id === 'cgpa' && <CgpaPlanner />}
        {active?.id === 'trackers' && <TrackersTool />}
        {active?.id === 'ask' && <AskAlumnus />}
        {active?.id === 'opportunities' && <OpportunitiesBoard onOpenTrackers={() => open('trackers')} />}
        {active?.id === 'cv' && <CvBuilder onOpenAts={() => open('ats')} />}
        {active?.id === 'ats' && <AtsChecker onOpenCv={() => open('cv')} />}
        {active?.id === 'cover' && <CoverPageTool />}
      </Suspense>
    </div>
  );
};
