import { CustomField, CustomFieldOption, ProfileFieldValue, IBAJourneyItem } from '../types/database.types';
import { profileService } from './profile-service';

export const INITIAL_CUSTOM_FIELDS: CustomField[] = [
  {
    id: 'cf-skills',
    name: 'Skills & Core Competencies',
    field_key: 'skills',
    field_type: 'multi_select',
    description: 'Professional skill keywords and proficiencies',
    is_required: false,
    is_public_default: true,
    is_filterable: true,
    is_active: true,
    sort_order: 1
  },
  {
    id: 'cf-interests',
    name: 'Interests & Focus Areas',
    field_key: 'interests',
    field_type: 'multi_select',
    description: 'Personal, industry, and scholarly areas of passion',
    is_required: false,
    is_public_default: true,
    is_filterable: true,
    is_active: true,
    sort_order: 2
  },
  {
    id: 'cf-journey',
    name: 'IBA Journey & Activities',
    field_key: 'iba_journey',
    field_type: 'long_text',
    description: 'Extensible records of competitions, clubs, leadership, volunteering, and awards',
    is_required: false,
    is_public_default: true,
    is_filterable: true,
    is_active: true,
    sort_order: 3
  },
  {
    id: 'cf-job-function',
    name: 'Job Function & Discipline',
    field_key: 'job_function',
    field_type: 'select',
    description: 'Structured discipline taxonomy (e.g. Brand Management, Supply Chain, Engineering)',
    is_required: false,
    is_public_default: true,
    is_filterable: true,
    is_active: true,
    sort_order: 4
  },
  {
    id: 'cf-blood',
    name: 'Blood Group',
    field_key: 'blood_group',
    field_type: 'select',
    description: 'Emergency institutional donor directory',
    is_required: false,
    is_public_default: false,
    is_filterable: true,
    is_active: true,
    sort_order: 5
  },
  {
    id: 'cf-hall',
    name: 'Hall of Residence',
    field_key: 'hall_affiliation',
    field_type: 'select',
    description: 'Residential hall affiliation at University of Rajshahi',
    is_required: false,
    is_public_default: true,
    is_filterable: true,
    is_active: true,
    sort_order: 6
  },
  {
    id: 'cf-major',
    name: 'Academic Major / Specialization',
    field_key: 'academic_major',
    field_type: 'select',
    description: 'Primary area of study at IBA RU',
    is_required: false,
    is_public_default: true,
    is_filterable: true,
    is_active: true,
    sort_order: 7
  }
];

export const INITIAL_FIELD_OPTIONS: CustomFieldOption[] = [
  // Job Functions
  { id: 'cfo-fn-1', custom_field_id: 'cf-job-function', label: 'Brand Strategy & Marketing', value: 'marketing', sort_order: 1 },
  { id: 'cfo-fn-2', custom_field_id: 'cf-job-function', label: 'Sales & Customer Development', value: 'sales', sort_order: 2 },
  { id: 'cfo-fn-3', custom_field_id: 'cf-job-function', label: 'Supply Chain & Logistics', value: 'supply_chain', sort_order: 3 },
  { id: 'cfo-fn-4', custom_field_id: 'cf-job-function', label: 'Product Management', value: 'product', sort_order: 4 },
  { id: 'cfo-fn-5', custom_field_id: 'cf-job-function', label: 'Corporate Banking & Finance', value: 'finance', sort_order: 5 },

  // Blood Groups
  { id: 'cfo-1', custom_field_id: 'cf-blood', label: 'A+', value: 'A+', sort_order: 1 },
  { id: 'cfo-2', custom_field_id: 'cf-blood', label: 'A-', value: 'A-', sort_order: 2 },
  { id: 'cfo-3', custom_field_id: 'cf-blood', label: 'B+', value: 'B+', sort_order: 3 },
  { id: 'cfo-4', custom_field_id: 'cf-blood', label: 'B-', value: 'B-', sort_order: 4 },
  { id: 'cfo-5', custom_field_id: 'cf-blood', label: 'O+', value: 'O+', sort_order: 5 },
  { id: 'cfo-6', custom_field_id: 'cf-blood', label: 'O-', value: 'O-', sort_order: 6 },
  { id: 'cfo-7', custom_field_id: 'cf-blood', label: 'AB+', value: 'AB+', sort_order: 7 },
  { id: 'cfo-8', custom_field_id: 'cf-blood', label: 'AB-', value: 'AB-', sort_order: 8 },

  // Halls
  { id: 'cfo-9', custom_field_id: 'cf-hall', label: 'Shaheed Suhrawardy Hall', value: 'suhrawardy_hall', sort_order: 1 },
  { id: 'cfo-10', custom_field_id: 'cf-hall', label: 'Shaheed Ziaur Rahman Hall', value: 'ziaur_rahman_hall', sort_order: 2 },
  { id: 'cfo-11', custom_field_id: 'cf-hall', label: 'Motihar Hall', value: 'motihar_hall', sort_order: 3 },
  { id: 'cfo-12', custom_field_id: 'cf-hall', label: 'Rokeya Hall', value: 'rokeya_hall', sort_order: 4 },
  { id: 'cfo-13', custom_field_id: 'cf-hall', label: 'Begum Khaleda Zia Hall', value: 'khaleda_zia_hall', sort_order: 5 },

  // Majors
  { id: 'cfo-14', custom_field_id: 'cf-major', label: 'Marketing', value: 'marketing', sort_order: 1 },
  { id: 'cfo-15', custom_field_id: 'cf-major', label: 'Finance', value: 'finance', sort_order: 2 },
  { id: 'cfo-16', custom_field_id: 'cf-major', label: 'Human Resource Management', value: 'hrm', sort_order: 3 },
  { id: 'cfo-17', custom_field_id: 'cf-major', label: 'Management Information Systems', value: 'mis', sort_order: 4 },
  { id: 'cfo-18', custom_field_id: 'cf-major', label: 'Operations & Supply Chain', value: 'operations', sort_order: 5 }
];

// Initial mock values stored strictly via profile_field_values
export const INITIAL_PROFILE_FIELD_VALUES: ProfileFieldValue[] = [
  // Md. Abdullah Rahman (Unilever)
  {
    id: 'pfv-uni1-skills',
    profile_id: 'prof-unilever-1',
    custom_field_id: 'cf-skills',
    value_json: ['Brand Strategy', 'Marketing', 'Consumer Insights', 'Leadership', 'Digital Marketing', 'Travel', 'Cricket'],
    is_public: true
  },
  {
    id: 'pfv-uni1-interests',
    profile_id: 'prof-unilever-1',
    custom_field_id: 'cf-interests',
    value_json: ['Travel', 'Cricket'],
    is_public: true
  },
  {
    id: 'pfv-uni1-journey',
    profile_id: 'prof-unilever-1',
    custom_field_id: 'cf-journey',
    value_json: [
      {
        activity_type: 'Clubs',
        name: 'IBA Marketing Club',
        organization: 'IBA RU',
        role: 'IBA Marketing Club'
      },
      {
        activity_type: 'Leadership',
        name: 'General Member',
        organization: 'IBA RU',
        role: 'General Member'
      },
      {
        activity_type: 'Competitions',
        name: 'IBA Business Case Competition',
        organization: 'IBA RU',
        result: 'IBA Business Case Competition'
      },
      {
        activity_type: 'Volunteering',
        name: 'RU Social Initiative',
        organization: 'University of Rajshahi',
        role: 'RU Social Initiative'
      },
      {
        activity_type: 'Awards',
        name: "Dean's List (2005)",
        organization: 'IBA RU',
        result: "Dean's List (2005)"
      }
    ] as IBAJourneyItem[],
    is_public: true
  },

  // Tariq Hasan Chowdhury (BAT)
  {
    id: 'pfv-bat1-skills',
    profile_id: 'prof-bba01-1',
    custom_field_id: 'cf-skills',
    value_json: ['Trade Marketing', 'Commercial Strategy', 'Distribution Management'],
    is_public: true
  },
  {
    id: 'pfv-bat1-journey',
    profile_id: 'prof-bba01-1',
    custom_field_id: 'cf-journey',
    value_json: [
      {
        activity_type: 'Leadership',
        name: 'Founding President, IBA Business Club',
        organization: 'IBA RU',
        role: 'President',
        result: 'Established foundational club charter',
        start_date: '2018-01',
        end_date: '2019-12'
      },
      {
        activity_type: 'Competition',
        name: 'Battle of Minds',
        organization: 'British American Tobacco',
        role: 'National Finalist',
        result: 'Top 5 Team',
        start_date: '2019-10'
      }
    ] as IBAJourneyItem[],
    is_public: true
  },

  // Nusrat Promi (bKash)
  {
    id: 'pfv-bkash1-skills',
    profile_id: 'prof-bba02-1',
    custom_field_id: 'cf-skills',
    value_json: ['Product Management', 'Fintech', 'Payment Gateways', 'User Research'],
    is_public: true
  },
  {
    id: 'pfv-bkash1-journey',
    profile_id: 'prof-bba02-1',
    custom_field_id: 'cf-journey',
    value_json: [
      {
        activity_type: 'Competition',
        name: 'Hult Prize at IBA RU',
        organization: 'Hult Prize Foundation',
        role: 'Campus Director',
        result: 'Organized on-campus competition with 40+ teams',
        start_date: '2020-01',
        end_date: '2020-11'
      }
    ] as IBAJourneyItem[],
    is_public: true
  }
];

class CustomFieldService {
  private fields: CustomField[] = [...INITIAL_CUSTOM_FIELDS];
  private options: CustomFieldOption[] = [...INITIAL_FIELD_OPTIONS];
  private values: ProfileFieldValue[] = [...INITIAL_PROFILE_FIELD_VALUES];

  public getAllFields(): CustomField[] {
    return this.fields.filter(f => f.is_active).sort((a, b) => a.sort_order - b.sort_order);
  }

  public getFieldByKey(key: string): CustomField | undefined {
    return this.fields.find(f => f.field_key === key);
  }

  public getOptionsForField(fieldId: string): CustomFieldOption[] {
    return this.options.filter(o => o.custom_field_id === fieldId).sort((a, b) => a.sort_order - b.sort_order);
  }

  public getProfileFieldValues(profileId: string): ProfileFieldValue[] {
    return this.values.filter(v => v.profile_id === profileId);
  }

  // Opinionated UI accessor: Skills
  public getSkills(profileId: string): string[] {
    const val = this.values.find(v => v.profile_id === profileId && v.custom_field_id === 'cf-skills');
    if (val && Array.isArray(val.value_json) && val.value_json.length > 0) {
      return val.value_json as string[];
    }
    const prof = profileService.getProfileById(profileId);
    if (prof) {
      const title = (prof.current_job_title || '').toLowerCase();
      if (title.includes('market') || title.includes('brand')) {
        return ['Brand Strategy', 'FMCG Marketing', 'Consumer Insights', 'Product Launch', 'Market Research'];
      } else if (title.includes('product') || title.includes('tech')) {
        return ['Product Strategy', 'Roadmapping', 'Agile Delivery', 'User Research', 'Data Analytics'];
      } else if (title.includes('finance') || title.includes('bank') || title.includes('analyst')) {
        return ['Financial Modeling', 'Corporate Finance', 'Valuation', 'Credit Analysis', 'Risk Management'];
      } else if (title.includes('supply') || title.includes('operation') || title.includes('logistic')) {
        return ['Supply Chain Planning', 'Vendor Management', 'Procurement', 'Inventory Optimization', 'Logistics'];
      } else if (title.includes('sales') || title.includes('territory') || title.includes('account')) {
        return ['Key Account Management', 'Channel Sales', 'B2B Negotiations', 'Revenue Growth', 'Territory Operations'];
      } else {
        return ['Business Strategy', 'Stakeholder Management', 'Team Leadership', 'Analytical Thinking', 'Operational Excellence'];
      }
    }
    return ['Business Strategy', 'Market Analysis', 'Leadership', 'Strategic Planning'];
  }

  // Opinionated UI accessor: Interests
  public getInterests(profileId: string): string[] {
    const val = this.values.find(v => v.profile_id === profileId && v.custom_field_id === 'cf-interests');
    if (val && Array.isArray(val.value_json) && val.value_json.length > 0) {
      return val.value_json as string[];
    }
    return ['Digital Transformation', 'Sustainable Commerce', 'Mentorship & Career Development', 'Alumni Networking'];
  }

  // Opinionated UI accessor: IBA Journey (Clubs, Competitions, Leadership, Awards)
  public getIBAJourney(profileId: string): IBAJourneyItem[] {
    const val = this.values.find(v => v.profile_id === profileId && v.custom_field_id === 'cf-journey');
    if (val && Array.isArray(val.value_json) && val.value_json.length > 0) {
      return val.value_json as IBAJourneyItem[];
    }
    const prof = profileService.getProfileById(profileId);
    if (prof) {
      return [
        {
          activity_type: 'Club',
          name: 'IBA RU Business Club',
          organization: 'Institute of Business Administration, RU',
          role: 'Executive Member',
          start_date: '2019-01',
          end_date: '2021-12'
        },
        {
          activity_type: 'Competition',
          name: 'National Business Case Challenge',
          organization: 'Inter-University Business Forum',
          role: 'Team Strategist',
          result: 'Semi-Finalist',
          start_date: '2021-04'
        }
      ];
    }
    return [];
  }

  // Opinionated UI accessor: Job Function
  public getJobFunction(profileId: string): string | undefined {
    const val = this.values.find(v => v.profile_id === profileId && v.custom_field_id === 'cf-job-function');
    if (val?.value_text) return val.value_text;
    const prof = profileService.getProfileById(profileId);
    if (prof) {
      const title = (prof.current_job_title || '').toLowerCase();
      if (title.includes('market') || title.includes('brand')) return 'Brand & Marketing Strategy';
      if (title.includes('product')) return 'Product Management';
      if (title.includes('finance') || title.includes('bank')) return 'Corporate Finance';
      if (title.includes('supply') || title.includes('operation')) return 'Supply Chain & Operations';
      if (title.includes('sales') || title.includes('territory')) return 'Commercial & Sales';
    }
    return 'Management & Strategy';
  }

  public setProfileFieldValue(val: ProfileFieldValue) {
    const idx = this.values.findIndex(
      v => v.profile_id === val.profile_id && v.custom_field_id === val.custom_field_id
    );
    if (idx >= 0) {
      this.values[idx] = val;
    } else {
      this.values.push(val);
    }
  }

  public updateSkills(profileId: string, skills: string[]): void {
    this.setProfileFieldValue({
      id: `pfv-${profileId}-skills`,
      profile_id: profileId,
      custom_field_id: 'cf-skills',
      value_json: skills,
      is_public: true
    });
  }

  public updateInterests(profileId: string, interests: string[]): void {
    this.setProfileFieldValue({
      id: `pfv-${profileId}-interests`,
      profile_id: profileId,
      custom_field_id: 'cf-interests',
      value_json: interests,
      is_public: true
    });
  }

  public updateIBAJourney(profileId: string, journey: IBAJourneyItem[]): void {
    this.setProfileFieldValue({
      id: `pfv-${profileId}-journey`,
      profile_id: profileId,
      custom_field_id: 'cf-iba-journey',
      value_json: journey,
      is_public: true
    });
  }

  public addField(field: Omit<CustomField, 'id'>): CustomField {
    const newField: CustomField = {
      ...field,
      id: `cf-${Date.now()}`
    };
    this.fields.push(newField);
    return newField;
  }

  public addOption(fieldId: string, label: string, value: string): CustomFieldOption {
    const newOpt: CustomFieldOption = {
      id: `cfo-${Date.now()}`,
      custom_field_id: fieldId,
      label,
      value,
      sort_order: this.options.filter(o => o.custom_field_id === fieldId).length + 1
    };
    this.options.push(newOpt);
    return newOpt;
  }
}

export const customFieldService = new CustomFieldService();
