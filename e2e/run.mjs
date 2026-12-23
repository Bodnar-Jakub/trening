// Testy głównych ścieżek na zbudowanej aplikacji: npm run build && npm run e2e
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { preview } from 'vite';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const SHOTS = process.env.SHOTS;
const server = await preview({ preview: { port: 4179 }, logLevel: 'error' });
const URL = 'http://localhost:4179/';
const browser = await chromium.launch();
const phone = { ...devices['iPhone 13'], defaultBrowserType: undefined };

const addGym = async (p, name) => {
  await p.getByRole('button', { name: 'Siłownia', exact: true }).click();
  await p.getByLabel('Nazwa', { exact: true }).fill(name);
  await p.getByRole('button', { name: 'Zapisz', exact: true }).click();
  await p.getByRole('button', { name, exact: true }).waitFor();
};
const addExercise = async (p, ...names) => {
  await p.getByRole('button', { name: 'Dodaj ćwiczenie' }).click();
  for (const n of names) {
    await p.getByLabel('Szukaj ćwiczenia').fill(n);
    await p.getByRole('dialog').getByRole('button', { name: new RegExp(`^${n}`) }).first().click();
  }
  await p.getByRole('button', { name: /Dodaj wybrane/ }).click();
};
const at = (p, path) => p.goto(`${URL}#/${path}`);
const shot = (p, name, fullPage = false) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
const card = (p, name) => p.getByRole('region', { name, exact: true });
const doSet = async (p, name, no, kg, reps) => {
  const c = card(p, name);
  if (kg !== undefined) await c.getByLabel(`Seria ${no}, kg`).fill(String(kg));
  if (reps !== undefined) await c.getByLabel(`Seria ${no}, powtórzenia`).fill(String(reps));
  await c.getByLabel(`Zatwierdź serię ${no}`, { exact: true }).click();
};
const finish = async (p) => {
  await p.getByRole('button', { name: 'Zakończ', exact: true }).click();
  await p.getByRole('button', { name: 'Zapisz trening' }).click();
  await p.getByRole('button', { name: 'Powtórz ten trening' }).waitFor();
};
const gymBtn = (p, name) => p.getByRole('group', { name: 'Siłownia' }).getByRole('button', { name, exact: true });
const LEG = 'Prostowanie nóg na maszynie', BENCH = 'Wyciskanie sztangi leżąc';

// Pozostałe scenariusze działają po polsku; ten pilnuje domyślnego angielskiego.
const POLISH = /[ąćęłńóśźż]|\b(seria|serie|serii|dodaj|zapisz|historia|kopia|siłownia|partia|powt|tydzie|plany|zakres|nazwa|dane|wynik|usu|gryf|talerze|przerwa|ostatnio|sekundy|razem|wszystkie|brak)\b/i;
const noPolish = async (p, where) => {
  const text = await p.evaluate(() => {
    const attrs = [...document.querySelectorAll('[aria-label],[placeholder]')].flatMap((e) => [e.getAttribute('aria-label'), e.getAttribute('placeholder')]);
    return [document.body.innerText, ...attrs.filter(Boolean)].join('\n').split('\n');
  });
  assert.deepEqual(text.filter((t) => POLISH.test(t)), [], `polski tekst: ${where}`);
};

/** Przesunięcie palcem przez prawdziwe zdarzenia dotyku. */
const swipe = async (p, loc, dx, dy = 0) => {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  const cdp = await p.context().newCDPSession(p);
  const x = b.x + b.width * 0.7, y = b.y + b.height / 2;
  const at = (k) => [{ x: x + dx * k, y: y + dy * k }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let k = 1; k <= 8; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k / 8) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

/** Czeka na wartość pola, bo po kliknięciu przycisku odświeża się ono w następnej klatce. */
const shows = async (loc, value, why) => {
  for (let k = 0; k < 40 && (await loc.inputValue()) !== value; k++) await loc.page().waitForTimeout(50);
  assert.equal(await loc.inputValue(), value, why);
};

const tests = {
  async serie(p) {
    await p.getByRole('button', { name: 'Pusty trening' }).click();
    await addExercise(p, BENCH, LEG);
    const c = card(p, BENCH), row = (n) => c.locator('.set:not(.head)').nth(n), count = () => c.locator('.set:not(.head)').count();
    assert.equal(await count(), 2, 'dodane ćwiczenie ma 2 serie');
    const kg = (n) => c.getByLabel(`Seria ${n}, kg`), reps = (n) => c.getByLabel(`Seria ${n}, powtórzenia`);
    const tick = (n) => c.getByLabel(`Zatwierdź serię ${n}`), color = (n) => tick(n).evaluate((e) => getComputedStyle(e).backgroundColor);
    await tick(1).click();
    assert.equal(await kg(1).evaluate((e) => e === document.activeElement), true, 'ptaszek bez liczb przenosi do pustego pola');
    await kg(1).fill('80');
    await tick(1).click();
    assert.equal(await reps(1).evaluate((e) => e === document.activeElement), true, 'potem do powtórzeń');
    await c.getByRole('button', { name: 'Większy ciężar' }).click();
    await shows(kg(1), '82,5', 'przycisk + działa też przy otwartym polu');
    await reps(1).fill('8');
    await c.getByRole('button', { name: 'Mniej powtórzeń' }).click();
    await shows(reps(1), '7');
    const before = await color(1);
    await tick(1).click();
    await p.waitForTimeout(250);
    assert.notEqual(await color(1), before, 'zatwierdzenie zmienia przycisk');
    assert.equal(await color(2), before, 'bieżąca seria nie wygląda jak skończona');
    await c.getByRole('button', { name: 'Więcej powtórzeń' }).click();
    await shows(reps(2), '1', 'przyciski przechodzą do następnej serii');
    await shot(p, 'serie');

    await swipe(p, row(0), -60);
    await p.waitForTimeout(250);
    assert.equal(await count(), 2, 'krótkie przesunięcie nic nie usuwa');
    await swipe(p, row(0), -180);
    await p.getByText('Usunięto serię').waitFor();
    assert.equal(await count(), 1);
    await shot(p, 'cofnij');
    await p.getByRole('button', { name: 'Cofnij' }).click();
    await shows(kg(1), '82,5', 'cofnięcie wstawia serię na jej miejsce');
    assert.equal(await c.getByLabel('Zatwierdź serię 1').getAttribute('aria-pressed'), 'true');

    await c.getByRole('button', { name: 'Dodaj serię' }).click();
    assert.equal(await count(), 3);
    await c.getByRole('button', { name: 'Usuń ostatnią serię' }).click();
    await c.getByRole('button', { name: 'Usuń ostatnią serię' }).click();
    assert.equal(await count(), 1);
    await c.getByRole('button', { name: 'Usuń ćwiczenie' }).click();
    assert.equal(await c.count(), 0);
    await p.getByRole('button', { name: 'Cofnij' }).click();
    await c.waitFor();
    const first = () => p.locator('section.item').first().getAttribute('aria-label');
    assert.equal(await first(), BENCH, 'ćwiczenie wraca na swoje miejsce');
    await c.getByRole('button', { name: /^Przesuń niżej/ }).click();
    assert.equal(await first(), LEG);
    await p.waitForTimeout(300);
    await p.reload();
    assert.equal(await first(), LEG, 'kolejność przetrwała przeładowanie');
  },

  async rekordy(p) {
    await p.getByRole('button', { name: 'Pusty trening' }).click();
    await addExercise(p, BENCH);
    await doSet(p, BENCH, 1, 80, 8);
    const reward = p.locator('.reward');
    assert.equal(await reward.count(), 0, 'pierwszy raz to punkt odniesienia, nie rekord');
    await finish(p);
    await p.getByRole('button', { name: 'Powtórz ten trening' }).click();
    await card(p, BENCH).getByRole('button', { name: 'Dodaj serię' }).click();
    await card(p, BENCH).getByRole('button', { name: 'Dodaj serię' }).click();
    await doSet(p, BENCH, 1);
    await p.getByRole('timer').waitFor();
    const secs = async () => { const [m, s] = (await p.getByRole('timer').locator('b').textContent()).split(':'); return m * 60 + +s; };
    await p.waitForTimeout(2200);
    assert.ok(await secs() >= 2, 'czas od ostatniej serii rośnie');
    assert.ok(await p.getByRole('timer').evaluate((el) => !!el.closest('header')), 'licznik jest w górnym pasku');
    assert.equal(await reward.count(), 0, 'powtórzony wynik to nie rekord');
    await doSet(p, BENCH, 2, 85, 8);
    assert.ok(await secs() < 2, 'nowa seria zeruje licznik');
    await reward.getByText('3 nowe rekordy!').waitFor();
    await p.waitForTimeout(350);
    await shot(p, 'nagroda');
    await reward.getByRole('button').click();
    await reward.waitFor({ state: 'detached' });
    assert.equal(await p.getByRole('img', { name: 'Nowy rekord' }).count(), 1);
    await doSet(p, BENCH, 3, 87.5, 3);
    await reward.getByText('Nowy rekord!').waitFor();
    assert.equal(await p.getByRole('img', { name: 'Nowy rekord' }).count(), 2, 'puchar przy każdej rekordowej serii');
    await p.locator('.stats .gold').getByText('3').waitFor();
    await card(p, BENCH).getByLabel('Seria 1, RPE').selectOption('8.5');
    const room = await card(p, BENCH).getByLabel('Seria 1, RPE').evaluate((e) => { const c = getComputedStyle(e); return c.backgroundImage === 'none' && e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) >= 26; });
    assert.ok(room, 'wartość RPE jest widoczna');
    await card(p, BENCH).getByLabel('Zatwierdź serię 3').click();
    await p.waitForFunction(() => document.querySelectorAll('.medal').length === 1);
    await card(p, BENCH).getByLabel('Zatwierdź serię 3').click();
    await p.getByRole('button', { name: 'Zakończ', exact: true }).click();
    await p.locator('.records').waitFor();
    if (SHOTS) await p.waitForTimeout(300), await p.screenshot({ path: `${SHOTS}/podsumowanie.png` });
    await p.getByRole('button', { name: 'Zapisz trening' }).click();
    await p.locator('.plain .gold').first().waitFor();
    await shot(p, 'sesja', true);
    await at(p, 'history');
    await p.locator('.session').getByText('3 rekordy').waitFor();
    await at(p, 'progress');
    await p.locator('.total').getByText('3', { exact: true }).waitFor();
    await shot(p, 'postepy-rekordy');
  },

  async english(p) {
    assert.equal(await p.evaluate(() => document.documentElement.lang), 'en');
    await noPolish(p, 'start');
    await shot(p, 'en-start');
    await p.getByRole('button', { name: 'Gym', exact: true }).click();
    await noPolish(p, 'siłownia');
    await p.getByLabel('Name', { exact: true }).fill('Downtown');
    await p.getByRole('button', { name: 'Save', exact: true }).click();
    await p.getByRole('button', { name: 'Empty workout' }).click();
    await p.getByRole('button', { name: 'Add exercise' }).click();
    await p.getByLabel('Search exercises').fill('wyciskanie sztangi leżąc');
    await p.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).click();
    await p.getByLabel('Search exercises').fill('');
    await noPolish(p, 'lista ćwiczeń');
    await p.getByRole('button', { name: /Add selected/ }).click();
    await p.getByLabel('Set 1, kg').fill('82.5');
    await p.getByLabel('Set 1, reps').fill('8');
    await p.getByLabel('Complete set 1').click();
    assert.equal(await p.getByLabel('Set 2, kg').inputValue(), '82.5');
    await noPolish(p, 'trening');
    await shot(p, 'en-workout');
    const menu = () => p.getByRole('button', { name: /^Options/ }).click();
    const close = () => p.getByRole('button', { name: 'Close', exact: true }).click();
    await menu(); await noPolish(p, 'menu');
    await p.getByRole('button', { name: 'Plate calculator' }).click(); await noPolish(p, 'talerze'); await close();
    await menu(); await p.getByRole('button', { name: 'Add warm-up sets' }).click(); await noPolish(p, 'rozgrzewka'); await close();
    await p.getByRole('button', { name: /Change type/ }).first().click(); await noPolish(p, 'rodzaj serii'); await close();
    await p.getByRole('button', { name: 'Finish', exact: true }).click(); await noPolish(p, 'podsumowanie');
    await p.getByRole('button', { name: 'Save workout' }).click();
    await p.getByRole('button', { name: 'Repeat this workout' }).waitFor();
    await noPolish(p, 'sesja');
    await p.getByRole('button', { name: 'Edit', exact: true }).click(); await noPolish(p, 'edycja');
    await p.getByRole('button', { name: 'Cancel' }).click();
    for (const path of ['history', 'progress', 'exercises', 'exercises/bench-press-barbell', 'plan/new', 'import', 'active']) {
      await at(p, `${path}`);
      await p.locator('header.top').waitFor();
      await noPolish(p, path);
      if (SHOTS && path === 'progress') await p.screenshot({ path: `${SHOTS}/en-progress.png` });
    }
    await at(p, 'exercises');
    await p.getByRole('button', { name: 'Custom exercise' }).click(); await noPolish(p, 'własne ćwiczenie'); await close();
    await at(p, 'settings');
    await p.locator('.steps').waitFor();
    await noPolish(p, 'ustawienia');
    await shot(p, 'en-settings');
    await p.getByRole('button', { name: 'Polski' }).click();
    await p.getByRole('heading', { name: 'Ustawienia' }).waitFor();
    await p.reload();
    await p.getByRole('heading', { name: 'Ustawienia' }).waitFor();
  },

  async silownie(p) {
    await addGym(p, 'Centrum');
    await addGym(p, 'Osiedle');
    await gymBtn(p, 'Centrum').click();
    await p.getByRole('button', { name: 'Pusty trening' }).click();
    await addExercise(p, LEG, BENCH);
    await doSet(p, LEG, 1, '82,5', 10);
    assert.equal(await card(p, LEG).getByLabel('Seria 2, kg').inputValue(), '82,5', 'ciężar przechodzi do następnej serii');
    await doSet(p, BENCH, 1, 80, 8);
    await p.getByRole('timer').waitFor();
    await shot(p, 'trening');

    await p.reload();
    assert.equal(await card(p, LEG).getByLabel('Seria 1, kg').inputValue(), '82,5', 'trening przetrwał przeładowanie');
    assert.equal(await card(p, LEG).getByLabel('Zatwierdź serię 1').getAttribute('aria-pressed'), 'true');
    await finish(p);

    await p.getByRole('button', { name: 'Powtórz ten trening' }).click();
    await card(p, LEG).waitFor();
    assert.equal(await card(p, LEG).getByLabel('Seria 1, kg').inputValue(), '82,5');
    await gymBtn(p, 'Osiedle').click();
    await card(p, LEG).getByText(/Pierwszy raz tutaj/).waitFor();
    assert.equal(await card(p, LEG).getByLabel('Seria 1, kg').inputValue(), '', 'maszyna na nowej siłowni bez ciężaru');
    assert.equal(await card(p, BENCH).getByLabel('Seria 1, kg').inputValue(), '80', 'sztanga wspólna');
    await shot(p, 'nowa-silownia');
    await doSet(p, LEG, 1, 60, 10);
    await doSet(p, BENCH, 1, 85, 8);
    await finish(p);
    await p.getByText('3 nowe rekordy').waitFor();
    assert.equal(await p.locator('.records').getByText(LEG).count(), 0, 'słabsza maszyna nie psuje rekordów');

    await at(p, 'exercises/leg-extension-machine');
    await p.getByRole('group', { name: 'Siłownia' }).getByRole('button', { name: 'Wszystkie' }).click();
    await p.locator('.legend').getByText('Osiedle').waitFor();
    await shot(p, 'wykres', true);
  },

  async plany(p) {
    await p.getByRole('button', { name: 'Nowy plan' }).click();
    await p.getByLabel('Nazwa', { exact: true }).fill('Push A');
    await p.getByLabel('Folder').fill('PPL');
    await addExercise(p, BENCH, 'Katana extension');
    assert.equal(await card(p, BENCH).locator('.set:not(.head)').count(), 2, 'ćwiczenie w planie ma 2 serie');
    await card(p, BENCH).getByLabel('Seria 1, kg').fill('60');
    await card(p, BENCH).getByLabel('Seria 1, powtórzenia').fill('8');
    await card(p, BENCH).getByRole('button', { name: /^Opcje/ }).click();
    await p.getByRole('button', { name: /superserię/ }).click();
    await p.getByText('Superseria 1').first().waitFor();
    await shot(p, 'plan', true);
    await p.getByRole('button', { name: 'Zapisz', exact: true }).click();
    await p.getByRole('button', { name: 'Zacznij' }).click();
    assert.equal(await card(p, BENCH).getByLabel('Seria 1, kg').inputValue(), '60', 'cel z planu');
    await card(p, BENCH).getByLabel('Zatwierdź serię 1').click();
    await p.getByRole('timer').waitFor();
    await card(p, BENCH).getByRole('button', { name: /^Opcje/ }).click();
    await p.getByRole('button', { name: 'Dodaj serie rozgrzewkowe' }).click();
    await p.getByRole('button', { name: 'Wstaw na początek' }).click();
    assert.equal(await card(p, BENCH).getByLabel('Seria R, kg').count(), 4);
    await card(p, BENCH).getByRole('button', { name: /^Opcje/ }).click();
    await p.getByRole('button', { name: 'Kalkulator talerzy' }).click();
    await p.getByText('Na stronę: 20').waitFor();
    await shot(p, 'talerze');
    await p.getByRole('button', { name: 'Zamknij' }).click();
    await p.getByRole('button', { name: 'Zakończ', exact: true }).click();
    await p.getByRole('button', { name: 'Zaktualizuj plan' }).click();
    await p.getByRole('button', { name: 'Zapisz trening' }).click();
    await p.getByRole('button', { name: 'Edytuj' }).click();
    await card(p, BENCH).getByLabel('Seria 1, kg').fill('65');
    await p.getByRole('button', { name: 'Zapisz', exact: true }).click();
    await p.getByText('65 × 8').waitFor();
    await p.getByRole('button', { name: 'Zapisz jako plan' }).click();
    assert.equal(await card(p, BENCH).getByLabel('Seria 1, kg').inputValue(), '65', 'plan z historii ma ćwiczenia');
    await p.goto(URL);
    await p.getByText(`1 × ${BENCH}`, { exact: true }).first().waitFor();
  },

  async importKopia(p) {
    await addGym(p, 'Centrum');
    await at(p, 'import');
    const file = (name, text) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });
    await p.locator('input[type=file]').setInputFiles(file('zly.csv', 'a,b\n1,2'));
    await p.getByText(/Brakuje kolumn/).waitFor();
    const csv = makeCsv();
    await p.locator('input[type=file]').setInputFiles(file('hevy.csv', csv));
    await p.getByLabel('Siłownia dla wszystkich').selectOption({ label: 'Centrum' });
    assert.equal(await p.getByRole('button', { name: /^Wczytaj/ }).isDisabled(), true);
    await p.getByLabel('Dziwna maszyna (Machine): partia').selectOption('lats');
    await shot(p, 'import', true);
    await p.getByRole('button', { name: /^Wczytaj/ }).click();
    await p.getByText('Wczytano 120 treningów.').waitFor();
    await p.locator('input[type=file]').setInputFiles(file('hevy.csv', csv));
    await p.getByText('Wszystkie są już w aplikacji.').waitFor();
    await at(p, 'history');
    await p.locator('.session').first().waitFor();
    await shot(p, 'historia');
    await at(p, 'progress');
    await p.locator('.muscles').waitFor();
    await shot(p, 'postepy', true);
    await at(p, 'exercises/bench-press-barbell');
    await p.locator('.plot').click({ position: { x: 180, y: 80 } });
    await p.locator('.tip').waitFor();
    await shot(p, 'cwiczenie');

    await at(p, 'settings');
    await p.evaluate(() => { navigator.canShare = undefined; });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Zapisz kopię zapasową' }).click()]);
    const backup = readFileSync(await dl.path());
    const restore = p.locator('label', { hasText: 'Przywróć z kopii' }).locator('input');
    await restore.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":') });
    await p.getByRole('alert').waitFor();
    await p.getByText(/^120 treningów na tym/).waitFor();
    await at(p, 'history');
    await p.locator('.session').first().click();
    await p.getByRole('button', { name: 'Usuń trening' }).click();
    await p.locator('.cal').waitFor();
    await at(p, 'settings');
    await p.getByText(/^119 treningów na tym/).waitFor();
    await Promise.all([p.waitForEvent('load'), restore.setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: backup })]);
    await p.getByText(/^120 treningów na tym/).waitFor();
    await p.getByRole('button', { name: 'Jasny' }).click();
    await p.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    await p.getByRole('button', { name: 'Granat i żółty' }).click();
    await p.waitForFunction(() => document.documentElement.dataset.color === 'navy');
    await p.reload();
    await p.waitForFunction(() => document.documentElement.dataset.color === 'navy' && document.querySelector('meta[name=theme-color]').content === '#f1f4fb');
    await p.getByRole('button', { name: 'Karbon i czerwień' }).click();
    await shot(p, 'jasny', true);
    await at(p, 'progress');
    await p.getByRole('button', { name: 'Poprzedni tydzień' }).click();
    await shot(p, 'postepy-jasne', true);
  },

  async zakladki(p) {
    await p.getByRole('button', { name: 'Pusty trening' }).click();
    await addExercise(p, LEG, BENCH);
    await doSet(p, LEG, 1, 60, 10);
    await doSet(p, BENCH, 1, 80, 8);
    await finish(p);
    await p.getByRole('button', { name: 'Zapisz jako plan' }).click();
    await p.getByRole('button', { name: 'Zapisz', exact: true }).click();
    await p.getByRole('button', { name: 'Cel tygodnia: 1 z 3. Zmień' }).click();
    await p.getByRole('dialog').getByRole('button', { name: '1', exact: true }).click();
    await p.getByText('Cel osiągnięty!').waitFor();
    await p.getByRole('button', { name: /^Ćwiczenia w planie/ }).click();
    await p.getByText('1 seria · ostatnio 80 kg × 8').or(p.getByText('1 seria · ostatnio 80 × 8')).waitFor();
    if (SHOTS) await p.waitForTimeout(700), await p.screenshot({ path: `${SHOTS}/start.png`, fullPage: true });
    const bar = await p.locator('.tabs').evaluate((t) => innerHeight - t.getBoundingClientRect().bottom);
    assert.equal(bar, 14, 'pasek zakładek pływa nad dołem');
    const heads = [];
    for (const path of ['', 'history', 'progress', 'exercises']) { await at(p, `${path}`); await p.locator('main.enter').waitFor(); heads.push(await p.locator('header').evaluate((h) => h.offsetHeight)); }
    assert.equal(new Set(heads).size, 1, `równe nagłówki: ${heads}`);
    await at(p, '');
    await p.getByRole('button', { name: 'Powtórz ostatni' }).click();
    await shows(card(p, BENCH).getByLabel('Seria 1, kg'), '80');
    const last = card(p, BENCH).locator('.prev').first();
    assert.equal((await last.innerText()).replace(/\s+/g, ' '), '80 kg × 8', 'poprzedni wynik z jednostką');
    assert.equal(await last.evaluate((e) => e.scrollWidth <= e.clientWidth), true, 'poprzedni wynik nie jest ucięty');
    await doSet(p, BENCH, 1);
    await finish(p);
    await at(p, 'history');
    await p.locator('.session').nth(1).waitFor();
    // Dwa treningi jednego dnia: dzień w kalendarzu filtruje listę.
    await p.locator('.cal-grid').getByRole('button', { name: /2 treningi$/ }).click();
    assert.equal(await p.locator('.session').count(), 2);
    // Postać: dotknięty mięsień podaje serie w pokazanym miesiącu.
    const chest = p.locator('.sides').getByRole('button', { name: /^Klatka piersiowa/ });
    await chest.locator('.flesh').first().click();
    assert.match(await p.locator('.body p').innerText(), /^Klatka piersiowa: [1-9]\d* seri/);
    assert.doesNotMatch(await chest.getAttribute('class'), /l0/);
    await p.getByRole('button', { name: 'Poprzedni miesiąc' }).click();
    await p.getByText('Klatka piersiowa: 0 serii').waitFor();
    await p.getByText('W tym okresie nic nie zapisano.').waitFor();
    await p.getByRole('button', { name: 'Wróć do dziś' }).click();
    await p.locator('.session').nth(1).waitFor();
    await p.getByRole('button', { name: 'Szukaj w historii' }).click();
    await p.getByLabel('Szukaj treningu').fill('prostowanie');
    await p.waitForFunction(() => document.querySelectorAll('.session').length === 1);
    await p.getByLabel('Szukaj treningu').fill('nie ma takiego');
    await p.getByText('Nic nie pasuje do wyszukiwania.').waitFor();
    await p.getByRole('button', { name: 'Zamknij szukanie' }).click();
    await p.setViewportSize({ width: 320, height: 640 });
    for (const path of ['', 'history', 'progress', 'exercises']) {
      await at(p, `${path}`); await p.locator('main.enter').waitFor();
      await p.waitForTimeout(550);
      const out = await p.evaluate(() => [...document.querySelectorAll('main .card')].filter((c) => c.getBoundingClientRect().right > innerWidth).length + Math.max(0, document.documentElement.scrollWidth - innerWidth));
      assert.equal(out, 0, `karty mieszczą się na „${path}”`);
    }
    await at(p, 'history');
    await p.locator('.session').first().getByRole('button', { name: /^Powtórz/ }).click();
    await card(p, BENCH).waitFor();
  },

  async offlineIUklad(p, ctx) {
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.reload();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await p.reload();
    await p.getByRole('heading', { name: 'Trening' }).waitFor();
    await p.setViewportSize({ width: 320, height: 640 });
    await p.getByRole('button', { name: 'Pusty trening' }).click();
    await addExercise(p, 'Hack przysiad');
    await doSet(p, 'Hack przysiad', 1, '102,25', 12);
    const fits = await p.locator('.tick').first().evaluate((t) => t.getBoundingClientRect().right <= t.closest('.card').getBoundingClientRect().right);
    const cut = await card(p, 'Hack przysiad').getByLabel('Seria 1, kg').evaluate((i) => i.scrollWidth > i.clientWidth);
    assert.ok(!cut, 'pełny ciężar widoczny na wąskim ekranie');
    assert.ok(fits, 'znacznik mieści się w karcie');
    const wide = await p.evaluate(() => [...document.querySelectorAll('header button, .item button')].filter((e) => e.getBoundingClientRect().right > e.closest('.item, header').getBoundingClientRect().right).map((e) => e.ariaLabel ?? e.textContent));
    assert.deepEqual(wide, [], 'przyciski mieszczą się na wąskim ekranie');
    assert.ok(await p.evaluate(() => document.fonts.ready.then(() => [...document.fonts].some((f) => f.status === 'loaded'))), 'czcionka działa offline');
    await shot(p, 'waski');
    for (const path of ['active', '', 'history', 'progress', 'exercises', 'settings', 'plan/new', 'exercises/keenan-flap-frontal']) {
      await at(p, `${path}`);
      await p.locator('main').waitFor();
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(over <= 0, `poziome przewijanie na „${path}”: ${over}px`);
    }
    await at(p, 'exercises');
    await p.getByLabel('Rodzaj').selectOption('sbl');
    await p.getByText('Kelso shrug na wyciągu').waitFor();
    await shot(p, 'sbl');
  },
};

function makeCsv() {
  const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const out = ['title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe'];
  for (let i = 0; i < 120; i++) {
    const d = new Date(Date.now() - (120 - i) * 3 * 864e5);
    const day = `${d.getDate()} ${M[d.getMonth()]} ${d.getFullYear()}`;
    const row = (ex, n, type, kg, reps) => out.push(`${i % 2 ? 'Pull' : 'Push'},"${day}, 18:00","${day}, 19:10",,${ex},,,${n},${type},${kg},${reps},,,`);
    const list = i % 2 ? ['Pull Up', 'Seated Row (Machine)', 'Dziwna maszyna (Machine)', 'Preacher Curl (Machine)'] : ['Bench Press (Barbell)', 'Squat (Barbell)', 'Lateral Raise (Cable)', 'Leg Extension (Machine)'];
    for (const [k, ex] of list.entries()) {
      row(ex, 0, 'warmup', 20, 10);
      for (let n = 1; n < 4; n++) row(ex, n, 'normal', 40 + k * 5 + Math.floor(i / 6) * 2.5, 10 - n + (i % 3));
    }
  }
  return out.join('\n');
}

const results = await Promise.all(Object.entries(tests).map(async ([name, run]) => {
  const ctx = await browser.newContext({ ...phone, locale: 'pl-PL', timezoneId: 'Europe/Warsaw' });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('dialog', (d) => d.accept());
  try {
    await p.goto(URL);
    await p.getByRole('heading', { name: 'Workout' }).waitFor();
    if (name !== 'english') {
      await p.getByRole('link', { name: 'Settings' }).click();
      await p.getByRole('button', { name: 'Polski' }).click();
      await p.getByRole('link', { name: 'Trening', exact: true }).click();
      await p.getByRole('heading', { name: 'Trening' }).waitFor();
    }
    await run(p, ctx);
    assert.deepEqual(errors, []);
    return console.log(`✓ ${name}`), true;
  } catch (e) {
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/blad-${name}.png` }).catch(() => {});
    return console.log(`✗ ${name}\n${e.message.slice(0, 700)}\n${errors.join('\n')}\n${e.stack.split('\n').filter((l) => l.includes('run.mjs')).join('\n')}`), false;
  }
}));
await browser.close();
await server.close();
process.exit(results.every(Boolean) ? 0 : 1);
