import { getLang, L, locale } from '../lib/i18n';
import { useState, type CSSProperties } from 'react';
import { begin } from '../actions';
import { db, patchSettings } from '../db';
import { weekStart } from '../lib/calc';
import { duration, plural, setText, shortDate } from '../lib/format';
import { prevSets } from '../lib/history';
import { nextPlan, usualTime, weekStreak } from '../lib/stats';
import { go } from '../router';
import { useActive, useData } from '../store';
import { uid, type Plan } from '../types';
import { Figure, Figures } from '../ui/Figure';
import { Empty, Header, Icon, Sheet } from '../ui/kit';
import { BackupNudge } from './Settings';
import { GymPicker } from './Workout';

const byFolder = (a: string, b: string) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, getLang()));

export function StartScreen() {
  const d = useData();
  const active = useActive();
  const known = d.gyms.some((g) => g.id === d.settings.lastGymId && !g.hidden);
  const visible = d.gyms.filter((g) => !g.hidden);
  const gymId = known ? d.settings.lastGymId : visible.length === 1 ? visible[0].id : undefined;
  const [menu, setMenu] = useState<Plan | null>(null);
  const folders = [...new Set(d.plans.map((p) => p.folder))].sort(byFolder);
  const next = nextPlan(d.plans, d.workouts);
  const last = d.workouts[0];
  return (
    <>
      <Header title={L('Workout', 'Trening')} sub={<small className="sub">{new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}</small>}>
        <a className="icon" href="#/settings" aria-label={L('Settings', 'Ustawienia')}><Icon name="gear" /></a>
      </Header>
      <main className="enter">
        <BackupNudge />
        {active && <button className="resume carbon" onClick={() => go('active')}><span><b>{active.name || L('Workout', 'Trening')}</b><small>{L('Workout in progress', 'Trening w toku')}</small></span><span>{L('Resume', 'Wróć')}</span></button>}
        <WeekCard />
        <h2 className="section">{L('Where are you training today?', 'Gdzie dziś ćwiczysz?')}</h2>
        <GymPicker value={gymId} onChange={(id) => patchSettings({ lastGymId: id })} />
        {!visible.length && <p className="hint">{L('Add your gyms so results from different machines stay separate.', 'Dodaj siłownie, żeby wyniki z różnych maszyn się nie mieszały.')}</p>}
        <div className="quick">
          <button onClick={() => begin(d, active, gymId)}><Icon name="plus" /><b>{L('Empty workout', 'Pusty trening')}</b><small>{L('From scratch', 'Od zera')}</small></button>
          {last && <button onClick={() => begin(d, active, gymId, last)}><Icon name="repeat" /><b>{L('Repeat last', 'Powtórz ostatni')}</b><small>{last.name}</small></button>}
        </div>
        <div className="section-row"><h2 className="section">{L('Plans', 'Plany')}</h2><button className="link" onClick={() => go('plan/new')}><Icon name="plus" size={18} /> {L('New plan', 'Nowy plan')}</button></div>
        {!d.plans.length && <Empty title={L('No plans yet', 'Nie masz jeszcze planów')}>{L('Build a plan, or save any workout from your history as one.', 'Ułóż plan albo zapisz jako plan dowolny trening z historii.')}</Empty>}
        {folders.map((f) => (
          <details key={f} open className="folder">
            {/* Bez <summary> przeglądarka wstawia własny napis, więc przy jednej grupie jest ukryty. */}
            <summary hidden={!f && folders.length === 1}>{f || L('No folder', 'Bez folderu')}</summary>
            {d.plans.filter((p) => p.folder === f).map((p) => (
              <PlanCard key={p.id} plan={p} gymId={gymId} next={p.id === next?.id} main={d.plans.length === 1 || p.id === next?.id} onStart={() => begin(d, active, gymId, { name: p.name, items: p.items, planId: p.id })} onMenu={() => setMenu(p)} />
            ))}
          </details>
        ))}
      </main>
      {menu && <PlanMenu plan={menu} onClose={() => setMenu(null)} />}
    </>
  );
}

/** Bieżący tydzień: dni z treningiem, cel i passa. */
function WeekCard() {
  const { workouts, settings } = useData();
  const [editing, setEditing] = useState(false);
  const now = Date.now(), from = weekStart(now), goal = settings.goal;
  const week = workouts.filter((w) => weekStart(w.start) === from);
  const streak = weekStreak(workouts, now);
  const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(from); x.setDate(x.getDate() + i); return x; });
  const done = week.length >= goal;
  return (
    <section className="card week">
      <div className="week-head">
        <button className={done ? 'ring full' : 'ring'} style={{ '--p': Math.min(1, week.length / goal) } as CSSProperties} aria-label={L(`Weekly goal: ${week.length} of ${goal}. Change`, `Cel tygodnia: ${week.length} z ${goal}. Zmień`)} onClick={() => setEditing(true)}>
          <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" /><circle cx="32" cy="32" r="27" pathLength="1" /></svg>
          {done ? <Icon name="check" size={26} /> : <b>{week.length}<small>/{goal}</small></b>}
        </button>
        <div>
          <h2>{L('This week', 'Ten tydzień')}</h2>
          <small>{done ? L('Goal reached!', 'Cel osiągnięty!') : plural(goal - week.length, 'workout to go', 'workouts to go', 'trening do celu', 'treningi do celu', 'treningów do celu')}</small>
        </div>
        {streak > 1 && <span className="streak"><Icon name="flame" size={18} />{plural(streak, 'week in a row', 'weeks in a row', 'tydzień z rzędu', 'tygodnie z rzędu', 'tygodni z rzędu')}</span>}
      </div>
      <ol className="days">
        {days.map((x, i) => {
          const w = week.find((y) => new Date(y.start).getDay() === x.getDay());
          const today = x.toDateString() === new Date(now).toDateString();
          const body = <><small>{x.toLocaleDateString(locale(), { weekday: 'short' }).replace('.', '')}</small><i style={{ animationDelay: `${120 + i * 50}ms` }}>{w ? <Icon name="check" size={18} /> : x.getDate()}</i></>;
          return <li key={i} className={`${w ? 'on' : ''}${today ? ' today' : ''}`}>{w ? <a href={`#/history/${w.id}`} aria-label={`${shortDate(w.start)}, ${w.name}`}>{body}</a> : body}</li>;
        })}
      </ol>
      {editing && (
        <Sheet title={L('Weekly goal', 'Cel tygodnia')} onClose={() => setEditing(false)}>
          <p className="hint">{L('How many workouts do you want to do each week?', 'Ile treningów w tygodniu chcesz robić?')}</p>
          <div className="goals">{[1, 2, 3, 4, 5, 6, 7].map((n) => <button key={n} className="chip" aria-pressed={n === goal} onClick={() => { patchSettings({ goal: n }); setEditing(false); }}>{n}</button>)}</div>
        </Sheet>
      )}
    </section>
  );
}

function PlanCard({ plan: p, gymId, next, main, onStart, onMenu }: { plan: Plan; gymId?: string; next: boolean; main: boolean; onStart: () => void; onMenu: () => void }) {
  const d = useData();
  const [open, setOpen] = useState(false);
  const last = d.workouts.find((w) => w.planId === p.id);
  const usual = usualTime(p.id, d.workouts);
  const items = p.items.map((i) => ({ i, ex: d.exs.get(i.exerciseId) }));
  const sets = p.items.reduce((n, i) => n + i.sets.length, 0);
  return (
    <article className={next ? 'card plan next' : 'card plan'}>
      {next && <span className="badge">{L('Next up', 'Teraz kolej na')}</span>}
      <div className="item-head">
        <div><b>{p.name}</b><small>{last ? `${L('Last done', 'Ostatnio')} ${shortDate(last.start)}${last.gymId ? `, ${d.gymName(last.gymId)}` : ''}` : L('Not done yet', 'Jeszcze niewykonany')}</small></div>
        <button className="icon" aria-label={`${L('Edit', 'Edytuj')} ${p.name}`} onClick={() => go(`plan/${p.id}`)}><Icon name="edit" size={20} /></button>
        <button className="icon" aria-label={`${L('Plan options:', 'Opcje planu')} ${p.name}`} onClick={onMenu}><Icon name="more" /></button>
      </div>
      {items.length ? (
        <button className="peek" aria-expanded={open} aria-label={`${L('Exercises in', 'Ćwiczenia w planie')} ${p.name}`} onClick={() => setOpen(!open)}>
          {!open && <><Figures exs={items.map((x) => x.ex)} /><span className="names">{items.map(({ i, ex }) => `${i.sets.length} × ${ex?.name ?? '?'}`).join(', ')}</span></>}
          <span className="meta">
            <span><Icon name="list" size={16} />{plural(items.length, 'exercise', 'exercises', 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}</span>
            <span><Icon name="check" size={16} />{plural(sets, 'set', 'sets', 'seria', 'serie', 'serii')}</span>
            {usual && <span><Icon name="clock" size={16} />~{duration(usual)}</span>}
            <Icon name="down" size={18} />
          </span>
        </button>
      ) : <p>{L('No exercises in this plan', 'Plan bez ćwiczeń')}</p>}
      {open && (
        <ul className="inside">{items.map(({ i, ex }) => {
          const prev = ex && prevSets(ex, gymId, d.workouts);
          const work = prev?.sameGym ? prev.sets.find((s) => s.type !== 'warmup') : undefined;
          return <li key={i.id}>{ex && <Figure ex={ex} size={42} />}<span><b>{ex?.name ?? '?'}</b><small>{plural(i.sets.length, 'set', 'sets', 'seria', 'serie', 'serii')}{work && ex ? ` · ${L('last', 'ostatnio')} ${setText(work, ex.measure)}` : ''}</small></span></li>;
        })}</ul>
      )}
      <button className={main ? 'primary' : 'secondary'} onClick={onStart}><Icon name="play" size={18} />{L('Start', 'Zacznij')}</button>
    </article>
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

