export const CAMPUS_AMBASSADOR_TITLES: ReadonlyArray<{ company: string; title: string }> = [
  { company: 'Grameenphone', title: 'Campus Lead' },
  { company: 'Unilever', title: 'SPARKS' },
  { company: 'Banglalink', title: 'Aspire' },
  { company: 'Robi', title: 'CampGem' },
  { company: 'BAT', title: 'Xceed' },
  { company: 'bKash', title: 'b-ACE' },
  { company: 'Reckitt', title: 'ASCEND' },
  { company: 'Coca-Cola', title: 'CCI CA' },
  { company: 'Marico', title: 'IGNITE' },
  { company: 'Arla Foods', title: 'Arla Stellar' },
  { company: 'Dabur', title: 'Campus Star' },
  { company: 'Nestlé', title: 'YOUth Influencer' },
  { company: 'Lotto', title: 'Lotto Campus Icon' },
];

export function companyKey(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

const TITLE_BY_KEY = new Map(CAMPUS_AMBASSADOR_TITLES.map((row) => [companyKey(row.company), row.title]));

export function fixedCampusTitle(company: string): string | null {
  return TITLE_BY_KEY.get(companyKey(company)) ?? null;
}
