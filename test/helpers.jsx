import React from 'react';
import { render } from '@testing-library/react';
import { createStore } from '../src/lib/store.js';
import { catalog } from '../src/data/catalog.js';
import { buildPlan } from '../src/logic/schedule.js';
import App from '../src/App.jsx';

export function makeStore({ settings, sets = [], sessions, meals = [], activities = [], decisions = [], weekly = [], whoopDays = [], whoopWorkouts = [] } = {}) {
  const m = new Map();
  const data = {
    exercises: catalog,
    settings: [{ id: 'settings', backOk: false, creatineOk: false, weightKg: null, heightCm: null, ...settings }],
    sessions: sessions ?? buildPlan().map((s) => ({ place: 'gym', items: null, status: 'planned', finishedAt: null, ...s })),
    sets, supplementLog: [], meals, activities, decisions, weekly, whoopDays, whoopWorkouts,
  };
  m.set('training.v1', JSON.stringify({ tables: data, queue: [] }));
  const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  const remote = { upsert: vi.fn(async () => {}), fetchAll: async (t) => data[t] };
  return createStore({ remote, storage });
}
export const beeper = () => ({ start: vi.fn(async () => true), schedule: vi.fn(), cancel: vi.fn(), stop: vi.fn(), running: () => true });
export function open(hash, { store = makeStore(), now = () => new Date('2027-01-05T09:00:00+01:00'), beep = beeper(), ai = {}, whoop = { sync: () => new Promise(() => {}) }, compare } = {}) {
  window.location.hash = hash;
  render(<App store={store} now={now} beeper={beep} onLogout={() => {}} whoop={whoop} compare={compare}
    ai={{ analyze: vi.fn(async () => { throw new Error('unerwarteter KI-Aufruf'); }), speech: { available: false }, shrink: async () => ({ mediaType: 'image/jpeg', data: 'AAAA' }), ...ai }} />);
  return { store, beep };
}
window.scrollTo = () => {}; // jsdom kann nicht scrollen
