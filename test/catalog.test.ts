import { expect, test } from 'vitest';
import { CATALOG } from '../src/catalog';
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
    for (const m of [e.primary, ...e.secondary]) expect(MUSCLES, e.name).toHaveProperty(m);
    expect(e.secondary, e.name).not.toContain(e.primary);
  }
});
test('ponad 120 zwykłych ćwiczeń i zestaw SBL', () => {
  expect(CATALOG.filter((e) => !e.sbl).length).toBeGreaterThan(120);
  expect(CATALOG.filter((e) => e.sbl).length).toBeGreaterThanOrEqual(35);
});
test('izolacje nie mają partii pomocniczych', () => {
  for (const e of CATALOG)
    if (/raise|fly|curl|extension|pushdown|shrug|kickback|crunch/i.test(e.en!))
      expect(e.secondary, e.en).toEqual([]);
});
