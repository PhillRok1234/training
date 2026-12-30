import React from 'react';

/** Unterseiten als Umschalter. items: [adresse, name] */
export default function Tabs({ items, current, label }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {items.map(([href, name]) => <a key={href} href={href} aria-current={href === current ? 'true' : undefined}>{name}</a>)}
    </div>
  );
}
