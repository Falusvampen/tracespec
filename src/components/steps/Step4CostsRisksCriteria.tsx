import type { TraceSpecProject } from '../../domain/types';
import { RowList, SelectField, StatusField, TextField, TierField } from './EditorFields';
import type { StepProps } from './EditorFields';
import fields from './EditorFields.module.css';
import styles from './Step4CostsRisksCriteria.module.css';

type Group4 = TraceSpecProject['group4'];
type Outcome = Omit<Group4['costs'][number], 'cost'>;

function selectableSlugs(rows: ReadonlyArray<{ slug: string }>): string[] {
  return [...new Set(rows.map(({ slug }) => slug).filter((slug) => slug.trim()))];
}

function referenceOptions(slugs: string[], selected: string, placeholder: string) {
  const options = [{ value: '', label: placeholder }, ...slugs.map((slug) => ({ value: slug, label: slug }))];
  if (selected && !slugs.includes(selected)) {
    options.push({ value: selected, label: `Missing: ${selected}` });
  }
  return options;
}

function LinkChoices({ label, available, selected, onToggle }: {
  label: string;
  available: string[];
  selected: string[];
  onToggle: (slug: string) => void;
}) {
  const choices = [...new Set([...available, ...selected])];
  return (
    <fieldset className={styles.choices}>
      <legend>{label}</legend>
      {choices.length === 0 && <p>Add a row with a slug to link it here.</p>}
      <div className={styles.pills}>
        {choices.map((slug) => (
          <label key={slug}>
            <input type="checkbox" checked={selected.includes(slug)} onChange={() => onToggle(slug)} />
            <span>{available.includes(slug) ? slug : `Missing: ${slug || '(empty slug)'}`}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function OutcomeFields({ row, onChange, activities, criteria }: {
  row: Outcome;
  onChange: (patch: Partial<Outcome>) => void;
  activities: string[];
  criteria: string[];
}) {
  return (
    <>
      <div className={styles.rowDetails}>
        <TextField label="Slug" value={row.slug} onChange={(slug) => onChange({ slug })} />
        <TierField value={row.tier} onChange={(tier) => onChange({ tier })} />
        <StatusField value={row.status} onChange={(status) => onChange({ status })} />
      </div>
      <TextField label="When deficient" value={row.whenDeficient} multiline
        onChange={(whenDeficient) => onChange({ whenDeficient })} />
      <LinkChoices label="Linked activities" available={activities} selected={row.activitySlugs}
        onToggle={(slug) => onChange({
          activitySlugs: row.activitySlugs.includes(slug)
            ? row.activitySlugs.filter((entry) => entry !== slug)
            : [...row.activitySlugs, slug],
        })} />
      <LinkChoices label="Linked criteria" available={criteria} selected={row.criteriaLinks.map((link) => link.criterionSlug)}
        onToggle={(criterionSlug) => onChange({
          criteriaLinks: row.criteriaLinks.some((link) => link.criterionSlug === criterionSlug)
            ? row.criteriaLinks.filter((link) => link.criterionSlug !== criterionSlug)
            : [...row.criteriaLinks, { criterionSlug, explanation: '' }],
        })} />
      {row.criteriaLinks.map(({ criterionSlug, explanation }, index) => (
        <TextField key={`${index}-${criterionSlug}`} label={`Explain link to ${criterionSlug || '(empty slug)'}`}
          value={explanation} multiline onChange={(value) => onChange({
            criteriaLinks: row.criteriaLinks.map((link, linkIndex) =>
              linkIndex === index ? { ...link, explanation: value } : link),
          })} />
      ))}
    </>
  );
}

function newOutcome(id: string): Outcome {
  return { id, status: 'Draft', slug: '', tier: 'P2', whenDeficient: '', activitySlugs: [], criteriaLinks: [] };
}

export function Step4CostsRisksCriteria({ group, onChange, activities }: StepProps<'group4'> & {
  activities: TraceSpecProject['group3']['activities'];
}) {
  const activitySlugs = selectableSlugs(activities);
  const criterionSlugs = selectableSlugs(group.criteria);
  const costSlugs = selectableSlugs(group.costs);
  const riskSlugs = selectableSlugs(group.risks);

  return (
    <div className={styles.editor}>
      <RowList title="Evaluation criteria" item="Criterion" rows={group.criteria} slugSource="criterion"
        onChange={(criteria) => onChange({ ...group, criteria })}
        create={(id) => ({ id, slug: '', criterion: '', measurementConvention: '', weight: 'P2' as const, whenDeficient: '' })}
        render={(row, change) => (
          <>
            <TextField label="Criterion" value={row.criterion} multiline onChange={(criterion) => change({ criterion })} />
            <TextField label="Measurement convention" value={row.measurementConvention} multiline
              onChange={(measurementConvention) => change({ measurementConvention })} />
            <TextField label="When deficient" value={row.whenDeficient} multiline
              onChange={(whenDeficient) => change({ whenDeficient })} />
            <div className={styles.rowDetails}>
              <TextField label="Slug" value={row.slug} onChange={(slug) => change({ slug })} />
              <TierField label="Weight" value={row.weight} onChange={(weight) => change({ weight })} />
            </div>
          </>
        )} />
      <RowList title="Costs" item="Cost" rows={group.costs} slugSource="cost"
        onChange={(costs) => onChange({ ...group, costs })}
        create={(id) => ({ ...newOutcome(id), cost: '' })}
        render={(row, change) => (
          <>
            <TextField label="Cost" value={row.cost} multiline onChange={(cost) => change({ cost })} />
            <OutcomeFields row={row} onChange={change} activities={activitySlugs} criteria={criterionSlugs} />
          </>
        )} />
      <RowList title="Risks" item="Risk" rows={group.risks} slugSource="adverseEvent"
        onChange={(risks) => onChange({ ...group, risks })}
        create={(id) => ({ ...newOutcome(id), adverseEvent: '' })}
        render={(row, change) => (
          <>
            <TextField label="Adverse event" value={row.adverseEvent} multiline onChange={(adverseEvent) => change({ adverseEvent })} />
            <OutcomeFields row={row} onChange={change} activities={activitySlugs} criteria={criterionSlugs} />
          </>
        )} />
      <RowList title="Trade-offs" item="Trade-off" rows={group.tradeOffs}
        onChange={(tradeOffs) => onChange({ ...group, tradeOffs })}
        create={(id) => ({ id, costSlug: '', riskSlug: '', decision: '' })}
        render={(row, change) => (
          <>
            <div className={styles.rowDetails}>
              <SelectField label="Cost" value={row.costSlug} options={referenceOptions(costSlugs, row.costSlug, 'Select a cost')}
                onChange={(costSlug) => change({ costSlug })} />
              <SelectField label="Risk" value={row.riskSlug} options={referenceOptions(riskSlugs, row.riskSlug, 'Select a risk')}
                onChange={(riskSlug) => change({ riskSlug })} />
            </div>
            <TextField label="Decision" value={row.decision} multiline onChange={(decision) => change({ decision })} />
          </>
        )} />
      <section className={fields.collection}>
        <h3>Open assumptions</h3>
        {group.openAssumptions.map((assumption, index) => (
          <div className={fields.card} key={index}>
            <TextField label={`Assumption ${index + 1}`} value={assumption} multiline onChange={(value) => onChange({
              ...group,
              openAssumptions: group.openAssumptions.map((entry, entryIndex) => entryIndex === index ? value : entry),
            })} />
            <button type="button" className={fields.remove} aria-label={`Remove assumption ${index + 1}`} onClick={() => onChange({
              ...group,
              openAssumptions: group.openAssumptions.filter((_, entryIndex) => entryIndex !== index),
            })}>Remove</button>
          </div>
        ))}
        <button type="button" className={fields.button}
          onClick={() => onChange({ ...group, openAssumptions: [...group.openAssumptions, ''] })}>
          Add assumption
        </button>
      </section>
    </div>
  );
}
