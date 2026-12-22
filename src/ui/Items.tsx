import { useState } from 'react';
import { blankSet, freshItem, newSet, toggleDone } from '../actions';
import { plates, round2, warmup } from '../lib/calc';
import { fullDate, num, setText } from '../lib/format';
import { matchSet, prevSets, setValid, type Prev } from '../lib/history';
import { useData } from '../store';
import { DEFAULT_PLATES, uid, type Exercise, type Gym, type Item, type SetRow, type SetType } from '../types';
import { PickerSheet, REST, restLabel } from './ExercisePicker';
import { Icon, NumInput, Sheet, TextArea } from './kit';

export type Mode = 'live' | 'edit' | 'plan';
const TYPE: Record<SetType, [string, string]> = {
  warmup: ['R', 'Rozgrzewkowa'], normal: ['', 'Zwykła'], failure: ['U', 'Do upadku'], drop: ['D', 'Drop set'],
};
const KG_LABEL = { weight_reps: 'kg', bw_added: '+kg', bw_assisted: '−kg', reps: '', time: '' } as const;

interface Props {
  items: Item[];
  onChange: (f: (items: Item[]) => Item[]) => void;
  mode: Mode;
  gymId?: string;
  before?: number;
  onSetDone?: (item: Item, ex: Exercise) => void;
}

export function Items({ items, onChange, mode, gymId, before, onSetDone }: Props) {
  const { exs, workouts, gyms } = useData();
  const [picking, setPicking] = useState<null | 'add' | { replace: string }>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const gym = gyms.find((g) => g.id === gymId);
  const make = (ex: Exercise): Item => {
    if (mode === 'live') return freshItem(ex, gymId, workouts);
    const sets = mode === 'plan' ? [1, 2, 3] : [1];
    return { id: uid(), exerciseId: ex.id, notes: '', sets: sets.map(() => blankSet({ auto: false })) };
  };
  const patch = (id: string, f: (i: Item) => Item) => onChange((all) => all.map((i) => (i.id === id ? f(i) : i)));
  const groups = [...new Set(items.map((i) => i.superset).filter(Boolean))] as string[];
  const open = items.find((i) => i.id === menu);
  return (
    <>
      {items.map((item) => {
        const ex = exs.get(item.exerciseId);
        if (!ex) return null;
        const prev = prevSets(ex, gymId, workouts, before);
        const g = item.superset ? groups.indexOf(item.superset) : -1;
        return (
          <ItemCard key={item.id} {...{ item, ex, prev, mode, gymId }} group={g}
            patch={(f) => patch(item.id, f)} onMenu={() => setMenu(item.id)}
            onDone={(next) => onSetDone?.(next, ex)} />
        );
      })}
      <button className="add" onClick={() => setPicking('add')}><Icon name="plus" size={18} /> Dodaj ćwiczenie</button>
      {picking && (
        <PickerSheet title={picking === 'add' ? 'Dodaj ćwiczenia' : 'Zamień na'} multi={picking === 'add'} onClose={() => setPicking(null)}
          onDone={(list) => {
            setPicking(null);
            if (picking === 'add') onChange((all) => [...all, ...list.map(make)]);
            else patch(picking.replace, (old) => ({ ...make(list[0]), superset: old.superset }));
          }} />
      )}
      {open && exs.get(open.exerciseId) && (
        <ItemMenu item={open} ex={exs.get(open.exerciseId)!} items={items} mode={mode} gym={gym} onChange={onChange}
          onReplace={() => { setMenu(null); setPicking({ replace: open.id }); }} onClose={() => setMenu(null)} />
      )}
    </>
  );
}

function ItemCard({ item, ex, prev, mode, gymId, group, patch, onMenu, onDone }: {
  item: Item; ex: Exercise; prev?: Prev; mode: Mode; gymId?: string; group: number;
  patch: (f: (i: Item) => Item) => void; onMenu: () => void; onDone: (i: Item) => void;
}) {
  const { gymName, workouts } = useData();
  const [setMenu, setSetMenu] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const kg = KG_LABEL[ex.measure];
  const timed = ex.measure === 'time';
  const rpe = mode !== 'plan';
  const cols = ['34px', 'minmax(38px,1.1fr)', kg && 'minmax(56px,1fr)', 'minmax(38px,.9fr)', rpe && '40px', mode === 'live' && '44px'].filter(Boolean).join(' ');
  const edit = (id: string, p: Partial<SetRow>) =>
    patch((i) => ({ ...i, sets: i.sets.map((s) => {
      if (s.id !== id) return s;
      const next = { ...s, ...p, auto: false };
      return { ...next, done: next.done && setValid(next, ex.measure) };
    }) }));
  let n = 0;
  const cur = item.sets.find((s) => s.id === setMenu);
  return (
    <section className={`card item${group >= 0 ? ` ss ss${group % 4}` : ''}`} aria-label={ex.name}>
      <div className="item-head">
        <div>
          {group >= 0 && <small className="ss-label">Superseria {group + 1}</small>}
          <a href={`#/exercises/${ex.id}`}>{ex.name}</a>
        </div>
        <button className="icon" aria-label={`Opcje: ${ex.name}`} onClick={onMenu}><Icon name="more" /></button>
      </div>
      {prev && !prev.sameGym && mode !== 'plan' && (
        <p className="other">Pierwszy raz tutaj. {gymName(prev.workout.gymId)}, {fullDate(prev.workout.start)}: {prev.sets.filter((s) => s.type !== 'warmup').map((s) => setText(s, ex.measure)).join(', ')}</p>
      )}
      {(item.notes || noteOpen) && <TextArea label="Notatka do ćwiczenia" value={item.notes} onChange={(notes) => patch((i) => ({ ...i, notes }))} />}
      <div className="sets" role="table" aria-label="Serie">
        <div className="set head" role="row" style={{ gridTemplateColumns: cols }}>
          <span role="columnheader">Seria</span><span role="columnheader">Ostatnio</span>{kg && <span role="columnheader">{kg}</span>}
          <span role="columnheader">{timed ? 'sekundy' : 'powt.'}</span>{rpe && <span role="columnheader">RPE</span>}{mode === 'live' && <span role="columnheader"><Icon name="check" size={16} /></span>}
        </div>
        {item.sets.map((s, i) => {
          const no = s.type === 'warmup' ? 'R' : `${++n}${TYPE[s.type][0]}`;
          const m = prev?.sameGym ? matchSet(prev, item.sets, i) : undefined;
          const valid = setValid(s, ex.measure);
          return (
            <div key={s.id} role="row" className={`set${s.done && mode === 'live' ? ' done' : ''}`} style={{ gridTemplateColumns: cols }}>
              <button className={`type t-${s.type}`} aria-label={`Seria ${no}: ${TYPE[s.type][1]}. Zmień rodzaj lub usuń`} onClick={() => setSetMenu(s.id)}>{no}</button>
              <span className="prev">{m ? setText(m, ex.measure) : '–'}</span>
              {kg && <NumInput label={`Seria ${no}, kg`} value={s.kg} onChange={(v) => edit(s.id, { kg: v })} />}
              {timed
                ? <NumInput label={`Seria ${no}, sekundy`} decimal={false} value={s.sec} onChange={(v) => edit(s.id, { sec: v })} />
                : <NumInput label={`Seria ${no}, powtórzenia`} decimal={false} value={s.reps} onChange={(v) => edit(s.id, { reps: v })} />}
              {rpe && (
                <select className="rpe" aria-label={`Seria ${no}, RPE`} value={s.rpe ?? ''} onChange={(e) => {
                  const v = e.target.value ? Number(e.target.value) : undefined;
                  patch((it) => ({ ...it, sets: it.sets.map((x) => (x.id === s.id ? { ...x, rpe: v } : x)) }));
                }}>
                  <option value="">–</option>
                  {[...new Set([10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6, ...(s.rpe ? [s.rpe] : [])])].map((v) => <option key={v} value={v}>{num(v)}</option>)}
                </select>
              )}
              {mode === 'live' && (
                <button className="tick" aria-pressed={s.done} aria-label={`Zatwierdź serię ${no}`} disabled={!s.done && !valid} onClick={() => {
                  patch((it) => toggleDone(it, s.id, ex));
                  if (!s.done) onDone(item);
                }}><Icon name="check" /></button>
              )}
            </div>
          );
        })}
      </div>
      <div className="item-foot">
        <button onClick={() => patch((i) => ({ ...i, sets: [...i.sets, mode === 'live' ? newSet(i, ex, gymId, workouts) : { ...(i.sets.at(-1) ?? blankSet()), id: uid(), rpe: undefined, auto: false }] }))}><Icon name="plus" size={16} /> Seria</button>
        {!item.notes && !noteOpen && <button onClick={() => setNoteOpen(true)}>Notatka</button>}
      </div>
      {cur && (
        <Sheet title="Rodzaj serii" onClose={() => setSetMenu(null)}>
          <div className="menu">
            {(Object.keys(TYPE) as SetType[]).map((t) => (
              <button key={t} aria-pressed={cur.type === t} onClick={() => {
                patch((i) => ({ ...i, sets: i.sets.map((s) => (s.id === cur.id ? { ...s, type: t } : s)) }));
                setSetMenu(null);
              }}><b className={`type t-${t}`}>{TYPE[t][0] || '1'}</b>{TYPE[t][1]}</button>
            ))}
            <button className="danger" onClick={() => { patch((i) => ({ ...i, sets: i.sets.filter((s) => s.id !== cur.id) })); setSetMenu(null); }}>Usuń serię</button>
          </div>
        </Sheet>
      )}
    </section>
  );
}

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

function ItemMenu({ item, ex, items, mode, gym, onChange, onReplace, onClose }: {
  item: Item; ex: Exercise; items: Item[]; mode: Mode; gym?: Gym; onChange: Props['onChange']; onReplace: () => void; onClose: () => void;
}) {
  const { settings } = useData();
  const [view, setView] = useState<'menu' | 'plates' | 'warmup'>('menu');
  const at = items.indexOf(item);
  const next = items[at + 1];
  const linked = next && item.superset && next.superset === item.superset;
  const act = (f: (all: Item[]) => Item[]) => { onChange((all) => tidy(f(all))); onClose(); };
  const move = (d: number) => onChange((all) => {
    const out = [...all];
    const i = out.findIndex((x) => x.id === item.id);
    if (!out[i + d]) return all;
    [out[i], out[i + d]] = [out[i + d], out[i]];
    return tidy(out);
  });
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
        <div className="pair"><button disabled={at === 0} onClick={() => move(-1)}>Przesuń wyżej</button><button disabled={!next} onClick={() => move(1)}>Przesuń niżej</button></div>
        {ex.measure === 'weight_reps' && <button onClick={() => setView('warmup')}>Dodaj serie rozgrzewkowe</button>}
        {(ex.equipment === 'barbell' || ex.equipment === 'smith' || ex.equipment === 'machine') && <button onClick={() => setView('plates')}>Kalkulator talerzy</button>}
        <label className="menu-field">Przerwa
          <select value={item.restSec ?? ''} onChange={(e) => {
            const v = e.target.value === '' ? undefined : Number(e.target.value);
            onChange((all) => all.map((i) => (i.id === item.id ? { ...i, restSec: v } : i)));
          }}>
            <option value="">Jak w ćwiczeniu ({restLabel(ex.restSec ?? settings.restSec)})</option>
            {REST.map((s) => <option key={s} value={s}>{restLabel(s)}</option>)}
          </select>
        </label>
        {next && !linked && <button onClick={() => act((all) => {
          const id = item.superset ?? next.superset ?? uid();
          const merge = [item.superset, next.superset].filter(Boolean);
          return all.map((i) => (i.id === item.id || i.id === next.id || merge.includes(i.superset) ? { ...i, superset: id } : i));
        })}>Połącz z następnym w superserię</button>}
        {item.superset && <button onClick={() => act((all) => all.map((i) => (i.id === item.id ? { ...i, superset: undefined } : i)))}>Wyjmij z superserii</button>}
        <button onClick={onReplace}>Zamień ćwiczenie</button>
        <button className="danger" onClick={() => {
          if (mode === 'live' && item.sets.some((s) => s.done) && !confirm(`Usunąć „${ex.name}” razem z zapisanymi seriami?`)) return;
          act((all) => all.filter((i) => i.id !== item.id));
        }}>Usuń ćwiczenie</button>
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
    <Sheet title="Kalkulator talerzy" onClose={onClose}>
      <div className="row2">
        <div className="field"><span>Ciężar razem (kg)</span><NumInput label="Ciężar razem" value={target} onChange={setTarget} /></div>
        <div className="field"><span>Gryf (kg)</span><NumInput label="Gryf" value={bar} onChange={setBar} /></div>
      </div>
      {r && (
        <>
          <div className="bar" aria-hidden="true">{r.side.map((p, i) => <i key={i} style={{ height: PLATE_H.find(([k]) => p >= k)![1] }}>{num(p)}</i>)}</div>
          <p className="big">{r.side.length ? `Na stronę: ${r.side.map((p) => num(p)).join(' + ')}` : 'Sam gryf'}</p>
          {r.missing > 0 && <p className="hint">Tego ciężaru nie złożysz. Najbliżej: {num(r.total)} kg, brakuje {num(r.missing)} kg.</p>}
          {r.missing < 0 && <p className="hint">Sam gryf waży więcej: {num(r.total)} kg.</p>}
        </>
      )}
      <p className="hint">Talerze: {gym ? gym.name : 'standardowy zestaw'}. Zmienisz je w ustawieniach siłowni.</p>
    </Sheet>
  );
}

function WarmupSheet({ work, bar, onApply, onClose }: { work?: number; bar: number; onApply: (s: { kg: number; reps: number }[]) => void; onClose: () => void }) {
  const { settings } = useData();
  const [kg, setKg] = useState(work);
  const [b, setB] = useState<number | undefined>(bar);
  const sets = kg ? warmup(kg, b ?? 0, settings.warmup) : [];
  return (
    <Sheet title="Serie rozgrzewkowe" onClose={onClose}>
      <div className="row2">
        <div className="field"><span>Ciężar roboczy (kg)</span><NumInput label="Ciężar roboczy" value={kg} onChange={setKg} /></div>
        <div className="field"><span>Pusty gryf (kg)</span><NumInput label="Pusty gryf" value={b} onChange={setB} /></div>
      </div>
      {sets.length > 0 ? <ul className="plain">{sets.map((s) => <li key={s.kg}><b>{num(s.kg)} kg</b> × {s.reps}<small>{Math.round((s.kg / kg!) * 100)}%</small></li>)}</ul> : <p className="hint">Wpisz ciężar roboczy, większy niż gryf.</p>}
      <button className="primary" disabled={!sets.length} onClick={() => onApply(sets.map((s) => ({ kg: round2(s.kg), reps: s.reps })))}>Wstaw na początek</button>
      <p className="hint">Zastąpi niewykonane serie rozgrzewkowe. Procenty zmienisz w ustawieniach.</p>
    </Sheet>
  );
}
