import { L, locale } from '../lib/i18n';
import { useEffect, useRef, useState, type PointerEvent } from 'react';

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, set] = useState(0);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => set(e.contentRect.width));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function ticks(min: number, max: number) {
  if (min === max) { min = Math.max(0, min * 0.9 - 1); max = max * 1.1 + 1; }
  const raw = (max - min) / 3;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; ; v += step) {
    out.push(Math.round(v * 1000) / 1000);
    if (v >= max - 1e-9) return out;
  }
}
const axis = (v: number, compact: boolean) => (compact && v ? `${(v / 1000).toLocaleString(locale())}${L('K', ' tys.')}` : v.toLocaleString(locale(), { useGrouping: false }));

const H = 180, TOP = 14, BOTTOM = 22;

const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <details className="table">
    <summary>{L('Show as table', 'Pokaż jako tabelę')}</summary>
    <div><table>
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table></div>
  </details>
);
const Tip = ({ x, w, lines }: { x: number; w: number; lines: string[] }) => (
  <div className="tip" style={x > w / 2 ? { right: w - x + 8 } : { left: x + 8 }}>
    <strong>{lines[0]}</strong>{lines.slice(1).map((l, i) => <span key={i}>{l}</span>)}
  </div>
);

export interface Series { label: string; color: string; points: { t: number; value: number }[] }

export function LineChart({ series, label, fmt, fmtT }: { series: Series[]; label: string; fmt: (v: number) => string; fmtT: (t: number) => string }) {
  const [ref, w] = useWidth();
  const [hit, setHit] = useState<{ s: number; i: number } | null>(null);
  const all = series.flatMap((s, si) => s.points.map((p, i) => ({ ...p, s: si, i })));
  const ts = all.map((p) => p.t), vs = all.map((p) => p.value);
  const t0 = Math.min(...ts), t1 = Math.max(...ts);
  const yt = ticks(Math.min(...vs), Math.max(...vs));
  const lo = yt[0], hi = yt.at(-1)!, compact = hi >= 10000;
  const PAD = compact ? 52 : 38, R = 12;
  const x = (t: number) => (t1 === t0 ? (PAD + w - R) / 2 : PAD + ((t - t0) / (t1 - t0)) * (w - PAD - R));
  const y = (v: number) => TOP + (1 - (v - lo) / (hi - lo)) * (H - TOP - BOTTOM);
  const move = (e: PointerEvent) => {
    const b = ref.current!.getBoundingClientRect();
    const px = e.clientX - b.left, py = e.clientY - b.top;
    let best = Infinity, at: typeof hit = null;
    for (const p of all) {
      const d = Math.abs(x(p.t) - px) * 3 + Math.abs(y(p.value) - py);
      if (d < best) { best = d; at = { s: p.s, i: p.i }; }
    }
    setHit(at);
  };
  const cur = hit && series[hit.s]?.points[hit.i];
  return (
    <figure className="chart">
      {series.length > 1 && <div className="legend">{series.map((s) => <span key={s.label}><i style={{ background: s.color }} />{s.label}</span>)}</div>}
      <div ref={ref} className="plot" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHit(null)}>
        {w > 0 && (
          <svg width={w} height={H} role="img" aria-label={label}>
            {yt.map((v) => <g key={v}><line x1={PAD} x2={w - R} y1={y(v)} y2={y(v)} className="grid" /><text x={PAD - 6} y={y(v) + 4} textAnchor="end">{axis(v, compact)}</text></g>)}
            <text x={PAD} y={H - 4}>{fmtT(t0)}</text>
            {t1 !== t0 && <text x={w - R} y={H - 4} textAnchor="end">{fmtT(t1)}</text>}
            {cur && <line x1={x(cur.t)} x2={x(cur.t)} y1={TOP} y2={H - BOTTOM} className="cross" />}
            {series.map((s) => (
              <g key={s.label}>
                <path d={s.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t)},${y(p.value)}`).join('')} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {s.points.map((p, i) => (s.points.length <= 20 || i === s.points.length - 1) && <circle key={i} cx={x(p.t)} cy={y(p.value)} r="4" fill={s.color} className="dot" />)}
              </g>
            ))}
            {cur && <circle cx={x(cur.t)} cy={y(cur.value)} r="6" fill={series[hit.s].color} className="dot" />}
          </svg>
        )}
        {cur && <Tip x={x(cur.t)} w={w} lines={[fmt(cur.value), fmtT(cur.t), ...(series.length > 1 ? [series[hit.s].label] : [])]} />}
      </div>
      <Table head={[L('Date', 'Data'), ...(series.length > 1 ? [L('Gym', 'Siłownia')] : []), L('Result', 'Wynik')]}
        rows={[...all].sort((a, b) => b.t - a.t).map((p) => [fmtT(p.t), ...(series.length > 1 ? [series[p.s].label] : []), fmt(p.value)])} />
    </figure>
  );
}

export function Columns({ data, label, fmt, fmtT }: { data: { t: number; value: number }[]; label: string; fmt: (v: number) => string; fmtT: (t: number) => string }) {
  const [ref, w] = useWidth();
  const [hit, setHit] = useState<number | null>(null);
  const yt = ticks(0, Math.max(...data.map((d) => d.value), 1)).filter(Number.isInteger);
  const hi = yt.at(-1)!, compact = hi >= 10000;
  const PAD = compact ? 52 : 38, R = 4;
  const slot = (w - PAD - R) / data.length, bw = Math.min(24, Math.max(1, slot - (slot > 4 ? 2 : 0.5)));
  const y = (v: number) => TOP + (1 - v / hi) * (H - TOP - BOTTOM);
  const move = (e: PointerEvent) => {
    const i = Math.floor((e.clientX - ref.current!.getBoundingClientRect().left - PAD) / slot);
    setHit(i >= 0 && i < data.length ? i : null);
  };
  const cur = hit !== null ? data[hit] : undefined;
  return (
    <figure className="chart">
      <div ref={ref} className="plot" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHit(null)}>
        {w > 0 && (
          <svg width={w} height={H} role="img" aria-label={label}>
            {yt.map((v) => <g key={v}><line x1={PAD} x2={w - R} y1={y(v)} y2={y(v)} className="grid" /><text x={PAD - 6} y={y(v) + 4} textAnchor="end">{axis(v, compact)}</text></g>)}
            {data.map((d, i) => {
              if (!d.value) return null;
              const x0 = PAD + slot * i + (slot - bw) / 2, h = H - BOTTOM - y(d.value), r = Math.min(4, bw / 2, h);
              return <path key={d.t} className="grow" fill="var(--mark)" opacity={hit === null || hit === i ? 1 : 0.5}
                d={`M${x0},${H - BOTTOM}v${-(h - r)}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}v${h - r}z`} />;
            })}
            <text x={PAD} y={H - 4}>{fmtT(data[0].t)}</text>
            {data.length > 1 && <text x={w - R} y={H - 4} textAnchor="end">{fmtT(data.at(-1)!.t)}</text>}
          </svg>
        )}
        {cur && <Tip x={PAD + slot * (hit! + 0.5)} w={w} lines={[fmt(cur.value), `${L('week of', 'tydzień od')} ${fmtT(cur.t)}`]} />}
      </div>
      <Table head={[L('Week of', 'Tydzień od'), L('Value', 'Wartość')]} rows={[...data].reverse().map((d) => [fmtT(d.t), fmt(d.value)])} />
    </figure>
  );
}
