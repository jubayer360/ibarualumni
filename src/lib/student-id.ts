export interface StudentIdParseError {
  row: number;
  rawText: string;
  error: string;
}

/** One student ID per line. A header row and any extra columns are ignored. */
export function parseStudentIdList(text: string): { ids: string[]; errors: StudentIdParseError[] } {
  const errors: StudentIdParseError[] = [];
  const ids: string[] = [];
  const seen = new Set<string>();
  let passedHeader = false;

  text.split(/\r?\n/).forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) return;

    const token = line.split(/[,\t|]/)[0].trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
    if (!passedHeader && /student/i.test(token) && !/^\d+$/.test(token)) {
      passedHeader = true;
      return;
    }
    passedHeader = true;

    if (!/^\d{7,12}$/.test(token)) {
      errors.push({
        row: index + 1,
        rawText: line,
        error: 'Student ID must be 7 to 12 digits.',
      });
      return;
    }
    if (seen.has(token)) {
      errors.push({
        row: index + 1,
        rawText: line,
        error: `Student ID ${token} is repeated in this list.`,
      });
      return;
    }
    seen.add(token);
    ids.push(token);
  });

  return { ids, errors };
}
