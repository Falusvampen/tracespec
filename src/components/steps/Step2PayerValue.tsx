import { RowList, StatusField, TextField, TierField } from './EditorFields';
import type { StepProps } from './EditorFields';
import styles from './Step2PayerValue.module.css';

export function Step2PayerValue({ group, onChange }: StepProps<'group2'>) {
  return (
    <div className={styles.editor}>
      <TextField label="Target payer" value={group.targetPayer} multiline
        onChange={(targetPayer) => onChange({ ...group, targetPayer })} />
      <TextField label="Gatekeepers" value={group.gatekeepers} multiline
        onChange={(gatekeepers) => onChange({ ...group, gatekeepers })} />
      <RowList title="Target values" item="Target value" rows={group.targetValues} slugSource="missionCriticality"
        onChange={(targetValues) => onChange({ ...group, targetValues })}
        create={(id) => ({
          id, status: 'Draft' as const, slug: '', missionCriticality: '', currentSuboptimalities: '', payerImpact: '', tier: 'P2' as const,
        })}
        render={(row, change) => (
          <>
            <TextField label="Mission criticality" value={row.missionCriticality} multiline
              onChange={(missionCriticality) => change({ missionCriticality })} />
            <TextField label="Current suboptimalities" value={row.currentSuboptimalities} multiline
              onChange={(currentSuboptimalities) => change({ currentSuboptimalities })} />
            <TextField label="Payer impact" value={row.payerImpact} multiline onChange={(payerImpact) => change({ payerImpact })} />
            <div className={styles.rowDetails}>
              <TextField label="Slug" value={row.slug} onChange={(slug) => change({ slug })} />
              <TierField value={row.tier} onChange={(tier) => change({ tier })} />
              <StatusField value={row.status} onChange={(status) => change({ status })} />
            </div>
          </>
        )} />
    </div>
  );
}
