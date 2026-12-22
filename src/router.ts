import { L } from './lib/i18n';
import { useEffect, useSyncExternalStore } from 'react';

let hash = location.hash;
let guarded = false;
/** Ile ekranów wstecz należy do aplikacji. */
let depth = 0;
let pushed = false;
const subs = new Set<() => void>();
const leave = () => L('You have unsaved changes. Leave without saving?', 'Masz niezapisane zmiany. Wyjść bez zapisywania?');

window.addEventListener('hashchange', () => {
  if (location.hash === hash) return;
  if (guarded && !confirm(leave())) {
    history.pushState(null, '', hash);
    return;
  }
  guarded = false;
  depth = pushed ? depth + 1 : Math.max(0, depth - 1);
  pushed = false;
  hash = location.hash;
  subs.forEach((f) => f());
  window.scrollTo(0, 0);
});
window.addEventListener('beforeunload', (e) => { if (guarded) e.preventDefault(); });

export function go(path: string, replace = false) {
  guarded = false;
  if (hash === `#/${path}`) return;
  if (replace) {
    depth++;
    location.replace(`#/${path}`);
  } else {
    pushed = true;
    location.hash = `#/${path}`;
  }
}
export function back(fallback: string) {
  if (depth > 0) history.back();
  else go(fallback, true);
}
export const useRoute = () =>
  useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => hash)
    .replace(/^#\/?/, '')
    .split('/')
    .map(decodeURIComponent);

/** Ostrzega przed wyjściem z edycji z niezapisanymi zmianami. */
export function useGuard(on: boolean) {
  useEffect(() => {
    guarded = on;
    return () => { guarded = false; };
  }, [on]);
}
