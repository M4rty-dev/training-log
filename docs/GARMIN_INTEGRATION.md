# Garmin

Používa sa **oficiálne** Garmin Connect Personal API. Žiadna neoficiálna knižnica a nikde sa nezadáva heslo do Garminu.

Zdroje: developer.garmin.com (Personal API), github.com/garmin/connect-personal-api-python. Overené 24. a 25. 12. 2026.

## Ako to ide

1. V Garmin Connect na webe si vytvoríš osobný kľúč. Ukáže sa iba raz, platí najviac rok.
2. V appke: Profil, Garmin, Prepojiť. Kľúč ide cez HTTPS do Edge Function, tá ho overí a uloží zašifrovaný do Vault.
3. Funkcia kľúč vymení za token na 24 hodín a stiahne dáta. Do telefónu sa kľúč ani token nikdy nevráti.
4. Appka sťahuje pri otvorení, najviac raz za 3 hodiny, alebo na ťuknutie. Nič nebeží v noci, preto to nič nestojí.

## Čo sa sťahuje

| dáta | adresa |
|---|---|
| aktivity | `/activitylist-service/activities/search/activities` |
| kroky, pokojový tep, stres, kalórie | `/usersummary-service/v2/dailysummaries` |
| spánok a fázy | `/sleep-service/sleep/dailySleepSummariesByDate` (najviac 31 dní naraz) |
| HRV | `/hrv-service/hrv/daily/{od}/{do}` |
| VO2max | `/metrics-service/metrics/maxmet/daily/{od}/{do}` |

Prázdna hodnota ostane prázdna. Fenix 5 nemeria Body Battery, HRV status ani Training Readiness. Recovery Time a Training Readiness toto API vôbec neposkytuje.

## Poistky

- rovnaká aktivita má vždy rovnaké id, preto sa nezdvojí
- už stiahnutá aktivita sa neprepisuje, takže tvoje prepojenie a zdroj tepu ostanú
- pri limite alebo výpadku tri pokusy s rastúcou pauzou, potom odstup 2, 4, 8 až 60 minút
- neplatný kľúč prepojenie vypne a appka to napíše
- keď hodinky nejaký údaj nepodporujú, ostatné sa uložia aj tak

## Čo sa nedá

Kľúč je iba na čítanie, tréning do hodiniek poslať nevie. Priebeh tepu v zozname aktivít nie je, dá sa získať nahratím súboru FIT.

## Čo sa zapíše ako tréning

Aktivity z posledných dvoch týždňov samé, staršie cez Garmin, Zapísať staršie aktivity. Nezapíše sa posilňovanie (to sa píše po sériách), aktivity kratšie než 10 minút a tréning, ktorý si zmazal. Cardio na hodinkách sa berie ako CrossFit. Keď si ten istý šport v ten deň zapísal ručne, aktivita sa k nemu iba prepojí.

## Súbory

Profil, Garmin, Nahrať súbor: FIT, TCX, GPX, CSV z Garminu. Export z Hevy a Strong sa nahráva v Nastaveniach. Pred uložením vždy vidíš, čo pribudne. Zo súboru FIT appka spozná aj hrudný pás.

## Stav

Funkcia `garmin` je nasadená v Supabase od 25. 12. 2026 (`verify_jwt` zapnuté). Otestovaná je proti napodobenine Garminu postavenej podľa oficiálneho klienta. So skutočným účtom beží od 25. 12. 2026. Celý Garmin je v jednom súbore `supabase/functions/garmin/garmin.ts`.
