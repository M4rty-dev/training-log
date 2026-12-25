# Nasadenie

1. Na GitHube vytvor prázdny repozitár (bez README).
2. Nahraj kód:

```
git remote add origin https://github.com/MENO/REPO.git
git push -u origin main
```

- `remote add origin` pomenuje adresu repozitára ako `origin`
- `push -u` nahrá vetvu a zapamätá si ju, nabudúce stačí `git push`

3. Settings, Pages, Source: **GitHub Actions**.
4. Settings, Secrets and variables, Actions, Variables: pridaj `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` a `DEPLOY` s hodnotou `yes`.

Bez `DEPLOY = yes` sa kód iba skontroluje a nič sa nezverejní.

## Čo sa deje pri každom push

Kontrola kódu, typy, testy výpočtov a databázy, zostavenie, testy v prehliadači, kontrola závislostí. Zverejní sa iba verzia, ktorá prešla všetkým.

## Návrat k staršej verzii

Actions, vybrať posledný dobrý beh, Re-run all jobs. Alebo `git revert ID`, čo vytvorí nový commit, ktorý zmenu zruší, a `git push`.

## Na iPhone

Otvor adresu v Safari, Zdieľať, Pridať na plochu. Vždy ju potom otváraj z plochy: Safari maže dáta stránkam, ktoré dlho nepoužívaš, appke na ploche nie.
