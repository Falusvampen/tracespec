import { useRef } from 'react';
import type { ReactNode } from 'react';
import type { PriorityTier, RowStatus, TraceSpecProject } from '../../domain/types';
import { updateRow } from '../../state/editor';
import styles from './EditorFields.module.css';

export interface StepProps<Group extends 'group1' | 'group2' | 'group3' | 'group4'> {
  group: TraceSpecProject[Group];
  onChange: (group: TraceSpecProject[Group]) => void;
}

export function TextField({ label, value, onChange, multiline = false, hint }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  hint?: string;
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      {hint && <small className={styles.hint}>{hint}</small>}
      {multiline
        ? <textarea rows={2} value={value} onChange={(event) => onChange(event.target.value)} />
        : <input value={value} onChange={(event) => onChange(event.target.value)} />}
    </label>
  );
}

export function SelectField<Value extends string>({ label, value, options, onChange }: {
  label: string;
  value: Value;
  options: ReadonlyArray<{ value: Value; label: string }>;
  onChange: (value: Value) => void;
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select value={value} onChange={(event) => {
        const option = options.find((option) => option.value === event.target.value);
        if (option) onChange(option.value);
      }}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

const statuses: RowStatus[] = ['Verified', 'Draft', 'Assumption'];
const tiers: PriorityTier[] = ['P1', 'P2', 'P3'];
const statusOptions = statuses.map((value) => ({ value, label: value }));
const tierOptions = tiers.map((value) => ({ value, label: value }));

export function StatusField({ value, onChange }: { value: RowStatus; onChange: (status: RowStatus) => void }) {
  return <SelectField label="Status" value={value} options={statusOptions} onChange={onChange} />;
}

export function TierField({ label = 'Tier', value, onChange }: {
  label?: string;
  value: PriorityTier;
  onChange: (tier: PriorityTier) => void;
}) {
  return <SelectField label={label} value={value} options={tierOptions} onChange={onChange} />;
}

export function newRowId(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(36)).join('-');
}

export function RowList<Row extends { id: string; slug?: string }>({
  title, item, rows, create, onChange, slugSource, render,
}: {
  title: string;
  item: string;
  rows: Row[];
  create: (id: string) => Row;
  onChange: (rows: Row[]) => void;
  slugSource?: keyof Row;
  render: (row: Row, change: (patch: Partial<Row>) => void) => ReactNode;
}) {
  const autoSlugs = useRef(new Set<string>());

  function addRow() {
    const id = newRowId();
    if (slugSource !== undefined) autoSlugs.current.add(id);
    onChange([...rows, create(id)]);
  }

  return (
    <section className={styles.collection}>
      <h3>{title}</h3>
      {rows.map((row, index) => (
        <fieldset className={styles.card} key={row.id}>
          <legend>{item} {index + 1}</legend>
          <div className={styles.fields}>
            {render(row, (patch) => {
              if ('slug' in patch) autoSlugs.current.delete(row.id);
              onChange(rows.map((entry) => entry.id === row.id
                ? updateRow(row, patch, slugSource, autoSlugs.current.has(row.id))
                : entry));
            })}
          </div>
          <button type="button" className={styles.remove} aria-label={`Remove ${item.toLowerCase()} ${index + 1}`} onClick={() => {
            autoSlugs.current.delete(row.id);
            onChange(rows.filter((entry) => entry.id !== row.id));
          }}>Remove</button>
        </fieldset>
      ))}
      <button type="button" className={styles.button} onClick={addRow}>Add {item.toLowerCase()}</button>
    </section>
  );
}
