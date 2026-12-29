import React, { useState } from 'react';
import { formatNumber, parseNumber } from '../logic/numbers.js';

function NumberField({ label, value, onSave }) {
  const [text, setText] = useState(null); // null: nicht bearbeitet, es gilt der gespeicherte Wert
  const [bad, setBad] = useState(false);
  const commit = () => {
    if (text === null) return;
    const n = parseNumber(text);
    setBad(Number.isNaN(n));
    if (Number.isNaN(n)) return;
    setText(null);
    if (n !== value) onSave(n);
  };
  return (
    <>
      <label className="field">{label}<input inputMode="decimal" value={text ?? formatNumber(value)} onChange={(e) => setText(e.target.value)} onBlur={commit} /></label>
      {bad && <p role="alert">Bitte eine Zahl eingeben.</p>}
    </>
  );
}

export default function Settings({ store, go, onLogout }) {
  const row = store.get('settings')[0] ?? { id: 'settings', backOk: false, creatineOk: false, weightKg: null, heightCm: null };
  const save = (change) => store.put('settings', { ...(store.get('settings')[0] ?? row), ...change });
  const waiting = store.pending();
  return (
    <main>
      <header className="bar"><button aria-label="Zurück" onClick={() => go('#/')}>‹</button><h1>Einstellungen</h1><span /></header>
      <section>
        <h2>Freigaben</h2>
        <label className="check"><input type="checkbox" checked={!!row.backOk} onChange={(e) => save({ backOk: e.target.checked })} />
          <span>Schwere Beinübungen<small>Beinpresse, Hip Thrust und Split Squat mit Gewicht. Im Zweifel vorher ärztlich abklären.</small></span></label>
        <label className="check"><input type="checkbox" checked={!!row.creatineOk} onChange={(e) => save({ creatineOk: e.target.checked })} />
          <span>Kreatin<small>Im Zweifel vorher ärztlich abklären.</small></span></label>
      </section>
      <section>
        <h2>Körper</h2>
        <NumberField label="Gewicht in kg" value={row.weightKg ?? null} onSave={(weightKg) => save({ weightKg })} />
        <NumberField label="Größe in cm" value={row.heightCm ?? null} onSave={(heightCm) => save({ heightCm })} />
      </section>
      <section>
        {waiting > 0 && <p>{waiting === 1 ? '1 Eintrag ist' : `${waiting} Einträge sind`} noch nicht übertragen.</p>}
        <button className="wide" disabled={waiting > 0} onClick={onLogout}>Abmelden</button>
      </section>
    </main>
  );
}
