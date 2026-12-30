import React, { useRef, useState } from 'react';
import { EntryFields, readDraft, toDraft } from './EntryFields.jsx';

const NEW = {
  sport: { type: 'sport', name: '', minutes: null, intensity: null, hardMinutes: null, kcal: null },
  sauna: { type: 'sauna', rounds: null, minutes: null, tempC: null },
};

export default function ActivityForm({ onSave, onClose }) {
  const [draft, setDraft] = useState(() => toDraft(NEW.sport));
  const [alert, setAlert] = useState('');
  const saved = useRef(false);
  const save = () => {
    if (saved.current) return;
    const { entry, error } = readDraft(draft, []);
    if (error) { setAlert(error); return; }
    saved.current = true;
    onSave(entry);
  };
  return (
    <div className="review">
      <div className="row">
        {[['sport', 'Sport'], ['sauna', 'Sauna']].map(([type, name]) => (
          <button key={type} aria-pressed={draft.type === type} onClick={() => { setDraft(toDraft(NEW[type])); setAlert(''); }}>{name}</button>
        ))}
      </div>
      <EntryFields draft={draft} onChange={setDraft} catalog={[]} />
      {alert && <p role="alert">{alert}</p>}
      <button className="go" onClick={save}>Speichern</button>
      <button className="plain wide" onClick={onClose}>Abbrechen</button>
    </div>
  );
}
