import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const repoRoot = new URL('../', import.meta.url);

function readRepoFile(path) {
  return readFileSync(new URL(path, repoRoot), 'utf8');
}

test('AI PR review workflow uses the pinned reviewer and base-branch context', () => {
  const workflow = readRepoFile('.github/workflows/ai-pr-review.yml');

  assert.match(workflow, /^[ \t]*-[ \t]+uses:[ \t]+Falusvampen\/ai-pr-reviewer@v1\.0\.1[ \t]*\r?$/m);
  assert.match(workflow, /^[ \t]*ref:[ \t]+\$\{\{ github\.base_ref \}\}[ \t]*\r?$/m);
  assert.match(workflow, /^[ \t]*review-context-dir:[ \t]+(['"]?)\.github\/review-context\1[ \t]*\r?$/m);
});

for (const path of [
  '.github/review-context/01-architecture-and-stack.md',
  '.github/review-context/02-domain-and-spec-rules.md',
]) {
  test(`${path} contains a non-empty Markdown heading`, () => {
    assert.match(readRepoFile(path), /^ {0,3}#{1,6}[ \t]+[^#\s].*$/m);
  });
}

for (const path of ['AGENTS.md', 'README.md', '.gitignore', 'LICENSE']) {
  test(`${path} is non-empty`, () => {
    assert.ok(readRepoFile(path).trim(), `${path} is empty`);
  });
}
