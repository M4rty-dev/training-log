# Ako je appka postavená

```
telefón                                      Supabase
  React obrazovky                              Postgres (RLS)
     |  číta a zapisuje                        Storage (súkromné fotky)
  Dexie / IndexedDB  <-- synchronizácia -->    Edge Function "garmin" --> Garmin API
```

## Hlavná myšlienka: najprv telefón

Appka nikdy nečaká na server. Každá séria sa najprv zapíše do databázy v prehliadači (IndexedDB) a až potom, na pozadí, odíde do Supabase. V posilňovni bez signálu sa preto nič nestratí a nič sa nezasekne.

**Prečo nie Next.js, Prisma a Docker zo zadania?** Next.js so serverovou časťou potrebuje bežiaci server. GitHub Pages vie iba posielať hotové súbory, zato je zadarmo a netreba ho spravovať. Prístup do databázy preto nerieši vlastný server, ale pravidlá priamo v Postgrese (RLS). Keby si raz chcel appku na homelabe, stačí obsah priečinka `dist` dať za ľubovoľný web server.

## Priečinky

| priečinok | čo v ňom je |
|---|---|
| `src/data` | zoznam cvikov, svaly, predvolený plán, vzdelávacie texty |
| `src/db` | lokálna databáza, synchronizácia, záloha, fotky, Garmin |
| `src/logic` | výpočty bez obrazoviek, preto sa dajú ľahko testovať |
| `src/ui` | spoločné prvky: hárky, grafy, mapa svalov, zápis sérií |
| `src/screens` | jednotlivé obrazovky |
| `supabase` | migrácie databázy, zoznam cvikov, Edge Function |
| `stack` | náhrada Supabase na testy |

## Synchronizácia

- Riadok dostane `id` v telefóne. Keď sa ten istý riadok pošle dvakrát, prepíše sa sám sebou a nevznikne duplicita.
- `dirty = 1` znamená, že riadok ešte nie je na serveri.
- Najprv sa sťahuje, potom posiela. Vďaka tomu sa dá spoznať, že ten istý záznam medzitým zmenilo iné zariadenie (`base_at` je verzia, ktorú naposledy potvrdil server).
- Vyhrá novšia zmena. Tá druhá sa nezahodí, ostane v Profile a dá sa vrátiť.
- Mazanie je mäkké (`deleted`), aby sa o ňom dozvedeli aj ostatné zariadenia.
- Server má poistku `keep_newest`: staršia verzia nikdy neprepíše novšiu.

Známe obmedzenie: ak dve zariadenia pošlú zmenu toho istého riadku v tej istej sekunde, platí novšia a o druhej sa appka nedozvie.

## Čo sa počíta a čo ukladá

Rekordy, objem ani štatistiky sa neukladajú, vždy sa počítajú z histórie. Keď opravíš starý tréning, všetko sa samo prepočíta.

Predpis cviku (série, rozsah, RIR, pauza) sa pri štarte skopíruje do tréningu. Neskoršia zmena šablóny preto starý tréning nezmení.

## WOD z NØRDERu (odložené)

CrossFit tréning má text WOD-u, typ, výsledok a zaťažené svaly uložené v `sessions.data`. Keď raz bude odkiaľ WOD brať, stačí doplniť jeho zdroj, databáza sa meniť nemusí. Web boxu WOD-y nezverejňuje.
