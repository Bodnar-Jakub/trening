export type Lang = 'en' | 'pl';
let lang: Lang = 'en';
export const getLang = () => lang;
export function setLang(l: Lang) {
  lang = l;
}
/** Tekst w bieżącym języku. Wywołuj przy renderowaniu, nie w stałych modułu. */
export const L = <T>(en: T, pl: T): T => (lang === 'pl' ? pl : en);
export const locale = () => (lang === 'pl' ? 'pl-PL' : 'en-GB');

/** Słownik nazw, którego wartości zależą od bieżącego języka. */
export function names<K extends string>(all: Readonly<Record<K, readonly [string, string]>>): Readonly<Record<K, string>> {
  const out = {} as Record<K, string>;
  for (const k of Object.keys(all) as K[])
    Object.defineProperty(out, k, { enumerable: true, get: () => L(all[k][0], all[k][1]) });
  return out;
}
