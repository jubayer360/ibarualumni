import {
  FilterState,
  InternshipEntry,
  MatchPreferences,
  RecommenderWeights,
  ScoredMatch,
} from './types';
import { organizationService } from '../../services/organization-service';
import { profileService } from '../../services/profile-service';
import type { Organization } from '../../types/database.types';

export const EMPTY_PLACEHOLDER = '—';

/** What each work setting means on a programme page. */
export const WORK_SETTING_LABELS: Record<string, string> = {
  HQ: 'Head-office desk role',
  Field: 'Market/territory based',
  Plant: 'Factory/plant',
  Mixed: 'Varies by function',
  Virtual: 'Remote',
  Unknown: 'Not stated',
};

/** Find My Match weights. Unknown fields on a programme score half, not zero. */
export const MATCH_WEIGHTS: RecommenderWeights = {
  major: 30,
  industry: 20,
  work_setting: 15,
  season: 15,
  location: 10,
  stipend: 5,
  verified: 5,
};

/** Majors offered at IBA RU, in filter order. */
export const MAJORS = ['MKT', 'FIN', 'HRM', 'MIS', 'ACC', 'SCM', 'MGT', 'IB', 'ANY'];

export function formatField(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return EMPTY_PLACEHOLDER;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : EMPTY_PLACEHOLDER;
  }
  return String(val);
}

export function formatListField(arr: string[] | null | undefined, separator = ' · '): string {
  if (!arr || arr.length === 0) return EMPTY_PLACEHOLDER;
  const filtered = arr.map((s) => s.trim()).filter(Boolean);
  return filtered.length > 0 ? filtered.join(separator) : EMPTY_PLACEHOLDER;
}

export function formatStipendDisplay(entry: InternshipEntry): string {
  if (entry.stipend_text && entry.stipend_text.trim().length > 0) {
    return entry.stipend_text.trim();
  }
  if (entry.stipend_bdt !== null && entry.stipend_bdt !== undefined) {
    return `BDT ${entry.stipend_bdt.toLocaleString()}/mo`;
  }
  return EMPTY_PLACEHOLDER;
}

export function formatCardStipendShort(entry: InternshipEntry): string {
  if (entry.stipend_bdt !== null && entry.stipend_bdt !== undefined) {
    if (entry.stipend_text.startsWith('~')) {
      return `~BDT ${entry.stipend_bdt.toLocaleString()}/mo`;
    }
    if (entry.stipend_text.includes('10,000-15,000')) {
      return 'BDT 10,000–15,000';
    }
    return `BDT ${entry.stipend_bdt.toLocaleString()}/mo`;
  }
  if (entry.stipend_text && entry.stipend_text.trim().length > 0) {
    const text = entry.stipend_text.trim();
    if (text.toLowerCase().startsWith('monthly stipend +')) {
      return 'Stipend + perks';
    }
    return text;
  }
  return EMPTY_PLACEHOLDER;
}

export function getShortProgrammeName(programme: string): string {
  if (!programme) return EMPTY_PLACEHOLDER;
  if (programme.startsWith('ULIP (')) return 'ULIP';
  return programme;
}

export function isPaidKnown(entry: InternshipEntry): boolean {
  if (entry.stipend_bdt !== null && entry.stipend_bdt > 0) return true;
  if (entry.stipend_text && entry.stipend_text.trim().length > 0) return true;
  return false;
}

/** The directory company a programme is linked to, if it is still listed. */
export function getCompanyForEntry(entry: InternshipEntry): Organization | undefined {
  return entry.company_id ? organizationService.getOrganizationById(entry.company_id) : undefined;
}

/** Approved IBA alumni at the programme's company (public visitors get the published count). */
export function getAlumniCountForEntry(entry: InternshipEntry): number {
  return entry.company_id ? profileService.getAlumniCountByOrganization(entry.company_id) : 0;
}

/**
 * Matches Org Type filter against entry.org_type and entry.industry (for NBFI).
 * Supports: All, MNC, Local, Local conglomerate, NBFI, NGO, or exact org_type values.
 */
export function matchesOrgType(entry: InternshipEntry, selectedOrgType: string): boolean {
  if (!selectedOrgType || selectedOrgType === 'All') return true;
  const normFilter = selectedOrgType.trim().toLowerCase();
  const entryOrg = (entry.org_type || '').trim().toLowerCase();
  const entryInd = (entry.industry || '').trim().toLowerCase();

  if (normFilter === 'mnc') {
    return entryOrg === 'mnc';
  }
  if (normFilter === 'local conglomerate') {
    return entryOrg === 'local conglomerate';
  }
  if (normFilter === 'local') {
    // Matches "Local", "Local (foreign-owned)", "Local (foreign-origin)", "Local (foreign-invested)"
    return entryOrg === 'local' || entryOrg.startsWith('local (');
  }
  if (normFilter === 'nbfi') {
    return entryOrg.includes('nbfi') || entryInd === 'nbfi';
  }
  if (normFilter === 'ngo' || normFilter === 'ngo / development') {
    return entryOrg.includes('ngo');
  }
  return entryOrg === normFilter;
}

/**
 * Entries tagged ANY match every major.
 */
export function matchesMajor(entry: InternshipEntry, selectedMajor: string): boolean {
  if (!selectedMajor || selectedMajor === 'All' || selectedMajor === 'ANY') return true;
  const upperMajor = selectedMajor.trim().toUpperCase();
  return entry.majors.some((m) => {
    const upper = m.toUpperCase();
    return upper === 'ANY' || upper === upperMajor;
  });
}

export function matchesWorkSetting(entry: InternshipEntry, selectedSetting: string): boolean {
  if (!selectedSetting || selectedSetting === 'All') return true;
  return (entry.work_setting || '').toLowerCase() === selectedSetting.trim().toLowerCase();
}

export function matchesIntakeSeason(entry: InternshipEntry, selectedSeason: string): boolean {
  if (!selectedSeason || selectedSeason === 'All') return true;
  const target = selectedSeason.trim().toLowerCase();
  return entry.intakes.some((intake) => intake.toLowerCase() === target);
}

export function matchesSearchQuery(entry: InternshipEntry, query: string): boolean {
  if (!query || query.trim().length === 0) return true;
  const q = query.trim().toLowerCase();

  const haystackParts: string[] = [
    entry.id,
    entry.company,
    getCompanyForEntry(entry)?.name || '',
    entry.org_type,
    entry.industry,
    entry.programme,
    entry.duration_text,
    entry.last_deadline,
    entry.work_setting,
    entry.hq_location,
    entry.stipend_text,
    entry.stipend_bdt !== null ? String(entry.stipend_bdt) : '',
    entry.cgpa_min !== null ? String(entry.cgpa_min) : '',
    entry.eligibility,
    entry.conversion,
    entry.applicants,
    ...entry.majors,
    ...entry.functions,
    ...entry.intakes,
    ...entry.work_locations,
    ...entry.stages,
    ...entry.tips,
  ];

  return haystackParts.some((part) => part && part.toLowerCase().includes(q));
}

/**
 * Parses a deadline string into a timestamp for sorting by "Deadline soonest".
 * Returns Number.POSITIVE_INFINITY if empty or unparseable so unknown deadlines sort last.
 */
export function parseDeadlineSortValue(deadlineStr: string): number {
  if (!deadlineStr || deadlineStr.trim().length === 0) {
    return Number.POSITIVE_INFINITY;
  }
  const isoMatch = deadlineStr.match(/(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) {
    const parsed = Date.parse(isoMatch[1]);
    if (!Number.isNaN(parsed)) return parsed;
  }
  // Check e.g. "Posted Jan-Apr 2026"
  if (/jan/i.test(deadlineStr) && /2026/.test(deadlineStr)) {
    return Date.parse('2026-01-15');
  }
  return Number.POSITIVE_INFINITY;
}

export function filterAndSortInternships(
  entries: InternshipEntry[],
  filters: FilterState
): InternshipEntry[] {
  const filtered = entries.filter((entry) => {
    if (!matchesSearchQuery(entry, filters.search)) return false;
    if (filters.industry && filters.industry !== 'All') {
      if (entry.industry.toLowerCase() !== filters.industry.toLowerCase()) return false;
    }
    if (!matchesOrgType(entry, filters.orgType)) return false;
    if (!matchesMajor(entry, filters.major)) return false;
    if (!matchesWorkSetting(entry, filters.workSetting)) return false;
    if (!matchesIntakeSeason(entry, filters.intakeSeason)) return false;
    if (filters.flagshipOnly && !entry.flagship) return false;
    if (filters.verifiedOnly && !entry.verified) return false;
    if (filters.paidOnly && !isPaidKnown(entry)) return false;
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (filters.sortBy) {
      case 'az': {
        const cmp = a.programme.localeCompare(b.programme);
        return cmp !== 0 ? cmp : a.company.localeCompare(b.company);
      }
      case 'flagship': {
        if (a.flagship !== b.flagship) return a.flagship ? -1 : 1;
        const alumniDiff = getAlumniCountForEntry(b) - getAlumniCountForEntry(a);
        if (alumniDiff !== 0) return alumniDiff;
        return a.company.localeCompare(b.company);
      }
      case 'duration_asc': {
        const durA = a.duration_months ?? Number.POSITIVE_INFINITY;
        const durB = b.duration_months ?? Number.POSITIVE_INFINITY;
        if (durA !== durB) return durA - durB;
        return a.company.localeCompare(b.company);
      }
      case 'stipend_desc': {
        const stipA = a.stipend_bdt ?? (isPaidKnown(a) ? 1 : -1);
        const stipB = b.stipend_bdt ?? (isPaidKnown(b) ? 1 : -1);
        if (stipA !== stipB) return stipB - stipA;
        return a.company.localeCompare(b.company);
      }
      case 'deadline_asc': {
        const dlA = parseDeadlineSortValue(a.last_deadline);
        const dlB = parseDeadlineSortValue(b.last_deadline);
        if (dlA !== dlB) return dlA - dlB;
        return a.company.localeCompare(b.company);
      }
      case 'alumni_desc': {
        const alA = getAlumniCountForEntry(a);
        const alB = getAlumniCountForEntry(b);
        if (alA !== alB) return alB - alA;
        if (a.flagship !== b.flagship) return a.flagship ? -1 : 1;
        return a.company.localeCompare(b.company);
      }
      default:
        return 0;
    }
  });

  return sorted;
}

/**
 * Scores every internship entry with recommender.weights from the JSON.
 * Rules from prompt:
 * - Score every entry with recommender.weights from the JSON.
 * - Unknown/empty fields score half, not zero.
 * - Small bonus for flagship.
 * - Show the top 3 with a one-line "Why this fits you" built from the matched criteria.
 */
export function scoreInternshipsForMatch(
  entries: InternshipEntry[],
  prefs: MatchPreferences,
  weights: RecommenderWeights
): ScoredMatch[] {
  const FLAGSHIP_BONUS = 10;
  const ORG_TYPE_WEIGHT = 8;
  const DURATION_WEIGHT = 6;

  const scored: ScoredMatch[] = entries.map((entry) => {
    let score = 0;
    const reasons: string[] = [];

    // 1. Major (weight: 30)
    if (!prefs.major || prefs.major === 'All' || prefs.major === 'ANY') {
      score += weights.major;
      if (entry.majors.includes('ANY')) {
        reasons.push('open to all majors');
      }
    } else if (!entry.majors || entry.majors.length === 0) {
      // Unknown/empty field scores half
      score += weights.major * 0.5;
    } else if (entry.majors.includes(prefs.major)) {
      score += weights.major;
      reasons.push(`fits ${prefs.major}`);
    } else if (entry.majors.includes('ANY')) {
      score += weights.major * 0.75;
      reasons.push(`fits ${prefs.major} (ANY)`);
    }

    // 2. Industry (weight: 20)
    if (!prefs.industries || prefs.industries.length === 0) {
      score += weights.industry;
    } else if (!entry.industry || entry.industry.trim() === '') {
      score += weights.industry * 0.5;
    } else {
      const matchedIndustry = prefs.industries.find(
        (ind) =>
          entry.industry.toLowerCase() === ind.toLowerCase() ||
          (ind.toLowerCase() === 'telecommunication' &&
            entry.industry.toLowerCase().startsWith('telecommunication'))
      );
      if (matchedIndustry) {
        score += weights.industry;
        const shortInd =
          entry.industry === 'Telecommunication' ? 'Telecom' : entry.industry;
        reasons.push(shortInd);
      }
    }

    // 3. Work setting (weight: 15)
    if (!prefs.workSetting || prefs.workSetting === 'All') {
      score += weights.work_setting;
    } else if (!entry.work_setting || entry.work_setting === 'Unknown') {
      // Unknown field scores half
      score += weights.work_setting * 0.5;
    } else if (entry.work_setting.toLowerCase() === prefs.workSetting.toLowerCase()) {
      score += weights.work_setting;
      reasons.push(`${entry.work_setting} role`);
    } else if (entry.work_setting === 'Mixed') {
      score += weights.work_setting * 0.65;
      reasons.push('Mixed setting');
    }

    // 4. Season available (weight: 15)
    if (!prefs.seasonAvailable || prefs.seasonAvailable === 'All') {
      score += weights.season;
    } else if (!entry.intakes || entry.intakes.length === 0) {
      // Unknown/empty intakes score half
      score += weights.season * 0.5;
    } else if (
      entry.intakes.some((i) => i.toLowerCase() === prefs.seasonAvailable.toLowerCase())
    ) {
      score += weights.season;
      reasons.push(`${prefs.seasonAvailable} intake`);
    } else if (
      entry.intakes.some((i) => i.toLowerCase() === 'rolling' || i.startsWith('Q'))
    ) {
      score += weights.season * 0.75;
      reasons.push(`${entry.intakes.length} intakes/yr`);
    }

    // 5. Location (weight: 10)
    if (!prefs.location || prefs.location === 'All') {
      score += weights.location;
    } else {
      const allLocs = [entry.hq_location, ...(entry.work_locations || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!allLocs) {
        score += weights.location * 0.5;
      } else if (
        allLocs.includes(prefs.location.toLowerCase()) ||
        allLocs.includes('nationwide')
      ) {
        score += weights.location;
        reasons.push(prefs.location);
      }
    }

    // 6. Stipend (weight: 5)
    if (!prefs.minStipendBdt || prefs.minStipendBdt <= 0) {
      score += weights.stipend;
      if (entry.stipend_bdt && entry.stipend_bdt >= 15000) {
        reasons.push(`BDT ${entry.stipend_bdt.toLocaleString()}/mo`);
      }
    } else if (entry.stipend_bdt === null || entry.stipend_bdt === undefined) {
      // Unknown numeric stipend scores half
      score += weights.stipend * 0.5;
    } else if (entry.stipend_bdt >= prefs.minStipendBdt) {
      score += weights.stipend;
      reasons.push(`BDT ${entry.stipend_bdt.toLocaleString()}/mo`);
    }

    // 7. Verified (weight: 5)
    if (entry.verified) {
      score += weights.verified;
    } else {
      score += weights.verified * 0.5;
    }

    // 8. Additional recommender inputs: org_type & max_duration_months
    if (prefs.orgType && prefs.orgType !== 'All') {
      if (!entry.org_type) {
        score += ORG_TYPE_WEIGHT * 0.5;
      } else if (matchesOrgType(entry, prefs.orgType)) {
        score += ORG_TYPE_WEIGHT;
        reasons.push(prefs.orgType);
      }
    }

    if (prefs.maxDurationMonths && prefs.maxDurationMonths > 0) {
      if (entry.duration_months === null || entry.duration_months === undefined) {
        score += DURATION_WEIGHT * 0.5;
      } else if (entry.duration_months <= prefs.maxDurationMonths) {
        score += DURATION_WEIGHT;
        reasons.push(`${entry.duration_months}m duration`);
      }
    }

    // Small bonus for flagship
    if (entry.flagship) {
      score += FLAGSHIP_BONUS;
      reasons.push('flagship');
    }

    const topReasons = reasons.slice(0, 4);
    const whyLine =
      topReasons.length > 0
        ? `Why: ${topReasons.join(' · ')}`
        : `Why: ${entry.industry} · ${entry.org_type}`;

    return {
      entry,
      score: Math.round(score * 100) / 100,
      whyLine,
      matchedReasons: topReasons,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.entry.flagship !== b.entry.flagship) return a.entry.flagship ? -1 : 1;
    return getAlumniCountForEntry(b.entry) - getAlumniCountForEntry(a.entry);
  });

  return scored.slice(0, 3);
}

export function getInternshipsForCompany(
  entries: InternshipEntry[],
  companyId: string
): InternshipEntry[] {
  if (!companyId) return [];
  return entries.filter((entry) => entry.company_id === companyId);
}

export function formatExternalLinkLabel(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host.includes('tbsgraduates.net')) return 'TBS Graduates';
    if (host.includes('growyourcareer')) return 'Grow Your Career';
    if (host.includes('thecvguy.net')) return 'The CV Guy';
    if (host.includes('tbsnews.net')) return 'The Business Standard';
    if (host.includes('thefinancialexpress')) return 'The Financial Express';
    if (host.includes('unilever.com')) return 'Unilever Careers';
    if (host.includes('telenor.com')) return 'Telenor Careers';
    if (host.includes('reckitt.com')) return 'Reckitt Careers';
    if (host.includes('bat.com')) return 'BAT Careers';
    if (host.includes('bracbank.com')) return 'BRAC Bank Careers';
    if (host.includes('brac.net')) return 'BRAC Circular';
    if (host.includes('sc.com')) return 'Standard Chartered Careers';
    if (host.includes('ewubd.edu')) return 'EWU Career Counseling Center';
    if (host.includes('bdrecruit.net')) return 'BDRecruit';
    return host;
  } catch {
    return url;
  }
}
