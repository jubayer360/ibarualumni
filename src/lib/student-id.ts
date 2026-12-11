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
  email?: string | null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * One student ID per line: "1111111111", "1111111111, Karim" or
 * "1111111111, Karim, karim@gmail.com". Any field after the ID that looks like an
 * email is the email; the rest is the official name.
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
    let email: string | null = null;

    if (line.includes(',') || line.includes('\t')) {
      const parts = line.split(line.includes(',') ? ',' : '\t').map((part) => part.trim().replace(/^["']|["']$/g, '').trim());
      token = (parts[0] || '').replace(/\s+/g, '');
      const nameParts: string[] = [];
      for (const part of parts.slice(1)) {
        if (!part) continue;
        if (!email && EMAIL_PATTERN.test(part)) email = part.toLowerCase();
        else if (/^e-?mail$/i.test(part) || /^name$/i.test(part)) continue;
        else nameParts.push(part);
      }
      if (nameParts.length) officialName = nameParts.join(', ');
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
      email,
    });
  });

  return { ids, rows, errors };
}
