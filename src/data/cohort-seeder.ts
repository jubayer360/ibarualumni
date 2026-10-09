import { ComprehensiveAlumniRecord } from './mock-dataset';

export function generateBBA04Cohort(): ComprehensiveAlumniRecord[] {
  const records: ComprehensiveAlumniRecord[] = [];

  interface OrgSeed {
    id: string;
    name: string;
    slug: string;
    city: string;
    country: string;
    count: number;
    title: string;
  }

  const orgSeeds: OrgSeed[] = [
    // Top 5 organizations (matching reference)
    { id: 'org-unilever', name: 'Unilever Bangladesh', slug: 'unilever-bangladesh', city: 'Dhaka', country: 'Bangladesh', count: 5, title: 'Brand Manager' },
    { id: 'org-brac-bank', name: 'BRAC Bank', slug: 'brac-bank', city: 'Dhaka', country: 'Bangladesh', count: 4, title: 'Senior Principal Officer' },
    { id: 'org-bkash', name: 'bKash', slug: 'bkash', city: 'Dhaka', country: 'Bangladesh', count: 3, title: 'Product Lead' },
    { id: 'org-gp', name: 'Grameenphone', slug: 'grameenphone', city: 'Dhaka', country: 'Bangladesh', count: 3, title: 'Commercial Specialist' },
    { id: 'org-nestle', name: 'Nestlé Bangladesh', slug: 'nestle-bangladesh', city: 'Dhaka', country: 'Bangladesh', count: 2, title: 'Area Sales Manager' },

    // Next organizations in Bangladesh (count: 2 each)
    { id: 'org-scb', name: 'Standard Chartered Bangladesh', slug: 'standard-chartered-bangladesh', city: 'Dhaka', country: 'Bangladesh', count: 2, title: 'Associate Director' },
    { id: 'org-bat', name: 'BAT Bangladesh', slug: 'bat-bangladesh', city: 'Dhaka', country: 'Bangladesh', count: 2, title: 'Trade Marketing Executive' },
    { id: 'org-marico', name: 'Marico Bangladesh', slug: 'marico-bangladesh', city: 'Dhaka', country: 'Bangladesh', count: 2, title: 'Brand Lead' },
    { id: 'org-banglalink', name: 'Banglalink', slug: 'banglalink', city: 'Dhaka', country: 'Bangladesh', count: 2, title: 'Segment Manager' },
    { id: 'org-pathao', name: 'Pathao', slug: 'pathao', city: 'Dhaka', country: 'Bangladesh', count: 2, title: 'Senior Operations Lead' },

    // Organizations in Bangladesh (count: 1 each)
    { id: 'org-idlc', name: 'IDLC Finance', slug: 'idlc-finance', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Corporate Finance Manager' },
    { id: 'org-beximco', name: 'Beximco Pharmaceuticals', slug: 'beximco-pharma', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Product Executive' },
    { id: 'org-square', name: 'Square Pharmaceuticals', slug: 'square-pharma', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Supply Chain Specialist' },
    { id: 'org-daraz', name: 'Daraz Bangladesh', slug: 'daraz', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Category Manager' },
    { id: 'org-eastern-bank', name: 'Eastern Bank', slug: 'eastern-bank', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Relationship Manager' },
    { id: 'org-meghna', name: 'Meghna Group of Industries', slug: 'meghna-group', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Assistant Brand Manager' },
    { id: 'org-walton', name: 'Walton Hi-Tech', slug: 'walton', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'International Business Executive' },
    { id: 'org-city-bank', name: 'City Bank', slug: 'city-bank', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Credit Analyst' },
    { id: 'org-robi', name: 'Robi Axiata', slug: 'robi-axiata', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Digital Services Lead' },
    { id: 'org-apex', name: 'Apex Footwear', slug: 'apex-footwear', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Retail Operations Specialist' },
    { id: 'org-aci', name: 'ACI Limited', slug: 'aci-limited', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Business Development Manager' },
    { id: 'org-pran', name: 'PRAN-RFL Group', slug: 'pran-rfl', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Export Manager' },
    { id: 'org-renata', name: 'Renata Limited', slug: 'renata-limited', city: 'Dhaka', country: 'Bangladesh', count: 1, title: 'Senior Regulatory Associate' },

    // International Organizations:
    // USA: 3 alumni
    { id: 'org-google', name: 'Google', slug: 'google', city: 'Mountain View', country: 'USA', count: 1, title: 'Solutions Consultant' },
    { id: 'org-microsoft', name: 'Microsoft', slug: 'microsoft', city: 'Seattle', country: 'USA', count: 1, title: 'Program Manager' },
    { id: 'org-amazon', name: 'Amazon', slug: 'amazon', city: 'Seattle', country: 'USA', count: 1, title: 'Operations Lead' },

    // UK: 2 alumni
    { id: 'org-mckinsey', name: 'McKinsey & Company', slug: 'mckinsey', city: 'London', country: 'UK', count: 1, title: 'Associate' },
    { id: 'org-hsbc', name: 'HSBC', slug: 'hsbc', city: 'London', country: 'UK', count: 1, title: 'Risk Analyst' },

    // Singapore: 2 alumni
    { id: 'org-shopee', name: 'Shopee', slug: 'shopee', city: 'Singapore', country: 'Singapore', count: 1, title: 'Regional Business Lead' },
    { id: 'org-grab', name: 'Grab', slug: 'grab', city: 'Singapore', country: 'Singapore', count: 1, title: 'Fintech Strategy Manager' },

    // Canada / Others: 1 alumnus
    { id: 'org-deloitte', name: 'Deloitte', slug: 'deloitte', city: 'Toronto', country: 'Canada', count: 1, title: 'Senior Consultant' },
  ];

  // Authentic names for BBA 04 alumni
  const names = [
    'Tanjim Ahmed', 'Sadia Afrin', 'Mustafizur Rahman', 'Farhan Kabir', 'Nabila Tabassum',
    'Asif Mahmud', 'Tahsin Chowdhury', 'Zarin Tasnim', 'Arafat Hossain', 'Sumaiya Khan',
    'Raihan Siddique', 'Samira Haque', 'Tanvir Hasan', 'Maisha Farzana', 'Imtiaz Ahmed',
    'Anika Bushra', 'Nazmul Huda', 'Fariha Yasmin', 'Shakil Anwar', 'Tasnim Jahan',
    'Moinul Islam', 'Sanjida Akter', 'Kazi Zubair', 'Nafis Iqbal', 'Afia Anjum',
    'Shadman Sakib', 'Lamia Sultana', 'Mehedi Hasan', 'Jannatul Ferdous', 'Sharif Al Mamun',
    'Rezwana Karim', 'Ashikur Rahman', 'Nowshin Sharmily', 'Fahim Shahriar', 'Sabrina Mostafa',
    'Zahidul Haque', 'Rifat Hossain', 'Bushra Nahian', 'Saifur Rahman', 'Ishrat Jahan',
    'Salman Farsi', 'Nusrat Parveen', 'Hasibul Islam', 'Mahmudul Hasan', 'Shahrin Sharna',
    'Al Amin Hossain', 'Farzana Bobby', 'Tariqul Islam'
  ];

  let nameIndex = 0;
  let memberIndex = 1;

  for (const org of orgSeeds) {
    for (let c = 0; c < org.count; c++) {
      const name = names[nameIndex] || `Alumnus ${nameIndex + 1}`;
      const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-bb4`;
      const idNum = String(4000 + memberIndex).padStart(5, '0');
      const profileId = `prof-bb4-${memberIndex}`;

      records.push({
        profile: {
          id: profileId,
          user_id: `user-bb4-${memberIndex}`,
          batch_member_id: `bm-mock-${idNum}`,
          batch_id: 'batch-bb4',
          slug,
          official_name: name,
          display_name: name,
          headline: `${org.title} at ${org.name}`,
          bio: `IBA RU BBA 04 alumnus working as ${org.title} at ${org.name} in ${org.city}, ${org.country}.`,
          avatar_url: `https://images.unsplash.com/photo-${1500000000000 + (memberIndex * 1234567) % 50000000}?auto=format&fit=crop&q=80&w=300`,
          current_job_title: org.title,
          current_organization_id: org.id,
          current_organization_name: org.name,
          location_city: org.city,
          location_country: org.country,
          is_email_public: false,
          is_phone_public: false,
          is_directory_visible: true,
          private_email: `${slug}@example.com`,
          phone: `+88017${String(memberIndex).padStart(8, '0')}`,
          profile_status: 'published',
          verification_status: 'admin_verified',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-10T00:00:00Z'
        },
        employment: [
          {
            id: `emp-bb4-${memberIndex}`,
            profile_id: profileId,
            organization_id: org.id,
            job_title: org.title,
            department: 'Commercial',
            employment_type: 'full_time',
            industry_id: 'ind-fmcg',
            location_city: org.city,
            location_country: org.country,
            start_date: '2023',
            end_date: null,
            is_current: true,
            verification_status: 'admin_verified',
            description: `Leading key projects at ${org.name}.`,
            created_at: '2024-01-01T00:00:00Z'
          }
        ],
        education: [
          {
            id: `edu-bb4-${memberIndex}`,
            profile_id: profileId,
            institution: 'Institute of Business Administration (IBA), University of Rajshahi',
            degree: 'Bachelor of Business Administration (BBA)',
            start_year: 2019,
            end_year: 2023,
            created_at: '2024-01-01T00:00:00Z'
          }
        ],
        activities: [],
        socials: [
          {
            id: `soc-bb4-${memberIndex}`,
            profile_id: profileId,
            platform: 'linkedin',
            url: `https://linkedin.com/in/${slug}`,
            is_public: true,
            created_at: '2024-01-01T00:00:00Z'
          }
        ]
      });

      nameIndex++;
      memberIndex++;
    }
  }

  return records;
}
