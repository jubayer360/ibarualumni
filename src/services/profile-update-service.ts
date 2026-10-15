/** Row shape for the admin pending-updates queue (filled from admin_pending_updates). */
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
