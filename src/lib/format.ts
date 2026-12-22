import type { Measure, SetRow } from '../types';

export const num = (n: number | undefined, digits = 2) =>
  n === undefined ? '' : n.toLocaleString('pl-PL', { maximumFractionDigits: digits, useGrouping: n >= 10000 });
/** Wartość do pola edycji: bez odstępów między tysiącami. */
export const plain = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','));

export const date = (t: number) => new Date(t).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
export const shortDate = (t: number) => new Date(t).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
export const fullDate = (t: number) => new Date(t).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });
export const time = (t: number) => new Date(t).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });

export function clock(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}
export function duration(ms: number) {
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function plural(n: number, one: string, few: string, many: string) {
  const d = n % 10, h = n % 100;
  const w = !Number.isInteger(n) ? few : n === 1 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
  return `${num(n)} ${w}`;
}

export function setText(s: Pick<SetRow, 'kg' | 'reps' | 'sec'>, m: Measure) {
  if (m === 'time') return clock(s.sec ?? 0) + (s.kg ? ` (${num(s.kg)} kg)` : '');
  const r = s.reps ?? 0;
  if (m === 'bw_assisted') return `−${num(s.kg ?? 0)}\u00a0×\u00a0${r}`;
  if (m === 'bw_added') return s.kg ? `+${num(s.kg)}\u00a0×\u00a0${r}` : `${r}\u00a0powt.`;
  return m === 'reps' ? `${r}\u00a0powt.` : `${num(s.kg ?? 0)}\u00a0×\u00a0${r}`;
}

export const fold = (s: string) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/\p{M}/gu, '');
