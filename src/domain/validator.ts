import { extractItalicizedTerms, isValidKebabSlug, isVerbObjectSlug } from './slugs.ts';
import type { TraceSpecProject, ValidationIssue, ValidationSeverity, WorkspaceStep } from './types.ts';

const actionVerb = /^(?:Minimera|Minimize|Minska|Reduce|Undvika|Avoid|Säkerställa|Ensure)(?![\p{L}\p{N}_])/iu;
const implementationName = /(?<![\p{L}\p{N}])(?:REST|GraphQL|PostgreSQL|MySQL|MongoDB|Kafka|Redis|React|Next\.js|AWS|Azure|GCP|Kubernetes|Docker)(?![\p{L}\p{N}])/iu;

function normalizedTerm(term: string): string {
  return term.trim().toLowerCase();
}

export function validateProject(project: TraceSpecProject): ValidationIssue[] {
  const { meta, group1, group2, group3, group4 } = project;
  const issues: ValidationIssue[] = [];

  function addIssue(
    rule: string,
    step: WorkspaceStep,
    fieldPath: string,
    message: string,
    severity: ValidationSeverity = 'error',
    occurrence?: number,
  ) {
    const id = `${rule}:${fieldPath}${occurrence === undefined ? '' : `:${occurrence}`}`;
    issues.push({ id, severity, step, fieldPath, message });
  }

  const requiredFields = [
    [1, 'meta.title', meta.title, 'Enter a project title.'],
    [1, 'group1.targetUser', group1.targetUser, 'Identify the target user.'],
    [1, 'group1.targetUserGoal', group1.targetUserGoal, 'Describe the target user goal.'],
    [2, 'group2.targetPayer', group2.targetPayer, 'Identify the target payer.'],
  ] as const;
  for (const [step, path, value, message] of requiredFields) {
    if (!value.trim()) {
      addIssue('required', step, path, message);
    }
  }

  const goalTerms = extractItalicizedTerms(group1.targetUserGoal);
  const goalTermKeys = new Set(goalTerms.map(normalizedTerm));
  const clarifiedTerms = new Set<string>();
  group1.clarifications.forEach(({ term, definition }, index) => {
    const path = `group1.clarifications.${index}`;
    const key = normalizedTerm(term);
    if (!goalTermKeys.has(key)) {
      addIssue('unmatched-clarification', 1, `${path}.term`, 'Use a term italicized in the target user goal.');
    } else if (clarifiedTerms.has(key)) {
      addIssue('duplicate-clarification', 1, `${path}.term`, `Keep only one clarification for “${term.trim()}”.`);
    }
    clarifiedTerms.add(key);
    if (!definition.trim()) {
      addIssue('required', 1, `${path}.definition`, 'Enter a definition for this term.');
    }
  });
  goalTerms.forEach((term, index) => {
    if (!clarifiedTerms.has(normalizedTerm(term))) {
      addIssue('missing-clarification', 1, 'group1.targetUserGoal', `Add a clarification for “${term}”.`, 'error', index);
    }
  });

  const slugCollections = [
    [1, 'group1.outOfScope', group1.outOfScope],
    [2, 'group2.targetValues', group2.targetValues],
    [3, 'group3.constraints', group3.constraints],
    [3, 'group3.activities', group3.activities],
    [4, 'group4.criteria', group4.criteria],
    [4, 'group4.costs', group4.costs],
    [4, 'group4.risks', group4.risks],
  ] as const;
  for (const [step, path, rows] of slugCollections) {
    const seen = new Set<string>();
    rows.forEach(({ slug }, index) => {
      const field = `${path}.${index}.slug`;
      if (!isValidKebabSlug(slug)) {
        addIssue('invalid-slug', step, field, 'Use lowercase letters, digits, and single hyphens between segments.');
      } else if (path === 'group3.activities' && !isVerbObjectSlug(slug)) {
        addIssue('invalid-activity-slug', step, field, 'Use a verb-object slug starting with a letter, such as “confirm-booking”.');
      }
      if (seen.has(slug)) {
        addIssue('duplicate-slug', step, field, `Use a unique slug within this collection. “${slug}” is already used.`);
      }
      seen.add(slug);
    });
  }

  const activitySlugs = new Set(group3.activities.map(({ slug }) => slug));
  const criterionSlugs = new Set(group4.criteria.map(({ slug }) => slug));
  const costSlugs = new Set(group4.costs.map(({ slug }) => slug));
  const riskSlugs = new Set(group4.risks.map(({ slug }) => slug));
  const referencedActivities = new Set<string>();
  const referencedCriteria = new Set<string>();

  const outcomes = [
    ['costs', 'cost', group4.costs],
    ['risks', 'adverseEvent', group4.risks],
  ] as const;
  for (const [collection, textField, rows] of outcomes) {
    rows.forEach((row, index) => {
      const path = `group4.${collection}.${index}`;
      const description = 'cost' in row ? row.cost : row.adverseEvent;
      if (actionVerb.test(description.trimStart())) {
        addIssue('odi-phrasing', 4, `${path}.${textField}`, 'Describe the cost or adverse event without starting with a goal verb.');
      }
      if (row.activitySlugs.length === 0) {
        addIssue('missing-activity', 4, `${path}.activitySlugs`, 'Link at least one activity.');
      }
      row.activitySlugs.forEach((slug, linkIndex) => {
        referencedActivities.add(slug);
        if (!activitySlugs.has(slug)) {
          addIssue('unknown-activity', 4, `${path}.activitySlugs.${linkIndex}`, `Activity “${slug}” does not exist.`);
        }
      });
      if (!row.criteriaLinks.some(({ explanation }) => explanation.trim())) {
        addIssue('missing-explained-criterion', 4, `${path}.criteriaLinks`, 'Link at least one criterion and explain the link.');
      }
      row.criteriaLinks.forEach(({ criterionSlug }, linkIndex) => {
        referencedCriteria.add(criterionSlug);
        if (!criterionSlugs.has(criterionSlug)) {
          addIssue('unknown-criterion', 4, `${path}.criteriaLinks.${linkIndex}.criterionSlug`, `Criterion “${criterionSlug}” does not exist.`);
        }
      });
    });
  }

  group4.tradeOffs.forEach(({ costSlug, riskSlug }, index) => {
    const path = `group4.tradeOffs.${index}`;
    if (!costSlugs.has(costSlug)) {
      addIssue('unknown-cost', 4, `${path}.costSlug`, `Cost “${costSlug}” does not exist.`);
    }
    if (!riskSlugs.has(riskSlug)) {
      addIssue('unknown-risk', 4, `${path}.riskSlug`, `Risk “${riskSlug}” does not exist.`);
    }
  });

  function checkImplementationNames(value: unknown, step: WorkspaceStep, path: string) {
    if (typeof value === 'string') {
      const match = implementationName.exec(value);
      if (match) {
        addIssue('solution-leakage', step, path, `“${match[0]}” names an implementation. Describe the need in solution-agnostic terms.`, 'warning');
      }
    } else if (value !== null && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        checkImplementationNames(child, step, `${path}.${key}`);
      }
    }
  }

  checkImplementationNames(group1, 1, 'group1');
  checkImplementationNames(group2, 2, 'group2');
  checkImplementationNames(group3, 3, 'group3');

  group3.activities.forEach(({ slug }, index) => {
    if (!referencedActivities.has(slug)) {
      addIssue('orphan-activity', 3, `group3.activities.${index}.slug`, 'No cost or risk references this activity.', 'warning');
    }
  });
  group4.criteria.forEach(({ slug }, index) => {
    if (!referencedCriteria.has(slug)) {
      addIssue('orphan-criterion', 4, `group4.criteria.${index}.slug`, 'No cost or risk references this criterion.', 'warning');
    }
  });

  const prioritizedCollections = [
    [2, 'group2.targetValues', group2.targetValues.map(({ tier }) => tier)],
    [3, 'group3.constraints', group3.constraints.map(({ resistance }) => resistance)],
    [4, 'group4.criteria', group4.criteria.map(({ weight }) => weight)],
    [4, 'group4.costs', group4.costs.map(({ tier }) => tier)],
    [4, 'group4.risks', group4.risks.map(({ tier }) => tier)],
  ] as const;
  for (const [step, path, tiers] of prioritizedCollections) {
    if (tiers.length >= 3 && tiers.every((tier) => tier === 'P1')) {
      addIssue('all-p1', step, path, 'Every row is marked P1. Review their relative priorities.', 'warning');
    }
  }

  return issues;
}
