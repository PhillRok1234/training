import React from 'react';

const ITEMS = [
  { item: 'creatine', name: 'Kreatin 3–5 g', note: 'täglich', ok: 'creatineOk', lock: 'Erst nach Freigabe in den Einstellungen' },
  { item: 'protein', name: 'Eiweißpulver', note: 'wenn heute Eiweiß fehlt' },
  { item: 'omega3', name: 'Omega-3', note: 'etwa 1 g EPA + DHA, zum Essen' },
  { item: 'probiotics', name: 'Probiotika', note: 'Menge laut Packung' },
  { item: 'magnesium', name: 'Magnesium', note: 'höchstens 250 mg am Tag', ok: 'magnesiumOk', lock: 'Erst nach dem Bluttest, Freigabe in den Einstellungen' },
  { item: 'vitaminD', name: 'Vitamin D', note: 'Menge nach Blutwert', ok: 'vitaminDOk', lock: 'Erst nach dem Bluttest, Freigabe in den Einstellungen' },
  { item: 'caffeine', name: 'Koffein', note: 'optional, nur vormittags' },
];

/** compact: nur Freigegebenes, als kleine Knöpfe für die Startseite */
export default function Supplements({ store, date, settings, missing, compact }) {
  const log = store.get('supplementLog');
  const toggle = (item) => (e) => {
    const id = `${date}-${item}`;
    store.put('supplementLog', { ...log.find((r) => r.id === id), id, date, item, taken: e.target.checked });
  };
  if (compact) {
    return (
      <div className="chips" role="group" aria-label="Supplements">
        {ITEMS.filter(({ ok }) => !ok || settings[ok]).map(({ item, name }) => (
          <label key={item}><input type="checkbox" checked={!!log.find((r) => r.id === `${date}-${item}`)?.taken} onChange={toggle(item)} /><span>{name.replace(/ \d.*/, '')}</span></label>
        ))}
      </div>
    );
  }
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
            <input type="checkbox" disabled={locked} checked={!!row?.taken} onChange={toggle(item)} />
            <span>{name}<small>{locked ? lock : need}</small></span>
          </label>
        );
      })}
    </section>
  );
}
