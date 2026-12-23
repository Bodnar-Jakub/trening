import type { Exercise, Item, Measure, SetRow, Workout } from '../types';

export interface Prev {
  sets: SetRow[];
  workout: Workout;
  /** false: wynik z innej siłowni, tylko jako podpowiedź tekstowa. */
  sameGym: boolean;
}

const doneSets = (w: Workout, exerciseId: string) =>
  w.items.filter((i) => i.exerciseId === exerciseId).flatMap((i) => i.sets.filter((s) => s.done));

const index = new WeakMap<Workout[], Map<string, Workout[]>>();
/** Treningi z danym ćwiczeniem w kolejności z listy. Indeks powstaje raz dla każdej wczytanej historii. */
export function sessionsOf(workouts: Workout[], exerciseId: string): Workout[] {
  let by = index.get(workouts);
  if (!by) {
    index.set(workouts, (by = new Map()));
    for (const w of workouts)
      for (const id of new Set(w.items.map((i) => i.exerciseId))) {
        const list = by.get(id);
        if (list) list.push(w); else by.set(id, [w]);
      }
  }
  return by.get(exerciseId) ?? [];
}

export function prevSets(ex: Exercise, gymId: string | undefined, workouts: Workout[], before = Infinity): Prev | undefined {
  let other: Prev | undefined;
  const sorted = sessionsOf(workouts, ex.id).filter((w) => w.start < before).sort((a, b) => b.start - a.start);
  for (const workout of sorted) {
    const sets = doneSets(workout, ex.id);
    if (!sets.length) continue;
    if (!ex.gymSpecific || workout.gymId === gymId) return { sets, workout, sameGym: true };
    other ??= { sets, workout, sameGym: false };
  }
  return other;
}

/** Seria o tym samym numerze i rodzaju (rozgrzewkowa albo robocza). */
export function matchSet(prev: Prev | undefined, sets: SetRow[], index: number): SetRow | undefined {
  const warm = sets[index].type === 'warmup';
  const nth = sets.slice(0, index).filter((s) => (s.type === 'warmup') === warm).length;
  return prev?.sets.filter((s) => (s.type === 'warmup') === warm)[nth];
}

export function prefillItem(item: Item, prev: Prev | undefined): Item {
  return {
    ...item,
    sets: item.sets.map((s, i) => {
      if (s.done || !s.auto) return s;
      const m = prev?.sameGym ? matchSet(prev, item.sets, i) : undefined;
      if (m) return { ...s, kg: m.kg, reps: m.reps, sec: m.sec };
      const t = s.target;
      return { ...s, kg: prev && !prev.sameGym ? undefined : t?.kg, reps: t?.reps, sec: t?.sec };
    }),
  };
}

export function setValid(s: SetRow, m: Measure): boolean {
  if (m === 'time') return (s.sec ?? 0) > 0;
  if (!((s.reps ?? 0) > 0)) return false;
  return m === 'weight_reps' || m === 'bw_assisted' ? s.kg !== undefined : true;
}

export const planDiffers = (plan: Item[], done: Item[]) => {
  const shape = (items: Item[]) => {
    const groups = [...new Set(items.map((i) => i.superset).filter(Boolean))];
    return JSON.stringify(
      items.map((i) => [i.exerciseId, groups.indexOf(i.superset), i.sets.map((s) => s.type)]),
    );
  };
  return shape(plan) !== shape(done);
};

/** Godzina ostatniej zatwierdzonej serii. Cofnięcie serii przywraca poprzednią. */
export const lastSetAt = (items: Item[]) => items.flatMap((i) => i.sets).reduce<number | undefined>((t, s) => (s.done && s.doneAt && s.doneAt > (t ?? 0) ? s.doneAt : t), undefined);
