import { extractItalicizedTerms, slugify } from '../domain/slugs.ts';
import type { TraceSpecProject } from '../domain/types.ts';

type Clarification = TraceSpecProject['group1']['clarifications'][number];

export function missingClarificationTerms(goal: string, rows: Clarification[]): string[] {
  const existing = new Set(rows.map(({ term }) => term.trim().toLowerCase()));
  return extractItalicizedTerms(goal).filter((term) => !existing.has(term.toLowerCase()));
}

export function updateRow<Row extends { slug?: string }>(
  row: Row,
  patch: Partial<Row>,
  slugSource: keyof Row | undefined,
  autoSlug: boolean,
): Row {
  const source = slugSource === undefined ? undefined : patch[slugSource];
  if (autoSlug && !('slug' in patch) && typeof source === 'string') {
    return { ...row, ...patch, slug: slugify(source) };
  }
  return { ...row, ...patch };
}
