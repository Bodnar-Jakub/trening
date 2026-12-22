import { L } from '../lib/i18n';
import { useMemo, useState } from 'react';
import { defaultGymSpecific } from '../catalog';
import { db } from '../db';
import { fold } from '../lib/format';
import { useActive, useData } from '../store';
import { EQUIPMENT, MEASURES, MUSCLES, uid, type Equipment, type Exercise, type Measure, type Muscle } from '../types';
import { Figure } from './Figure';
import { Empty, Field, Icon, Sheet, Toggle } from './kit';

type Entry<K extends string> = [K, string];
const entries = <K extends string>(o: Record<K, string>) => Object.entries(o) as Entry<K>[];

export const MuscleSelect = ({ value, onChange, empty, label }: { value: Muscle | ''; onChange: (m: Muscle | '') => void; empty: string; label: string }) => (
  <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Muscle | '')}>
    <option value="">{empty}</option>
    {entries(MUSCLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
  </select>
);

export const exerciseMeta = (e: Exercise) => `${MUSCLES[e.primary]} · ${EQUIPMENT[e.equipment]}`;

export function ExerciseList({ onPick, selected, showHidden = false }: { onPick: (e: Exercise) => void; selected?: string[]; showHidden?: boolean }) {
  const { exercises, workouts } = useData();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<Muscle | ''>('');
  const [eq, setEq] = useState<Equipment | ''>('');
  const [kind, setKind] = useState<'' | 'sbl' | 'custom' | 'hidden'>('');
  const used = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of workouts) for (const id of new Set(w.items.map((i) => i.exerciseId))) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [workouts]);
  const words = fold(q).split(/\s+/).filter(Boolean);
  const found = exercises
    .filter((e) => {
      if (kind === 'hidden' ? !e.hidden : e.hidden) return false;
      if (kind === 'sbl' && !e.sbl) return false;
      if (kind === 'custom' && !e.custom) return false;
      if (muscle && e.primary !== muscle && !e.secondary.includes(muscle)) return false;
      if (eq && e.equipment !== eq) return false;
      const text = fold([e.name, e.en, ...(e.aliases ?? [])].join(' '));
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => (used.get(b.id) ?? 0) - (used.get(a.id) ?? 0));
  return (
    <>
      <div className="filters">
        <div className="search"><Icon name="search" size={18} /><input type="search" placeholder={L('Search in English or Polish', 'Szukaj po polsku lub angielsku')} aria-label={L('Search exercises', 'Szukaj ćwiczenia')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="row3">
          <MuscleSelect label={L('Muscle', 'Partia')} value={muscle} onChange={setMuscle} empty={L('Muscle', 'Partia')} />
          <select aria-label={L('Equipment', 'Sprzęt')} value={eq} onChange={(e) => setEq(e.target.value as Equipment | '')}>
            <option value="">{L('Equipment', 'Sprzęt')}</option>
            {entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select aria-label={L('Type', 'Rodzaj')} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="">{L('Type', 'Rodzaj')}</option><option value="sbl">SBL</option><option value="custom">{L('Custom', 'Własne')}</option>
            {showHidden && <option value="hidden">{L('Hidden', 'Ukryte')}</option>}
          </select>
        </div>
      </div>
      {!found.length && <Empty title={L('No exercises', 'Brak ćwiczeń')}>{L('Change the filters or add a custom exercise.', 'Zmień filtry albo dodaj własne ćwiczenie.')}</Empty>}
      <ul className="list">
        {found.map((e) => (
          <li key={e.id}>
            <button className="line" aria-pressed={selected ? selected.includes(e.id) : undefined} onClick={() => onPick(e)}>
              <Figure ex={e} />
              <span><b>{e.name}</b><small>{exerciseMeta(e)}</small></span>
              {e.sbl && <em className="tag">SBL</em>}
              {used.has(e.id) && <small className="count">{used.get(e.id)}×</small>}
              {selected?.includes(e.id) && <Icon name="check" />}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function PickerSheet({ title, multi, onDone, onClose }: { title: string; multi: boolean; onDone: (e: Exercise[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<Exercise[]>([]);
  const [creating, setCreating] = useState(false);
  const pick = (e: Exercise) => {
    if (!multi) return onDone([e]);
    setPicked((p) => (p.some((x) => x.id === e.id) ? p.filter((x) => x.id !== e.id) : [...p, e]));
  };
  return (
    <Sheet title={title} onClose={onClose} tall>
      <button className="link" onClick={() => setCreating(true)}><Icon name="plus" size={18} /> {L('Custom exercise', 'Własne ćwiczenie')}</button>
      <ExerciseList onPick={pick} selected={picked.map((e) => e.id)} />
      {picked.length > 0 && <div className="sticky"><button className="primary" onClick={() => onDone(picked)}>{L('Add selected', 'Dodaj wybrane')} ({picked.length})</button></div>}
      {creating && <ExerciseForm onClose={() => setCreating(false)} onSaved={(e) => { setCreating(false); pick(e); }} />}
    </Sheet>
  );
}

/** Tworzenie własnego ćwiczenia i edycja dowolnego. Z katalogu można zmienić tylko ustawienia. */
export function ExerciseForm({ exercise, onClose, onSaved }: { exercise?: Exercise; onClose: () => void; onSaved?: (e: Exercise) => void }) {
  const { exercises, workouts, plans, settings } = useData();
  const [e, set] = useState<Exercise>(exercise ?? {
    id: uid(), name: '', equipment: 'machine', primary: 'chest', secondary: [], measure: 'weight_reps', gymSpecific: true, custom: true,
  });
  const active = useActive();
  const [touched, setTouched] = useState(!!exercise);
  const patch = (p: Partial<Exercise>) => set((x) => ({ ...x, ...p }));
  const name = e.name.trim();
  const clash = exercises.some((x) => x.id !== e.id && fold(x.name) === fold(name));
  const used = exercise && (workouts.some((w) => w.items.some((i) => i.exerciseId === e.id)) || plans.some((p) => p.items.some((i) => i.exerciseId === e.id)) || active?.items.some((i) => i.exerciseId === e.id));
  const save = async () => {
    const row = e.custom ? { ...e, name } : { id: e.id, gymSpecific: e.gymSpecific, restSec: e.restSec, hidden: e.hidden };
    await db.exercises.put(row);
    onSaved?.({ ...e, name });
    onClose();
  };
  const rest = e.restSec === undefined ? '' : String(e.restSec);
  return (
    <Sheet title={exercise ? L('Exercise settings', 'Ustawienia ćwiczenia') : L('Custom exercise', 'Własne ćwiczenie')} onClose={onClose}>
      {e.custom ? (
        <>
          <Field label={L('Name', 'Nazwa')} hint={clash ? L('An exercise with this name already exists.', 'Ćwiczenie o tej nazwie już istnieje.') : undefined}><input value={e.name} onChange={(x) => patch({ name: x.target.value })} /></Field>
          <Field label={L('Equipment', 'Sprzęt')}>
            <select value={e.equipment} onChange={(x) => {
              const equipment = x.target.value as Equipment;
              patch({ equipment, ...(!touched && { gymSpecific: defaultGymSpecific(equipment) }) });
            }}>{entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Field>
          <Field label={L('Primary muscle', 'Partia główna')}>
            <select value={e.primary} onChange={(x) => patch({ primary: x.target.value as Muscle, secondary: e.secondary.filter((m) => m !== x.target.value) })}>
              {entries(MUSCLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label={L('What you log', 'Zapisywany wynik')}>
            <select value={e.measure} onChange={(x) => patch({ measure: x.target.value as Measure })}>{entries(MEASURES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Field>
          <details className="more"><summary>{L('Secondary muscles', 'Partie pomocnicze')} ({e.secondary.length})</summary>
            <p className="hint">{L('These count as half a set. Select them only for heavy compound lifts.', 'Liczą się za pół serii. Zaznaczaj je tylko w ciężkich ćwiczeniach złożonych.')}</p>
            <div className="chips wrap">
              {entries(MUSCLES).filter(([k]) => k !== e.primary).map(([k, v]) => {
                const on = e.secondary.includes(k);
                return <button key={k} className="chip" aria-pressed={on} onClick={() => patch({ secondary: on ? e.secondary.filter((m) => m !== k) : [...e.secondary, k] })}>{v}</button>;
              })}
            </div>
          </details>
        </>
      ) : (
        <p className="hint">{e.name}: {exerciseMeta(e)}{e.secondary.length > 0 && `. ${L('Secondary:', 'Pomocniczo:')} ${e.secondary.map((m) => MUSCLES[m].toLowerCase()).join(', ')}`}.</p>
      )}
      <Toggle label={L('Separate results for each gym', 'Wyniki osobno dla każdej siłowni')} hint={L('Turn on when the equipment differs between gyms.', 'Włącz, gdy sprzęt różni się między siłowniami.')} value={e.gymSpecific} onChange={(v) => { setTouched(true); patch({ gymSpecific: v }); }} />
      <Field label={L('Rest after a set', 'Przerwa po serii')}>
        <select value={rest} onChange={(x) => patch({ restSec: x.target.value === '' ? undefined : Number(x.target.value) })}>
          <option value="">{L('Default', 'Domyślna')} ({restLabel(settings.restSec)})</option>
          {REST.map((s) => <option key={s} value={s}>{restLabel(s)}</option>)}
        </select>
      </Field>
      {exercise && <Toggle label={L('Hide from the exercise list', 'Ukryj na liście ćwiczeń')} value={!!e.hidden} onChange={(hidden) => patch({ hidden })} />}
      <button className="primary" disabled={!name || clash} onClick={save}>{L('Save', 'Zapisz')}</button>
      {exercise?.custom && !used && (
        <button className="danger" onClick={async () => {
          if (!confirm(L(`Delete exercise “${e.name}”?`, `Usunąć ćwiczenie „${e.name}”?`))) return;
          location.hash = '#/exercises';
          await db.exercises.delete(e.id);
        }}>{L('Delete exercise', 'Usuń ćwiczenie')}</button>
      )}
    </Sheet>
  );
}

export const REST = [0, 30, 45, 60, 75, 90, 120, 150, 180, 210, 240, 300];
export const restLabel = (s: number) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : L('no rest', 'bez przerwy'));
