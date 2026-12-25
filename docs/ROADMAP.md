# Čo je hotové a čo nie

Stav 25. 12. 2026, verzia 0.6.0. „Hotové“ znamená napísané a otestované. Na skutočnom iPhone ani na ostrom serveri zatiaľ nič nebežalo.

## Priorita 1, spoľahlivé jadro: hotové

- [x] aktívny tréning, série, váhy, opakovania, RIR, typy sérií, supersety, výmena a poradie cvikov
- [x] časovač podľa uloženého času konca, zobrazenie ďalšej série
- [x] história a oprava starých tréningov
- [x] ukladanie bez internetu, pokračovanie po zatvorení
- [x] synchronizácia, riešenie konfliktov, prihlásenie, práva v databáze
- [ ] **čaká na teba:** vytvoriť tabuľky v Supabase a účet (docs/SUPABASE.md)

## Priorita 2, hypertrofia: hotové

- [x] double progression, návrhy s vysvetlením (váha, série, pauza, výmena cviku, deload)
- [x] 19 svalov, priame a nepriame série, ciele, 12 týždňov, mapa tela
- [x] detail cviku s grafmi, rekordy na počet opakovaní, vlastná história pre každý stroj
- [x] prehľad pred tréningom, skrátenie na 20 až 90 minút
- [x] rozcvička podľa váhy, kalkulačka kotúčov, vyváženosť tréningu
- [ ] porovnanie pravej a ľavej strany: série by sa museli zapisovať zvlášť, čo spomalí zápis. Treba sa rozhodnúť.

## Priorita 3, Garmin: napísané, čaká na kľúč

- [x] serverová funkcia podľa oficiálneho API, bezpečné uloženie kľúča
- [x] aktivity, spánok, tep, VO2max, kroky, história sťahovania
- [x] prepojenie s ručným tréningom, automatické aj ručné
- [x] súbory FIT, TCX, GPX, CSV
- [x] schody s výstrojou, plávanie, regenerácia
- [ ] overiť so skutočným účtom a hodinkami
- [ ] priebeh tepu sa zatiaľ získa iba zo súboru FIT

## Priorita 4, telo: hotové

- [x] fotky: fotoaparát s mriežkou a predchádzajúcou fotkou, galéria, porovnanie, posuvník, ZIP, úplné zmazanie
- [x] obvody, hmotnosť, bielkoviny a voda
- [x] športová karta, testy, disciplíny na AOS
- [x] porovnanie ľubovoľných dvoch období

## Priorita 5, pokročilé: väčšina hotová

- [x] režimy (Hybrid, Hypertrophy, Strength, Competition, Recovery, Deload)
- [x] posilňovne, Training Lab, vzdelávacia časť so 17 zdrojmi
- [x] report po tréningu ako text alebo obrázok
- [x] Hybrid Coach z pravidiel, bez AI
- [ ] Hybrid Coach s AI: treba rozhodnúť poskytovateľa a rozpočet, bez toho sa nezapína
- [ ] videá techniky: zaberú veľa miesta, najprv sa treba rozhodnúť, či sa oplatia

## Priorita 6, kvalita: čiastočne

- [x] automatické testy, kontrola pri každom nahratí, zálohy, dokumentácia, diagnostika
- [ ] vyskúšať na iPhone: zvuk pauzy, displej, fotoaparát, klávesnica
- [ ] kontrola bezpečnosti ostrého projektu po vytvorení tabuliek

## Odložené

- WOD z NØRDERu: na tvoje želanie. Web boxu ich nezverejňuje, takže zatiaľ sa text vloží ručne.
- Widgety, Apple Health a Live Activities: webová appka k nim nemá prístup, potrebovali by natívnu appku.
- Notifikácia na konci pauzy pri zamknutom telefóne: iPhone stránku na pozadí zastaví. Čas po odomknutí sedí.
