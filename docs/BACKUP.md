# Zálohy

**Do súboru.** Profil, Uložiť zálohu. JSON obsahuje všetko okrem fotiek. Fotky majú vlastný ZIP v časti Telo, Fotky. Raz za mesiac stačí, na iPhone ho ulož do Súborov.

**Obnova.** Profil, Obnoviť zo zálohy. Appka najprv ukáže, koľko záznamov pribudne a koľko sa nahradí. Nič nemaže a pri rovnakom zázname nechá novší. Test zálohy a obnovy beží pri každej zmene kódu.

**Server.** Bezplatný Supabase nemá automatické zálohy, z ktorých by sa dalo obnoviť. Synchronizácia je kópia, nie záloha: keď niečo zmažeš, zmizne všade. Preto si rob súbor.

Celá databáza sa dá stiahnuť aj z počítača:

```
npx supabase db dump --db-url "ADRESA" -f zaloha.sql
```

- `db dump` vypíše databázu ako SQL
- `--db-url` je adresa z tlačidla Connect, je v nej heslo, preto ju nikam neposielaj
- `-f` je meno výsledného súboru

**Zmazanie.** Profil, Vymazať všetky dáta zmaže telefón, tabuľky aj fotky na serveri. Fotky sa nedajú vrátiť. V zálohách, ktoré si si sám uložil, ostanú, kým ich nezmažeš.
