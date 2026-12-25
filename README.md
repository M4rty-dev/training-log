# training-log

Môj tréningový denník. Posilňovanie, CrossFit, schody, plávanie, regenerácia a dáta z Garminu na jednom mieste. Funguje na mobile ako appka na ploche, aj bez signálu.

## Čo vie

- zápis sérií (váha, opakovania, RIR) s časovačom pauzy
- šablóny, týždenný plán, súťaže a ciele
- návrh váhy na ďalší tréning a vysvetlenie, prečo
- koľko sérií dostal ktorý sval
- import z Garminu, súbory FIT, TCX, GPX a CSV
- progresové fotky, ktoré vidím iba ja
- záloha do súboru a synchronizácia medzi zariadeniami

## Spustenie

```
npm install
npm run dev
```

Bez nastavenia servera sa všetko ukladá iba v prehliadači. Server je opísaný v [docs/SUPABASE.md](docs/SUPABASE.md).

## Z čoho to je

React, TypeScript, Vite, Tailwind, Dexie (databáza v prehliadači) a Supabase.

Viac je v priečinku [docs](docs). Čo je hotové a čo nie, je v [docs/ROADMAP.md](docs/ROADMAP.md).
