import { clock } from './lib/format';
import { getLang, L, setLang } from './lib/i18n';
import { liveQuery } from 'dexie';
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { CATALOG } from './catalog';
import { db, getActive, getSettings } from './db';
import { currentMuscle } from './types';
import type { ActiveWorkout, Exercise, ExerciseRow, Gym, Plan, Settings, Workout } from './types';

interface Raw { rows: ExerciseRow[]; workouts: Workout[]; plans: Plan[]; gyms: Gym[]; settings: Settings }
export interface Data {
  exs: Map<string, Exercise>;
  exercises: Exercise[];
  /** Od najnowszych. */
  workouts: Workout[];
  plans: Plan[];
  gyms: Gym[];
  gymName: (id?: string) => string;
  settings: Settings;
}

export function mergeExercises(rows: ExerciseRow[]): Exercise[] {
  const by = new Map<string, Exercise>(
    // Druga nazwa zostaje wśród innych nazw, więc wyszukiwanie i import działają w obu językach.
    CATALOG.map((e) => [e.id, { ...e, name: L(e.en!, e.name), aliases: [...e.aliases!, e.name] }]),
  );
  for (const r of rows) if (by.has(r.id) || r.custom) by.set(r.id, { ...by.get(r.id), ...r } as Exercise);
  for (const e of by.values()) {
    const primary = currentMuscle(e.primary);
    by.set(e.id, { ...e, primary, secondary: [...new Set(e.secondary.map(currentMuscle))].filter((m) => m !== primary) });
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name, getLang()));
}

const Ctx = createContext<Data | null>(null);
export const useData = () => useContext(Ctx)!;

export function DataProvider({ children }: { children: ReactNode }) {
  const [raw, setRaw] = useState<Partial<Raw>>({});
  const [error, setError] = useState('');
  useEffect(() => {
    const watch = <K extends keyof Raw>(key: K, q: () => Promise<Raw[K]>) =>
      liveQuery(q).subscribe({
        next: (v) => setRaw((r) => ({ ...r, [key]: v })),
        error: (e) => setError(String(e?.message ?? e)),
      });
    const subs = [
      watch('rows', () => db.exercises.toArray()),
      watch('workouts', () => db.workouts.orderBy('start').reverse().toArray()),
      watch('plans', () => db.plans.toArray()),
      watch('gyms', () => db.gyms.toArray()),
      watch('settings', getSettings),
    ];
    return () => subs.forEach((s) => s.unsubscribe());
  }, []);
  const { rows, workouts, plans, gyms, settings } = raw;
  if (settings) setLang(settings.lang);
  const lang = settings?.lang;
  const exercises = useMemo(() => mergeExercises(rows ?? []), [rows, lang]);
  const exs = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  if (error) return <p className="fatal">{L('Could not open your data:', 'Nie udało się otworzyć danych:')} {error}</p>;
  if (!rows || !workouts || !plans || !gyms || !settings) return null;
  const gymName = (id?: string) => gyms.find((g) => g.id === id)?.name ?? L('No gym', 'Bez siłowni');
  return (
    <Ctx.Provider value={{ exs, exercises, workouts, gyms, settings, gymName, plans: [...plans].sort((a, b) => a.order - b.order) }}>
      {children}
    </Ctx.Provider>
  );
}

// Trwający trening: źródłem prawdy jest pamięć, a każda zmiana od razu trafia do bazy.
let active: ActiveWorkout | undefined;
let saveError = '';
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));

export async function loadActive() {
  active = await getActive();
}
export const currentActive = () => active;
export function setActive(next: ActiveWorkout | undefined | ((a: ActiveWorkout) => ActiveWorkout)) {
  if (typeof next === 'function') {
    if (!active) return Promise.resolve();
    next = next(active);
  }
  active = next;
  emit();
  const op: Promise<unknown> = next ? db.kv.put({ key: 'active', value: next }) : db.kv.delete('active');
  return op.then(
    () => { if (saveError) { saveError = ''; emit(); } },
    (e) => { saveError = String(e?.message ?? e); emit(); },
  );
}
export const useActive = () => useSyncExternalStore(subscribe, () => active);
export const useSaveError = () => useSyncExternalStore(subscribe, () => saveError);

/** Czas od podanej chwili. Tyka sam, bez odświeżania ekranu, na którym stoi. */
export function Elapsed({ since }: { since: number }) {
  const [, tick] = useState('');
  const text = () => clock((Date.now() - since) / 1000);
  useEffect(() => {
    const update = () => tick(text());
    update();
    const t = setInterval(update, 500);
    document.addEventListener('visibilitychange', update);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', update); };
  }, [since]);
  return text();
}
