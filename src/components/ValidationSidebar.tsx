import { useMemo } from 'react';
import type { TraceSpecProject, WorkspaceStep } from '../domain/types';
import { validateProject } from '../domain/validator';
import styles from './ValidationSidebar.module.css';

export function ValidationSidebar({ project, onNavigate }: {
  project: TraceSpecProject;
  onNavigate: (step: WorkspaceStep) => void;
}) {
  const issues = useMemo(() => validateProject(project), [project]);
  const errors = issues.filter((issue) => issue.severity === 'error');
  const warnings = issues.filter((issue) => issue.severity === 'warning');
  const groups = [
    { title: 'Errors', issues: errors, style: styles.error },
    { title: 'Warnings', issues: warnings, style: styles.warning },
  ];

  return (
    <aside className={styles.sidebar} aria-labelledby="validation-title">
      <h2 id="validation-title">Validation</h2>
      <ul className={styles.totals} aria-live="polite">
        {groups.map((group) => (
          <li className={group.style} key={group.title}><strong>{group.issues.length}</strong> {group.title}</li>
        ))}
      </ul>
      {issues.length === 0 && <p className={styles.success}>No validation issues.</p>}
      {groups.filter((group) => group.issues.length > 0).map((group) => (
        <section className={styles.group} key={group.title}>
          <h3>{group.title}</h3>
          <ul>
            {group.issues.map((issue) => (
              <li key={issue.id}>
                <button type="button" onClick={() => onNavigate(issue.step)}>
                  <span className={group.style}>Step {issue.step}</span>
                  <code>{issue.fieldPath}</code>
                  <span>{issue.message}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </aside>
  );
}
