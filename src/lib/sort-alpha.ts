/** Alphabetical order for dropdown choices. Keep placeholders and trailing actions outside this list. */
export function sortByLabel<T>(items: readonly T[], label: (item: T) => string): T[] {
  return [...items].sort((a, b) =>
    label(a).localeCompare(label(b), undefined, { sensitivity: 'base', numeric: true })
  );
}
