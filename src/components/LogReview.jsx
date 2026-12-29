import React, { useRef, useState } from 'react';
import { EntryFields, readDraft, toDraft } from './EntryFields.jsx';
import { applyEntries } from '../logic/spoken.js';
import { LABELS } from '../logic/schedule.js';

/** Vorschlag aus dem Eingesprochenen prüfen, ändern, speichern. */
export default function LogReview({ entries, store, date, now, targetSessionId, onSaved, onClose }) {
  const [drafts, setDrafts] = useState(() => entries.map((e) => ({ use: true, value: toDraft(e) })));
  const [alert, setAlert] = useState('');
  const saved = useRef(false);
  const catalog = store.get('exercises');
  const gates = { backOk: !!store.get('settings')[0]?.backOk };
  const change = (i, part) => setDrafts(drafts.map((d, k) => (k === i ? { ...d, ...part } : d)));

  const save = () => {
    if (saved.current) return;
    const read = drafts.filter((d) => d.use).map((d) => readDraft(d.value, catalog));
    const bad = read.find((r) => r.error);
    if (bad) { setAlert(bad.error); return; }
    saved.current = true;
    const chosen = read.map((r) => r.entry);
    const rows = applyEntries(chosen, { date, now: now(), sessions: store.get('sessions'), sets: store.get('sets'), catalog, gates, targetSessionId });
    for (const table of ['sessions', 'sets', 'activities']) rows[table].forEach((row) => store.put(table, row));
    onSaved(chosen);
  };
  return (
    <div className="review">
      {drafts.map(({ use, value }, i) => {
        const exercise = catalog.find((e) => e.id === value.exerciseId);
        return (
          <fieldset key={i}>
            <label className="check"><input type="checkbox" checked={use} onChange={(e) => change(i, { use: e.target.checked })} />
              <span>{value.type === 'sauna' ? LABELS.sauna : exercise?.name ?? value.name}</span></label>
            {use && <EntryFields draft={value} catalog={catalog} onChange={(v) => change(i, { value: v })} />}
            {use && exercise?.needsBackOk && !gates.backOk && <p role="note" className="back">Diese Übung ist noch gesperrt.</p>}
          </fieldset>
        );
      })}
      {alert && <p role="alert">{alert}</p>}
      <button className="go" disabled={!drafts.some((d) => d.use)} onClick={save}>Speichern</button>
      <button className="plain wide" onClick={onClose}>Verwerfen</button>
    </div>
  );
}

export const exerciseList = (catalog) => catalog.filter((e) => e.kind !== 'stretch').map(({ id, name, perHand }) => ({ id, name, perHand: !!perHand }));
