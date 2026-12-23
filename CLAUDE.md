# Trening: notes for Claude

Personal strength-training tracker, a phone web app (PWA) inspired by Hevy but without its paid limits. One user for now. Live: https://bodnar-jakub.github.io/trening/

What the app does and why: `docs/superpowers/specs/2026-12-22-tracker-treningow-design.md` (Polish). Keep it up to date when behaviour changes.

## Working with the user
- They write Polish and English. Reply in the language of their latest message.
- If an English prompt is ambiguous for the task, ask before starting.
- Push straight to `main`, no pull request. Every push publishes the app.
- This repository is public. Never commit personal data, a Hevy export or real workout data. The user will attach the Hevy file in chat.
- Say plainly what was not checked. Nothing here has been tested on a real phone by Claude.

## Product decisions
- Runs from the phone's home screen. No accounts, no server; data stays on the device.
- No rest countdown and no end-of-rest notification. The top bar shows time since the last completed set instead.
- The gym is chosen per workout. Results from gym-specific machines are never mixed between gyms.
- Muscles trained along the way count as 0.25, 0.5 or 0.75 of a set, chosen per exercise from research: `docs/superpowers/specs/2026-12-23-mnozniki-partii.md`.
- The catalogue includes exercises from the science-based lifting (SBL) community.
- New exercises start with 2 sets, in workouts and in plans.
- English by default, Polish in Settings. Dark by default, light in Settings.
- The look is "Big + Float", picked by the user from samples: black, large set numbers, floating bottom bar. Red accent, carbon-fibre only on records; 6 colour sets are selectable in Settings.
- Only a completed set has a filled tick and row; the current set is outlined. The user found the tick unclear when both were filled.
- Resume sits in the bottom bar on every tab, including Workout.
- Every exercise has its own drawn icon (`src/figures.ts`).
- Personal records are celebrated during the workout, as in Hevy.
- Asked to shrink the code, the user chose to keep every feature.

## Code
- TypeScript, React, Vite, Dexie (IndexedDB), Vitest. No UI, chart or router library.
- Code comments are in Polish. Interface text goes through `L(en, pl)`, called while rendering, never in module constants. Counted words: `count`, `word`, `plural` in `src/lib/format.ts`.
- Reuse the shared pieces in `src/ui/kit.tsx`. Dates and numbers go through `src/lib/format.ts`, which caches formatters because creating them is slow.
- Clocks use `Elapsed` in `src/store.tsx`, so a tick does not re-render the screen.
- In `src/style.css` each colour rule stays on one line: `test/colors.test.ts` parses it and checks contrast.
- Layout must hold at 320 px wide.

## Checking
```bash
npm test
npm run build && npm run e2e
```
Playwright is not a dependency; it has to be installed globally with Chromium.

For changes to looks or shared code, keep a build of the old version and compare:
```bash
node tools/snap.mjs <old dist> <before> 4301
node tools/snap.mjs dist <after> 4302
node tools/diff.mjs <before> <after>
node tools/perf.mjs dist 4303
```
- `snap` uses reduced motion, so animations are not covered.
- Up to about 15 of the 63 screenshots differ by a thin strip at the top edge of the bottom bar even for the same build. Compare the old build with itself to tell noise from a real change.
- Run `perf` alone; anything running beside it skews the times.

## Publishing
After a push, check that the GitHub Actions run for that exact commit succeeded and that the live files match the build. Twice, `deploy-pages` failed with "No artifacts named github-pages"; `gh run rerun <id>` fixed it both times.

## Open (23 December 2026)
- The bottom bar now floats (`--dock` in `src/style.css`); its gap from the bottom edge has not been checked on an iPhone.
- Ideas offered, none chosen yet: progression targets (recommended first), automatic backup, plans per gym, stricter records, weekly set targets per muscle, plateau alerts.
