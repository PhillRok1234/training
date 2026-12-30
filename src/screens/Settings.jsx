import React, { useState } from 'react';
import Icon from '../components/Icon.jsx';
import Password from '../components/Password.jsx';
import Tabs from '../components/Tabs.jsx';
import WhoopBlock from '../components/WhoopBlock.jsx';
import { formatNumber, parseNumber } from '../logic/numbers.js';
import { targets } from '../logic/nutrition.js';

function NumberField({ label, value, onSave, placeholder, valid = () => true, hint = 'Bitte eine Zahl eingeben.' }) {
  const [text, setText] = useState(null); // null: nicht bearbeitet, es gilt der gespeicherte Wert
  const [bad, setBad] = useState(false);
  const commit = () => {
    if (text === null) return;
    const n = parseNumber(text);
    const wrong = Number.isNaN(n) || (n !== null && !valid(n));
    setBad(wrong);
    if (wrong) return;
    setText(null);
    if (n !== value) onSave(n);
  };
  return (
    <>
      <label className="field">{label}<input inputMode="decimal" placeholder={placeholder} value={text ?? formatNumber(value)} onChange={(e) => setText(e.target.value)} onBlur={commit} /></label>
      {bad && <p role="alert">{hint}</p>}
    </>
  );
}

function NameField({ value, onSave }) {
  const [text, setText] = useState(null);
  const commit = () => { if (text === null) return; setText(null); if (text.trim() !== (value ?? '')) onSave(text.trim() || null); };
  return <label className="field">Vorname<input maxLength={40} autoComplete="given-name" value={text ?? value ?? ''} onChange={(e) => setText(e.target.value)} onBlur={commit} /></label>;
}

const TABS = [['#/einstellungen', 'Profil'], ['#/einstellungen/freigaben', 'Freigaben'], ['#/einstellungen/whoop', 'Whoop']];

/** arg: Reiter oder das Ergebnis des Rücksprungs von Whoop */
export default function Settings({ store, go, onLogout, onPassword, year, whoop, arg }) {
  const row = store.get('settings')[0] ?? { id: 'settings', backOk: false, creatineOk: false, weightKg: null, heightCm: null };
  const save = (change) => store.put('settings', { ...(store.get('settings')[0] ?? row), ...change });
  const waiting = store.pending();
  const computed = targets({ ...row, kcalTarget: null, proteinTarget: null, fatTarget: null }, year);
  const tab = !arg ? 0 : arg === 'freigaben' ? 1 : 2;
  const positive = (n) => n > 0;
  return (
    <main>
      <header className="bar"><button className="round" aria-label="Zurück" onClick={() => go('#/')}><Icon name="back" /></button><h1>Einstellungen</h1><span /></header>
      <Tabs label="Bereich" items={TABS} current={TABS[tab][0]} />
      {tab === 1 && (
      <section>
        <h2>Freigaben</h2>
        <label className="check"><input type="checkbox" checked={!!row.backOk} onChange={(e) => save({ backOk: e.target.checked })} />
          <span>Schwere Beinübungen<small>Beinpresse, Hip Thrust und Split Squat mit Gewicht. Im Zweifel vorher ärztlich abklären.</small></span></label>
        <label className="check"><input type="checkbox" checked={!!row.creatineOk} onChange={(e) => save({ creatineOk: e.target.checked })} />
          <span>Kreatin<small>Im Zweifel vorher ärztlich abklären.</small></span></label>
        <label className="check"><input type="checkbox" checked={!!row.magnesiumOk} onChange={(e) => save({ magnesiumOk: e.target.checked })} />
          <span>Magnesium<small>Erst freigeben, wenn die Nierenwerte im Bluttest in Ordnung sind.</small></span></label>
        <label className="check"><input type="checkbox" checked={!!row.vitaminDOk} onChange={(e) => save({ vitaminDOk: e.target.checked })} />
          <span>Vitamin D<small>Erst freigeben, wenn der Bluttest einen Bedarf zeigt.</small></span></label>
      </section>
      )}
      {tab === 2 && <WhoopBlock whoop={whoop} store={store} result={arg} />}
      {tab === 0 && (
        <>
      <section>
        <h2>Über dich</h2>
        <NameField value={row.name} onSave={(name) => save({ name })} />
        <NumberField label="Gewicht in kg" value={row.weightKg ?? null} onSave={(weightKg) => save({ weightKg })} />
        <NumberField label="Größe in cm" value={row.heightCm ?? null} onSave={(heightCm) => save({ heightCm })} />
        <NumberField label="Geburtsjahr" value={row.birthYear ?? null} onSave={(birthYear) => save({ birthYear })}
          valid={(n) => Number.isInteger(n) && n > 1900 && n < year} hint="Bitte vierstellig eingeben, zum Beispiel 1990." />
        <p>Rechenformel für den Kalorienbedarf</p>
        <div className="row">
          {[['m', 'Mann'], ['f', 'Frau']].map(([sex, name]) => (
            <button key={sex} aria-pressed={row.sex === sex} onClick={() => save({ sex })}>{name}</button>
          ))}
        </div>
      </section>
      <section>
        <h2>Tagesziele</h2>
        <p>Leer heißt: Die App rechnet selbst. {!computed && 'Dafür fehlen noch Angaben unter „Über dich“.'}</p>
        {[['Kalorien am Tag', 'kcalTarget', 'kcal'], ['Eiweiß in g', 'proteinTarget', 'proteinG'], ['Fett in g', 'fatTarget', 'fatG']].map(([label, key, from]) => (
          <NumberField key={key} label={label} value={row[key] ?? null} placeholder={computed ? String(computed[from]) : ''} valid={positive}
            hint="Bitte eine Zahl über 0 eingeben." onSave={(n) => save({ [key]: n })} />
        ))}
      </section>
      <section>
        <h2>Konto</h2>
        <Password onChange={onPassword} />
        {waiting > 0 && <p>{waiting === 1 ? '1 Eintrag ist' : `${waiting} Einträge sind`} noch nicht übertragen.</p>}
        <button className="wide" disabled={waiting > 0} onClick={onLogout}>Abmelden</button>
      </section>
        </>
      )}
    </main>
  );
}
