import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  compileAnalysisFiles,
  compileConsolidatedReport,
  compileMermaidGraph,
  compileTraceabilityMatrix,
} from './compiler.ts';
import { EXAMPLE_PROJECT } from './example-project.ts';
import { createEmptyProject } from './types.ts';
import { validateProject } from './validator.ts';

const analysisSections = [
  ['target-user-goal', 'Target User Goal'],
  ['target-user-goal-clarifications', 'Target User Goal Clarifications', 3],
  ['target-user', 'Target User'],
  ['target-user-goal-out-of-scope', 'Target User Goal Out of Scope', 3],
  ['target-payer', 'Target Payer'],
  ['target-value', 'Target Value', 6],
  ['constraints', 'Constraints', 7],
  ['inevitable-activities', 'Inevitable Activities', 5],
  ['costs', 'Costs', 7],
  ['risks', 'Risks', 7],
  ['customer-evaluation-criteria', 'Customer Evaluation Criteria', 5],
] as const;

function assertMarkdownTable(table: string, columns: number) {
  const [header, separator, ...rows] = table.trim().split('\n');
  assert.ok(header);
  assert.equal(separator, `| ${Array(columns).fill('---').join(' | ')} |`);
  for (const row of [header, ...rows]) {
    assert.match(row, /^\| .* \|$/);
    // Escaped pipes have an odd number of preceding backslashes.
    const delimiters = row.match(/(?<!\\)(?:\\\\)*\|/g);
    assert.equal(delimiters?.length, columns + 1, row);
  }
}

test('the built-in retail example has no validation errors or warnings', () => {
  assert.deepEqual(validateProject(EXAMPLE_PROJECT), []);
});

test('analysis files follow the requested paths and order with well-formed tables', () => {
  const files = compileAnalysisFiles(EXAMPLE_PROJECT);
  assert.deepEqual(Object.keys(files), analysisSections.map(([slug]) => `analysis/${slug}.md`));
  for (const [slug, title, columns] of analysisSections) {
    const file = files[`analysis/${slug}.md`];
    assert.ok(file);
    const heading = `## ${title}\n\n`;
    assert.ok(file.startsWith(heading), slug);
    const body = file.slice(heading.length);
    if (columns) {
      assertMarkdownTable(body, columns);
      assert.ok(body.trim().split('\n').length > 2, slug);
    }
  }

  assert.ok(files['analysis/target-user-goal.md']?.includes(EXAMPLE_PROJECT.group1.targetUserGoal));
  assert.ok(files['analysis/target-user.md']?.includes(EXAMPLE_PROJECT.group1.targetUser));
  const payer = files['analysis/target-payer.md'];
  assert.ok(payer);
  assert.ok(payer.includes(EXAMPLE_PROJECT.group2.targetPayer));
  assert.ok(payer.includes(EXAMPLE_PROJECT.group2.gatekeepers));
  for (const [file, outcomes] of [['costs', EXAMPLE_PROJECT.group4.costs], ['risks', EXAMPLE_PROJECT.group4.risks]] as const) {
    for (const outcome of outcomes) {
      for (const { criterionSlug, explanation } of outcome.criteriaLinks) {
        assert.ok(files[`analysis/${file}.md`]?.includes(`criterion:${criterionSlug}: ${explanation}`));
      }
    }
  }
});

test('all exported tables escape cell pipes, backslashes, and line breaks', () => {
  const project = structuredClone(EXAMPLE_PROJECT);
  const specialText = 'North | South\r\nEast\nWest\rCentral\\|Coastal\u2028Outer\u2029Metro';
  const escapedText = 'North \\| South East West Central\\\\\\|Coastal Outer Metro';
  for (const row of project.group1.clarifications) row.definition = specialText;
  for (const row of project.group1.outOfScope) row.description = specialText;
  for (const row of project.group2.targetValues) row.payerImpact = specialText;
  for (const row of project.group3.constraints) row.source = specialText;
  for (const row of project.group3.activities) row.output = specialText;
  for (const row of [...project.group4.costs, ...project.group4.risks]) {
    for (const link of row.criteriaLinks) link.explanation = specialText;
  }
  for (const row of project.group4.criteria) row.measurementConvention = specialText;
  for (const row of project.group4.tradeOffs) row.decision = specialText;

  const files = compileAnalysisFiles(project);
  for (const [slug, , columns] of analysisSections) {
    if (!columns) continue;
    const file = files[`analysis/${slug}.md`];
    assert.ok(file, slug);
    assert.ok(file.includes(escapedText), slug);
    assertMarkdownTable(file.slice(file.indexOf('\n\n') + 2), columns);
  }
  const matrix = compileTraceabilityMatrix(project);
  assert.ok(matrix.includes(escapedText));
  assertMarkdownTable(matrix, 6);
  const tradeOffs = compileConsolidatedReport(project).split('\n\n')
    .find((block) => block.startsWith('| Cost | Risk | Decision |'));
  assert.ok(tradeOffs);
  assert.ok(tradeOffs.includes(escapedText));
  assertMarkdownTable(tradeOffs, 3);
});

test('the flowchart has four groups and draws the ordered activities and exact traceability edges', () => {
  const graph = compileMermaidGraph(EXAMPLE_PROJECT);
  const lines = graph.split('\n');
  assert.equal(lines[0], 'flowchart TD');
  const groups = [...graph.matchAll(/^  subgraph G(\d)\["Group \1 - [^"]+"\]\n([\s\S]*?)^  end$/gm)];
  assert.deepEqual(groups.map((group) => group[1]), ['1', '2', '3', '4']);
  const nodeIds = groups.flatMap((group) => (group[2] ?? '').trimEnd().split('\n').map((line) => {
    const node = /^    ([A-Za-z]\w*)\["[^"\[\]{}()<>]+"\]$/.exec(line);
    assert.ok(node, line);
    return node[1];
  }));
  assert.equal(nodeIds.length, new Set(nodeIds).size);
  const edges = lines.filter((line) => line.startsWith('  ') && line.includes(' --> ')).map((line) => line.trim());
  assert.deepEqual(edges, [
    'A1 --> A2 --> A3 --> A4',
    'A1 --> C1', 'A3 --> C1', 'C1 --> E1', 'C1 --> E2',
    'A2 --> C2', 'C2 --> E3',
    'A4 --> C3', 'C3 --> E4', 'C3 --> E2',
    'A1 --> R1', 'A3 --> R1', 'A4 --> R1', 'R1 --> E1',
    'A1 --> R2', 'A3 --> R2', 'R2 --> E2',
    'A2 --> R3', 'R3 --> E3',
    'A4 --> R4', 'R4 --> E4',
  ]);
  for (const edge of edges) {
    for (const id of edge.split(' --> ')) assert.ok(nodeIds.includes(id), edge);
  }
});

test('flowchart labels sanitize syntax characters and keep user input on one node line', () => {
  const project = createEmptyProject();
  project.group1.targetUser = '"Webshop" [stock] {item} (pack)\r\n<location>\nend';
  project.group1.targetUserGoal = '`Availability` %% #quot; & sales';
  assert.equal(compileMermaidGraph(project), [
    'flowchart TD',
    '  subgraph G1["Group 1 - Target User and Goal"]',
    '    U["User: Webshop stock item pack location end"]',
    '    Goal["Goal: Availability #37;#37; #35;quot; #38; sales"]',
    '  end',
    '  subgraph G2["Group 2 - Payer and Value"]',
    '    P["Payer:"]',
    '  end',
    '  subgraph G3["Group 3 - Constraints and Activities"]',
    '    G3Empty["No entries"]',
    '  end',
    '  subgraph G4["Group 4 - Costs, Risks and Criteria"]',
    '    G4Empty["No entries"]',
    '  end',
  ].join('\n'));
});

test('the matrix includes each criterion and only its direct cost and risk links and upstream activities', () => {
  const matrix = compileTraceabilityMatrix(EXAMPLE_PROJECT);
  const { criteria } = EXAMPLE_PROJECT.group4;
  assertMarkdownTable(matrix, 6);
  assert.deepEqual(matrix.split('\n').slice(2), [
    `| criterion:webshop-stock-freshness | P1 | ${criteria[0]?.measurementConvention} | cost:frequent-delivery-capacity | risk:stale-webshop-stock | activity:collect-retail-records, activity:publish-consumer-datasets, activity:monitor-delivery-exceptions |`,
    `| criterion:replenishment-cutoff-coverage | P1 | ${criteria[1]?.measurementConvention} | cost:frequent-delivery-capacity, cost:early-shift-coverage | risk:missing-opening-stock | activity:collect-retail-records, activity:publish-consumer-datasets, activity:monitor-delivery-exceptions |`,
    `| criterion:daily-sales-agreement | P2 | ${criteria[2]?.measurementConvention} | cost:reconciliation-effort | risk:misclassified-sales | activity:reconcile-item-location-records |`,
    `| criterion:exception-ownership-time | P3 | ${criteria[3]?.measurementConvention} | cost:early-shift-coverage | risk:unowned-delivery-exception | activity:monitor-delivery-exceptions |`,
  ]);
});

test('incomplete drafts compile with no phantom edges or activities from missing references', () => {
  const project = structuredClone(EXAMPLE_PROJECT);
  project.group3.activities = project.group3.activities.slice(0, 1);
  project.group4.criteria = project.group4.criteria.slice(0, 1);
  assert.deepEqual(compileMermaidGraph(project).match(/^  \w+ --> .*$/gm), [
    '  A1 --> C1', '  C1 --> E1', '  A1 --> R1', '  R1 --> E1', '  A1 --> R2',
  ]);
  const matrix = compileTraceabilityMatrix(project);
  assert.equal(matrix.split('\n').length, 3);
  assert.ok(matrix.endsWith(' | activity:collect-retail-records |'));
});

test('the report includes the overview, diagram, matrix, trade-offs, assumptions, and each section once in order', () => {
  const project = structuredClone(EXAMPLE_PROJECT);
  const report = compileConsolidatedReport(project);
  assert.ok(report.startsWith(`# ${project.meta.title}\n`));
  assert.ok(report.includes(project.meta.domainSummary));
  assert.ok(report.includes(project.meta.updatedAt));
  assert.ok(report.includes(['```mermaid', compileMermaidGraph(project), '```'].join('\n')));
  assert.ok(report.includes(compileTraceabilityMatrix(project)));
  for (const { costSlug, riskSlug, decision } of project.group4.tradeOffs) {
    assert.ok(report.includes(`| cost:${costSlug} | risk:${riskSlug} | ${decision} |`));
  }
  for (const assumption of project.group4.openAssumptions) {
    assert.ok(report.includes(`\n- ${assumption}\n`));
  }
  assert.deepEqual(report.match(/^## .+$/gm), [
    'Project Overview', 'Dependency Graph', 'Traceability Matrix', 'Trade-offs', 'Open Assumptions',
    ...analysisSections.map(([, title]) => title),
  ].map((title) => `## ${title}`));
  for (const file of Object.values(compileAnalysisFiles(project))) {
    assert.ok(report.includes(file), file);
  }
  assert.deepEqual(project, EXAMPLE_PROJECT);
  assert.equal(compileConsolidatedReport(project), report);
});
