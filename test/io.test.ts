import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { CATALOG } from '../src/catalog';
import { db, getSettings } from '../src/db';
import { makeBackup, parseBackup, restoreBackup } from '../src/lib/backup';
import { autoMatch, buildImport, guessNew, parseHevy } from '../src/lib/hevy';

const HEAD = '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"';
const CSV = `${HEAD}
"Push, A","20 Dec 2026, 18:00","20 Dec 2026, 19:05","Dobry ""dzień""
druga linia","Bench Press (Barbell)",0,"",0,"warmup",40,10,,,
"Push, A","20 Dec 2026, 18:00","20 Dec 2026, 19:05","","Bench Press (Barbell)",0,"",1,"normal",82.5,8,,,8.5
"Push, A","20 Dec 2026, 18:00","20 Dec 2026, 19:05","","Moja Maszyna (Machine)",0,"",0,"dropset",50,12,,,
"Push, A","20 Dec 2026, 18:00","20 Dec 2026, 19:05","","Treadmill",,"",0,"normal",,,2.5,600,
"Core","21 Dec 2026, 18:00","21 Dec 2026, 18:20","","Plank",,"",0,"failure",,,,60,
`;

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); });

test('czyta eksport Hevy', () => {
  const p = parseHevy(CSV);
  expect(p.workouts).toHaveLength(2);
  expect(p.skipped).toEqual({ Treadmill: 1 });
  const [a, b] = p.workouts;
  expect(a).toMatchObject({ title: 'Push, A', notes: 'Dobry "dzień"\ndruga linia', start: new Date(2026, 11, 20, 18).getTime() });
  expect(a.items.map((i) => i.name)).toEqual(['Bench Press (Barbell)', 'Moja Maszyna (Machine)']);
  expect(a.items[0].sets[1]).toMatchObject({ kg: 82.5, reps: 8, rpe: 8.5, type: 'normal' });
  expect(a.items[1].sets[0].type).toBe('drop');
  expect(b.items[0].sets[0]).toMatchObject({ sec: 60, type: 'failure' });
});
test('funty są przeliczane', () => {
  const p = parseHevy(CSV.replace('weight_kg', 'weight_lbs').replace('82.5', '100'));
  expect(p.workouts[0].items[0].sets[1].kg).toBeCloseTo(45.36, 2);
});
test('zły plik podaje przyczynę i wiersz', () => {
  expect(() => parseHevy('a,b\n1,2')).toThrow(/Missing columns/);
  expect(() => parseHevy('')).toThrow();
  expect(() => parseHevy(CSV.replace('82.5', 'xx'))).toThrow(/Row 4/);
  expect(() => parseHevy(CSV.replace('21 Dec 2026, 18:00', 'kiedyś'))).toThrow(/Row 7/);
});
test('import tworzy treningi, przypisuje siłownie i nie dubluje', () => {
  const p = parseHevy(CSV);
  expect(autoMatch('bench press (barbell)', CATALOG)?.en).toBe('Bench Press (Barbell)');
  expect(autoMatch('Moja Maszyna (Machine)', CATALOG)).toBeUndefined();
  const created = { ...guessNew('Moja Maszyna (Machine)', false), primary: 'chest' as const };
  expect(created).toMatchObject({ equipment: 'machine', gymSpecific: true, custom: true });
  const ids = { 'Bench Press (Barbell)': 'bench-press-barbell', Plank: 'plank', 'Moja Maszyna (Machine)': created.id };
  const r = buildImport(p, ids, (t) => (t === 'Core' ? 'B' : 'A'), new Set());
  expect(r.map((w) => w.gymId)).toEqual(['A', 'B']);
  expect(r[0].items[0].superset).toBe(r[0].items[1].superset);
  expect(r[0].items.flatMap((i) => i.sets).every((s) => s.done)).toBe(true);
  expect(buildImport(p, ids, () => undefined, new Set(r.map((w) => w.importKey!)))).toEqual([]);
});
test('kopia zapasowa: pełny obieg', async () => {
  await db.gyms.put({ id: 'g', name: 'Dom', bar: 20, plates: [20] });
  await db.workouts.put({ id: 'w', name: 'A', start: 1, end: 2, notes: '', items: [] });
  const text = JSON.stringify(await makeBackup());
  await db.workouts.clear();
  await db.gyms.put({ id: 'x', name: 'Inna', bar: 20, plates: [] });
  await restoreBackup(parseBackup(text));
  expect((await db.gyms.toArray()).map((g) => g.id)).toEqual(['g']);
  expect(await db.workouts.count()).toBe(1);
  expect((await getSettings()).theme).toBe('dark');
});
test('uszkodzona kopia jest odrzucana', () => {
  const ok = { app: 'trening', version: 1, exportedAt: 1, exercises: [], workouts: [], plans: [], gyms: [] };
  expect(() => parseBackup(JSON.stringify(ok))).not.toThrow();
  for (const bad of ['', '{', '[]', '{"app":"inne"}', JSON.stringify({ ...ok, version: 99 }), JSON.stringify({ ...ok, workouts: [{ id: 'w' }] }), JSON.stringify({ ...ok, gyms: 5 })])
    expect(() => parseBackup(bad), bad).toThrow();
});
