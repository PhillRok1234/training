/** Liest „12,5“ und „12.5“. Leer ergibt null, Unlesbares NaN. */
export function parseNumber(text) {
  const t = String(text).trim().replace(',', '.');
  if (!t) return null;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
export const formatNumber = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
