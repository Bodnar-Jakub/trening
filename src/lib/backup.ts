import { L } from './i18n';
import { db, getActive, getSettings } from '../db';
import type { ActiveWorkout, ExerciseRow, Gym, Plan, Settings, Workout } from '../types';

export interface Backup {
  app: 'trening';
  version: 1;
  exportedAt: number;
  exercises: ExerciseRow[];
  workouts: Workout[];
  plans: Plan[];
  gyms: Gym[];
  settings?: Settings;
  active?: ActiveWorkout;
}

export async function makeBackup(): Promise<Backup> {
  return db.transaction('r', db.tables, async () => ({
    app: 'trening',
    version: 1,
    exportedAt: Date.now(),
    exercises: await db.exercises.toArray(),
    workouts: await db.workouts.toArray(),
    plans: await db.plans.toArray(),
    gyms: await db.gyms.toArray(),
    settings: await getSettings(),
    active: await getActive(),
  }));
}

const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const list = (x: unknown, ok: (o: Record<string, unknown>) => boolean) =>
  Array.isArray(x) && x.every((o) => obj(o) && typeof o.id === 'string' && ok(o));
const items = (x: unknown) =>
  list(x, (i) => typeof i.exerciseId === 'string' && list(i.sets, (s) => typeof s.type === 'string'));
const workout = (w: Record<string, unknown>) =>
  typeof w.name === 'string' && typeof w.start === 'number' && typeof w.end === 'number' && items(w.items);

export function parseBackup(text: string): Backup {
  let b: unknown;
  try {
    b = JSON.parse(text);
  } catch {
    throw new Error(L('The file is damaged or is not a backup.', 'Plik jest uszkodzony albo nie jest kopią zapasową.'));
  }
  if (!obj(b) || b.app !== 'trening') throw new Error(L('This is not a backup from this app.', 'To nie jest kopia zapasowa tej aplikacji.'));
  if (b.version !== 1) throw new Error(L('This backup comes from a newer version of the app. Update the app first.', 'Kopia pochodzi z nowszej wersji aplikacji. Najpierw zaktualizuj aplikację.'));
  const ok =
    list(b.exercises, () => true) &&
    list(b.workouts, workout) &&
    list(b.plans, (p) => typeof p.name === 'string' && items(p.items)) &&
    list(b.gyms, (g) => typeof g.name === 'string' && typeof g.bar === 'number' && Array.isArray(g.plates)) &&
    (b.settings === undefined || obj(b.settings)) &&
    (b.active === undefined || (obj(b.active) && workout(b.active)));
  if (!ok) throw new Error(L('The backup is incomplete or damaged.', 'Kopia zapasowa jest niekompletna lub uszkodzona.'));
  return b as unknown as Backup;
}

export async function restoreBackup(b: Backup) {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.exercises.bulkPut(b.exercises);
    await db.workouts.bulkPut(b.workouts);
    await db.plans.bulkPut(b.plans);
    await db.gyms.bulkPut(b.gyms);
    if (b.settings) await db.kv.put({ key: 'settings', value: b.settings });
    if (b.active) await db.kv.put({ key: 'active', value: b.active });
  });
}
