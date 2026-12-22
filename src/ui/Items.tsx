import { L, names } from '../lib/i18n';
import { useState } from 'react';
import { NEW_SETS, blankSet, freshItem, newSet, toggleDone } from '../actions';
import { plates, round2, warmup } from '../lib/calc';
import { fullDate, num, plural, setMark, setText } from '../lib/format';
import { matchSet, prevSets, setValid, type Prev } from '../lib/history';
import { useData } from '../store';
import { DEFAULT_PLATES, uid, type Exercise, type Gym, type Item, type SetRow, type SetType } from '../types';
import { PickerSheet, REST, restLabel } from './ExercisePicker';
import { Figure } from './Figure';
import { Icon, NumInput, Sheet, SwipeRow, TextArea, UndoBar } from './kit';

export type Mode = 'live' | 'edit' | 'plan';
const TYPE = names<SetType>({
  warmup: ['Warm-up', 'Rozgrzewkowa'], normal: ['Normal', 'Zwykła'], failure: ['To failure', 'Do upadku'], drop: ['Drop set', 'Drop set'],
});
const STEP = { kg: 2.5, reps: 1, sec: 5 } as const;
const KG_LABEL = { weight_reps: 'kg', bw_added: '+kg', bw_assisted: '−kg', reps: '', time: '' } as const;

interface Props {
  items: Item[];
  onChange: (f: (items: Item[]) => Item[]) => void;
  mode: Mode;
  gymId?: string;
  before?: number;
  /** Serie, w których padł rekord. */
  medals?: Set<string>;
  onSetDone?: (item: Item, ex: Exercise) => void;
}

export function Items({ items, onChange, mode, gymId, before, medals, onSetDone }: Props) {
  const { exs, workouts, gyms } = useData();
  const [picking, setPicking] = useState<null | 'add' | { replace: string }>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const gym = gyms.find((g) => g.id === gymId);
  const make = (ex: Exercise): Item => {
    if (mode === 'live') return freshItem(ex, gymId, workouts);
    return { id: uid(), exerciseId: ex.id, notes: '', sets: Array.from({ length: mode === 'plan' ? NEW_SETS : 1 }, () => blankSet({ auto: false })) };
  };
  const patch = (id: string, f: (i: Item) => Item) => onChange((all) => all.map((i) => (i.id === id ? f(i) : i)));
  const [undo, setUndo] = useState<{ key: string; text: string; run: () => void } | null>(null);
  const removeSet = (item: Item, set: SetRow) => {
    const at = item.sets.indexOf(set);
    patch(item.id, (i) => ({ ...i, sets: i.sets.filter((s) => s.id !== set.id) }));
    setUndo({ key: set.id, text: L('Set deleted', 'Usunięto serię'), run: () => patch(item.id, (i) => ({ ...i, sets: i.sets.toSpliced(at, 0, set) })) });
  };
  const removeItem = (item: Item) => {
    const at = items.indexOf(item);
    const linked = new Map(items.map((i) => [i.id, i.superset]));
    onChange((all) => tidy(all.filter((i) => i.id !== item.id)));
    setUndo({
      key: item.id, text: L('Exercise deleted', 'Usunięto ćwiczenie'),
      run: () => onChange((all) => tidy(all.toSpliced(at, 0, item).map((i) => ({ ...i, superset: linked.get(i.id) ?? i.superset })))),
    });
  };
  const move = (id: string, d: number) => onChange((all) => {
    const out = [...all];
    const i = out.findIndex((x) => x.id === id);
    if (!out[i + d]) return all;
    [out[i], out[i + d]] = [out[i + d], out[i]];
    return tidy(out);
  });
  // Bieżąca seria: ostatnio dotknięta, potem następna w tym samym ćwiczeniu, a na końcu pierwsza niewykonana.
  const [touched, setTouched] = useState<string>();
  const near = items.find((i) => i.sets.some((s) => s.id === touched))?.sets;
  const open1 = (sets?: SetRow[]) => sets?.find((s) => !s.done);
  const current = mode === 'live' ? (near?.find((s) => s.id === touched && !s.done) ?? open1(near) ?? open1(items.flatMap((i) => i.sets)))?.id : undefined;
  const groups = [...new Set(items.map((i) => i.superset).filter(Boolean))] as string[];
  const open = items.find((i) => i.id === menu);
  return (
    <>
      {items.map((item, at) => {
        const ex = exs.get(item.exerciseId);
        if (!ex) return null;
        const prev = prevSets(ex, gymId, workouts, before);
        const g = item.superset ? groups.indexOf(item.superset) : -1;
        return (
          <ItemCard key={item.id} {...{ item, ex, prev, mode, gymId, current, medals }} group={g} first={at === 0} last={at === items.length - 1}
            onTouch={setTouched} onMove={(d) => move(item.id, d)} onRemove={() => removeItem(item)} onRemoveSet={(s) => removeSet(item, s)}
            patch={(f) => patch(item.id, f)} onMenu={() => setMenu(item.id)}
            onDone={(next) => onSetDone?.(next, ex)} />
        );
      })}
      <button className="add" onClick={() => setPicking('add')}><Icon name="plus" size={18} /> {L('Add exercise', 'Dodaj ćwiczenie')}</button>
      {picking && (
        <PickerSheet title={picking === 'add' ? L('Add exercises', 'Dodaj ćwiczenia') : L('Replace with', 'Zamień na')} multi={picking === 'add'} onClose={() => setPicking(null)}
          onDone={(list) => {
            setPicking(null);
            if (picking === 'add') onChange((all) => [...all, ...list.map(make)]);
            else patch(picking.replace, (old) => ({ ...make(list[0]), superset: old.superset }));
          }} />
      )}
      {open && exs.get(open.exerciseId) && (
        <ItemMenu item={open} ex={exs.get(open.exerciseId)!} items={items} gym={gym} onChange={onChange} onRemove={() => { setMenu(null); removeItem(open); }}
          onReplace={() => { setMenu(null); setPicking({ replace: open.id }); }} onClose={() => setMenu(null)} />
      )}
      {undo && <UndoBar key={undo.key} text={undo.text} onUndo={undo.run} onClose={() => setUndo(null)} />}
    </>
  );
}

function ItemCard({ item, ex, prev, mode, gymId, group, current, medals, first, last, patch, onMenu, onDone, onTouch, onMove, onRemove, onRemoveSet }: {
  item: Item; ex: Exercise; prev?: Prev; mode: Mode; gymId?: string; group: number;
  patch: (f: (i: Item) => Item) => void; onMenu: () => void; onDone: (i: Item) => void;
  current?: string; medals?: Set<string>; first: boolean; last: boolean; onTouch: (setId: string) => void; onMove: (d: number) => void; onRemove: () => void; onRemoveSet: (s: SetRow) => void;
}) {
  const { gymName, workouts } = useData();
  const [setMenu, setSetMenu] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const kg = KG_LABEL[ex.measure];
  const timed = ex.measure === 'time';
  const rpe = mode !== 'plan';
  const cols = ['34px', 'minmax(38px,1fr)', kg && 'minmax(62px,1.1fr)', 'minmax(38px,.9fr)', rpe && '40px', mode === 'live' && '44px'].filter(Boolean).join(' ');
  const edit = (id: string, p: Partial<SetRow>) =>
    patch((i) => ({ ...i, sets: i.sets.map((s) => {
      if (s.id !== id) return s;
      const next = { ...s, ...p, auto: false };
      return { ...next, done: next.done && setValid(next, ex.measure) };
    }) }));
  let n = 0;
  const now = item.sets.find((s) => s.id === current);
  const step = (key: keyof typeof STEP, d: 1 | -1) => now && edit(now.id, { [key]: Math.max(0, round2((now[key] ?? 0) + d * STEP[key])) });
  const cur = item.sets.find((s) => s.id === setMenu);
  return (
    <section className={`card item${now ? ' now' : ''}`} aria-label={ex.name}>
      <div className="item-head">
        <Figure ex={ex} />
        <div>
          {group >= 0 && <small className="ss-label">{L('Superset', 'Superseria')} {group + 1}</small>}
          <a href={`#/exercises/${ex.id}`}>{ex.name}</a>
        </div>
        <button className="icon" aria-label={`${L('Options:', 'Opcje:')} ${ex.name}`} onClick={onMenu}><Icon name="more" /></button>
      </div>
      {prev && !prev.sameGym && mode !== 'plan' && (
        <p className="other">{L('First time here.', 'Pierwszy raz tutaj.')} {gymName(prev.workout.gymId)}, {fullDate(prev.workout.start)}: {prev.sets.filter((s) => s.type !== 'warmup').map((s) => setText(s, ex.measure)).join(', ')}</p>
      )}
      {(item.notes || noteOpen) && <TextArea label={L('Exercise note', 'Notatka do ćwiczenia')} value={item.notes} onChange={(notes) => patch((i) => ({ ...i, notes }))} />}
      <div className="sets" role="table" aria-label={L('Sets', 'Serie')}>
        <div className="set head" role="row" style={{ gridTemplateColumns: cols }}>
          <span role="columnheader">{L('Set', 'Seria')}</span><span role="columnheader">{L('Previous', 'Ostatnio')}</span>{kg && <span role="columnheader">{kg}</span>}
          <span role="columnheader">{timed ? L('seconds', 'sekundy') : L('reps', 'powt.')}</span>{rpe && <span role="columnheader">RPE</span>}{mode === 'live' && <span role="columnheader"><Icon name="check" size={16} /></span>}
        </div>
        {item.sets.map((s, i) => {
          const no = s.type === 'warmup' ? setMark(s.type) : `${++n}${setMark(s.type)}`;
          const m = prev?.sameGym ? matchSet(prev, item.sets, i) : undefined;
          const valid = setValid(s, ex.measure);
          return (
            <SwipeRow key={s.id} onDelete={() => onRemoveSet(s)}>
            <div role="row" className={`set${s.done && mode === 'live' ? ' done' : ''}${s.id === current ? ' current' : ''}`} style={{ gridTemplateColumns: cols }}
              onFocus={(e) => { if (e.target instanceof HTMLInputElement) onTouch(s.id); }}>
              <button className={`type t-${s.type}`} aria-label={`${L('Set', 'Seria')} ${no}: ${TYPE[s.type]}. ${L('Change type or delete', 'Zmień rodzaj lub usuń')}`} onClick={() => setSetMenu(s.id)}>{no}</button>
              {medals?.has(s.id)
                ? <span className="prev medal" role="img" aria-label={L('New record', 'Nowy rekord')}><Icon name="trophy" size={18} />PR</span>
                : <span className="prev">{m ? setText(m, ex.measure) : '–'}</span>}
              {kg && <NumInput label={`${L('Set', 'Seria')} ${no}, kg`} value={s.kg} onChange={(v) => edit(s.id, { kg: v })} />}
              {timed
                ? <NumInput label={`${L('Set', 'Seria')} ${no}, ${L('seconds', 'sekundy')}`} decimal={false} value={s.sec} onChange={(v) => edit(s.id, { sec: v })} />
                : <NumInput label={`${L('Set', 'Seria')} ${no}, ${L('reps', 'powtórzenia')}`} decimal={false} value={s.reps} onChange={(v) => edit(s.id, { reps: v })} />}
              {rpe && (
                <select className="rpe" aria-label={`${L('Set', 'Seria')} ${no}, RPE`} value={s.rpe ?? ''} onChange={(e) => {
                  const v = e.target.value ? Number(e.target.value) : undefined;
                  patch((it) => ({ ...it, sets: it.sets.map((x) => (x.id === s.id ? { ...x, rpe: v } : x)) }));
                }}>
                  <option value="">–</option>
                  {[...new Set([10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6, ...(s.rpe ? [s.rpe] : [])])].map((v) => <option key={v} value={v}>{num(v)}</option>)}
                </select>
              )}
              {mode === 'live' && (
                <button className="tick" aria-pressed={s.done} aria-label={`${L('Complete set', 'Zatwierdź serię')} ${no}`} disabled={!s.done && !valid} onClick={() => {
                  patch((it) => toggleDone(it, s.id, ex));
                  onTouch(s.id);
                  if (!s.done) onDone(item);
                }}><Icon name="check" /></button>
              )}
            </div>
            </SwipeRow>
          );
        })}
      </div>
      {now && (
        <div className="steppers">
          {kg && <Stepper unit={kg} less={L('Less weight', 'Mniejszy ciężar')} more={L('More weight', 'Większy ciężar')} zero={!now.kg} onStep={(d) => step('kg', d)} />}
          {timed
            ? <Stepper unit={L('sec', 'sek.')} less={L('Less time', 'Krótszy czas')} more={L('More time', 'Dłuższy czas')} zero={!now.sec} onStep={(d) => step('sec', d)} />
            : <Stepper unit={L('reps', 'powt.')} less={L('Fewer reps', 'Mniej powtórzeń')} more={L('More reps', 'Więcej powtórzeń')} zero={!now.reps} onStep={(d) => step('reps', d)} />}
        </div>
      )}
      <div className="item-foot">
        <div className="count-sets">
          {item.sets.length > 1
            ? <button className="icon" aria-label={L('Remove last set', 'Usuń ostatnią serię')} onClick={() => onRemoveSet(item.sets.at(-1)!)}><Icon name="minus" size={20} /></button>
            : <button className="icon" aria-label={L('Delete exercise', 'Usuń ćwiczenie')} onClick={onRemove}><Icon name="trash" size={20} /></button>}
          <span>{plural(item.sets.length, 'set', 'sets', 'seria', 'serie', 'serii')}</span>
          <button className="icon" aria-label={L('Add set', 'Dodaj serię')} onClick={() => patch((i) => ({ ...i, sets: [...i.sets, mode === 'live' ? newSet(i, ex, gymId, workouts) : { ...(i.sets.at(-1) ?? blankSet()), id: uid(), rpe: undefined, auto: false }] }))}><Icon name="plus" size={20} /></button>
        </div>
        {!item.notes && !noteOpen && <button className="icon" aria-label={L('Add note', 'Dodaj notatkę')} onClick={() => setNoteOpen(true)}><Icon name="note" size={20} /></button>}
        <button className="icon move" disabled={first} aria-label={`${L('Move up:', 'Przesuń wyżej:')} ${ex.name}`} onClick={() => onMove(-1)}><Icon name="up" /></button>
        <button className="icon" disabled={last} aria-label={`${L('Move down:', 'Przesuń niżej:')} ${ex.name}`} onClick={() => onMove(1)}><Icon name="down" /></button>
      </div>
      {cur && (
        <Sheet title={L('Set type', 'Rodzaj serii')} onClose={() => setSetMenu(null)}>
          <div className="menu">
            {(Object.keys(TYPE) as SetType[]).map((t) => (
              <button key={t} aria-pressed={cur.type === t} onClick={() => {
                patch((i) => ({ ...i, sets: i.sets.map((s) => (s.id === cur.id ? { ...s, type: t } : s)) }));
                setSetMenu(null);
              }}><b className={`type t-${t}`}>{setMark(t) || '1'}</b>{TYPE[t]}</button>
            ))}
            <button className="danger" onClick={() => { setSetMenu(null); onRemoveSet(cur); }}><Icon name="trash" /> {L('Delete set', 'Usuń serię')}</button>
          </div>
        </Sheet>
      )}
    </section>
  );
}

const Stepper = ({ unit, less, more, zero, onStep }: { unit: string; less: string; more: string; zero: boolean; onStep: (d: 1 | -1) => void }) => (
  <div className="stepper">
    <button aria-label={less} disabled={zero} onClick={() => onStep(-1)}><Icon name="minus" /></button>
    <span>{unit}</span>
    <button aria-label={more} onClick={() => onStep(1)}><Icon name="plus" /></button>
  </div>
);

/** Superseria z jednym ćwiczeniem przestaje być superserią, a grupa musi leżeć obok siebie. */
function tidy(items: Item[]): Item[] {
  const seen = new Set<string>();
  const out = items.map((i, k) => {
    if (!i.superset) return i;
    if (items[k - 1]?.superset !== i.superset && seen.has(i.superset)) return { ...i, superset: undefined };
    seen.add(i.superset);
    return i;
  });
  return out.map((i) => (i.superset && out.filter((x) => x.superset === i.superset).length < 2 ? { ...i, superset: undefined } : i));
}

function ItemMenu({ item, ex, items, gym, onChange, onRemove, onReplace, onClose }: {
  item: Item; ex: Exercise; items: Item[]; gym?: Gym; onChange: Props['onChange']; onRemove: () => void; onReplace: () => void; onClose: () => void;
}) {
  const { settings } = useData();
  const [view, setView] = useState<'menu' | 'plates' | 'warmup'>('menu');
  const at = items.indexOf(item);
  const next = items[at + 1];
  const linked = next && item.superset && next.superset === item.superset;
  const act = (f: (all: Item[]) => Item[]) => { onChange((all) => tidy(f(all))); onClose(); };
  const work = item.sets.find((s) => s.type !== 'warmup' && s.kg)?.kg;
  if (view === 'plates') return <PlatesSheet start={work} gym={gym} onClose={onClose} />;
  if (view === 'warmup')
    return <WarmupSheet work={work} bar={ex.equipment === 'barbell' || ex.equipment === 'smith' ? gym?.bar ?? 20 : 0} onClose={onClose}
      onApply={(sets) => act((all) => all.map((i) => (i.id === item.id
        ? { ...i, sets: [
            ...i.sets.filter((s) => s.type === 'warmup' && s.done),
            ...sets.map((s): SetRow => ({ id: uid(), type: 'warmup', ...s, done: false })),
            ...i.sets.filter((s) => s.type !== 'warmup'),
          ] }
        : i)))} />;
  return (
    <Sheet title={ex.name} onClose={onClose}>
      <div className="menu">
        {ex.measure === 'weight_reps' && <button onClick={() => setView('warmup')}>{L('Add warm-up sets', 'Dodaj serie rozgrzewkowe')}</button>}
        {(ex.equipment === 'barbell' || ex.equipment === 'smith' || ex.equipment === 'machine') && <button onClick={() => setView('plates')}>{L('Plate calculator', 'Kalkulator talerzy')}</button>}
        <label className="menu-field">{L('Rest', 'Przerwa')}
          <select value={item.restSec ?? ''} onChange={(e) => {
            const v = e.target.value === '' ? undefined : Number(e.target.value);
            onChange((all) => all.map((i) => (i.id === item.id ? { ...i, restSec: v } : i)));
          }}>
            <option value="">{L('Same as exercise', 'Jak w ćwiczeniu')} ({restLabel(ex.restSec ?? settings.restSec)})</option>
            {REST.map((s) => <option key={s} value={s}>{restLabel(s)}</option>)}
          </select>
        </label>
        {next && !linked && <button onClick={() => act((all) => {
          const id = item.superset ?? next.superset ?? uid();
          const merge = [item.superset, next.superset].filter(Boolean);
          return all.map((i) => (i.id === item.id || i.id === next.id || merge.includes(i.superset) ? { ...i, superset: id } : i));
        })}>{L('Superset with next exercise', 'Połącz z następnym w superserię')}</button>}
        {item.superset && <button onClick={() => act((all) => all.map((i) => (i.id === item.id ? { ...i, superset: undefined } : i)))}>{L('Remove from superset', 'Wyjmij z superserii')}</button>}
        <button onClick={onReplace}>{L('Replace exercise', 'Zamień ćwiczenie')}</button>
        <button className="danger" onClick={onRemove}><Icon name="trash" /> {L('Delete exercise', 'Usuń ćwiczenie')}</button>
      </div>
    </Sheet>
  );
}

const PLATE_H: [number, number][] = [[20, 84], [15, 74], [10, 62], [5, 50], [2.5, 40], [0, 32]];
function PlatesSheet({ start, gym, onClose }: { start?: number; gym?: Gym; onClose: () => void }) {
  const [target, setTarget] = useState(start);
  const [bar, setBar] = useState<number | undefined>(gym?.bar ?? 20);
  const r = target !== undefined ? plates(Math.min(target, 1000), bar ?? 0, gym?.plates ?? DEFAULT_PLATES) : undefined;
  return (
    <Sheet title={L('Plate calculator', 'Kalkulator talerzy')} onClose={onClose}>
      <div className="row2">
        <div className="field"><span>{L('Total weight (kg)', 'Ciężar razem (kg)')}</span><NumInput label={L('Total weight', 'Ciężar razem')} value={target} onChange={setTarget} /></div>
        <div className="field"><span>{L('Bar (kg)', 'Gryf (kg)')}</span><NumInput label={L('Bar', 'Gryf')} value={bar} onChange={setBar} /></div>
      </div>
      {r && (
        <>
          <div className="bar" aria-hidden="true">{r.side.map((p, i) => <i key={i} style={{ height: PLATE_H.find(([k]) => p >= k)![1] }}>{num(p)}</i>)}</div>
          <p className="big">{r.side.length ? `${L('Per side:', 'Na stronę:')} ${r.side.map((p) => num(p)).join(' + ')}` : L('Just the bar', 'Sam gryf')}</p>
          {r.missing > 0 && <p className="hint">{L(`You cannot load this weight. Closest: ${num(r.total)} kg, ${num(r.missing)} kg short.`, `Tego ciężaru nie złożysz. Najbliżej: ${num(r.total)} kg, brakuje ${num(r.missing)} kg.`)}</p>}
          {r.missing < 0 && <p className="hint">{L('The bar alone weighs more:', 'Sam gryf waży więcej:')} {num(r.total)} kg.</p>}
        </>
      )}
      <p className="hint">{L('Plates:', 'Talerze:')} {gym ? gym.name : L('standard set', 'standardowy zestaw')}. {L('Change them in the gym settings.', 'Zmienisz je w ustawieniach siłowni.')}</p>
    </Sheet>
  );
}

function WarmupSheet({ work, bar, onApply, onClose }: { work?: number; bar: number; onApply: (s: { kg: number; reps: number }[]) => void; onClose: () => void }) {
  const { settings } = useData();
  const [kg, setKg] = useState(work);
  const [b, setB] = useState<number | undefined>(bar);
  const sets = kg ? warmup(kg, b ?? 0, settings.warmup) : [];
  return (
    <Sheet title={L('Warm-up sets', 'Serie rozgrzewkowe')} onClose={onClose}>
      <div className="row2">
        <div className="field"><span>{L('Working weight (kg)', 'Ciężar roboczy (kg)')}</span><NumInput label={L('Working weight', 'Ciężar roboczy')} value={kg} onChange={setKg} /></div>
        <div className="field"><span>{L('Empty bar (kg)', 'Pusty gryf (kg)')}</span><NumInput label={L('Empty bar', 'Pusty gryf')} value={b} onChange={setB} /></div>
      </div>
      {sets.length > 0 ? <ul className="plain">{sets.map((s) => <li key={s.kg}><b>{num(s.kg)} kg</b> × {s.reps}<small>{Math.round((s.kg / kg!) * 100)}%</small></li>)}</ul> : <p className="hint">{L('Enter a working weight heavier than the bar.', 'Wpisz ciężar roboczy, większy niż gryf.')}</p>}
      <button className="primary" disabled={!sets.length} onClick={() => onApply(sets.map((s) => ({ kg: round2(s.kg), reps: s.reps })))}>{L('Insert at the start', 'Wstaw na początek')}</button>
      <p className="hint">{L('Replaces warm-up sets you have not done yet. Change the percentages in Settings.', 'Zastąpi niewykonane serie rozgrzewkowe. Procenty zmienisz w ustawieniach.')}</p>
    </Sheet>
  );
}
