export const ALL_GRADES = 'כל הכיתות';
export const GRADES = ['א1', 'א2', 'ב', 'ג', 'ד'] as const;

/** Grades an event is aimed at, or null when it is for everyone (whole school, staff, or a label we don't know). */
export function gradesOf(targetClass: string): string[] | null {
  const out = new Set<string>();
  for (const raw of (targetClass || '').split(/[,،;/+&]| ו(?=-?(?:שיעור|כיתה|[א-ד][׳'12]?(?:\s|$)))/)) {
    const g = raw.replace(/שיעור|כיתות|כיתה/g, '').replace(/[׳'"״\s-]/g, '');
    if (!g) continue;
    if (g === 'א') {
      out.add('א1');
      out.add('א2');
    } else if ((GRADES as readonly string[]).includes(g)) out.add(g);
    else return null;
  }
  return out.size ? [...out] : null;
}

/** A grade sees its own events plus everything meant for the whole school. */
export function matchesGrade(targetClass: string, grade: string): boolean {
  if (grade === ALL_GRADES) return true;
  const g = gradesOf(targetClass);
  return !g || g.includes(grade);
}
