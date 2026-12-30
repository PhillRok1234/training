import React, { useState } from 'react';
import ActivityForm from './ActivityForm.jsx';
import Capture from './Capture.jsx';
import { countSets, setsSaved } from './Logged.jsx';
import LogReview, { exerciseList } from './LogReview.jsx';
import { activitiesOf } from '../logic/activity.js';
import { toActivity } from '../logic/spoken.js';

const LEVEL = { easy: 'locker', medium: 'mittel', hard: 'hart' };
export const describeActivity = (a) => (a.kind === 'sauna'
  ? !a.rounds ? `${a.minutes} Min.` : `${a.rounds} ${a.rounds === 1 ? 'Gang' : 'Gänge'} je ${a.minutes} Min.${a.tempC ? `, ${a.tempC} Grad` : ''}`
  : [`${a.minutes} Min.`, LEVEL[a.intensity], a.hardMinutes ? `davon ${a.hardMinutes} Min. hart` : '', a.source === 'whoop' ? 'aus Whoop' : ''].filter(Boolean).join(', '));

export default function Activities({ store, date, now, ai }) {
  const [mode, setMode] = useState(null); // 'speak' | 'form'
  const [entries, setEntries] = useState(null);
  const [removed, setRemoved] = useState(null); // { text, back }
  const [drink, setDrink] = useState(false);
  const [count, setCount] = useState(0);
  const list = activitiesOf(store).filter((a) => a.date === date);
  const start = (next) => { setMode(next); setRemoved(null); setDrink(false); setCount(0); };
  const finish = (saved) => { setMode(null); setEntries(null); setDrink(saved.some((e) => e.type === 'sauna')); setCount(countSets(saved)); };

  // Nur die eigene Zeile zurückschreiben, nicht die aus Whoop ergänzten Werte.
  const remove = (id) => {
    const row = store.get('activities').find((a) => a.id === id);
    store.put('activities', { ...row, deleted: true });
    setRemoved({ text: `${row.name} ist gelöscht`, back: () => store.put('activities', row) });
    setDrink(false);
  };
  const hide = (a) => {
    const row = { id: `hide:${a.id}`, date, choice: 'left' };
    store.put('decisions', row);
    setRemoved({ text: `${a.name} ist ausgeblendet`, back: () => store.put('decisions', { ...row, choice: 'taken' }) });
  };

  return (
    <section>
      <h2>Aktivitäten</h2>
      {list.map((a) => (
        <div key={a.id} className="meal">
          <p>{a.name}<small>{describeActivity(a)}</small></p>
          {a.source === 'whoop'
            ? <button className="plain" aria-label={`${a.name} ausblenden`} onClick={() => hide(a)}>Ausblenden</button>
            : <button className="plain" aria-label={`${a.name} löschen`} onClick={() => remove(a.id)}>Löschen</button>}
        </div>
      ))}
      {removed && <div className="head"><p>{removed.text}</p><button onClick={() => { removed.back(); setRemoved(null); }}>Rückgängig</button></div>}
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
