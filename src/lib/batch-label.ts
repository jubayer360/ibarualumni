/** Remove a stored cohort code such as " (BB1)" from a label shown to people. */
export function publicBatchName(name: string): string {
  return name.replace(/\s*\(\s*BB\d+\s*\)\s*$/i, '').trim();
}
