import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractItalicizedTerms, isValidKebabSlug, isVerbObjectSlug, slugify } from './slugs.ts';
import { createEmptyProject } from './types.ts';
import type { TraceSpecProject, ValidationIssue } from './types.ts';
import { validateProject } from './validator.ts';

const clarification = { id: 'term-1', status: 'Verified', term: '  booking  ', definition: 'A reserved appointment.' } as const;
const outOfScope = { id: 'scope-1', status: 'Draft', slug: 'payments', description: 'Collecting payment.' } as const;
const value = {
  id: 'value-1', status: 'Verified', slug: 'staff-time', missionCriticality: 'Keep appointments available.',
  currentSuboptimalities: 'Staff confirm reservations manually.', payerImpact: 'Less time for other duties.', tier: 'P1',
} as const;
const constraint = {
  id: 'constraint-1', slug: 'opening-hours', constraint: 'Bookings are limited to opening hours.',
  userEffect: 'Fewer available slots.', customerEffect: 'Staff can cover appointments.', source: 'Office policy.',
  resistance: 'P1', whenDeficient: 'Bookings go unattended.',
} as const;
const activity = {
  id: 'activity-1', status: 'Assumption', slug: 'confirm-booking', activityType: 'Confirmation',
  output: 'A confirmed booking.', whenDeficient: 'The customer remains uncertain.',
} as const;
const criterion = {
  id: 'criterion-1', slug: 'confirmation-time', criterion: 'Time to confirm a booking.',
  measurementConvention: 'Minutes from request to confirmation.', weight: 'P1', whenDeficient: 'Customers call for updates.',
} as const;
const cost: TraceSpecProject['group4']['costs'][number] = {
  id: 'cost-1', status: 'Verified', slug: 'staff-time', cost: 'Staff minutes spent confirming the booking.',
  activitySlugs: [activity.slug], criteriaLinks: [{ criterionSlug: criterion.slug, explanation: 'Staff time contributes to the delay.' }],
  tier: 'P1', whenDeficient: 'Appointments take longer to confirm.',
};
const risk: TraceSpecProject['group4']['risks'][number] = {
  id: 'risk-1', status: 'Draft', slug: 'missed-booking', adverseEvent: 'The booking goes unconfirmed.',
  activitySlugs: [activity.slug], criteriaLinks: [{ criterionSlug: criterion.slug, explanation: 'Delays increase the chance of a missed booking.' }],
  tier: 'P1', whenDeficient: 'Customers may miss an appointment.',
};

function validProject(): TraceSpecProject {
  const project = createEmptyProject();
  project.meta.title = 'Appointment booking';
  project.group1.targetUser = 'Customers seeking an appointment';
  project.group1.targetUserGoal = 'Confirm a *Booking* and keep the *booking* details handy.';
  project.group1.clarifications.push({ ...clarification });
  project.group1.outOfScope.push({ ...outOfScope });
  project.group2.targetPayer = 'The office';
  project.group2.targetValues.push({ ...value });
  project.group3.constraints.push({ ...constraint });
  project.group3.activities.push({ ...activity });
  project.group4.criteria.push({ ...criterion });
  project.group4.costs.push(structuredClone(cost));
  project.group4.risks.push(structuredClone(risk));
  project.group4.tradeOffs.push({ id: 'trade-1', costSlug: cost.slug, riskSlug: risk.slug, decision: 'Accept extra staff time for urgent appointments.' });
  return project;
}

function issueLocations(issues: ValidationIssue[]) {
  return issues.map(({ severity, step, fieldPath }) => [severity, step, fieldPath]);
}

test('createEmptyProject creates independent version 1 state', () => {
  const first = createEmptyProject();
  const second = createEmptyProject();
  assert.deepEqual(first, second);
  assert.equal(first.schemaVersion, 1);
  assert.deepEqual(first.meta, { title: '', domainSummary: '', updatedAt: '' });
  first.group1.clarifications.push({ ...clarification });
  first.group4.openAssumptions.push('Office hours are stable.');
  assert.deepEqual(second.group1.clarifications, []);
  assert.deepEqual(second.group4.openAssumptions, []);
});

test('slugify normalizes Swedish letters, combining marks, and separators', () => {
  assert.equal(slugify('  ÅÄÖ -- Räksmörgås / Élan 42!  '), 'aao-raksmorgas-elan-42');
  assert.equal(slugify('a\u0308_o\u0308--b'), 'a-o-b');
  assert.equal(slugify(' -- !! '), '');
});

test('slug predicates enforce kebab case and the activity segment rules', () => {
  for (const slug of ['a', '123', '1-booking', 'confirm-booking-2']) {
    assert.equal(isValidKebabSlug(slug), true, slug);
  }
  for (const slug of ['', '-a', 'a-', 'a--b', 'A-b', 'a_b', 'a b', 'a-ö', 'a-b\n']) {
    assert.equal(isValidKebabSlug(slug), false, slug);
    assert.equal(isVerbObjectSlug(slug), false, slug);
  }
  assert.equal(isVerbObjectSlug('confirm2-booking-2'), true);
  assert.equal(isVerbObjectSlug('confirm'), false);
  assert.equal(isVerbObjectSlug('2-confirm'), false);
});

test('goal terms retain the first display casing and skip bold, escaped, and empty markers', () => {
  const goal = '**Heading** and ***Nested markers*** with * Bokning * and *Återbesök*. '
    + '\\*escaped\\* then *bokning*, *  *, and *new term*.';
  assert.deepEqual(extractItalicizedTerms(goal), ['Bokning', 'Återbesök', 'new term']);
  assert.deepEqual(extractItalicizedTerms('**bold** and an unmatched *'), []);
});

test('a valid project returns no issues and validation leaves project data intact', () => {
  const project = validProject();
  const snapshot = structuredClone(project);
  assert.deepEqual(validateProject(project), []);
  assert.deepEqual(project, snapshot);
});

test('required narrative fields reject empty and whitespace-only content', () => {
  const project = createEmptyProject();
  project.meta.title = '  ';
  project.group1.targetUserGoal = '\n\t';
  assert.deepEqual(issueLocations(validateProject(project)), [
    ['error', 1, 'meta.title'],
    ['error', 1, 'group1.targetUser'],
    ['error', 1, 'group1.targetUserGoal'],
    ['error', 2, 'group2.targetPayer'],
  ]);
});

test('goal terms need exactly one matching clarification with a definition', () => {
  const project = validProject();
  project.group1.targetUserGoal = '*Booking*, *slot*, *office*, and **bold**.';
  project.group1.clarifications = [
    { ...clarification, definition: ' \t' },
    { ...clarification, id: 'duplicate', term: 'BOOKING' },
    { ...clarification, id: 'unmatched', term: 'bold' },
  ];
  const issues = validateProject(project);
  assert.deepEqual(issueLocations(issues), [
    ['error', 1, 'group1.clarifications.0.definition'],
    ['error', 1, 'group1.clarifications.1.term'],
    ['error', 1, 'group1.clarifications.2.term'],
    ['error', 1, 'group1.targetUserGoal'],
    ['error', 1, 'group1.targetUserGoal'],
  ]);
  assert.equal(new Set(issues.map(({ id }) => id)).size, issues.length);
  assert.ok(issues.some(({ message }) => message.includes('slot')));
  assert.ok(issues.some(({ message }) => message.includes('office')));
});

test('all slug collections reject invalid and duplicate slugs', () => {
  const project = validProject();
  const collections = [
    [1, 'group1.outOfScope', () => project.group1.outOfScope.push({ ...outOfScope }, { ...outOfScope, slug: 'Bad_Slug' })],
    [2, 'group2.targetValues', () => project.group2.targetValues.push({ ...value }, { ...value, slug: 'Bad_Slug' })],
    [3, 'group3.constraints', () => project.group3.constraints.push({ ...constraint }, { ...constraint, slug: 'Bad_Slug' })],
    [3, 'group3.activities', () => project.group3.activities.push({ ...activity }, { ...activity, slug: 'Bad_Slug' })],
    [4, 'group4.criteria', () => project.group4.criteria.push({ ...criterion }, { ...criterion, slug: 'Bad_Slug' })],
    [4, 'group4.costs', () => project.group4.costs.push({ ...cost }, { ...cost, slug: 'Bad_Slug' })],
    [4, 'group4.risks', () => project.group4.risks.push({ ...risk }, { ...risk, slug: 'Bad_Slug' })],
  ] as const;
  for (const [, , addRows] of collections) {
    addRows();
  }
  const errors = validateProject(project).filter(({ severity }) => severity === 'error');
  assert.deepEqual(issueLocations(errors), collections.flatMap(([step, path]) => [
    ['error', step, `${path}.1.slug`],
    ['error', step, `${path}.2.slug`],
  ]));
});

test('activity rows need a verb-object slug even when the slug is valid kebab case', () => {
  const project = validProject();
  project.group3.activities.push({ ...activity, slug: 'confirm' }, { ...activity, slug: '2-booking' });
  const errors = validateProject(project).filter(({ severity }) => severity === 'error');
  assert.deepEqual(issueLocations(errors), [
    ['error', 3, 'group3.activities.1.slug'],
    ['error', 3, 'group3.activities.2.slug'],
  ]);
});

test('costs and risks reject all listed leading goal verbs', () => {
  for (const verb of ['Minimera', 'Minimize', 'Minska', 'Reduce', 'Undvika', 'Avoid', 'Säkerställa', 'Ensure']) {
    const project = validProject();
    project.group4.costs = [{ ...cost, cost: `  ${verb.toUpperCase()} time spent.` }];
    project.group4.risks = [{ ...risk, adverseEvent: `${verb}: a missed booking.` }];
    assert.deepEqual(issueLocations(validateProject(project)), [
      ['error', 4, 'group4.costs.0.cost'],
      ['error', 4, 'group4.risks.0.adverseEvent'],
    ], verb);
  }
  const project = validProject();
  project.group4.costs = [{ ...cost, cost: 'Reduced staffing during confirmation.' }];
  project.group4.risks = [{ ...risk, adverseEvent: 'Staff fail to ensure that the booking is confirmed.' }];
  assert.deepEqual(validateProject(project), []);
});

test('each cost and risk needs an activity and at least one explained criterion link', () => {
  const project = validProject();
  project.group4.costs.push({ ...cost, slug: 'extra-cost', activitySlugs: [], criteriaLinks: [] });
  project.group4.risks.push({ ...risk, slug: 'extra-risk', activitySlugs: [], criteriaLinks: [
    { criterionSlug: criterion.slug, explanation: '  ' },
  ] });
  assert.deepEqual(issueLocations(validateProject(project)), [
    ['error', 4, 'group4.costs.1.activitySlugs'],
    ['error', 4, 'group4.costs.1.criteriaLinks'],
    ['error', 4, 'group4.risks.1.activitySlugs'],
    ['error', 4, 'group4.risks.1.criteriaLinks'],
  ]);
  project.group4.costs.pop();
  project.group4.risks.pop();
  project.group4.risks = [{ ...risk, criteriaLinks: [
    { criterionSlug: criterion.slug, explanation: '' },
    ...risk.criteriaLinks,
  ] }];
  assert.deepEqual(validateProject(project), []);
});

test('every activity, criterion, cost, and risk reference must resolve', () => {
  const project = validProject();
  for (const row of [...project.group4.costs, ...project.group4.risks]) {
    row.activitySlugs.push('missing-activity');
    row.criteriaLinks.push({ criterionSlug: 'missing-criterion', explanation: 'A link to a removed criterion.' });
  }
  project.group4.tradeOffs.push({ id: 'trade-2', costSlug: 'missing-cost', riskSlug: 'missing-risk', decision: '' });
  assert.deepEqual(issueLocations(validateProject(project)), [
    ['error', 4, 'group4.costs.0.activitySlugs.1'],
    ['error', 4, 'group4.costs.0.criteriaLinks.1.criterionSlug'],
    ['error', 4, 'group4.risks.0.activitySlugs.1'],
    ['error', 4, 'group4.risks.0.criteriaLinks.1.criterionSlug'],
    ['error', 4, 'group4.tradeOffs.1.costSlug'],
    ['error', 4, 'group4.tradeOffs.1.riskSlug'],
  ]);
});

test('solution leakage warns for each listed name in group 1 through group 3 text', () => {
  for (const technology of ['REST', 'GraphQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Kafka', 'Redis', 'React', 'Next.js', 'AWS', 'Azure', 'GCP', 'Kubernetes', 'Docker']) {
    const project = validProject();
    project.group1.targetUser = `Staff using ${technology.toLowerCase()}.`;
    project.group2.gatekeepers = `(${technology}) operators`;
    project.group3.activities = [{ ...activity, output: `A ${technology} output.` }];
    assert.deepEqual(issueLocations(validateProject(project)), [
      ['warning', 1, 'group1.targetUser'],
      ['warning', 2, 'group2.gatekeepers'],
      ['warning', 3, 'group3.activities.0.output'],
    ], technology);
  }
  const project = validProject();
  project.group1.targetUser = 'Restaurant staff who need to reactivate bookings.';
  project.group2.gatekeepers = 'People who weigh flaws in the workflow.';
  project.group3.activities = [{ ...activity, output: 'A note for the nextXjs queue.' }];
  project.group4.openAssumptions = ['React and Docker are available.'];
  assert.deepEqual(validateProject(project), []);
});

test('orphan warnings use references from both costs and risks', () => {
  const project = validProject();
  project.group3.activities.push({ ...activity, slug: 'notify-customer' }, { ...activity, slug: 'verify-details' });
  project.group4.criteria.push({ ...criterion, slug: 'delivery-time' }, { ...criterion, slug: 'booking-accuracy', weight: 'P2' });
  project.group4.risks = [{ ...risk, activitySlugs: ['notify-customer'], criteriaLinks: [
    { criterionSlug: 'delivery-time', explanation: 'Customers need time to prepare.' },
  ] }];
  assert.deepEqual(issueLocations(validateProject(project)), [
    ['warning', 3, 'group3.activities.2.slug'],
    ['warning', 4, 'group4.criteria.2.slug'],
  ]);
});

test('all five prioritized collections warn at three P1 rows and stop warning with mixed priorities', () => {
  const project = validProject();
  for (const index of [2, 3]) {
    project.group2.targetValues.push({ ...value, slug: `value-${index}` });
    project.group3.constraints.push({ ...constraint, slug: `constraint-${index}` });
    project.group4.criteria.push({ ...criterion, slug: `criterion-${index}` });
    project.group4.costs.push({ ...cost, slug: `cost-${index}`, criteriaLinks: [
      { criterionSlug: `criterion-${index}`, explanation: 'Staff time contributes to the delay.' },
    ] });
    project.group4.risks.push({ ...risk, slug: `risk-${index}` });
    assert.deepEqual(issueLocations(validateProject(project)), index === 2 ? [] : [
      ['warning', 2, 'group2.targetValues'],
      ['warning', 3, 'group3.constraints'],
      ['warning', 4, 'group4.criteria'],
      ['warning', 4, 'group4.costs'],
      ['warning', 4, 'group4.risks'],
    ]);
  }
  project.group2.targetValues.splice(2, 1, { ...value, slug: 'value-3', tier: 'P2' });
  project.group3.constraints.splice(2, 1, { ...constraint, slug: 'constraint-3', resistance: 'P3' });
  project.group4.criteria.splice(2, 1, { ...criterion, slug: 'criterion-3', weight: 'P2' });
  project.group4.costs.splice(2, 1, { ...cost, slug: 'cost-3', tier: 'P3', criteriaLinks: [
    { criterionSlug: 'criterion-3', explanation: 'Staff time contributes to the delay.' },
  ] });
  project.group4.risks.splice(2, 1, { ...risk, slug: 'risk-3', tier: 'P2' });
  assert.deepEqual(validateProject(project), []);
});
