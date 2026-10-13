import { profileService } from './profile-service';
import { auditService } from './audit-service';

export interface ProfileUpdateRecord {
  id: string;
  person_id: string;
  person_name: string;
  person_avatar: string;
  person_batch: string;
  person_batch_code: string;
  linkedin_url?: string;
  update_type: 'New employment' | 'Profile update' | 'Added experience' | 'Updated designation' | 'New company' | 'New profile' | 'Alumni submission';
  current_version?: number;
  submitted_at: string;
  display_date: string;
  status: 'pending' | 'approved' | 'changes_requested' | 'rejected';
  
  // Current canonical information
  current: {
    company: string;
    company_slug?: string;
    designation: string;
    industry: string;
    location: string;
  };
  
  // Updated proposed information
  updated: {
    company: string;
    company_slug?: string;
    designation: string;
    industry: string;
    location: string;
  };

  admin_notes?: string;
  reviewed_by?: string;
  reviewed_at?: string;
}

class ProfileUpdateService {
  private updates: ProfileUpdateRecord[] = [];

  public getAllUpdates(): ProfileUpdateRecord[] {
    return [...this.updates];
  }

  public getPendingUpdates(): ProfileUpdateRecord[] {
    return this.updates.filter(u => u.status === 'pending');
  }

  public getUpdateById(id: string): ProfileUpdateRecord | undefined {
    return this.updates.find(u => u.id === id);
  }

  public approveUpdate(
    id: string, 
    notes?: string, 
    reviewerName: string = 'Admin Staff'
  ): { success: boolean; message: string; update?: ProfileUpdateRecord } {
    const item = this.updates.find(u => u.id === id);
    if (!item) return { success: false, message: 'Update record not found' };

    item.status = 'approved';
    item.admin_notes = notes || 'Approved by administrator';
    item.reviewed_by = reviewerName;
    item.reviewed_at = new Date().toISOString();

    // Dynamically update canonical profile in profileService
    const profile = profileService.getProfileById(item.person_id) || 
                    profileService.getAllProfiles().find(p => p.display_name === item.person_name);
    
    if (profile) {
      profile.current_job_title = item.updated.designation;
      profile.current_organization_name = item.updated.company;
      profile.location_city = item.updated.location.split(',')[0].trim();
      profile.updated_at = new Date().toISOString();
    }

    // Log to canonical audit service
    auditService.logAction(
      'PROFILE_UPDATE_APPROVED',
      'alumni_profile',
      item.person_id,
      {
        company: item.updated.company,
        designation: item.updated.designation,
        industry: item.updated.industry,
        notes: item.admin_notes
      },
      {
        company: item.current.company,
        designation: item.current.designation,
        industry: item.current.industry
      },
      reviewerName
    );

    return { 
      success: true, 
      message: `Update for ${item.person_name} successfully approved and applied to directory.`,
      update: item
    };
  }

  public requestChanges(
    id: string, 
    notes?: string, 
    reviewerName: string = 'Admin Staff'
  ): { success: boolean; message: string; update?: ProfileUpdateRecord } {
    const item = this.updates.find(u => u.id === id);
    if (!item) return { success: false, message: 'Update record not found' };

    item.status = 'changes_requested';
    item.admin_notes = notes || 'Changes requested by administrator';
    item.reviewed_by = reviewerName;
    item.reviewed_at = new Date().toISOString();

    // Canonical data unchanged; audit entry recorded
    auditService.logAction(
      'PROFILE_UPDATE_CHANGES_REQUESTED',
      'alumni_profile',
      item.person_id,
      { status: 'changes_requested', reason: item.admin_notes },
      undefined,
      reviewerName
    );

    return { 
      success: true, 
      message: `Requested changes from ${item.person_name}.`,
      update: item
    };
  }

  public rejectUpdate(
    id: string, 
    notes?: string, 
    reviewerName: string = 'Admin Staff'
  ): { success: boolean; message: string; update?: ProfileUpdateRecord } {
    const item = this.updates.find(u => u.id === id);
    if (!item) return { success: false, message: 'Update record not found' };

    item.status = 'rejected';
    item.admin_notes = notes || 'Rejected by administrator';
    item.reviewed_by = reviewerName;
    item.reviewed_at = new Date().toISOString();

    // Canonical data unchanged; audit entry recorded
    auditService.logAction(
      'PROFILE_UPDATE_REJECTED',
      'alumni_profile',
      item.person_id,
      { status: 'rejected', reason: item.admin_notes },
      undefined,
      reviewerName
    );

    return { 
      success: true, 
      message: `Update for ${item.person_name} marked as rejected.`,
      update: item
    };
  }

  public submitProfileUpdate(payload: {
    person_id: string;
    person_name: string;
    person_avatar: string;
    person_batch: string;
    person_batch_code: string;
    linkedin_url?: string;
    update_type?: 'Profile update' | 'New employment' | 'Added experience' | 'Updated designation' | 'New company';
    current: {
      company: string;
      company_slug?: string;
      designation: string;
      industry: string;
      location: string;
    };
    updated: {
      company: string;
      company_slug?: string;
      designation: string;
      industry: string;
      location: string;
    };
    admin_notes?: string;
  }): ProfileUpdateRecord {
    const newRecord: ProfileUpdateRecord = {
      id: `upd-${Date.now()}`,
      person_id: payload.person_id,
      person_name: payload.person_name,
      person_avatar: payload.person_avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
      person_batch: payload.person_batch,
      person_batch_code: payload.person_batch_code,
      linkedin_url: payload.linkedin_url,
      update_type: payload.update_type || 'Profile update',
      submitted_at: new Date().toISOString(),
      display_date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      status: 'pending',
      current: payload.current,
      updated: payload.updated,
      admin_notes: payload.admin_notes
    };

    this.updates.unshift(newRecord);

    // Record audit event
    auditService.logAction(
      'PROFILE_UPDATE_SUBMITTED',
      'alumni_profile',
      payload.person_id,
      {
        company: payload.updated.company,
        designation: payload.updated.designation,
        industry: payload.updated.industry
      },
      {
        company: payload.current.company,
        designation: payload.current.designation
      },
      payload.person_name
    );

    return newRecord;
  }
}

export const profileUpdateService = new ProfileUpdateService();
