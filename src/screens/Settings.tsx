import { useEffect, useMemo, useState } from 'react';
import { db, patchSettings } from '../db';
import { parseNum } from '../lib/calc';
import { fullDate, num, plain, plural } from '../lib/format';
import { makeBackup, parseBackup, restoreBackup } from '../lib/backup';
import { autoMatch, buildImport, guessNew, importKey, parseHevy, type HevyData } from '../lib/hevy';
import { go } from '../router';
import { useActive, useData } from '../store';
import { DEFAULT_PLATES, uid, type Exercise, type Gym, type Muscle } from '../types';
import { MuscleSelect, REST, restLabel } from '../ui/ExercisePicker';
import { Chips, Field, Header, Icon, NumInput, Sheet } from '../ui/kit';

export function GymSheet({ gym, onClose, onSaved }: { gym?: Gym; onClose: () => void; onSaved?: (id: string) => void }) {
  const { gyms, workouts } = useData();
  const active = useActive();
  const [name, setName] = useState(gym?.name ?? '');
  const [bar, setBar] = useState<number | undefined>(gym?.bar ?? 20);
  const [plates, setPlates] = useState((gym?.plates ?? DEFAULT_PLATES).map(plain).join('; '));
  const list = plates.split(/[;\s]+/).filter(Boolean).map(parseNum);
  const bad = list.some((p) => !p);
  const clash = gyms.some((g) => g.id !== gym?.id && g.name.toLowerCase() === name.trim().toLowerCase());
  const used = gym && (active?.gymId === gym.id || workouts.some((w) => w.gymId === gym.id));
  return (
    <Sheet title={gym ? 'Siłownia' : 'Nowa siłownia'} onClose={onClose}>
      <Field label="Nazwa" hint={clash ? 'Siłownia o tej nazwie już istnieje.' : undefined}><input value={name} placeholder="np. Siłownia przy pracy" onChange={(e) => setName(e.target.value)} /></Field>
      <div className="field"><span>Gryf (kg)</span><NumInput label="Gryf" value={bar} onChange={setBar} /></div>
      <Field label="Talerze (kg)" hint={bad ? 'Wpisz same liczby oddzielone średnikami.' : 'Oddziel średnikami. Służą do kalkulatora talerzy.'}><input value={plates} onChange={(e) => setPlates(e.target.value)} /></Field>
      <button className="primary" disabled={!name.trim() || clash || bad || bar === undefined} onClick={async () => {
        const id = gym?.id ?? uid();
        await db.gyms.put({ id, name: name.trim(), bar: bar!, plates: [...new Set(list as number[])].sort((a, b) => b - a), hidden: gym?.hidden });
        onSaved?.(id);
        onClose();
      }}>Zapisz</button>
      {gym && (gym.hidden
        ? <button className="secondary" onClick={async () => { await db.gyms.update(gym.id, { hidden: false }); onClose(); }}>Przywróć</button>
        : <button className="danger" onClick={async () => {
          if (!confirm(used ? `Ukryć „${gym.name}”? Treningi i statystyki z tej siłowni zostaną.` : `Usunąć „${gym.name}”?`)) return;
          await (used ? db.gyms.update(gym.id, { hidden: true }) : db.gyms.delete(gym.id));
          onClose();
        }}>{used ? 'Ukryj siłownię' : 'Usuń siłownię'}</button>)}
    </Sheet>
  );
}

async function saveBackup() {
  const name = `trening-${new Date().toLocaleDateString('sv-SE')}.json`;
  const file = new File([JSON.stringify(await makeBackup())], name, { type: 'application/json' });
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
      download(file);
    }
  } else download(file);
  await patchSettings({ lastBackup: Date.now() });
  return true;
}
function download(file: File) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

const DAY = 86400000;
export function BackupNudge() {
  const { workouts, settings } = useData();
  const oldest = workouts.at(-1);
  const since = settings.lastBackup ?? oldest?.start;
  const fresh = workouts.filter((w) => w.end > (settings.lastBackup ?? 0)).length;
  if (!since || !fresh || Date.now() - since < 14 * DAY) return null;
  return (
    <div className="nudge">
      <p><b>{plural(fresh, 'trening', 'treningi', 'treningów')} bez kopii zapasowej.</b> Dane są tylko na tym telefonie.</p>
      <button className="small" onClick={saveBackup}>Zapisz kopię</button>
    </div>
  );
}

function FileButton({ label, accept, onText }: { label: string; accept: string; onText: (t: string) => void }) {
  return (
    <label className="secondary file">{label}
      <input type="file" accept={accept} onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (f) onText(await f.text());
      }} />
    </label>
  );
}

export function SettingsScreen() {
  const d = useData();
  const { settings } = d;
  const [gym, setGym] = useState<Gym | 'new' | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [persisted, setPersisted] = useState<boolean>();
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted); }, []);
  const steps = (i: number, p: { pct?: number; reps?: number }) =>
    patchSettings({ warmup: settings.warmup.map((s, k) => (k === i ? { ...s, ...p } : s)) });
  return (
    <>
      <Header title="Ustawienia" backTo="" />
      <main>
        <section className="card">
          <h2>Wygląd</h2>
          <Chips label="Motyw" value={settings.theme} onChange={(theme) => patchSettings({ theme })} options={[['dark', 'Ciemny'], ['light', 'Jasny']]} />
        </section>
        <section className="card">
          <h2>Siłownie</h2>
          <ul className="list">{d.gyms.map((g) => (
            <li key={g.id}><button className="line" onClick={() => setGym(g)}><span><b>{g.name}</b><small>{g.hidden ? 'Ukryta' : `Gryf ${num(g.bar)} kg`}</small></span><Icon name="next" size={18} /></button></li>
          ))}</ul>
          <button className="link" onClick={() => setGym('new')}><Icon name="plus" size={18} /> Dodaj siłownię</button>
        </section>
        <section className="card">
          <h2>Trening</h2>
          <Field label="Domyślna przerwa po serii">
            <select value={settings.restSec} onChange={(e) => patchSettings({ restSec: Number(e.target.value) })}>{REST.map((s) => <option key={s} value={s}>{s ? restLabel(s) : 'Licznik wyłączony'}</option>)}</select>
          </Field>
          <h3>Serie rozgrzewkowe</h3>
          <div className="steps">
            <small>% ciężaru</small><small>powt.</small><span />
            {settings.warmup.map((s, i) => (
              <div key={i} className="step">
                {s.pct === 0 ? <span>pusty gryf</span> : <NumInput label={`Seria ${i + 1}, procent`} decimal={false} value={s.pct} onChange={(v) => v && v < 100 && steps(i, { pct: v })} />}
                <NumInput label={`Seria ${i + 1}, powtórzenia`} decimal={false} value={s.reps} onChange={(v) => v && steps(i, { reps: v })} />
                <button className="icon" aria-label={`Usuń serię ${i + 1}`} onClick={() => patchSettings({ warmup: settings.warmup.filter((_, k) => k !== i) })}><Icon name="close" size={18} /></button>
              </div>
            ))}
          </div>
          <button className="link" onClick={() => patchSettings({ warmup: [...settings.warmup, { pct: Math.min(95, (settings.warmup.at(-1)?.pct ?? 40) + 5), reps: 1 }] })}><Icon name="plus" size={18} /> Dodaj serię</button>
        </section>
        <section className="card">
          <h2>Dane</h2>
          <p className="hint">{plural(d.workouts.length, 'trening', 'treningi', 'treningów')} na tym telefonie. {settings.lastBackup ? `Ostatnia kopia: ${fullDate(settings.lastBackup)}.` : 'Nie masz jeszcze kopii zapasowej.'}{persisted === false && ' Przeglądarka może usunąć dane, gdy zabraknie miejsca. Dodaj aplikację do ekranu głównego.'}</p>
          {error && <p className="alert" role="alert">{error}</p>}
          {note && <p className="ok" role="status">{note}</p>}
          <button className="primary" onClick={async () => { setError(''); try { if (await saveBackup()) setNote('Kopia zapasowa gotowa.'); } catch (e) { setError((e as Error).message); } }}>Zapisz kopię zapasową</button>
          <FileButton label="Przywróć z kopii" accept=".json,application/json" onText={async (t) => {
            setError(''); setNote('');
            try {
              const b = parseBackup(t);
              if (!confirm(`Kopia z ${fullDate(b.exportedAt)}: ${plural(b.workouts.length, 'trening', 'treningi', 'treningów')}. Zastąpi wszystkie obecne dane. Przywrócić?`)) return;
              await restoreBackup(b);
              location.reload();
            } catch (e) { setError((e as Error).message); }
          }} />
          <button className="secondary" onClick={() => go('import')}>Wczytaj historię z Hevy</button>
        </section>
      </main>
      {gym && <GymSheet gym={gym === 'new' ? undefined : gym} onClose={() => setGym(null)} />}
    </>
  );
}

type Choice = { to: string } | { muscle: Muscle | '' };

export function ImportScreen() {
  const d = useData();
  const [data, setData] = useState<HevyData>();
  const [error, setError] = useState('');
  const [choice, setChoice] = useState<Record<string, Choice>>({});
  const [gym, setGym] = useState('');
  const [byTitle, setByTitle] = useState<Record<string, string>>({});
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const existing = useMemo(() => new Set(d.workouts.flatMap((w) => w.importKey ?? [])), [d.workouts]);
  const info = useMemo(() => {
    if (!data) return;
    const names = new Map<string, { sets: number; timed: boolean }>();
    const titles = new Map<string, number>();
    for (const w of data.workouts) {
      titles.set(w.title, (titles.get(w.title) ?? 0) + 1);
      for (const i of w.items) {
        const x = names.get(i.name) ?? { sets: 0, timed: true };
        names.set(i.name, { sets: x.sets + i.sets.length, timed: x.timed && i.sets.every((s) => !s.reps) });
      }
    }
    const matched: Record<string, string> = {};
    for (const n of names.keys()) { const m = autoMatch(n, d.exercises); if (m) matched[n] = m.id; }
    return {
      names, matched, titles: [...titles].sort((a, b) => b[1] - a[1]),
      unknown: [...names.keys()].filter((n) => !matched[n]),
      fresh: data.workouts.filter((w) => !existing.has(importKey(w))).length,
    };
  }, [data, d.exercises, existing]);
  const ready = info && info.fresh > 0 && info.unknown.every((n) => { const c = choice[n]; return c && ('to' in c ? c.to : c.muscle); });
  const run = async () => {
    setBusy(true);
    try {
      const created: Exercise[] = [];
      const ids = { ...info!.matched };
      for (const n of info!.unknown) {
        const c = choice[n];
        if ('to' in c) ids[n] = c.to;
        else {
          const e = { ...guessNew(n, info!.names.get(n)!.timed), primary: c.muscle as Muscle };
          created.push(e);
          ids[n] = e.id;
        }
      }
      const rows = buildImport(data!, ids, (t) => (byTitle[t] ?? gym) || undefined, existing);
      await db.transaction('rw', db.exercises, db.workouts, async () => {
        await db.exercises.bulkPut(created);
        await db.workouts.bulkPut(rows);
      });
      setResult(`Wczytano ${plural(rows.length, 'trening', 'treningi', 'treningów')}.`);
      setData(undefined);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  return (
    <>
      <Header title="Import z Hevy" backTo="settings" />
      <main>
        {result && <><p className="ok" role="status">{result}</p><button className="primary" onClick={() => go('history')}>Zobacz historię</button></>}
        {error && <p className="alert" role="alert">{error}</p>}
        {!data && !result && (
          <ol className="how"><li>W Hevy otwórz <b>Profile → Settings → Export &amp; Import Data</b>.</li><li>Wybierz <b>Export Data</b>, a potem treningi (workouts).</li><li>Zapisz plik CSV i wskaż go poniżej. Przed zapisem zobaczysz podgląd.</li></ol>
        )}
        {!data && <FileButton label="Wybierz plik CSV" accept=".csv,text/csv,text/plain" onText={(t) => {
          setError(''); setResult('');
          try { setData(parseHevy(t)); } catch (e) { setError((e as Error).message); }
        }} />}
        {data && info && (
          <>
            <section className="card">
              <h2>{plural(data.workouts.length, 'trening', 'treningi', 'treningów')}</h2>
              <p>{fullDate(data.workouts[0].start)} – {fullDate(data.workouts.at(-1)!.start)}</p>
              {info.fresh < data.workouts.length && <p className="hint">{info.fresh ? `${plural(data.workouts.length - info.fresh, 'jest', 'są', 'jest')} już w aplikacji i zostanie pominiętych.` : 'Wszystkie są już w aplikacji.'}</p>}
              {Object.keys(data.skipped).length > 0 && <p className="hint">Pominięte serie cardio i bez powtórzeń: {Object.entries(data.skipped).map(([n, c]) => `${n} (${c})`).join(', ')}.</p>}
            </section>
            <section className="card">
              <h2>Siłownia</h2>
              <p className="hint">Hevy jej nie zapisuje. Wybierz tę, na której ćwiczysz najczęściej. Pojedyncze treningi poprawisz później w historii.</p>
              <select aria-label="Siłownia dla wszystkich" value={gym} onChange={(e) => setGym(e.target.value)}><option value="">Bez siłowni</option>{d.gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
              {!d.gyms.length && <p className="hint">Najpierw dodaj siłownie w ustawieniach, jeśli chcesz je przypisać.</p>}
              {d.gyms.length > 0 && <details className="more"><summary>Inna siłownia dla wybranych nazw treningu</summary>
                {info.titles.map(([t, n]) => (
                  <Field key={t} label={`${t} (${n})`}><select value={byTitle[t] ?? '='} onChange={(e) => setByTitle((x) => { const y = { ...x }; if (e.target.value === '=') delete y[t]; else y[t] = e.target.value; return y; })}>
                    <option value="=">Jak wyżej</option><option value="">Bez siłowni</option>{d.gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select></Field>
                ))}
              </details>}
            </section>
            {info.unknown.length > 0 && (
              <section className="card">
                <h2>Nierozpoznane ćwiczenia ({info.unknown.length})</h2>
                <p className="hint">Wybierz partię, żeby utworzyć własne ćwiczenie, albo wskaż ćwiczenie z listy.</p>
                {info.unknown.map((n) => {
                  const c = choice[n] ?? { muscle: '' };
                  return (
                    <div key={n} className="field"><span>{n} <small>({plural(info.names.get(n)!.sets, 'seria', 'serie', 'serii')})</small></span>
                      <select aria-label={`${n}: przypisanie`} value={'to' in c ? c.to : ''} onChange={(e) => setChoice((x) => ({ ...x, [n]: e.target.value ? { to: e.target.value } : { muscle: '' } }))}>
                        <option value="">Utwórz własne ćwiczenie</option>{d.exercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                      </select>
                      {!('to' in c) && <MuscleSelect label={`${n}: partia`} value={c.muscle} onChange={(muscle) => setChoice((x) => ({ ...x, [n]: { muscle } }))} empty="Wybierz partię" />}
                    </div>
                  );
                })}
              </section>
            )}
            <button className="primary" disabled={!ready || busy} onClick={run}>Wczytaj {plural(info.fresh, 'trening', 'treningi', 'treningów')}</button>
            <button className="secondary" onClick={() => setData(undefined)}>Anuluj</button>
          </>
        )}
      </main>
    </>
  );
}
