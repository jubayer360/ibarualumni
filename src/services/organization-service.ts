import { generateUUID } from '../lib/uuid';
import { Organization, Industry, OrganizationAlias } from '../types/database.types';
import { supabaseDataService } from './supabase-data-service';

class OrganizationService {
  private storageKey = 'iba_ru_organizations_v3';
  private industriesStorageKey = 'iba_ru_industries_v3';
  private organizations: Organization[] = [];
  private industries: Industry[] = [];
  private aliases: OrganizationAlias[] = [];
  private listeners: Set<() => void> = new Set();
  private uploads = new Map<string, Promise<void>>();

  constructor() {
    this.loadInitialData();
  }

  private loadInitialData() {
    try {
      if (typeof localStorage !== 'undefined') {
        const cached = localStorage.getItem(this.storageKey);
        if (cached) {
          this.organizations = JSON.parse(cached);
        }
        const cachedInd = localStorage.getItem(this.industriesStorageKey);
        if (cachedInd) {
          this.industries = JSON.parse(cachedInd);
        }
      }
    } catch {}
    this.refreshFromSupabase();
  }

  private sameBySlug<T extends { id: string; slug: string; updated_at?: string }>(left: T[], right: T[]): boolean {
    if (left.length !== right.length) return false;
    return left.every((item, index) => {
      const other = right[index];
      return item.id === other.id && item.slug === other.slug && item.updated_at === other.updated_at;
    });
  }

  public async refreshFromSupabase(): Promise<void> {
    try {
      if (!supabaseDataService.isConnected()) return;

      const remoteCompanies = await supabaseDataService.fetchCompanies();
      if (remoteCompanies.ok) {
        const remoteBySlug = new Map(remoteCompanies.data.map((org) => [org.slug, org]));
        // Keep only companies whose upload is still in flight. Anything else
        // missing from Supabase was deleted, so a cached copy must not linger.
        const pendingUploads = this.organizations.filter(
          (org) => this.uploads.has(org.id) && !remoteBySlug.has(org.slug)
        );
        const next = [...remoteCompanies.data, ...pendingUploads];
        if (!this.sameBySlug(this.organizations, next)) {
          this.organizations = next;
          this.saveToStorage();
          this.notifyListeners();
        }
      }

      const remoteIndustries = await supabaseDataService.fetchIndustries();
      if (remoteIndustries.ok && !this.sameBySlug(this.industries, remoteIndustries.data)) {
        this.industries = remoteIndustries.data;
        this.saveIndustriesToStorage();
        this.notifyListeners();
      }
    } catch {
      // Non-blocking background sync error
    }
  }

  private saveToStorage() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.storageKey, JSON.stringify(this.organizations));
      }
    } catch {}
  }

  private saveIndustriesToStorage() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.industriesStorageKey, JSON.stringify(this.industries));
      }
    } catch {}
  }

  private notifyListeners() {
    this.listeners.forEach(fn => {
      try {
        fn();
      } catch {}
    });
  }

  public discardLocal(id: string) {
    this.organizations = this.organizations.filter((org) => org.id !== id);
    this.uploads.delete(id);
    this.saveToStorage();
    this.notifyListeners();
  }

  public whenSettled(id: string): Promise<void> {
    return this.uploads.get(id) ?? Promise.resolve();
  }

  private trackUpload(id: string, task: Promise<void>) {
    this.uploads.set(id, task);
    void task.finally(() => {
      if (this.uploads.get(id) === task) this.uploads.delete(id);
    });
  }

  private uploadOrganization(org: Organization): Promise<void> {
    const task = (async () => {
      const result = await supabaseDataService.saveCompany(org);
      if (!result.ok) {
        throw new Error(result.error || 'Could not save the company to Supabase.');
      }
      if (result.logoUrl) {
        const index = this.organizations.findIndex((item) => item.id === org.id);
        if (index >= 0) {
          this.organizations[index] = {
            ...this.organizations[index],
            logo_url: result.logoUrl,
            logo_path: result.logoPath || undefined,
          };
          this.saveToStorage();
          this.notifyListeners();
        }
      }
    })();
    this.trackUpload(org.id, task);
    void task.catch(() => {});
    return task;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getAllOrganizations(): Organization[] {
    return [...this.organizations];
  }

  public getAllIndustries(): Industry[] {
    return [...this.industries];
  }

  public getOrganizationById(id: string): Organization | undefined {
    return this.organizations.find(o => o.id === id);
  }

  public getOrganizationBySlug(slug: string): Organization | undefined {
    const s = slug.toLowerCase();
    const direct = this.organizations.find(o => o.slug === s);
    if (direct) return direct;
    return this.organizations.find(o => o.slug.includes(s) || s.includes(o.slug));
  }

  public findCanonicalOrganization(inputName: string): Organization | undefined {
    if (!inputName || !inputName.trim()) return undefined;
    const query = inputName.trim().toLowerCase();
    
    // Direct ID match
    const byId = this.organizations.find(o => o.id === inputName.trim());
    if (byId) return byId;

    // Direct slug match
    const bySlug = this.organizations.find(o => o.slug.toLowerCase() === query);
    if (bySlug) return bySlug;

    // Exact name or normalized match
    const exact = this.organizations.find(o => o.normalized_name === query || o.name.toLowerCase() === query);
    if (exact) return exact;

    // Check alias match
    const aliasMatch = this.aliases.find(a => a.alias_name.toLowerCase() === query);
    if (aliasMatch) {
      return this.organizations.find(o => o.id === aliasMatch.organization_id);
    }

    // Fuzzy contains match (only if query is sufficiently long, >= 3 chars)
    if (query.length >= 3) {
      const fuzzy = this.organizations.find(o => 
        o.normalized_name.includes(query) || 
        query.includes(o.normalized_name) ||
        o.name.toLowerCase().includes(query) ||
        query.includes(o.name.toLowerCase())
      );
      if (fuzzy) return fuzzy;
    }

    return undefined;
  }

  public createOrganization(data: Omit<Organization, 'id' | 'created_at' | 'updated_at'>): Organization {
    const id = generateUUID();
    const newOrg: Organization = {
      ...data,
      id,
      normalized_name: data.normalized_name || data.name.trim().toLowerCase(),
      slug: data.slug || data.name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-'),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    this.organizations.unshift(newOrg);
    this.saveToStorage();
    this.notifyListeners();
    void this.uploadOrganization(newOrg);

    return newOrg;
  }

  public updateOrganization(id: string, data: Partial<Organization>): Organization | undefined {
    const index = this.organizations.findIndex(o => o.id === id);
    if (index === -1) return undefined;

    const updated: Organization = {
      ...this.organizations[index],
      ...data,
      updated_at: new Date().toISOString()
    };
    if (data.name && !data.normalized_name) {
      updated.normalized_name = data.name.trim().toLowerCase();
    }

    this.organizations[index] = updated;
    this.saveToStorage();
    this.notifyListeners();
    void this.uploadOrganization(updated);

    return updated;
  }

  public deleteOrganization(id: string): boolean {
    const removed = this.organizations.find(o => o.id === id);
    if (!removed) return false;

    this.organizations = this.organizations.filter(o => o.id !== id);
    this.saveToStorage();
    this.notifyListeners();

    const task = (async () => {
      const result = await supabaseDataService.deleteCompany(id, removed.slug);
      if (!result.ok) {
        this.organizations.unshift(removed);
        this.saveToStorage();
        this.notifyListeners();
        throw new Error(result.error || 'Could not delete the company from Supabase.');
      }
    })();
    this.trackUpload(id, task);
    void task.catch(() => {});

    return true;
  }

  public createIndustry(name: string, description?: string): Industry {
    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    const existing = this.industries.find(i => i.slug === slug);
    if (existing) return existing;

    const newInd: Industry = {
      id: `ind-${Date.now()}`,
      name: name.trim(),
      slug,
      description: description || name.trim(),
      is_active: true,
      created_at: new Date().toISOString()
    };
    this.industries.push(newInd);
    this.saveIndustriesToStorage();
    this.notifyListeners();

    void supabaseDataService.saveIndustry(newInd);

    return newInd;
  }

  public addAlias(organizationId: string, aliasName: string): OrganizationAlias {
    const alias: OrganizationAlias = {
      id: `alias-${Date.now()}`,
      organization_id: organizationId,
      alias_name: aliasName.trim(),
      created_at: new Date().toISOString()
    };
    this.aliases.push(alias);
    return alias;
  }

  // Admin Merge Tool: Re-assigns source organization to target organization
  public mergeOrganizations(sourceOrgId: string, targetOrgId: string): { success: boolean; message: string } {
    const source = this.getOrganizationById(sourceOrgId);
    const target = this.getOrganizationById(targetOrgId);

    if (!source || !target) {
      return { success: false, message: 'Invalid organization IDs provided for merge.' };
    }

    // Automatically create alias from source name into target
    this.addAlias(targetOrgId, source.name);

    // Re-point existing aliases
    this.aliases.forEach(a => {
      if (a.organization_id === sourceOrgId) {
        a.organization_id = targetOrgId;
      }
    });

    // Remove source organization
    this.deleteOrganization(sourceOrgId);

    return { 
      success: true, 
      message: `Successfully merged "${source.name}" into "${target.name}". All associated career histories re-routed.` 
    };
  }
}

export const organizationService = new OrganizationService();
