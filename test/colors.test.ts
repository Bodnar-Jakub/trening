import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const css = readFileSync('src/style.css', 'utf8');
const lum = (hex: string) => {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const names = [...new Set([...css.matchAll(/\[data-color='(\w+)'\] \{/g)].map((m) => m[1]))];

test('jest sześć zestawów kolorów', () => expect(names.length).toBe(6));
for (const name of names) for (const light of [false, true]) {
  test(`${name} ${light ? 'jasny' : 'ciemny'}: wszystko da się przeczytać`, () => {
    const rule = css.split('\n').find((l) => l.includes(`[data-color='${name}'] {`) && l.includes("[data-theme='light']") === light)!;
    const v = Object.fromEntries([...rule.matchAll(/--([\w-]+): (#\w+);/g)].map((m) => [m[1], m[2]]));
    const check = (a: string, b: string, min: number) => expect(contrast(v[a], v[b]), `${a} na ${b}`).toBeGreaterThanOrEqual(min);
    for (const on of ['bg', 'card', 'raise']) { check('text', on, 7); check('muted', on, 4.5); check('accent-text', on, 4.5); }
    for (const c of ['text', 'muted', 'accent-text']) check(c, 'wash', 4.5);
    check('on-accent', 'accent', 4.5);
    check('mark', 'card', 3);
    if (!light) check('carbon-accent', 'carbon-bg', 4.5);
  });
}
