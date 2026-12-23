import { expect, test } from 'vitest';
import { CATALOG } from '../src/catalog';
import { figure, hasFigure } from '../src/figures';
import { EQUIPMENT, MEASURES, MUSCLES } from '../src/types';

const norm = (s: string) => s.toLowerCase();

test('identyfikatory i nazwy są unikalne', () => {
  expect(new Set(CATALOG.map((e) => e.id)).size).toBe(CATALOG.length);
  expect(new Set(CATALOG.map((e) => norm(e.name))).size).toBe(CATALOG.length);
  const all = CATALOG.flatMap((e) => [e.en!, ...e.aliases!]).map(norm);
  expect(all.filter((n, i) => all.indexOf(n) !== i)).toEqual([]);
});
test('wartości słownikowe są poprawne', () => {
  for (const e of CATALOG) {
    expect(EQUIPMENT, e.name).toHaveProperty(e.equipment);
    expect(MEASURES, e.name).toHaveProperty(e.measure);
    for (const m of [e.primary, ...Object.keys(e.secondary)]) expect(MUSCLES, e.name).toHaveProperty(m);
    expect(e.secondary, e.name).not.toHaveProperty(e.primary);
    for (const n of Object.values(e.secondary)) expect([0.25, 0.5, 0.75], e.name).toContain(n);
  }
});
test('ponad 120 zwykłych ćwiczeń i zestaw SBL', () => {
  expect(CATALOG.filter((e) => !e.sbl).length).toBeGreaterThan(120);
  expect(CATALOG.filter((e) => e.sbl).length).toBeGreaterThanOrEqual(35);
});
test('ćwiczenia wielostawowe mają partie trenowane przy okazji', () => {
  for (const e of CATALOG)
    if (/press|row$|pull ?up|chin up|pulldown|squat|deadlift|lunge|dip|thrust/i.test(e.en!) && !/calf|sissy/i.test(e.en!))
      expect(Object.keys(e.secondary).length, e.en).toBeGreaterThan(0);
});
test('każde ćwiczenie ma własny, poprawny rysunek', () => {
  for (const e of CATALOG) {
    expect(hasFigure(e.id), e.id).toBe(true);
    const parts = figure(e);
    expect(parts.some((p) => p.kind === 'h'), e.id).toBe(true);
    for (const p of parts) {
      expect('htfklawuBbdgcmposyv', `${e.id} ${p.kind}`).toContain(p.kind);
      expect(p.pts.length, `${e.id} ${p.kind}`).toBeGreaterThan(0);
      for (const n of p.pts.flat()) expect(Number.isFinite(n), `${e.id} ${p.kind}`).toBe(true);
    }
  }
  const drawn = CATALOG.map((e) => JSON.stringify(figure(e)));
  expect(new Set(drawn).size).toBe(drawn.length);
});
test('własne ćwiczenie dostaje rysunek swojej partii', () => {
  for (const primary of Object.keys(MUSCLES) as (keyof typeof MUSCLES)[]) expect(figure({ id: 'wlasne', primary }).length).toBeGreaterThan(2);
});
