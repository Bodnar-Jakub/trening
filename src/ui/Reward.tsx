import { useEffect, useRef, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { L } from '../lib/i18n';
import { plural } from '../lib/format';
import { recordValue, KINDS, type NewRecord } from '../lib/stats';
import type { Exercise } from '../types';
import { Icon } from './kit';

const COLORS = ['#ffd257', 'var(--accent)', '#f1f2f5', '#c98f1d'];
/** Drobinki rozchodzą się wachlarzem; położenie zależy od numeru, więc nie skacze przy odświeżeniu. */
const SPARKS = Array.from({ length: 26 }, (_, i) => {
  const a = Math.PI * (0.02 + (0.96 * i) / 25), far = 90 + ((i * 47) % 80);
  return { '--x': `${Math.round(Math.cos(a) * far * 1.3)}px`, '--y': `${Math.round(Math.sin(a) * far)}px`, '--r': `${(i * 97) % 540}deg`, animationDelay: `${(i * 13) % 90}ms`, background: COLORS[i % 4] } as CSSProperties;
});

/** Nagroda pokazywana od razu po zatwierdzeniu rekordowej serii. */
export function Reward({ ex, records, onClose }: { ex: Exercise; records: NewRecord[]; onClose: () => void }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    navigator.vibrate?.([30, 50, 80]);
    const t = setTimeout(() => close.current(), 5000);
    return () => clearTimeout(t);
  }, []);
  return createPortal(
    <div className="reward" role="status">
      <div className="sparks" aria-hidden="true">{SPARKS.map((style, i) => <i key={i} style={style} />)}</div>
      <button className="carbon" onClick={onClose}>
        <span className="cup"><Icon name="trophy" size={30} /></span>
        <span>
          <b>{records.length > 1 ? plural(records.length, 'new record', 'new records', 'nowy rekord', 'nowe rekordy', 'nowych rekordów') : L('New record', 'Nowy rekord')}!</b>
          <small>{ex.name}</small>
          {records.map((r) => <span key={r.kind} className="won"><span>{KINDS[r.kind].label}</span><strong>{recordValue(r.kind, r.value)}</strong></span>)}
        </span>
      </button>
    </div>,
    document.body,
  );
}
