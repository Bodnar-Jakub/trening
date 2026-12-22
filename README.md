# Trening

Dziennik treningów siłowych na telefon. Działa bez internetu, a dane zostają na urządzeniu.

- Wyniki z maszyn są liczone osobno dla każdej siłowni.
- Plany, własne ćwiczenia i historia bez limitów.
- Import historii z Hevy (CSV) i kopia zapasowa (JSON).

## Praca z kodem

```bash
npm install
npm run dev
npm test
npm run build && npm run e2e   # wymaga Playwright z Chromium
```

Push na `main` publikuje aplikację przez GitHub Pages (Settings → Pages → Source: GitHub Actions).

Projekt: `docs/superpowers/specs/`.
