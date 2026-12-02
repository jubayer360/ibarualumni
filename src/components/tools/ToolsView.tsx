import React, { lazy, Suspense } from 'react';
import { Calculator, ListChecks, MessageCircleQuestion, Briefcase, FileText, ScanSearch, BookOpen, ArrowRight } from 'lucide-react';
import { linkProps } from '../../lib/router';

const CgpaPlanner = lazy(() => import('./CgpaPlanner').then((m) => ({ default: m.CgpaPlanner })));
const TrackersTool = lazy(() => import('./TrackersTool').then((m) => ({ default: m.TrackersTool })));
const AskAlumnus = lazy(() => import('./AskAlumnus').then((m) => ({ default: m.AskAlumnus })));
const OpportunitiesBoard = lazy(() => import('./OpportunitiesBoard').then((m) => ({ default: m.OpportunitiesBoard })));
const CvBuilder = lazy(() => import('./CvBuilder').then((m) => ({ default: m.CvBuilder })));
const AtsChecker = lazy(() => import('./AtsChecker').then((m) => ({ default: m.AtsChecker })));
const CoverPageTool = lazy(() => import('./CoverPageTool').then((m) => ({ default: m.CoverPageTool })));

export type ToolId = 'cgpa' | 'trackers' | 'ask' | 'opportunities' | 'cv' | 'ats' | 'cover';

export const TOOLS: Array<{ id: ToolId; label: string; blurb: string; icon: React.ElementType }> = [
  { id: 'cgpa', label: 'CGPA planner', blurb: 'See the GPA you need each semester to hit your target.', icon: Calculator },
  { id: 'trackers', label: 'Trackers', blurb: 'Exam weeks, internship and job applications, goals.', icon: ListChecks },
  { id: 'ask', label: 'Ask an alumnus', blurb: 'Request career advice or a CV review from alumni.', icon: MessageCircleQuestion },
  { id: 'opportunities', label: 'Opportunities', blurb: 'Jobs and internships shared by alumni.', icon: Briefcase },
  { id: 'cv', label: 'CV builder', blurb: 'An ATS-friendly CV, ready to save as PDF.', icon: FileText },
  { id: 'ats', label: 'ATS checker', blurb: 'Match your CV against a job description.', icon: ScanSearch },
  { id: 'cover', label: 'Cover page', blurb: 'Report and assignment cover pages in a minute.', icon: BookOpen },
];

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
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-400 mb-2">
          Member tools{active ? ` · ${active.label}` : ''}
        </p>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
          {active ? active.label : 'Plan, apply, get ahead.'}
        </h1>
        <p className="text-sm sm:text-base text-slate-300 mt-2.5 max-w-3xl leading-relaxed">
          {active ? active.blurb : 'Tools for IBA RU students and alumni. Everything you save here is private to your account.'}
        </p>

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
          {TOOLS.map((t) => (
            <a
              key={t.id}
              {...linkProps('tools', onNavigate, t.id)}
              role="tab"
              aria-selected={active?.id === t.id}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                active?.id === t.id
                  ? 'bg-[#157F4A] text-white shadow-md shadow-brand-600/25'
                  : 'bg-slate-900/80 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700'
              }`}
            >
              {t.label}
            </a>
          ))}
        </div>
      </header>

      {!active && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            return (
              <a
                key={t.id}
                {...linkProps('tools', onNavigate, t.id)}
                className="surface-card surface-card--interactive p-5 flex items-start gap-4 cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-brand-500/15 border border-brand-500/25 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-brand-300" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-bold text-white flex items-center gap-1.5">
                    {t.label}
                    <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                  </p>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">{t.blurb}</p>
                </div>
              </a>
            );
          })}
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
