import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

const repoRoot = new URL('../', import.meta.url);

function readRepoFile(path) {
  return readFileSync(new URL(path, repoRoot), 'utf8');
}

test('Next.js exports static pages and normalizes NEXT_PUBLIC_BASE_PATH', async (t) => {
  const originalBasePath = process.env.NEXT_PUBLIC_BASE_PATH;
  t.after(() => {
    if (originalBasePath === undefined) {
      delete process.env.NEXT_PUBLIC_BASE_PATH;
    } else {
      process.env.NEXT_PUBLIC_BASE_PATH = originalBasePath;
    }
  });

  const cases = [
    [undefined, ''],
    ['', ''],
    ['/', ''],
    ['tracespec', '/tracespec'],
    ['/tracespec', '/tracespec'],
    [' //tracespec/// ', '/tracespec'],
    ['project/docs/', '/project/docs'],
  ];

  for (const [index, [input, expected]] of cases.entries()) {
    if (input === undefined) {
      delete process.env.NEXT_PUBLIC_BASE_PATH;
    } else {
      process.env.NEXT_PUBLIC_BASE_PATH = input;
    }

    const { default: config } = await import(`../next.config.ts?case=${index}`);
    assert.equal(config.output, 'export');
    assert.equal(config.images.unoptimized, true);
    assert.equal(config.trailingSlash, true);
    assert.equal(config.basePath, expected, `Unexpected base path for ${JSON.stringify(input)}`);
  }
});

test('public/.nojekyll is an empty file', () => {
  assert.equal(readRepoFile('public/.nojekyll'), '');
});

function assertVerificationSteps(workflow) {
  assert.match(workflow, /^ +node-version: '22'$/m);
  assert.match(workflow, /- run: npm ci\n +- run: npm run typecheck\n +- run: npm test\n +- run: npm run build\n +env:\n +NEXT_PUBLIC_BASE_PATH: \/tracespec$/m);
}

test('pull requests run the verification suite with read-only permissions', () => {
  const workflow = readRepoFile('.github/workflows/pr-checks.yml').replace(/\r\n/g, '\n');

  assert.match(workflow, /^on:\n  pull_request:\n\npermissions:\n  contents: read\n\njobs:$/m);
  assertVerificationSteps(workflow);
  assert.doesNotMatch(workflow, /actions\/(?:upload-pages-artifact|deploy-pages)@/);
});

test('pushes to main verify and build under /tracespec before deploying the Pages artifact', () => {
  const workflow = readRepoFile('.github/workflows/deploy-pages.yml').replace(/\r\n/g, '\n');

  assert.match(workflow, /^on:\n  push:\n    branches: \[main\]$/m);
  assertVerificationSteps(workflow);
  assert.match(workflow, /- uses: actions\/upload-pages-artifact@v3\n +with:\n +path: \.\/out$/m);
  assert.match(workflow, /^  deploy:\n    needs: build$/m);
  assert.match(workflow, /^ +uses: actions\/deploy-pages@v4$/m);
});

test('tokens define semantic colors for both color schemes', () => {
  const tokens = readRepoFile('src/styles/tokens.css');
  const [lightTokens, darkTokens] = tokens.split(/@media\s*\(prefers-color-scheme:\s*dark\)/);
  assert.ok(darkTokens, 'Missing dark color scheme');

  for (const scheme of [lightTokens, darkTokens]) {
    for (const token of [
      'surface-canvas', 'surface-panel', 'surface-subtle', 'border-default',
      'text-primary', 'text-secondary', 'accent-text', 'accent-surface', 'accent-focus',
      'status-p1-text', 'status-p1-surface', 'status-p2-text', 'status-p2-surface',
      'status-p3-text', 'status-p3-surface',
    ]) {
      assert.match(scheme, new RegExp(`--${token}:\\s*[^;]+;`));
    }
  }
});

test('the foundation has no API directory or deferred dependencies', () => {
  assert.equal(existsSync(new URL('src/app/api', repoRoot)), false);

  const manifest = JSON.parse(readRepoFile('package.json'));
  const dependencies = Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.optionalDependencies,
    ...manifest.peerDependencies,
  });
  const forbidden = /^(?:@(?:ark-ui|chakra-ui|headlessui|mantine|mui|radix-ui|shadcn|tailwindcss|unocss)\/|(?:antd|bootstrap|daisyui|jszip|mermaid|react-bootstrap|shadcn|tailwindcss|unocss)(?:$|-))/;

  assert.deepEqual(dependencies.filter((name) => forbidden.test(name)), []);
});

const exportExists = existsSync(new URL('out/', repoRoot));
const isPostbuild = process.env.npm_lifecycle_event === 'postbuild';

test('static export contains index.html, .nojekyll, and the workspace shell', {
  skip: !exportExists && !isPostbuild && 'Run npm run build to generate and verify the static export',
}, async () => {
  const html = readRepoFile('out/index.html');
  assert.equal(readRepoFile('out/.nojekyll'), '');
  assert.match(html, /<title>tracespec<\/title>/);
  assert.equal([...html.matchAll(/role="tab"/g)].length, 5);
  assert.equal([...html.matchAll(/role="tabpanel"/g)].length, 5);
  assert.equal([...html.matchAll(/role="tabpanel"[^>]*\bhidden(?:="")?/g)].length, 4);
  assert.match(html, /<button[^>]*\bdisabled(?:="")?[^>]*>Export ZIP \(PR 4\)<\/button>/);
  for (const action of ['Load Example', 'New Empty', 'Import JSON', 'Export JSON']) {
    assert.match(html, new RegExp(`<button(?![^>]*\\bdisabled)[^>]*>${action}</button>`));
  }
  assert.match(html, /Retail Chain Data-Serving Layer/);
  assert.match(html, /Sync Italicized Terms/);
  assert.match(html, /No validation issues\./);
  assert.match(html, /<strong>0<\/strong> (?:<!-- -->)?Errors/);
  assert.match(html, /<strong>0<\/strong> (?:<!-- -->)?Warnings/);

  const assets = [...html.matchAll(/(?:href|src)="([^"?]*\/_next\/[^"?]+)(?:\?[^\"]*)?"/g)];
  assert.ok(assets.length > 0, 'No Next.js assets were referenced');

  const { default: config } = await import('../next.config.ts');
  for (const [, asset] of assets) {
    if (isPostbuild) {
      assert.ok(asset.startsWith(`${config.basePath}/_next/`), `Unexpected asset URL ${asset}`);
    }
    const assetPath = asset.slice(asset.indexOf('/_next/') + 1);
    assert.ok(statSync(new URL(`out/${assetPath}`, repoRoot)).isFile());
  }
});
