import React, { useState } from 'react';
import ActivityForm from './ActivityForm.jsx';
import Capture from './Capture.jsx';
import { countSets, setsSaved } from './Logged.jsx';
import LogReview, { exerciseList } from './LogReview.jsx';
import { toActivity } from '../logic/spoken.js';

const LEVEL = { easy: 'locker', medium: 'mittel', hard: 'hart' };
export const describeActivity = (a) => (a.kind === 'sauna'
  ? `${a.rounds} ${a.rounds === 1 ? 'Gang' : 'Gänge'} je ${a.minutes} Min.${a.tempC ? `, ${a.tempC} Grad` : ''}`
  : [`${a.minutes} Min.`, LEVEL[a.intensity], a.hardMinutes ? `davon ${a.hardMinutes} Min. hart` : ''].filter(Boolean).join(', '));

export default function Activities({ store, date, now, ai }) {
  const [mode, setMode] = useState(null); // 'speak' | 'form'
  const [entries, setEntries] = useState(null);
  const [removed, setRemoved] = useState(null);
  const [drink, setDrink] = useState(false);
  const [count, setCount] = useState(0);
  const list = store.get('activities').filter((a) => a.date === date && !a.deleted);
  const start = (next) => { setMode(next); setRemoved(null); setDrink(false); setCount(0); };
  const finish = (saved) => { setMode(null); setEntries(null); setDrink(saved.some((e) => e.type === 'sauna')); setCount(countSets(saved)); };

  return (
    <section>
      <h2>Aktivitäten</h2>
      {list.map((a) => (
        <div key={a.id} className="meal">
          <p>{a.name}<small>{describeActivity(a)}</small></p>
          <button className="plain" aria-label={`${a.name} löschen`} onClick={() => { store.put('activities', { ...a, deleted: true }); setRemoved(a); setDrink(false); }}>Löschen</button>
        </div>
      ))}
      {removed && <div className="head"><p>{removed.name} ist gelöscht</p><button onClick={() => { store.put('activities', removed); setRemoved(null); }}>Rückgängig</button></div>}
      {count > 0 && <p role="status">{setsSaved(count)}</p>}
      {drink && <p role="status">Trink jetzt mindestens einen halben Liter Wasser.</p>}
      {entries ? <LogReview entries={entries} store={store} date={date} now={now} onSaved={finish} onClose={() => finish([])} />
        : mode === 'speak' ? <Capture mode="log" label="Was hast du gemacht?" ai={ai} extra={{ exercises: exerciseList(store.get('exercises')) }} onResult={(r) => setEntries(r.entries)} onClose={() => setMode(null)} />
          : mode === 'form' ? <ActivityForm onSave={(entry) => { store.put('activities', toActivity(entry, date)); finish([entry]); }} onClose={() => setMode(null)} />
            : (
              <div className="row">
                <button onClick={() => start('speak')}>Einheit einsprechen</button>
                <button onClick={() => start('form')}>Aktivität oder Sauna eintragen</button>
              </div>
            )}
    </section>
  );
}
