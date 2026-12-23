import { describe, expect, test } from 'vitest';
import { CATALOG } from '../src/catalog';
import { addWeeks, e1rm, parseNum, plates, setVolume, warmup, weekStart } from '../src/lib/calc';
import { num, plain, plural, setMark } from '../src/lib/format';
import { setLang } from '../src/lib/i18n';
import { lastSetAt, planDiffers, prefillItem, prevSets, setValid } from '../src/lib/history';
import { bestRecords, exerciseSeries, freshRecords, muscleLevel, muscleSets, newRecords, nextPlan, recordHistory, usualTime, weekly, weekStreak } from '../src/lib/stats';
import { BODY } from '../src/body';
import { mergeExercises } from '../src/store';
import { MUSCLES, DEFAULT_PLATES, DEFAULT_SETTINGS, type Exercise, type Item, type Muscle, type Plan, type SetRow, type Workout } from '../src/types';

const ex = (en: string) => CATALOG.find((e) => e.en === en)!;
const map = new Map<string, Exercise>(CATALOG.map((e) => [e.id, e]));
const bench = ex('Bench Press (Barbell)');
const legExt = ex('Leg Extension (Machine)');
const day = (d: number, h = 18) => new Date(2026, 11, d, h).getTime();
let n = 0;
const s = (kg?: number, reps?: number, p: Partial<SetRow> = {}): SetRow => ({ id: `s${n++}`, type: 'normal', kg, reps, done: true, ...p });
const it = (e: Exercise, sets: SetRow[]): Item => ({ id: `i${n++}`, exerciseId: e.id, notes: '', sets });
const w = (start: number, items: Item[], gymId?: string): Workout => ({ id: `w${n++}`, name: 'A', start, end: start + 3600e3, notes: '', items, gymId });

describe('calc', () => {
  test('1RM Epleya', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(90, 10)).toBeCloseTo(120);
    expect(e1rm(50, 13)).toBeUndefined();
  });
  test('objętość', () => {
    expect(setVolume(s(80, 8), 'weight_reps')).toBe(640);
    expect(setVolume(s(20, 8), 'bw_assisted')).toBe(0);
    expect(setVolume(s(undefined, 8), 'bw_added')).toBe(0);
  });
  test('talerze', () => {
    expect(plates(100, 20, DEFAULT_PLATES)).toEqual({ side: [25, 15], total: 100, missing: 0 });
    expect(plates(101, 20, DEFAULT_PLATES)).toMatchObject({ total: 100, missing: 1 });
    expect(plates(80, 20, [20, 15])).toMatchObject({ side: [15, 15], total: 80 });
    expect(plates(15, 20, DEFAULT_PLATES)).toMatchObject({ side: [], total: 20, missing: -5 });
  });
  test('rozgrzewka', () => {
    expect(warmup(100, 20, DEFAULT_SETTINGS.warmup)).toEqual([
      { kg: 20, reps: 10 }, { kg: 50, reps: 5 }, { kg: 70, reps: 3 }, { kg: 85, reps: 1 },
    ]);
    expect(warmup(30, 20, DEFAULT_SETTINGS.warmup)).toEqual([{ kg: 20, reps: 10 }, { kg: 25, reps: 1 }]);
  });
  test('tydzień od poniedziałku, także na przełomie roku i przy zmianie czasu', () => {
    expect(weekStart(new Date(2027, 0, 3, 23, 30).getTime())).toBe(new Date(2026, 11, 28).getTime());
    expect(addWeeks(new Date(2026, 9, 19).getTime(), 1)).toBe(new Date(2026, 9, 26).getTime());
  });
  test('liczby z przecinkiem', () => {
    expect(parseNum('82,5')).toBe(82.5);
    expect(parseNum(' 80.25 ')).toBe(80.25);
    for (const bad of ['', 'abc', '-5', '1e9', '1,2,3']) expect(parseNum(bad)).toBeUndefined();
  });
});

describe('ostatnio', () => {
  const old = [
    w(day(10), [it(legExt, [s(70, 10), s(70, 9)])], 'A'),
    w(day(12), [it(legExt, [s(50, 12)]), it(bench, [s(40, 10, { type: 'warmup' }), s(80, 8), s(80, 7), s(75, 9, { done: false })])], 'B'),
  ];
  const blank = (type: SetRow['type'] = 'normal', p = {}) => s(undefined, undefined, { type, done: false, auto: true, ...p });

  test('maszyna: tylko ta sama siłownia', () => {
    expect(prevSets(legExt, 'A', old)).toMatchObject({ sameGym: true, sets: [{ kg: 70 }, { kg: 70 }] });
    expect(prevSets(legExt, 'C', old)).toMatchObject({ sameGym: false, sets: [{ kg: 50 }] });
  });
  test('wolny ciężar: dowolna siłownia, bez niezatwierdzonych', () => {
    const p = prevSets(bench, 'A', old)!;
    expect(p.sameGym).toBe(true);
    expect(p.sets).toHaveLength(3);
  });
  test('podpowiedź według numeru i rodzaju serii', () => {
    const r = prefillItem(it(bench, [blank('warmup'), blank(), blank(), blank()]), prevSets(bench, 'A', old));
    expect(r.sets.map((x) => [x.kg, x.reps])).toEqual([[40, 10], [80, 8], [80, 7], [undefined, undefined]]);
  });
  test('nowa siłownia: bez ciężaru, tylko powtórzenia z planu', () => {
    const r = prefillItem(it(legExt, [blank('normal', { target: { kg: 70, reps: 10 } })]), prevSets(legExt, 'C', old));
    expect(r.sets[0].kg).toBeUndefined();
    expect(r.sets[0].reps).toBe(10);
  });
  test('brak historii: cel z planu', () => {
    const r = prefillItem(it(legExt, [blank('normal', { target: { kg: 30, reps: 10 } })]), undefined);
    expect(r.sets[0]).toMatchObject({ kg: 30, reps: 10 });
  });
  test('zmiana siłowni nie rusza wpisanych i zatwierdzonych serii', () => {
    const r = prefillItem(it(legExt, [s(33, 5), s(44, 6, { done: false, auto: false }), blank()]), prevSets(legExt, 'A', old));
    expect(r.sets.map((x) => x.kg)).toEqual([33, 44, undefined]);
  });
  test('poprawność serii', () => {
    expect(setValid(s(80, 0), 'weight_reps')).toBe(false);
    expect(setValid(s(undefined, 8), 'weight_reps')).toBe(false);
    expect(setValid(s(0, 8), 'weight_reps')).toBe(true);
    expect(setValid(s(undefined, 8), 'bw_added')).toBe(true);
    expect(setValid(s(undefined, undefined, { sec: 30 }), 'time')).toBe(true);
  });
  test('różnica względem planu', () => {
    const a = [it(bench, [s(80, 8), s(80, 8)])];
    expect(planDiffers(a, [it(bench, [s(90, 5), s(90, 5)])])).toBe(false);
    expect(planDiffers(a, [it(bench, [s(90, 5)])])).toBe(true);
    expect(planDiffers(a, [it(legExt, [s(80, 8), s(80, 8)])])).toBe(true);
  });
});

describe('statystyki', () => {
  const a = w(day(8), [it(legExt, [s(100, 10)]), it(bench, [s(80, 8)])], 'A');
  const b = w(day(15), [it(legExt, [s(60, 10)]), it(bench, [s(85, 5), s(200, 5, { type: 'warmup' })])], 'B');
  const c = w(day(22), [it(legExt, [s(65, 10)])], 'B');

  test('pierwszy raz to punkt odniesienia, rekordy maszyn osobno dla siłowni', () => {
    expect(newRecords(a, [], map)).toEqual([]);
    const rb = newRecords(b, [a], map);
    expect(rb.map((r) => r.exerciseId + r.kind)).toEqual([bench.id + 'kg']);
    expect(rb[0]).toMatchObject({ value: 85, prev: 80 });
    expect(newRecords(c, [a, b], map).map((r) => r.kind).sort()).toEqual(['e1rm', 'kg', 'volume']);
  });
  test('najlepsze wyniki pomijają rozgrzewkę', () => {
    expect(bestRecords(bench, [a, b]).kg!.value).toBe(85);
    expect(bestRecords(legExt, [a, b, c], 'B').kg!.value).toBe(65);
  });
  test('historia rekordów zgadza się z liczeniem każdego treningu osobno', () => {
    const all = [c, a, b];
    const h = recordHistory(all, map);
    for (const x of all) expect(h.get(x.id) ?? []).toEqual(newRecords(x, all, map));
  });
  test('nagroda tylko za serię, która podnosi wynik', () => {
    const old = w(day(1), [it(bench, [s(80, 8)])]);
    const one = s(85, 8), two = s(85, 8), three = s(90, 8);
    const live = (...sets: SetRow[]) => newRecords(w(day(2), [it(bench, sets)]), [old], map);
    expect(freshRecords([], live(one)).map((r) => r.setId)).toEqual([one.id, one.id, one.id]);
    expect(freshRecords(live(one), live(one, two))).toEqual([]);
    // Kolejność zatwierdzania nie ma znaczenia: równy wynik w serii wyżej też nie daje nagrody.
    expect(freshRecords(live(two), live(one, two))).toEqual([]);
    expect(freshRecords(live(one), live(one, two, three)).every((r) => r.setId === three.id)).toBe(true);
    expect(live(s(100, 8, { type: 'warmup' }))).toEqual([]);
  });
  test('wspomaganie: mniej znaczy lepiej', () => {
    const p = ex('Pull Up (Assisted)');
    const x = w(day(1), [it(p, [s(30, 8)])]);
    const y = w(day(2), [it(p, [s(20, 8)])]);
    expect(newRecords(y, [x], map)[0]).toMatchObject({ kind: 'assist', value: 20, prev: 30 });
    expect(bestRecords(p, [x, y]).assist!.value).toBe(20);
  });
  test('seria danych do wykresu', () => {
    expect(exerciseSeries(legExt, [c, a, b], 'kg', 'B').map((p) => p.value)).toEqual([60, 65]);
  });
  test('tygodnie bez treningu są zerami', () => {
    const r = weekly([a, c], map, day(8), day(22));
    expect(r.map((x) => x.count)).toEqual([1, 0, 1]);
    expect(r[0].volume).toBe(1640);
  });
  test('serie na partię: pomocnicza według mnożnika ćwiczenia', () => {
    const r = muscleSets([a], map);
    expect(r).toEqual({ quads: 1, chest: 1, triceps: 0.5, frontDelts: 0.5 });
  });
  test('kolor postaci zależy od liczby serii', () => {
    expect([0, 0.25, 5.75, 6, 11.75, 12, 15.75, 16, 200].map(muscleLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
  test('usunięte partie przechodzą na sąsiednie także w zapisanych ćwiczeniach', () => {
    const row = { id: 'x', name: 'X', custom: true, primary: 'neck', secondary: ['traps', 'tibialis'] } as unknown as Exercise;
    expect(mergeExercises([row]).find((e) => e.id === 'x')).toMatchObject({ primary: 'traps', secondary: { calves: 0.5 } });
    expect(mergeExercises([]).filter((e) => !(e.primary in MUSCLES) || Object.keys(e.secondary).some((m) => !(m in MUSCLES)))).toEqual([]);
  });
  test('każda partia jest narysowana na postaci', () => {
    const drawn = new Set([...BODY.front.muscles, ...BODY.back.muscles].map(([m]) => m));
    expect(Object.keys(MUSCLES).filter((m) => !drawn.has(m as Muscle))).toEqual([]);
  });
});

test('język: domyślnie angielski, polski do wyboru', () => {
  const read = () => [
    MUSCLES.chest, setMark('warmup'), num(82.5), plain(82.5),
    plural(1, 'set', 'sets', 'seria', 'serie', 'serii'), plural(3, 'set', 'sets', 'seria', 'serie', 'serii'),
    mergeExercises([]).find((e) => e.id === bench.id)!.name,
  ];
  expect(read()).toEqual(['Chest', 'W', '82.5', '82.5', '1 set', '3 sets', 'Bench Press (Barbell)']);
  setLang('pl');
  expect(read()).toEqual(['Klatka piersiowa', 'R', '82,5', '82,5', '1 seria', '3 serie', 'Wyciskanie sztangi leżąc']);
  setLang('en');
});

test('czas liczy się od ostatnio zatwierdzonej serii', () => {
  const at = (doneAt?: number, done = true) => s(80, 8, { doneAt, done });
  expect(lastSetAt([])).toBeUndefined();
  expect(lastSetAt([it(bench, [at(5), at(9)]), it(bench, [at(7), at(99, false), at()])])).toBe(9);
});

test('passa tygodni', () => {
  const now = day(23); // środa
  expect(weekStreak([], now)).toBe(0);
  expect(weekStreak([w(day(21), []), w(day(16), []), w(day(8), [])], now)).toBe(3);
  expect(weekStreak([w(day(16), []), w(day(8), [])], now)).toBe(2); // ten tydzień jeszcze trwa
  expect(weekStreak([w(day(21), []), w(day(8), [])], now)).toBe(1);
});
test('następny plan i typowy czas', () => {
  const plan = (id: string, folder = ''): Plan => ({ id, name: id, folder, order: 0, notes: '', items: [] });
  const did = (planId: string, d: number, min = 60): Workout => ({ ...w(day(d), []), planId, end: day(d) + min * 60e3 });
  const plans = [plan('A'), plan('B'), plan('C'), plan('X', 'inny')];
  expect(nextPlan(plans, [])).toBeUndefined();
  expect(nextPlan(plans, [did('A', 3), did('B', 5)])?.id).toBe('C');
  expect(nextPlan(plans, [did('C', 7)])?.id).toBe('A');
  expect(nextPlan(plans, [did('X', 7)])).toBeUndefined();
  expect(nextPlan([plan('A')], [did('A', 3)])).toBeUndefined();
  expect(usualTime('A', [did('A', 1, 50), did('A', 2, 90), did('A', 3, 60), did('B', 4, 10)])).toBe(60 * 60e3);
  expect(usualTime('C', [])).toBeUndefined();
});
