import { slugify } from '../domain/slugs.ts';
import { createEmptyProject } from '../domain/types.ts';
import type { PriorityTier, RowStatus, TraceSpecProject } from '../domain/types.ts';

const storageKey = 'tracespec.project.v1';
type JsonObject = Record<string, unknown>;
type ImportResult = { ok: true; project: TraceSpecProject } | { ok: false; error: string };

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asStrings(value: unknown): string[] {
  return asList(value).filter((entry): entry is string => typeof entry === 'string');
}

function asStatus(value: unknown): RowStatus {
  return value === 'Verified' || value === 'Assumption' ? value : 'Draft';
}

function asTier(value: unknown): PriorityTier {
  return value === 'P1' || value === 'P3' ? value : 'P2';
}

function readRows<Row>(
  value: unknown,
  readRow: (row: JsonObject, id: string) => Row,
): Row[] {
  const rows = asList(value).filter(isObject);
  const reserved = new Set(rows.map(({ id }) => asText(id)));
  const seen = new Set<string>();
  let nextId = 1;

  return rows.map((row) => {
    let id = asText(row.id);
    if (!id.trim() || seen.has(id)) {
      do {
        id = `imported-${nextId++}`;
      } while (reserved.has(id));
    }
    seen.add(id);
    return readRow(row, id);
  });
}

function readOutcome(row: JsonObject, id: string) {
  return {
    id,
    status: asStatus(row.status),
    slug: asText(row.slug),
    tier: asTier(row.tier),
    whenDeficient: asText(row.whenDeficient),
    activitySlugs: asStrings(row.activitySlugs),
    criteriaLinks: asList(row.criteriaLinks).filter(isObject).map((link) => ({
      criterionSlug: asText(link.criterionSlug),
      explanation: asText(link.explanation),
    })),
  };
}

export function parseImportedProjectJson(raw: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'The file contains invalid JSON.' };
  }

  if (!isObject(parsed)) {
    return { ok: false, error: 'The JSON file must contain a project object.' };
  }
  if (parsed.schemaVersion !== 1) {
    return { ok: false, error: 'The project must have schemaVersion 1.' };
  }

  const project = createEmptyProject();
  const { meta, group1, group2, group3, group4 } = parsed;
  for (const [section, value] of Object.entries({ meta, group1, group2, group3, group4 })) {
    if (value !== undefined && !isObject(value)) {
      return { ok: false, error: `The ${section} section must be an object.` };
    }
  }

  if (isObject(meta)) {
    project.meta = {
      title: asText(meta.title),
      domainSummary: asText(meta.domainSummary),
      updatedAt: asText(meta.updatedAt),
    };
  }
  if (isObject(group1)) {
    project.group1 = {
      targetUser: asText(group1.targetUser),
      targetUserGoal: asText(group1.targetUserGoal),
      clarifications: readRows(group1.clarifications, (row, id) => ({
        id, status: asStatus(row.status), term: asText(row.term), definition: asText(row.definition),
      })),
      outOfScope: readRows(group1.outOfScope, (row, id) => ({
        id, status: asStatus(row.status), slug: asText(row.slug), description: asText(row.description),
      })),
    };
  }
  if (isObject(group2)) {
    project.group2 = {
      targetPayer: asText(group2.targetPayer),
      gatekeepers: asText(group2.gatekeepers),
      targetValues: readRows(group2.targetValues, (row, id) => ({
        id,
        status: asStatus(row.status),
        slug: asText(row.slug),
        missionCriticality: asText(row.missionCriticality),
        currentSuboptimalities: asText(row.currentSuboptimalities),
        payerImpact: asText(row.payerImpact),
        tier: asTier(row.tier),
      })),
    };
  }
  if (isObject(group3)) {
    project.group3 = {
      constraints: readRows(group3.constraints, (row, id) => ({
        id,
        slug: asText(row.slug),
        constraint: asText(row.constraint),
        userEffect: asText(row.userEffect),
        customerEffect: asText(row.customerEffect),
        source: asText(row.source),
        resistance: asTier(row.resistance),
        whenDeficient: asText(row.whenDeficient),
      })),
      activities: readRows(group3.activities, (row, id) => ({
        id,
        status: asStatus(row.status),
        slug: asText(row.slug),
        activityType: asText(row.activityType),
        output: asText(row.output),
        whenDeficient: asText(row.whenDeficient),
      })),
    };
  }
  if (isObject(group4)) {
    project.group4 = {
      criteria: readRows(group4.criteria, (row, id) => ({
        id,
        slug: asText(row.slug),
        criterion: asText(row.criterion),
        measurementConvention: asText(row.measurementConvention),
        weight: asTier(row.weight),
        whenDeficient: asText(row.whenDeficient),
      })),
      costs: readRows(group4.costs, (row, id) => ({ ...readOutcome(row, id), cost: asText(row.cost) })),
      risks: readRows(group4.risks, (row, id) => ({ ...readOutcome(row, id), adverseEvent: asText(row.adverseEvent) })),
      tradeOffs: readRows(group4.tradeOffs, (row, id) => ({
        id, costSlug: asText(row.costSlug), riskSlug: asText(row.riskSlug), decision: asText(row.decision),
      })),
      openAssumptions: asStrings(group4.openAssumptions),
    };
  }
  return { ok: true, project };
}

export function serializeProjectJson(project: TraceSpecProject): string {
  return JSON.stringify(project, null, 2);
}

export function loadStoredProject(): TraceSpecProject | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) return null;
    const result = parseImportedProjectJson(raw);
    return result.ok ? result.project : null;
  } catch {
    return null;
  }
}

export function saveStoredProject(project: TraceSpecProject): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, serializeProjectJson(project));
  } catch {
    // Storage can be full or disabled by browser settings.
  }
}

export function clearStoredProject(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Storage can be disabled by browser settings.
  }
}

export function triggerJsonDownload(project: TraceSpecProject): void {
  if (typeof window === 'undefined') return;

  const blob = new window.Blob([serializeProjectJson(project)], { type: 'application/json' });
  const url = window.URL.createObjectURL(blob);
  const anchor = window.document.createElement('a');
  anchor.href = url;
  anchor.download = `${slugify(project.meta.title) || 'tracespec-project'}.json`;
  window.document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
  }
}
