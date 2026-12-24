export const MUSCLES = [
  ['cu', 'Horné prsia', 'front'], ['ch', 'Prsia', 'front'], ['df', 'Predné ramená', 'front'], ['ds', 'Bočné ramená', 'front'], ['dr', 'Zadné ramená', 'back'],
  ['bi', 'Biceps', 'front'], ['br', 'Brachialis', 'front'], ['tr', 'Triceps', 'back'], ['fo', 'Predlaktia', 'front'], ['tu', 'Horné trapézy', 'back'], ['tm', 'Stredné a spodné trapézy', 'back'], ['la', 'Latissimus', 'back'],
  ['mb', 'Stred chrbta', 'back'], ['lb', 'Spodný chrbát', 'back'], ['ab', 'Brucho', 'front'], ['qu', 'Kvadricepsy', 'front'], ['ha', 'Hamstringy', 'back'],
  ['gl', 'Sedacie svaly', 'back'], ['ca', 'Lýtka', 'back'],
] as const
export type MuscleId = (typeof MUSCLES)[number][0]
export const MUSCLE_NAME = Object.fromEntries(MUSCLES.map(([id, n]) => [id, n])) as Record<MuscleId, string>
