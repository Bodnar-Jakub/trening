import { L, locale } from '../lib/i18n';
import { useMemo, useState } from 'react';
import { startWorkout, toPlanItems } from '../actions';
import { db } from '../db';
import { date, duration, num, plural, setMark, setText, time } from '../lib/format';
import { setValid } from '../lib/history';
import { newRecords, recordHistory, workoutSets, workoutVolume } from '../lib/stats';
import { go, useGuard } from '../router';
import { useActive, useData } from '../store';
import { uid, type Workout } from '../types';
import { Items } from '../ui/Items';
import { Figure } from '../ui/Figure';
import { Empty, Field, Header, Icon, NumInput, TextArea } from '../ui/kit';
import { GymPicker, Records } from './Workout';

const monthKey = (t: number) => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); };
const monthName = (k: number) => new Date(Math.floor(k / 12), k % 12, 1).toLocaleDateString(locale(), { month: 'long', year: 'numeric' });

export function HistoryScreen() {
  const { workouts, exs, gymName, gyms } = useData();
  const [month, setMonth] = useState(() => monthKey(Date.now()));
  const [gym, setGym] = useState('');
  const [limit, setLimit] = useState(30);
  const list = gym ? workouts.filter((w) => (w.gymId ?? '-') === gym) : workouts;
  const shown = list.slice(0, limit);
  const records = useMemo(() => recordHistory(workouts, exs), [workouts, exs]);
  const byDay = useMemo(() => {
    const m = new Map<number, Workout>();
    for (const w of list) if (monthKey(w.start) === month) m.set(new Date(w.start).getDate(), w);
    return m;
  }, [workouts, gym, month]);
  const first = new Date(Math.floor(month / 12), month % 12, 1);
  const days = new Date(Math.floor(month / 12), (month % 12) + 1, 0).getDate();
  const today = monthKey(Date.now()) === month ? new Date().getDate() : 0;
  return (
    <>
      <Header title={L('History', 'Historia')} />
      <main>
        <section className="card cal">
          <div className="cal-head">
            <button className="icon" aria-label={L('Previous month', 'Poprzedni miesiąc')} onClick={() => setMonth(month - 1)}><Icon name="back" /></button>
            <b>{monthName(month)}</b>
            <button className="icon" aria-label={L('Next month', 'Następny miesiąc')} onClick={() => setMonth(month + 1)}><Icon name="next" /></button>
          </div>
          <div className="cal-grid">
            {L(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']).map((x) => <small key={x}>{x}</small>)}
            {Array.from({ length: days }, (_, i) => i + 1).map((n) => {
              const w = byDay.get(n);
              const style = n === 1 ? { gridColumnStart: ((first.getDay() + 6) % 7) + 1 } : undefined;
              return w
                ? <a key={n} style={style} href={`#/history/${w.id}`} aria-label={`${n}, ${w.name}`}>{n}</a>
                : <span key={n} style={style} className={n === today ? 'today' : ''}>{n}</span>;
            })}
          </div>
        </section>
        {gyms.length > 0 && workouts.length > 0 && (
          <select aria-label={L('Gym', 'Siłownia')} value={gym} onChange={(e) => setGym(e.target.value)}>
            <option value="">{L('All gyms', 'Wszystkie siłownie')}</option>
            {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            <option value="-">{L('No gym', 'Bez siłowni')}</option>
          </select>
        )}
        {!list.length && <Empty title={L('No workouts', 'Brak treningów')}>{gym ? L('You have no workouts saved at this gym.', 'Na tej siłowni nie masz zapisanych treningów.') : L('Finished workouts will appear here. You can import your Hevy history in Settings.', 'Tu pojawią się zakończone treningi. Historię z Hevy wczytasz w ustawieniach.')}</Empty>}
        {shown.map((w, i) => (
          <div key={w.id}>
            {(!i || monthKey(shown[i - 1].start) !== monthKey(w.start)) && <h2 className="section">{monthName(monthKey(w.start))}</h2>}
            <a className="card session" href={`#/history/${w.id}`}>
              <span className="named"><b>{w.name}</b>{records.has(w.id) && <span className="gold"><Icon name="trophy" size={16} />{plural(records.get(w.id)!.length, 'record', 'records', 'rekord', 'rekordy', 'rekordów')}</span>}</span>
              <small>{date(w.start)} · {gymName(w.gymId)}</small>
              <p>{w.items.map((x) => `${x.sets.length} × ${exs.get(x.exerciseId)?.name ?? '?'}`).join(', ')}</p>
              <small>{duration(w.end - w.start)} · {plural(workoutSets(w), 'working set', 'working sets', 'seria robocza', 'serie robocze', 'serii roboczych')} · {num(workoutVolume(w, exs), 0)} kg</small>
            </a>
          </div>
        ))}
        {list.length > limit && <button className="secondary" onClick={() => setLimit(limit + 50)}>{L('Show older', 'Pokaż starsze')}</button>}
      </main>
    </>
  );
}

export function SessionScreen({ id }: { id: string }) {
  const d = useData();
  const active = useActive();
  const [editing, setEditing] = useState(false);
  const w = d.workouts.find((x) => x.id === id);
  const records = useMemo(() => (w ? newRecords(w, d.workouts, d.exs) : []), [w, d.workouts, d.exs]);
  const medals = new Set(records.map((r) => r.setId));
  if (!w) return <><Header title={L('Workout', 'Trening')} backTo="history" /><Empty title={L('This workout no longer exists', 'Tego treningu już nie ma')} /></>;
  if (editing) return <SessionEdit w={w} onDone={() => setEditing(false)} />;
  return (
    <>
      <Header title={w.name} backTo="history"><button className="small" onClick={() => setEditing(true)}>{L('Edit', 'Edytuj')}</button></Header>
      <main>
        <p className="lead">{date(w.start)}, {time(w.start)} · {d.gymName(w.gymId)}</p>
        <div className="stats">
          <div><b>{duration(w.end - w.start)}</b><small>{L('time', 'czas')}</small></div>
          <div><b>{num(workoutVolume(w, d.exs), 0)}</b><small>{L('kg volume', 'kg objętości')}</small></div>
          <div><b>{workoutSets(w)}</b><small>{L('working sets', 'serie robocze')}</small></div>
        </div>
        {w.notes && <p className="note-text">{w.notes}</p>}
        <Records records={records} />
        {w.items.map((i) => {
          const ex = d.exs.get(i.exerciseId);
          let n = 0;
          return (
            <section key={i.id} className="card">
              <a className="ex-name" href={`#/exercises/${i.exerciseId}`}>{ex && <Figure ex={ex} />}{ex?.name ?? L('Deleted exercise', 'Usunięte ćwiczenie')}</a>
              {i.superset && <small className="ss-label"> {L('superset', 'superseria')}</small>}
              {i.notes && <p className="note-text">{i.notes}</p>}
              <ul className="plain">
                {i.sets.map((s) => <li key={s.id}><span className={`type t-${s.type}`}>{s.type === 'warmup' ? setMark(s.type) : `${++n}${setMark(s.type)}`}</span><b>{ex ? setText(s, ex.measure) : ''}</b>{medals.has(s.id) && <span className="gold"><Icon name="trophy" size={16} />PR</span>}{s.rpe !== undefined && <small>RPE {num(s.rpe)}</small>}</li>)}
              </ul>
            </section>
          );
        })}
        <button className="primary" onClick={async () => {
          if (active && !confirm(L('Another workout is in progress. Discard it and start a new one?', 'Trwa już inny trening. Odrzucić go i zacząć nowy?'))) return;
          await startWorkout(d, d.settings.lastGymId ?? w.gymId, { name: w.name, items: w.items, planId: d.plans.some((p) => p.id === w.planId) ? w.planId : undefined });
          go('active');
        }}>{L('Repeat this workout', 'Powtórz ten trening')}</button>
        <button className="secondary" onClick={async () => {
          const plan = uid();
          await db.plans.put({ id: plan, name: w.name, folder: '', order: Date.now(), notes: '', items: toPlanItems(w.items) });
          go(`plan/${plan}`);
        }}>{L('Save as plan', 'Zapisz jako plan')}</button>
        <button className="danger" onClick={async () => {
          if (!confirm(L(`Delete “${w.name}” from ${date(w.start)}? This cannot be undone.`, `Usunąć trening „${w.name}” z ${date(w.start)}? Tego nie da się cofnąć.`))) return;
          await db.workouts.delete(w.id);
          go('history', true);
        }}>{L('Delete workout', 'Usuń trening')}</button>
      </main>
    </>
  );
}

const toLocal = (t: number) => new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16);

function SessionEdit({ w: original, onDone }: { w: Workout; onDone: () => void }) {
  const { exs } = useData();
  const [w, set] = useState(original);
  const [min, setMin] = useState<number | undefined>(Math.max(1, Math.round((original.end - original.start) / 60000)));
  const [start, setStart] = useState(toLocal(original.start));
  const dirty = w !== original || start !== toLocal(original.start);
  useGuard(dirty);
  const at = new Date(start).getTime();
  const items = w.items
    .map((i) => ({ ...i, sets: i.sets.filter((s) => { const ex = exs.get(i.exerciseId); return !ex || setValid(s, ex.measure); }).map(({ auto: _, ...s }) => ({ ...s, done: true })) }))
    .filter((i) => i.sets.length);
  const dropped = w.items.reduce((n, i) => n + i.sets.length, 0) - items.reduce((n, i) => n + i.sets.length, 0);
  const patch = (p: Partial<Workout>) => set((x) => ({ ...x, ...p }));
  return (
    <>
      <header className="top weave">
        <button className="link" onClick={() => { if (!dirty || confirm(L('Discard changes?', 'Porzucić zmiany?'))) onDone(); }}>{L('Cancel', 'Anuluj')}</button>
        <h1>{L('Edit', 'Edycja')}</h1>
        <button className="small" disabled={!items.length || !min || Number.isNaN(at)} onClick={async () => {
          if (dropped && !confirm(`${plural(dropped, 'incomplete set will be left out', 'incomplete sets will be left out', 'niepełna seria zostanie pominięta', 'niepełne serie zostaną pominięte', 'niepełnych serii zostanie pominiętych')}. ${L('Save?', 'Zapisać?')}`)) return;
          // Data z pola ma dokładność do minuty, więc bez zmiany zostaje dokładny początek.
          const from = start === toLocal(original.start) ? original.start : at;
          await db.workouts.put({ ...w, name: w.name.trim() || L('Workout', 'Trening'), start: from, end: from + min! * 60000, items });
          onDone();
        }}>{L('Save', 'Zapisz')}</button>
      </header>
      <main>
        <Field label={L('Name', 'Nazwa')}><input value={w.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
        <div className="row2">
          <Field label={L('Start', 'Początek')}><input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <div className="field"><span>{L('Time (min)', 'Czas (min)')}</span><NumInput label={L('Duration in minutes', 'Czas trwania w minutach')} decimal={false} value={min} onChange={setMin} /></div>
        </div>
        <GymPicker value={w.gymId} onChange={(gymId) => patch({ gymId })} />
        <TextArea label={L('Workout note', 'Notatka do treningu')} value={w.notes} onChange={(notes) => patch({ notes })} />
        <Items mode="edit" items={w.items} gymId={w.gymId} before={original.start} onChange={(f) => set((x) => ({ ...x, items: f(x.items) }))} />
      </main>
    </>
  );
}
