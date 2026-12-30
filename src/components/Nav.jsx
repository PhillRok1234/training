import React from 'react';

export default function Nav({ route, day, today }) {
  // Ein anderer Tag oder die Einstellungen sind keiner der vier Punkte.
  const here = route === 'tag' && day !== today ? null : route ?? '';
  const items = [['', '#/', 'Übersicht'], ['tag', `#/tag/${today}`, 'Heute'], ['kalender', '#/kalender', 'Kalender'], ['fortschritt', '#/fortschritt', 'Fortschritt']];
  return (
    <nav>
      {items.map(([key, href, name]) => <a key={key} href={href} aria-current={here === key ? 'page' : undefined}>{name}</a>)}
    </nav>
  );
}
