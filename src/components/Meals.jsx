import React, { useEffect, useRef, useState } from 'react';
import Capture from './Capture.jsx';
import Ring from './Ring.jsx';
import { newId } from '../lib/id.js';
import { bonusOf } from '../logic/activity.js';
import { formatNumber, parseNumber } from '../logic/numbers.js';
import { amountFactor, dayTotals, frequent, mealsOn, sumItems, targets } from '../logic/nutrition.js';

const VALUES = [['kcal', 'kcal'], ['proteinG', 'Eiweiß'], ['carbsG', 'Kohlenhydrate'], ['fatG', 'Fett']];
const round = (n, key) => (key === 'kcal' ? Math.round(n) : Math.round(n * 10) / 10);
const EMPTY = { name: '', amount: '', kcal: null, proteinG: null, carbsG: null, fatG: null };
/** Eine Zeile im Vorschlag. base ist der Stand, von dem aus geänderte Mengen umgerechnet werden. */
const toRow = (item) => ({ name: item.name, amount: item.amount, base: item, ...Object.fromEntries(VALUES.map(([k]) => [k, formatNumber(item[k])])) });
const read = (row) => ({ name: row.name.trim(), amount: row.amount.trim(), ...Object.fromEntries(VALUES.map(([k]) => [k, parseNumber(row[k]) ?? 0])) });

function Review({ meal, onSave, onClose }) {
  const [title, setTitle] = useState(meal.title);
  const [rows, setRows] = useState(() => meal.items.map(toRow));
  const [alert, setAlert] = useState('');
  const items = rows.map(read);
  const readable = items.every((i) => VALUES.every(([k]) => !Number.isNaN(i[k])));
  const total = sumItems(items);

  const change = (index, part) => setRows(rows.map((r, i) => (i === index ? { ...r, ...part } : r)));
  const setAmount = (index, amount) => {
    const { base } = rows[index];
    const f = amountFactor(base.amount, amount);
    change(index, { amount, ...Object.fromEntries(VALUES.map(([k]) => [k, formatNumber(base[k] == null ? null : round(base[k] * f, k))])) });
  };
  const setValue = (index, key, text) => {
    const next = { ...rows[index], [key]: text };
    const item = read(next);
    // Von Hand Geändertes ist die neue Grundlage für spätere Mengenänderungen.
    change(index, { [key]: text, ...(Number.isNaN(item[key]) ? {} : { base: { ...item, amount: next.amount } }) });
  };
  const save = () => {
    if (!readable) { setAlert('Bitte nur Zahlen eintragen.'); return; }
    const name = title.trim() || items[0]?.name;
    if (!name || !rows.length) { setAlert('Bitte einen Namen eintragen.'); return; }
    onSave({ title: name, items: items.map((i) => ({ ...i, name: i.name || name })), ...total });
  };
  return (
    <div className="review">
      <label className="field">Name der Mahlzeit<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      {rows.map((r, i) => {
        const tag = r.name.trim() || i + 1;
        return (
          <fieldset key={i}>
            <div className="fields">
              <label>Bestandteil<input value={r.name} onChange={(e) => change(i, { name: e.target.value })} /></label>
              <label>Menge<input aria-label={`Menge ${tag}`} value={r.amount} onChange={(e) => setAmount(i, e.target.value)} /></label>
            </div>
            <div className="fields four">
              {VALUES.map(([key, name]) => (
                <label key={key}>{name === 'Kohlenhydrate' ? 'Kohlenh.' : name}<input aria-label={`${name} ${tag}`} inputMode="decimal" value={r[key]} onChange={(e) => setValue(i, key, e.target.value)} /></label>
              ))}
            </div>
            {rows.length > 1 && <button className="plain" onClick={() => setRows(rows.filter((_, k) => k !== i))}>{tag} entfernen</button>}
          </fieldset>
        );
      })}
      <button className="plain wide" onClick={() => setRows([...rows, toRow(EMPTY)])}>Bestandteil ergänzen</button>
      {readable && <p>Zusammen {Math.round(total.kcal)} kcal und {formatNumber(total.proteinG)} g Eiweiß</p>}
      {alert && <p role="alert">{alert}</p>}
      <button className="go" onClick={save}>Speichern</button>
      <button className="plain wide" onClick={onClose}>Verwerfen</button>
    </div>
  );
}

function Bar({ name, value, target, unit, small }) {
  const now = Math.round(value);
  return (
    <div className={small ? 'meter small' : 'meter'}>
      <div className="head"><span>{name}</span><span>{now} von {target} {unit}</span></div>
      <div role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={target} aria-valuenow={now}><i style={{ width: `${Math.min(100, target ? (value / target) * 100 : 0)}%` }} /></div>
    </div>
  );
}

export function Intake({ meals, settings, date, short, bonus = 0 }) {
  const goal = targets(settings, Number(date.slice(0, 4)), bonus);
  const total = dayTotals(meals, date);
  if (!goal) {
    const missing = [['heightCm', 'Größe'], ['weightKg', 'Gewicht'], ['birthYear', 'Geburtsjahr'], ['sex', 'Rechenformel']].filter(([key]) => !settings[key]).map(([, name]) => name);
    return (
      <div className={short ? '' : 'card'}>
        <p>Bisher {Math.round(total.kcal)} kcal und {formatNumber(total.proteinG)} g Eiweiß</p>
        <p><a href="#/einstellungen">{`Für dein Tagesziel fehlt noch: ${missing.join(', ')}`}</a></p>
      </div>
    );
  }
  if (short) return <Bar name="Eiweiß" value={total.proteinG} target={goal.proteinG} unit="g" />;
  const eaten = Math.round(total.proteinG);
  const open = Math.max(0, goal.proteinG - eaten);
  return (
    <>
      <section className="hero protein">
        <Ring size={124} width={12} part={goal.proteinG ? total.proteinG / goal.proteinG : 0}
          role="progressbar" aria-label="Eiweiß" aria-valuemin={0} aria-valuemax={goal.proteinG} aria-valuenow={eaten}><b>{eaten} g</b></Ring>
        <div><h2>{open ? `Noch ${open} g Eiweiß` : 'Eiweißziel erreicht'}</h2><p>{eaten} von {goal.proteinG} g</p></div>
      </section>
      <section>
        <div className="three">
          <Bar small name="Kalorien" value={total.kcal} target={goal.kcal} unit="kcal" />
          <Bar small name="Kohlenhydrate" value={total.carbsG} target={goal.carbsG} unit="g" />
          <Bar small name="Fett" value={total.fatG} target={goal.fatG} unit="g" />
        </div>
        {bonus > 0 && <p>Darin {bonus} kcal für Sport.</p>}
      </section>
    </>
  );
}

export default function Meals({ store, date, settings, now, ai, action, onSettled = () => {} }) {
  const [capturing, setCapturing] = useState(false);
  const [draft, setDraft] = useState(null); // Mahlzeit, noch nicht gespeichert
  const [removed, setRemoved] = useState(null);
  const meals = store.get('meals');
  const list = mealsOn(meals, date).sort((a, b) => (a.eatenAt < b.eatenAt ? -1 : 1));

  const fresh = (part) => ({ id: newId(`${date}-meal`), date, eatenAt: now().toISOString(), deleted: false, ...part });
  const open = (meal) => { setCapturing(false); setRemoved(null); setDraft(meal); };
  const byHand = () => open(fresh({ title: '', items: [EMPTY], source: 'text' }));
  useEffect(() => {
    if (action === 'neu') { setDraft(null); setRemoved(null); setCapturing(true); }
    if (action === 'hand') byHand();
    if (action) window.scrollTo?.(0, 0);
  }, [action]);
  const last = useRef({});
  /** Der zweite Tipp eines Doppeltippens trifft den neu gezeichneten Knopf, deshalb zählt die Zeit. */
  const repeat = (m) => {
    const at = now().getTime();
    if (last.current.title === m.title && at - last.current.at < 1000) return;
    last.current = { title: m.title, at };
    put(fresh({ title: m.title, items: m.items, kcal: m.kcal, proteinG: m.proteinG, carbsG: m.carbsG, fatG: m.fatG, source: 'repeat' }));
  };
  const discard = () => { setDraft(null); onSettled(); };
  const put = (meal) => { store.put('meals', meal); discard(); };

  // Beim Eintragen zählt nur das Formular, sonst steht es unter dem Bildschirmrand.
  const busy = capturing || !!draft;
  return (
    <>
      {!busy && <Intake meals={meals} settings={settings} date={date} bonus={bonusOf(store, date)} />}
    <section>
      <h2>{busy ? 'Essen eintragen' : 'Gegessen'}</h2>
      {!list.length && !busy && <p>Noch nichts eingetragen.</p>}
      {!busy && list.map((m) => (
        <div key={m.id} className="meal">
          <p>{m.title}<small>{Math.round(m.kcal)} kcal, {formatNumber(m.proteinG)} g Eiweiß</small></p>
          <button className="plain" aria-label={`${m.title} ändern`} onClick={() => open(m)}>Ändern</button>
          <button className="plain" aria-label={`${m.title} löschen`} onClick={() => { store.put('meals', { ...m, deleted: true }); setDraft(null); setRemoved(m); }}>Löschen</button>
        </div>
      ))}
      {removed && <div className="head"><p>{removed.title} ist gelöscht</p><button onClick={() => { store.put('meals', removed); setRemoved(null); }}>Rückgängig</button></div>}
      {draft && <Review key={draft.id} meal={draft} onSave={(part) => put({ ...draft, ...part })} onClose={discard} />}
      {capturing && (
        <Capture mode="meal" label="Was hast du gegessen?" ai={ai} onClose={() => { setCapturing(false); onSettled(); }}
          onResult={({ title, items }, source) => open(fresh({ title, items, source }))} />
      )}
      {!busy && (
        <>
          <button className="go" onClick={() => { setRemoved(null); setCapturing(true); }}>Essen eintragen</button>
          <div className="row">
            <button onClick={byHand}>Von Hand</button>
            {frequent(meals).map((m) => (
              <button key={m.id} onClick={() => repeat(m)}>Nochmal: {m.title}</button>
            ))}
          </div>
        </>
      )}
    </section>
    </>
  );
}
