import React from 'react';

const ITEMS = [
  { item: 'creatine', name: 'Kreatin 3–5 g', note: 'täglich', lock: 'Erst nach Freigabe in den Einstellungen' },
  { item: 'protein', name: 'Eiweißpulver', note: 'wenn heute Eiweiß fehlt' },
  { item: 'caffeine', name: 'Koffein', note: 'optional, nur vormittags' },
];

export default function Supplements({ store, date, creatineOk, missing }) {
  const log = store.get('supplementLog');
  return (
    <section>
      <h2>Supplements</h2>
      {ITEMS.map(({ item, name, note, lock }) => {
        const id = `${date}-${item}`;
        const row = log.find((r) => r.id === id);
        const need = item === 'protein' && missing != null ? (missing > 0 ? `heute fehlen noch ${missing} g Eiweiß` : 'heute nicht nötig') : note;
        const locked = !!lock && !creatineOk;
        return (
          <label key={item} className={locked ? 'check locked' : 'check'}>
            <input type="checkbox" disabled={locked} checked={!!row?.taken}
              onChange={(e) => store.put('supplementLog', { ...row, id, date, item, taken: e.target.checked })} />
            <span>{name}<small>{locked ? lock : need}</small></span>
          </label>
        );
      })}
    </section>
  );
}
