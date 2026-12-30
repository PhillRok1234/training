import React, { useState } from 'react';
import Compare from '../components/Compare.jsx';
import Tabs from '../components/Tabs.jsx';
import { activitiesOf } from '../logic/activity.js';
import { dayMonth } from '../logic/dates.js';
import { formatNumber, parseNumber } from '../logic/numbers.js';
import { exerciseProgress, weekRows } from '../logic/progress.js';
import { history, mondayOf, weekStats } from '../logic/week.js';

const FIELDS = [['pace', 'Pace of Aging'], ['whoopAge', 'Whoop Age'], ['vo2max', 'VO2max'], ['weightKg', 'Körpergewicht in kg']];
const short = (day) => `${Number(day.slice(8))}.${Number(day.slice(5, 7))}.`;
const signed = (text) => {
  const t = text.trim().replace(/^[−–]/, '-');
  const n = parseNumber(t.replace(/^-/, ''));
  return t.startsWith('-') && n !== null ? -n : n;
};

const ROWS = [
  ['strength', 'Krafttraining'], ['hardMinutes', 'Harte Minuten'], ['easyMinutes', 'Lockere Minuten'], ['core', 'Rückenblock'],
  ['stretch', 'Dehnen'], ['proteinDays', 'Tage mit genug Eiweiß'], ['sport', 'Sport'], ['sauna', 'Sauna'],
];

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

const BW = 310;
const BH = 130;
/** Verlauf groß, mit erstem und letztem Wert beschriftet. */
function BigLine({ points, unit }) {
  const values = points.map((p) => p.value);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const at = (p, i) => [16 + (i / (points.length - 1)) * (BW - 32), max === min ? 60 : 92 - ((p.value - min) / (max - min)) * 62];
  const ends = [0, points.length - 1];
  return (
    <svg className="big" viewBox={`0 0 ${BW} ${BH}`} role="img" aria-label={`Verlauf von ${formatNumber(values[0])} auf ${formatNumber(values.at(-1))} ${unit}`}>
      <path d={`M16 104H${BW - 16}`} />
      <polyline points={points.map((p, i) => at(p, i).join(',')).join(' ')} />
      {points.map((p, i) => { const [x, y] = at(p, i); return <circle key={p.date} cx={x} cy={y} r="5" />; })}
      {ends.map((i) => {
        const [x, y] = at(points[i], i);
        const anchor = i ? 'end' : 'start';
        return <g key={i} textAnchor={anchor}><text x={i ? BW - 8 : 8} y={y - 12}>{formatNumber(points[i].value)}</text><text x={i ? BW - 8 : 8} y="124">{short(points[i].date)}</text></g>;
      })}
    </svg>
  );
}

const Values = ({ points }) => (
  <table><tbody>
    {[...points].reverse().map((p) => <tr key={p.date}><th scope="row">{dayMonth(p.date)}</th><td>{p.best}</td></tr>)}
  </tbody></table>
);

function Hero({ name, unit, points }) {
  const last = points.at(-1);
  return (
    <details className="hero">
      <summary><span>{name}<small>{change(points)}</small></span><strong>{formatNumber(last.value)} {unit}</strong><BigLine points={points} unit={unit} /></summary>
      <Values points={points} />
    </details>
  );
}

const diffOf = (points) => Math.round((points.at(-1).value - points[0].value) * 10) / 10;
const change = (points) => (points.length > 1 ? `${diffOf(points) < 0 ? '−' : '+'}${formatNumber(Math.abs(diffOf(points)))} seit ${dayMonth(points[0].date)}` : 'erster Wert');

function Exercise({ name, unit, points }) {
  const last = points.at(-1);
  return (
    <details>
      <summary>
        <span>{name}<small>{change(points)}</small></span>
        <Line points={points} unit={unit} />
        <strong>{formatNumber(last.value)} {unit}</strong>
      </summary>
      <Values points={points} />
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

function Exercises({ list }) {
  if (!list.length) return <section><p>Nach der ersten Krafteinheit siehst du hier deine Übungen.</p></section>;
  const hero = list.filter((e) => e.points.length > 1).sort((a, b) => b.points.length - a.points.length)[0];
  const others = list.filter((e) => e !== hero);
  return (
    <>
      {hero && <Hero {...hero} />}
      {others.length > 0 && <section className="list">{others.map((e) => <Exercise key={e.id} {...e} />)}</section>}
      <p>Bei Gewichten: errechnetes Maximum für eine Wiederholung. Tippen zeigt die Sätze.</p>
    </>
  );
}

/** Werte von heute. Was Whoop noch nicht ausgewertet hat, fehlt. */
function Whoop({ day }) {
  const values = day ? [
    ['Erholung', day.recovery, (n) => `${n} %`], ['Schlaf', day.sleepMin, (n) => `${Math.floor(n / 60)} Std. ${n % 60} Min.`],
    ['Ruhepuls', day.restingHr, String], ['Schritte', day.steps, (n) => n.toLocaleString('de-DE')],
  ].filter(([, n]) => n != null) : [];
  if (!values.length) return null;
  return (
    <section>
      <h2>Whoop heute</h2>
      <table><tbody>{values.map(([name, n, show]) => <tr key={name}><th scope="row">{name}</th><td>{show(n)}</td></tr>)}</tbody></table>
    </section>
  );
}

function Weeks({ data, today }) {
  const week = weekStats(data, today);
  const plan = history(data);
  // Eiweißtage allein machen noch keine Trainingswoche.
  const rows = ROWS.filter(([key]) => week[key].done > 0 || (week[key].target && key !== 'proteinDays'));
  if (rows.length && week.proteinDays.target && !rows.some(([k]) => k === 'proteinDays')) rows.push(ROWS.find(([k]) => k === 'proteinDays'));
  const units = (monday) => { const w = plan.find((x) => x.monday === monday); return w ? `${w.done} von ${w.planned}` : '–'; };
  return (
    <>
      <section>
        <h2>Diese Woche</h2>
        {rows.length ? (
          <table><tbody>
            {rows.map(([key, name]) => (
              <tr key={key} className={week[key].target && week[key].done >= week[key].target ? 'reached' : ''}><th scope="row">{name}</th>
                <td>{week[key].target ? `${week[key].done} von ${week[key].target}` : week[key].done}</td></tr>
            ))}
          </tbody></table>
        ) : <p>Diese Woche ist nichts geplant.</p>}
      </section>
      <section>
        <h2>Bisherige Wochen</h2>
        <table className="wide-table">
          <thead><tr><th scope="col">Ab</th><th scope="col">Einheiten</th><th scope="col">Dehnen</th><th scope="col">Eiweißtage</th></tr></thead>
          <tbody>{weekRows(data, today).map((w) => <tr key={w.monday}><th scope="row">{short(w.monday)}</th><td>{units(w.monday)}</td><td>{w.stretch}</td><td>{w.protein}</td></tr>)}</tbody>
        </table>
      </section>
    </>
  );
}

const TABS = [['#/fortschritt', 'Übungen'], ['#/fortschritt/koerper', 'Körper'], ['#/fortschritt/wochen', 'Wochen'], ['#/fortschritt/vergleich', 'Vergleich']];

export default function Progress({ store, today, tab, compare }) {
  const list = exerciseProgress(store.get('sets'), store.get('exercises'));
  const data = { sessions: store.get('sessions'), activities: activitiesOf(store), meals: store.get('meals'), settings: store.get('settings')[0] ?? {} };
  return (
    <main>
      <header className="hello"><div><h1>Verlauf</h1></div></header>
      <Tabs label="Bereich" items={TABS} current={tab ? `#/fortschritt/${tab}` : '#/fortschritt'} />
      {tab === 'koerper' ? (
        <>
          <Weekly key={mondayOf(today)} store={store} today={today} />
          <Whoop day={store.get('whoopDays').find((d) => d.date === today)} />
        </>
      ) : tab === 'vergleich' ? <Compare store={store} today={today} compare={compare} /> : tab === 'wochen' ? <Weeks data={data} today={today} /> : <Exercises list={list} />}
    </main>
  );
}
