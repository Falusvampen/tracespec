import { useMemo, useState } from 'react';
import { compileAnalysisFiles, compileConsolidatedReport } from '../../domain/compiler';
import type { TraceSpecProject } from '../../domain/types';
import { SelectField } from './EditorFields';
import fields from './EditorFields.module.css';
import styles from './Step5ReportPreview.module.css';

export function Step5ReportPreview({ project }: { project: TraceSpecProject }) {
  const [file, setFile] = useState('');
  const [feedback, setFeedback] = useState('');
  const analysis = useMemo(() => compileAnalysisFiles(project), [project]);
  const consolidated = useMemo(() => compileConsolidatedReport(project), [project]);
  const markdown = analysis[file] ?? consolidated;
  const options = [{ value: '', label: 'Consolidated report' }, ...Object.keys(analysis).map((value) => ({
    value, label: value,
  }))];

  async function copyMarkdown() {
    if (typeof window === 'undefined') return;
    try {
      await window.navigator.clipboard.writeText(markdown);
      setFeedback('Markdown copied.');
    } catch {
      setFeedback('Clipboard unavailable. Select the Markdown below to copy it.');
    }
  }

  return (
    <div className={styles.preview}>
      <div className={styles.controls}>
        <SelectField label="Preview file" value={file} options={options} onChange={(value) => {
          setFile(value);
          setFeedback('');
        }} />
        <button type="button" className={fields.button} onClick={copyMarkdown}>Copy Markdown</button>
      </div>
      {feedback && <p role="status" className={styles.feedback}>{feedback}</p>}
      <pre className={styles.markdown} tabIndex={0} aria-label="Markdown preview">{markdown}</pre>
    </div>
  );
}
