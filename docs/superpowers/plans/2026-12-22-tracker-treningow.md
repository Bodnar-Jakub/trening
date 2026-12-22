# Tracker treningów – plan wykonania

**Goal:** Pełna pierwsza wersja aplikacji webowej ze specyfikacji, wykonana ciągiem w jednej sesji.
**Architecture:** Czyste moduły w `src/lib` (obliczenia, import, kopia), Dexie w `src/db.ts`, ekrany React w `src/screens`. Trening to jeden dokument z ćwiczeniami i seriami. Trwający trening żyje w pamięci i zapisuje się do bazy przy każdej zmianie.
**Tech Stack:** TypeScript, React, Vite, vite-plugin-pwa, Dexie, Vitest, Playwright.
**Spec:** `docs/superpowers/specs/2026-12-22-tracker-treningow-design.md`

## Global Constraints
- Interfejs po polsku, kilogramy, przecinek dziesiętny akceptowany w polach.
- Żadnych zapytań do sieci poza pobraniem samej aplikacji.
- Ćwiczenia `gymSpecific` nigdy nie mieszają wyników między siłowniami.

## Review Focus
1. Zamknięcie aplikacji w trakcie treningu: serie wracają (e2e: przeładowanie).
2. Wpis „82,5”: zapisuje 82.5 (test `parseNum`).
3. Ta sama maszyna na nowej siłowni: brak podstawionego ciężaru (test `prefill`).
4. Uszkodzony plik kopii lub CSV: dane bez zmian (testy `backup`, `hevy`).
5. Zmiana czasu i przełom roku: poprawny tydzień (test `weekStart`).

## Tasks
Każde zadanie z `src/lib`: test, porażka, implementacja, zielony test, commit.

- [ ] 1. Szkielet, typy (`types.ts`), katalog (`catalog.ts`). Test: unikalne id i nazwy angielskie, co najmniej 120 ćwiczeń bez SBL, partie pomocnicze tylko z listy ciężkich.
- [ ] 2. `lib/calc.ts`: `e1rm(kg,reps)`, `setVolume(set,measure)`, `plates(target,bar,plates)`, `warmup(work,bar,steps)`, `weekStart(ts)`, `parseNum(text)`.
- [ ] 3. `lib/history.ts`: `prevSets(exercise,gymId,workouts)`, `prefill(items,…)`, `setValid(set,measure)`, `planDiffers(plan,workout)`.
- [ ] 4. `lib/stats.ts`: `newRecords`, `bestRecords`, `exerciseSeries`, `weekly`, `muscleSets`.
- [ ] 5. `lib/hevy.ts`: `parseCsv`, `parseHevy(text)`, `buildImport(parsed,mapping,gyms)`; `lib/backup.ts`: `parseBackup(text)`, `makeBackup()`, `restoreBackup(b)`.
- [ ] 6. Ekrany: trening, plany, historia, postępy, ćwiczenia, ustawienia.
- [ ] 7. PWA, ikony, e2e (główna ścieżka, siłownie, przeładowanie, import, kopia, offline), wdrożenie na GitHub Pages.
