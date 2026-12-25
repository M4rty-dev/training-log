# Bezpečnosť

## Čo je kde

| vec | kde je | kto ju vidí |
|---|---|---|
| tréningy, merania | telefón a Postgres | iba ty po prihlásení |
| fotky | telefón a súkromný priečinok v Storage | iba ty, odkaz platí 60 sekúnd |
| Garmin kľúč | zašifrovaný vo Vault | iba serverová funkcia |
| publishable kľúč | v kóde appky | každý, sám o sebe nič neotvorí |
| secret kľúč, heslo k databáze | iba v Supabase | nikdy v repozitári ani v appke |

## Opatrenia

- RLS na všetkých tabuľkách, bez prihlásenia sa nedá prečítať nič
- druhý účet databáza odmietne (`0004_private.sql`)
- cudzie kľúče obsahujú `user_id`, na cudzí tréning sa nedá ani odkázať
- Edge Function si overuje prihláseného sama, nespolieha sa na appku
- funkcie s Garmin kľúčom smie volať iba server
- Content Security Policy: prehliadač spustí iba kód z adresy appky a pripojí sa iba na tvoje Supabase
- fotky sa prekreslia, čím zmizne poloha a ostatné EXIF údaje
- service worker ukladá iba súbory appky, nikdy fotky ani dáta
- odhlásenie vymaže dáta z telefónu, ale až keď je všetko odoslané
- CSV export neprepustí text, ktorý by Excel spustil ako vzorec
- diagnostika ukladá iba text chyby

## Na čo myslieť

- Dáta v telefóne nie sú zvlášť zašifrované. Chráni ich zámok telefónu.
- Kto má prístup do tvojho Supabase, vidí všetko. Zapni si tam dvojfázové overenie.
- Repozitár na GitHub Pages zadarmo je verejný. Nie sú v ňom tvoje výkony ani fotky, iba kód a predvolený plán.
- Zálohu do súboru si drž v súkromí, nie je zašifrovaná.
