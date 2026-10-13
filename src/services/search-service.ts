import { batchService } from './batch-service';
import { organizationService } from './organization-service';
import { profileService } from './profile-service';
import { stagingService } from './staging-service';

export type DetectedEntityType = 'organization' | 'batch' | 'person' | 'career_role' | 'location' | 'student_id' | 'general';

export interface SearchResultItem {
  id: string;
  type: DetectedEntityType;
  title: string;
  subtitle: string;
  badge?: string;
  targetUrl: string;
  score: number;
}

export interface UnifiedSearchOutput {
  query: string;
  detectedType: DetectedEntityType;
  results: SearchResultItem[];
  totalMatches: number;
}

class SearchService {
  public executeSearch(rawQuery: string, options?: { fullDirectory?: boolean }): UnifiedSearchOutput {
    const fullDirectory = options?.fullDirectory !== false;
    const query = rawQuery.trim().toLowerCase();
    if (!query) {
      return { query: rawQuery, detectedType: 'general', results: [], totalMatches: 0 };
    }

    const results: SearchResultItem[] = [];

    // 1. Detect Student ID pattern (10-digit numeric e.g. 2113285101)
    if (fullDirectory && /^\d{6,12}$/.test(query)) {
      const seedMember = stagingService.findMemberByStudentId(query);
      if (seedMember) {
        const batch = batchService.getBatchById(seedMember.batch_id);
        results.push({
          id: seedMember.id,
          type: 'student_id',
          title: seedMember.official_name,
          subtitle: batch
            ? `Institutional Student ID: ${seedMember.student_id} · ${batch.name}`
            : `Institutional Student ID: ${seedMember.student_id}`,
          badge: seedMember.claim_status === 'claimed' ? 'Claimed Profile' : 'Seed Record (Unclaimed)',
          targetUrl: `/claim?studentId=${seedMember.student_id}`,
          score: 100
        });
        return {
          query: rawQuery,
          detectedType: 'student_id',
          results,
          totalMatches: 1
        };
      }
    }

    // 2. Check Batch Match (BB6, BBA 06, Batch 6, BB1, etc.)
    const matchedBatch = batchService.getBatchByCode(query);
    if (matchedBatch) {
      results.push({
        id: matchedBatch.id,
        type: 'batch',
        title: matchedBatch.name,
        subtitle: matchedBatch.graduation_year
          ? `${matchedBatch.name} · ${matchedBatch.graduation_year}`
          : matchedBatch.name,
        badge: 'Batch Navigation',
        targetUrl: `/batches/${matchedBatch.code.toLowerCase()}`,
        score: 95
      });
    }

    // 3. Check Organization Match (BAT, Unilever, Grameenphone, etc.)
    const matchedOrg = organizationService.findCanonicalOrganization(query);
    if (matchedOrg) {
      const alumniAtOrg = profileService.getAlumniByOrganization(matchedOrg.id);
      results.push({
        id: matchedOrg.id,
        type: 'organization',
        title: matchedOrg.name,
        subtitle: matchedOrg.country?.trim()
          ? `${alumniAtOrg.length} IBA Alumni represented • ${matchedOrg.country.trim()}`
          : `${alumniAtOrg.length} IBA Alumni represented`,
        badge: 'Organization Intelligence',
        targetUrl: `/companies/${matchedOrg.slug}`,
        score: 90
      });
    }

    // 4. Check Person Matches (Profiles)
    const allProfiles = profileService.getAllProfiles();
    const matchingProfiles = allProfiles.filter(p => 
      p.official_name.toLowerCase().includes(query) || 
      p.display_name.toLowerCase().includes(query)
    );

    matchingProfiles.slice(0, 5).forEach(p => {
      const batch = batchService.getBatchById(p.batch_id);
      results.push({
        id: p.id,
        type: 'person',
        title: p.display_name,
        subtitle: fullDirectory
          ? `${p.headline || 'Alumnus'} • ${batch?.name || ''}`
          : (p.current_organization_name || ''),
        badge: 'Alumni Profile',
        targetUrl: `/alumni/${p.slug}`,
        score: 80
      });
    });

    // 5. Check Career Roles / Job Titles (e.g., Marketing, Strategy, Consultant)
    const roleMatches = allProfiles.filter(p => 
      p.current_job_title?.toLowerCase().includes(query) ||
      p.headline?.toLowerCase().includes(query)
    );

    if (roleMatches.length > 0 && !matchedOrg && !matchedBatch) {
      roleMatches.slice(0, 4).forEach(p => {
        // avoid duplicate if already listed in person
        if (!results.some(r => r.id === p.id)) {
          results.push({
            id: p.id,
            type: 'career_role',
            title: fullDirectory ? `${p.display_name} — ${p.current_job_title || p.headline}` : p.display_name,
            subtitle: fullDirectory
              ? `${p.current_organization_name || 'Organization'}${p.location_city ? ` • ${p.location_city}` : ''}`
              : (p.current_organization_name || ''),
            badge: 'Career Role',
            targetUrl: `/alumni/${p.slug}`,
            score: 75
          });
        }
      });
    }

    // 6. Check Location (e.g. Dhaka, Rajshahi, London)
    const locationMatches = fullDirectory ? allProfiles.filter(p => 
      p.location_city?.toLowerCase().includes(query) ||
      p.location_country?.toLowerCase().includes(query)
    ) : [];

    if (locationMatches.length > 0 && results.length < 3) {
      results.push({
        id: `loc-${query}`,
        type: 'location',
        title: `Alumni in ${query.toUpperCase()}`,
        subtitle: `${locationMatches.length} IBA alumni located in this region`,
        badge: 'Geographic Filter',
        targetUrl: `/directory?location=${encodeURIComponent(query)}`,
        score: 70
      });
    }

    // Determine likely primary entity type
    let detectedType: DetectedEntityType = 'general';
    if (results.length > 0) {
      detectedType = results[0].type;
    }

    return {
      query: rawQuery,
      detectedType,
      results: results.sort((a, b) => b.score - a.score),
      totalMatches: results.length
    };
  }
}

export const searchService = new SearchService();
