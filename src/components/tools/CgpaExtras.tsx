import React, { useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Field, Notice, Panel, SectionTitle, ghostBtn, inputCls } from './ui';
import { GRADES, MAX_GPA, gradePoint, round2 } from './cgpa';

/**
 * Two calculators that the best grade apps pair with a CGPA planner:
 *  - Course grade: weighted marks so far, and the score needed in the parts
 *    still to come for each letter grade (the "what do I need in the final?"
 *    question).
 *  - Retake / improvement what-if: how replacing one grade moves the CGPA.
 */

export interface GradePart {
  name: string;
  weight: string; // % of the course
  score: string; // marks obtained ('' = not taken yet)
  outOf: string;
}

export const DEFAULT_PARTS: GradePart[] = [
  { name: 'Attendance', weight: '10', score: '', outOf: '10' },
  { name: 'Class tests / quizzes', weight: '15', score: '', outOf: '15' },
  { name: 'Assignment & presentation', weight: '15', score: '', outOf: '15' },
  { name: 'Mid-term', weight: '20', score: '', outOf: '20' },
  { name: 'Final exam', weight: '40', score: '', outOf: '40' },
];

/** Lower bound (%) of each letter grade, from the IBA RU scale's ranges. */
const THRESHOLDS: Array<{ letter: string; min: number }> = GRADES.filter((g) => g.point > 0).map((g) => ({
  letter: g.letter,
  min: Number((g.range.match(/\d+/) || ['0'])[0]),
}));

const n = (v: string) => {
  const x = parseFloat(v);
  return Number.isFinite(x) ? x : NaN;
};

export const CourseGradeCalculator: React.FC<{ parts: GradePart[]; onChange: (parts: GradePart[]) => void }> = ({ parts, onChange }) => {
  const calc = useMemo(() => {
    let earned = 0; // percentage points of the course already earned
    let doneWeight = 0;
    let totalWeight = 0;
    for (const p of parts) {
      const w = n(p.weight);
      if (!(w > 0)) continue;
      totalWeight += w;
      const s = n(p.score);
      const o = n(p.outOf);
      if (Number.isFinite(s) && o > 0) {
        earned += (Math.min(s, o) / o) * w;
        doneWeight += w;
      }
    }
    const left = totalWeight - doneWeight;
    const current = doneWeight ? (earned / doneWeight) * 100 : NaN;
    const needs = THRESHOLDS.map((t) => {
      const need = left > 0 ? ((t.min - earned) / left) * 100 : NaN;
      return { ...t, need, secured: earned >= t.min, reachable: left > 0 ? need <= 100 : earned >= t.min };
    });
    return { earned, doneWeight, totalWeight, left, current, needs };
  }, [parts]);

  const set = (i: number, patch: Partial<GradePart>) => onChange(parts.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const currentLetter = THRESHOLDS.find((t) => calc.current >= t.min)?.letter;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-4 sm:gap-5">
      <Panel>
        <SectionTitle>Course marks</SectionTitle>
        <p className="text-xs text-slate-400 mb-3">Set the weights from your course outline. Leave the score blank for parts you haven't taken yet.</p>
        <div className="space-y-2">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_28px] sm:grid-cols-[minmax(0,1fr)_64px_64px_64px_28px] gap-2 text-[11px] font-semibold text-slate-500 px-0.5">
            <span className="hidden sm:block">Part</span><span className="text-center">Weight %</span><span className="text-center">Score</span><span className="text-center">Out of</span><span />
          </div>
          {parts.map((p, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_28px] sm:grid-cols-[minmax(0,1fr)_64px_64px_64px_28px] gap-2 items-center border-b border-slate-800/70 pb-2 sm:border-0 sm:pb-0">
              <input aria-label="Part" placeholder="Part name" value={p.name} onChange={(e) => set(i, { name: e.target.value })} className={`${inputCls} mt-0 col-span-4 sm:col-span-1`} />
              <input aria-label="Weight" inputMode="decimal" value={p.weight} onChange={(e) => set(i, { weight: e.target.value })} className={`${inputCls} mt-0 px-2 text-center`} />
              <input aria-label="Score" inputMode="decimal" placeholder="—" value={p.score} onChange={(e) => set(i, { score: e.target.value })} className={`${inputCls} mt-0 px-2 text-center`} />
              <input aria-label="Out of" inputMode="decimal" value={p.outOf} onChange={(e) => set(i, { outOf: e.target.value })} className={`${inputCls} mt-0 px-2 text-center`} />
              <button type="button" aria-label="Remove part" onClick={() => onChange(parts.filter((_, j) => j !== i))} className="text-slate-500 hover:text-red-400 cursor-pointer flex justify-center">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <button type="button" onClick={() => onChange([...parts, { name: '', weight: '', score: '', outOf: '' }])} className={ghostBtn}><Plus className="w-3.5 h-3.5" /> Part</button>
          <button type="button" onClick={() => onChange(DEFAULT_PARTS)} className={ghostBtn}>Reset</button>
          <span className={`text-xs ml-auto ${Math.abs(calc.totalWeight - 100) < 0.01 ? 'text-slate-500' : 'text-amber-300'}`}>Weights total {round2(calc.totalWeight)}%</span>
        </div>
      </Panel>

      <Panel>
        <SectionTitle>What you need</SectionTitle>
        {calc.doneWeight === 0 ? (
          <Notice>Enter the scores you already have to see what you need in the rest.</Notice>
        ) : (
          <>
            <div className="surface-card p-4 mb-3">
              <p className="text-xs uppercase tracking-[0.16em] font-bold text-slate-400">So far</p>
              <p className="font-display text-3xl font-black text-white mt-1">
                {round2(calc.current).toFixed(1)}%
                {currentLetter && <span className="text-base font-bold text-brand-300 ml-2">{currentLetter} pace</span>}
              </p>
              <p className="text-xs text-slate-400 mt-1">{round2(calc.earned).toFixed(1)} of {round2(calc.doneWeight)} marks earned. {round2(calc.left)} marks still to come.</p>
            </div>
            {calc.left > 0 ? (
              <ul className="space-y-1.5">
                {calc.needs.map((t) => (
                  <li key={t.letter} className="grid grid-cols-[44px_minmax(0,1fr)_auto] gap-3 items-center rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-1.5">
                    <span className="text-sm font-bold text-white">{t.letter}</span>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${t.secured ? 'bg-brand-500' : t.reachable ? 'bg-accent-blue' : 'bg-red-500/60'}`} style={{ width: `${t.secured ? 100 : Math.max(4, Math.min(100, t.need))}%` }} />
                    </div>
                    <span className={`text-xs font-semibold ${t.secured ? 'text-brand-300' : t.reachable ? 'text-slate-200' : 'text-red-300'}`}>
                      {t.secured ? 'Secured' : t.reachable ? `${Math.max(0, Math.ceil(t.need))}% in the rest` : 'Out of reach'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Notice>All parts are scored: your course total is {round2(calc.earned).toFixed(1)}%.</Notice>
            )}
          </>
        )}
        <p className="text-[11px] text-slate-500 mt-3">Grade cut-offs: A+ 80%, A 75%, A- 70%, B+ 65%, B 60%, B- 55%, C+ 50%, C 45%, D 40%.</p>
      </Panel>
    </div>
  );
};

// ------------------------------------------------------------------ retake

export interface RetakeState {
  cgpa: string;
  credits: string;
  oldGrade: string;
  newGrade: string;
  courseCredits: string;
}

export const RetakeWhatIf: React.FC<{ value: RetakeState; onChange: (v: RetakeState) => void; defaults: { cgpa: number; credits: number } }> = ({ value, onChange, defaults }) => {
  const cgpa = Number.isFinite(n(value.cgpa)) ? n(value.cgpa) : defaults.cgpa;
  const credits = n(value.credits) > 0 ? n(value.credits) : defaults.credits;
  const oldP = gradePoint(value.oldGrade);
  const newP = gradePoint(value.newGrade);
  const cc = n(value.courseCredits) > 0 ? n(value.courseCredits) : 3;
  const ready = cgpa > 0 && cgpa <= MAX_GPA && credits >= cc && oldP !== null && newP !== null;
  const after = ready ? (cgpa * credits - (oldP as number) * cc + (newP as number) * cc) / credits : NaN;
  const set = (patch: Partial<RetakeState>) => onChange({ ...value, ...patch });

  return (
    <Panel>
      <SectionTitle>Retake or improvement what-if</SectionTitle>
      <p className="text-xs text-slate-400 mb-3">See how replacing one course grade changes your CGPA. Check your department's rules first: some count the better grade, some cap the improved grade.</p>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Field label="Current CGPA"><input inputMode="decimal" placeholder={defaults.cgpa ? defaults.cgpa.toFixed(2) : '3.20'} value={value.cgpa} onChange={(e) => set({ cgpa: e.target.value })} className={inputCls} /></Field>
        <Field label="Credits done"><input inputMode="numeric" placeholder={defaults.credits ? String(defaults.credits) : '60'} value={value.credits} onChange={(e) => set({ credits: e.target.value })} className={inputCls} /></Field>
        <Field label="Old grade">
          <select value={value.oldGrade} onChange={(e) => set({ oldGrade: e.target.value })} className={inputCls}>
            <option value="">Select</option>
            {GRADES.map((g) => <option key={g.letter} value={g.letter}>{g.letter}</option>)}
          </select>
        </Field>
        <Field label="New grade">
          <select value={value.newGrade} onChange={(e) => set({ newGrade: e.target.value })} className={inputCls}>
            <option value="">Select</option>
            {GRADES.map((g) => <option key={g.letter} value={g.letter}>{g.letter}</option>)}
          </select>
        </Field>
        <Field label="Course credits"><input inputMode="numeric" value={value.courseCredits} onChange={(e) => set({ courseCredits: e.target.value })} className={inputCls} /></Field>
      </div>
      {ready && (
        <div className="surface-card p-4 mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className="font-display text-3xl font-black text-white">{round2(after).toFixed(2)}</p>
          <p className={`text-sm font-semibold ${after >= cgpa ? 'text-brand-300' : 'text-red-300'}`}>
            {after >= cgpa ? '+' : ''}{round2(after - cgpa).toFixed(2)} from {cgpa.toFixed(2)}
          </p>
          <p className="w-full text-xs text-slate-400">Replacing {value.oldGrade} with {value.newGrade} in a {cc}-credit course, over {credits} credits.</p>
        </div>
      )}
    </Panel>
  );
};
