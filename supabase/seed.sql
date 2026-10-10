-- ==============================================================================
-- IBA UNIVERSITY OF RAJSHAHI ALUMNI DIRECTORY
-- Seed Master Data (Programs, Batches BB1-BB11, Industries, Companies, Roles)
-- ==============================================================================

-- 1. Academic Program
INSERT INTO public.academic_programs (id, name, slug, is_active)
VALUES 
  ('11111111-1111-1111-1111-111111111111', 'Bachelor of Business Administration (BBA)', 'bba', true)
ON CONFLICT (slug) DO NOTHING;

-- 2. Master Batches (BB1 to BB11)
INSERT INTO public.batches (id, program_id, batch_number, display_name, admission_year, graduation_year, is_active)
VALUES
  ('22222222-2222-2222-2222-000000000001', '11111111-1111-1111-1111-111111111111', 1, 'BBA 01 (BB1)', NULL, NULL, true),
  ('22222222-2222-2222-2222-000000000002', '11111111-1111-1111-1111-111111111111', 2, 'BBA 02 (BB2)', NULL, NULL, true),
  ('22222222-2222-2222-2222-000000000003', '11111111-1111-1111-1111-111111111111', 3, 'BBA 03 (BB3)', NULL, NULL, true),
  ('22222222-2222-2222-2222-000000000004', '11111111-1111-1111-1111-111111111111', 4, 'BBA 04 (BB4)', NULL, NULL, true),
  ('22222222-2222-2222-2222-000000000005', '11111111-1111-1111-1111-111111111111', 5, 'BBA 05 (BB5)', NULL, NULL, true),
  ('22222222-2222-2222-2222-000000000006', '11111111-1111-1111-1111-111111111111', 6, 'BBA 06 (BB6)', NULL, NULL, true),
  ('22222222-2222-2222-2222-000000000007', '11111111-1111-1111-1111-111111111111', 7, 'BBA 07 (BB7)', NULL, NULL, true),
  ('22222222-2222-2222-2222-000000000008', '11111111-1111-1111-1111-111111111111', 8, 'BBA 08 (BB8)', NULL, NULL, true),
  ('22222222-2222-2222-2222-000000000009', '11111111-1111-1111-1111-111111111111', 9, 'BBA 09 (BB9)', NULL, NULL, true),
  ('22222222-2222-2222-2222-000000000010', '11111111-1111-1111-1111-111111111111', 10, 'BBA 10 (BB10)', NULL, NULL, true),
  ('22222222-2222-2222-2222-000000000011', '11111111-1111-1111-1111-111111111111', 11, 'BBA 11 (BB11)', NULL, NULL, true)
ON CONFLICT (program_id, batch_number) DO NOTHING;

-- 3. Canonical Industries
INSERT INTO public.industries (id, name, slug, description, is_active)
VALUES
  ('33333333-3333-3333-3333-000000000001', 'FMCG & Consumer Goods', 'fmcg-consumer-goods', 'Fast Moving Consumer Goods & Food Retail', true),
  ('33333333-3333-3333-3333-000000000002', 'Banking & Financial Services', 'banking-financial-services', 'Commercial, Central & Investment Banks', true),
  ('33333333-3333-3333-3333-000000000003', 'Telecommunications', 'telecommunications', 'Mobile Network Operators & Infrastructure', true),
  ('33333333-3333-3333-3333-000000000004', 'FinTech & Digital Payments', 'fintech-digital-payments', 'MFS, Digital Wallets & Neo-banks', true),
  ('33333333-3333-3333-3333-000000000005', 'Technology & E-Commerce', 'technology-ecommerce', 'Software, Cloud & Online Marketplaces', true),
  ('33333333-3333-3333-3333-000000000006', 'Management Consulting', 'management-consulting', 'Strategy, Operations & Corporate Advisory', true),
  ('33333333-3333-3333-3333-000000000007', 'Pharmaceuticals & Healthcare', 'pharmaceuticals-healthcare', 'Life Sciences & Diagnostics', true),
  ('33333333-3333-3333-3333-000000000008', 'Conglomerate & Manufacturing', 'conglomerate-manufacturing', 'Diversified Industrial Groups', true)
ON CONFLICT (slug) DO NOTHING;

-- Companies are created in the admin app and stored in public.companies.
-- Do not seed sample employers here.

-- 5. Canonical Job Roles
INSERT INTO public.job_roles (id, name, normalized_name, slug, is_active)
VALUES
  ('55555555-5555-5555-5555-000000000001', 'Management Trainee', 'management trainee', 'management-trainee', true),
  ('55555555-5555-5555-5555-000000000002', 'Marketing Manager', 'marketing manager', 'marketing-manager', true),
  ('55555555-5555-5555-5555-000000000003', 'Consultant', 'consultant', 'consultant', true),
  ('55555555-5555-5555-5555-000000000004', 'Finance Manager', 'finance manager', 'finance-manager', true),
  ('55555555-5555-5555-5555-000000000005', 'Business Development Lead', 'business development lead', 'business-development-lead', true),
  ('55555555-5555-5555-5555-000000000006', 'Brand Manager', 'brand manager', 'brand-manager', true),
  ('55555555-5555-5555-5555-000000000007', 'Supply Chain Specialist', 'supply chain specialist', 'supply-chain-specialist', true),
  ('55555555-5555-5555-5555-000000000008', 'Product Manager', 'product manager', 'product-manager', true),
  ('55555555-5555-5555-5555-000000000009', 'Data & Analytics Lead', 'data and analytics lead', 'data-analytics-lead', true)
ON CONFLICT (normalized_name) DO NOTHING;

-- 6. Activity Types
INSERT INTO public.activity_types (id, name, slug, is_active)
VALUES
  ('66666666-6666-6666-6666-000000000001', 'Club', 'club', true),
  ('66666666-6666-6666-6666-000000000002', 'Competition', 'competition', true),
  ('66666666-6666-6666-6666-000000000003', 'Leadership', 'leadership', true),
  ('66666666-6666-6666-6666-000000000004', 'Volunteering', 'volunteering', true),
  ('66666666-6666-6666-6666-000000000005', 'Campus Ambassador', 'campus-ambassador', true),
  ('66666666-6666-6666-6666-000000000006', 'Award', 'award', true),
  ('66666666-6666-6666-6666-000000000007', 'Project', 'project', true)
ON CONFLICT (slug) DO NOTHING;

-- 7. Employment Types
INSERT INTO public.employment_types (id, name, slug, is_active)
VALUES
  ('77777777-7777-7777-7777-000000000001', 'Full-time', 'full-time', true),
  ('77777777-7777-7777-7777-000000000002', 'Part-time', 'part-time', true),
  ('77777777-7777-7777-7777-000000000003', 'Contract', 'contract', true),
  ('77777777-7777-7777-7777-000000000004', 'Internship', 'internship', true),
  ('77777777-7777-7777-7777-000000000005', 'Self-employed / Founder', 'founder', true)
ON CONFLICT (slug) DO NOTHING;
