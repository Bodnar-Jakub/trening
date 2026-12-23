import { L } from './i18n';
import { defaultGymSpecific } from '../catalog';
import { uid, type Equipment, type Exercise, type SetRow, type SetType, type Workout } from '../types';
import { parseNum, round2 } from './calc';

interface Row { line: number; cells: string[] }

export function parseCsv(text: string): Row[] {
  const src = text.replace(/^\uFEFF/, '');
  const head = src.slice(0, src.search(/[\r\n]|$/));
  const sep = head.split(';').length > head.split(',').length ? ';' : ',';
  const rows: Row[] = [];
  let cells: string[] = [], cell = '', quoted = false, line = 1, start = 1;
  const endRow = () => {
    cells.push(cell);
    if (cells.some((c) => c !== '')) rows.push({ line: start, cells });
    cells = []; cell = '';
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '\n') line++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === sep) { cells.push(cell); cell = ''; }
    else if (c === '\n') { endRow(); start = line; }
    else if (c !== '\r') cell += c;
  }
  if (quoted) throw new Error(L(`Row ${start}: unclosed quote. The file may be cut off.`, `Wiersz ${start}: niezamknięty cudzysłów. Plik może być ucięty.`));
  endRow();
  return rows;
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  sty: 0, lut: 1, kwi: 3, maj: 4, cze: 5, lip: 6, sie: 7, wrz: 8, paź: 9, lis: 10, gru: 11,
};
function parseDate(t: string): number | undefined {
  const m = t.trim().match(/^(\d{1,2}) (\p{L}+)\.? (\d{4}),? (\d{1,2}):(\d{2})/u);
  if (m) {
    const mon = MONTHS[m[2].slice(0, 3).toLowerCase()];
    return mon === undefined ? undefined : new Date(+m[3], mon, +m[1], +m[4], +m[5]).getTime();
  }
  const d = Date.parse(t);
  return Number.isNaN(d) ? undefined : d;
}

const TYPES: Record<string, SetType> = { normal: 'normal', warmup: 'warmup', failure: 'failure', dropset: 'drop', drop: 'drop' };

export interface HevyWorkout {
  title: string; start: number; end: number; notes: string;
  items: { name: string; superset: string; notes: string; sets: SetRow[] }[];
}
export interface HevyData { workouts: HevyWorkout[]; skipped: Record<string, number> }

export function parseHevy(text: string): HevyData {
  const [head, ...rows] = parseCsv(text);
  if (!head) throw new Error(L('The file is empty.', 'Plik jest pusty.'));
  const col = new Map(head.cells.map((h, i) => [h.trim().toLowerCase(), i]));
  const lbs = !col.has('weight_kg') && col.has('weight_lbs');
  const missing = ['title', 'start_time', 'end_time', 'exercise_title', 'set_type', 'reps'].filter((c) => !col.has(c));
  if (!lbs && !col.has('weight_kg')) missing.push('weight_kg');
  if (missing.length) throw new Error(L(`This does not look like a Hevy workout export. Missing columns: ${missing.join(', ')}.`, `To nie wygląda na eksport treningów z Hevy. Brakuje kolumn: ${missing.join(', ')}.`));

  const out = new Map<string, HevyWorkout>();
  const skipped: Record<string, number> = {};
  for (const { line, cells } of rows) {
    const get = (c: string) => cells[col.get(c) ?? -1] ?? '';
    const num = (c: string) => {
      const t = get(c).trim();
      if (!t) return undefined;
      const v = parseNum(t);
      if (v === undefined) throw new Error(L(`Row ${line}: “${t}” in column ${c} is not a number.`, `Wiersz ${line}: „${t}” w kolumnie ${c} nie jest liczbą.`));
      return v;
    };
    const start = parseDate(get('start_time'));
    const name = get('exercise_title').trim();
    if (start === undefined) throw new Error(L(`Row ${line}: cannot read the date “${get('start_time')}”.`, `Wiersz ${line}: nie rozumiem daty „${get('start_time')}”.`));
    if (!name) throw new Error(L(`Row ${line}: exercise name is missing.`, `Wiersz ${line}: brak nazwy ćwiczenia.`));
    const title = get('title').trim() || 'Workout';
    const kg = num(lbs ? 'weight_lbs' : 'weight_kg');
    const reps = num('reps'), sec = num('duration_seconds'), dist = num('distance_km') ?? num('distance_miles');
    if (!reps && (!sec || dist)) {
      skipped[name] = (skipped[name] ?? 0) + 1;
      continue;
    }
    const key = `${start}|${title}`;
    let w = out.get(key);
    if (!w) out.set(key, (w = { title, start, end: parseDate(get('end_time')) ?? start, notes: get('description').trim(), items: [] }));
    const superset = get('superset_id').trim();
    let item = w.items.at(-1);
    if (!item || item.name !== name || item.superset !== superset)
      w.items.push((item = { name, superset, notes: get('exercise_notes').trim(), sets: [] }));
    item.sets.push({
      id: uid(),
      type: TYPES[get('set_type').trim().toLowerCase()] ?? 'normal',
      kg: kg !== undefined && lbs ? round2(kg * 0.45359237) : kg,
      reps, sec, rpe: num('rpe'), done: true,
    });
  }
  if (!out.size) throw new Error(L('There are no strength workouts in this file.', 'W pliku nie ma żadnego treningu siłowego.'));
  return { workouts: [...out.values()].sort((a, b) => a.start - b.start), skipped };
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
export function autoMatch(name: string, exs: Exercise[]) {
  const n = norm(name);
  return exs.find((e) => [e.name, e.en, ...(e.aliases ?? [])].some((x) => x && norm(x) === n));
}

/** Szkic własnego ćwiczenia; sprzęt zgadywany z nawiasu w nazwie Hevy. */
export function guessNew(name: string, timed: boolean): Exercise {
  const t = name.toLowerCase();
  const equipment: Equipment =
    /smith/.test(t) ? 'smith' : /cable/.test(t) ? 'cable' : /machine/.test(t) ? 'machine'
    : /barbell|ez bar|trap bar/.test(t) ? 'barbell' : /dumbbell/.test(t) ? 'dumbbell'
    : /bodyweight/.test(t) ? 'bodyweight' : 'other';
  return {
    id: uid(), name, aliases: [name], equipment, primary: 'chest', secondary: {},
    measure: timed ? 'time' : /assisted/.test(t) ? 'bw_assisted' : equipment === 'bodyweight' ? 'bw_added' : 'weight_reps',
    gymSpecific: defaultGymSpecific(equipment), custom: true,
  };
}

export const importKey = (w: { start: number; title: string }) => `hevy|${w.start}|${w.title}`;

export function buildImport(
  data: HevyData,
  ids: Record<string, string>,
  gymFor: (title: string) => string | undefined,
  existing: Set<string>,
): Workout[] {
  return data.workouts
    .filter((w) => !existing.has(importKey(w)))
    .map((w) => {
      const id = uid();
      return {
        id, name: w.title, start: w.start, end: w.end, notes: w.notes,
        gymId: gymFor(w.title), importKey: importKey(w),
        items: w.items.map((i) => ({
          id: uid(), exerciseId: ids[i.name], notes: i.notes, sets: i.sets,
          ...(i.superset && { superset: `${id}-${i.superset}` }),
        })),
      };
    });
}
