import { L } from '../lib/i18n';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { parseNum } from '../lib/calc';
import { plain } from '../lib/format';
import { back } from '../router';

const PATHS = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M5 12.5l4.5 4.5L19 7.5', plus: 'M12 5v14M5 12h14',
  more: 'M5 12h.01M12 12h.01M19 12h.01', close: 'M6 6l12 12M18 6L6 18',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', pin: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  dumbbell: 'M7 7v10M4 9.5v5M17 7v10M20 9.5v5M7 12h10', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8', history: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.5 4.5', trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 14v5M8.5 20h7',
} as const;
export const Icon = ({ name, size = 22 }: { name: keyof typeof PATHS; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);

export const Header = ({ title, backTo, children }: { title: ReactNode; backTo?: string; children?: ReactNode }) => (
  <header className="top">
    {backTo !== undefined && <button className="icon" aria-label={L('Back', 'Wstecz')} onClick={() => back(backTo)}><Icon name="back" /></button>}
    <h1>{title}</h1>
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
          <button className="icon" aria-label={L('Close', 'Zamknij')} onClick={onClose}><Icon name="close" /></button>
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
  useEffect(() => { if (!focused.current) setText(plain(value)); }, [value]);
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
      onChange={(e) => { setText(e.target.value); onChange(read(e.target.value)); }} />
  );
}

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
export const Toggle = ({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) => (
  <label className="toggle">
    <span>{label}{hint && <small>{hint}</small>}</span>
    <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} />
  </label>
);
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="empty"><strong>{title}</strong>{children && <p>{children}</p>}</div>;
