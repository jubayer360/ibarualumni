/** IBA, University of Rajshahi grading scale (BBA). */
export const GRADES: Array<{ letter: string; point: number; range: string }> = [
  { letter: 'A+', point: 4.0, range: '80% and above' },
  { letter: 'A', point: 3.75, range: '75% to < 80%' },
  { letter: 'A-', point: 3.5, range: '70% to < 75%' },
  { letter: 'B+', point: 3.25, range: '65% to < 70%' },
  { letter: 'B', point: 3.0, range: '60% to < 65%' },
  { letter: 'B-', point: 2.75, range: '55% to < 60%' },
  { letter: 'C+', point: 2.5, range: '50% to < 55%' },
  { letter: 'C', point: 2.25, range: '45% to < 50%' },
  { letter: 'D', point: 2.0, range: '40% to < 45%' },
  { letter: 'F', point: 0.0, range: 'Below 40%' },
];

export const MAX_GPA = 4.0;
export const TOTAL_SEMESTERS = 8;
/** 40 courses + internship + viva-voce, 3 credits each (as on the transcript). */
export const DEFAULT_TOTAL_CREDITS = 126;
export const COURSE_CREDITS = 3;

export function gradePoint(letter: string): number | null {
  const g = GRADES.find((x) => x.letter === letter);
  return g ? g.point : null;
}

/** Lowest letter grade whose point is at least `gpa`, e.g. 3.4 → "A-". */
export function letterAtLeast(gpa: number): string | null {
  if (gpa <= 0) return null;
  const sorted = [...GRADES].filter((g) => g.point > 0).sort((a, b) => a.point - b.point);
  return sorted.find((g) => g.point >= gpa - 1e-9)?.letter ?? null;
}

/** "A-" when the GPA is a grade point, else "between A- and A". */
export function gradeBand(gpa: number): string {
  const pts = [...GRADES].filter((g) => g.point > 0).sort((a, b) => a.point - b.point);
  const exact = pts.find((g) => Math.abs(g.point - gpa) < 0.005);
  if (exact) return `${exact.letter} average`;
  const upper = pts.find((g) => g.point > gpa);
  const lower = [...pts].reverse().find((g) => g.point < gpa);
  if (!lower) return `${upper?.letter ?? 'D'} or better`;
  if (!upper) return 'A+ average';
  return `between ${lower.letter} and ${upper.letter}`;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface CourseRow {
  name: string;
  grade: string; // letter or ''
  credits: number;
}

export interface SemesterCourses {
  courses: CourseRow[];
}

/** Credit-weighted GPA of graded courses. */
export function gpaOf(courses: CourseRow[]): { gpa: number; credits: number } {
  let points = 0;
  let credits = 0;
  for (const c of courses) {
    const p = gradePoint(c.grade);
    if (p === null || !(c.credits > 0)) continue;
    points += p * c.credits;
    credits += c.credits;
  }
  return { gpa: credits ? points / credits : 0, credits };
}

export interface PlanInput {
  currentCgpa: number;
  creditsDone: number;
  semestersDone: number;
  totalCredits: number;
  target: number;
  /** Planned GPA for some remaining semesters, by semester number (1-based). */
  planned: Record<number, number | undefined>;
}

export interface PlanSemester {
  number: number;
  credits: number;
  gpa: number;
  planned: boolean;
}

export interface PlanResult {
  remainingCredits: number;
  /** Average GPA needed over every remaining credit, before planned semesters. */
  requiredAverage: number;
  /** GPA needed in each semester the student has not planned. */
  requiredOpen: number | null;
  semesters: PlanSemester[];
  bestCgpa: number;
  status: 'done' | 'secured' | 'possible' | 'impossible' | 'invalid';
}

export function planCgpa(input: PlanInput): PlanResult {
  const totalCredits = Math.max(1, input.totalCredits);
  const done = Math.min(Math.max(0, input.creditsDone), totalCredits);
  const remaining = totalCredits - done;
  const semsLeft = Math.max(0, TOTAL_SEMESTERS - input.semestersDone);
  const pointsHave = input.currentCgpa * done;
  const pointsNeed = input.target * totalCredits;
  const bestCgpa = (pointsHave + MAX_GPA * remaining) / totalCredits;

  if (!(input.target > 0) || input.target > MAX_GPA || input.currentCgpa < 0 || input.currentCgpa > MAX_GPA) {
    return { remainingCredits: remaining, requiredAverage: 0, requiredOpen: null, semesters: [], bestCgpa, status: 'invalid' };
  }
  if (remaining <= 0 || semsLeft === 0) {
    return { remainingCredits: 0, requiredAverage: 0, requiredOpen: null, semesters: [], bestCgpa: input.currentCgpa, status: 'done' };
  }

  const perSem = remaining / semsLeft;
  const requiredAverage = (pointsNeed - pointsHave) / remaining;

  const semesters: PlanSemester[] = [];
  let plannedPoints = 0;
  let plannedCredits = 0;
  for (let i = 0; i < semsLeft; i++) {
    const number = input.semestersDone + i + 1;
    const p = input.planned[number];
    if (typeof p === 'number' && p >= 0 && p <= MAX_GPA) {
      plannedPoints += p * perSem;
      plannedCredits += perSem;
    }
  }
  const openCredits = remaining - plannedCredits;
  const requiredOpen = openCredits > 0 ? (pointsNeed - pointsHave - plannedPoints) / openCredits : null;

  for (let i = 0; i < semsLeft; i++) {
    const number = input.semestersDone + i + 1;
    const p = input.planned[number];
    const planned = typeof p === 'number' && p >= 0 && p <= MAX_GPA;
    semesters.push({ number, credits: perSem, gpa: planned ? (p as number) : Math.max(0, requiredOpen ?? 0), planned });
  }

  let status: PlanResult['status'] = 'possible';
  // Every semester planned: the plan either reaches the target or it does not.
  const need = requiredOpen ?? ((pointsHave + plannedPoints) / totalCredits >= input.target - 1e-9 ? 0 : Infinity);
  if (need > MAX_GPA + 1e-9) status = 'impossible';
  else if (need <= 0) status = 'secured';

  return { remainingCredits: remaining, requiredAverage, requiredOpen, semesters, bestCgpa, status };
}
