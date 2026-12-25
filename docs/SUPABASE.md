# Nastavenie Supabase

Projekt je pripravený a prázdny. Treba spraviť štyri veci, spolu asi 5 minút.

## 1. Vytvoriť tabuľky

SQL Editor, New query, vložiť celý obsah `supabase/setup.sql`, Run.

Súbor je zabalený do `begin` a `commit`: buď prejde všetko, alebo sa nezmení nič. Spúšťa sa iba raz, na prázdnom projekte.

## 2. Vytvoriť si účet

Authentication, Users, Add user, Create new user. Zadaj e-mail a silné heslo a zapni Auto Confirm User.

Databáza druhý účet odmietne (migrácia 0004). Pre istotu vypni aj registráciu: Authentication, Sign In / Providers, Allow new users to sign up.

## 3. Nahrať funkciu pre Garmin

```
npx supabase login
npx supabase functions deploy garmin --project-ref ID_PROJEKTU
```

- `npx` spustí program bez trvalej inštalácie
- `functions deploy garmin` nahrá priečinok `supabase/functions/garmin`
- `--project-ref` je krátke id projektu z adresy v dashboarde

Bez tohto kroku funguje všetko okrem priameho prepojenia s Garminom.

## 4. Povedať appke, kam sa pripojiť

GitHub, Settings, Secrets and variables, Actions, karta **Variables**:

| názov | hodnota |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | kľúč, ktorý začína `sb_publishable_` |

Tieto dve hodnoty sú verejné, v hotovej appke ich vidí každý. Chránia ťa pravidlá v databáze. **Secret kľúč (`sb_secret_`) a heslo k databáze sem nepatria a nikomu ich neposielaj.**

## Ako fungujú práva (RLS)

Row Level Security pridá ku každému dotazu podmienku `user_id = prihlásený používateľ`. Aj keby niekto poslal vlastný dotaz s publishable kľúčom, dostane nulu riadkov. Testy to skúšajú na všetkých tabuľkách: čítanie, zmenu, mazanie aj podvrhnutie cudzieho id.

## Zmeny databázy neskôr

Nová migrácia je vždy nový súbor `supabase/migrations/0005_nazov.sql`, staré sa nemenia. Pred spustením si urob zálohu (docs/BACKUP.md) a vyskúšaj ju cez `npm test`, ktorý púšťa všetky migrácie na skutočnom Postgrese v pamäti.

## Čo je zadarmo

500 MB databáza, 1 GB súborov. Rok tréningov má rádovo jednotky MB, fotka asi 300 kB. Bezplatný projekt sa po týždni bez používania uspí, zobudí sa v dashboarde. Aktuálne limity si pozri na supabase.com/pricing.
