import { profileService } from './profile-service';
import { organizationService } from './organization-service';
import { batchService } from './batch-service';
import { mapNameForCountry } from '../lib/countries';

export interface AnalyticsKPIs {
  totalAlumni: number;
  totalOrganizations: number;
  totalIndustries: number;
  totalRoles: number;
}

export interface OrgSegmentData {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  count: number;
  percentage: number;
  color: string;
  logoType: string;
  logoUrl?: string;
}

export interface CareerRoleBubbleData {
  id: string;
  title: string;
  count: number;
  percentage: number;
  color: string;
  bgGradient: string;
  radius: number;
  xOffset: number;
  yOffset: number;
}

export interface CountryMarkerData {
  name: string;
  code: string;
  alumniCount: number;
  percentage: number;
  city: string;
  /** Where the marker sits; [longitude, latitude]. Missing for countries we can't place. */
  coordinates?: [number, number];
  /** The country's name in the world map data, so its outline can be highlighted. */
  mapName?: string;
  isMajor: boolean;
  hasCallout: boolean;
  region: string;
}

export interface HeatmapCellData {
  batch: string;
  batchCode: string;
  industry: string;
  count: number;
  intensity: number; // 0.1 to 1.0
}

interface CountryMeta {
  code: string;
  mapName: string;
  /** A main city, [longitude, latitude], so markers sit where alumni actually live. */
  coordinates: [number, number];
  region: string;
  aliases?: string[];
}

const COUNTRY_META: CountryMeta[] = [
  { code: 'BD', mapName: 'Bangladesh', coordinates: [90.41, 23.81], region: 'South Asia' },
  { code: 'IN', mapName: 'India', coordinates: [77.21, 28.61], region: 'South Asia' },
  { code: 'PK', mapName: 'Pakistan', coordinates: [67.0, 24.86], region: 'South Asia' },
  { code: 'NP', mapName: 'Nepal', coordinates: [85.32, 27.72], region: 'South Asia' },
  { code: 'LK', mapName: 'Sri Lanka', coordinates: [79.86, 6.93], region: 'South Asia' },
  { code: 'AE', mapName: 'United Arab Emirates', coordinates: [55.27, 25.2], region: 'Middle East', aliases: ['uae', 'dubai'] },
  { code: 'SA', mapName: 'Saudi Arabia', coordinates: [46.68, 24.71], region: 'Middle East', aliases: ['ksa'] },
  { code: 'QA', mapName: 'Qatar', coordinates: [51.53, 25.29], region: 'Middle East' },
  { code: 'KW', mapName: 'Kuwait', coordinates: [47.98, 29.38], region: 'Middle East' },
  { code: 'OM', mapName: 'Oman', coordinates: [58.41, 23.59], region: 'Middle East' },
  { code: 'BH', mapName: 'Bahrain', coordinates: [50.59, 26.23], region: 'Middle East' },
  { code: 'MV', mapName: 'Maldives', coordinates: [73.51, 4.18], region: 'South Asia' },
  { code: 'MU', mapName: 'Mauritius', coordinates: [57.5, -20.16], region: 'Africa' },
  { code: 'SG', mapName: 'Singapore', coordinates: [103.82, 1.35], region: 'Southeast Asia' },
  { code: 'MY', mapName: 'Malaysia', coordinates: [101.69, 3.14], region: 'Southeast Asia' },
  { code: 'TH', mapName: 'Thailand', coordinates: [100.5, 13.76], region: 'Southeast Asia' },
  { code: 'ID', mapName: 'Indonesia', coordinates: [106.85, -6.21], region: 'Southeast Asia' },
  { code: 'CN', mapName: 'China', coordinates: [116.4, 39.9], region: 'East Asia' },
  { code: 'HK', mapName: 'Hong Kong', coordinates: [114.17, 22.32], region: 'East Asia' },
  { code: 'JP', mapName: 'Japan', coordinates: [139.69, 35.69], region: 'East Asia' },
  { code: 'KR', mapName: 'South Korea', coordinates: [126.98, 37.57], region: 'East Asia', aliases: ['korea'] },
  { code: 'GB', mapName: 'United Kingdom', coordinates: [-0.13, 51.51], region: 'Europe', aliases: ['uk', 'england', 'great britain'] },
  { code: 'DE', mapName: 'Germany', coordinates: [13.4, 52.52], region: 'Europe' },
  { code: 'FR', mapName: 'France', coordinates: [2.35, 48.86], region: 'Europe' },
  { code: 'NL', mapName: 'Netherlands', coordinates: [4.9, 52.37], region: 'Europe' },
  { code: 'IT', mapName: 'Italy', coordinates: [12.5, 41.9], region: 'Europe' },
  { code: 'SE', mapName: 'Sweden', coordinates: [18.07, 59.33], region: 'Europe' },
  { code: 'FI', mapName: 'Finland', coordinates: [24.94, 60.17], region: 'Europe' },
  { code: 'IE', mapName: 'Ireland', coordinates: [-6.26, 53.35], region: 'Europe' },
  { code: 'US', mapName: 'United States of America', coordinates: [-74.0, 40.71], region: 'North America', aliases: ['usa', 'us', 'united states', 'america'] },
  { code: 'CA', mapName: 'Canada', coordinates: [-79.38, 43.65], region: 'North America' },
  { code: 'AU', mapName: 'Australia', coordinates: [151.21, -33.87], region: 'Oceania' },
  { code: 'NZ', mapName: 'New Zealand', coordinates: [174.76, -36.85], region: 'Oceania' }
];

function findCountryMeta(name: string): CountryMeta | undefined {
  const key = name.trim().toLowerCase();
  return COUNTRY_META.find(m => m.mapName.toLowerCase() === key || m.aliases?.includes(key));
}

class AnalyticsService {
  public getNetworkSummaryMetrics() {
    const profiles = profileService.getAllProfiles();
    const orgs = organizationService.getAllOrganizations();
    const batches = batchService.getAllBatches();
    const industries = organizationService.getAllIndustries();
    const countries = new Set(profiles.map(p => p.location_country || 'Bangladesh').filter(Boolean));

    // Also include any unique custom company names from profiles/employment
    const customCompanySet = new Set<string>();
    orgs.forEach(o => customCompanySet.add(o.name.toLowerCase()));
    profiles.forEach(p => {
      const full = profileService.getFullRecordById(p.id);
      const emp = full?.employment?.find(e => e.is_current) || full?.employment?.[0];
      const orgName = emp?.custom_company_name || p.current_organization_name;
      if (orgName && orgName.trim()) customCompanySet.add(orgName.trim().toLowerCase());
    });

    // The database also counts these, so the homepage is right before records load.
    const stats = profileService.getPublicStats();

    return {
      // Everyone in the directory: approved profiles plus roster names added by admins.
      totalAlumni: Math.max(profileService.getDirectoryProfiles().length, stats?.totalAlumni ?? 0),
      totalOrganizations: Math.max(orgs.length, customCompanySet.size, stats?.organizationCount ?? 0),
      totalIndustries: industries.length,
      totalCountries: Math.max(1, countries.size),
      totalBatches: batches.length
    };
  }

  // 1. KPI Summary Metrics: the homepage counts (everyone listed, not only signed-up profiles),
  // plus the number of roles in the Job Roles list.
  public getKPIs(): AnalyticsKPIs {
    const summary = this.getNetworkSummaryMetrics();
    return {
      totalAlumni: summary.totalAlumni,
      totalOrganizations: summary.totalOrganizations,
      totalIndustries: summary.totalIndustries,
      totalRoles: this.getCareerRoleBubbles().length
    };
  }

  // 2. Where IBA Works: Dynamic Segments from live alumni database
  public getWhereIBAWorksSegments(): OrgSegmentData[] {
    const profiles = profileService.getAllProfiles();
    if (profiles.length === 0) {
      return [];
    }

    const companyCounts = new Map<string, { count: number; name: string; slug: string; logoType: string; logoUrl?: string }>();
    let totalEmployed = 0;

    profiles.forEach(p => {
      const full = profileService.getFullRecordById(p.id);
      const emp = full?.employment?.find(e => e.is_current) || full?.employment?.[0];
      
      const orgIdentifier = emp?.company_id 
        || emp?.organization_id 
        || p.current_organization_id 
        || emp?.custom_company_name 
        || p.current_organization_name;

      if (!orgIdentifier && !emp) return;

      totalEmployed++;

      // Canonical lookup via organizationService
      const canonicalOrg = orgIdentifier
        ? (organizationService.getOrganizationById(orgIdentifier)
           || organizationService.findCanonicalOrganization(orgIdentifier)
           || organizationService.getOrganizationBySlug(orgIdentifier))
        : undefined;

      let cName = '';
      let cSlug = '';
      let logo = 'generic';
      let logoUrl: string | undefined;

      if (canonicalOrg) {
        cName = canonicalOrg.name;
        cSlug = canonicalOrg.slug;
        logo = canonicalOrg.slug;
        logoUrl = canonicalOrg.logo_url;
      } else {
        const rawName = (emp?.custom_company_name || p.current_organization_name || emp?.organization_id || '').trim();
        // If rawName looks like a UUID and not found in catalog, avoid displaying raw UUID
        if (!rawName || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawName)) {
          cName = 'Other Enterprise';
          cSlug = 'other-enterprise';
        } else {
          cName = rawName;
          cSlug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        }
      }

      if (cName) {
        const key = cSlug || cName.toLowerCase();
        const item = companyCounts.get(key) || { count: 0, name: cName, slug: cSlug, logoType: logo, logoUrl };
        item.count += 1;
        if (!item.logoUrl && logoUrl) item.logoUrl = logoUrl;
        companyCounts.set(key, item);
      }
    });

    if (companyCounts.size === 0) {
      return [];
    }

    const sorted = Array.from(companyCounts.values()).sort((a, b) => b.count - a.count);
    const colorPalette = [
      '#157F4A', '#7C3AED', '#059669', '#DC2626', '#0284C7', 
      '#D97706', '#DB2777', '#16A34A', '#EA580C', '#9333EA'
    ];

    return sorted.map((item, idx) => ({
      id: item.slug,
      name: item.name,
      shortName: item.name.length > 22 ? item.name.split(' ')[0] : item.name,
      slug: item.slug,
      count: item.count,
      percentage: totalEmployed > 0 ? Number(((item.count / totalEmployed) * 100).toFixed(1)) : 0,
      color: colorPalette[idx % colorPalette.length],
      logoType: item.logoType,
      logoUrl: item.logoUrl
    }));
  }

  // 3. Career Roles: Dynamic Bubble Data from actual alumni job titles
  public getCareerRoleBubbles(): CareerRoleBubbleData[] {
    const profiles = profileService.getAllProfiles();
    if (profiles.length === 0) {
      return [];
    }

    const roleCounts = new Map<string, number>();

    profiles.forEach(p => {
      const full = profileService.getFullRecordById(p.id);
      const emp = full?.employment?.find(e => e.is_current) || full?.employment?.[0];
      const roleTitle = emp?.job_title || p.current_job_title;
      if (roleTitle && roleTitle.trim() && roleTitle.trim().toLowerCase() !== 'alumnus') {
        const clean = roleTitle.trim();
        roleCounts.set(clean, (roleCounts.get(clean) || 0) + 1);
      }
    });

    if (roleCounts.size === 0) {
      return [];
    }

    const sorted = Array.from(roleCounts.entries()).sort((a, b) => b[1] - a[1]);
    const maxCount = sorted[0]?.[1] || 1;

    const gradients = [
      { color: '#3B82F6', grad: 'from-brand-600 via-indigo-600 to-brand-800' },
      { color: '#06B6D4', grad: 'from-cyan-500 to-brand-600' },
      { color: '#F59E0B', grad: 'from-amber-500 to-orange-600' },
      { color: '#10B981', grad: 'from-teal-400 to-emerald-600' },
      { color: '#8B5CF6', grad: 'from-purple-500 to-indigo-600' },
      { color: '#EC4899', grad: 'from-pink-500 to-rose-600' },
      { color: '#14B8A6', grad: 'from-teal-500 to-cyan-700' },
      { color: '#F97316', grad: 'from-orange-500 to-amber-600' }
    ];

    const offsets = [
      { x: 0, y: 0 },
      { x: -120, y: 20 },
      { x: 125, y: 25 },
      { x: 95, y: -65 },
      { x: 85, y: 55 },
      { x: 35, y: 90 },
      { x: -45, y: 85 },
      { x: -130, y: 90 }
    ];

    return sorted.map(([title, count], idx) => {
      const style = gradients[idx % gradients.length];
      const offset = offsets[idx % offsets.length];
      const weightRatio = count / maxCount;
      const radius = Math.round(40 + weightRatio * 42);

      return {
        id: title.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
        title,
        count,
        percentage: Number(((count / profiles.length) * 100).toFixed(1)),
        color: style.color,
        bgGradient: style.grad,
        radius,
        xOffset: offset.x,
        yOffset: offset.y
      };
    });
  }

  // 4. Global Footprint Countries from real alumni locations
  public getGlobalCountries(): CountryMarkerData[] {
    const profiles = profileService.getAllProfiles();
    if (profiles.length === 0) {
      return [];
    }

    const countryMap = new Map<string, { count: number; city: string }>();

    profiles.forEach(p => {
      const c = p.location_country || 'Bangladesh';
      const city = p.location_city || (c === 'Bangladesh' ? 'Dhaka' : '');
      const existing = countryMap.get(c) || { count: 0, city };
      existing.count += 1;
      countryMap.set(c, existing);
    });

    return Array.from(countryMap.entries())
      .map(([cName, data]) => {
        const meta = findCountryMeta(cName);
        return {
          name: cName,
          code: meta?.code || cName.slice(0, 2).toUpperCase(),
          alumniCount: data.count,
          // Share of alumni whose location we know (approved profiles), not of the whole roster.
          percentage: Number(((data.count / profiles.length) * 100).toFixed(1)),
          city: data.city,
          coordinates: meta?.coordinates,
          mapName: meta?.mapName || mapNameForCountry(cName),
          isMajor: data.count >= 3 || cName.toLowerCase().includes('bangladesh'),
          hasCallout: true,
          region: meta?.region || 'Global'
        };
      })
      .sort((a, b) => b.alumniCount - a.alumniCount);
  }

  /** How many people the footprint map covers, against everyone the directory lists. */
  public getFootprintCoverage(): { located: number; directoryTotal: number } {
    const located = profileService.getAllProfiles().length;
    const stats = profileService.getPublicStats();
    const directoryTotal = Math.max(profileService.getDirectoryProfiles().length, stats?.totalAlumni ?? 0, located);
    return { located, directoryTotal };
  }

  // 5. Heatmap Matrix Data (Batches vs Industries)
  public getHeatmapData(): {
    batches: { code: string; label: string }[];
    industries: string[];
    matrix: HeatmapCellData[];
  } {
    const rawBatches = batchService.getAllBatches();
    const batches = rawBatches.slice(0, 8).map(b => ({
      code: b.code,
      label: b.name
    }));

    const rawIndustries = organizationService.getAllIndustries();
    const industries = rawIndustries.slice(0, 8).map(i => i.name);

    const profiles = profileService.getAllProfiles();
    const countMap = new Map<string, number>();

    profiles.forEach(p => {
      const full = profileService.getFullRecordById(p.id);
      const batch = batchService.getBatchById(p.batch_id) || rawBatches.find(b => b.code === p.batch_code);
      const batchCode = batch?.code || p.batch_code || 'BB1';
      const emp = full?.employment?.find(e => e.is_current) || full?.employment?.[0];

      const orgIdentifier = emp?.company_id 
        || emp?.organization_id 
        || p.current_organization_id 
        || emp?.custom_company_name 
        || p.current_organization_name;

      if (orgIdentifier) {
        const org = organizationService.getOrganizationById(orgIdentifier)
          || organizationService.findCanonicalOrganization(orgIdentifier)
          || organizationService.getOrganizationBySlug(orgIdentifier);

        let indName: string | undefined;
        if (org?.industry_id) {
          indName = rawIndustries.find(i => i.id === org.industry_id)?.name;
        }

        if (indName) {
          const key = `${batchCode}:${indName}`;
          countMap.set(key, (countMap.get(key) || 0) + 1);
        }
      }
    });

    const matrix: HeatmapCellData[] = [];
    batches.forEach(b => {
      industries.forEach(ind => {
        const count = countMap.get(`${b.code}:${ind}`) || 0;
        matrix.push({
          batch: b.label,
          batchCode: b.code,
          industry: ind,
          count,
          intensity: count > 0 ? Math.min(1, Math.max(0.2, count / 5)) : 0
        });
      });
    });

    return { batches, industries, matrix };
  }

  public getAlumniByCountry(countryName: string) {
    const canonical = profileService.getAllProfiles();
    const clean = countryName.trim().toLowerCase();

    // Exact match, so Niger does not pull in Nigeria.
    return canonical.filter(p => (p.location_country || 'Bangladesh').trim().toLowerCase() === clean);
  }
}

export const analyticsService = new AnalyticsService();
