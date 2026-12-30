import React from 'react';

const ITEMS = [
  { item: 'creatine', name: 'Kreatin 3–5 g', note: 'täglich', ok: 'creatineOk', lock: 'Erst nach Freigabe in den Einstellungen' },
  { item: 'protein', name: 'Eiweißpulver', note: 'wenn heute Eiweiß fehlt' },
  { item: 'omega3', name: 'Omega-3', note: 'etwa 1 g EPA + DHA, zum Essen' },
  { item: 'magnesium', name: 'Magnesium', note: 'höchstens 250 mg am Tag', ok: 'magnesiumOk', lock: 'Erst nach dem Bluttest, Freigabe in den Einstellungen' },
  { item: 'vitaminD', name: 'Vitamin D', note: 'Menge nach Blutwert', ok: 'vitaminDOk', lock: 'Erst nach dem Bluttest, Freigabe in den Einstellungen' },
  { item: 'caffeine', name: 'Koffein', note: 'optional, nur vormittags' },
];

export default function Supplements({ store, date, settings, missing }) {
  const log = store.get('supplementLog');
  return (
    <section>
      <h2>Supplements</h2>
      {ITEMS.map(({ item, name, note, ok, lock }) => {
        const id = `${date}-${item}`;
        const row = log.find((r) => r.id === id);
        const need = item === 'protein' && missing != null ? (missing > 0 ? `heute fehlen noch ${missing} g Eiweiß` : 'heute nicht nötig') : note;
        const locked = !!lock && !settings[ok];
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
