import { L } from './lib/i18n';
import { Component, StrictMode, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { useRoute } from './router';
import { HistoryScreen, SessionScreen } from './screens/History';
import { ExerciseScreen, ExercisesScreen, ProgressScreen } from './screens/Progress';
import { ImportScreen, SettingsScreen } from './screens/Settings';
import { ActiveScreen, PlanScreen } from './screens/Workout';
import { StartScreen } from './screens/Start';
import { DataProvider, loadActive, useActive, useData, useNow } from './store';
import { clock } from './lib/format';
import { Icon } from './ui/kit';
import '@fontsource-variable/figtree/wght.css';
import './style.css';

let refreshReady = false;
let onReady = () => {};
const updateSW = registerSW({ onNeedRefresh() { refreshReady = true; onReady(); } });

const tabs = () => [['', L('Workout', 'Trening'), 'dumbbell'], ['history', L('History', 'Historia'), 'history'], ['progress', L('Progress', 'Postępy'), 'chart'], ['exercises', L('Exercises', 'Ćwiczenia'), 'list']] as const;

function App() {
  const [page, id] = useRoute();
  const { settings } = useData();
  const active = useActive();
  const [update, setUpdate] = useState(refreshReady);
  useEffect(() => { onReady = () => setUpdate(true); if (refreshReady) setUpdate(true); }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.color = settings.color;
    document.querySelector('meta[name=theme-color]')!.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  }, [settings.theme, settings.color]);
  useEffect(() => { document.documentElement.lang = settings.lang; }, [settings.lang]);
  const focus = page === 'active' || page === 'plan';
  return (
    <>
      {update && !active && !focus && <div className="nudge update"><p>{L('A new version of the app is available.', 'Jest nowa wersja aplikacji.')}</p><button className="small" onClick={() => updateSW(true)}>{L('Refresh', 'Odśwież')}</button></div>}
      {page === 'active' ? <ActiveScreen />
        : page === 'plan' ? <PlanScreen key={id} id={id} />
        : page === 'history' ? (id ? <SessionScreen key={id} id={id} /> : <HistoryScreen />)
        : page === 'progress' ? <ProgressScreen />
        : page === 'exercises' ? (id ? <ExerciseScreen id={id} /> : <ExercisesScreen />)
        : page === 'settings' ? <SettingsScreen />
        : page === 'import' ? <ImportScreen />
        : <StartScreen />}
      {!focus && (
        <nav className="tabs weave">
          {active && page !== '' && <ActiveBar />}
          <div style={{ '--at': tabs().findIndex(([p]) => p === page) } as CSSProperties} data-none={!tabs().some(([p]) => p === page) || undefined}>{tabs().map(([p, label, icon]) => <a key={p} href={`#/${p}`} aria-current={page === p ? 'page' : undefined}><Icon name={icon} /><span>{label}</span></a>)}</div>
        </nav>
      )}
    </>
  );
}

function ActiveBar() {
  const a = useActive();
  const now = useNow(true);
  return a ? <a className="active-bar carbon" href="#/active"><span>{a.name || L('Workout', 'Trening')} · {clock((now - a.start) / 1000)}</span><b>{L('Resume', 'Wróć')}</b></a> : null;
}

class Boundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    return this.state.error
      ? <div className="fatal"><p>{L('Something went wrong. Your saved data is safe.', 'Coś poszło nie tak. Zapisane dane są bezpieczne.')}</p><p><small>{this.state.error.message}</small></p><button className="primary" onClick={() => { location.hash = ''; location.reload(); }}>{L('Reopen', 'Otwórz ponownie')}</button></div>
      : this.props.children;
  }
}

const root = createRoot(document.getElementById('root')!);
loadActive().then(
  () => root.render(<StrictMode><Boundary><DataProvider><App /></DataProvider></Boundary></StrictMode>),
  (e) => root.render(<div className="fatal"><p>{L('Could not open data on this device. Private browsing may be blocking it.', 'Nie udało się otworzyć danych na tym urządzeniu. Tryb prywatny przeglądarki może to blokować.')}</p><p><small>{String(e?.message ?? e)}</small></p></div>),
);
// Bez nasłuchu dotyku Safari nie pokazuje stanu :active na przyciskach.
document.addEventListener('touchstart', () => {}, { passive: true });
navigator.storage?.persist?.();
