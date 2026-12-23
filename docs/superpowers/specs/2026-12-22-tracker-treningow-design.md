# Tracker treningów siłowych: projekt pierwszej wersji

Status: zaakceptowany 2026-12-22 ze zmianami użytkownika (siłownie, partie pomocnicze, ćwiczenia SBL, ciemny motyw). „(moja decyzja)” oznacza wybór Claude'a, który można zmienić.

## Po co

Aplikacja dla jednej osoby, która dotąd używała Hevy i której przeszkadzało, że sporo funkcji jest płatnych. Ma dawać wygodę Hevy bez limitów. Na początku tylko dla autora; inni użytkownicy to możliwa przyszłość, nie wymaganie.

## Cele

- Zapis serii na siłowni jednym dotknięciem, gdy wynik jest taki jak poprzednio.
- Plany, własne ćwiczenia i historia na wykresach bez limitów.
- Przeniesienie historii treningów z Hevy.
- Działanie bez internetu.

## Czego nie robimy teraz

Konta, serwer, synchronizacja, funkcje społecznościowe, powiadomienia o końcu przerwy (użytkownik ich nie używa), pomiary ciała, automatyczne układanie planów, cardio, dieta, filmy z ćwiczeniami.

## Co byłoby porażką

- Utrata zapisanych serii, np. po zamknięciu aplikacji w trakcie treningu.
- Zapisywanie wolniejsze niż w Hevy.

## Rozważone podejścia

| Podejście | Za | Przeciw |
|---|---|---|
| **Aplikacja webowa na ekranie głównym (wybrana przez użytkownika)** | iPhone i Android, bez sklepu i opłat, szybkie poprawki | brak pewnego sygnału przy zablokowanym ekranie, dane tylko w telefonie |
| Aplikacja natywna | pewne powiadomienia | instalacja na iPhonie płatna lub odnawiana co 7 dni, wolniejsze poprawki |

Powiadomienia nie są potrzebne, więc główna wada wybranego podejścia odpada.

## Ekrany

Dolny pasek: **Trening**, **Historia**, **Postępy**, **Ćwiczenia**. Ustawienia pod ikoną na ekranie Trening. Interfejs domyślnie po angielsku, polski do wyboru w ustawieniach (dotyczy też nazw ćwiczeń); kilogramy, układ na telefon, motyw ciemny, z możliwością włączenia jasnego. Wygląd „Big + Float” (wybrany przez użytkownika 2026-12-23): czarne tło, karty z cienką ramką, duże kilogramy, powtórzenia, czas od ostatniej serii i przyciski, skończona seria ma wypełniony wiersz i przycisk, bieżąca kolorowe ramki, a kolejne szare, poprzedni wynik ma ciężar z „kg” i powtórzenia w dwóch wierszach, dolny pasek pływa nad krawędzią i na każdej zakładce mieści wznowienie treningu; czerwony akcent, splot węglowy na rekordach; czcionka Figtree dołączona do aplikacji.

Serię usuwa przesunięcie wiersza w lewo, minus przy liczbie serii albo menu serii; usunięcie serii i ćwiczenia można cofnąć przez 6 sekund. Bieżąca seria ma przyciski − i + (2,5 kg, 1 powtórzenie, 5 sekund). Ćwiczenie dodane do treningu bez historii dostaje 2 serie, a z historią tyle, ile było ostatnio; w planie zawsze 2.

Każde ćwiczenie z katalogu ma własny rysunek (`src/figures.ts`: punkty stawów i sprzętu), a własne ćwiczenie dostaje rysunek swojej partii.

Zatwierdzenie serii, która bije rekord, od razu pokazuje nagrodę: puchar, konfetti i pobite wyniki. Przy serii zostaje złoty puchar, w statystykach treningu licznik rekordów, a w historii i postępach ich liczba. Pierwszy wynik w ćwiczeniu (na maszynie: na danej siłowni) jest punktem odniesienia, nie rekordem.

### Trening (start)
- „Pusty trening” i lista planów w folderach. Plan można utworzyć, edytować, zduplikować, przenieść i usunąć.
- Plan zawiera ćwiczenia w kolejności, a przy każdym: serie (typ, docelowe kg i powtórzenia), superserię, notatkę.
- Niedokończony trening jest widoczny na górze z przyciskiem „Wróć”. Naraz trwa najwyżej jeden.

### Trwający trening

```
Push A                   [Zakończ]
1:32 od ostatniej serii
Wyciskanie leżąc              ...
  Seria  Ostatnio   kg   powt. RPE
  R      40 × 10    40    10    -   ✓
  1      80 × 8     80     8    8   ✓
  2      80 × 8     80     8    -   [ ]
  [+ seria]
```

- „Ostatnio” to seria o tym samym numerze i rodzaju (rozgrzewkowa lub robocza) z ostatniego zakończonego treningu z tym ćwiczeniem.
- Pola są wypełnione wynikiem „Ostatnio”, a gdy go brak, celem z planu. Gdy brak obu, są puste.
- ✓ zapisuje serię; ponowne dotknięcie to cofa. Serii bez powtórzeń (lub czasu) nie da się zatwierdzić; dotknięcie przenosi do pustego pola.
- Typy serii: rozgrzewkowa (R), zwykła, do upadku (U), drop set (D). RPE od 6 do 10 co 0,5, opcjonalne.
- Ćwiczenia można dodać, usunąć, zamienić, przestawić i połączyć w superserię.
- Górny pasek pokazuje czas od ostatnio zatwierdzonej serii, bez dźwięku i powiadomień. Wynika z godzin zapisanych przy seriach, więc jest prawidłowy po odblokowaniu telefonu, a cofnięcie serii przywraca czas od poprzedniej. Nie ma odliczania ani ustawień przerwy.
- Kalkulator talerzy: ciężar celu, gryf (domyślnie 20 kg) i dostępne talerze z wybranej siłowni; wynik na jedną stronę. Gdy ciężaru nie da się złożyć, pokazuje najbliższy niższy i różnicę.
- Kalkulator rozgrzewki: z ciężaru roboczego wstawia gryf × 10, 50% × 5, 70% × 3, 85% × 1, zaokrąglone do 2,5 kg; bez powtórzonych ciężarów i serii lżejszych od gryfu. Procenty można zmienić (moja decyzja).
- Zakończenie: niezatwierdzone serie są pomijane po ostrzeżeniu; podsumowanie pokazuje czas, objętość, serie i nowe rekordy. Jeśli układ różni się od planu, aplikacja pyta, czy zaktualizować plan. Trening bez zatwierdzonej serii można tylko odrzucić.

### Historia
Lista od najnowszych i kalendarz miesiąca. Trening można otworzyć, poprawić, usunąć (z potwierdzeniem), powtórzyć i zapisać jako plan. Rekordy i statystyki liczą się z danych na bieżąco, więc poprawki je aktualizują.

### Postępy
- Zakres: 3 miesiące, rok, całość.
- Ogólne: treningi w tygodniu, objętość w tygodniu, serie na partię mięśni w tygodniu.
- Dla ćwiczenia: największy ciężar, szacowane 1RM, objętość, najlepsza seria, historia, rekordy.

### Ćwiczenia
- Lista z wyszukiwarką i filtrem partii oraz sprzętu. Na start ponad 120 popularnych ćwiczeń po polsku z angielskimi odpowiednikami oraz ćwiczenia ze społeczności SBL (science-based lifting), oznaczone i dostępne pod osobnym filtrem.
- Własne ćwiczenia: nazwa, sprzęt, partia główna i pomocnicze, rodzaj pomiaru.
- Rodzaje pomiaru: ciężar i powtórzenia, tylko powtórzenia, masa ciała z obciążeniem, masa ciała ze wspomaganiem, czas.
- Ćwiczenia użytego w treningu nie usuwamy, tylko ukrywamy.

### Ustawienia
Motyw, zestaw kolorów (karbon i czerwień oraz pięć innych, każdy jasny i ciemny), siłownie (gryf i talerze), procenty rozgrzewki, import z Hevy, kopia zapasowa.

## Siłownie

Powód: maszyny na różnych siłowniach mają różne profile oporu, więc ten sam ciężar znaczy co innego i psuje statystyki.

- Użytkownik dodaje siłownie; każda ma nazwę, ciężar gryfu i dostępne talerze.
- Siłownię wybiera się przy starcie treningu (domyślnie ostatnia) i można ją zmienić w trakcie oraz w historii.
- Ćwiczenie ma cechę „wyniki osobno dla każdej siłowni”. Domyślnie włączona dla maszyn, wyciągów i suwnicy Smitha, wyłączona dla wolnych ciężarów i masy ciała; można ją zmienić przy każdym ćwiczeniu.
- Dla takich ćwiczeń „Ostatnio”, rekordy i wykresy liczą się w obrębie siłowni. Wykres ma wybór siłowni; widok „Wszystkie” rysuje osobne linie i nigdy ich nie łączy.
- Pierwszy raz na danej siłowni: ciężar jest pusty, a wynik z innej siłowni widać tylko jako podpowiedź.
- Zmiana siłowni w trakcie przelicza podpowiedziane, jeszcze nietknięte serie; wpisanych i zatwierdzonych nie rusza.
- Usunięcie siłowni użytej w treningu tylko ją ukrywa.
- Objętość tygodniową można filtrować po siłowni. Serie na partię liczą się ze wszystkich.
- Import z Hevy pyta o siłownię dla całości, z możliwością wyjątków według nazwy treningu.

## Zasady obliczeń (moje decyzje)

- 1RM według Epleya: ciężar × (1 + powtórzenia / 30); dla 1 powtórzenia sam ciężar. Tylko 1–12 powtórzeń.
- Objętość to ciężar × powtórzenia. Bez pomiarów ciała liczymy tylko obciążenie dodatkowe; ćwiczenia ze wspomaganiem i bez ciężaru mają objętość 0.
- Serie rozgrzewkowe nie liczą się do objętości, serii na partię ani rekordów.
- Partia główna: 1 seria. Partia trenowana przy okazji: 0,25, 0,5 albo 0,75 serii, osobno dla każdego ćwiczenia (decyzja użytkownika z 2026-12-23). Uzasadnienie: `2026-12-23-mnozniki-partii.md`.
- Rekordy: największy ciężar, 1RM, objętość serii; dla ćwiczeń bez ciężaru najwięcej powtórzeń lub najdłuższy czas; przy wspomaganiu najmniejsze wspomaganie.
- Pierwszy trening z ćwiczeniem to punkt odniesienia, nie rekord.
- Tydzień zaczyna się w poniedziałek.

## Import z Hevy

- Plik CSV z eksportu treningów. Kolumny: `title, start_time, end_time, description, exercise_title, superset_id, exercise_notes, set_index, set_type, weight_kg, reps, distance_km, duration_seconds, rpe`. Format potwierdzony na prawdziwym eksporcie użytkownika (grudzień 2026).
- Podgląd przed zapisem: liczba treningów, zakres dat, nierozpoznane ćwiczenia. Każde można dopasować do istniejącego albo utworzyć jako własne.
- Ponowny import tego samego pliku nie tworzy duplikatów (klucz: godzina startu i nazwa).
- Błędny plik niczego nie zmienia i pokazuje, który wiersz jest zły. Serie z dystansem są pomijane i wymienione w podglądzie.
- Eksport dotyczy treningów; plany odtwarza się przez „zapisz jako plan” z historii.

## Dane i niezawodność

- Wszystko w bazie w telefonie. Każda zmiana w trwającym treningu zapisuje się od razu.
- Aplikacja prosi przeglądarkę o trwałe przechowywanie.
- Kopia zapasowa: jeden plik JSON z numerem wersji. Przywrócenie zastępuje dane po potwierdzeniu, a błędny plik niczego nie zmienia.
- Przypomnienie w aplikacji, gdy od ostatniej kopii minęło 14 dni i są nowe treningi.
- Aktualizacja aplikacji nie przeładowuje jej w trakcie treningu.

## Technologia (moje decyzje)

- TypeScript, React, Vite, `vite-plugin-pwa`; IndexedDB przez Dexie; proste wykresy SVG.
- Obliczenia, import i kopia jako moduły niezależne od interfejsu. Vitest dla nich, Playwright dla głównych ścieżek, także offline.
- Statyczne pliki przez HTTPS. Propozycja: GitHub Pages. Na darmowym koncie wymaga to publicznego repozytorium; kod byłby jawny, dane treningowe nie, bo nie opuszczają telefonu.

## Kolejność budowy

1. Ćwiczenia, plany, trening, historia i kopia zapasowa: da się używać na siłowni.
2. Import z Hevy.
3. Postępy, rekordy, kalkulatory.

## Dla budującego

Wygląd szczegółowy, nazwy w kodzie, skład listy ćwiczeń i struktura tabel, o ile spełniają powyższe zasady.

## Zakładki Trening i Historia

- **Trening:** karta tygodnia (dni z treningiem, cel do zmiany, passa tygodni), pusty trening i powtórka ostatniego, karty planów z rysunkami ćwiczeń, typowym czasem i rozwijaną listą z ostatnim wynikiem. „Teraz kolej na” wskazuje plan po ostatnio wykonanym w tym samym folderze.
- **Historia:** kalendarz (przesuwanie palcem, złota kropka = rekord, liczba = kilka treningów jednego dnia) z podsumowaniem miesiąca, szukanie w całej historii, powtórzenie treningu prosto z listy. Lista zaczyna się od miesiąca pokazanego w kalendarzu.
- **Postać w Historii:** pod podsumowaniem miesiąca sylwetka z przodu i z tyłu (`src/body.ts`). Kolor partii zależy od serii roboczych w pokazanym miesiącu, z wybranej siłowni: 0 szary, 1–5 niebieski, 6–11 zielony, 12–15 pomarańczowy, od 16 czerwony. Progi są niskie, bo użytkownik trenuje często, ale z małą objętością. Partie trenowane przy okazji liczą się według mnożnika ćwiczenia. Szyja i piszczelowe nie są partiami; ich ćwiczenia liczą się do kapturów i łydek. Dotknięcie mięśnia pokazuje nazwę i liczbę serii.
- Animacje są krótkie i wyłączają się przy systemowym ograniczeniu ruchu.
