/** One programme from public.guidebook_programmes. Empty text fields are ''. */
export interface InternshipEntry {
  id: string;
  type: 'internship' | 'campus_ambassador';
  /** Company name as the programme lists it (e.g. "Unilever Bangladesh"). */
  company: string;
  /** Directory company (public.companies) this programme belongs to; null when no IBA alumni work there yet. */
  company_id: string | null;
  org_type: string;
  industry: string;
  programme: string;
  flagship: boolean;
  majors: string[];
  functions: string[];
  duration_months: number | null;
  duration_text: string;
  intakes: string[];
  last_deadline: string;
  work_setting: string;
  hq_location: string;
  work_locations: string[];
  stipend_bdt: number | null;
  stipend_text: string;
  cgpa_min: number | null;
  eligibility: string;
  stages: string[];
  tips: string[];
  conversion: string;
  applicants: string;
  reviews: string[];
  sources: string[];
  verified: boolean;
  last_checked: string;
}

export interface RecommenderWeights {
  major: number;
  industry: number;
  work_setting: number;
  season: number;
  location: number;
  stipend: number;
  verified: number;
}

export interface GuidebookPlaybook {
  typical_stages: string[];
  how_to_stand_out: string[];
}

export interface GuidebookContent {
  internships: InternshipEntry[];
  campusAmbassador: InternshipEntry[];
  playbook: GuidebookPlaybook;
  researchQueue: string[];
  about: { note: string; updated: string };
}

export type SortOption =
  | 'flagship'
  | 'az'
  | 'duration_asc'
  | 'stipend_desc'
  | 'deadline_asc'
  | 'alumni_desc';

export interface FilterState {
  search: string;
  industry: string;
  orgType: string;
  major: string;
  workSetting: string;
  intakeSeason: string;
  flagshipOnly: boolean;
  verifiedOnly: boolean;
  paidOnly: boolean;
  sortBy: SortOption;
}

export interface MatchPreferences {
  major: string;
  industries: string[];
  orgType: string;
  workSetting: string;
  seasonAvailable: string;
  maxDurationMonths: number | null;
  location: string;
  minStipendBdt: number | null;
}

export interface ScoredMatch {
  entry: InternshipEntry;
  score: number;
  whyLine: string;
  matchedReasons: string[];
}
