import { batchService } from './batch-service';
import { profileService } from './profile-service';
import { organizationService } from './organization-service';

export interface BatchOrganizationStat {
  organizationId?: string;
  name: string;
  slug: string;
  count: number;
  percentage: number;
}

export interface BatchLocationStat {
  country: string;
  count: number;
  percentage: number;
}

export interface BatchAnalytics {
  batchId: string;
  batchName: string;
  batchCode: string;
  /** Approved profiles (signed up). Organizations and locations come from these. */
  totalAlumni: number;
  /** Everyone the batch lists: signed up plus roster names added by admins. */
  totalListed: number;
  totalOrganizations: number;
  /** Distinct current or primary roles, counted like the analytics Top Job Roles list. */
  totalRoles: number;
  description: string;
  topOrganizations: BatchOrganizationStat[];
  locations: BatchLocationStat[];
}

class BatchAnalyticsService {
  public getBatchAnalytics(batchIdOrCode: string): BatchAnalytics | null {
    const batch = batchService.getBatchByCode(batchIdOrCode) || batchService.getBatchById(batchIdOrCode);
    if (!batch) return null;

    const records = profileService.getFullRecordsByBatch(batch.id);
    const totalAlumni = records.length;
    const totalListed = profileService.getDirectoryProfilesByBatch(batch.id).length;

    // Derive organizations from active/current or primary employment
    const orgMap = new Map<string, { count: number; name: string; slug: string; orgId?: string }>();

    for (const r of records) {
      const currentEmp = r.employment.find(e => e.is_current) || r.employment[0];
      let orgName = r.profile.current_organization_name;
      let orgId = r.profile.current_organization_id;
      let orgSlug = '';

      const orgIdentifier = currentEmp?.company_id 
        || currentEmp?.organization_id 
        || orgId 
        || currentEmp?.custom_company_name 
        || orgName;

      const org = orgIdentifier
        ? (organizationService.getOrganizationById(orgIdentifier)
           || organizationService.findCanonicalOrganization(orgIdentifier)
           || organizationService.getOrganizationBySlug(orgIdentifier))
        : undefined;

      if (org) {
        orgName = org.name;
        orgId = org.id;
        orgSlug = org.slug;
      } else {
        const raw = (currentEmp?.custom_company_name || orgName || currentEmp?.organization_id || '').trim();
        if (!raw || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw)) {
          orgName = 'Other Enterprise';
          orgSlug = 'other-enterprise';
        } else {
          orgName = raw;
          orgSlug = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        }
      }

      const key = orgId || orgName.toLowerCase();
      const existing = orgMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        orgMap.set(key, { count: 1, name: orgName, slug: orgSlug, orgId });
      }
    }

    const sortedOrgs = Array.from(orgMap.values()).sort((a, b) => b.count - a.count);
    const totalOrganizations = orgMap.size;

    // Scale bars: top organization reaches ~70-75% bar fill matching reference visual
    const topOrgMax = sortedOrgs.length > 0 ? sortedOrgs[0].count : 1;
    const topOrganizations: BatchOrganizationStat[] = sortedOrgs.slice(0, 5).map(o => ({
      organizationId: o.orgId,
      name: o.name,
      slug: o.slug,
      count: o.count,
      percentage: Math.max(12, Math.round((o.count / topOrgMax) * 72))
    }));

    // Distinct roles: each person's current or primary job title
    const roleSet = new Set<string>();
    for (const r of records) {
      const currentEmp = r.employment.find(e => e.is_current) || r.employment[0];
      const role = (currentEmp?.job_title || r.profile.current_job_title || '').trim().toLowerCase();
      if (role && role !== 'alumnus') roleSet.add(role);
    }
    const totalRoles = roleSet.size;

    // Derive locations
    const countryMap = new Map<string, number>();
    for (const r of records) {
      const country = r.profile.location_country || 'Bangladesh';
      countryMap.set(country, (countryMap.get(country) || 0) + 1);
    }

    const sortedCountries = Array.from(countryMap.entries()).sort((a, b) => b[1] - a[1]);
    const topCountriesList = sortedCountries.slice(0, 4);
    const otherCountriesCount = sortedCountries.slice(4).reduce((sum, item) => sum + item[1], 0);

    const locMax = sortedCountries.length > 0 ? sortedCountries[0][1] : 1;

    const locations: BatchLocationStat[] = topCountriesList.map(([country, count]) => ({
      country,
      count,
      percentage: Math.max(4, Math.round((count / locMax) * 94))
    }));

    if (otherCountriesCount > 0 || sortedCountries.length > 4) {
      locations.push({
        country: 'Others',
        count: otherCountriesCount || 1,
        percentage: Math.max(3, Math.round(((otherCountriesCount || 1) / locMax) * 94))
      });
    }

    const description = `A cohort of ${totalListed} ${totalListed === 1 ? 'person' : 'people'} listed in the IBA alumni directory.`;

    return {
      batchId: batch.id,
      batchName: batch.name,
      batchCode: batch.code,
      totalAlumni,
      totalListed,
      totalOrganizations,
      totalRoles,
      description,
      topOrganizations,
      locations
    };
  }
}

export const batchAnalyticsService = new BatchAnalyticsService();
