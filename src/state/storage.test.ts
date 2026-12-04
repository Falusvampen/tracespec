import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXAMPLE_PROJECT } from '../domain/example-project.ts';
import { createEmptyProject } from '../domain/types.ts';
import { compileConsolidatedReport } from '../domain/compiler.ts';
import { validateProject } from '../domain/validator.ts';
import {
  clearStoredProject, loadStoredProject, parseImportedProjectJson, saveStoredProject, serializeProjectJson,
  triggerJsonDownload,
} from './storage.ts';

test('imports valid project JSON and preserves data across a pretty-printed round trip', () => {
  const serialized = serializeProjectJson(EXAMPLE_PROJECT);
  assert.match(serialized, /^\{\n  "schemaVersion": 1,/);
  assert.deepEqual(JSON.parse(serialized), EXAMPLE_PROJECT);
  assert.deepEqual(parseImportedProjectJson(serialized), { ok: true, project: EXAMPLE_PROJECT });
});

test('rejects malformed JSON, non-object projects, unsupported versions and malformed sections', () => {
  for (const [raw, error] of [
    ['{', /invalid JSON/],
    ['null', /project object/],
    ['[]', /project object/],
    ['{"schemaVersion":2}', /schemaVersion 1/],
    ['{"schemaVersion":"1"}', /schemaVersion 1/],
    ['{"schemaVersion":1,"group4":[]}', /group4 section must be an object/],
  ] as const) {
    const result = parseImportedProjectJson(raw);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, error);
  }
});

test('normalizes missing sections, arrays, row fields and nested links for the compiler and validator', () => {
  const raw = JSON.stringify({
    schemaVersion: 1,
    meta: { title: 'Partial project' },
    group1: { targetUser: null },
    group4: {
      costs: [{ id: 'existing', slug: 'support-hours' }],
      risks: [{ criteriaLinks: [null, { criterionSlug: 'lead-time' }] }],
      openAssumptions: ['Staff coverage is stable.', false],
    },
  });
  const result = parseImportedProjectJson(raw);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const empty = createEmptyProject();
  assert.deepEqual(result.project, {
    ...empty,
    meta: { ...empty.meta, title: 'Partial project' },
    group4: {
      ...empty.group4,
      costs: [{
        id: 'existing', slug: 'support-hours', cost: '', status: 'Draft', tier: 'P2',
        whenDeficient: '', activitySlugs: [], criteriaLinks: [],
      }],
      risks: [{
        id: 'imported-1', slug: '', adverseEvent: '', status: 'Draft', tier: 'P2',
        whenDeficient: '', activitySlugs: [], criteriaLinks: [{ criterionSlug: 'lead-time', explanation: '' }],
      }],
      openAssumptions: ['Staff coverage is stable.'],
    },
  });
  assert.doesNotThrow(() => validateProject(result.project));
  assert.doesNotThrow(() => compileConsolidatedReport(result.project));
});

test('repairs missing and duplicate row IDs without taking an existing ID', () => {
  const result = parseImportedProjectJson(JSON.stringify({
    schemaVersion: 1,
    group1: { outOfScope: [{}, { id: 'imported-1' }, { id: 'same' }, { id: 'same' }, null] },
  }));
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.project.group1.outOfScope.map(({ id }) => id), ['imported-2', 'imported-1', 'same', 'imported-3']);
  }
});

test('browser-only helpers run safely in Node with no window', () => {
  assert.equal(typeof window, 'undefined');
  assert.equal(loadStoredProject(), null);
  assert.doesNotThrow(() => saveStoredProject(EXAMPLE_PROJECT));
  assert.doesNotThrow(() => clearStoredProject());
  assert.doesNotThrow(() => triggerJsonDownload(EXAMPLE_PROJECT));
});

test('storage writes, loads, and clears the versioned key and tolerates corrupt or blocked storage', (t) => {
  const entries = new Map<string, string>();
  let blocked = false;
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      get localStorage() {
        if (blocked) throw new Error('Storage disabled');
        return {
          getItem: (key: string) => entries.get(key) ?? null,
          setItem: (key: string, value: string) => entries.set(key, value),
          removeItem: (key: string) => entries.delete(key),
        };
      },
    },
  });
  t.after(() => Reflect.deleteProperty(globalThis, 'window'));

  assert.equal(loadStoredProject(), null);
  saveStoredProject(EXAMPLE_PROJECT);
  assert.equal(entries.get('tracespec.project.v1'), serializeProjectJson(EXAMPLE_PROJECT));
  assert.deepEqual(loadStoredProject(), EXAMPLE_PROJECT);
  clearStoredProject();
  assert.equal(entries.size, 0);
  entries.set('tracespec.project.v1', '{');
  assert.equal(loadStoredProject(), null);
  blocked = true;
  assert.equal(loadStoredProject(), null);
  assert.doesNotThrow(() => saveStoredProject(EXAMPLE_PROJECT));
  assert.doesNotThrow(() => clearStoredProject());
});

test('browser downloads use slugified and fallback filenames and clean up their URLs', async (t) => {
  const downloads: string[] = [];
  const revoked: string[] = [];
  let downloadedBlob: Blob | undefined;
  let attached = false;
  const anchor = {
    href: '',
    download: '',
    click() {
      assert.equal(attached, true);
      assert.equal(this.href, 'blob:project');
      downloads.push(this.download);
    },
    remove() { attached = false; },
  };
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      Blob,
      URL: {
        createObjectURL(blob: Blob) {
          downloadedBlob = blob;
          return 'blob:project';
        },
        revokeObjectURL(url: string) { revoked.push(url); },
      },
      document: {
        createElement(tag: string) {
          assert.equal(tag, 'a');
          return anchor;
        },
        body: { append() { attached = true; } },
      },
      setTimeout(callback: () => void) { callback(); },
    },
  });
  t.after(() => Reflect.deleteProperty(globalThis, 'window'));

  triggerJsonDownload(EXAMPLE_PROJECT);
  assert.equal(downloadedBlob?.type, 'application/json');
  assert.equal(await downloadedBlob?.text(), serializeProjectJson(EXAMPLE_PROJECT));
  triggerJsonDownload(createEmptyProject());
  assert.deepEqual(downloads, ['retail-chain-data-serving-layer.json', 'tracespec-project.json']);
  assert.deepEqual(revoked, ['blob:project', 'blob:project']);
  assert.equal(attached, false);
});
