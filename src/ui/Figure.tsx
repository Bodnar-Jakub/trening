import { memo } from 'react';
import { figure, type Part } from '../figures';
import type { Exercise } from '../types';

const line = (p: number[][]) => `M${p.map(([x, y]) => `${x} ${y}`).join('L')}`;
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
/** Odcinek o środku w (x, y), pod kątem w stopniach. */
const dash = (x: number, y: number, deg: number, half: number, along = 0) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const f = (n: number) => Math.round(n * 10) / 10;
  const px = x + c * along, py = y + s * along;
  return `M${f(px + s * half)} ${f(py - c * half)}L${f(px - s * half)} ${f(py + c * half)}`;
};

function draw(parts: Part[]) {
  const of = (...k: string[]) => parts.filter((p) => k.includes(p.kind));
  const lines = (...k: string[]) => of(...k).map((p) => line(p.pts)).join('');
  const bar = ([x, y, half]: number[]) => `M${x - half} ${y}H${x + half}`;
  const ends = ([x, y, half]: number[]) => [half - 3, half - 7].map((o, i) => [x - o, x + o].map((v) => `M${v} ${y - (i ? 7.5 : 5)}v${i ? 15 : 10}`).join('')).join('');
  const arrow = ({ pts }: Part) => {
    const [x, y] = pts.at(-1)!, [px, py] = pts.at(-2)!;
    const a = Math.atan2(y - py, x - px);
    const tip = (d: number) => `${(x - 4 * Math.cos(a + d)).toFixed(1)} ${(y - 4 * Math.sin(a + d)).toFixed(1)}`;
    return `${pts.length === 3 ? `M${pts[0].join(' ')}Q${pts[1].join(' ')} ${pts[2].join(' ')}` : line(pts)}M${tip(0.65)}L${x} ${y}L${tip(-0.65)}`;
  };
  return {
    frame: lines('m') + of('s').map(({ pts: [[x, y]] }) => `M${x} ${y}h11V58h-11zM${x} ${y + 6}h11M${x} ${y + 12}h11M${x} ${y + 18}h11`).join('') + of('o').map((p) => circle(p.pts[0][0], p.pts[0][1], 3)).join(''),
    pad: lines('p'), cable: lines('c'), back: lines('k'), limbs: lines('l'), torso: lines('t'),
    chest: of('f').map((p) => `${line(p.pts)}Z`).join(''), arms: lines('a'),
    head: of('h').map((p) => circle(p.pts[0][0], p.pts[0][1], 5)).join(''),
    barBack: of('b').map((p) => bar(p.pts[0])).join(''), endsBack: of('b').map((p) => ends(p.pts[0])).join(''),
    grip: lines('g') + of('B').map((p) => bar(p.pts[0])).join('') + of('d').map(({ pts: [[x, y, d]] }) => dash(x, y, d + 90, 4)).join(''),
    ends: of('B').map((p) => ends(p.pts[0])).join('') + of('v').map(({ pts: [[x, y, h]] }) => `M${x} ${y - h / 2}v${h}`).join('')
      + of('d').map(({ pts: [[x, y, d]] }) => dash(x, y, d, 3.2, 4.5) + dash(x, y, d, 3.2, -4.5)).join(''),
    plates: of('w').map((p) => circle(p.pts[0][0], p.pts[0][1], 7.5) + circle(p.pts[0][0], p.pts[0][1], 1.6)).join('') + of('u').map((p) => circle(p.pts[0][0], p.pts[0][1], 4)).join(''),
    arrows: of('y').map(arrow).join(''),
  };
}

/** Rysunek ćwiczenia: sylwetka w kolorze tekstu, obciążenie w akcencie, maszyna przygaszona. */
export const Figure = memo(function Figure({ ex, size = 54 }: { ex: Pick<Exercise, 'id' | 'primary'>; size?: number }) {
  const d = draw(figure(ex));
  const P = (cls: string, path: string) => path && <path className={cls} d={path} />;
  // Kontur powstaje z grubej kreski i cieńszej w kolorze tła na niej, więc stawy łączą się bez szwów.
  return (
    <svg className="figure" width={size} height={size} viewBox="-2 -2 68 68" aria-hidden="true">
      {P('m1', d.frame)}{P('p1', d.pad)}{P('p2', d.pad)}{P('w1', d.barBack)}{P('w2', d.endsBack)}{P('c1', d.cable)}
      {P('b1', d.back)}{P('b2', d.back)}
      {P('b1', d.limbs)}{P('t1', d.torso)}{P('b1', d.chest)}{P('b2', d.limbs)}{P('t2', d.torso)}{P('b2 fill', d.chest)}
      {P('h1', d.head)}{P('b1', d.arms)}{P('b2', d.arms)}
      {P('w1', d.grip)}{P('w2', d.ends)}{P('w3', d.plates)}{P('y1', d.arrows)}
    </svg>
  );
});

/** Rząd rysunków w skrócie treningu lub planu. */
export function Figures({ exs, max = 6 }: { exs: (Exercise | undefined)[]; max?: number }) {
  const all = exs.filter((e): e is Exercise => !!e);
  const shown = all.slice(0, max);
  return <span className="figs">{shown.map((ex, i) => <Figure key={i} ex={ex} size={46} />)}{all.length > max && <small>+{all.length - max}</small>}</span>;
}
