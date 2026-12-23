import { memo, useState } from 'react';
import { BODY } from '../body';
import { L } from '../lib/i18n';
import { count } from '../lib/format';
import { MUSCLE_LEVELS, muscleLevel } from '../lib/stats';
import { MUSCLES, type Muscle } from '../types';

type Sets = Partial<Record<Muscle, number>>;
type Pick = { picked: Muscle | null; onPick: (m: Muscle | null) => void };

function Side({ side, sets, picked, onPick }: { side: 'front' | 'back'; sets: Sets } & Pick) {
  const { hair, muscles } = BODY[side];
  const both = (draw: (key: string) => React.ReactNode) => <><g>{draw('r')}</g><g transform="scale(-1 1)">{draw('l')}</g></>;
  return (
    <svg viewBox="-85 0 170 398" role="group" aria-label={side === 'front' ? L('Front', 'Przód') : L('Back', 'Tył')}>
      {both(() => <><path className="skin" d={BODY.outline} /><path className="hair" d={hair} /><path className="lines" d={BODY.details} /></>)}
      {muscles.map(([m, shapes]) => {
        const art = both((half) => shapes.map(({ d, lines }, i) => {
          const id = `${side}-${m}-${half}${i}`;
          return <g key={i}><path className="flesh" d={d} /><path fill="url(#flesh)" d={d} />{lines && <><clipPath id={id}><path d={d} /></clipPath><path className="fibres" clipPath={`url(#${id})`} d={lines} /></>}<path className="edge" d={d} /></g>;
        }));
        if (!m) return <g key="-">{art}</g>;
        const pick = () => onPick(picked === m ? null : m);
        return (
          <g key={m} role="button" tabIndex={0} className={`muscle l${muscleLevel(sets[m] ?? 0)}`} aria-pressed={picked === m} aria-label={`${MUSCLES[m]}: ${count(sets[m] ?? 0, 'set')}`}
            onClick={pick} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}>{art}</g>
        );
      })}
    </svg>
  );
}

/** Ciało z przodu i z tyłu; kolor partii zależy od liczby serii. */
export const Body = memo(function Body({ sets }: { sets: Sets }) {
  const [picked, onPick] = useState<Muscle | null>(null);
  return (
    <div className="body">
      <svg width="0" height="0" aria-hidden="true"><linearGradient id="flesh" x2="1" y2="1"><stop stopColor="#fff" stopOpacity=".22" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopOpacity=".28" /></linearGradient></svg>
      <div className="sides">
        <Side side="front" sets={sets} picked={picked} onPick={onPick} />
        <Side side="back" sets={sets} picked={picked} onPick={onPick} />
      </div>
      <p aria-live="polite">{picked ? <b>{MUSCLES[picked]}: {count(sets[picked] ?? 0, 'set')}</b> : <span className="hint">{L('Tap a muscle to see its sets this month', 'Dotknij mięśnia, żeby zobaczyć serie w miesiącu')}</span>}</p>
      <div className="levels">
        {[0, ...MUSCLE_LEVELS].map((from, i) => <span key={from} className={`l${i}`}><i />{!i ? 0 : i === MUSCLE_LEVELS.length ? `${from}+` : `${from}–${MUSCLE_LEVELS[i] - 1}`}</span>)}
      </div>
    </div>
  );
});
