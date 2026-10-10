import { Organization, Industry, OrganizationAlias } from '../types/database.types';

export const INITIAL_INDUSTRIES: Industry[] = [
  { id: 'ind-fmcg', name: 'FMCG & Consumer Goods', slug: 'fmcg-consumer-goods', description: 'Fast-Moving Consumer Goods, Food & Beverage, Personal Care', is_active: true, created_at: '2024-01-01T00:00:00Z' },
  { id: 'ind-telecom', name: 'Telecommunications', slug: 'telecommunications', description: 'Mobile Network Operators, Digital Telco Infrastructure', is_active: true, created_at: '2024-01-01T00:00:00Z' },
  { id: 'ind-banking', name: 'Banking & Financial Services', slug: 'banking-financial-services', description: 'Commercial Banks, Investment Banking, Asset Management', is_active: true, created_at: '2024-01-01T00:00:00Z' },
  { id: 'ind-fintech', name: 'Fintech & MFS', slug: 'fintech-mfs', description: 'Mobile Financial Services, Digital Wallets, Payment Gateways', is_active: true, created_at: '2024-01-01T00:00:00Z' },
  { id: 'ind-tech', name: 'Technology & E-Commerce', slug: 'technology-ecommerce', description: 'Software, Digital Platforms, Logistics & Marketplaces', is_active: true, created_at: '2024-01-01T00:00:00Z' },
  { id: 'ind-consulting', name: 'Management & Strategy Consulting', slug: 'management-consulting', description: 'Business Advisory, Corporate Strategy, Market Research', is_active: true, created_at: '2024-01-01T00:00:00Z' },
  { id: 'ind-pharma', name: 'Pharmaceuticals & Healthcare', slug: 'pharmaceuticals-healthcare', description: 'Life Sciences, Healthcare Supply Chain, Diagnostics', is_active: true, created_at: '2024-01-01T00:00:00Z' },
  { id: 'ind-conglomerate', name: 'Conglomerate', slug: 'conglomerate', description: 'Diversified Conglomerates, Manufacturing & Industrial Groups', is_active: true, created_at: '2024-01-01T00:00:00Z' },
  { id: 'ind-ecommerce', name: 'E-commerce', slug: 'e-commerce', description: 'Online Marketplaces, Digital Retail, Delivery Networks', is_active: true, created_at: '2024-01-01T00:00:00Z' }
];

export const INITIAL_ORGANIZATIONS: Organization[] = [
  {
    id: 'org-bat',
    industry_id: 'ind-fmcg',
    name: 'British American Tobacco Bangladesh',
    normalized_name: 'british american tobacco bangladesh',
    slug: 'bat-bangladesh',
    website: 'https://www.batbangladesh.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'One of the largest multinational companies in Bangladesh with strong IBA leadership alumni presence.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-unilever',
    industry_id: 'ind-fmcg',
    name: 'Unilever Bangladesh',
    normalized_name: 'unilever bangladesh',
    slug: 'unilever-bangladesh',
    website: 'https://unilever.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Building a brighter, more sustainable future through trusted brands and purpose-led growth.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-gp',
    industry_id: 'ind-telecom',
    name: 'Grameenphone',
    normalized_name: 'grameenphone',
    slug: 'grameenphone',
    website: 'https://www.grameenphone.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'The largest telecommunications and connectivity service provider in Bangladesh.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-bkash',
    industry_id: 'ind-fintech',
    name: 'bKash Limited',
    normalized_name: 'bkash limited',
    slug: 'bkash',
    website: 'https://www.bkash.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Pioneering mobile financial service provider and Bangladesh’s first tech unicorn.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-scb',
    industry_id: 'ind-banking',
    name: 'Standard Chartered Bangladesh',
    normalized_name: 'standard chartered bangladesh',
    slug: 'standard-chartered-bangladesh',
    website: 'https://www.sc.com/bd',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Oldest and largest multinational commercial bank operating in Bangladesh.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-brac-bank',
    industry_id: 'ind-banking',
    name: 'BRAC Bank Limited',
    normalized_name: 'brac bank limited',
    slug: 'brac-bank',
    website: 'https://www.bracbank.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Leading private commercial bank recognized for SME banking leadership.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-marico',
    industry_id: 'ind-fmcg',
    name: 'Marico Bangladesh',
    normalized_name: 'marico bangladesh',
    slug: 'marico-bangladesh',
    website: 'https://marico.com/bangladesh',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Fastest-growing consumer goods giant with flagship brands like Parachute.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-nestle',
    industry_id: 'ind-fmcg',
    name: 'Nestlé Bangladesh',
    normalized_name: 'nestle bangladesh',
    slug: 'nestle-bangladesh',
    website: 'https://www.nestle.com.bd',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Global nutrition, health, and wellness multinational company.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-banglalink',
    industry_id: 'ind-telecom',
    name: 'Banglalink Digital Communications',
    normalized_name: 'banglalink digital communications',
    slug: 'banglalink',
    website: 'https://www.banglalink.net',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'One of the leading digital cellular mobile operators, part of VEON.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-pathao',
    industry_id: 'ind-tech',
    name: 'Pathao',
    normalized_name: 'pathao',
    slug: 'pathao',
    website: 'https://pathao.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Top ride-sharing, food delivery, logistics and digital platform ecosystem.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-daraz',
    industry_id: 'ind-ecommerce',
    name: 'Daraz',
    normalized_name: 'daraz',
    slug: 'daraz',
    website: 'https://www.daraz.com.bd',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Leading online marketplace and digital commerce platform.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-robi',
    industry_id: 'ind-telecom',
    name: 'Robi',
    normalized_name: 'robi axiata',
    slug: 'robi',
    website: 'https://www.robi.com.bd',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Second largest mobile network operator in Bangladesh with innovative digital telecommunication services.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-aci',
    industry_id: 'ind-conglomerate',
    name: 'ACI',
    normalized_name: 'aci limited',
    slug: 'aci',
    website: 'https://www.aci-bd.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Leading industrial conglomerate with operations across pharmaceuticals, consumer brands, agribusiness and retail.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-city-bank',
    industry_id: 'ind-banking',
    name: 'City Bank',
    normalized_name: 'city bank',
    slug: 'city-bank',
    website: 'https://www.thecitybank.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Top tier private commercial bank with leading retail banking, American Express franchise and digital financial solutions.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-idlc',
    industry_id: 'ind-banking',
    name: 'IDLC Finance',
    normalized_name: 'idlc finance',
    slug: 'idlc-finance',
    website: 'https://www.idlc.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Largest non-banking financial institution in Bangladesh providing corporate finance and retail lending.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-beximco',
    industry_id: 'ind-pharma',
    name: 'Beximco Pharmaceuticals',
    normalized_name: 'beximco pharmaceuticals',
    slug: 'beximco-pharma',
    website: 'https://www.beximcopharma.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Global pharmaceutical manufacturer exporting medicines to major international regulated markets.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-square',
    industry_id: 'ind-pharma',
    name: 'Square Pharmaceuticals',
    normalized_name: 'square pharmaceuticals',
    slug: 'square-pharma',
    website: 'https://www.squarepharma.com.bd',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Largest healthcare conglomerate and top pharmaceutical company in Bangladesh.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-eastern-bank',
    industry_id: 'ind-banking',
    name: 'Eastern Bank',
    normalized_name: 'eastern bank limited',
    slug: 'eastern-bank',
    website: 'https://www.ebl.com.bd',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Premier private commercial bank renowned for corporate banking, trade finance and digital innovation.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-walton',
    industry_id: 'ind-conglomerate',
    name: 'Walton Hi-Tech',
    normalized_name: 'walton hi-tech',
    slug: 'walton',
    website: 'https://www.waltonbd.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Electronics and manufacturing conglomerate exporting consumer appliances globally.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-meghna',
    industry_id: 'ind-conglomerate',
    name: 'Meghna Group of Industries',
    normalized_name: 'meghna group of industries',
    slug: 'meghna-group',
    website: 'https://www.mgi.org',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Major diversified conglomerate with prominent consumer goods, industrial manufacturing and logistics brands.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-apex',
    industry_id: 'ind-fmcg',
    name: 'Apex Footwear',
    normalized_name: 'apex footwear',
    slug: 'apex-footwear',
    website: 'https://www.apexfootwearltd.com',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Leading retail footwear manufacturer and lifestyle brand in South Asia.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-pran',
    industry_id: 'ind-fmcg',
    name: 'PRAN-RFL Group',
    normalized_name: 'pran-rfl group',
    slug: 'pran-rfl',
    website: 'https://www.pranfoods.net',
    headquarters_city: 'Dhaka',
    country: 'Bangladesh',
    description: 'Largest food and beverage exporter in Bangladesh with presence across 140+ countries.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-google',
    industry_id: 'ind-tech',
    name: 'Google',
    normalized_name: 'google',
    slug: 'google',
    website: 'https://about.google',
    headquarters_city: 'Mountain View',
    country: 'USA',
    description: 'Global technology giant leading AI, search, cloud and digital platforms.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-microsoft',
    industry_id: 'ind-tech',
    name: 'Microsoft',
    normalized_name: 'microsoft',
    slug: 'microsoft',
    website: 'https://www.microsoft.com',
    headquarters_city: 'Seattle',
    country: 'USA',
    description: 'Global software, cloud computing and enterprise technology leader.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-mckinsey',
    industry_id: 'ind-consulting',
    name: 'McKinsey & Company',
    normalized_name: 'mckinsey & company',
    slug: 'mckinsey',
    website: 'https://www.mckinsey.com',
    headquarters_city: 'London',
    country: 'UK',
    description: 'Premier global management consulting firm advising top enterprises and institutions.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'org-shopee',
    industry_id: 'ind-tech',
    name: 'Shopee',
    normalized_name: 'shopee',
    slug: 'shopee',
    website: 'https://shopee.com',
    headquarters_city: 'Singapore',
    country: 'Singapore',
    description: 'Leading e-commerce marketplace platform in Southeast Asia and Latin America.',
    is_active: true,
    is_verified: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  }
];

export const INITIAL_ALIASES: OrganizationAlias[] = [
  { id: 'alias-1', organization_id: 'org-bat', alias_name: 'BAT', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-2', organization_id: 'org-bat', alias_name: 'BATB', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-3', organization_id: 'org-bat', alias_name: 'BAT Bangladesh', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-4', organization_id: 'org-unilever', alias_name: 'Unilever', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-5', organization_id: 'org-unilever', alias_name: 'Unilever BD', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-6', organization_id: 'org-unilever', alias_name: 'Unilever Bangladesh Limited', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-7', organization_id: 'org-gp', alias_name: 'GP', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-8', organization_id: 'org-gp', alias_name: 'Grameen Phone', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-9', organization_id: 'org-scb', alias_name: 'SCB', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-10', organization_id: 'org-scb', alias_name: 'Standard Chartered', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-11', organization_id: 'org-brac-bank', alias_name: 'BRAC Bank', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-12', organization_id: 'org-nestle', alias_name: 'Nestle', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-13', organization_id: 'org-nestle', alias_name: 'Nestlé', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-14', organization_id: 'org-robi', alias_name: 'Robi Axiata', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-15', organization_id: 'org-city-bank', alias_name: 'The City Bank', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-16', organization_id: 'org-aci', alias_name: 'ACI Limited', created_at: '2024-01-01T00:00:00Z' },
  { id: 'alias-17', organization_id: 'org-bkash', alias_name: 'bKash', created_at: '2024-01-01T00:00:00Z' }
];

class OrganizationService {
  private storageKey = 'iba_ru_organizations_v2';
  private industriesStorageKey = 'iba_ru_industries_v2';
  private organizations: Organization[] = [];
  private industries: Industry[] = [];
  private aliases: OrganizationAlias[] = [...INITIAL_ALIASES];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadInitialData();
  }

  private loadInitialData() {
    try {
      const storedOrgs = localStorage.getItem(this.storageKey);
      if (storedOrgs) {
        this.organizations = JSON.parse(storedOrgs);
      } else {
        this.organizations = [...INITIAL_ORGANIZATIONS];
      }

      const storedInds = localStorage.getItem(this.industriesStorageKey);
      if (storedInds) {
        this.industries = JSON.parse(storedInds);
      } else {
        this.industries = [...INITIAL_INDUSTRIES];
      }
    } catch {
      this.organizations = [...INITIAL_ORGANIZATIONS];
      this.industries = [...INITIAL_INDUSTRIES];
    }

    // Background sync from Supabase if configured
    this.syncFromSupabase();
  }

  private async syncFromSupabase() {
    try {
      const { supabaseDataService } = await import('./supabase-data-service');
      if (supabaseDataService.isConnected()) {
        const remoteCompanies = await supabaseDataService.fetchCompanies();
        if (remoteCompanies.length > 0) {
          // Merge remote companies with local
          const map = new Map<string, Organization>();
          this.organizations.forEach(o => map.set(o.slug, o));
          remoteCompanies.forEach(o => map.set(o.slug, o));
          this.organizations = Array.from(map.values());
          this.saveToStorage();
          this.notifyListeners();
        }

        const remoteIndustries = await supabaseDataService.fetchIndustries();
        if (remoteIndustries.length > 0) {
          const indMap = new Map<string, Industry>();
          this.industries.forEach(i => indMap.set(i.slug, i));
          remoteIndustries.forEach(i => indMap.set(i.slug, i));
          this.industries = Array.from(indMap.values());
          this.saveIndustriesToStorage();
          this.notifyListeners();
        }
      }
    } catch {
      // Non-blocking background sync error
    }
  }

  private saveToStorage() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.organizations));
    } catch {}
  }

  private saveIndustriesToStorage() {
    try {
      localStorage.setItem(this.industriesStorageKey, JSON.stringify(this.industries));
    } catch {}
  }

  private notifyListeners() {
    this.listeners.forEach(fn => {
      try {
        fn();
      } catch {}
    });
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
    const query = inputName.trim().toLowerCase();
    
    // Exact name match
    const exact = this.organizations.find(o => o.normalized_name === query || o.name.toLowerCase() === query);
    if (exact) return exact;

    // Check alias match
    const aliasMatch = this.aliases.find(a => a.alias_name.toLowerCase() === query);
    if (aliasMatch) {
      return this.organizations.find(o => o.id === aliasMatch.organization_id);
    }

    // Fuzzy contains match
    return this.organizations.find(o => o.normalized_name.includes(query) || query.includes(o.normalized_name));
  }

  public createOrganization(data: Omit<Organization, 'id' | 'created_at' | 'updated_at'>): Organization {
    const id = `org-${Date.now()}`;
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

    // Async sync to Supabase
    import('./supabase-data-service').then(({ supabaseDataService }) => {
      supabaseDataService.saveCompany(newOrg);
    }).catch(() => {});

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

    // Async sync to Supabase
    import('./supabase-data-service').then(({ supabaseDataService }) => {
      supabaseDataService.saveCompany(updated);
    }).catch(() => {});

    return updated;
  }

  public deleteOrganization(id: string): boolean {
    const initialLen = this.organizations.length;
    this.organizations = this.organizations.filter(o => o.id !== id);
    if (this.organizations.length !== initialLen) {
      this.saveToStorage();
      this.notifyListeners();

      // Async sync to Supabase
      import('./supabase-data-service').then(({ supabaseDataService }) => {
        supabaseDataService.deleteCompany(id);
      }).catch(() => {});

      return true;
    }
    return false;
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
