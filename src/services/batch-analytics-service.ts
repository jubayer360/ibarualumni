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

export interface BatchRoleStat {
  name: string;
  count: number;
  percentage: number;
}

export interface BatchAnalytics {
  batchId: string;
  batchName: string;
  batchCode: string;
  /** Approved profiles (signed up). Organizations and roles come from these. */
  totalAlumni: number;
  /** Everyone the batch lists: signed up plus roster names added by admins. */
  totalListed: number;
  totalOrganizations: number;
  /** Distinct current or primary roles, counted like the analytics Top Job Roles list. */
  totalRoles: number;
  description: string;
  topOrganizations: BatchOrganizationStat[];
  roles: BatchRoleStat[];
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

    // Roles: each person's current or primary job title, like the analytics Top Job Roles list
    const roleMap = new Map<string, { name: string; count: number }>();
    for (const r of records) {
      const currentEmp = r.employment.find(e => e.is_current) || r.employment[0];
      const name = (currentEmp?.job_title || r.profile.current_job_title || '').trim();
      if (!name || name.toLowerCase() === 'alumnus') continue;
      const existing = roleMap.get(name.toLowerCase());
      if (existing) existing.count += 1;
      else roleMap.set(name.toLowerCase(), { name, count: 1 });
    }
    const totalRoles = roleMap.size;

    const sortedRoles = Array.from(roleMap.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    const topRoleMax = sortedRoles.length > 0 ? sortedRoles[0].count : 1;
    const roles: BatchRoleStat[] = sortedRoles.slice(0, 5).map(role => ({
      name: role.name,
      count: role.count,
      percentage: Math.max(12, Math.round((role.count / topRoleMax) * 72))
    }));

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
      roles
    };
  }
}

export const batchAnalyticsService = new BatchAnalyticsService();
