-- ==============================================================================
-- Guidebook: internship and campus ambassador programmes students can browse
-- at /guidebook, plus the shared playbook and research queue.
-- Public read for active rows; only admins write. A programme links to a
-- directory company by company_id, so its page can show the IBA alumni there.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.guidebook_programmes (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    kind TEXT NOT NULL DEFAULT 'internship' CHECK (kind IN ('internship', 'campus_ambassador')),
    company_name TEXT NOT NULL,
    company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
    org_type TEXT,
    industry TEXT,
    programme TEXT NOT NULL,
    flagship BOOLEAN NOT NULL DEFAULT false,
    majors TEXT[] NOT NULL DEFAULT '{}',
    functions TEXT[] NOT NULL DEFAULT '{}',
    duration_months NUMERIC(4,1) CHECK (duration_months IS NULL OR duration_months > 0),
    duration_text TEXT,
    intakes TEXT[] NOT NULL DEFAULT '{}',
    last_deadline TEXT,
    work_setting TEXT NOT NULL DEFAULT 'Unknown' CHECK (work_setting IN ('HQ', 'Field', 'Plant', 'Mixed', 'Virtual', 'Unknown')),
    hq_location TEXT,
    work_locations TEXT[] NOT NULL DEFAULT '{}',
    stipend_bdt INTEGER CHECK (stipend_bdt IS NULL OR stipend_bdt >= 0),
    stipend_text TEXT,
    cgpa_min NUMERIC(3,2) CHECK (cgpa_min IS NULL OR (cgpa_min >= 0 AND cgpa_min <= 4)),
    eligibility TEXT,
    stages TEXT[] NOT NULL DEFAULT '{}',
    tips TEXT[] NOT NULL DEFAULT '{}',
    conversion TEXT,
    applicants TEXT,
    reviews TEXT[] NOT NULL DEFAULT '{}',
    sources TEXT[] NOT NULL DEFAULT '{}',
    verified BOOLEAN NOT NULL DEFAULT false,
    last_checked DATE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS guidebook_programmes_company_idx ON public.guidebook_programmes (company_id);
CREATE INDEX IF NOT EXISTS guidebook_programmes_kind_idx ON public.guidebook_programmes (kind, sort_order);

CREATE TABLE IF NOT EXISTS public.guidebook_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.guidebook_programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guidebook_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active guidebook programmes are readable" ON public.guidebook_programmes;
CREATE POLICY "Active guidebook programmes are readable" ON public.guidebook_programmes
    FOR SELECT USING (is_active = true OR public.is_admin_or_super());

DROP POLICY IF EXISTS "Admins manage guidebook programmes" ON public.guidebook_programmes;
CREATE POLICY "Admins manage guidebook programmes" ON public.guidebook_programmes
    FOR ALL TO authenticated
    USING (public.is_admin_or_super())
    WITH CHECK (public.is_admin_or_super());

DROP POLICY IF EXISTS "Guidebook settings are readable" ON public.guidebook_settings;
CREATE POLICY "Guidebook settings are readable" ON public.guidebook_settings
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage guidebook settings" ON public.guidebook_settings;
CREATE POLICY "Admins manage guidebook settings" ON public.guidebook_settings
    FOR ALL TO authenticated
    USING (public.is_admin_or_super())
    WITH CHECK (public.is_admin_or_super());

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.guidebook_programmes, public.guidebook_settings FROM anon;
GRANT SELECT ON public.guidebook_programmes, public.guidebook_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.guidebook_programmes, public.guidebook_settings TO authenticated;

-- Seed: programmes and settings from the guidebook draft (v0.3, checked 2026-11-15).

INSERT INTO public.guidebook_programmes (id, kind, company_name, company_id, org_type, industry, programme, flagship, majors, functions, duration_months, duration_text, intakes, last_deadline, work_setting, hq_location, work_locations, stipend_bdt, stipend_text, cgpa_min, eligibility, stages, tips, conversion, applicants, reviews, sources, verified, last_checked, sort_order)
VALUES
  ('banglalink-digitalyst', 'internship', 'Banglalink', (SELECT id FROM public.companies WHERE slug = 'bl'), 'MNC', 'Telecommunication', 'Digitalyst', true, ARRAY['MKT', 'FIN', 'HRM', 'MIS', 'CSE']::text[], '{}', 3, '3 months', ARRAY['Q1', 'Q2', 'Q3']::text[], NULL, 'HQ', 'Dhaka', ARRAY['Dhaka', 'Regional offices']::text[], NULL, NULL, NULL, 'Undergraduate students', ARRAY['CV screening (projects weigh heavily)', 'Interview on CV, projects and target department; situational questions for business roles']::text[], ARRAY['Know how campaigns, branding and consumer behaviour work at Banglalink', 'Be able to explain every project on your CV']::text[], NULL, NULL, ARRAY['https://tbsgraduates.net/?p=31186']::text[], ARRAY['https://thecvguy.net/career-tips/flagship-internship-programmes-bangladesh/']::text[], true, '2026-11-15', 10),
  ('gp-nextern', 'internship', 'Grameenphone', (SELECT id FROM public.companies WHERE slug = 'gp'), 'MNC', 'Telecommunication', 'Nextern', true, ARRAY['ANY', 'CSE', 'LAW']::text[], '{}', 3, '3 months', ARRAY['Spring']::text[], '2026-04-11', 'HQ', 'GPHOUSE, Bashundhara, Dhaka', ARRAY['Dhaka']::text[], NULL, 'Monthly stipend + mobile credit, lunch, transport (amount not published)', 3, 'Final-semester students / recent graduates, tech and non-tech (some posts ask CGPA 3.0)', '{}', ARRAY['Each Nextern post is tied to one division project - tailor your CV per post']::text[], NULL, NULL, '{}', ARRAY['https://www.telenor.com/career/open-positions/job-search-article.page?id=J127583', 'https://thecvguy.net/career-tips/flagship-internship-programmes-bangladesh/']::text[], true, '2026-11-15', 20),
  ('robi-gem', 'internship', 'Robi Axiata', (SELECT id FROM public.companies WHERE slug = 'robi'), 'Local (foreign-owned)', 'Telecommunication', 'GEM Internship', true, ARRAY['ANY']::text[], ARRAY['Corporate Strategy', 'HR', 'IT Demand Management', 'Customer Experience', 'Marketing', 'Digital Solutions', 'VAS']::text[], 3, '3 months', ARRAY['Summer', 'Fall']::text[], '2026-03-28 (Summer); Fall batch Aug-Sep', 'HQ', 'Dhaka', ARRAY['Dhaka']::text[], NULL, NULL, NULL, 'Final-term undergraduates', ARRAY['CV screening', 'Aptitude & assessment test', 'FGD', 'Final interview']::text[], '{}', NULL, NULL, ARRAY['https://tbsgraduates.net/?p=19405']::text[], ARRAY['https://thecvguy.net/career-tips/flagship-internship-programmes-bangladesh/']::text[], true, '2026-11-15', 30),
  ('unilever-ulip', 'internship', 'Unilever Bangladesh', (SELECT id FROM public.companies WHERE slug = 'ubl'), 'MNC', 'FMCG', 'ULIP (Unilever Leadership Internship Programme)', true, ARRAY['MKT', 'FIN', 'HRM', 'SCM', 'MGT']::text[], ARRAY['Customer Development (Sales)', 'Finance', 'HR', 'Supply Chain', 'Marketing']::text[], 3, '10-12 weeks', ARRAY['Spring']::text[], 'Posted Jan-Apr 2026', 'Mixed', 'Dhaka', ARRAY['Dhaka', 'Chattogram (Supply Chain)']::text[], 18000, 'BDT 18,000/month (2026)', 2.5, 'Final-year, ideally all courses done; full-time onsite', ARRAY['Apply to ONE function', 'SOVA blended aptitude assessment', 'Shortlist -> further rounds', 'Live project + final presentation to leadership']::text[], ARRAY['They value case comps, debating, part-time projects and ventures']::text[], 'Strong performance can unlock placement', NULL, '{}', ARRAY['https://careers.unilever.com/de/stellenbeschreibung/banglades/ulip-customer-business-development-sales/34155/95973629776']::text[], true, '2026-11-15', 40),
  ('marico-impact90', 'internship', 'Marico Bangladesh', (SELECT id FROM public.companies WHERE slug = 'marico'), 'MNC', 'FMCG', 'Impact 90', true, ARRAY['MKT', 'FIN', 'HRM', 'SCM']::text[], '{}', 3, '~90 days', ARRAY['Summer']::text[], '2026-04-30', 'Unknown', 'Dhaka', ARRAY['Dhaka']::text[], 20000, '~BDT 20,000/month per circulars (unconfirmed)', NULL, 'All undergraduate courses completed', ARRAY['CV screening', 'HR screening', 'Joint interview: HR + department manager', '(add your final-round notes)']::text[], '{}', NULL, NULL, '{}', ARRAY['https://thecvguy.net/career-tips/flagship-internship-programmes-bangladesh/']::text[], true, '2026-11-15', 50),
  ('nestle-nesternship', 'internship', 'Nestle Bangladesh', NULL, 'MNC', 'FMCG', 'Nesternship', true, ARRAY['ANY']::text[], '{}', 6, '6 months (2026 circular); company page calls it virtual', ARRAY['Fall']::text[], '2026-09-13', 'Virtual', 'Dhaka', ARRAY['Remote']::text[], NULL, NULL, 3, 'Graduating students', '{}', '{}', NULL, NULL, ARRAY['https://tbsgraduates.net/?p=16994']::text[], ARRAY['https://thecvguy.net/career-tips/flagship-internship-programmes-bangladesh/']::text[], true, '2026-11-15', 60),
  ('reckitt-intern', 'internship', 'Reckitt Bangladesh', NULL, 'MNC', 'FMCG', 'Sales / Supply Chain Internship', false, ARRAY['MKT', 'SCM', 'MGT']::text[], '{}', 3, '3 months', ARRAY['Spring']::text[], '2026-03-08 (Sales)', 'Mixed', 'Gulshan 1, Dhaka', ARRAY['Dhaka HQ (Sales, Sun-Thu 10-6)', 'Chattogram plant (Maintenance)']::text[], NULL, NULL, NULL, 'Active student, all coursework done except internship', '{}', '{}', NULL, NULL, '{}', ARRAY['https://careers.reckitt.com/job/Dhaka-Sales-Intern-Dhak-98033/1369681433']::text[], true, '2026-11-15', 70),
  ('bat-impact', 'internship', 'BAT Bangladesh', (SELECT id FROM public.companies WHERE slug = 'bat'), 'MNC', 'Tobacco', 'Impact Internship', true, ARRAY['ANY']::text[], '{}', NULL, 'Varies; some interns report ~5 months; part-time variant exists', ARRAY['Spring', 'Summer']::text[], NULL, 'Mixed', 'Dhaka', ARRAY['Dhaka']::text[], NULL, 'Competitive', NULL, NULL, '{}', '{}', NULL, NULL, '{}', ARRAY['https://careers.bat.com/en/job/daca/impact-internship-summer-2026/27325/37768640832']::text[], true, '2026-11-15', 80),
  ('coca-cola-sip', 'internship', 'Coca-Cola Bangladesh Beverages', NULL, 'MNC', 'FMCG', 'Student Internship Program (SIP)', true, ARRAY['ANY']::text[], ARRAY['Commercial', 'Supply Chain', 'HR', 'Finance', 'PACS', 'IT']::text[], NULL, 'Full-time and part-time options', '{}', NULL, 'Unknown', 'Dhaka', ARRAY['Dhaka']::text[], NULL, NULL, NULL, 'Fresh graduates or 3rd/4th-year students', '{}', ARRAY['Registration has opened via Coca-Cola BD Facebook/LinkedIn']::text[], NULL, NULL, '{}', ARRAY['https://tbsgraduates.net/?p=2343']::text[], false, '2026-11-15', 90),
  ('aci-marketing', 'internship', 'ACI PLC', NULL, 'Local conglomerate', 'Conglomerate / FMCG', 'Consumer Brands Marketing Internship', false, ARRAY['MKT']::text[], ARRAY['Marketing']::text[], 3, '3 months', '{}', NULL, 'HQ', 'Dhaka', ARRAY['Dhaka']::text[], NULL, 'Paid (honorarium)', 3, 'BBA, all courses done except internship', '{}', ARRAY['ACI also posts Accounting/Finance internships (age 22-28)']::text[], NULL, NULL, '{}', ARRAY['https://thecvguy.net/internships/internships-in-bangladesh-2026/', 'https://thefinancialexpress.com.bd/jobs-and-opportunities/internship-opportunity-is-open-at-advanced-chemical-industries-limited']::text[], true, '2026-11-15', 100),
  ('square-pharma', 'internship', 'Square Pharmaceuticals', (SELECT id FROM public.companies WHERE slug = 'square-group'), 'Local conglomerate', 'Pharmaceuticals', 'Internship (HQ functions)', false, ARRAY['HRM', 'MKT', 'ACC', 'FIN', 'IB']::text[], '{}', NULL, NULL, '{}', NULL, 'HQ', 'Square Centre, Mohakhali, Dhaka', ARRAY['Dhaka']::text[], NULL, 'Remuneration + lunch', 3, 'BBA, all credits done except internship', '{}', ARRAY['Posts are function-specific (e.g. HR Learning & Development)']::text[], NULL, NULL, '{}', ARRAY['https://www.ewubd.edu/ccc-notice-details/intern-square-pharmaceuticals-plc']::text[], true, '2026-11-15', 110),
  ('apex-footwear', 'internship', 'Apex Footwear', NULL, 'Local conglomerate', 'Footwear & Retail', 'Internship (SCM / HR / Retail)', false, ARRAY['SCM', 'HRM', 'MKT']::text[], '{}', 3, '3 months', '{}', NULL, 'Mixed', 'Dhaka', ARRAY['Factory units (SCM)', 'Dhaka (HR/Retail)']::text[], NULL, NULL, NULL, 'Graduating students', '{}', '{}', NULL, NULL, '{}', ARRAY['https://clubs.ewubd.edu/ccc-notice-details/internship-opportunity-apex-footwear-limited', 'https://dspace.uiu.ac.bd/items/d8319813-4f72-442c-adbc-6a6fcc5a91d2']::text[], false, '2026-11-15', 120),
  ('berger-synergy', 'internship', 'Berger Paints Bangladesh', NULL, 'Local (foreign-origin)', 'Paints and Coatings', 'Synergy Internship Pathway', false, ARRAY['ANY']::text[], ARRAY['Sales', 'Supply Chain', 'IT']::text[], 3, '3 months, full-time', '{}', NULL, 'Mixed', 'Dhaka', ARRAY['Dhaka', 'Chattogram factory (production apprentice)']::text[], NULL, 'Competitive', NULL, NULL, '{}', '{}', NULL, NULL, '{}', ARRAY['https://tbsgraduates.net/?p=7021']::text[], true, '2026-11-15', 130),
  ('avery-dennison', 'internship', 'Avery Dennison Bangladesh', NULL, 'MNC', 'Apparel labels / Packaging (B2B)', 'Business Development Internship (B2B)', false, ARRAY['MKT', 'SCM', 'MGT']::text[], '{}', 6, '6 months (2025)', ARRAY['Summer']::text[], '2025-07-10', 'Unknown', 'Dhaka', ARRAY['Dhaka']::text[], NULL, 'Competitive', NULL, NULL, ARRAY['(add your final-round notes)']::text[], '{}', 'Pathway to full-time for high performers', NULL, '{}', ARRAY['https://bd.linkedin.com/in/papiarahman']::text[], true, '2026-11-15', 140),
  ('syngenta-aspire', 'internship', 'Syngenta Bangladesh', NULL, 'MNC', 'Agribusiness', 'ASPIRE', true, ARRAY['ANY', 'AGRI']::text[], '{}', 3, '3 months', '{}', '2026-05-02', 'Mixed', 'Dhaka', ARRAY['Nationwide']::text[], NULL, NULL, NULL, 'All credits done except internship; Business or Science', '{}', '{}', NULL, NULL, '{}', ARRAY['https://thecvguy.net/career-tips/flagship-internship-programmes-bangladesh/', 'https://thecvguy.net/internships/internships-in-bangladesh-2026/']::text[], true, '2026-11-15', 150),
  ('walton-intern', 'internship', 'Walton Hi-Tech Industries', NULL, 'Local conglomerate', 'Electronics', 'Paid Internship', false, ARRAY['ANY']::text[], '{}', NULL, NULL, '{}', '2025-12-06', 'HQ', 'Bashundhara R/A, Dhaka', ARRAY['Dhaka']::text[], 10000, 'BDT 10,000-15,000', NULL, NULL, '{}', '{}', NULL, NULL, '{}', ARRAY['https://thecvguy.net/internships/internships-in-bangladesh-2026/']::text[], true, '2026-11-15', 160),
  ('beximco-highflyer', 'internship', 'Beximco Communications', NULL, 'Local conglomerate', 'Telecommunication / Tech', 'High-Flyer Internship', false, ARRAY['MKT', 'FIN', 'ACC', 'HRM', 'SCM', 'MIS', 'IB', 'CSE']::text[], '{}', NULL, NULL, ARRAY['Summer']::text[], NULL, 'HQ', 'SAM Tower, Gulshan 1, Dhaka', ARRAY['Dhaka']::text[], NULL, NULL, NULL, 'Last semester done or graduated; age up to 25', '{}', '{}', NULL, NULL, '{}', ARRAY['https://ewubd.edu/notice-details/high-flyer-internship-program-summer-2026']::text[], true, '2026-11-15', 170),
  ('bkash-bnext', 'internship', 'bKash', (SELECT id FROM public.companies WHERE slug = 'bkash-limited'), 'Local (foreign-invested)', 'FinTech', 'bnext', true, ARRAY['ANY']::text[], '{}', NULL, '3-4 months (earlier cycles)', ARRAY['Spring', 'Summer', 'Fall']::text[], '2026-04-18 (Summer); 2026-07-04 (Fall)', 'HQ', 'Dhaka', ARRAY['Dhaka']::text[], NULL, 'Paid', 3, 'Undergraduates, any discipline', ARRAY['CV + form', 'Aptitude test', 'FGD', 'Case submission', 'Final interview']::text[], '{}', 'Interns prioritised for fresh-graduate hiring', 'Up to ~35 interns per slot (2021 report)', ARRAY['https://tbsgraduates.net/?p=13950']::text[], ARRAY['https://thecvguy.net/career-tips/flagship-internship-programmes-bangladesh/', 'https://www.tbsnews.net/feature/pursuit/internship-opportunity-bkash-176167']::text[], true, '2026-11-15', 180),
  ('nagad-nrisers', 'internship', 'Nagad', (SELECT id FROM public.companies WHERE slug = 'nagad'), 'Local', 'FinTech', 'N-Risers', true, ARRAY['ANY']::text[], '{}', 5, '5 months, full-time', '{}', NULL, 'Unknown', 'Dhaka', ARRAY['Dhaka']::text[], NULL, NULL, NULL, 'Students and fresh graduates', ARRAY['CV shortlisting', 'Online assessment: math, analytical, English, Excel, business communication', 'Physical interview', 'Final selection']::text[], '{}', NULL, NULL, ARRAY['https://tbsgraduates.net/?p=30797']::text[], ARRAY['https://thecvguy.net/career-tips/flagship-internship-programmes-bangladesh/']::text[], true, '2026-11-15', 190),
  ('ipdc-finternship', 'internship', 'IPDC Finance', NULL, 'Local', 'NBFI', 'Finternship', true, ARRAY['FIN', 'ACC', 'ANY']::text[], '{}', 3, '3 months', ARRAY['Summer']::text[], '2026-05-02', 'HQ', 'Dhaka', ARRAY['Dhaka']::text[], 11000, 'BDT 11,000/month', NULL, 'Final-year students and fresh graduates', '{}', '{}', NULL, NULL, '{}', ARRAY['https://bdrecruit.net/job/bdrecruit-dhaka-bangladesh-internship-finternship-flagship-internship-program-ipdc-finance-plc/']::text[], true, '2026-11-15', 200),
  ('idlc-jumpstart', 'internship', 'IDLC Finance', NULL, 'Local', 'NBFI', 'Jumpstart', true, ARRAY['FIN', 'ACC', 'ANY']::text[], '{}', NULL, NULL, ARRAY['Spring']::text[], NULL, 'Mixed', 'Dhaka', ARRAY['Nationwide']::text[], NULL, NULL, NULL, 'Students and fresh graduates', '{}', '{}', NULL, NULL, '{}', ARRAY['https://thecvguy.net/internships/internships-in-bangladesh-2026/']::text[], true, '2026-11-15', 210),
  ('sslcommerz', 'internship', 'SSLCOMMERZ', NULL, 'Local', 'FinTech', 'Graduate Internship (paid, full-time)', false, ARRAY['ANY']::text[], '{}', NULL, NULL, '{}', '2026-02-28', 'HQ', 'Dhaka', ARRAY['Dhaka']::text[], NULL, NULL, NULL, NULL, '{}', '{}', NULL, NULL, '{}', ARRAY['https://sslwireless.com/jobs/internship-opportunity-sslcommerz-2']::text[], true, '2026-11-15', 220),
  ('brac-bank', 'internship', 'BRAC Bank', NULL, 'Local', 'Banking', 'Internship Program', false, ARRAY['FIN', 'ACC', 'MKT', 'MGT']::text[], '{}', 3, '3 months', ARRAY['Spring']::text[], '2026-04-21', 'Unknown', 'Dhaka', ARRAY['Dhaka']::text[], 15000, 'BDT 15,000/month', NULL, 'Needs an internship request letter from your university', '{}', ARRAY['Have the IBA request letter ready before the circular drops']::text[], NULL, NULL, '{}', ARRAY['https://bracbank.com/page/internship-program']::text[], true, '2026-11-15', 230),
  ('city-bank', 'internship', 'The City Bank', NULL, 'Local', 'Banking', 'Summer Internship', false, ARRAY['FIN', 'ACC', 'MKT', 'HRM']::text[], '{}', NULL, '2-3 months', ARRAY['Summer']::text[], NULL, 'Mixed', 'Dhaka', ARRAY['Branches', 'HQ divisions']::text[], NULL, 'Reported BDT 12,000-18,000 (unverified)', NULL, NULL, '{}', '{}', NULL, NULL, '{}', ARRAY['https://unihub.bd/blogs/internship-career-preparation-guide-for-bangladesh-students-2026-how-to-land-your-dream-internship']::text[], false, '2026-11-15', 240),
  ('hsbc-bd', 'internship', 'HSBC Bangladesh', NULL, 'MNC', 'Banking', 'Internship', false, ARRAY['ANY']::text[], '{}', NULL, NULL, '{}', NULL, 'Unknown', 'Dhaka', ARRAY['Dhaka']::text[], NULL, NULL, NULL, 'Any discipline, graduating/just graduated; strong communication and MS Office', '{}', '{}', NULL, NULL, '{}', ARRAY['https://ewubd.edu/ccc-notice-details/internship-opportunity-hsbc-bangladesh']::text[], true, '2026-11-15', 250),
  ('standard-chartered', 'internship', 'Standard Chartered Bangladesh', NULL, 'MNC', 'Banking', 'Internship Programme (global format)', false, ARRAY['ANY']::text[], '{}', NULL, '10 weeks (global)', ARRAY['Summer']::text[], NULL, 'Unknown', 'Dhaka', ARRAY['Dhaka']::text[], NULL, NULL, NULL, NULL, ARRAY['Online application', 'Two online assessments', 'Open-ended questions', 'Evaluation in week 10']::text[], '{}', 'Pipeline to the graduate programme', NULL, '{}', ARRAY['https://sc.com/en/careers/early-careers/intern']::text[], false, '2026-11-15', 260),
  ('brac-bridge', 'internship', 'BRAC', NULL, 'NGO / Development', 'Development', 'BRIDGE Internship', true, ARRAY['ANY']::text[], '{}', 6, '6 months', '{}', NULL, 'Mixed', 'Dhaka', ARRAY['Dhaka']::text[], NULL, 'Paid', NULL, 'Bachelor''s degree or in last semester', ARRAY['Letter of intention or CV + open-ended questions', 'Interview (no aptitude/written test)']::text[], '{}', NULL, NULL, '{}', ARRAY['https://thecvguy.net/career-tips/flagship-internship-programmes-bangladesh/']::text[], true, '2026-11-15', 270),
  ('brac-regular', 'internship', 'BRAC', NULL, 'NGO / Development', 'Development', 'Regular Internship', false, ARRAY['ANY']::text[], '{}', 3, '3 months', ARRAY['Rolling']::text[], NULL, 'Unknown', 'Dhaka', ARRAY['Dhaka']::text[], 8000, '~BDT 8,000/month (varies by unit)', NULL, NULL, '{}', ARRAY['Each unit posts its own description on brac.net']::text[], NULL, NULL, '{}', ARRAY['https://www.brac.net/documents/922/ID-BI-EDs-Office-13-08-2026.pdf']::text[], true, '2026-11-15', 280),
  ('daraz-intern', 'internship', 'Daraz Bangladesh', NULL, 'MNC', 'E-commerce', 'Internship (department-based)', false, ARRAY['MKT', 'HRM', 'SCM']::text[], '{}', 3, '~3 months (per intern reports)', '{}', NULL, 'HQ', 'Dhaka', ARRAY['Dhaka']::text[], NULL, NULL, NULL, NULL, '{}', ARRAY['No single flagship internship; DFLP is a separate 15-month graduate programme']::text[], NULL, NULL, '{}', ARRAY['https://dspace.bracu.ac.bd/bitstreams/88a1f98a-b922-443f-ae20-91f41f9d7682/download']::text[], false, '2026-11-15', 290),
  ('bkash-b-ace-campus-ambassador', 'campus_ambassador', 'bKash', (SELECT id FROM public.companies WHERE slug = 'bkash-limited'), NULL, NULL, 'b-ACE Campus Ambassador', false, '{}', '{}', NULL, NULL, '{}', NULL, 'Unknown', NULL, '{}', NULL, NULL, NULL, NULL, '{}', '{}', NULL, NULL, '{}', '{}', false, NULL, 10),
  ('grameenphone-campus-lead', 'campus_ambassador', 'Grameenphone', (SELECT id FROM public.companies WHERE slug = 'gp'), NULL, NULL, 'Campus Lead', false, '{}', '{}', NULL, NULL, '{}', NULL, 'Unknown', NULL, '{}', NULL, NULL, NULL, NULL, '{}', '{}', NULL, NULL, '{}', '{}', false, NULL, 20),
  ('banglalink-ennovators', 'campus_ambassador', 'Banglalink', (SELECT id FROM public.companies WHERE slug = 'bl'), NULL, NULL, 'Ennovators (competition)', false, '{}', '{}', NULL, NULL, '{}', NULL, 'Unknown', NULL, '{}', NULL, NULL, NULL, NULL, '{}', '{}', NULL, NULL, '{}', '{}', false, NULL, 30)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.guidebook_settings (key, value)
VALUES
  ('playbook', '{"typical_stages":["Online application + CV","Aptitude test (e.g. SOVA)","FGD or case","Functional interview","Final panel"],"how_to_stand_out":["Projects and case comps beat a long list of clubs","Research the exact department and its KPIs","Structured answers with numbers","Sincerity over polish","Talk to past interns before the final round"]}'::jsonb),
  ('research_queue', '["Arla Foods","Asian Paints","Jotun","PRAN-RFL","Akij","Bata","JTI","LafargeHolcim","BSRM","Pathao","ShopUp","Chaldal","Eastern Bank","Prime Bank","Dutch-Bangla Bank","Big-4 affiliated audit firms","Teletalk","Summit","Meghna Group"]'::jsonb),
  ('about', '{"note":"verified = seen in a 2025-26 circular, company page or press. null/empty = unknown, never guess. Intakes change yearly.","updated":"2026-11-15"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
