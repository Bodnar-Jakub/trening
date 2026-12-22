import type { Measure, SetRow } from '../types';

/** Szacowany ciężar maksymalny (Epley), wiarygodny tylko do 12 powtórzeń. */
export function e1rm(kg: number, reps: number): number | undefined {
  if (reps < 1 || reps > 12 || kg <= 0) return undefined;
  return reps === 1 ? kg : kg * (1 + reps / 30);
}

export const setVolume = (s: Pick<SetRow, 'kg' | 'reps'>, m: Measure) =>
  m === 'weight_reps' || m === 'bw_added' ? (s.kg ?? 0) * (s.reps ?? 0) : 0;

/** Talerze na jedną stronę: najbliższy osiągalny ciężar nie większy niż cel, najmniej talerzy. */
export function plates(target: number, bar: number, available: number[]) {
  const UNIT = 0.05;
  const goal = Math.max(0, Math.floor((target - bar) / 2 / UNIT + 1e-6));
  const sizes = available
    .map((kg) => ({ kg, u: Math.round(kg / UNIT) }))
    .filter((p) => p.u > 0)
    .sort((a, b) => b.kg - a.kg);
  const count = new Array<number>(goal + 1).fill(Infinity);
  const last = new Array<number>(goal + 1).fill(-1);
  count[0] = 0;
  for (let i = 1; i <= goal; i++)
    sizes.forEach((p, k) => {
      if (p.u <= i && count[i - p.u] + 1 < count[i]) {
        count[i] = count[i - p.u] + 1;
        last[i] = k;
      }
    });
  let at = goal;
  while (count[at] === Infinity) at--;
  const total = round2(bar + 2 * at * UNIT);
  const side: number[] = [];
  for (let i = at; i > 0; i -= sizes[last[i]].u) side.push(sizes[last[i]].kg);
  side.sort((a, b) => b - a);
  return { side, total, missing: round2(target - total) };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function warmup(work: number, bar: number, steps: { pct: number; reps: number }[]) {
  const out: { kg: number; reps: number }[] = [];
  for (const { pct, reps } of steps) {
    const kg = pct === 0 ? bar : Math.round((work * pct) / 100 / 2.5) * 2.5;
    if (kg <= 0 || kg < bar || kg >= work || out.some((o) => o.kg >= kg)) continue;
    out.push({ kg, reps });
  }
  return out;
}

export function weekStart(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
export function addWeeks(ts: number, n: number) {
  const d = new Date(ts);
  d.setDate(d.getDate() + 7 * n);
  return d.getTime();
}

export function parseNum(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (!/^(\d{1,5}(\.\d*)?|\.\d+)$/.test(t)) return undefined;
  return round2(Number(t));
}
