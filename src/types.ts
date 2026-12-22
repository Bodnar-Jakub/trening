export const MUSCLES = {
  chest: 'Klatka piersiowa',
  frontDelts: 'Barki przednie',
  sideDelts: 'Barki boczne',
  rearDelts: 'Barki tylne',
  lats: 'Najszerszy grzbietu',
  upperBack: 'Górny grzbiet',
  traps: 'Kaptury',
  lowerBack: 'Prostowniki grzbietu',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Przedramiona',
  quads: 'Czworogłowe uda',
  hamstrings: 'Dwugłowe uda',
  glutes: 'Pośladki',
  adductors: 'Przywodziciele',
  abductors: 'Odwodziciele',
  hipFlexors: 'Zginacze biodra',
  calves: 'Łydki',
  tibialis: 'Piszczelowe',
  abs: 'Brzuch',
  neck: 'Szyja',
} as const;
export type Muscle = keyof typeof MUSCLES;

export const EQUIPMENT = {
  barbell: 'Sztanga',
  dumbbell: 'Hantle',
  machine: 'Maszyna',
  cable: 'Wyciąg',
  smith: 'Suwnica Smitha',
  bodyweight: 'Masa ciała',
  other: 'Inne',
} as const;
export type Equipment = keyof typeof EQUIPMENT;

export const MEASURES = {
  weight_reps: 'Ciężar i powtórzenia',
  reps: 'Tylko powtórzenia',
  bw_added: 'Masa ciała z obciążeniem',
  bw_assisted: 'Masa ciała ze wspomaganiem',
  time: 'Czas',
} as const;
export type Measure = keyof typeof MEASURES;

export interface Exercise {
  id: string;
  name: string;
  en?: string;
  aliases?: string[];
  equipment: Equipment;
  primary: Muscle;
  /** Partie liczone za pół serii; tylko ciężkie ćwiczenia złożone. */
  secondary: Muscle[];
  measure: Measure;
  /** Wyniki osobno dla każdej siłowni. */
  gymSpecific: boolean;
  sbl?: boolean;
  custom?: boolean;
  hidden?: boolean;
  /** undefined: domyślna przerwa, 0: bez przerwy. */
  restSec?: number;
}
/** Wiersz w bazie: własne ćwiczenie w całości albo zmiany względem katalogu. */
export type ExerciseRow = Partial<Exercise> & { id: string };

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
  target?: { kg?: number; reps?: number; sec?: number };
}

export interface Item {
  id: string;
  exerciseId: string;
  superset?: string;
  notes: string;
  restSec?: number;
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

export interface ActiveWorkout extends Workout {
  rest?: { endsAt: number; total: number };
}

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

export interface Settings {
  theme: 'dark' | 'light';
  /** 0: licznik wyłączony. */
  restSec: number;
  warmup: { pct: number; reps: number }[];
  lastGymId?: string;
  lastBackup?: number;
}

export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  restSec: 120,
  warmup: [
    { pct: 0, reps: 10 },
    { pct: 50, reps: 5 },
    { pct: 70, reps: 3 },
    { pct: 85, reps: 1 },
  ],
};

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
