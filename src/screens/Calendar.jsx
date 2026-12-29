import React, { useState } from 'react';
import { addMonths, dayMonth, monthCells, monthTitle } from '../logic/dates.js';
import { byOrder } from './Day.jsx';

export default function Calendar({ store, today, start, go }) {
  const [month, setMonth] = useState((start ?? today).slice(0, 7));
  const sessions = store.get('sessions').filter((s) => s.status !== 'skipped');
  return (
    <main>
      <header className="bar">
        <button aria-label="Voriger Monat" onClick={() => setMonth(addMonths(month, -1))}>‹</button>
        <h1>{monthTitle(month)}</h1>
        <button aria-label="Nächster Monat" onClick={() => setMonth(addMonths(month, 1))}>›</button>
      </header>
      <div className="grid">
        {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => <b key={d}>{d}</b>)}
        {monthCells(month).map((day, i) => {
          if (!day) return <span key={`leer${i}`} />;
          const list = sessions.filter((s) => s.date === day).sort(byOrder);
          const done = list.filter((s) => s.status === 'done').length;
          const state = !done ? '' : done === list.length ? 'erledigt' : 'teilweise erledigt';
          const label = [dayMonth(day), ...(list.length ? list.map((s) => s.label) : ['frei']), state].filter(Boolean).join(', ');
          return (
            <a key={day} href={`#/tag/${day}`} aria-label={label} aria-current={day === today ? 'date' : undefined}
              className={state === 'erledigt' ? 'done' : ''}>
              {Number(day.slice(8))}
              <i>{list.map((s) => <em key={s.id} className={`${s.kind.split('_')[0]}${s.status === 'done' ? ' ok' : ''}`} />)}</i>
            </a>
          );
        })}
      </div>
      <p className="legend"><em className="strength" /> Kraft <em className="intervals" /> Intervalle <em className="easy" /> Locker <em className="core" /> Rücken <em className="stretch" /> Dehnen</p>
      <button className="wide" onClick={() => go('#/')}>Heute</button>
      <button className="wide" onClick={() => go('#/einstellungen')}>Einstellungen</button>
    </main>
  );
}
