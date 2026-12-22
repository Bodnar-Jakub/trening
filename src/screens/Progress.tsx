import { L } from '../lib/i18n';
import { useMemo, useState } from 'react';
import { addWeeks, weekStart } from '../lib/calc';
import { clock, date, duration, fullDate, num, plural, setText, shortDate } from '../lib/format';
import { bestRecords, exerciseSeries, KINDS, kindsFor, muscleSets, recordHistory, recordValue, weekly, type Kind } from '../lib/stats';
import { go } from '../router';
import { useActive, useData } from '../store';
import { MUSCLES, type Exercise, type Muscle } from '../types';
import { Columns, LineChart, type Series } from '../ui/Charts';
import { ExerciseForm, ExerciseList, exerciseMeta } from '../ui/ExercisePicker';
import { Figure } from '../ui/Figure';
import { Chips, Empty, Header, Icon } from '../ui/kit';
import { addToActive } from './Workout';

type Range = '3m' | '1y' | 'all';
const ranges = (): [Range, string][] => [['3m', L('3 months', '3 miesiące')], ['1y', L('Year', 'Rok')], ['all', L('All time', 'Całość')]];
const since = (r: Range) => {
  const d = new Date();
  if (r === '3m') d.setMonth(d.getMonth() - 3);
  else if (r === '1y') d.setFullYear(d.getFullYear() - 1);
  else return 0;
  return d.getTime();
};
const NONE = '-';

export function ProgressScreen() {
  const { workouts, exs, gyms } = useData();
  const [range, setRange] = useState<Range>('3m');
  const [gym, setGym] = useState('');
  const [week, setWeek] = useState(() => weekStart(Date.now()));
  const thisWeek = weekStart(Date.now());
  const first = workouts.at(-1)?.start ?? Date.now();
  const from = Math.max(since(range), first);
  const weeks = useMemo(
    () => weekly(gym ? workouts.filter((w) => (w.gymId ?? NONE) === gym) : workouts, exs, from, Date.now()),
    [workouts, exs, gym, range],
  );
  const muscles = useMemo(() => {
    const cur = muscleSets(workouts, exs, week);
    // Średnia z pełnych tygodni zakresu, bez bieżącego.
    const past: number[] = [];
    for (let w = weekStart(from); w < thisWeek; w = addWeeks(w, 1)) past.push(w);
    const sum: Partial<Record<Muscle, number>> = {};
    const inWeek = new Map<number, typeof workouts>();
    for (const w of workouts) { const k = weekStart(w.start); inWeek.set(k, [...(inWeek.get(k) ?? []), w]); }
    for (const w of past) for (const [m, n] of Object.entries(muscleSets(inWeek.get(w) ?? [], exs, w)) as [Muscle, number][]) sum[m] = (sum[m] ?? 0) + n;
    return (Object.keys(MUSCLES) as Muscle[])
      .map((m) => ({ m, n: cur[m] ?? 0, avg: past.length ? (sum[m] ?? 0) / past.length : 0 }))
      .filter((r) => r.n || r.avg >= 0.05);
  }, [workouts, exs, week, range]);
  const history = useMemo(() => recordHistory(workouts, exs), [workouts, exs]);
  const ranged = workouts.filter((w) => w.start >= from && (!gym || (w.gymId ?? NONE) === gym));
  const won = ranged.flatMap((w) => (history.get(w.id) ?? []).map((r) => ({ ...r, w })));
  const top = Math.max(1, ...muscles.map((r) => r.n));
  const total = weeks.reduce((n, w) => n + w.count, 0);
  if (!workouts.length) return <><Header title={L('Progress', 'Postępy')} /><main><Empty title={L('Nothing to show yet', 'Jeszcze nie ma czego pokazać')}>{L('Finish your first workout or import your Hevy history in Settings.', 'Zakończ pierwszy trening albo wczytaj historię z Hevy w ustawieniach.')}</Empty></main></>;
  return (
    <>
      <Header title={L('Progress', 'Postępy')} sub={<small className="sub">{L('Since', 'Od')} {fullDate(first)}</small>} />
      <main className="enter">
        <Chips label={L('Range', 'Zakres')} value={range} onChange={setRange} options={ranges()} />
        {gyms.length > 1 && (
          <select aria-label={L('Gym', 'Siłownia')} value={gym} onChange={(e) => setGym(e.target.value)}>
            <option value="">{L('All gyms', 'Wszystkie siłownie')}</option>
            {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            <option value={NONE}>{L('No gym', 'Bez siłowni')}</option>
          </select>
        )}
        <section className="card stats">
          <div><b>{ranged.length}</b><small>{plural(ranged.length, 'workout', 'workouts', 'trening', 'treningi', 'treningów').replace(/^\S+ /, '')}</small></div>
          <div><b>{duration(ranged.reduce((n, w) => n + w.end - w.start, 0))}</b><small>{L('time', 'czas')}</small></div>
          <div><b>{num(weeks.reduce((n, w) => n + w.volume, 0) / 1000, 1)} t</b><small>{L('volume', 'objętość')}</small></div>
        </section>
        <section className="card">
          <h2>{L('Records', 'Rekordy')}</h2>
          <p className="total gold"><Icon name="trophy" size={30} /><b>{won.length}</b><small>{plural(won.length, 'record in this range', 'records in this range', 'rekord w tym zakresie', 'rekordy w tym zakresie', 'rekordów w tym zakresie').replace(/^\S+ /, '')}</small></p>
          <ul className="list">{won.slice(0, 5).map((r) => {
            const ex = exs.get(r.exerciseId)!;
            return <li key={r.w.id + r.exerciseId + r.kind}><a className="line" href={`#/history/${r.w.id}`}><Figure ex={ex} /><span><b>{ex.name}</b><small>{KINDS[r.kind].label}, {shortDate(r.w.start)}</small></span><strong>{recordValue(r.kind, r.value)}</strong></a></li>;
          })}</ul>
          {!won.length && <p className="hint">{L('Beat an earlier result and it will show up here.', 'Pobij wcześniejszy wynik, a pojawi się tutaj.')}</p>}
        </section>
        <section className="card">
          <h2>{L('Workouts per week', 'Treningi w tygodniu')}</h2>
          <p className="hint">{plural(total, 'workout', 'workouts', 'trening', 'treningi', 'treningów')}, {L('average', 'średnio')} {num(total / weeks.length, 1)} {L('per week', 'na tydzień')}</p>
          <Columns label={L('Number of workouts per week', 'Liczba treningów w tygodniu')} data={weeks.map((w) => ({ t: w.week, value: w.count }))} fmt={(v) => plural(v, 'workout', 'workouts', 'trening', 'treningi', 'treningów')} fmtT={shortDate} />
        </section>
        <section className="card">
          <h2>{L('Volume per week', 'Objętość w tygodniu')}</h2>
          {!gym && gyms.length > 1 && <p className="hint">{L('Total across all gyms. Pick one to compare the same equipment.', 'Suma ze wszystkich siłowni. Wybierz jedną, żeby porównać ten sam sprzęt.')}</p>}
          <Columns label={L('Volume per week in kilograms', 'Objętość w tygodniu w kilogramach')} data={weeks.map((w) => ({ t: w.week, value: w.volume }))} fmt={(v) => `${num(v, 0)} kg`} fmtT={shortDate} />
        </section>
        <section className="card">
          <h2>{L('Sets per muscle', 'Serie na partię mięśni')}</h2>
          <div className="cal-head">
            <button className="icon" aria-label={L('Previous week', 'Poprzedni tydzień')} onClick={() => setWeek(addWeeks(week, -1))}><Icon name="back" /></button>
            <b>{week === thisWeek ? L('This week', 'Ten tydzień') : `${L('Week of', 'Tydzień od')} ${shortDate(week)}`}</b>
            <button className="icon" aria-label={L('Next week', 'Następny tydzień')} disabled={week >= thisWeek} onClick={() => setWeek(addWeeks(week, 1))}><Icon name="next" /></button>
          </div>
          {muscles.length === 0 && <p className="hint">{L('No working sets this week yet.', 'W tym tygodniu nie ma jeszcze serii roboczych.')}</p>}
          {muscles.length > 0 && (
            <table className="muscles">
              <thead><tr><th>{L('Muscle', 'Partia')}</th><th>{L('Sets', 'Serie')}</th><th>{L('Average', 'Średnio')}</th></tr></thead>
              <tbody>{muscles.map((r) => <tr key={r.m}><td>{MUSCLES[r.m]}</td><td><i style={{ width: `calc((100% - 34px) * ${r.n / top})` }} /><b>{num(r.n, 1)}</b></td><td>{num(r.avg, 1)}</td></tr>)}</tbody>
            </table>
          )}
          <p className="hint">{L('All gyms, excluding warm-ups. Secondary muscles count as half a set, and only in heavy compound lifts. The weekly average covers the selected range.', 'Ze wszystkich siłowni, bez rozgrzewki. Partie pomocnicze liczą się za pół serii i tylko w ciężkich ćwiczeniach złożonych. Średnia tygodniowa dotyczy wybranego zakresu.')}</p>
        </section>
        <button className="secondary" onClick={() => go('exercises')}>{L('Progress by exercise', 'Postępy w ćwiczeniach')}</button>
      </main>
    </>
  );
}

export function ExercisesScreen() {
  const { exercises, workouts, exs } = useData();
  const recent = [...new Set(workouts.slice(0, 20).flatMap((w) => w.items.map((i) => i.exerciseId)))].flatMap((id) => exs.get(id) ?? []).slice(0, 10);
  const count = exercises.filter((e) => !e.hidden).length;
  const [creating, setCreating] = useState(false);
  return (
    <>
      <Header title={L('Exercises', 'Ćwiczenia')} sub={<small className="sub">{plural(count, 'exercise', 'exercises', 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}</small>}><button className="icon" aria-label={L('Custom exercise', 'Własne ćwiczenie')} onClick={() => setCreating(true)}><Icon name="plus" /></button></Header>
      <main className="enter">
        {recent.length > 0 && (
          <section className="recent-box">
            <h2 className="section">{L('Recently trained', 'Ostatnio trenowane')}</h2>
            <div className="recent">{recent.map((e) => <a key={e.id} href={`#/exercises/${e.id}`}><Figure ex={e} size={64} /><small>{e.name}</small></a>)}</div>
          </section>
        )}
        <ExerciseList showHidden onPick={(e) => go(`exercises/${e.id}`)} /></main>
      {creating && <ExerciseForm onClose={() => setCreating(false)} />}
    </>
  );
}

export function ExerciseScreen({ id }: { id: string }) {
  const { exs } = useData();
  const ex = exs.get(id);
  return ex ? <ExerciseView key={id} ex={ex} /> : <><Header title={L('Exercise', 'Ćwiczenie')} backTo="exercises" /><Empty title={L('This exercise no longer exists', 'Tego ćwiczenia już nie ma')} /></>;
}

const COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];

function ExerciseView({ ex }: { ex: Exercise }) {
  const d = useData();
  const active = useActive();
  const [form, setForm] = useState(false);
  const [range, setRange] = useState<Range>('all');
  const kinds = kindsFor(ex);
  const [kind, setKind] = useState<Kind | 'total'>(ex.measure === 'weight_reps' ? 'e1rm' : kinds[0]);
  const [limit, setLimit] = useState(10);
  const sessions = useMemo(() => d.workouts.filter((w) => w.items.some((i) => i.exerciseId === ex.id && i.sets.some((s) => s.done))), [d.workouts, ex.id]);
  const gymIds = [...new Set(sessions.map((w) => w.gymId ?? NONE))];
  const split = ex.gymSpecific && gymIds.length > 1;
  const [picked, setGym] = useState('');
  const gym = picked || (active && gymIds.includes(active.gymId ?? NONE) ? active.gymId ?? NONE : gymIds[0]);
  const real = (g?: string) => (g === NONE ? undefined : g);
  const from = since(range);
  const pts = (g?: string) => exerciseSeries(ex, d.workouts, kind, real(g)).filter((p) => p.t >= from);
  const color = (g: string) => (g === NONE ? 'var(--muted)' : COLORS[d.gyms.findIndex((x) => x.id === g)] ?? 'var(--muted)');
  const all = split && gym === 'all';
  const series: Series[] = (all ? gymIds : [gym]).map((g) => ({ label: d.gymName(real(g)), color: all ? color(g) : 'var(--mark)', points: pts(g) })).filter((s) => s.points.length);
  const best = all ? undefined : bestRecords(ex, d.workouts, real(gym));
  const fmt = (k: Kind | 'total') => (v: number) => (k === 'sec' ? clock(v) : k === 'reps' ? plural(v, 'rep', 'reps', 'powtórzenie', 'powtórzenia', 'powtórzeń') : `${num(v, 1)} kg`);
  const metrics: [Kind | 'total', string][] = [...kinds.map((k): [Kind, string] => [k, k === 'volume' ? L('Best set', 'Najlepsza seria') : KINDS[k].label]), ...(ex.measure === 'weight_reps' ? [['total', L('Volume', 'Objętość')] as ['total', string]] : [])];
  const shown = all || !split ? sessions : sessions.filter((w) => (w.gymId ?? NONE) === gym);
  return (
    <>
      <Header title={ex.name} backTo="exercises"><button className="icon" aria-label={L('Exercise settings', 'Ustawienia ćwiczenia')} onClick={() => setForm(true)}><Icon name="gear" /></button></Header>
      <main>
        <div className="ex-lead"><Figure ex={ex} size={96} /><p className="lead">{exerciseMeta(ex)}{ex.en && ex.en !== ex.name && <small lang="en">{ex.en}</small>}</p></div>
        {active && <button className="secondary" onClick={() => { addToActive(ex, d); go('active'); }}>{L('Add to current workout', 'Dodaj do trwającego treningu')}</button>}
        {!sessions.length && <Empty title={L('No results', 'Brak wyników')}>{L('The chart and records appear after your first workout with this exercise.', 'Wykres i rekordy pojawią się po pierwszym treningu z tym ćwiczeniem.')}</Empty>}
        {sessions.length > 0 && (
          <>
            {split && <Chips label={L('Gym', 'Siłownia')} value={gym} onChange={setGym} options={[...gymIds.map((g): [string, string] => [g, d.gymName(real(g))]), ['all', L('All', 'Wszystkie')]]} />}
            <section className="card">
              <Chips label={L('Result', 'Wynik')} value={kind} onChange={setKind} options={metrics} />
              {series.length ? <LineChart series={series} label={`${metrics.find(([k]) => k === kind)![1]}: ${ex.name}`} fmt={fmt(kind)} fmtT={fullDate} /> : <p className="hint">{L('No data in this range.', 'Brak danych w tym zakresie.')}</p>}
              {kind === 'e1rm' && <p className="hint">{L('Estimated from sets of up to 12 reps.', 'Szacunek z serii do 12 powtórzeń.')}</p>}
              <Chips label={L('Range', 'Zakres')} value={range} onChange={setRange} options={ranges()} />
            </section>
            {best && Object.keys(best).length > 0 && (
              <section className="card">
                <h2>{L('Records', 'Rekordy')}{split && <small> · {d.gymName(real(gym))}</small>}</h2>
                <ul className="plain">{kinds.map((k) => best[k] && <li key={k}><span>{KINDS[k].label}<small>{setText(best[k].set, ex.measure)}, {fullDate(best[k].workout.start)}</small></span><b>{fmt(k)(best[k].value)}</b></li>)}</ul>
              </section>
            )}
            <h2 className="section">{L('History', 'Historia')}</h2>
            {shown.slice(0, limit).map((w) => (
              <a key={w.id} className="card session" href={`#/history/${w.id}`}>
                <b>{date(w.start)}</b><small>{w.name} · {d.gymName(w.gymId)}</small>
                <p>{w.items.filter((i) => i.exerciseId === ex.id).flatMap((i) => i.sets).map((s) => (s.type === 'warmup' ? L('W ', 'R ') : '') + setText(s, ex.measure)).join(', ')}</p>
              </a>
            ))}
            {shown.length > limit && <button className="secondary" onClick={() => setLimit(limit + 20)}>{L('Show older', 'Pokaż starsze')}</button>}
          </>
        )}
      </main>
      {form && <ExerciseForm exercise={ex} onClose={() => setForm(false)} />}
    </>
  );
}
