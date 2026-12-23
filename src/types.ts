import { names, type Lang } from './lib/i18n';

export const MUSCLES = names({
  chest: ['Chest', 'Klatka piersiowa'],
  frontDelts: ['Front delts', 'Barki przednie'],
  sideDelts: ['Side delts', 'Barki boczne'],
  rearDelts: ['Rear delts', 'Barki tylne'],
  lats: ['Lats', 'Najszerszy grzbietu'],
  upperBack: ['Upper back', 'Górny grzbiet'],
  traps: ['Traps', 'Kaptury'],
  lowerBack: ['Lower back', 'Prostowniki grzbietu'],
  biceps: ['Biceps', 'Biceps'],
  triceps: ['Triceps', 'Triceps'],
  forearms: ['Forearms', 'Przedramiona'],
  quads: ['Quads', 'Czworogłowe uda'],
  hamstrings: ['Hamstrings', 'Dwugłowe uda'],
  glutes: ['Glutes', 'Pośladki'],
  adductors: ['Adductors', 'Przywodziciele'],
  abductors: ['Abductors', 'Odwodziciele'],
  hipFlexors: ['Hip flexors', 'Zginacze biodra'],
  calves: ['Calves', 'Łydki'],
  abs: ['Abs', 'Brzuch'],
});
export type Muscle = keyof typeof MUSCLES;
/** Partie usunięte z aplikacji; starsze własne ćwiczenia i kopie zapasowe mogą je jeszcze mieć. */
const OLD_MUSCLES: Record<string, Muscle> = { neck: 'traps', tibialis: 'calves' };
export type Shares = Partial<Record<Muscle, number>>;
export const currentMuscle = (m: Muscle): Muscle => OLD_MUSCLES[m] ?? m;

export const EQUIPMENT = names({
  barbell: ['Barbell', 'Sztanga'],
  dumbbell: ['Dumbbell', 'Hantle'],
  machine: ['Machine', 'Maszyna'],
  cable: ['Cable', 'Wyciąg'],
  smith: ['Smith machine', 'Suwnica Smitha'],
  bodyweight: ['Bodyweight', 'Masa ciała'],
  other: ['Other', 'Inne'],
});
export type Equipment = keyof typeof EQUIPMENT;

export const MEASURES = names({
  weight_reps: ['Weight and reps', 'Ciężar i powtórzenia'],
  reps: ['Reps only', 'Tylko powtórzenia'],
  bw_added: ['Bodyweight plus weight', 'Masa ciała z obciążeniem'],
  bw_assisted: ['Assisted bodyweight', 'Masa ciała ze wspomaganiem'],
  time: ['Time', 'Czas'],
});
export type Measure = keyof typeof MEASURES;

export interface Exercise {
  id: string;
  name: string;
  en?: string;
  aliases?: string[];
  equipment: Equipment;
  primary: Muscle;
  /** Partie trenowane przy okazji i jaka część serii się na nie liczy. */
  secondary: Shares;
  measure: Measure;
  /** Wyniki osobno dla każdej siłowni. */
  gymSpecific: boolean;
  sbl?: boolean;
  custom?: boolean;
  hidden?: boolean;
}
/** Wiersz w bazie: własne ćwiczenie w całości albo zmiany względem katalogu. */
export type ExerciseRow = Partial<Exercise> & { id: string };
/** Starsze własne ćwiczenia mają samą listę partii; każda liczyła się za pół serii. */
export function currentShares(old: Shares | Muscle[], primary: Muscle): Shares {
  const out: Shares = {};
  for (const [m, n] of Array.isArray(old) ? old.map((m) => [m, 0.5] as const) : (Object.entries(old) as [Muscle, number][])) {
    const now = currentMuscle(m);
    if (now !== primary) out[now] = Math.max(out[now] ?? 0, n);
  }
  return out;
}

export type SetType = 'warmup' | 'normal' | 'failure' | 'drop';

export interface SetRow {
  id: string;
  type: SetType;
  kg?: number;
  reps?: number;
  sec?: number;
  rpe?: number;
  done: boolean;
  /** Wartości podpowiedziane i jeszcze nietknięte. */
  auto?: boolean;
  /** Kiedy zatwierdzona; tylko w trwającym treningu. */
  doneAt?: number;
  target?: { kg?: number; reps?: number; sec?: number };
}

export interface Item {
  id: string;
  exerciseId: string;
  superset?: string;
  notes: string;
  sets: SetRow[];
}

export interface Workout {
  id: string;
  name: string;
  start: number;
  end: number;
  gymId?: string;
  planId?: string;
  notes: string;
  items: Item[];
  importKey?: string;
}

export type ActiveWorkout = Workout;

export interface Plan {
  id: string;
  name: string;
  folder: string;
  order: number;
  notes: string;
  items: Item[];
}

export interface Gym {
  id: string;
  name: string;
  bar: number;
  plates: number[];
  hidden?: boolean;
}

export type Color = 'red' | 'navy' | 'forest' | 'plum' | 'ice' | 'espresso';

export interface Settings {
  lang: Lang;
  theme: 'dark' | 'light';
  color: Color;
  /** Cel: tyle treningów w tygodniu. */
  goal: number;
  warmup: { pct: number; reps: number }[];
  lastGymId?: string;
  lastBackup?: number;
}

export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
export const DEFAULT_SETTINGS: Settings = {
  lang: 'en',
  theme: 'dark',
  color: 'red',
  goal: 3,
  warmup: [
    { pct: 0, reps: 10 },
    { pct: 50, reps: 5 },
    { pct: 70, reps: 3 },
    { pct: 85, reps: 1 },
  ],
};

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
