# Testy

```
npm run check     kontrola kódu, typy, výpočty, databáza
npm run e2e       skutočný prehliadač, celé scenáre
```

Migrácie a práva sa testujú na skutočnom Postgrese (PGlite), nie na napodobenine.

## Testy so serverom

```
npm run stack
```

Spustí skutočný Postgres, PostgREST (ten istý program používa Supabase) a Edge Function. Prihlásenie, úložisko a Garmin sú napodobené. Treba mať `postgres`, `postgrest` a `deno`. V druhom okne:

```
VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_KEY=sb_publishable_test npx vite build --outDir dist-cloud
npx serve dist-cloud -l 4174
CLOUD=1 npm run e2e
```

Skúša sa: zápis bez internetu a odoslanie, druhé zariadenie, konflikt, Garmin (zlý kľúč, duplicity, výpadok, odpojenie), fotky a ich zmazanie, odhlásenie, vymazanie účtu.

## Čo sa strojovo otestovať nedá

Skutočný iPhone (zvuk, zámok displeja, fotoaparát, klávesnica), skutočný Garmin účet a ostrý projekt Supabase.
