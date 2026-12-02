export type PriorityTier = 'P1' | 'P2' | 'P3';
export type RowStatus = 'Verified' | 'Draft' | 'Assumption';
export type ValidationSeverity = 'error' | 'warning';
export type WorkspaceStep = 1 | 2 | 3 | 4 | 5;

export interface ValidationIssue {
  id: string;
  severity: ValidationSeverity;
  step: WorkspaceStep;
  fieldPath: string;
  message: string;
}

interface OutcomeLinks {
  activitySlugs: string[];
  criteriaLinks: Array<{ criterionSlug: string; explanation: string }>;
}

export interface TraceSpecProject {
  schemaVersion: 1;
  meta: { title: string; domainSummary: string; updatedAt: string };
  group1: {
    targetUser: string;
    targetUserGoal: string;
    clarifications: Array<{ id: string; status: RowStatus; term: string; definition: string }>;
    outOfScope: Array<{ id: string; status: RowStatus; slug: string; description: string }>;
  };
  group2: {
    targetPayer: string;
    gatekeepers: string;
    targetValues: Array<{
      id: string;
      status: RowStatus;
      slug: string;
      missionCriticality: string;
      currentSuboptimalities: string;
      payerImpact: string;
      tier: PriorityTier;
    }>;
  };
  group3: {
    constraints: Array<{
      id: string;
      slug: string;
      constraint: string;
      userEffect: string;
      customerEffect: string;
      source: string;
      resistance: PriorityTier;
      whenDeficient: string;
    }>;
    activities: Array<{
      id: string;
      status: RowStatus;
      slug: string;
      activityType: string;
      output: string;
      whenDeficient: string;
    }>;
  };
  group4: {
    criteria: Array<{
      id: string;
      slug: string;
      criterion: string;
      measurementConvention: string;
      weight: PriorityTier;
      whenDeficient: string;
    }>;
    costs: Array<OutcomeLinks & {
      id: string;
      status: RowStatus;
      slug: string;
      cost: string;
      tier: PriorityTier;
      whenDeficient: string;
    }>;
    risks: Array<OutcomeLinks & {
      id: string;
      status: RowStatus;
      slug: string;
      adverseEvent: string;
      tier: PriorityTier;
      whenDeficient: string;
    }>;
    tradeOffs: Array<{ id: string; costSlug: string; riskSlug: string; decision: string }>;
    openAssumptions: string[];
  };
}

export function createEmptyProject(): TraceSpecProject {
  return {
    schemaVersion: 1,
    meta: { title: '', domainSummary: '', updatedAt: '' },
    group1: { targetUser: '', targetUserGoal: '', clarifications: [], outOfScope: [] },
    group2: { targetPayer: '', gatekeepers: '', targetValues: [] },
    group3: { constraints: [], activities: [] },
    group4: { criteria: [], costs: [], risks: [], tradeOffs: [], openAssumptions: [] },
  };
}
