function uniqueParts(value: string): string[] {
  const parts: string[] = [];
  for (const raw of value.split(',')) {
    const part = raw.trim();
    if (!part) continue;
    const previous = parts[parts.length - 1];
    if (previous && previous.toLowerCase() === part.toLowerCase()) continue;
    parts.push(part);
  }
  return parts;
}

/** City and country once, even when a saved headquarters already ends with the country. */
export function formatHeadquarters(city?: string | null, country?: string | null): string {
  const cityParts = uniqueParts(city || '');
  const countryName = uniqueParts(country || '').at(-1) || '';
  const combined = [...cityParts];

  if (countryName && !combined.some((part) => part.toLowerCase() === countryName.toLowerCase())) {
    combined.push(countryName);
  }

  return combined.join(', ');
}

/** Reads a stored headquarters value as a country. Older rows may still end with the country after a city. */
export function splitHeadquarters(value?: string | null): { city: string; country: string } {
  const parts = uniqueParts(value || '');
  if (parts.length === 0) return { city: '', country: '' };
  return {
    city: '',
    country: parts[parts.length - 1],
  };
}
