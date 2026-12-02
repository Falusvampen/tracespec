import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TraceSpecProject } from '../domain/types.ts';
import { missingClarificationTerms, updateRow } from './editor.ts';

test('clarification syncing only adds missing terms using case-insensitive trimmed matches', () => {
  const rows: TraceSpecProject['group1']['clarifications'] = [
    { id: 'existing', term: ' Retail Data ', definition: 'Latest store data.', status: 'Verified' },
  ];
  const goal = 'Check *retail data* and *Stock Availability*, then verify *stock availability*.';
  assert.deepEqual(missingClarificationTerms(goal, rows), ['Stock Availability']);
  assert.deepEqual(rows, [
    { id: 'existing', term: ' Retail Data ', definition: 'Latest store data.', status: 'Verified' },
  ]);
});

test('draft rows derive kebab-case slugs from their source field until the slug is edited', () => {
  const row = { slug: '', description: '', detail: '' };
  const draft = updateRow(row, { description: 'Café Sales!' }, 'description', true);
  assert.equal(draft.slug, 'cafe-sales');
  assert.equal(updateRow(draft, { description: '' }, 'description', true).slug, '');
  assert.equal(updateRow(draft, { detail: 'Details' }, 'description', true).slug, 'cafe-sales');
  const custom = updateRow(draft, { slug: 'custom-slug' }, 'description', true);
  assert.equal(updateRow(custom, { description: 'New text' }, 'description', false).slug, 'custom-slug');
  assert.equal(row.slug, '');
});
