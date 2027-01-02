import React, { useRef } from 'react';
import { activitiesOf } from '../logic/activity.js';
import { applySuggestion, canUndo, suggest, undoOf } from '../logic/suggest.js';

/** Vorschläge zur Anpassung. Mit `date` nur die für Einheiten dieses Tages. */
export default function Suggestions({ store, today, date }) {
  const last = useRef(0);
  const sessions = store.get('sessions');
  const find = (id) => sessions.find((s) => s.id === id);
  const running = sessions.filter((s) => Object.keys(store.run(s.id)).length).map((s) => s.id);
  const list = suggest({
    sessions, sets: store.get('sets'), activities: activitiesOf(store), whoopDays: store.get('whoopDays'), decisions: store.get('decisions'), running,
  }, today).filter((s) => !date || find(s.sessionId).date === date);
  const begun = (id) => running.includes(id) || store.get('sets').some((s) => s.sessionId === id);
  const taken = store.get('decisions').filter((d) => canUndo(d, find(d.sessionId), begun(d.sessionId))
    && (date ? [find(d.sessionId).date, d.undo.before.date].includes(date) : d.date === today));
  // Ein zweiter schneller Tipp würde sonst treffen, was inzwischen an dieser Stelle steht.
  const tooFast = () => {
    if (Date.now() - last.current < 400) return true;
    last.current = Date.now();
    return false;
  };
  const decide = (s, choice) => {
    if (tooFast()) return;
    const session = find(s.sessionId);
    if (choice === 'taken') store.put('sessions', applySuggestion(s, session));
    store.put('decisions', { id: s.id, date: today, choice, sessionId: s.sessionId, triggerId: s.triggerId, undo: choice === 'taken' ? undoOf(s, session) : null });
  };
  const undo = (d) => {
    if (tooFast()) return;
    store.put('sessions', { ...find(d.sessionId), ...d.undo.before });
    store.put('decisions', { ...d, choice: 'left', undo: null });
  };
  if (!list.length && !taken.length) return null;
  return (
    <section className={list.length ? 'suggest' : ''}>
      {list.length > 0 && <h2>{list.length === 1 ? 'Vorschlag für deinen Plan' : 'Vorschläge für deinen Plan'}</h2>}
      {list.map((s) => (
        <div key={s.id} className="item">
          <p>{s.text}</p>
          <div className="row">
            <button className="go" aria-label={`${s.yes}: ${s.label}`} onClick={() => decide(s, 'taken')}>{s.yes}</button>
            <button aria-label={`${s.no}: ${s.label}`} onClick={() => decide(s, 'left')}>{s.no}</button>
          </div>
        </div>
      ))}
      {taken.length > 0 && <h2>Geändert</h2>}
      {taken.map((d) => (
        <div key={d.id} className="head item">
          <p>{d.undo.label}<small>{d.undo.text}</small></p>
          <button className="plain" aria-label={`Rückgängig: ${d.undo.label}`} onClick={() => undo(d)}>Rückgängig</button>
        </div>
      ))}
    </section>
  );
}
