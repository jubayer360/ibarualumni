/** Sector from the current employer and title, for the filter chips on the Alumni and Ask Alumni pages. */
export const SECTORS: Array<{ id: string; label: string; re: RegExp }> = [
  { id: 'bank', label: 'Banking & finance', re: /bank|finance|financial|insurance|securities|capital|brokerage|leasing|investment|audit|accounts?/i },
  { id: 'fmcg', label: 'FMCG & retail', re: /unilever|nestl|bat\b|tobacco|reckitt|pran|akij|square (?:toiletries|food)|marico|fmcg|foods?|beverage|retail|consumer/i },
  { id: 'telco', label: 'Telecom & tech', re: /grameenphone|robi|banglalink|teletalk|cirkle|telecom|software|tech|digital|it\b|bkash|nagad|developer|engineer|data/i },
  { id: 'pharma', label: 'Pharma & health', re: /pharma|health|hospital|medical|beximco|incepta|renata/i },
  { id: 'consult', label: 'Consulting', re: /consult|advis|kpmg|pwc|deloitte|ey\b|lightcastle/i },
  { id: 'gov', label: 'Government', re: /government|ministry|bcs|bangladesh bank|civil service|officer \(bcs\)|upazila|deputy commissioner/i },
  { id: 'edu', label: 'Academia', re: /university|lecturer|professor|school|college|teacher|faculty/i },
  { id: 'dev', label: 'NGO & development', re: /brac(?! bank)|ngo|foundation|unicef|undp|usaid|world bank|development|care bangladesh/i },
  { id: 'biz', label: 'Entrepreneurs', re: /founder|owner|entrepreneur|proprietor|ceo/i },
];

export function sectorOfRole(title?: string | null, organization?: string | null): string {
  const text = `${title || ''} ${organization || ''}`;
  if (!text.trim()) return '';
  return SECTORS.find((x) => x.re.test(text))?.id || '';
}
