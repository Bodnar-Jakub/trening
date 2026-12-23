import { L } from '../lib/i18n';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { parseNum } from '../lib/calc';
import { plain, word } from '../lib/format';
import { back } from '../router';

const PATHS = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M5 12.5l4.5 4.5L19 7.5', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', up: 'M6 14.5l6-6 6 6', down: 'M6 9.5l6 6 6-6',
  trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5', note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8.5 9h7M8.5 12.5h4',
  more: 'M5 12h.01M12 12h.01M19 12h.01', close: 'M6 6l12 12M18 6L6 18',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', pin: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  dumbbell: 'M7 7v10M4 9.5v5M17 7v10M20 9.5v5M7 12h10', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8', history: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4',
  play: 'M8 5.5v13l10.5-6.5z', repeat: 'M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3', edit: 'M4 20l1-4L16.5 4.5l3 3L8 19zM14 7l3 3', weight: 'M6 9h12l2 11H4zM12 9a2.75 2.75 0 1 0 0-5.5A2.75 2.75 0 0 0 12 9z',
  flame: 'M12 3c.5 3.5 5.5 5.500 5.500 10.500a5.500 5.500 0 0 1-11 0c0-2 1-3.500 2-4.500.3 1.500 1 2.200 1.800 2.500C10.500 8.500 10.500 5.500 12 3z',
  clock: 'M12 21a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 8v4.5l3 2', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.5 4.5', trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 14v5M8.5 20h7',
} as const;
export const Icon = ({ name, size = 22 }: { name: keyof typeof PATHS; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);

type IconName = Parameters<typeof Icon>[0]['name'];
export const IconButton = ({ label, icon, size, className = '', ...rest }: { label: string; icon: IconName; size?: number } & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button className={`icon ${className}`} aria-label={label} {...rest}><Icon name={icon} size={size} /></button>
);

export const Header = ({ title, sub, backTo, children }: { title: ReactNode; sub?: ReactNode; backTo?: string; children?: ReactNode }) => (
  <header className="top weave">
    {backTo !== undefined && <IconButton label={L('Back', 'Wstecz')} icon="back" onClick={() => back(backTo)} />}
    <div className="heading"><h1>{title}</h1>{typeof sub === 'string' ? <small className="sub">{sub}</small> : sub}</div>
    {children}
  </header>
);

export function Sheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return createPortal(
    <dialog ref={ref} className={tall ? 'sheet tall' : 'sheet'} aria-labelledby={id}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="sheet-in">
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          <IconButton label={L('Close', 'Zamknij')} icon="close" onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

export function NumInput({ value, onChange, label, placeholder, decimal = true }: {
  value?: number; onChange: (n: number | undefined) => void; label: string; placeholder?: string; decimal?: boolean;
}) {
  const [text, setText] = useState(plain(value));
  const focused = useRef(false);
  const sent = useRef(value);
  // W trakcie pisania zostaje to, co wpisano, chyba że wartość zmienił ktoś inny, np. przycisk +.
  useLayoutEffect(() => { if (!focused.current || value !== sent.current) setText(plain(value)); sent.current = value; }, [value]);
  const read = (t: string) => {
    const n = parseNum(t);
    return n !== undefined && !decimal ? Math.round(n) : n;
  };
  const bad = text.trim() !== '' && read(text) === undefined;
  return (
    <input className="num" type="text" inputMode={decimal ? 'decimal' : 'numeric'} autoComplete="off" enterKeyHint="done"
      aria-label={label} aria-invalid={bad} placeholder={placeholder ?? '–'} value={text}
      onFocus={(e) => { focused.current = true; e.target.select(); }}
      onBlur={() => { focused.current = false; setText(plain(value)); }}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      onChange={(e) => { setText(e.target.value); sent.current = read(e.target.value); onChange(sent.current); }} />
  );
}

/** Wywołuje onClose po podanym czasie od pokazania. */
export function useExpiry(onClose: () => void, ms: number) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const t = setTimeout(() => close.current(), ms);
    return () => clearTimeout(t);
  }, []);
}

/** Pasek z cofnięciem ostatniego usunięcia; sam znika po kilku sekundach. */
export function UndoBar({ text, onUndo, onClose }: { text: string; onUndo: () => void; onClose: () => void }) {
  useExpiry(onClose, 6000);
  return createPortal(
    <div className="undo carbon" role="status"><span>{text}</span><button onClick={() => { onUndo(); onClose(); }}>{L('Undo', 'Cofnij')}</button></div>,
    document.body,
  );
}

/** Wiersz, który po przesunięciu w lewo usuwa się. Pionowe przewijanie zostaje po stronie przeglądarki. */
export function SwipeRow({ onDelete, children }: { onDelete: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef({ id: -1, x: 0, y: 0, dx: 0, on: false });
  const show = (dx: number) => {
    const el = box.current!;
    el.style.setProperty('--dx', `${dx}px`);
    el.classList.toggle('armed', -dx > LIMIT);
  };
  const end = (e: PointerEvent, cancel = false) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    d.id = -1;
    if (!d.on) return;
    const el = box.current!;
    el.classList.remove('dragging');
    if (cancel || -d.dx <= LIMIT) { show(0); return; }
    show(-el.offsetWidth);
    setTimeout(onDelete, 140);
  };
  return (
    <div ref={box} className="swipe"
      onPointerDown={(e) => { if (drag.current.id < 0) drag.current = { id: e.pointerType === 'mouse' ? -1 : e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false }; }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d.id !== e.pointerId) return;
        const dx = e.clientX - d.x;
        if (!d.on) {
          if (dx > -10 || -dx < Math.abs(e.clientY - d.y) * 1.5) return;
          d.on = true;
          box.current!.setPointerCapture(e.pointerId);
          box.current!.classList.add('dragging');
        }
        d.dx = Math.min(0, dx);
        show(d.dx);
      }}
      onPointerUp={(e) => end(e)} onPointerCancel={(e) => end(e, true)}
      onClickCapture={(e) => { if (drag.current.on) { drag.current.on = false; e.preventDefault(); e.stopPropagation(); } }}>
      <div className="swipe-bg" aria-hidden="true"><Icon name="trash" /></div>
      {children}
    </div>
  );
}
const LIMIT = 88;

export function TextArea({ value, onChange, label }: { value: string; onChange: (t: string) => void; label: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return <textarea ref={ref} rows={1} className="note" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} />;
}

export function Chips<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} className="chip" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);
export const NumField = ({ text, ...input }: { text: string } & Parameters<typeof NumInput>[0]) => <div className="field"><span>{text}</span><NumInput {...input} /></div>;
export const Options = ({ of }: { of: Record<string, string> }) => Object.entries(of).map(([k, v]) => <option key={k} value={k}>{v}</option>);
/** Rząd liczb z podpisami; `records` dokłada złoty puchar. */
export const Stats = ({ items, records, className = '' }: { items: [ReactNode, string][]; records?: number; className?: string }) => (
  <div className={`stats ${records === undefined ? '' : 'four'} ${className}`}>
    {items.map(([value, label]) => <div key={label}><b>{value}</b><small>{label}</small></div>)}
    {records !== undefined && <div className="gold"><b><Icon name="trophy" size={18} />{records}</b><small>{word(records, 'record')}</small></div>}
  </div>
);
/** Ekran czegoś, co zostało usunięte. */
export const Missing = ({ title, text, backTo, children }: { title: string; text: string; backTo: string; children?: ReactNode }) => <><Header title={title} backTo={backTo} /><Empty title={text}>{children}</Empty></>;
export const Toggle = ({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) => (
  <label className="toggle">
    <span>{label}{hint && <small>{hint}</small>}</span>
    <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} />
  </label>
);
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="empty"><strong>{title}</strong>{children && <p>{children}</p>}</div>;
