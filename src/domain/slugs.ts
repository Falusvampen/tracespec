export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function isValidKebabSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export function isVerbObjectSlug(slug: string): boolean {
  return /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(slug);
}

export function extractItalicizedTerms(goalText: string): string[] {
  const terms = new Map<string, string>();
  for (const [markedTerm] of goalText.matchAll(/(?<![\\*])\*(?!\*)[^*\r\n]+(?<!\\)\*(?!\*)/g)) {
    const term = markedTerm.slice(1, -1).trim();
    const key = term.toLowerCase();
    if (term && !terms.has(key)) {
      terms.set(key, term);
    }
  }
  return [...terms.values()];
}
