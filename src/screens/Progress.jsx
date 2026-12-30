import React, { useState } from 'react';
import { activitiesOf } from '../logic/activity.js';
import { dayMonth } from '../logic/dates.js';
import { formatNumber, parseNumber } from '../logic/numbers.js';
import { exerciseProgress, weekRows } from '../logic/progress.js';
import { mondayOf } from '../logic/week.js';

const FIELDS = [['pace', 'Pace of Aging'], ['whoopAge', 'Whoop Age'], ['vo2max', 'VO2max'], ['weightKg', 'Körpergewicht in kg']];
const short = (day) => `${Number(day.slice(8))}.${Number(day.slice(5, 7))}.`;
const signed = (text) => {
  const t = text.trim().replace(/^[−–]/, '-');
  const n = parseNumber(t.replace(/^-/, ''));
  return t.startsWith('-') && n !== null ? -n : n;
};

const W = 96;
const H = 36;
function Line({ points, unit }) {
  if (points.length < 2) return null;
  const values = points.map((p) => p.value);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const at = (p, i) => [4 + (i / (points.length - 1)) * (W - 8), max === min ? H / 2 : H - 5 - ((p.value - min) / (max - min)) * (H - 10)];
  const [x, y] = at(points.at(-1), points.length - 1);
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Verlauf von ${formatNumber(values[0])} auf ${formatNumber(values.at(-1))} ${unit}`}>
      <polyline points={points.map((p, i) => at(p, i).join(',')).join(' ')} />
      <circle cx={x} cy={y} r="4" />
    </svg>
  );
}

function Exercise({ name, unit, points }) {
  const [first, last] = [points[0], points.at(-1)];
  const diff = Math.round((last.value - first.value) * 10) / 10;
  return (
    <details>
      <summary>
        <span>{name}<small>{points.length > 1 ? `${diff < 0 ? '−' : '+'}${formatNumber(Math.abs(diff))} seit ${dayMonth(first.date)}` : 'erster Wert'}</small></span>
        <Line points={points} unit={unit} />
        <strong>{formatNumber(last.value)} {unit}</strong>
      </summary>
      <table><tbody>
        {[...points].reverse().map((p) => <tr key={p.date}><th scope="row">{dayMonth(p.date)}</th><td>{p.best}</td></tr>)}
      </tbody></table>
    </details>
  );
}

function Weekly({ store, today }) {
  const monday = mondayOf(today);
  const rows = [...store.get('weekly')].sort((a, b) => (a.id < b.id ? 1 : -1));
  const row = rows.find((r) => r.id === monday);
  const [text, setText] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, formatNumber(row?.[k])])));
  const [message, setMessage] = useState(null);
  const save = () => {
    const values = Object.fromEntries(FIELDS.map(([k]) => [k, signed(text[k])]));
    if (Object.values(values).some(Number.isNaN) || (values.weightKg !== null && values.weightKg <= 0)) { setMessage('bad'); return; }
    store.put('weekly', { id: monday, date: today, ...values });
    const settings = store.get('settings')[0];
    if (settings && values.weightKg && values.weightKg !== settings.weightKg) store.put('settings', { ...settings, weightKg: values.weightKg });
    setMessage('ok');
  };
  return (
    <section>
      <h2>Werte dieser Woche</h2>
      <p>Diese Werte zeigt nur die Whoop-App. Trag sie einmal pro Woche ein.</p>
      <div className="fields weekly">
        {FIELDS.map(([key, name]) => (
          <label key={key}>{name}<input inputMode={key === 'pace' ? 'text' : 'decimal'} value={text[key]} onChange={(e) => { setText({ ...text, [key]: e.target.value }); setMessage(null); }} /></label>
        ))}
      </div>
      {message === 'bad' && <p role="alert">Bitte nur Zahlen eintragen, zum Beispiel 0,5 oder -0,2.</p>}
      {message === 'ok' && <p role="status">Gespeichert.</p>}
      <button className="go" onClick={save}>Wochenwerte speichern</button>
      {rows.length > 0 && (
        <table className="wide-table">
          <thead><tr><th scope="col">Woche ab</th><th scope="col">Pace</th><th scope="col">Alter</th><th scope="col">VO2max</th><th scope="col">kg</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><th scope="row">{short(r.id)}</th>{FIELDS.map(([k]) => <td key={k}>{formatNumber(r[k]) || '–'}</td>)}</tr>)}</tbody>
        </table>
      )}
    </section>
  );
}

export default function Progress({ store, today }) {
  const list = exerciseProgress(store.get('sets'), store.get('exercises'));
  const weeks = weekRows({ sessions: store.get('sessions'), activities: activitiesOf(store), meals: store.get('meals'), settings: store.get('settings')[0] ?? {} }, today);
  return (
    <main>
      <header className="bar left"><h1>Fortschritt</h1></header>
      <section>
        <h2>Übungen</h2>
        {list.length ? <p>Bei Gewichten: errechnetes Maximum für eine Wiederholung. Tippen zeigt die Sätze.</p>
          : <p>Nach der ersten Krafteinheit siehst du hier deine Übungen.</p>}
        {list.map((e) => <Exercise key={e.id} {...e} />)}
      </section>
      <Weekly key={mondayOf(today)} store={store} today={today} />
      <section>
        <h2>Wochen</h2>
        <table className="wide-table">
          <thead><tr><th scope="col">Woche ab</th><th scope="col">Trainingstage</th><th scope="col">Dehnen</th><th scope="col">Eiweißtage</th></tr></thead>
          <tbody>{weeks.map((w) => <tr key={w.monday}><th scope="row">{short(w.monday)}</th><td>{w.days}</td><td>{w.stretch}</td><td>{w.protein}</td></tr>)}</tbody>
        </table>
      </section>
    </main>
  );
}
