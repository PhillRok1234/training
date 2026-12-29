const NUMERIC = new Set(['step_kg', 'weight_kg', 'height_cm']);
const camel = (k) => k.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const snake = (k) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

export const fromDb = (row) =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [camel(k), NUMERIC.has(k) && v !== null ? Number(v) : v]));
export const toDb = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [snake(k), v]));
