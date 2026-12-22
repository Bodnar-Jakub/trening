import { L } from '../lib/i18n';
import { useEffect, useMemo, useState } from 'react';
import { db, patchSettings } from '../db';
import { parseNum } from '../lib/calc';
import { fullDate, num, plain, plural } from '../lib/format';
import { makeBackup, parseBackup, restoreBackup } from '../lib/backup';
import { autoMatch, buildImport, guessNew, importKey, parseHevy, type HevyData } from '../lib/hevy';
import { go } from '../router';
import { useActive, useData } from '../store';
import { DEFAULT_PLATES, uid, type Color, type Exercise, type Gym, type Muscle } from '../types';
import { MuscleSelect } from '../ui/ExercisePicker';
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
    <Sheet title={gym ? L('Gym', 'Siłownia') : L('New gym', 'Nowa siłownia')} onClose={onClose}>
      <Field label={L('Name', 'Nazwa')} hint={clash ? L('A gym with this name already exists.', 'Siłownia o tej nazwie już istnieje.') : undefined}><input value={name} placeholder={L('e.g. Gym near work', 'np. Siłownia przy pracy')} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="field"><span>{L('Bar (kg)', 'Gryf (kg)')}</span><NumInput label={L('Bar', 'Gryf')} value={bar} onChange={setBar} /></div>
      <Field label={L('Plates (kg)', 'Talerze (kg)')} hint={bad ? L('Enter only numbers separated by semicolons.', 'Wpisz same liczby oddzielone średnikami.') : L('Separate with semicolons. Used by the plate calculator.', 'Oddziel średnikami. Służą do kalkulatora talerzy.')}><input value={plates} onChange={(e) => setPlates(e.target.value)} /></Field>
      <button className="primary" disabled={!name.trim() || clash || bad || bar === undefined} onClick={async () => {
        const id = gym?.id ?? uid();
        await db.gyms.put({ id, name: name.trim(), bar: bar!, plates: [...new Set(list as number[])].sort((a, b) => b - a), hidden: gym?.hidden });
        onSaved?.(id);
        onClose();
      }}>{L('Save', 'Zapisz')}</button>
      {gym && (gym.hidden
        ? <button className="secondary" onClick={async () => { await db.gyms.update(gym.id, { hidden: false }); onClose(); }}>{L('Restore', 'Przywróć')}</button>
        : <button className="danger" onClick={async () => {
          if (!confirm(used
            ? L(`Hide “${gym.name}”? Workouts and stats from this gym will stay.`, `Ukryć „${gym.name}”? Treningi i statystyki z tej siłowni zostaną.`)
            : L(`Delete “${gym.name}”?`, `Usunąć „${gym.name}”?`))) return;
          await (used ? db.gyms.update(gym.id, { hidden: true }) : db.gyms.delete(gym.id));
          onClose();
        }}>{used ? L('Hide gym', 'Ukryj siłownię') : L('Delete gym', 'Usuń siłownię')}</button>)}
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
      <p><b>{plural(fresh, 'workout', 'workouts', 'trening', 'treningi', 'treningów')} {L('not backed up.', 'bez kopii zapasowej.')}</b> {L('Your data is only on this phone.', 'Dane są tylko na tym telefonie.')}</p>
      <button className="small" onClick={saveBackup}>{L('Back up', 'Zapisz kopię')}</button>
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

const colors = (): [Color, string][] => [
  ['red', L('Carbon & red', 'Karbon i czerwień')],
  ['navy', L('Navy & yellow', 'Granat i żółty')],
  ['forest', L('Forest & orange', 'Leśna zieleń i pomarańcz')],
  ['plum', L('Plum & pink', 'Śliwka i róż')],
  ['ice', L('Black & ice blue', 'Czerń i lodowy błękit')],
  ['espresso', L('Espresso & cream', 'Espresso i krem')],
];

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
      <Header title={L('Settings', 'Ustawienia')} backTo="" />
      <main>
        <section className="card">
          <h2>{L('Appearance', 'Wygląd')}</h2>
          <Chips label={L('Theme', 'Motyw')} value={settings.theme} onChange={(theme) => patchSettings({ theme })} options={[['dark', L('Dark', 'Ciemny')], ['light', L('Light', 'Jasny')]]} />
          <div className="swatches" role="group" aria-label={L('Colours', 'Kolory')}>
            {colors().map(([color, name]) => (
              <button key={color} className="swatch" data-color={color} aria-pressed={settings.color === color} onClick={() => patchSettings({ color })}>
                <span className="weave"><i /><em>{settings.color === color && <Icon name="check" size={16} />}</em></span>
                <span>{name}</span>
              </button>
            ))}
          </div>
        </section>
        <section className="card">
          <h2>{L('Language', 'Język')}</h2>
          <Chips label={L('Language', 'Język')} value={settings.lang} onChange={(lang) => patchSettings({ lang })} options={[['en', 'English'], ['pl', 'Polski']]} />
        </section>
        <section className="card">
          <h2>{L('Gyms', 'Siłownie')}</h2>
          <ul className="list">{d.gyms.map((g) => (
            <li key={g.id}><button className="line" onClick={() => setGym(g)}><span><b>{g.name}</b><small>{g.hidden ? L('Hidden', 'Ukryta') : `${L('Bar', 'Gryf')} ${num(g.bar)} kg`}</small></span><Icon name="next" size={18} /></button></li>
          ))}</ul>
          <button className="link" onClick={() => setGym('new')}><Icon name="plus" size={18} /> {L('Add gym', 'Dodaj siłownię')}</button>
        </section>
        <section className="card">
          <h2>{L('Workout', 'Trening')}</h2>
          <h3>{L('Warm-up sets', 'Serie rozgrzewkowe')}</h3>
          <div className="steps">
            <small>{L('% of weight', '% ciężaru')}</small><small>{L('reps', 'powt.')}</small><span />
            {settings.warmup.map((s, i) => (
              <div key={i} className="step">
                {s.pct === 0 ? <span>{L('empty bar', 'pusty gryf')}</span> : <NumInput label={`${L('Set', 'Seria')} ${i + 1}, ${L('percent', 'procent')}`} decimal={false} value={s.pct} onChange={(v) => v && v < 100 && steps(i, { pct: v })} />}
                <NumInput label={`${L('Set', 'Seria')} ${i + 1}, ${L('reps', 'powtórzenia')}`} decimal={false} value={s.reps} onChange={(v) => v && steps(i, { reps: v })} />
                <button className="icon" aria-label={`${L('Delete set', 'Usuń serię')} ${i + 1}`} onClick={() => patchSettings({ warmup: settings.warmup.filter((_, k) => k !== i) })}><Icon name="close" size={18} /></button>
              </div>
            ))}
          </div>
          <button className="link" onClick={() => patchSettings({ warmup: [...settings.warmup, { pct: Math.min(95, (settings.warmup.at(-1)?.pct ?? 40) + 5), reps: 1 }] })}><Icon name="plus" size={18} /> {L('Add set', 'Dodaj serię')}</button>
        </section>
        <section className="card">
          <h2>{L('Data', 'Dane')}</h2>
          <p className="hint">{plural(d.workouts.length, 'workout', 'workouts', 'trening', 'treningi', 'treningów')} {L('on this phone.', 'na tym telefonie.')} {settings.lastBackup ? `${L('Last backup:', 'Ostatnia kopia:')} ${fullDate(settings.lastBackup)}.` : L('You have no backup yet.', 'Nie masz jeszcze kopii zapasowej.')}{persisted === false && L(' The browser may delete your data when space runs low. Add the app to your home screen.', ' Przeglądarka może usunąć dane, gdy zabraknie miejsca. Dodaj aplikację do ekranu głównego.')}</p>
          {error && <p className="alert" role="alert">{error}</p>}
          {note && <p className="ok" role="status">{note}</p>}
          <button className="primary" onClick={async () => { setError(''); try { if (await saveBackup()) setNote(L('Backup ready.', 'Kopia zapasowa gotowa.')); } catch (e) { setError((e as Error).message); } }}>{L('Save backup', 'Zapisz kopię zapasową')}</button>
          <FileButton label={L('Restore from backup', 'Przywróć z kopii')} accept=".json,application/json" onText={async (t) => {
            setError(''); setNote('');
            try {
              const b = parseBackup(t);
              if (!confirm(`${L('Backup from', 'Kopia z')} ${fullDate(b.exportedAt)}: ${plural(b.workouts.length, 'workout', 'workouts', 'trening', 'treningi', 'treningów')}. ${L('It will replace all current data. Restore?', 'Zastąpi wszystkie obecne dane. Przywrócić?')}`)) return;
              await restoreBackup(b);
              location.reload();
            } catch (e) { setError((e as Error).message); }
          }} />
          <button className="secondary" onClick={() => go('import')}>{L('Import Hevy history', 'Wczytaj historię z Hevy')}</button>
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
      setResult(`${L('Imported', 'Wczytano')} ${plural(rows.length, 'workout', 'workouts', 'trening', 'treningi', 'treningów')}.`);
      setData(undefined);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  return (
    <>
      <Header title={L('Import from Hevy', 'Import z Hevy')} backTo="settings" />
      <main>
        {result && <><p className="ok" role="status">{result}</p><button className="primary" onClick={() => go('history')}>{L('View history', 'Zobacz historię')}</button></>}
        {error && <p className="alert" role="alert">{error}</p>}
        {!data && !result && (
          <ol className="how"><li>{L('In Hevy, open', 'W Hevy otwórz')} <b>Profile → Settings → Export &amp; Import Data</b>.</li><li>{L('Choose', 'Wybierz')} <b>Export Data</b>{L(', then workouts.', ', a potem treningi (workouts).')}</li><li>{L('Save the CSV file and select it below. You will see a preview before anything is saved.', 'Zapisz plik CSV i wskaż go poniżej. Przed zapisem zobaczysz podgląd.')}</li></ol>
        )}
        {!data && <FileButton label={L('Choose CSV file', 'Wybierz plik CSV')} accept=".csv,text/csv,text/plain" onText={(t) => {
          setError(''); setResult('');
          try { setData(parseHevy(t)); } catch (e) { setError((e as Error).message); }
        }} />}
        {data && info && (
          <>
            <section className="card">
              <h2>{plural(data.workouts.length, 'workout', 'workouts', 'trening', 'treningi', 'treningów')}</h2>
              <p>{fullDate(data.workouts[0].start)} – {fullDate(data.workouts.at(-1)!.start)}</p>
              {info.fresh < data.workouts.length && <p className="hint">{info.fresh ? L(`Already in the app and will be skipped: ${data.workouts.length - info.fresh}.`, `Są już w aplikacji i zostaną pominięte: ${data.workouts.length - info.fresh}.`) : L('All of them are already in the app.', 'Wszystkie są już w aplikacji.')}</p>}
              {Object.keys(data.skipped).length > 0 && <p className="hint">{L('Skipped cardio sets and sets without reps:', 'Pominięte serie cardio i bez powtórzeń:')} {Object.entries(data.skipped).map(([n, c]) => `${n} (${c})`).join(', ')}.</p>}
            </section>
            <section className="card">
              <h2>{L('Gym', 'Siłownia')}</h2>
              <p className="hint">{L('Hevy does not record it. Pick the one you train at most. You can correct individual workouts later in History.', 'Hevy jej nie zapisuje. Wybierz tę, na której ćwiczysz najczęściej. Pojedyncze treningi poprawisz później w historii.')}</p>
              <select aria-label={L('Gym for all workouts', 'Siłownia dla wszystkich')} value={gym} onChange={(e) => setGym(e.target.value)}><option value="">{L('No gym', 'Bez siłowni')}</option>{d.gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
              {!d.gyms.length && <p className="hint">{L('Add your gyms in Settings first if you want to assign them.', 'Najpierw dodaj siłownie w ustawieniach, jeśli chcesz je przypisać.')}</p>}
              {d.gyms.length > 0 && <details className="more"><summary>{L('Different gym for specific workout names', 'Inna siłownia dla wybranych nazw treningu')}</summary>
                {info.titles.map(([t, n]) => (
                  <Field key={t} label={`${t} (${n})`}><select value={byTitle[t] ?? '='} onChange={(e) => setByTitle((x) => { const y = { ...x }; if (e.target.value === '=') delete y[t]; else y[t] = e.target.value; return y; })}>
                    <option value="=">{L('Same as above', 'Jak wyżej')}</option><option value="">{L('No gym', 'Bez siłowni')}</option>{d.gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select></Field>
                ))}
              </details>}
            </section>
            {info.unknown.length > 0 && (
              <section className="card">
                <h2>{L('Unrecognised exercises', 'Nierozpoznane ćwiczenia')} ({info.unknown.length})</h2>
                <p className="hint">{L('Pick a muscle to create a custom exercise, or choose an existing one.', 'Wybierz partię, żeby utworzyć własne ćwiczenie, albo wskaż ćwiczenie z listy.')}</p>
                {info.unknown.map((n) => {
                  const c = choice[n] ?? { muscle: '' };
                  return (
                    <div key={n} className="field"><span>{n} <small>({plural(info.names.get(n)!.sets, 'set', 'sets', 'seria', 'serie', 'serii')})</small></span>
                      <select aria-label={`${n}: ${L('assignment', 'przypisanie')}`} value={'to' in c ? c.to : ''} onChange={(e) => setChoice((x) => ({ ...x, [n]: e.target.value ? { to: e.target.value } : { muscle: '' } }))}>
                        <option value="">{L('Create custom exercise', 'Utwórz własne ćwiczenie')}</option>{d.exercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                      </select>
                      {!('to' in c) && <MuscleSelect label={`${n}: ${L('muscle', 'partia')}`} value={c.muscle} onChange={(muscle) => setChoice((x) => ({ ...x, [n]: { muscle } }))} empty={L('Pick a muscle', 'Wybierz partię')} />}
                    </div>
                  );
                })}
              </section>
            )}
            <button className="primary" disabled={!ready || busy} onClick={run}>{L('Import', 'Wczytaj')} {plural(info.fresh, 'workout', 'workouts', 'trening', 'treningi', 'treningów')}</button>
            <button className="secondary" onClick={() => setData(undefined)}>{L('Cancel', 'Anuluj')}</button>
          </>
        )}
      </main>
    </>
  );
}
