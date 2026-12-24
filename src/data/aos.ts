import type { Test } from '../db/types'
type T = Omit<Test, 'updated_at' | 'deleted' | 'dirty'>
const SRC = 'Minimum pre mužov do 25 rokov podľa aos.sk, overené 25. 12. 2026. Pred prihláškou si ho skontroluj, môže sa zmeniť.'
/** Fyzické preskúšanie na AOS: beh povinný, z ďalších dvoch dvojíc si vyberáš po jednej disciplíne. */
export const AOS: T[] = [
  { id: 'aos-beh12', name: 'Beh na 12 minút', category: 'aos', unit: 'm', better: 'higher', target: 1944, note: 'Povinná disciplína. ' + SRC, sort: 0 },
  { id: 'aos-lahsed', name: 'Ľah-sed s otáčaním za minútu', category: 'aos', unit: 'reps', better: 'higher', target: 36, note: 'Voľba medzi týmto a zhybmi. ' + SRC, sort: 1 },
  { id: 'aos-zhyby', name: 'Zhyby nadhmatom', category: 'aos', unit: 'reps', better: 'higher', target: null, note: 'Voľba medzi týmto a ľah-sedom. V dokumente AOS z roku 2023 bolo minimum 5, aktuálnu normu sa overiť nepodarilo.', sort: 2 },
  { id: 'aos-clnkovy', name: 'Člnkový beh 10 × 10 m', category: 'aos', unit: 's', better: 'lower', target: 33.2, note: 'Voľba medzi týmto a behom na 60 m. ' + SRC, sort: 3 },
  { id: 'aos-60m', name: 'Beh na 60 m', category: 'aos', unit: 's', better: 'lower', target: 10.8, note: 'Voľba medzi týmto a člnkovým behom. ' + SRC, sort: 4 },
]
