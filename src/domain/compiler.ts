import type { TraceSpecProject } from './types.ts';

type AnalysisSection = [slug: string, title: string, body: string];
type Outcome = TraceSpecProject['group4']['costs' | 'risks'][number];

function singleLine(text: string): string {
  return text.replace(/\r\n|[\r\n\u2028\u2029]/g, ' ');
}

function markdownTable(columns: string[], rows: string[][]): string {
  const formatRow = (cells: string[]) => {
    const escaped = cells.map((cell) => singleLine(cell).replace(/\\/g, '\\\\').replace(/\|/g, '\\|'));
    return `| ${escaped.join(' | ')} |`;
  };
  return [formatRow(columns), formatRow(columns.map(() => '---')), ...rows.map(formatRow)].join('\n');
}

function references(kind: string, slugs: string[]): string {
  return slugs.map((slug) => `${kind}:${slug}`).join(', ');
}

function outcomeLinks({ activitySlugs, criteriaLinks }: Outcome): [string, string] {
  return [
    references('activity', activitySlugs),
    criteriaLinks.map(({ criterionSlug, explanation }) => `criterion:${criterionSlug}: ${explanation}`).join('; '),
  ];
}

function compileAnalysisSections({ group1, group2, group3, group4 }: TraceSpecProject): AnalysisSection[] {
  return [
    ['target-user-goal', 'Target User Goal', group1.targetUserGoal],
    ['target-user-goal-clarifications', 'Target User Goal Clarifications', markdownTable(
      ['Term', 'Definition', 'Status'],
      group1.clarifications.map(({ term, definition, status }) => [term, definition, status]),
    )],
    ['target-user', 'Target User', group1.targetUser],
    ['target-user-goal-out-of-scope', 'Target User Goal Out of Scope', markdownTable(
      ['Slug', 'Description', 'Status'],
      group1.outOfScope.map(({ slug, description, status }) => [slug, description, status]),
    )],
    ['target-payer', 'Target Payer', [group2.targetPayer, `**Gatekeepers**\n\n${group2.gatekeepers}`].join('\n\n')],
    ['target-value', 'Target Value', markdownTable(
      ['Slug', 'Mission Criticality', 'Current Suboptimalities', 'Payer Impact', 'Tier', 'Status'],
      group2.targetValues.map(({ slug, missionCriticality, currentSuboptimalities, payerImpact, tier, status }) =>
        [slug, missionCriticality, currentSuboptimalities, payerImpact, tier, status]),
    )],
    ['constraints', 'Constraints', markdownTable(
      ['Slug', 'Constraint', 'User Effect', 'Customer Effect', 'Source', 'Resistance', 'When Deficient'],
      group3.constraints.map(({ slug, constraint, userEffect, customerEffect, source, resistance, whenDeficient }) =>
        [slug, constraint, userEffect, customerEffect, source, resistance, whenDeficient]),
    )],
    ['inevitable-activities', 'Inevitable Activities', markdownTable(
      ['Activity', 'Activity Type', 'Output', 'When Deficient', 'Status'],
      group3.activities.map(({ slug, activityType, output, whenDeficient, status }) =>
        [`activity:${slug}`, activityType, output, whenDeficient, status]),
    )],
    ['costs', 'Costs', markdownTable(
      ['Cost', 'Description', 'Tier', 'When Deficient', 'Activities', 'Criterion Links and Explanations', 'Status'],
      group4.costs.map((row) =>
        [`cost:${row.slug}`, row.cost, row.tier, row.whenDeficient, ...outcomeLinks(row), row.status]),
    )],
    ['risks', 'Risks', markdownTable(
      ['Risk', 'Adverse Event', 'Tier', 'When Deficient', 'Activities', 'Criterion Links and Explanations', 'Status'],
      group4.risks.map((row) =>
        [`risk:${row.slug}`, row.adverseEvent, row.tier, row.whenDeficient, ...outcomeLinks(row), row.status]),
    )],
    ['customer-evaluation-criteria', 'Customer Evaluation Criteria', markdownTable(
      ['Criterion', 'Description', 'Measurement Convention', 'Weight', 'When Deficient'],
      group4.criteria.map(({ slug, criterion, measurementConvention, weight, whenDeficient }) =>
        [`criterion:${slug}`, criterion, measurementConvention, weight, whenDeficient]),
    )],
  ];
}

function markdownSection(title: string, body: string): string {
  return `## ${title}\n\n${body.trim()}`.trimEnd();
}

export function compileAnalysisFiles(project: TraceSpecProject): Record<string, string> {
  return Object.fromEntries(compileAnalysisSections(project).map(([slug, title, body]) =>
    [`analysis/${slug}.md`, `${markdownSection(title, body)}\n`]));
}

function mermaidNode(id: string, label: string): string {
  const safeLabel = label.replace(/["`\[\]{}()<>\\]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/[&#%]/g, (character) => `#${character.charCodeAt(0)};`);
  return `    ${id}["${safeLabel || id}"]`;
}

function mermaidGroup(number: number, title: string, nodes: string[]): string[] {
  return [
    `  subgraph G${number}["Group ${number} - ${title}"]`,
    ...(nodes.length ? nodes : [mermaidNode(`G${number}Empty`, 'No entries')]),
    '  end',
  ];
}

function graphNodes<Row extends { slug: string }>(rows: Row[], prefix: string, label: (row: Row) => string) {
  return rows.map((row, index) => {
    const id = `${prefix}${index + 1}`;
    return { id, row, line: mermaidNode(id, label(row)) };
  });
}

export function compileMermaidGraph({ group1, group2, group3, group4 }: TraceSpecProject): string {
  const { activities, constraints } = group3;
  const { costs, risks, criteria } = group4;
  const activityNodes = graphNodes(activities, 'A', ({ slug, output }) => `Activity: ${slug} - ${output}`);
  const costNodes = graphNodes(costs, 'C', ({ slug, cost }) => `Cost: ${slug} - ${cost}`);
  const riskNodes = graphNodes(risks, 'R', ({ slug, adverseEvent }) => `Risk: ${slug} - ${adverseEvent}`);
  const criterionNodes = graphNodes(criteria, 'E', ({ slug, criterion }) => `Criterion: ${slug} - ${criterion}`);
  const activityIdBySlug = new Map(activityNodes.map(({ row, id }) => [row.slug, id]));
  const criterionIdBySlug = new Map(criterionNodes.map(({ row, id }) => [row.slug, id]));
  const edges = new Set<string>();

  for (const { id, row } of [...costNodes, ...riskNodes]) {
    for (const slug of row.activitySlugs) {
      const activityId = activityIdBySlug.get(slug);
      if (activityId) edges.add(`  ${activityId} --> ${id}`);
    }
    for (const { criterionSlug } of row.criteriaLinks) {
      const criterionId = criterionIdBySlug.get(criterionSlug);
      if (criterionId) edges.add(`  ${id} --> ${criterionId}`);
    }
  }

  return [
    'flowchart TD',
    ...mermaidGroup(1, 'Target User and Goal', [
      mermaidNode('U', `User: ${group1.targetUser}`),
      mermaidNode('Goal', `Goal: ${group1.targetUserGoal}`),
    ]),
    ...mermaidGroup(2, 'Payer and Value', [
      mermaidNode('P', `Payer: ${group2.targetPayer}`),
      ...group2.targetValues.map(({ slug, missionCriticality }, index) =>
        mermaidNode(`V${index + 1}`, `Value: ${slug} - ${missionCriticality}`)),
    ]),
    ...mermaidGroup(3, 'Constraints and Activities', [
      ...constraints.map(({ constraint }, index) => mermaidNode(`K${index + 1}`, `Constraint: ${constraint}`)),
      ...activityNodes.map(({ line }) => line),
    ]),
    ...mermaidGroup(4, 'Costs, Risks and Criteria', [
      ...[...costNodes, ...riskNodes, ...criterionNodes].map(({ line }) => line),
    ]),
    ...(activityNodes.length > 1 ? [`  ${activityNodes.map(({ id }) => id).join(' --> ')}`] : []),
    ...edges,
  ].join('\n');
}

export function compileTraceabilityMatrix({ group3, group4 }: TraceSpecProject): string {
  const { criteria, costs, risks } = group4;
  return markdownTable(
    ['Criterion', 'Weight', 'Measurement Convention', 'Influencing Costs', 'Influencing Risks', 'Linked Activities'],
    criteria.map(({ slug, weight, measurementConvention }) => {
      const linksCriterion = (row: Outcome) => row.criteriaLinks.some(({ criterionSlug }) => criterionSlug === slug);
      const linkedCosts = costs.filter(linksCriterion);
      const linkedRisks = risks.filter(linksCriterion);
      const upstreamSlugs = new Set([...linkedCosts, ...linkedRisks].flatMap(({ activitySlugs }) => activitySlugs));
      const linkedActivities = group3.activities.filter((activity) => upstreamSlugs.has(activity.slug));

      return [
        `criterion:${slug}`,
        weight,
        measurementConvention,
        references('cost', linkedCosts.map((cost) => cost.slug)),
        references('risk', linkedRisks.map((risk) => risk.slug)),
        references('activity', linkedActivities.map((activity) => activity.slug)),
      ];
    }),
  );
}

export function compileConsolidatedReport(project: TraceSpecProject): string {
  const { meta, group4 } = project;
  const lastUpdated = meta.updatedAt.trim() ? `**Last updated** ${singleLine(meta.updatedAt).trim()}` : '';
  const overview = [meta.domainSummary, lastUpdated].filter(Boolean).join('\n\n');
  const tradeOffs = markdownTable(
    ['Cost', 'Risk', 'Decision'],
    group4.tradeOffs.map(({ costSlug, riskSlug, decision }) => [`cost:${costSlug}`, `risk:${riskSlug}`, decision]),
  );
  const assumptions = group4.openAssumptions.map((assumption) => `- ${singleLine(assumption).trim()}`).join('\n');

  return [
    `# ${singleLine(meta.title).trim() || 'Untitled Project'}`,
    markdownSection('Project Overview', overview),
    markdownSection('Dependency Graph', ['```mermaid', compileMermaidGraph(project), '```'].join('\n')),
    markdownSection('Traceability Matrix', compileTraceabilityMatrix(project)),
    markdownSection('Trade-offs', tradeOffs),
    markdownSection('Open Assumptions', assumptions),
    ...compileAnalysisSections(project).map(([, title, body]) => markdownSection(title, body)),
  ].join('\n\n') + '\n';
}
