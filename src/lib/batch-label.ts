/** Remove a stored cohort code such as " (BB1)" from a label shown to people, or format raw code like "BB6" to "BBA 06". */
export function publicBatchName(name?: string | null): string {
  if (!name) return '';
  const trimmed = name.trim();
  const rawMatch = trimmed.match(/^BB0*(\d+)$/i);
  if (rawMatch) {
    return `BBA ${rawMatch[1].padStart(2, '0')}`;
  }
  return trimmed.replace(/\s*\(\s*BB\d+\s*\)\s*$/i, '').trim();
}

/** Short program label such as "BBA" from an academic program name like "Bachelor of Business Administration (BBA)". */
export function programLabel(program?: { name?: string | null; slug?: string | null } | null): string {
  const fromName = program?.name?.match(/\(([^)]+)\)\s*$/)?.[1]?.trim();
  if (fromName) return fromName.toUpperCase();
  return (program?.slug || '').trim().toUpperCase();
}

/** URL code for a batch. BBA keeps the original "BB6" form so existing links keep working. */
export function batchCode(label: string, batchNumber: number): string {
  const prefix = !label || label === 'BBA' ? 'BB' : label.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  return `${prefix}${batchNumber}`;
}

/** Program label for a batch, falling back to the leading word of its display name ("MBA 02" → "MBA"). */
export function batchProgramLabel(batch: { program_label?: string; name: string }): string {
  if (batch.program_label) return batch.program_label;
  return batch.name.trim().match(/^([A-Za-z]+)\s*\d/)?.[1]?.toUpperCase() || 'Other';
}
