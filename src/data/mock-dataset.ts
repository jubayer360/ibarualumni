import { 
  AlumniProfile, 
  EmploymentHistory, 
  EducationHistory, 
  ProfileActivity, 
  SocialLink 
} from '../types/database.types';

export interface ComprehensiveAlumniRecord {
  profile: AlumniProfile;
  employment: EmploymentHistory[];
  education: EducationHistory[];
  activities: ProfileActivity[];
  socials: SocialLink[];
}

/**
 * Empty baseline dataset: Dummy data removed as per architectural migration.
 * Data is now fully dynamic, persisted in Supabase PostgreSQL & synced in real-time.
 */
export const MOCK_ALUMNI_DATASET: ComprehensiveAlumniRecord[] = [];
