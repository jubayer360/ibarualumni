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
  update_type: 'New employment' | 'Profile update' | 'Added experience' | 'Updated designation' | 'New company';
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

const INITIAL_PROFILE_UPDATES: ProfileUpdateRecord[] = [
  {
    id: 'upd-101',
    person_id: 'prof-unilever-1',
    person_name: 'Md. Rahman',
    person_avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
    person_batch: 'BBA 03',
    person_batch_code: 'BB3',
    linkedin_url: 'https://linkedin.com/in/md-rahman-iba',
    update_type: 'New employment',
    submitted_at: '2024-04-10T10:15:00Z',
    display_date: 'Apr 10, 2024',
    status: 'pending',
    current: {
      company: 'BRAC Bank',
      company_slug: 'brac-bank',
      designation: 'Assistant Manager',
      industry: 'Banking & Finance',
      location: 'Dhaka, Bangladesh'
    },
    updated: {
      company: 'Unilever Bangladesh',
      company_slug: 'unilever-bangladesh',
      designation: 'Senior Manager',
      industry: 'FMCG',
      location: 'Dhaka, Bangladesh'
    }
  },
  {
    id: 'upd-102',
    person_id: 'prof-unilever-2',
    person_name: 'Nusrat Jahan',
    person_avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200',
    person_batch: 'BBA 04',
    person_batch_code: 'BB4',
    linkedin_url: 'https://linkedin.com/in/nusrat-jahan-iba',
    update_type: 'Profile update',
    submitted_at: '2024-04-09T14:30:00Z',
    display_date: 'Apr 9, 2024',
    status: 'pending',
    current: {
      company: 'Unilever Bangladesh',
      company_slug: 'unilever-bangladesh',
      designation: 'HR Business Partner',
      industry: 'FMCG',
      location: 'Dhaka, Bangladesh'
    },
    updated: {
      company: 'Unilever Bangladesh',
      company_slug: 'unilever-bangladesh',
      designation: 'Lead People Partner & Talent Lead',
      industry: 'FMCG',
      location: 'Dhaka, Bangladesh'
    }
  },
  {
    id: 'upd-103',
    person_id: 'prof-bat-1',
    person_name: 'Fahim Hasan',
    person_avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=200',
    person_batch: 'BBA 03',
    person_batch_code: 'BB3',
    linkedin_url: 'https://linkedin.com/in/fahim-hasan-iba',
    update_type: 'Added experience',
    submitted_at: '2024-04-08T11:20:00Z',
    display_date: 'Apr 8, 2024',
    status: 'pending',
    current: {
      company: 'BAT Bangladesh',
      company_slug: 'bat-bangladesh',
      designation: 'Territory Officer',
      industry: 'FMCG',
      location: 'Dhaka, Bangladesh'
    },
    updated: {
      company: 'BAT Bangladesh',
      company_slug: 'bat-bangladesh',
      designation: 'Area Business Manager',
      industry: 'FMCG',
      location: 'Dhaka, Bangladesh'
    }
  },
  {
    id: 'upd-104',
    person_id: 'prof-unilever-4',
    person_name: 'Sadia Afrin',
    person_avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
    person_batch: 'BBA 02',
    person_batch_code: 'BB2',
    linkedin_url: 'https://linkedin.com/in/sadia-afrin-iba',
    update_type: 'Updated designation',
    submitted_at: '2024-04-08T09:45:00Z',
    display_date: 'Apr 8, 2024',
    status: 'pending',
    current: {
      company: 'bKash',
      company_slug: 'bkash',
      designation: 'Product Specialist',
      industry: 'Financial Services',
      location: 'Dhaka, Bangladesh'
    },
    updated: {
      company: 'bKash',
      company_slug: 'bkash',
      designation: 'Senior Manager - Product Growth',
      industry: 'Financial Services',
      location: 'Dhaka, Bangladesh'
    }
  },
  {
    id: 'upd-105',
    person_id: 'prof-unilever-3',
    person_name: 'Tanjim Ahmed',
    person_avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=200',
    person_batch: 'BBA 04',
    person_batch_code: 'BB4',
    linkedin_url: 'https://linkedin.com/in/tanjim-ahmed-iba',
    update_type: 'New company',
    submitted_at: '2024-04-07T16:10:00Z',
    display_date: 'Apr 7, 2024',
    status: 'pending',
    current: {
      company: 'Grameenphone',
      company_slug: 'grameenphone',
      designation: 'Brand Executive',
      industry: 'Telecommunications',
      location: 'Dhaka, Bangladesh'
    },
    updated: {
      company: 'Nestlé Bangladesh',
      company_slug: 'nestle-bangladesh',
      designation: 'Assistant Brand Manager',
      industry: 'FMCG',
      location: 'Dhaka, Bangladesh'
    }
  }
];

class ProfileUpdateService {
  private updates: ProfileUpdateRecord[] = [...INITIAL_PROFILE_UPDATES];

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
