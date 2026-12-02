'use client';

import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import styles from './page.module.css';

const steps = [
  { id: 'goal-scope', title: 'Goal & Scope', empty: 'No goal or scope has been defined.' },
  { id: 'payer-value', title: 'Payer & Value', empty: 'No payer or value has been defined.' },
  { id: 'constraints-activities', title: 'Constraints & Activities', empty: 'No constraints or activities have been added.' },
  { id: 'costs-risks-criteria', title: 'Costs, Risks & Criteria', empty: 'No costs, risks, or criteria have been added.' },
  { id: 'graph-report', title: 'Graph & Report', empty: 'No graph or report has been generated.' },
] as const;

const actions = ['Example', 'Import JSON', 'Export JSON', 'Export ZIP'];

export default function Home() {
  const [activeStep, setActiveStep] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextStep: number;

    switch (event.key) {
      case 'ArrowLeft':
        nextStep = (index - 1 + steps.length) % steps.length;
        break;
      case 'ArrowRight':
        nextStep = (index + 1) % steps.length;
        break;
      case 'Home':
        nextStep = 0;
        break;
      case 'End':
        nextStep = steps.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    setActiveStep(nextStep);
    tabs.current[nextStep]?.focus();
  }

  return (
    <>
      <header className={styles.topbar}>
        <div className={styles.identity}>
          <h1>tracespec</h1>
          <span className={styles.schema} aria-label="Schema version 1">v1</span>
        </div>
        <div className={styles.actions} role="group" aria-label="File actions">
          {actions.map((action) => (
            <button type="button" key={action} disabled>{action}</button>
          ))}
        </div>
      </header>

      <div className={styles.workspace}>
        <main className={styles.main}>
          <div className={styles.tabs} role="tablist" aria-label="Specification steps">
            {steps.map((step, index) => (
              <button
                key={step.id}
                type="button"
                id={`tab-${step.id}`}
                role="tab"
                aria-selected={activeStep === index}
                aria-controls={`panel-${step.id}`}
                tabIndex={activeStep === index ? 0 : -1}
                ref={(tab) => { tabs.current[index] = tab; }}
                onClick={() => setActiveStep(index)}
                onKeyDown={(event) => handleTabKey(event, index)}
              >
                {index + 1}. {step.title}
              </button>
            ))}
          </div>

          {steps.map((step, index) => (
            <section
              key={step.id}
              id={`panel-${step.id}`}
              className={styles.panel}
              role="tabpanel"
              aria-labelledby={`tab-${step.id}`}
              tabIndex={0}
              hidden={activeStep !== index}
            >
              <h2>{step.title}</h2>
              <p className={styles.empty}>{step.empty}</p>
            </section>
          ))}
        </main>

        <aside className={styles.validation} aria-labelledby="validation-title">
          <h2 id="validation-title">Validation</h2>
          <ul className={styles.statuses}>
            <li><strong>0</strong> Errors</li>
            <li><strong>0</strong> Warnings</li>
          </ul>
        </aside>
      </div>
    </>
  );
}
