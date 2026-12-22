import { L } from './lib/i18n';
import { db, patchSettings } from './db';
import { matchSet, prefillItem, prevSets, setValid } from './lib/history';
import { go } from './router';
import { setActive, type Data } from './store';
import { uid, type ActiveWorkout, type Exercise, type Item, type Plan, type SetRow, type Workout } from './types';

export const blankSet = (p: Partial<SetRow> = {}): SetRow => ({ id: uid(), type: 'normal', done: false, auto: true, ...p });

/** Tyle serii dostaje dodane ćwiczenie, które nie ma jeszcze historii. */
export const NEW_SETS = 2;

export function freshItem(ex: Exercise, gymId: string | undefined, workouts: Workout[]): Item {
  const prev = prevSets(ex, gymId, workouts);
  const sets = prev ? prev.sets.map((s) => blankSet({ type: s.type })) : Array.from({ length: NEW_SETS }, () => blankSet());
  return prefillItem({ id: uid(), exerciseId: ex.id, notes: '', sets }, prev);
}

/** Kopia ćwiczeń z nowymi identyfikatorami; superserie zostają połączone. */
function copyItems(items: Item[], mapSet: (s: SetRow) => SetRow): Item[] {
  const groups = new Map<string, string>();
  return items.map((i) => {
    const { superset, ...rest } = i;
    if (superset && !groups.has(superset)) groups.set(superset, uid());
    return { ...rest, id: uid(), ...(superset && { superset: groups.get(superset) }), sets: i.sets.map(mapSet) };
  });
}

/** Ćwiczenia treningu jako wzór planu: tylko wykonane serie, bez RPE. */
export const toPlanItems = (items: Item[]) =>
  copyItems(
    items.map((i) => ({ ...i, sets: i.sets.filter((s) => s.done) })).filter((i) => i.sets.length),
    (s) => ({ id: uid(), type: s.type, kg: s.kg, reps: s.reps, sec: s.sec, done: false }),
  );

export const refill = (items: Item[], gymId: string | undefined, d: Data) =>
  items.map((i) => {
    const ex = d.exs.get(i.exerciseId);
    return ex ? prefillItem(i, prevSets(ex, gymId, d.workouts)) : i;
  });

export async function startWorkout(d: Data, gymId: string | undefined, from?: { name: string; items: Item[]; planId?: string }) {
  const h = new Date().getHours();
  const items = copyItems(from?.items ?? [], (s) =>
    blankSet({ type: s.type, target: { kg: s.kg, reps: s.reps, sec: s.sec } }));
  await setActive({
    id: uid(),
    name: from?.name ?? (h < 12 ? L('Morning workout', 'Trening poranny') : h < 18 ? L('Afternoon workout', 'Trening popołudniowy') : L('Evening workout', 'Trening wieczorny')),
    start: Date.now(), end: 0, notes: '', gymId, planId: from?.planId,
    items: refill(items, gymId, d),
  });
  await patchSettings({ lastGymId: gymId });
}

export async function finishWorkout(a: ActiveWorkout, end: number, plan?: Plan) {
  const items = a.items
    .map((i) => ({ ...i, sets: i.sets.filter((s) => s.done).map(({ auto: _a, target: _t, doneAt: _d, ...s }) => s) }))
    .filter((i) => i.sets.length);
  await db.transaction('rw', db.workouts, db.plans, db.kv, async () => {
    await db.workouts.put({ ...a, end, items });
    if (plan) await db.plans.put({ ...plan, items: toPlanItems(items) });
    await db.kv.delete('active');
  });
  await setActive(undefined);
}

export function newSet(item: Item, ex: Exercise, gymId: string | undefined, workouts: Workout[]): SetRow {
  const last = item.sets.at(-1);
  const s = blankSet();
  const sets = [...item.sets, s];
  const prev = prevSets(ex, gymId, workouts);
  const m = prev?.sameGym ? matchSet(prev, sets, sets.length - 1) : undefined;
  const from = m ?? (last?.type === 'warmup' ? undefined : last);
  return { ...s, kg: from?.kg, reps: from?.reps, sec: from?.sec, target: { kg: from?.kg, reps: from?.reps, sec: from?.sec } };
}

/** Zatwierdza serię i przenosi ciężar do następnych, jeszcze pustych serii tego samego rodzaju. */
export function toggleDone(item: Item, setId: string, ex: Exercise): Item {
  const at = item.sets.findIndex((s) => s.id === setId);
  const cur = item.sets[at];
  if (!cur.done && !setValid(cur, ex.measure)) return item;
  return {
    ...item,
    sets: item.sets.map((s, i) => {
      if (i === at) return { ...s, done: !s.done, doneAt: s.done ? undefined : Date.now(), auto: false };
      const same = (s.type === 'warmup') === (cur.type === 'warmup') && cur.type !== 'warmup';
      return !cur.done && i > at && same && !s.done && s.auto && s.kg === undefined ? { ...s, kg: cur.kg } : s;
    }),
  };
}

/** Zaczyna trening (pusty, z planu albo jako powtórkę) i otwiera go. Pyta, jeśli inny jest w toku. */
export async function begin(d: Data, active: ActiveWorkout | undefined, gymId: string | undefined, from?: { name: string; items: Item[]; planId?: string }) {
  if (active && !confirm(L('Another workout is in progress. Discard it and start a new one?', 'Trwa już inny trening. Odrzucić go i zacząć nowy?'))) return;
  await startWorkout(d, gymId, from && { name: from.name, items: from.items, planId: d.plans.some((p) => p.id === from.planId) ? from.planId : undefined });
  go('active');
}
