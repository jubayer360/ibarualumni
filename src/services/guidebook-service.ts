import { getSupabase } from '../lib/supabase';
import type { GuidebookContent, InternshipEntry } from '../components/guidebook/types';

/**
 * Guidebook programmes and playbook from public.guidebook_programmes and
 * public.guidebook_settings. Both are public reference data, so the last copy
 * is cached in localStorage and shown at once on the next visit while a fresh
 * copy loads.
 */

const STORAGE_KEY = 'iba_ru_guidebook_v1';

const EMPTY_CONTENT: GuidebookContent = {
  internships: [],
  campusAmbassador: [],
  playbook: { typical_stages: [], how_to_stand_out: [] },
  researchQueue: [],
  about: { note: '', updated: '' },
};

type Row = Record<string, unknown>;

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
const numberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

function toEntry(row: Row): InternshipEntry {
  return {
    id: text(row.id),
    type: row.kind === 'campus_ambassador' ? 'campus_ambassador' : 'internship',
    company: text(row.company_name),
    company_id: typeof row.company_id === 'string' ? row.company_id : null,
    org_type: text(row.org_type),
    industry: text(row.industry),
    programme: text(row.programme),
    flagship: row.flagship === true,
    majors: list(row.majors),
    functions: list(row.functions),
    duration_months: numberOrNull(row.duration_months),
    duration_text: text(row.duration_text),
    intakes: list(row.intakes),
    last_deadline: text(row.last_deadline),
    work_setting: text(row.work_setting) || 'Unknown',
    hq_location: text(row.hq_location),
    work_locations: list(row.work_locations),
    stipend_bdt: numberOrNull(row.stipend_bdt),
    stipend_text: text(row.stipend_text),
    cgpa_min: numberOrNull(row.cgpa_min),
    eligibility: text(row.eligibility),
    stages: list(row.stages),
    tips: list(row.tips),
    conversion: text(row.conversion),
    applicants: text(row.applicants),
    reviews: list(row.reviews),
    sources: list(row.sources),
    verified: row.verified === true,
    last_checked: text(row.last_checked),
  };
}

class GuidebookService {
  private content: GuidebookContent = EMPTY_CONTENT;
  private loaded = false;
  private failed = false;
  private inFlight: Promise<void> | null = null;
  private listeners = new Set<() => void>();

  constructor() {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        this.content = { ...EMPTY_CONTENT, ...JSON.parse(cached) };
        this.loaded = true;
      }
    } catch {
      // No cache or blocked storage: the first fetch fills it.
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // A broken listener must not stop the others.
      }
    });
  }

  public getContent(): GuidebookContent {
    return this.content;
  }

  /** True once programmes came from Supabase or the cache. */
  public isLoaded(): boolean {
    return this.loaded;
  }

  /** True when the last fetch failed and there was nothing cached to show. */
  public hasFailed(): boolean {
    return this.failed && !this.loaded;
  }

  public getProgrammeById(id: string): InternshipEntry | undefined {
    return [...this.content.internships, ...this.content.campusAmbassador].find((e) => e.id === id);
  }

  public getProgrammesForCompany(companyId: string): InternshipEntry[] {
    return this.content.internships.filter((e) => e.company_id === companyId);
  }

  /** Loads the latest programmes; calls made while a load is running share it. */
  public refresh(): Promise<void> {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.load().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async load(): Promise<void> {
    const client = getSupabase();
    if (!client) {
      this.failed = true;
      this.notify();
      return;
    }

    try {
      const [programmes, settings] = await Promise.all([
        client
          .from('guidebook_programmes')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true })
          .order('programme', { ascending: true }),
        client.from('guidebook_settings').select('key, value'),
      ]);
      if (programmes.error || settings.error) throw programmes.error || settings.error;

      const entries = (programmes.data as Row[]).map(toEntry);
      const values = new Map((settings.data as Row[]).map((row) => [text(row.key), row.value]));
      const playbook = (values.get('playbook') ?? {}) as Partial<GuidebookContent['playbook']>;
      const about = (values.get('about') ?? {}) as Partial<GuidebookContent['about']>;

      this.content = {
        internships: entries.filter((e) => e.type === 'internship'),
        campusAmbassador: entries.filter((e) => e.type === 'campus_ambassador'),
        playbook: {
          typical_stages: list(playbook.typical_stages),
          how_to_stand_out: list(playbook.how_to_stand_out),
        },
        researchQueue: list(values.get('research_queue')),
        about: { note: text(about.note), updated: text(about.updated) },
      };
      this.loaded = true;
      this.failed = false;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.content));
      } catch {
        // Storage full or blocked: the in-memory copy still works.
      }
    } catch {
      this.failed = true;
    }
    this.notify();
  }
}

export const guidebookService = new GuidebookService();
