import React, { useCallback, useEffect, useRef, useState } from 'react';
import { activitiesOf } from '../logic/activity.js';
import { compareWeek } from '../logic/compare.js';
import { addDays } from '../logic/schedule.js';
import { mondayOf } from '../logic/week.js';

const VALUES = [['units', 'unitsTarget', 'Einheiten'], ['hardMinutes', 'hardTarget', 'Harte Minuten'], ['proteinDays', 'proteinTarget', 'Eiweißtage'], ['stretch', 'stretchTarget', 'Dehnen']];

const weeksOf = (today) => [addDays(mondayOf(today), -7), mondayOf(today)];
const ownRows = (store, today) => {
  const data = { sessions: store.get('sessions'), activities: activitiesOf(store), meals: store.get('meals'), settings: store.get('settings')[0] ?? {} };
  return weeksOf(today).map((monday) => compareWeek(data, monday));
};

/** Hält die eigenen Werte beim Server aktuell, solange der Vergleich eingeschaltet ist. */
export function usePublish(store, today, compare) {
  const sent = useRef({});
  useEffect(() => {
    if (!compare || !store.get('settings')[0]?.compare) return undefined;
    const rows = ownRows(store, today);
    const text = JSON.stringify(rows);
    if (sent.current.to === compare && sent.current.text === text) return undefined;
    // Kurz warten, damit mehrere Änderungen hintereinander nur einmal gesendet werden.
    const timer = setTimeout(() => {
      // Ohne Netz bleibt es beim alten Stand, der nächste Anlass versucht es erneut.
      compare.publish(rows).then(() => { sent.current = { to: compare, text }; }, () => {});
    }, 1000);
    return () => clearTimeout(timer);
  });
}

function Person({ name, row, value, target, mine }) {
  const share = row?.[target] ? Math.min(100, (row[value] / row[target]) * 100) : 0;
  return (
    <li className={mine ? 'mine' : ''}>
      <span>{name}</span><b>{!row ? 'noch keine Werte' : row[target] ? `${row[value]} von ${row[target]}` : row[value]}</b>
      <i aria-hidden="true"><u style={{ width: `${share}%` }} /></i>
    </li>
  );
}

export default function Compare({ store, today, compare }) {
  const settings = store.get('settings')[0] ?? {};
  const on = !!settings.compare;
  const [last, thisWeek] = weeksOf(today);
  const [week, setWeek] = useState(thisWeek);
  const [others, setOthers] = useState(null);
  const [failed, setFailed] = useState(false);
  const run = useRef(0);
  const load = useCallback(async () => {
    const mine = ++run.current;
    setFailed(false);
    try {
      // Erst wenn das Einschalten beim Server ist, gibt er Werte heraus.
      await store.flush();
      const rows = await compare.load([last, thisWeek]);
      if (mine === run.current) setOthers(rows);
    } catch { if (mine === run.current) setFailed(true); }
  }, [store, compare, last, thisWeek]);
  useEffect(() => {
    if (!on || !compare) return undefined;
    load();
    const seen = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', seen);
    return () => { run.current++; document.removeEventListener('visibilitychange', seen); };
  }, [on, compare, load]);
  const turn = (value) => { setOthers(null); store.put('settings', { ...settings, compare: value }); };

  if (!on) {
    return (
      <section>
        <h2>Vergleich</h2>
        <p>Vergleicht euch Woche für Woche. Wer den Vergleich auch eingeschaltet hat, sieht von dir den Vornamen und vier Werte mit Ziel: Einheiten, harte Minuten, Eiweißtage und Dehnen.</p>
        <p>In den harten Minuten kann Sport aus Whoop stecken. Gewicht, Mahlzeiten, Erholung und Schlaf bleiben bei dir.</p>
        <button className="go" onClick={() => turn(true)}>Vergleich einschalten</button>
      </section>
    );
  }
  const own = ownRows(store, today).find((r) => r.id === week);
  const people = [...new Set((others ?? []).map((r) => r.userId))].map((id) => {
    const rows = others.filter((r) => r.userId === id).sort((a, b) => (a.id < b.id ? 1 : -1));
    return { id, name: rows[0].name ?? 'Ohne Namen', row: rows.find((r) => r.id === week) };
  }).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return (
    <>
      <div className="row">
        {[[thisWeek, 'Diese Woche'], [last, 'Letzte Woche']].map(([monday, name]) => <button key={monday} aria-pressed={week === monday} onClick={() => setWeek(monday)}>{name}</button>)}
      </div>
      {failed && <section><p role="alert">Die Werte der anderen konnten nicht geladen werden.</p><button className="wide" onClick={load}>Noch einmal versuchen</button></section>}
      {others && !people.length && <section><p>Noch macht niemand mit. Dein Buddy schaltet den Vergleich in der eigenen App ein, unter Verlauf und dann Vergleich.</p></section>}
      <div className="duel">
        {VALUES.map(([value, target, title]) => (
          <section key={value}>
            <h2>{title}</h2>
            <ul>
              <Person mine name={settings.name || 'Du'} row={own} value={value} target={target} />
              {people.map((p) => <Person key={p.id} name={p.name} row={p.row} value={value} target={target} />)}
            </ul>
          </section>
        ))}
      </div>
      <button className="plain wide" onClick={() => turn(false)}>Vergleich ausschalten</button>
    </>
  );
}
