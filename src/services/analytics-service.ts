import { profileService } from './profile-service';
import { organizationService } from './organization-service';
import { batchService } from './batch-service';

export interface AnalyticsKPIs {
  totalAlumni: number;
  totalOrganizations: number;
  totalIndustries: number;
  totalCountries: number;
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
  xPercent: number;
  yPercent: number;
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

class AnalyticsService {
  public getNetworkSummaryMetrics() {
    const profiles = profileService.getAllProfiles();
    const orgs = organizationService.getAllOrganizations();
    const batches = batchService.getAllBatches();
    const industries = organizationService.getAllIndustries();
    const countries = new Set(profiles.map(p => p.location_country || 'Bangladesh').filter(Boolean));

    return {
      totalAlumni: profiles.length,
      totalOrganizations: orgs.length,
      totalIndustries: industries.length,
      totalCountries: Math.max(1, countries.size),
      totalBatches: batches.length
    };
  }

  // 1. KPI Summary Metrics matching dynamic database counts
  public getKPIs(): AnalyticsKPIs {
    const profiles = profileService.getAllProfiles();
    const orgs = organizationService.getAllOrganizations();
    const industries = organizationService.getAllIndustries();
    const countries = new Set(profiles.map(p => p.location_country || 'Bangladesh').filter(Boolean));

    return {
      totalAlumni: profiles.length,
      totalOrganizations: orgs.length,
      totalIndustries: industries.length,
      totalCountries: Math.max(1, countries.size)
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
      if (emp) {
        totalEmployed++;
        let cName = '';
        let cSlug = '';
        let logo = 'generic';
        let logoUrl: string | undefined;

        if (emp.organization_id) {
          const org = organizationService.getOrganizationById(emp.organization_id);
          if (org) {
            cName = org.name;
            cSlug = org.slug;
            logo = org.slug.split('-')[0];
            logoUrl = org.logo_url;
          } else {
            cName = emp.organization_id;
            cSlug = emp.organization_id.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          }
        } else if (emp.custom_company_name) {
          cName = emp.custom_company_name.trim();
          cSlug = cName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        }

        if (cName) {
          const item = companyCounts.get(cSlug) || { count: 0, name: cName, slug: cSlug, logoType: logo, logoUrl };
          item.count += 1;
          companyCounts.set(cSlug, item);
        }
      }
    });

    if (companyCounts.size === 0) {
      return [];
    }

    const sorted = Array.from(companyCounts.values()).sort((a, b) => b.count - a.count);
    const colorPalette = [
      '#0066FF', '#7C3AED', '#059669', '#DC2626', '#0284C7', 
      '#D97706', '#DB2777', '#16A34A', '#EA580C', '#9333EA'
    ];

    return sorted.map((item, idx) => ({
      id: item.slug,
      name: item.name,
      shortName: item.name.length > 18 ? item.name.split(' ')[0] : item.name,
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
      if (roleTitle && roleTitle.trim()) {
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
      { color: '#3B82F6', grad: 'from-blue-600 via-indigo-600 to-blue-800' },
      { color: '#06B6D4', grad: 'from-cyan-500 to-blue-600' },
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
      const city = p.location_city || 'Dhaka';
      const existing = countryMap.get(c) || { count: 0, city };
      existing.count += 1;
      countryMap.set(c, existing);
    });

    const coords: Record<string, { code: string; x: number; y: number; region: string }> = {
      'bangladesh': { code: 'BD', x: 71.5, y: 44.5, region: 'South Asia' },
      'united kingdom': { code: 'GB', x: 47.5, y: 27.5, region: 'Europe' },
      'united states': { code: 'US', x: 22.5, y: 37.0, region: 'North America' },
      'canada': { code: 'CA', x: 20.5, y: 26.0, region: 'North America' },
      'singapore': { code: 'SG', x: 74.8, y: 55.5, region: 'Southeast Asia' },
      'uae': { code: 'AE', x: 61.5, y: 43.5, region: 'Middle East' },
      'australia': { code: 'AU', x: 85.0, y: 73.5, region: 'Oceania' },
      'germany': { code: 'DE', x: 51.0, y: 29.0, region: 'Europe' },
      'malaysia': { code: 'MY', x: 73.5, y: 53.0, region: 'Southeast Asia' }
    };

    return Array.from(countryMap.entries()).map(([cName, data]) => {
      const lower = cName.toLowerCase();
      const meta = coords[lower] || { code: cName.slice(0, 2).toUpperCase(), x: 50, y: 50, region: 'Global' };

      return {
        name: cName,
        code: meta.code,
        alumniCount: data.count,
        percentage: Number(((data.count / profiles.length) * 100).toFixed(1)),
        city: data.city,
        xPercent: meta.x,
        yPercent: meta.y,
        isMajor: data.count >= 3 || lower.includes('bangladesh'),
        hasCallout: true,
        region: meta.region
      };
    });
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
      const batchCode = p.batch_code || 'BB1';
      const emp = full?.employment?.find(e => e.is_current) || full?.employment?.[0];
      if (emp?.organization_id) {
        const org = organizationService.getOrganizationById(emp.organization_id);
        const ind = org ? organizationService.getAllIndustries().find(i => i.id === org.industry_id) : undefined;
        if (ind) {
          const key = `${batchCode}:${ind.name}`;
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
          intensity: count > 0 ? Math.min(1, count / 10) : 0
        });
      });
    });

    return { batches, industries, matrix };
  }

  public getAlumniByCountry(countryName: string) {
    const canonical = profileService.getAllProfiles();
    const clean = countryName.toLowerCase();

    return canonical.filter(p => 
      (p.location_country || 'Bangladesh').toLowerCase().includes(clean)
    );
  }
}

export const analyticsService = new AnalyticsService();
