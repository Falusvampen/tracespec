import { extractItalicizedTerms } from '../../domain/slugs';
import { missingClarificationTerms } from '../../state/editor';
import { newRowId, RowList, StatusField, TextField } from './EditorFields';
import type { StepProps } from './EditorFields';
import fields from './EditorFields.module.css';
import styles from './Step1GoalScope.module.css';

export function Step1GoalScope({ group, onChange }: StepProps<'group1'>) {
  const terms = extractItalicizedTerms(group.targetUserGoal);
  const missingTerms = missingClarificationTerms(group.targetUserGoal, group.clarifications);

  function syncTerms() {
    onChange({
      ...group,
      clarifications: [
        ...group.clarifications,
        ...missingTerms.map((term) => ({ id: newRowId(), status: 'Draft' as const, term, definition: '' })),
      ],
    });
  }

  return (
    <div className={styles.editor}>
      <TextField label="Target user" value={group.targetUser} multiline
        onChange={(targetUser) => onChange({ ...group, targetUser })} />
      <TextField label="Target user goal" value={group.targetUserGoal} multiline
        hint="Wrap terms that need a definition in asterisks, like *retail data*."
        onChange={(targetUserGoal) => onChange({ ...group, targetUserGoal })} />
      <div className={styles.termTools}>
        {terms.length > 0 && (
          <ul className={styles.terms} aria-label="Detected italicized terms">
            {terms.map((term) => <li key={term}>{term}</li>)}
          </ul>
        )}
        <button type="button" className={fields.button} onClick={syncTerms} disabled={!missingTerms.length}>
          Sync Italicized Terms
        </button>
      </div>
      <RowList title="Clarifications" item="Clarification" rows={group.clarifications}
        onChange={(clarifications) => onChange({ ...group, clarifications })}
        create={(id) => ({ id, status: 'Draft' as const, term: '', definition: '' })}
        render={(row, change) => (
          <>
            <TextField label="Term" value={row.term} onChange={(term) => change({ term })} />
            <TextField label="Definition" value={row.definition} multiline onChange={(definition) => change({ definition })} />
            <StatusField value={row.status} onChange={(status) => change({ status })} />
          </>
        )} />
      <RowList title="Out of scope" item="Exclusion" rows={group.outOfScope} slugSource="description"
        onChange={(outOfScope) => onChange({ ...group, outOfScope })}
        create={(id) => ({ id, status: 'Draft' as const, slug: '', description: '' })}
        render={(row, change) => (
          <>
            <TextField label="Description" value={row.description} multiline onChange={(description) => change({ description })} />
            <div className={styles.pair}>
              <TextField label="Slug" value={row.slug} onChange={(slug) => change({ slug })} />
              <StatusField value={row.status} onChange={(status) => change({ status })} />
            </div>
          </>
        )} />
    </div>
  );
}
