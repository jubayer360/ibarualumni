import React, { useMemo } from 'react';
import { Plus, Trash2, Target, TrendingUp } from 'lucide-react';
import { Field, Notice, Panel, SectionTitle, dangerBtn, ghostBtn, inputCls } from './ui';
import { useToolDraft, saveLabel } from './useToolDraft';
import { CourseGradeCalculator, DEFAULT_PARTS, GradePart, RetakeState, RetakeWhatIf } from './CgpaExtras';
import {
  COURSE_CREDITS,
  DEFAULT_TOTAL_CREDITS,
  GRADES,
  MAX_GPA,
  SemesterCourses,
  TOTAL_SEMESTERS,
  gpaOf,
  gradeBand,
  planCgpa,
  round2,
} from './cgpa';

interface CgpaDraft {
  mode: 'quick' | 'courses';
  currentCgpa: string;
  semestersDone: string;
  creditsDone: string;
  totalCredits: string;
  target: string;
  planned: Record<string, string>;
  semesters: SemesterCourses[];
  /** Which calculator is open (older drafts have none). */
  view?: 'plan' | 'course' | 'retake';
  parts?: GradePart[];
  retake?: RetakeState;
}

const VIEWS: Array<{ id: NonNullable<CgpaDraft['view']>; label: string }> = [
  { id: 'plan', label: 'CGPA target plan' },
  { id: 'course', label: 'Course grade: what do I need?' },
  { id: 'retake', label: 'Retake what-if' },
];

const emptySemester = (): SemesterCourses => ({
  courses: Array.from({ length: 5 }, () => ({ name: '', grade: '', credits: COURSE_CREDITS })),
});

const INITIAL: CgpaDraft = {
  mode: 'quick',
  currentCgpa: '',
  semestersDone: '',
  creditsDone: '',
  totalCredits: String(DEFAULT_TOTAL_CREDITS),
  target: '3.50',
  planned: {},
  semesters: [emptySemester()],
};

function num(value: string): number {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : NaN;
}

export const CgpaPlanner: React.FC = () => {
  const { value: draft, update, saveState } = useToolDraft<CgpaDraft>('cgpa', INITIAL);
  const set = (patch: Partial<CgpaDraft>) => update((prev) => ({ ...prev, ...patch }));

  const totalCredits = num(draft.totalCredits) > 0 ? num(draft.totalCredits) : DEFAULT_TOTAL_CREDITS;
  const perSemesterDefault = totalCredits / TOTAL_SEMESTERS;

  // Course mode works out CGPA, credits and semesters from the grades.
  const courseSummary = useMemo(() => {
    const all = draft.semesters.flatMap((s) => s.courses);
    const overall = gpaOf(all);
    const perSem = draft.semesters.map((s) => gpaOf(s.courses));
    const semestersDone = perSem.filter((s) => s.credits > 0).length;
    return { overall, perSem, semestersDone };
  }, [draft.semesters]);

  const inputs = useMemo(() => {
    if (draft.mode === 'courses') {
      return {
        currentCgpa: courseSummary.overall.gpa,
        creditsDone: courseSummary.overall.credits,
        semestersDone: courseSummary.semestersDone,
      };
    }
    const semestersDone = Math.min(TOTAL_SEMESTERS, Math.max(0, Math.floor(num(draft.semestersDone) || 0)));
    const typedCredits = num(draft.creditsDone);
    return {
      currentCgpa: num(draft.currentCgpa),
      creditsDone: typedCredits > 0 ? typedCredits : Math.round(semestersDone * perSemesterDefault),
      semestersDone,
    };
  }, [draft, courseSummary, perSemesterDefault]);

  const planned: Record<number, number | undefined> = {};
  for (const [k, v] of Object.entries(draft.planned)) {
    const n = num(v);
    if (Number.isFinite(n)) planned[Number(k)] = n;
  }

  const ready = Number.isFinite(inputs.currentCgpa) && inputs.creditsDone > 0 && Number.isFinite(num(draft.target));
  const plan = ready
    ? planCgpa({
        currentCgpa: inputs.currentCgpa,
        creditsDone: inputs.creditsDone,
        semestersDone: inputs.semestersDone,
        totalCredits,
        target: num(draft.target),
        planned,
      })
    : null;

  const updateCourse = (si: number, ci: number, patch: Partial<SemesterCourses['courses'][number]>) =>
    update((prev) => ({
      ...prev,
      semesters: prev.semesters.map((s, i) =>
        i !== si ? s : { courses: s.courses.map((c, j) => (j === ci ? { ...c, ...patch } : c)) }
      ),
    }));

  const view = draft.view || 'plan';
  const tabs = (
    <div className="no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto mb-4">
      {VIEWS.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => set({ view: v.id })}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
            view === v.id ? 'text-white border-[#818cf8]/60 bg-[#818cf8]/20' : 'bg-slate-900/80 text-slate-300 border-slate-800'
          }`}
        >
          {v.label}
        </button>
      ))}
    </div>
  );

  if (view === 'course') {
    return <>{tabs}<CourseGradeCalculator parts={draft.parts || DEFAULT_PARTS} onChange={(parts) => set({ parts })} /></>;
  }
  if (view === 'retake') {
    return (
      <>
        {tabs}
        <RetakeWhatIf
          value={draft.retake || { cgpa: '', credits: '', oldGrade: '', newGrade: '', courseCredits: '3' }}
          onChange={(retake) => set({ retake })}
          defaults={{ cgpa: Number.isFinite(inputs.currentCgpa) ? inputs.currentCgpa : 0, credits: inputs.creditsDone || 0 }}
        />
      </>
    );
  }

  return (
    <>
    {tabs}
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 sm:gap-5">
      <div className="space-y-4">
        <Panel>
          <SectionTitle action={<span className="text-[11px] text-slate-500">{saveLabel(saveState)}</span>}>Where you are</SectionTitle>
          <div className="inline-flex rounded-full bg-slate-900/80 border border-slate-800 p-1 mb-4">
            {(['quick', 'courses'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => set({ mode: m })}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  draft.mode === m ? 'bg-[#157F4A] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {m === 'quick' ? 'I know my CGPA' : 'Enter course grades'}
              </button>
            ))}
          </div>

          {draft.mode === 'quick' ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Current CGPA">
                <input inputMode="decimal" placeholder="3.42" value={draft.currentCgpa} onChange={(e) => set({ currentCgpa: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Semesters done">
                <select value={draft.semestersDone} onChange={(e) => set({ semestersDone: e.target.value })} className={inputCls}>
                  <option value="">Select</option>
                  {Array.from({ length: TOTAL_SEMESTERS - 1 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n} of {TOTAL_SEMESTERS}</option>
                  ))}
                </select>
              </Field>
              <Field label="Credits done" hint={`Leave blank to use ${round2(perSemesterDefault)} per semester`}>
                <input inputMode="numeric" placeholder={draft.semestersDone ? String(Math.round(num(draft.semestersDone) * perSemesterDefault)) : '48'} value={draft.creditsDone} onChange={(e) => set({ creditsDone: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Total programme credits" hint="BBA: 42 courses × 3 = 126">
                <input inputMode="numeric" value={draft.totalCredits} onChange={(e) => set({ totalCredits: e.target.value })} className={inputCls} />
              </Field>
            </div>
          ) : (
            <div className="space-y-4">
              {draft.semesters.map((sem, si) => (
                <div key={si} className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-bold text-white">Semester {si + 1}</p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">
                        GPA <span className="font-bold text-brand-300">{courseSummary.perSem[si]?.credits ? courseSummary.perSem[si].gpa.toFixed(2) : '—'}</span>
                      </span>
                      {draft.semesters.length > 1 && (
                        <button type="button" aria-label={`Remove semester ${si + 1}`} onClick={() => update((p) => ({ ...p, semesters: p.semesters.filter((_, i) => i !== si) }))} className={dangerBtn}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    {sem.courses.map((c, ci) => (
                      <div key={ci} className="grid grid-cols-[minmax(0,1fr)_84px_60px_28px] gap-2 items-center">
                        <input aria-label="Course" placeholder={`Course ${ci + 1}`} value={c.name} onChange={(e) => updateCourse(si, ci, { name: e.target.value })} className={`${inputCls} mt-0`} />
                        <select aria-label="Grade" value={c.grade} onChange={(e) => updateCourse(si, ci, { grade: e.target.value })} className={`${inputCls} mt-0 px-2`}>
                          <option value="">Grade</option>
                          {GRADES.map((g) => <option key={g.letter} value={g.letter}>{g.letter}</option>)}
                        </select>
                        <input aria-label="Credits" inputMode="numeric" value={c.credits} onChange={(e) => updateCourse(si, ci, { credits: Number(e.target.value) || 0 })} className={`${inputCls} mt-0 px-2 text-center`} />
                        <button type="button" aria-label="Remove course" onClick={() => update((p) => ({ ...p, semesters: p.semesters.map((s, i) => (i !== si ? s : { courses: s.courses.filter((_, j) => j !== ci) })) }))} className="text-slate-500 hover:text-red-400 cursor-pointer flex justify-center">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button type="button" onClick={() => update((p) => ({ ...p, semesters: p.semesters.map((s, i) => (i !== si ? s : { courses: [...s.courses, { name: '', grade: '', credits: COURSE_CREDITS }] })) }))} className={`${ghostBtn} mt-2`}>
                    <Plus className="w-3.5 h-3.5" /> Course
                  </button>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-3">
                {draft.semesters.length < TOTAL_SEMESTERS - 1 && (
                  <button type="button" onClick={() => update((p) => ({ ...p, semesters: [...p.semesters, emptySemester()] }))} className={ghostBtn}>
                    <Plus className="w-3.5 h-3.5" /> Semester
                  </button>
                )}
                <p className="text-xs text-slate-400">
                  CGPA so far <span className="font-bold text-white">{courseSummary.overall.credits ? courseSummary.overall.gpa.toFixed(2) : '—'}</span>
                  {' · '}{courseSummary.overall.credits} credits
                </p>
              </div>
              <Field label="Total programme credits" hint="BBA: 42 courses × 3 = 126">
                <input inputMode="numeric" value={draft.totalCredits} onChange={(e) => set({ totalCredits: e.target.value })} className={inputCls} />
              </Field>
            </div>
          )}
        </Panel>

      </div>

      <div className="space-y-4">
        <Panel>
          <SectionTitle>Your target</SectionTitle>
          <div className="flex items-end gap-3">
            <Field label="Target CGPA" className="flex-1">
              <input inputMode="decimal" value={draft.target} onChange={(e) => set({ target: e.target.value })} className={inputCls} />
            </Field>
            <div className="flex gap-1.5 pb-0.5">
              {['3.25', '3.50', '3.75'].map((t) => (
                <button key={t} type="button" onClick={() => set({ target: t })} className={`${ghostBtn} px-2.5`}>{t}</button>
              ))}
            </div>
          </div>

          {!plan && <div className="mt-4"><Notice>Enter your current CGPA and semesters done (or your course grades) to see your plan.</Notice></div>}

          {plan && plan.status === 'invalid' && <div className="mt-4"><Notice tone="error">CGPA and target must be between 0 and {MAX_GPA.toFixed(2)}.</Notice></div>}

          {plan && plan.status === 'done' && (
            <div className="mt-4"><Notice>All {TOTAL_SEMESTERS} semesters are done, so your CGPA is final at {inputs.currentCgpa.toFixed(2)}.</Notice></div>
          )}

          {plan && (plan.status === 'possible' || plan.status === 'impossible' || plan.status === 'secured') && (
            <div className="mt-4 space-y-4">
              <div className={`surface-card p-4 ${plan.status === 'impossible' ? 'border-red-500/40' : ''}`}>
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${plan.status === 'impossible' ? 'bg-red-500/15' : 'bg-brand-500/15'}`}>
                    {plan.status === 'impossible' ? <Target className="w-5 h-5 text-red-300" /> : <TrendingUp className="w-5 h-5 text-brand-300" />}
                  </div>
                  <div className="min-w-0">
                    {plan.status === 'impossible' && (
                      <>
                        <p className="text-base font-bold text-white">Not reachable{Object.keys(planned).length ? ' with this plan' : ''}</p>
                        <p className="text-xs sm:text-sm text-slate-300 mt-1">
                          {plan.requiredOpen !== null
                            ? <>You would need {round2(plan.requiredOpen).toFixed(2)} in the open semesters, above the {MAX_GPA.toFixed(2)} maximum. </>
                            : <>Your planned GPAs end below the target. </>}
                          The best you can still reach is <span className="font-bold text-white">{plan.bestCgpa.toFixed(2)}</span> with straight A+.
                        </p>
                      </>
                    )}
                    {plan.status === 'secured' && (
                      <>
                        <p className="text-base font-bold text-white">Target already secured</p>
                        <p className="text-xs sm:text-sm text-slate-300 mt-1">Passing every remaining course keeps you at or above {num(draft.target).toFixed(2)}. Aim higher?</p>
                      </>
                    )}
                    {plan.status === 'possible' && plan.requiredOpen !== null && (
                      <>
                        <p className="text-xs uppercase tracking-[0.16em] font-bold text-slate-400">Needed each remaining semester</p>
                        <p className="font-display text-3xl font-black text-white mt-1">
                          {round2(plan.requiredOpen).toFixed(2)}
                          <span className="text-base font-bold text-brand-300 ml-2">{gradeBand(round2(plan.requiredOpen))}</span>
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Over {Math.round(plan.remainingCredits)} credits left. Best possible CGPA: {plan.bestCgpa.toFixed(2)}.
                        </p>
                      </>
                    )}
                    {plan.status === 'possible' && plan.requiredOpen === null && (
                      <p className="text-base font-bold text-white">Your planned GPAs reach the target.</p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-300 mb-2">Semester plan <span className="font-normal text-slate-500">(type a GPA you expect to lock a semester; the rest adjust)</span></p>
                <div className="space-y-2">
                  {plan.semesters.map((s) => {
                    const over = !s.planned && s.gpa > MAX_GPA;
                    return (
                      <div key={s.number} className="grid grid-cols-[88px_minmax(0,1fr)_92px] gap-2 items-center rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2">
                        <span className="text-sm font-semibold text-white">Sem {s.number}</span>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div className={`h-full rounded-full ${over ? 'bg-red-500' : s.planned ? 'bg-accent-blue' : 'bg-brand-500'}`} style={{ width: `${Math.min(100, (s.gpa / MAX_GPA) * 100)}%` }} />
                        </div>
                        <input
                          aria-label={`Planned GPA for semester ${s.number}`}
                          inputMode="decimal"
                          placeholder={round2(s.gpa).toFixed(2)}
                          value={draft.planned[s.number] ?? ''}
                          onChange={(e) => set({ planned: { ...draft.planned, [s.number]: e.target.value } })}
                          className={`${inputCls} mt-0 text-center ${over ? 'border-red-500/50' : ''}`}
                        />
                      </div>
                    );
                  })}
                </div>
                {Object.values(draft.planned).some((v) => v) && (
                  <button type="button" onClick={() => set({ planned: {} })} className={`${ghostBtn} mt-2`}>Clear planned GPAs</button>
                )}
              </div>
            </div>
          )}
        </Panel>
        <Panel>
          <SectionTitle>Grading scale</SectionTitle>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {GRADES.map((g) => (
              <div key={g.letter} className="rounded-lg border border-slate-800 bg-slate-950/40 px-2.5 py-2">
                <p className="text-sm font-bold text-white">{g.letter} <span className="text-brand-300">{g.point.toFixed(2)}</span></p>
                <p className="text-[11px] text-slate-500">{g.range}</p>
              </div>
            ))}
          </div>
        </Panel>
        <p className="text-[11px] text-slate-500 px-1">
          Credit-weighted, {TOTAL_SEMESTERS} semesters, IBA RU scale. Remaining credits are split evenly across remaining semesters; your transcript is the final word.
        </p>
      </div>
    </div>
    </>
  );
};
