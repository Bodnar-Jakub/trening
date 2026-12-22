import { getLang, L } from '../lib/i18n';
import { useMemo, useState } from 'react';
import { finishWorkout, freshItem, refill, startWorkout } from '../actions';
import { db, patchSettings } from '../db';
import { clock, duration, num, plural, shortDate } from '../lib/format';
import { planDiffers } from '../lib/history';
import { freshRecords, KINDS, newRecords, recordValue, workoutSets, workoutVolume, type NewRecord } from '../lib/stats';
import { go, useGuard } from '../router';
import { currentActive, setActive, useActive, useData, useNow, useSaveError } from '../store';
import { uid, type ActiveWorkout, type Exercise, type Item, type Plan } from '../types';
import { Figure } from '../ui/Figure';
import { Items } from '../ui/Items';
import { Reward } from '../ui/Reward';
import { Chips, Empty, Field, Header, Icon, NumInput, Sheet, TextArea } from '../ui/kit';
import { BackupNudge, GymSheet } from './Settings';

export function GymPicker({ value, onChange }: { value?: string; onChange: (id: string | undefined) => void }) {
  const { gyms } = useData();
  const [adding, setAdding] = useState(false);
  const list = gyms.filter((g) => !g.hidden || g.id === value);
  return (
    <div className="gyms">
      <div className="chips" role="group" aria-label={L('Gym', 'Siłownia')}>
        {list.map((g) => <button key={g.id} className="chip" aria-pressed={g.id === value} onClick={() => onChange(g.id === value ? undefined : g.id)}>{g.name}</button>)}
        <button className="chip ghost" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> {L('Gym', 'Siłownia')}</button>
      </div>
      {adding && <GymSheet onClose={() => setAdding(false)} onSaved={onChange} />}
    </div>
  );
}

export function StartScreen() {
  const d = useData();
  const active = useActive();
  const known = d.gyms.some((g) => g.id === d.settings.lastGymId && !g.hidden);
  const visible = d.gyms.filter((g) => !g.hidden);
  const gymId = known ? d.settings.lastGymId : visible.length === 1 ? visible[0].id : undefined;
  const [menu, setMenu] = useState<Plan | null>(null);
  const start = async (p?: Plan) => {
    if (active && !confirm(L('Another workout is in progress. Discard it and start a new one?', 'Trwa już inny trening. Odrzucić go i zacząć nowy?'))) return;
    await startWorkout(d, gymId, p && { name: p.name, items: p.items, planId: p.id });
    go('active');
  };
  const folders = [...new Set(d.plans.map((p) => p.folder))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, getLang())));
  return (
    <>
      <Header title={L('Workout', 'Trening')}><a className="icon" href="#/settings" aria-label={L('Settings', 'Ustawienia')}><Icon name="gear" /></a></Header>
      <main>
        <BackupNudge />
        {active && <button className="resume carbon" onClick={() => go('active')}><span><b>{active.name || L('Workout', 'Trening')}</b><small>{L('Workout in progress', 'Trening w toku')}</small></span><span>{L('Resume', 'Wróć')}</span></button>}
        <h2 className="section">{L('Where are you training today?', 'Gdzie dziś ćwiczysz?')}</h2>
        <GymPicker value={gymId} onChange={(id) => patchSettings({ lastGymId: id })} />
        {!visible.length && <p className="hint">{L('Add your gyms so results from different machines stay separate.', 'Dodaj siłownie, żeby wyniki z różnych maszyn się nie mieszały.')}</p>}
        <button className={d.plans.length ? 'secondary' : 'primary'} onClick={() => start()}>{L('Empty workout', 'Pusty trening')}</button>
        <div className="section-row"><h2 className="section">{L('Plans', 'Plany')}</h2><button className="link" onClick={() => go('plan/new')}><Icon name="plus" size={18} /> {L('New plan', 'Nowy plan')}</button></div>
        {!d.plans.length && <Empty title={L('No plans yet', 'Nie masz jeszcze planów')}>{L('Build a plan, or save any workout from your history as one.', 'Ułóż plan albo zapisz jako plan dowolny trening z historii.')}</Empty>}
        {folders.map((f) => (
          <details key={f} open className="folder">
            {/* Bez <summary> przeglądarka wstawia własny napis, więc przy jednej grupie jest ukryty. */}
            <summary hidden={!f && folders.length === 1}>{f || L('No folder', 'Bez folderu')}</summary>
            {d.plans.filter((p) => p.folder === f).map((p) => {
              const last = d.workouts.find((w) => w.planId === p.id);
              return (
                <article key={p.id} className="card plan">
                  <div className="item-head"><div><b>{p.name}</b><small>{last ? `${L('Last done', 'Ostatnio')} ${shortDate(last.start)}${last.gymId ? `, ${d.gymName(last.gymId)}` : ''}` : L('Not done yet', 'Jeszcze niewykonany')}</small></div>
                    <button className="icon" aria-label={`${L('Plan options:', 'Opcje planu')} ${p.name}`} onClick={() => setMenu(p)}><Icon name="more" /></button></div>
                  <p>{p.items.map((i) => `${i.sets.length} × ${d.exs.get(i.exerciseId)?.name ?? '?'}`).join(', ') || L('No exercises in this plan', 'Plan bez ćwiczeń')}</p>
                  <button className="primary" onClick={() => start(p)}>{L('Start', 'Zacznij')}</button>
                </article>
              );
            })}
          </details>
        ))}
      </main>
      {menu && <PlanMenu plan={menu} onClose={() => setMenu(null)} />}
    </>
  );
}

function PlanMenu({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const { plans } = useData();
  const peers = plans.filter((p) => p.folder === plan.folder);
  const at = peers.findIndex((p) => p.id === plan.id);
  const swap = async (d: number) => {
    const order = [...peers];
    [order[at], order[at + d]] = [order[at + d], order[at]];
    const slots = peers.map((p) => p.order).sort((a, b) => a - b);
    await db.plans.bulkPut(order.map((p, i) => ({ ...p, order: slots[i] })));
  };
  return (
    <Sheet title={plan.name} onClose={onClose}>
      <div className="menu">
        <button onClick={() => go(`plan/${plan.id}`)}>{L('Edit', 'Edytuj')}</button>
        <div className="pair"><button disabled={at <= 0} onClick={() => swap(-1)}>{L('Move up', 'Przesuń wyżej')}</button><button disabled={at === peers.length - 1} onClick={() => swap(1)}>{L('Move down', 'Przesuń niżej')}</button></div>
        <button onClick={async () => { await db.plans.put({ ...plan, id: uid(), name: `${plan.name} (${L('copy', 'kopia')})`, order: Date.now() }); onClose(); }}>{L('Duplicate', 'Duplikuj')}</button>
        <button className="danger" onClick={async () => { if (confirm(L(`Delete plan “${plan.name}”? Your workout history will stay.`, `Usunąć plan „${plan.name}”? Historia treningów zostanie.`))) { await db.plans.delete(plan.id); onClose(); } }}>{L('Delete', 'Usuń')}</button>
      </div>
    </Sheet>
  );
}

export function PlanScreen({ id }: { id: string }) {
  const { plans } = useData();
  const existing = plans.find((p) => p.id === id);
  // Formularz powstaje dopiero z wczytanym planem, bo świeżo zapisany plan dociera z bazy z opóźnieniem.
  if (id !== 'new' && !existing) return <><Header title="Plan" backTo="" /><Empty title={L('This plan no longer exists', 'Tego planu już nie ma')} /></>;
  return <PlanForm existing={existing} />;
}

function PlanForm({ existing }: { existing?: Plan }) {
  const { plans } = useData();
  const [p, set] = useState<Plan>(existing ?? { id: uid(), name: '', folder: '', order: Date.now(), notes: '', items: [] });
  const [dirty, setDirty] = useState(false);
  useGuard(dirty);
  const patch = (x: Partial<Plan>) => { set((o) => ({ ...o, ...x })); setDirty(true); };
  const folders = [...new Set(plans.map((x) => x.folder).filter(Boolean))];
  return (
    <>
      <Header title={existing ? L('Edit plan', 'Edycja planu') : L('New plan', 'Nowy plan')} backTo="">
        <button className="small" disabled={!p.name.trim()} onClick={async () => { await db.plans.put({ ...p, name: p.name.trim(), folder: p.folder.trim() }); go('', true); }}>{L('Save', 'Zapisz')}</button>
      </Header>
      <main>
        <div className="row2">
          <Field label={L('Name', 'Nazwa')}><input value={p.name} placeholder={L('e.g. Push A', 'np. Push A')} onChange={(e) => patch({ name: e.target.value })} /></Field>
          <Field label="Folder"><input value={p.folder} placeholder={L('optional', 'opcjonalnie')} list="folders" onChange={(e) => patch({ folder: e.target.value })} /></Field>
          <datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
        </div>
        <p className="hint">{L('Targets entered here are used only until an exercise has history. After that, your last result is suggested.', 'Cele wpisane tutaj pojawią się tylko wtedy, gdy ćwiczenie nie ma jeszcze historii. Potem podpowiada ostatni wynik.')}</p>
        <Items mode="plan" items={p.items} onChange={(f) => { set((o) => ({ ...o, items: f(o.items) })); setDirty(true); }} />
      </main>
    </>
  );
}

export function ActiveScreen() {
  const a = useActive();
  const d = useData();
  const now = useNow(!!a);
  const saveError = useSaveError();
  const [finishing, setFinishing] = useState(false);
  const [won, setWon] = useState<{ key: number; ex: Exercise; records: NewRecord[] } | null>(null);
  const records = useMemo(() => (a ? newRecords(a, d.workouts, d.exs) : []), [a?.items, a?.gymId, a?.start, d.workouts, d.exs]);
  const medals = useMemo(() => new Set(records.map((r) => r.setId)), [records]);
  if (!a) return <><Header title={L('Workout', 'Trening')} backTo="" /><Empty title={L('No workout in progress', 'Żaden trening nie trwa')}><a href="#/">{L('Start a new one', 'Zacznij nowy')}</a></Empty></>;
  const onSetDone = (item: Item, ex: Exercise) => {
    const fresh = freshRecords(records, newRecords(currentActive()!, d.workouts, d.exs));
    if (fresh.length) setWon({ key: Date.now(), ex, records: fresh });
    const at = a.items.findIndex((i) => i.id === item.id);
    if (item.superset && a.items[at + 1]?.superset === item.superset) return;
    const total = item.restSec ?? ex.restSec ?? d.settings.restSec;
    setActive((x) => ({ ...x, rest: total ? { total, endsAt: Date.now() + total * 1000 } : undefined }));
  };
  const left = a.rest ? Math.min(a.rest.total, (a.rest.endsAt - now) / 1000) : 0;
  const shift = (s: number) => setActive((x) => (x.rest ? { ...x, rest: { total: Math.max(1, x.rest.total + s), endsAt: x.rest.endsAt + s * 1000 } } : x));
  return (
    <>
      <Header title={<input className="title" aria-label={L('Workout name', 'Nazwa treningu')} value={a.name} onChange={(e) => setActive((x) => ({ ...x, name: e.target.value }))} />} backTo="">
        <button className="small" onClick={() => setFinishing(true)}>{L('Finish', 'Zakończ')}</button>
      </Header>
      <main className={left > 0 ? 'with-rest' : ''}>
        {saveError && <p className="alert" role="alert">{L('Could not save changes on this phone:', 'Nie udało się zapisać zmian na telefonie:')} {saveError}. {L('Free up space and do not close the app.', 'Zwolnij miejsce i nie zamykaj aplikacji.')}</p>}
        <div className={records.length ? 'stats four' : 'stats'}>
          <div><b>{clock((now - a.start) / 1000)}</b><small>{L('time', 'czas')}</small></div>
          <div><b>{num(workoutVolume(a, d.exs), 0)}</b><small>{L('kg volume', 'kg objętości')}</small></div>
          <div><b>{workoutSets(a)}</b><small>{L('working sets', 'serie robocze')}</small></div>
          {records.length > 0 && <div className="gold"><b><Icon name="trophy" size={18} />{records.length}</b><small>{plural(records.length, 'record', 'records', 'rekord', 'rekordy', 'rekordów').split(' ')[1]}</small></div>}
        </div>
        <GymPicker value={a.gymId} onChange={(gymId) => {
          setActive((x) => ({ ...x, gymId, items: refill(x.items, gymId, d) }));
          patchSettings({ lastGymId: gymId });
        }} />
        <TextArea label={L('Workout note', 'Notatka do treningu')} value={a.notes} onChange={(notes) => setActive((x) => ({ ...x, notes }))} />
        <Items mode="live" medals={medals} items={a.items} gymId={a.gymId} before={a.start} onSetDone={onSetDone} onChange={(f) => setActive((x) => ({ ...x, items: f(x.items) }))} />
        <button className="danger" onClick={async () => { if (confirm(L('Discard this workout? Its sets will be lost.', 'Odrzucić ten trening? Zapisane serie przepadną.'))) { await setActive(undefined); go('', true); } }}>{L('Discard workout', 'Odrzuć trening')}</button>
      </main>
      {left > 0 && (
        <div className="rest carbon" role="timer" aria-label={L('Rest', 'Przerwa')}>
          <i style={{ width: `${Math.min(100, (left / a.rest!.total) * 100)}%` }} />
          <button onClick={() => shift(-15)}>−15</button><b>{clock(Math.ceil(left))}</b><button onClick={() => shift(15)}>+15</button>
          <button onClick={() => setActive((x) => ({ ...x, rest: undefined }))}>{L('Skip', 'Pomiń')}</button>
        </div>
      )}
      {won && !finishing && <Reward key={won.key} ex={won.ex} records={won.records} onClose={() => setWon(null)} />}
      {finishing && <FinishSheet a={a} onClose={() => setFinishing(false)} />}
    </>
  );
}

function FinishSheet({ a, onClose }: { a: ActiveWorkout; onClose: () => void }) {
  const d = useData();
  const [min, setMin] = useState<number | undefined>(() => Math.max(1, Math.round((Date.now() - a.start) / 60000)));
  const done = a.items.reduce((n, i) => n + i.sets.filter((s) => s.done).length, 0);
  const left = a.items.reduce((n, i) => n + i.sets.length, 0) - done;
  const plan = d.plans.find((p) => p.id === a.planId);
  const kept = a.items.map((i) => ({ ...i, sets: i.sets.filter((s) => s.done) })).filter((i) => i.sets.length);
  const differs = !!plan && planDiffers(plan.items, kept);
  const [update, setUpdate] = useState<'no' | 'yes'>('no');
  const [busy, setBusy] = useState(false);
  if (!done) return <Sheet title={L('Finish workout?', 'Zakończyć trening?')} onClose={onClose}><p>{L('No sets are marked as done. Mark sets with ✓, or discard the workout at the bottom of the screen.', 'Nie ma żadnej zatwierdzonej serii. Zatwierdź serie znacznikiem ✓ albo odrzuć trening na dole ekranu.')}</p></Sheet>;
  const records = newRecords({ ...a, end: 0, items: kept }, d.workouts, d.exs);
  return (
    <Sheet title={L('Summary', 'Podsumowanie')} onClose={onClose}>
      <div className="stats">
        <div><b>{duration((min ?? 0) * 60000)}</b><small>{L('time', 'czas')}</small></div>
        <div><b>{num(workoutVolume({ ...a, items: kept }, d.exs), 0)}</b><small>{L('kg volume', 'kg objętości')}</small></div>
        <div><b>{done}</b><small>{plural(done, 'set', 'sets', 'seria', 'serie', 'serii').split(' ')[1]}</small></div>
      </div>
      <Records records={records} />
      {left > 0 && <p className="warn">{plural(left, 'set not marked as done will not be saved', 'sets not marked as done will not be saved', 'niezatwierdzona seria nie zostanie zapisana', 'niezatwierdzone serie nie zostaną zapisane', 'niezatwierdzonych serii nie zostanie zapisanych')}.</p>}
      <div className="field"><span>{L('Duration (min)', 'Czas trwania (min)')}</span><NumInput label={L('Duration in minutes', 'Czas trwania w minutach')} decimal={false} value={min} onChange={setMin} /></div>
      {differs && <div className="field"><span>{L(`This workout differs from the plan “${plan.name}”`, `Trening różni się od planu „${plan.name}”`)}</span>
        <Chips label={L('Plan update', 'Aktualizacja planu')} value={update} onChange={setUpdate} options={[['no', L('Keep plan', 'Zostaw plan')], ['yes', L('Update plan', 'Zaktualizuj plan')]]} /></div>}
      <button className="primary" disabled={!min || busy} onClick={async () => {
        setBusy(true);
        await finishWorkout(a, a.start + min! * 60000, update === 'yes' ? plan : undefined);
        go(`history/${a.id}`, true);
      }}>{L('Save workout', 'Zapisz trening')}</button>
    </Sheet>
  );
}

export function Records({ records }: { records: ReturnType<typeof newRecords> }) {
  const { exs } = useData();
  if (!records.length) return null;
  const ids = [...new Set(records.map((r) => r.exerciseId))];
  return (
    <div className="records carbon">
      <h3><Icon name="trophy" size={26} /> {plural(records.length, 'new record', 'new records', 'nowy rekord', 'nowe rekordy', 'nowych rekordów')}</h3>
      {ids.map((id) => {
        const ex = exs.get(id);
        return ex && (
          <section key={id}>
            <div className="who"><Figure ex={ex} /><b>{ex.name}</b></div>
            <ul>{records.filter((r) => r.exerciseId === id).map((r) => <li key={r.kind}><span>{KINDS[r.kind].label}</span><b>{recordValue(r.kind, r.value)}<small>{L('was', 'było')} {recordValue(r.kind, r.prev)}</small></b></li>)}</ul>
          </section>
        );
      })}
    </div>
  );
}

/** Dodaje ćwiczenie do trwającego treningu z ekranu ćwiczenia. */
export const addToActive = (ex: Exercise, d: ReturnType<typeof useData>) =>
  setActive((a) => ({ ...a, items: [...a.items, freshItem(ex, a.gymId, d.workouts)] }));
