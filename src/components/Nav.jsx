import React, { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

const TILES = [
  ['essen/neu', 'food', 'Essen', 'sprechen, Foto oder Text'], ['essen/hand', 'pen', 'Essen von Hand', 'mit eigenen Werten'],
  ['training/einheit', 'mic', 'Einheit einsprechen', '„3 mal 10 Liegestütze“'], ['training/sport', 'sport', 'Sport oder Sauna', 'Tennis, Radfahren, …'],
];

function Sheet({ today, go, close }) {
  const first = useRef(null);
  useEffect(() => {
    first.current?.focus();
    const key = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Eintragen">
        <div className="head"><h2>Eintragen</h2><button onClick={close}>Schließen</button></div>
        <div className="tiles">
          {TILES.map(([to, icon, name, note], i) => (
            <button key={to} ref={i ? null : first} onClick={() => { close(); go(`#/tag/${today}/${to}`); }}>
              <i className={`dot c${i}`}><Icon name={icon} /></i><b>{name}</b><small>{note}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Nav({ route, day, today, go }) {
  const [adding, setAdding] = useState(false);
  // Ein anderer Tag oder die Einstellungen sind keiner der vier Punkte.
  const here = route === 'tag' && day !== today ? null : route ?? '';
  const link = ([key, href, name, icon]) => <a key={key} href={href} aria-current={here === key ? 'page' : undefined}><Icon name={icon} />{name}</a>;
  return (
    <>
      <nav aria-label="Menü">
        {[['', '#/', 'Start', 'home'], ['kalender', '#/kalender', 'Kalender', 'calendar']].map(link)}
        <button className="add" aria-label="Eintragen" onClick={() => setAdding(true)}><Icon name="plus" size={28} /></button>
        {[['tag', `#/tag/${today}`, 'Heute', 'today'], ['fortschritt', '#/fortschritt', 'Verlauf', 'bars']].map(link)}
      </nav>
      {adding && <Sheet today={today} go={go} close={() => setAdding(false)} />}
    </>
  );
}
