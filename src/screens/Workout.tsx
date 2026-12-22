import { useState } from 'react';
import { finishWorkout, freshItem, refill, startWorkout } from '../actions';
import { db, patchSettings } from '../db';
import { clock, duration, num, plural, shortDate } from '../lib/format';
import { planDiffers } from '../lib/history';
import { KINDS, newRecords, workoutSets, workoutVolume } from '../lib/stats';
import { go, useGuard } from '../router';
import { setActive, useActive, useData, useNow, useSaveError } from '../store';
import { uid, type ActiveWorkout, type Exercise, type Item, type Plan } from '../types';
import { Items } from '../ui/Items';
import { Chips, Empty, Field, Header, Icon, NumInput, Sheet, TextArea } from '../ui/kit';
import { BackupNudge, GymSheet } from './Settings';

export function GymPicker({ value, onChange }: { value?: string; onChange: (id: string | undefined) => void }) {
  const { gyms } = useData();
  const [adding, setAdding] = useState(false);
  const list = gyms.filter((g) => !g.hidden || g.id === value);
  return (
    <div className="gyms">
      <div className="chips" role="group" aria-label="Siłownia">
        {list.map((g) => <button key={g.id} className="chip" aria-pressed={g.id === value} onClick={() => onChange(g.id === value ? undefined : g.id)}>{g.name}</button>)}
        <button className="chip ghost" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Siłownia</button>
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
    if (active && !confirm('Trwa już inny trening. Odrzucić go i zacząć nowy?')) return;
    await startWorkout(d, gymId, p && { name: p.name, items: p.items, planId: p.id });
    go('active');
  };
  const folders = [...new Set(d.plans.map((p) => p.folder))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'pl')));
  return (
    <>
      <Header title="Trening"><a className="icon" href="#/settings" aria-label="Ustawienia"><Icon name="gear" /></a></Header>
      <main>
        <BackupNudge />
        {active && <button className="resume" onClick={() => go('active')}><span><b>{active.name || 'Trening'}</b><small>Trening w toku</small></span><span>Wróć</span></button>}
        <h2 className="section">Gdzie dziś ćwiczysz?</h2>
        <GymPicker value={gymId} onChange={(id) => patchSettings({ lastGymId: id })} />
        {!visible.length && <p className="hint">Dodaj siłownie, żeby wyniki z różnych maszyn się nie mieszały.</p>}
        <button className={d.plans.length ? 'secondary' : 'primary'} onClick={() => start()}>Pusty trening</button>
        <div className="section-row"><h2 className="section">Plany</h2><button className="link" onClick={() => go('plan/new')}><Icon name="plus" size={18} /> Nowy plan</button></div>
        {!d.plans.length && <Empty title="Nie masz jeszcze planów">Ułóż plan albo zapisz jako plan dowolny trening z historii.</Empty>}
        {folders.map((f) => (
          <details key={f} open className="folder">
            {(f || folders.length > 1) && <summary>{f || 'Bez folderu'}</summary>}
            {d.plans.filter((p) => p.folder === f).map((p) => {
              const last = d.workouts.find((w) => w.planId === p.id);
              return (
                <article key={p.id} className="card plan">
                  <div className="item-head"><div><b>{p.name}</b><small>{last ? `Ostatnio ${shortDate(last.start)}${last.gymId ? `, ${d.gymName(last.gymId)}` : ''}` : 'Jeszcze niewykonany'}</small></div>
                    <button className="icon" aria-label={`Opcje planu ${p.name}`} onClick={() => setMenu(p)}><Icon name="more" /></button></div>
                  <p>{p.items.map((i) => `${i.sets.length} × ${d.exs.get(i.exerciseId)?.name ?? '?'}`).join(', ') || 'Plan bez ćwiczeń'}</p>
                  <button className="primary" onClick={() => start(p)}>Zacznij</button>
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
        <button onClick={() => go(`plan/${plan.id}`)}>Edytuj</button>
        <div className="pair"><button disabled={at <= 0} onClick={() => swap(-1)}>Przesuń wyżej</button><button disabled={at === peers.length - 1} onClick={() => swap(1)}>Przesuń niżej</button></div>
        <button onClick={async () => { await db.plans.put({ ...plan, id: uid(), name: `${plan.name} (kopia)`, order: Date.now() }); onClose(); }}>Duplikuj</button>
        <button className="danger" onClick={async () => { if (confirm(`Usunąć plan „${plan.name}”? Historia treningów zostanie.`)) { await db.plans.delete(plan.id); onClose(); } }}>Usuń</button>
      </div>
    </Sheet>
  );
}

export function PlanScreen({ id }: { id: string }) {
  const { plans } = useData();
  const existing = plans.find((p) => p.id === id);
  // Formularz powstaje dopiero z wczytanym planem, bo świeżo zapisany plan dociera z bazy z opóźnieniem.
  if (id !== 'new' && !existing) return <><Header title="Plan" backTo="" /><Empty title="Tego planu już nie ma" /></>;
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
      <Header title={existing ? 'Edycja planu' : 'Nowy plan'} backTo="">
        <button className="small" disabled={!p.name.trim()} onClick={async () => { await db.plans.put({ ...p, name: p.name.trim(), folder: p.folder.trim() }); go('', true); }}>Zapisz</button>
      </Header>
      <main>
        <div className="row2">
          <Field label="Nazwa"><input value={p.name} placeholder="np. Push A" onChange={(e) => patch({ name: e.target.value })} /></Field>
          <Field label="Folder"><input value={p.folder} placeholder="opcjonalnie" list="folders" onChange={(e) => patch({ folder: e.target.value })} /></Field>
          <datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
        </div>
        <p className="hint">Cele wpisane tutaj pojawią się tylko wtedy, gdy ćwiczenie nie ma jeszcze historii. Potem podpowiada ostatni wynik.</p>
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
  if (!a) return <><Header title="Trening" backTo="" /><Empty title="Żaden trening nie trwa"><a href="#/">Zacznij nowy</a></Empty></>;
  const onSetDone = (item: Item, ex: Exercise) => {
    const at = a.items.findIndex((i) => i.id === item.id);
    if (item.superset && a.items[at + 1]?.superset === item.superset) return;
    const total = item.restSec ?? ex.restSec ?? d.settings.restSec;
    setActive((x) => ({ ...x, rest: total ? { total, endsAt: Date.now() + total * 1000 } : undefined }));
  };
  const left = a.rest ? Math.min(a.rest.total, (a.rest.endsAt - now) / 1000) : 0;
  const shift = (s: number) => setActive((x) => (x.rest ? { ...x, rest: { total: Math.max(1, x.rest.total + s), endsAt: x.rest.endsAt + s * 1000 } } : x));
  return (
    <>
      <Header title={<input className="title" aria-label="Nazwa treningu" value={a.name} onChange={(e) => setActive((x) => ({ ...x, name: e.target.value }))} />} backTo="">
        <button className="small" onClick={() => setFinishing(true)}>Zakończ</button>
      </Header>
      <main className={left > 0 ? 'with-rest' : ''}>
        {saveError && <p className="alert" role="alert">Nie udało się zapisać zmian na telefonie: {saveError}. Zwolnij miejsce i nie zamykaj aplikacji.</p>}
        <div className="stats">
          <div><b>{clock((now - a.start) / 1000)}</b><small>czas</small></div>
          <div><b>{num(workoutVolume(a, d.exs), 0)}</b><small>kg objętości</small></div>
          <div><b>{workoutSets(a)}</b><small>serie robocze</small></div>
        </div>
        <GymPicker value={a.gymId} onChange={(gymId) => {
          setActive((x) => ({ ...x, gymId, items: refill(x.items, gymId, d) }));
          patchSettings({ lastGymId: gymId });
        }} />
        <TextArea label="Notatka do treningu" value={a.notes} onChange={(notes) => setActive((x) => ({ ...x, notes }))} />
        <Items mode="live" items={a.items} gymId={a.gymId} before={a.start} onSetDone={onSetDone} onChange={(f) => setActive((x) => ({ ...x, items: f(x.items) }))} />
        <button className="danger" onClick={async () => { if (confirm('Odrzucić ten trening? Zapisane serie przepadną.')) { await setActive(undefined); go('', true); } }}>Odrzuć trening</button>
      </main>
      {left > 0 && (
        <div className="rest" role="timer" aria-label="Przerwa">
          <i style={{ width: `${Math.min(100, (left / a.rest!.total) * 100)}%` }} />
          <button onClick={() => shift(-15)}>−15</button><b>{clock(Math.ceil(left))}</b><button onClick={() => shift(15)}>+15</button>
          <button onClick={() => setActive((x) => ({ ...x, rest: undefined }))}>Pomiń</button>
        </div>
      )}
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
  if (!done) return <Sheet title="Zakończyć trening?" onClose={onClose}><p>Nie ma żadnej zatwierdzonej serii. Zatwierdź serie znacznikiem ✓ albo odrzuć trening na dole ekranu.</p></Sheet>;
  const records = newRecords({ ...a, end: 0, items: kept }, d.workouts, d.exs);
  return (
    <Sheet title="Podsumowanie" onClose={onClose}>
      <div className="stats">
        <div><b>{duration((min ?? 0) * 60000)}</b><small>czas</small></div>
        <div><b>{num(workoutVolume({ ...a, items: kept }, d.exs), 0)}</b><small>kg objętości</small></div>
        <div><b>{done}</b><small>{plural(done, 'seria', 'serie', 'serii').split(' ')[1]}</small></div>
      </div>
      <Records records={records} />
      {left > 0 && <p className="warn">{plural(left, 'niezatwierdzona seria nie zostanie zapisana', 'niezatwierdzone serie nie zostaną zapisane', 'niezatwierdzonych serii nie zostanie zapisanych')}.</p>}
      <div className="field"><span>Czas trwania (min)</span><NumInput label="Czas trwania w minutach" decimal={false} value={min} onChange={setMin} /></div>
      {differs && <div className="field"><span>Trening różni się od planu „{plan.name}”</span>
        <Chips label="Aktualizacja planu" value={update} onChange={setUpdate} options={[['no', 'Zostaw plan'], ['yes', 'Zaktualizuj plan']]} /></div>}
      <button className="primary" disabled={!min || busy} onClick={async () => {
        setBusy(true);
        await finishWorkout(a, a.start + min! * 60000, update === 'yes' ? plan : undefined);
        go(`history/${a.id}`, true);
      }}>Zapisz trening</button>
    </Sheet>
  );
}

export function Records({ records }: { records: ReturnType<typeof newRecords> }) {
  const { exs } = useData();
  if (!records.length) return null;
  const value = (kind: keyof typeof KINDS, v: number) => (kind === 'sec' ? clock(v) : `${num(v, 1)} ${KINDS[kind].unit}`);
  return (
    <div className="records">
      <h3><Icon name="trophy" size={18} /> {plural(records.length, 'nowy rekord', 'nowe rekordy', 'nowych rekordów')}</h3>
      <ul>{records.map((r) => <li key={r.exerciseId + r.kind}><span>{exs.get(r.exerciseId)?.name}<small>{KINDS[r.kind].label}</small></span><b>{value(r.kind, r.value)}<small>było {value(r.kind, r.prev)}</small></b></li>)}</ul>
    </div>
  );
}

/** Dodaje ćwiczenie do trwającego treningu z ekranu ćwiczenia. */
export const addToActive = (ex: Exercise, d: ReturnType<typeof useData>) =>
  setActive((a) => ({ ...a, items: [...a.items, freshItem(ex, a.gymId, d.workouts)] }));
