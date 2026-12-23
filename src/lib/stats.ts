import { clock, num } from './format';
import { L } from './i18n';
import type { Exercise, Muscle, Plan, SetRow, Workout } from '../types';
import { sessionsOf } from './history';
import { addWeeks, e1rm, setVolume, weekStart } from './calc';

export type Kind = 'kg' | 'e1rm' | 'volume' | 'reps' | 'sec' | 'assist';
export const KINDS: Record<Kind, { label: string; unit: string }> = {
  kg: { get label() { return L('Heaviest weight', 'Największy ciężar'); }, unit: 'kg' },
  e1rm: { get label() { return L('Estimated 1RM', 'Szacowane 1RM'); }, unit: 'kg' },
  volume: { get label() { return L('Best set (volume)', 'Najlepsza seria (objętość)'); }, unit: 'kg' },
  reps: { get label() { return L('Most reps', 'Najwięcej powtórzeń'); }, get unit() { return L('reps', 'powt.'); } },
  sec: { get label() { return L('Longest time', 'Najdłuższy czas'); }, unit: 's' },
  assist: { get label() { return L('Least assistance', 'Najmniejsze wspomaganie'); }, unit: 'kg' },
};
export const recordValue = (kind: Kind, v: number) => (kind === 'sec' ? clock(v) : `${num(v, 1)} ${KINDS[kind].unit}`);
export type ExMap = Map<string, Exercise>;

export const kindsFor = (ex: Exercise): Kind[] =>
  ({
    weight_reps: ['kg', 'e1rm', 'volume'],
    bw_added: ['reps', 'kg'],
    bw_assisted: ['assist'],
    reps: ['reps'],
    time: ['sec'],
  })[ex.measure] as Kind[];

const counts = (s: SetRow) => s.done && s.type !== 'warmup';
const better = (k: Kind, a: number, b: number) => (k === 'assist' ? a < b : a > b);

function score(ex: Exercise, s: SetRow, k: Kind): number | undefined {
  const v =
    k === 'kg' || k === 'assist' ? s.kg
    : k === 'e1rm' ? e1rm(s.kg ?? 0, s.reps ?? 0)
    : k === 'volume' ? setVolume(s, ex.measure)
    : s[k];
  // Zero to wynik tylko przy wspomaganiu (podciągnięcie bez pomocy).
  return v === undefined || (v === 0 && k !== 'assist') ? undefined : v;
}

export interface Best { value: number; set: SetRow; workout: Workout }
type Bests = Partial<Record<Kind, Best>>;

const inScope = (ex: Exercise, w: Workout, gymId: string | undefined, all: boolean) =>
  all || !ex.gymSpecific || w.gymId === gymId;

function bests(ex: Exercise, workouts: Workout[], gymId: string | undefined, all: boolean): Bests {
  const out: Bests = {};
  for (const workout of [...workouts].sort((a, b) => a.start - b.start)) {
    if (!inScope(ex, workout, gymId, all)) continue;
    for (const item of workout.items) {
      if (item.exerciseId !== ex.id) continue;
      for (const set of item.sets.filter(counts))
        for (const k of kindsFor(ex)) {
          const value = score(ex, set, k);
          if (value !== undefined && (!out[k] || better(k, value, out[k].value))) out[k] = { value, set, workout };
        }
    }
  }
  return out;
}

/** Dla ćwiczeń osobnych dla siłowni zakresem jest `gymId`. */
export const bestRecords = (ex: Exercise, workouts: Workout[], gymId?: string) => bests(ex, sessionsOf(workouts, ex.id), gymId, false);

export interface NewRecord { exerciseId: string; kind: Kind; value: number; prev: number; /** Seria, w której padł rekord. */ setId: string }

export function newRecords(w: Workout, others: Workout[], exs: ExMap): NewRecord[] {
  const out: NewRecord[] = [];
  for (const id of new Set(w.items.map((i) => i.exerciseId))) {
    const ex = exs.get(id);
    if (!ex) continue;
    const earlier = sessionsOf(others, id).filter((o) => o.start < w.start && o.id !== w.id);
    const before = bests(ex, earlier, w.gymId, false);
    const now = bests(ex, [w], w.gymId, false);
    for (const kind of kindsFor(ex)) {
      const a = now[kind], b = before[kind];
      if (a && b && better(kind, a.value, b.value)) out.push({ exerciseId: id, kind, value: a.value, prev: b.value, setId: a.set.id });
    }
  }
  return out;
}

let latest: { workouts: Workout[]; exs: ExMap; out: Map<string, NewRecord[]> } | undefined;
/** Rekordy wszystkich treningów w jednym przejściu: to samo co newRecords dla każdego z osobna. Wynik zostaje do zmiany danych. */
export function recordHistory(workouts: Workout[], exs: ExMap): Map<string, NewRecord[]> {
  if (latest?.workouts === workouts && latest.exs === exs) return latest.out;
  const top = new Map<string, Partial<Record<Kind, number>>>();
  const out = new Map<string, NewRecord[]>();
  for (const w of [...workouts].sort((a, b) => a.start - b.start)) {
    const found: NewRecord[] = [];
    for (const id of new Set(w.items.map((i) => i.exerciseId))) {
      const ex = exs.get(id);
      if (!ex) continue;
      const key = ex.gymSpecific ? `${id}|${w.gymId ?? ''}` : id;
      const best = top.get(key) ?? {};
      const now = bests(ex, [w], w.gymId, false);
      for (const kind of kindsFor(ex)) {
        const a = now[kind], prev = best[kind];
        if (!a || (prev !== undefined && !better(kind, a.value, prev))) continue;
        if (prev !== undefined) found.push({ exerciseId: id, kind, value: a.value, prev, setId: a.set.id });
        best[kind] = a.value;
      }
      top.set(key, best);
    }
    if (found.length) out.set(w.id, found);
  }
  latest = { workouts, exs, out };
  return out;
}

/** Rekordy, które przyniosła właśnie zatwierdzona seria: nowe albo wyższe niż przed chwilą. */
export const freshRecords = (before: NewRecord[], after: NewRecord[]) =>
  after.filter((r) => !before.some((b) => b.exerciseId === r.exerciseId && b.kind === r.kind && b.value === r.value));

export interface Point { t: number; value: number }

/** Najlepszy wynik z każdego treningu; dla 'total' łączna objętość ćwiczenia. */
export function exerciseSeries(ex: Exercise, workouts: Workout[], kind: Kind | 'total', gymId?: string): Point[] {
  const out: Point[] = [];
  for (const w of [...sessionsOf(workouts, ex.id)].sort((a, b) => a.start - b.start)) {
    if (!inScope(ex, w, gymId, false)) continue;
    const value = kind === 'total' ? workoutVolume(w, new Map([[ex.id, ex]])) || undefined : bests(ex, [w], gymId, false)[kind]?.value;
    if (value !== undefined) out.push({ t: w.start, value });
  }
  return out;
}

export function workoutVolume(w: Workout, exs: ExMap) {
  let v = 0;
  for (const i of w.items) {
    const ex = exs.get(i.exerciseId);
    if (ex) for (const s of i.sets) if (counts(s)) v += setVolume(s, ex.measure);
  }
  return v;
}
export const workoutSets = (w: Workout) => w.items.reduce((n, i) => n + i.sets.filter(counts).length, 0);

export function weekly(workouts: Workout[], exs: ExMap, from: number, to: number) {
  const out: { week: number; count: number; volume: number }[] = [];
  for (let wk = weekStart(from); wk <= to; wk = addWeeks(wk, 1)) out.push({ week: wk, count: 0, volume: 0 });
  const by = new Map(out.map((r) => [r.week, r]));
  for (const w of workouts) {
    const r = by.get(weekStart(w.start));
    if (!r) continue;
    r.count++;
    r.volume += workoutVolume(w, exs);
  }
  return out;
}

/** Od ilu serii w miesiącu zaczyna się kolejny kolor postaci. Niskie, bo treningi są częste, ale mało objętościowe. */
export const MUSCLE_LEVELS = [1, 6, 12, 16];
/** Numer koloru; część serii z partii pomocniczej to już pierwszy kolor. */
export const muscleLevel = (sets: number) => (sets > 0 ? Math.max(1, MUSCLE_LEVELS.filter((from) => sets >= from).length) : 0);

/** Serie robocze na partię w podanych treningach; pomocnicza według mnożnika ćwiczenia. */
export function muscleSets(workouts: Workout[], exs: ExMap) {
  const out: Partial<Record<Muscle, number>> = {};
  for (const w of workouts) {
    for (const i of w.items) {
      const ex = exs.get(i.exerciseId);
      if (!ex) continue;
      const n = i.sets.filter(counts).length;
      if (!n) continue;
      out[ex.primary] = (out[ex.primary] ?? 0) + n;
      for (const [m, share] of Object.entries(ex.secondary) as [Muscle, number][]) out[m] = (out[m] ?? 0) + n * share;
    }
  }
  return out;
}

/** Ile tygodni z rzędu był trening. Bieżący tydzień jeszcze bez treningu nie przerywa passy. */
export function weekStreak(workouts: Workout[], now: number) {
  const weeks = new Set(workouts.map((w) => weekStart(w.start)));
  let wk = weekStart(now), n = 0;
  if (!weeks.has(wk)) wk = addWeeks(wk, -1);
  for (; weeks.has(wk); wk = addWeeks(wk, -1)) n++;
  return n;
}

/** Plan, na który teraz kolej: następny po ostatnio wykonanym w tym samym folderze. */
export function nextPlan(plans: Plan[], workouts: Workout[]): Plan | undefined {
  if (plans.length < 2) return undefined;
  const ids = new Map(plans.map((p) => [p.id, p]));
  let last: Workout | undefined;
  for (const w of workouts) if (w.planId && ids.has(w.planId) && w.start > (last?.start ?? 0)) last = w;
  if (!last) return undefined;
  const done = ids.get(last.planId!)!;
  const group = plans.filter((p) => p.folder === done.folder);
  return group.length > 1 ? group[(group.indexOf(done) + 1) % group.length] : undefined;
}

/** Typowy czas planu: mediana pięciu ostatnich wykonań. */
export function usualTime(planId: string, workouts: Workout[]): number | undefined {
  const t = workouts.filter((w) => w.planId === planId).sort((a, b) => b.start - a.start).slice(0, 5).map((w) => w.end - w.start).sort((a, b) => a - b);
  return t.length ? t[Math.floor(t.length / 2)] : undefined;
}
