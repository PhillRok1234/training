import React, { useState } from 'react';
import { parseNumber } from '../logic/numbers.js';
import { LABELS, startPlan, weekFor } from '../logic/schedule.js';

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

const DAYS = [[1, 'Montag'], [2, 'Dienstag'], [3, 'Mittwoch'], [4, 'Donnerstag'], [5, 'Freitag'], [6, 'Samstag'], [0, 'Sonntag']];
const inRange = (n, min, max) => n === null || (n >= min && n <= max);

/** Erste Anmeldung eines neuen Kontos: Angaben und vier Wochen Plan. */
export default function Welcome({ store, today, go }) {
  const [text, setText] = useState({ name: '', weightKg: '', heightCm: '', birthYear: '' });
  const [sex, setSex] = useState(null);
  const [alert, setAlert] = useState('');
  const [busy, setBusy] = useState(false);
  const [fixed, setFixed] = useState([]);
  const change = (i, more) => setFixed(fixed.map((f, n) => (n === i ? { ...f, ...more } : f)));
  const named = fixed.filter((f) => f.name.trim()).map((f) => ({ ...f, name: f.name.trim() }));
  const week = weekFor(named);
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
    if (named.length < fixed.length) { setAlert('Bitte bei jedem festen Termin die Sportart eintragen.'); return; }
    if (new Set(fixed.map((f) => f.weekday)).size < fixed.length) { setAlert('An einem Wochentag geht nur ein fester Termin.'); return; }
    setBusy(true);
    // Erst der Plan, dann die Einstellungen: Danach gilt das Konto als eingerichtet.
    startPlan(today, named).forEach((s) => store.put('sessions', s));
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
        <h2>Feste Termine</h2>
        <p>Spielst du jede Woche Tennis oder gehst zu einem Kurs? Trag es hier ein. Der Plan richtet sich danach, und Whoop hakt es für dich ab.</p>
        {fixed.map((f, i) => (
          <div key={f.key}>
            <div className="fields">
              <label>Sportart<input value={f.name} maxLength={30} placeholder="Tennis" onChange={(e) => change(i, { name: e.target.value })} /></label>
              <label>Wochentag<select value={f.weekday} onChange={(e) => change(i, { weekday: Number(e.target.value) })}>{DAYS.map(([d, name]) => <option key={d} value={d}>{name}</option>)}</select></label>
            </div>
            <label className="check"><input type="checkbox" checked={f.optional} onChange={(e) => change(i, { optional: e.target.checked })} /><span>Nicht jede Woche</span></label>
            <button className="plain" aria-label={`Termin ${i + 1} entfernen`} onClick={() => setFixed(fixed.filter((_, n) => n !== i))}>Entfernen</button>
          </div>
        ))}
        {fixed.length < 7 && (
          <button className="wide" onClick={() => setFixed([...fixed, { key: Date.now() + Math.random(), name: '', optional: false, weekday: DAYS.find(([d]) => !fixed.some((f) => f.weekday === d))[0] }])}>Festen Termin hinzufügen</button>
        )}
      </section>
      <section>
        <h2>Dein Plan</h2>
        <ul className="week" aria-label="Deine Woche">
          {DAYS.map(([d, name]) => <li key={d}><b>{name.slice(0, 2)}</b><span>{week[d].map((u) => u.label ?? LABELS[u.kind]).join(', ') || 'frei'}</span></li>)}
        </ul>
        <p>Der Plan geht über vier Wochen. Jede Einheit lässt sich verschieben.</p>
        <p>Übungen, die den Rücken stark belasten, sind zuerst gesperrt. Du kannst sie in den Einstellungen freigeben.</p>
      </section>
      {alert && <p role="alert">{alert}</p>}
      <button className="go" disabled={busy} onClick={start}>Plan anlegen</button>
    </main>
  );
}
