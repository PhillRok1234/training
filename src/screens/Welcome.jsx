import React, { useState } from 'react';
import { parseNumber } from '../logic/numbers.js';
import { startPlan } from '../logic/schedule.js';

/** Solange die Daten dieses Kontos noch nie geladen wurden, ist unklar, ob es schon eingerichtet ist. */
export function Loading({ store, onLogout }) {
  const [failed, setFailed] = useState(false);
  const again = async () => { setFailed(false); if (!(await store.load())) setFailed(true); };
  return (
    <main className="login">
      <h1>Training</h1>
      <p role="status">{failed ? 'Das hat nicht geklappt. Prüf bitte deine Verbindung.' : 'Deine Daten werden geladen. Dafür brauchst du einmal Internet.'}</p>
      <button className="wide" onClick={again}>Noch einmal laden</button>
      <button className="plain wide" onClick={onLogout}>Abmelden</button>
    </main>
  );
}

const inRange = (n, min, max) => n === null || (n >= min && n <= max);

/** Erste Anmeldung eines neuen Kontos: Angaben und vier Wochen Plan. */
export default function Welcome({ store, today, go }) {
  const [text, setText] = useState({ name: '', weightKg: '', heightCm: '', birthYear: '' });
  const [sex, setSex] = useState(null);
  const [alert, setAlert] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key, label, more) => (
    <label>{label}<input value={text[key]} onChange={(e) => setText({ ...text, [key]: e.target.value })} {...more} /></label>
  );
  const start = () => {
    if (busy) return;
    const name = text.name.trim();
    const [weightKg, heightCm, birthYear] = ['weightKg', 'heightCm', 'birthYear'].map((k) => parseNumber(text[k]));
    if (!name) { setAlert('Bitte deinen Vornamen eintragen.'); return; }
    if (!inRange(weightKg, 30, 300) || !inRange(heightCm, 120, 230)) { setAlert('Bitte Gewicht in kg und Größe in cm prüfen.'); return; }
    if (!inRange(birthYear, 1901, Number(today.slice(0, 4)) - 1) || (birthYear !== null && !Number.isInteger(birthYear))) { setAlert('Bitte das Geburtsjahr vierstellig eintragen, zum Beispiel 1990.'); return; }
    setBusy(true);
    // Erst der Plan, dann die Einstellungen: Danach gilt das Konto als eingerichtet.
    startPlan(today).forEach((s) => store.put('sessions', s));
    store.put('settings', { id: 'settings', name, weightKg, heightCm, birthYear, sex, backOk: false, creatineOk: false, magnesiumOk: false, vitaminDOk: false });
    go('#/');
  };
  return (
    <main>
      <header className="hello"><div><p>Willkommen</p><h1>Richte dein Profil ein</h1></div></header>
      <section>
        <div className="field">{field('name', 'Vorname', { maxLength: 40, autoComplete: 'given-name' })}</div>
        <div className="fields">
          {field('weightKg', 'Gewicht in kg', { inputMode: 'decimal' })}
          {field('heightCm', 'Größe in cm', { inputMode: 'decimal' })}
        </div>
        <div className="field">{field('birthYear', 'Geburtsjahr', { inputMode: 'numeric' })}</div>
        <p>Rechenformel für den Kalorienbedarf</p>
        <div className="row">
          {[['m', 'Mann'], ['f', 'Frau']].map(([key, name]) => <button key={key} aria-pressed={sex === key} onClick={() => setSex(key)}>{name}</button>)}
        </div>
        <p>Alles außer dem Vornamen kannst du auch später eintragen.</p>
      </section>
      <section>
        <h2>Dein Plan</h2>
        <p>Vier Wochen mit drei Krafteinheiten pro Woche, dazu Intervalle, lockeres Cardio und Dehnen. Jede Einheit lässt sich verschieben.</p>
        <p>Übungen, die den Rücken stark belasten, sind zuerst gesperrt. Du kannst sie in den Einstellungen freigeben.</p>
      </section>
      {alert && <p role="alert">{alert}</p>}
      <button className="go" disabled={busy} onClick={start}>Plan anlegen</button>
    </main>
  );
}
