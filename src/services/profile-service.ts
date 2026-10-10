import { ComprehensiveAlumniRecord } from '../data/mock-dataset';
import { AlumniProfile, EmploymentHistory, EducationHistory, ProfileActivity, SocialLink } from '../types/database.types';
import { organizationService } from './organization-service';
import { supabaseDataService } from './supabase-data-service';

export interface DirectoryFilterParams {
  query?: string;
  batchId?: string;
  organizationId?: string;
  industryId?: string;
  city?: string;
  country?: string;
  hasEmployment?: boolean;
}

const STORAGE_KEY = 'iba_alumni_dynamic_records_v2';

class ProfileService {
  private records: ComprehensiveAlumniRecord[] = [];
  private listeners: Set<() => void> = new Set();
  private isHydrated: boolean = false;

  constructor() {
    this.initRecords();
  }

  private initRecords() {
    // 1. Hydrate from local browser cache if available
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        this.records = JSON.parse(cached);
      }
    } catch (e) {
      console.warn('[ProfileService] Could not parse cached records:', e);
    }

    // 2. Hydrate from Supabase PostgreSQL if configured
    if (supabaseDataService.isConnected()) {
      this.syncFromSupabase();
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach(fn => fn());
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.records));
    } catch (e) {
      console.warn('[ProfileService] Local storage write failed:', e);
    }
  }

  public async syncFromSupabase(): Promise<void> {
    if (!supabaseDataService.isConnected()) return;

    try {
      const remoteRecords = await supabaseDataService.fetchAllProfiles();
      if (remoteRecords.length > 0) {
        // Merge or replace with authoritative Supabase data
        this.records = remoteRecords;
        this.isHydrated = true;
        this.notify();
      }
    } catch (err) {
      console.warn('[ProfileService] Supabase sync error:', err);
    }
  }

  public getAllProfiles(): AlumniProfile[] {
    return this.records
      .map(r => this.sanitizePublicProfile(r.profile))
      .filter(p => p.is_directory_visible && p.profile_status === 'published');
  }

  public getAllFullRecords(): ComprehensiveAlumniRecord[] {
    return [...this.records];
  }

  // Strict Privacy Masking
  private sanitizePublicProfile(profile: AlumniProfile): AlumniProfile {
    return {
      ...profile,
      private_email: profile.is_email_public ? profile.private_email : undefined,
      phone: profile.is_phone_public ? profile.phone : undefined
      // student_id is stored in batch_members and never on alumni_profiles
    };
  }

  public getFullRecordBySlug(slug: string): ComprehensiveAlumniRecord | undefined {
    const record = this.records.find(r => r.profile.slug === slug);
    if (!record) return undefined;

    return {
      ...record,
      profile: this.sanitizePublicProfile(record.profile)
    };
  }

  public getFullRecordById(profileId: string): ComprehensiveAlumniRecord | undefined {
    return this.records.find(r => r.profile.id === profileId);
  }

  public getEditableRecordById(profileId: string): ComprehensiveAlumniRecord | undefined {
    return this.records.find(r => r.profile.id === profileId);
  }

  public updateComprehensiveRecord(profileId: string, updates: Partial<ComprehensiveAlumniRecord>): void {
    const idx = this.records.findIndex(r => r.profile.id === profileId);
    if (idx !== -1) {
      const updatedRecord: ComprehensiveAlumniRecord = {
        ...this.records[idx],
        ...updates,
        profile: {
          ...this.records[idx].profile,
          ...(updates.profile || {}),
          updated_at: new Date().toISOString()
        }
      };

      this.records[idx] = updatedRecord;
      this.notify();

      // Persist to Supabase if configured
      if (supabaseDataService.isConnected()) {
        supabaseDataService.saveProfile(updatedRecord);
      }
    }
  }

  public getProfileById(profileId: string): AlumniProfile | undefined {
    const record = this.records.find(r => r.profile.id === profileId);
    return record ? this.sanitizePublicProfile(record.profile) : undefined;
  }

  public getAlumniByOrganization(orgId: string): AlumniProfile[] {
    return this.records
      .filter(r => r.employment.some(e => e.organization_id === orgId))
      .map(r => this.sanitizePublicProfile(r.profile));
  }

  public getAlumniByBatch(batchId: string): AlumniProfile[] {
    return this.records
      .filter(r => r.profile.batch_id === batchId)
      .map(r => this.sanitizePublicProfile(r.profile));
  }

  public getFullRecordsByBatch(batchId: string): ComprehensiveAlumniRecord[] {
    return this.records.filter(r => r.profile.batch_id === batchId);
  }

  public filterDirectory(params: DirectoryFilterParams): AlumniProfile[] {
    return this.records
      .filter(record => {
        const { profile, employment } = record;

        // Visibility check
        if (!profile.is_directory_visible || profile.profile_status !== 'published') {
          return false;
        }

        // Batch Filter
        if (params.batchId && profile.batch_id !== params.batchId) {
          return false;
        }

        // Organization Filter
        if (params.organizationId) {
          const worksAtOrg = employment.some(e => e.organization_id === params.organizationId);
          if (!worksAtOrg) return false;
        }

        // Industry Filter
        if (params.industryId) {
          const inIndustry = employment.some(e => {
            const org = organizationService.getOrganizationById(e.organization_id);
            return org?.industry_id === params.industryId;
          });
          if (!inIndustry) return false;
        }

        // City / District Filter
        if (params.city) {
          const c = params.city.toLowerCase();
          const matchCity = profile.location_city?.toLowerCase().includes(c) ||
            profile.district?.toLowerCase().includes(c) ||
            profile.upazila?.toLowerCase().includes(c) ||
            profile.division?.toLowerCase().includes(c);
          if (!matchCity) return false;
        }

        // Country Filter
        if (params.country && profile.location_country.toLowerCase() !== params.country.toLowerCase()) {
          return false;
        }

        // Employment presence
        if (params.hasEmployment !== undefined) {
          if (params.hasEmployment && employment.length === 0) return false;
          if (!params.hasEmployment && employment.length > 0) return false;
        }

        // Search Query (Name, Headline, Organization, Role, District, Upazila)
        if (params.query && params.query.trim() !== '') {
          const q = params.query.toLowerCase().trim();
          const nameMatch = profile.official_name.toLowerCase().includes(q) || profile.display_name.toLowerCase().includes(q);
          const headlineMatch = profile.headline?.toLowerCase().includes(q);
          const geoMatch = 
            profile.district?.toLowerCase().includes(q) ||
            profile.upazila?.toLowerCase().includes(q) ||
            profile.division?.toLowerCase().includes(q) ||
            profile.union_name?.toLowerCase().includes(q);
          const roleMatch = employment.some(e => e.job_title.toLowerCase().includes(q));
          const companyMatch = 
            (profile.current_organization_name && profile.current_organization_name.toLowerCase().includes(q)) ||
            employment.some(e => {
              const org = organizationService.getOrganizationById(e.organization_id);
              return org?.name.toLowerCase().includes(q) || org?.normalized_name.includes(q);
            });

          if (!nameMatch && !headlineMatch && !roleMatch && !companyMatch && !geoMatch) {
            return false;
          }
        }

        return true;
      })
      .map(r => this.sanitizePublicProfile(r.profile));
  }

  // Create or Update Profile
  public createProfile(record: ComprehensiveAlumniRecord) {
    const existingIdx = this.records.findIndex(r => r.profile.id === record.profile.id || r.profile.slug === record.profile.slug);
    if (existingIdx !== -1) {
      this.records[existingIdx] = record;
    } else {
      this.records.unshift(record);
    }
    this.notify();

    if (supabaseDataService.isConnected()) {
      supabaseDataService.saveProfile(record);
    }
  }

  public updateProfile(profileId: string, updates: Partial<AlumniProfile>) {
    const target = this.records.find(r => r.profile.id === profileId);
    if (target) {
      target.profile = {
        ...target.profile,
        ...updates,
        updated_at: new Date().toISOString()
      };
      this.notify();

      if (supabaseDataService.isConnected()) {
        supabaseDataService.saveProfile(target);
      }
    }
  }

  public addEmployment(profileId: string, emp: Omit<EmploymentHistory, 'id' | 'profile_id' | 'created_at'>) {
    const target = this.records.find(r => r.profile.id === profileId);
    if (target) {
      const newEmp: EmploymentHistory = {
        ...emp,
        id: `emp-${Date.now()}`,
        profile_id: profileId,
        created_at: new Date().toISOString()
      };
      target.employment.push(newEmp);

      if (newEmp.is_current) {
        const org = organizationService.getOrganizationById(newEmp.organization_id);
        target.profile.current_job_title = newEmp.job_title;
        target.profile.current_organization_id = newEmp.organization_id;
        target.profile.current_organization_name = org?.name;
      }

      this.notify();

      if (supabaseDataService.isConnected()) {
        supabaseDataService.saveProfile(target);
      }
    }
  }
}

export const profileService = new ProfileService();
