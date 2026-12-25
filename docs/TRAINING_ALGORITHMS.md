# Ako appka počíta

Všetko sú pravidlá, nie AI. Návrh nikdy nezmení plán sám. Kód je v `src/logic`.

## Objem

- **Objem v kg** = váha × opakovania. Pri jednoručkách a cvikoch po jednej strane × 2. Pri vlastnej váhe iba pridaná záťaž. Rozcvička sa neráta nikdy.
- **Priama séria**: cvik má sval ako hlavný. **Nepriama**: sval pomáha.
- **Vážený objem** = priame + nepriame × 50 %. Podiel sa dá zmeniť. Polovica je v zhode s najväčšou analýzou (Pelland a kol.), ale je to dohodnutý odhad.

## Double progression

1. Všetky série na hornej hranici rozsahu a RIR nie je pod cieľom: zvýšiť váhu o najmenší krok.
2. Horná hranica, ale s menšou rezervou, než mala byť: zopakovať váhu.
3. V rozsahu: nechať váhu a pridať opakovania.
4. Niektorá séria pod dolnou hranicou: raz zopakovať, druhýkrát po sebe ubrať.

Každý stroj má vlastnú históriu, lebo rovnaké závažie na inom stroji nie je rovnaký odpor.

## Odhad 1RM

Epley: váha × (1 + opakovania / 30), iba zo sérií do 12 opakovaní. Vždy označený ako odhad.

**Index výkonu** je rovnaký vzorec bez obmedzenia opakovaní. Slúži iba na porovnanie toho istého cviku v čase.

## Kedy appka niečo navrhne

| návrh | podmienka |
|---|---|
| stagnácia | aspoň 5 tréningov cviku za 3 týždne a posledné 3 nie sú ani o 0,5 % lepšie |
| pokles | posledné 2 tréningy aspoň o 5 % pod najlepším z troch pred nimi |
| dlhšia pauza | v dvoch tréningoch po sebe klesli opakovania medzi sériami o 30 % a viac |
| deload | klesajú aspoň 3 cviky, alebo 2 a zapísal si únavu |
| zanedbaný sval | priemer 4 týždňov pod polovicou dolnej hranice cieľa |

Pri stagnácii sa pozerá v tomto poradí: priveľká rezerva, priveľa sérií, primálo sérií, až potom výmena cviku. Hranice sú rozumne zvolené, nie dokázané výskumom.

## Regenerácia

Bez skóre. Vypíšu sa signály (spánok pod 7 h, nízka energia, veľká únava, stres, pokojový tep o 7 nad bežným, HRV pod 80 % bežného, 4 dni tréningu po sebe, RPE 9 a viac, pokles výkonu) a spočítajú sa zlé: 2 nechať váhy, 3 ubrať, 4 oddych. Bolesť má vždy prednosť. Samotné hodinky tréning nezrušia.

## Skrátenie tréningu

Najprv sa uberajú tretie série od najmenej dôležitých cvikov, potom celé cviky. Prednosť majú viackĺbové cviky, potom cviky na sval, ktorý v tréningu nič iné nerobí, potom poradie v šablóne.

## Limity

- rast svalu appka zmerať nevie, iba tréning
- záťaž z CrossFitu a schodov sa do sérií neráta
- väčšina výskumu je na dospelých
- z troch tréningov sa trend spoznať nedá, preto appka radšej povie, že nevie

Vedecké zdroje sú v `src/data/learn.ts` a v appke: Profil, Ako to funguje.
