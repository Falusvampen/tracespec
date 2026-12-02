'use client';

import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Topbar } from '../components/Topbar';
import { ValidationSidebar } from '../components/ValidationSidebar';
import { Step1GoalScope } from '../components/steps/Step1GoalScope';
import { Step2PayerValue } from '../components/steps/Step2PayerValue';
import { Step3ConstraintsActivities } from '../components/steps/Step3ConstraintsActivities';
import { Step4CostsRisksCriteria } from '../components/steps/Step4CostsRisksCriteria';
import { Step5ReportPreview } from '../components/steps/Step5ReportPreview';
import { EXAMPLE_PROJECT } from '../domain/example-project';
import type { TraceSpecProject, WorkspaceStep } from '../domain/types';
import { loadStoredProject, saveStoredProject } from '../state/storage';
import styles from './page.module.css';

const steps = [
  { number: 1, id: 'goal-scope', title: 'Goal & Scope' },
  { number: 2, id: 'payer-value', title: 'Payer & Value' },
  { number: 3, id: 'constraints-activities', title: 'Constraints & Activities' },
  { number: 4, id: 'costs-risks-criteria', title: 'Costs, Risks & Criteria' },
  { number: 5, id: 'report-preview', title: 'Report Preview' },
] as const;

export default function Home() {
  const [project, setProject] = useState(EXAMPLE_PROJECT);
  const [loaded, setLoaded] = useState(false);
  const [projectRevision, setProjectRevision] = useState(0);
  const [activeStep, setActiveStep] = useState<WorkspaceStep>(1);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const stored = loadStoredProject();
    if (stored) setProject(stored);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveStoredProject(project);
  }, [loaded, project]);

  function updateSection<Section extends 'meta' | 'group1' | 'group2' | 'group3' | 'group4'>(
    section: Section,
    value: TraceSpecProject[Section],
  ) {
    const updatedAt = new Date().toISOString();
    setProject((current) => {
      const next = { ...current, [section]: value };
      return { ...next, meta: { ...next.meta, updatedAt } };
    });
  }

  function replaceProject(next: TraceSpecProject) {
    setProject(next);
    setProjectRevision((revision) => revision + 1);
    setActiveStep(1);
  }

  function navigateTo(step: WorkspaceStep) {
    setActiveStep(step);
    tabs.current[step - 1]?.focus();
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowLeft':
        nextIndex = (index - 1 + steps.length) % steps.length;
        break;
      case 'ArrowDown':
      case 'ArrowRight':
        nextIndex = (index + 1) % steps.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = steps.length - 1;
        break;
      default:
        return;
    }
    const next = steps[nextIndex];
    if (!next) return;
    event.preventDefault();
    navigateTo(next.number);
  }

  return (
    <>
      <Topbar project={project} onMetaChange={(meta) => updateSection('meta', meta)} onReplace={replaceProject} />
      <div className={styles.workspace}>
        <div className={styles.tabs} role="tablist" aria-label="Specification steps">
          {steps.map((step, index) => (
            <button key={step.id} type="button" id={`tab-${step.id}`} role="tab"
              aria-selected={activeStep === step.number} aria-controls={`panel-${step.id}`}
              tabIndex={activeStep === step.number ? 0 : -1}
              ref={(tab) => { tabs.current[index] = tab; }}
              onClick={() => setActiveStep(step.number)} onKeyDown={(event) => handleTabKey(event, index)}>
              <span className={styles.stepNumber}>{step.number}</span>
              <span>{step.title}</span>
            </button>
          ))}
        </div>

        <main className={styles.main} key={projectRevision}>
          {steps.map((step) => (
            <section key={step.id} id={`panel-${step.id}`} role="tabpanel"
              aria-labelledby={`tab-${step.id}`} tabIndex={0} hidden={activeStep !== step.number}
              className={styles.panel}>
              <h2>{step.title}</h2>
              {step.number === 1 && <Step1GoalScope group={project.group1} onChange={(group) => updateSection('group1', group)} />}
              {step.number === 2 && <Step2PayerValue group={project.group2} onChange={(group) => updateSection('group2', group)} />}
              {step.number === 3 && <Step3ConstraintsActivities group={project.group3} onChange={(group) => updateSection('group3', group)} />}
              {step.number === 4 && <Step4CostsRisksCriteria group={project.group4} activities={project.group3.activities}
                onChange={(group) => updateSection('group4', group)} />}
              {step.number === 5 && activeStep === 5 && <Step5ReportPreview project={project} />}
            </section>
          ))}
        </main>

        <ValidationSidebar project={project} onNavigate={navigateTo} />
      </div>
    </>
  );
}
