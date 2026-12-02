import { useRef, useState } from 'react';
import { EXAMPLE_PROJECT } from '../domain/example-project';
import { createEmptyProject } from '../domain/types';
import type { TraceSpecProject } from '../domain/types';
import { parseImportedProjectJson, triggerJsonDownload } from '../state/storage';
import { TextField } from './steps/EditorFields';
import styles from './Topbar.module.css';

export function Topbar({ project, onMetaChange, onReplace }: {
  project: TraceSpecProject;
  onMetaChange: (meta: TraceSpecProject['meta']) => void;
  onReplace: (project: TraceSpecProject) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const importRequest = useRef(0);
  const [error, setError] = useState('');

  function replaceProject(next: TraceSpecProject) {
    importRequest.current += 1;
    setError('');
    onReplace(next);
  }

  async function importProject(file: File) {
    const request = ++importRequest.current;
    setError('');
    try {
      const result = parseImportedProjectJson(await file.text());
      if (request !== importRequest.current) return;
      if (result.ok) replaceProject(result.project);
      else setError(result.error);
    } catch {
      if (request === importRequest.current) setError('The selected file could not be read.');
    }
  }

  function exportProject() {
    try {
      triggerJsonDownload(project);
    } catch {
      setError('The browser could not download the project.');
    }
  }

  return (
    <header className={styles.topbar}>
      <div className={styles.inner}>
        <div className={styles.identity}>
          <h1>tracespec</h1>
          <span className={styles.schema} aria-label="Schema version 1">v1</span>
        </div>
        <div className={styles.actions} role="group" aria-label="Project actions">
          <button type="button" onClick={() => replaceProject(EXAMPLE_PROJECT)}>Load Example</button>
          <button type="button" onClick={() => replaceProject(createEmptyProject())}>New Empty</button>
          <button type="button" onClick={() => fileInput.current?.click()}>Import JSON</button>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void importProject(file);
          }} />
          <button type="button" onClick={exportProject}>Export JSON</button>
          <button type="button" disabled>Export ZIP (PR 4)</button>
        </div>
        <div className={styles.metadata}>
          <TextField label="Project title" value={project.meta.title}
            onChange={(title) => onMetaChange({ ...project.meta, title })} />
          <TextField label="Domain summary" value={project.meta.domainSummary} multiline
            onChange={(domainSummary) => onMetaChange({ ...project.meta, domainSummary })} />
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
      </div>
    </header>
  );
}
