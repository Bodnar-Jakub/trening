import Dexie, { type Table } from 'dexie';
import { DEFAULT_SETTINGS, type ActiveWorkout, type ExerciseRow, type Gym, type Plan, type Settings, type Workout } from './types';

class TreningDb extends Dexie {
  exercises!: Table<ExerciseRow, string>;
  workouts!: Table<Workout, string>;
  plans!: Table<Plan, string>;
  gyms!: Table<Gym, string>;
  /** Pojedyncze wiersze: 'settings' i 'active'. */
  kv!: Table<{ key: string; value: unknown }, string>;
  constructor() {
    super('trening');
    this.version(1).stores({
      exercises: 'id',
      workouts: 'id, start, importKey',
      plans: 'id',
      gyms: 'id',
      kv: 'key',
    });
  }
}
export const db = new TreningDb();

export async function getSettings(): Promise<Settings> {
  const row = await db.kv.get('settings');
  return { ...DEFAULT_SETTINGS, ...(row?.value as Partial<Settings> | undefined) };
}
export const patchSettings = (p: Partial<Settings>) =>
  db.transaction('rw', db.kv, async () => {
    await db.kv.put({ key: 'settings', value: { ...(await getSettings()), ...p } });
  });

export const getActive = async () =>
  (await db.kv.get('active'))?.value as ActiveWorkout | undefined;
