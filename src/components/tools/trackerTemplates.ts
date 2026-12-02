import { TrackerItemInput, TrackerTemplate, createTracker, listTrackers, saveTrackerItem } from '../../services/member-tools-service';

export interface StatusOption {
  id: string;
  label: string;
  tone: 'slate' | 'blue' | 'amber' | 'green' | 'red' | 'purple';
  done?: boolean;
}

const TASK_STATUSES: StatusOption[] = [
  { id: 'todo', label: 'To do', tone: 'slate' },
  { id: 'doing', label: 'In progress', tone: 'blue' },
  { id: 'done', label: 'Done', tone: 'green', done: true },
];

const APPLICATION_STATUSES: StatusOption[] = [
  { id: 'wishlist', label: 'Wishlist', tone: 'slate' },
  { id: 'applied', label: 'Applied', tone: 'blue' },
  { id: 'test', label: 'Test', tone: 'purple' },
  { id: 'interview', label: 'Interview', tone: 'amber' },
  { id: 'offer', label: 'Offer', tone: 'green', done: true },
  { id: 'rejected', label: 'Not selected', tone: 'red', done: true },
];

export interface TemplateDef {
  id: TrackerTemplate;
  label: string;
  blurb: string;
  defaultTitle: string;
  statuses: StatusOption[];
  /** Applications show organization and link fields. */
  applications: boolean;
  starter: (startDate: string) => TrackerItemInput[];
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayIso(): string {
  return addDays(new Date().toISOString().slice(0, 10), 0);
}

export const TEMPLATES: TemplateDef[] = [
  {
    id: 'exam',
    label: '7-day exam tracker',
    blurb: 'A day-by-day plan for the week before an exam.',
    defaultTitle: 'Exam week',
    statuses: TASK_STATUSES,
    applications: false,
    starter: (start) => [
      'Collect syllabus, notes and past questions',
      'Cover chapters 1 to 3',
      'Cover chapters 4 to 6',
      'Cover the remaining chapters',
      'Solve past questions',
      'Revise weak topics and formulas',
      'Light revision and rest',
    ].map((title, i) => ({ title: `Day ${i + 1}: ${title}`, status: 'todo', due_date: addDays(start, i) })),
  },
  {
    id: 'internship',
    label: 'Internship applications',
    blurb: 'Track every internship from wishlist to offer.',
    defaultTitle: 'Internship applications',
    statuses: APPLICATION_STATUSES,
    applications: true,
    starter: () => [],
  },
  {
    id: 'job',
    label: 'Job hunt',
    blurb: 'MTO programmes and jobs, with deadlines and stages.',
    defaultTitle: 'Job hunt',
    statuses: APPLICATION_STATUSES,
    applications: true,
    starter: () => [],
  },
  {
    id: 'goal',
    label: 'Goal tracker',
    blurb: 'Break a goal into milestones with dates.',
    defaultTitle: 'My goal',
    statuses: TASK_STATUSES,
    applications: false,
    starter: (start) => [
      { title: 'Define the goal and why it matters', status: 'todo', due_date: start },
      { title: 'First milestone', status: 'todo', due_date: addDays(start, 14) },
      { title: 'Second milestone', status: 'todo', due_date: addDays(start, 30) },
    ],
  },
  {
    id: 'custom',
    label: 'Blank tracker',
    blurb: 'Start empty with To do, In progress, Done.',
    defaultTitle: 'My tracker',
    statuses: TASK_STATUSES,
    applications: false,
    starter: () => [],
  },
];

export function templateOf(id: TrackerTemplate): TemplateDef {
  return TEMPLATES.find((t) => t.id === id) || TEMPLATES[TEMPLATES.length - 1];
}

export const TONE_CLS: Record<StatusOption['tone'], string> = {
  slate: 'bg-slate-800 text-slate-200 border-slate-700',
  blue: 'bg-blue-500/15 text-blue-200 border-blue-500/30',
  amber: 'bg-amber-500/15 text-amber-200 border-amber-500/30',
  green: 'bg-brand-500/15 text-brand-200 border-brand-500/30',
  red: 'bg-red-500/15 text-red-200 border-red-500/30',
  purple: 'bg-purple-500/15 text-purple-200 border-purple-500/30',
};

/**
 * Adds an opportunity to the member's job hunt (or internship) tracker,
 * creating the tracker first if they do not have one.
 */
export async function addToApplicationTracker(kind: 'job' | 'internship', item: TrackerItemInput): Promise<void> {
  const template: TrackerTemplate = kind === 'internship' ? 'internship' : 'job';
  const trackers = await listTrackers();
  const existing = trackers.find((t) => t.template === template);
  if (existing) {
    await saveTrackerItem(existing.id, { status: 'wishlist', ...item });
    return;
  }
  await createTracker(templateOf(template).defaultTitle, template, [{ status: 'wishlist', ...item }]);
}
