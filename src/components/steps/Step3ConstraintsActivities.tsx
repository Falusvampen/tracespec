import { RowList, StatusField, TextField, TierField } from './EditorFields';
import type { StepProps } from './EditorFields';
import styles from './Step3ConstraintsActivities.module.css';

export function Step3ConstraintsActivities({ group, onChange }: StepProps<'group3'>) {
  return (
    <div className={styles.editor}>
      <RowList title="Constraints" item="Constraint" rows={group.constraints} slugSource="constraint"
        onChange={(constraints) => onChange({ ...group, constraints })}
        create={(id) => ({
          id, slug: '', constraint: '', userEffect: '', customerEffect: '', source: '', resistance: 'P2' as const, whenDeficient: '',
        })}
        render={(row, change) => (
          <>
            <TextField label="Constraint" value={row.constraint} multiline onChange={(constraint) => change({ constraint })} />
            <div className={styles.pair}>
              <TextField label="User effect" value={row.userEffect} multiline onChange={(userEffect) => change({ userEffect })} />
              <TextField label="Customer effect" value={row.customerEffect} multiline
                onChange={(customerEffect) => change({ customerEffect })} />
            </div>
            <TextField label="Source" value={row.source} onChange={(source) => change({ source })} />
            <TextField label="When deficient" value={row.whenDeficient} multiline
              onChange={(whenDeficient) => change({ whenDeficient })} />
            <div className={styles.pair}>
              <TextField label="Slug" value={row.slug} onChange={(slug) => change({ slug })} />
              <TierField label="Resistance" value={row.resistance} onChange={(resistance) => change({ resistance })} />
            </div>
          </>
        )} />
      <RowList title="Activity sequence" item="Activity" rows={group.activities} slugSource="activityType"
        onChange={(activities) => onChange({ ...group, activities })}
        create={(id) => ({ id, status: 'Draft' as const, slug: '', activityType: '', output: '', whenDeficient: '' })}
        render={(row, change) => (
          <>
            <TextField label="Activity type" value={row.activityType} onChange={(activityType) => change({ activityType })} />
            <TextField label="Output" value={row.output} multiline onChange={(output) => change({ output })} />
            <TextField label="When deficient" value={row.whenDeficient} multiline
              onChange={(whenDeficient) => change({ whenDeficient })} />
            <div className={styles.pair}>
              <TextField label="Slug" value={row.slug} hint="Use verb-object, such as confirm-booking."
                onChange={(slug) => change({ slug })} />
              <StatusField value={row.status} onChange={(status) => change({ status })} />
            </div>
          </>
        )} />
    </div>
  );
}
