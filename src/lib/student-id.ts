export interface StudentIdParseError {
  row: number;
  rawText: string;
  error: string;
}

export interface ParsedStudentRow {
  /** 1-based line in the pasted text or file. */
  line: number;
  student_id: string;
  official_name?: string | null;
}

/**
 * One student ID per line (e.g. "1111111111" or "1111111111, Karim").
 * If a comma is present, the value after the comma is treated as the official name.
 */
export function parseStudentIdList(text: string): {
  ids: string[];
  rows: ParsedStudentRow[];
  errors: StudentIdParseError[];
} {
  const errors: StudentIdParseError[] = [];
  const ids: string[] = [];
  const rows: ParsedStudentRow[] = [];
  const seen = new Set<string>();
  let passedHeader = false;

  text.split(/\r?\n/).forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) return;

    let token = '';
    let officialName: string | null = null;

    if (line.includes(',')) {
      const commaIndex = line.indexOf(',');
      token = line.slice(0, commaIndex).trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
      const rawName = line.slice(commaIndex + 1).trim().replace(/^["']|["']$/g, '');
      if (rawName) officialName = rawName;
    } else {
      token = line.split(/[\t|]/)[0].trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
    }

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
    rows.push({
      line: index + 1,
      student_id: token,
      official_name: officialName,
    });
  });

  return { ids, rows, errors };
}
