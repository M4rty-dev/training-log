/** Spoločné pre appku aj pre skript, ktorý z textu vyrobí SQL. */
export const parseExercises = raw => raw.split('\n').filter(l => l.trim() && l[0] !== '#').map(l => {
  const [id, name, equipment, category, p, s, measure, sides, inc, technique, mistakes, alts] = l.split('|')
  const list = (x, d) => x.split(d).map(y => y.trim()).filter(Boolean)
  return { id, name, equipment, category, primary: list(p, ','), secondary: list(s, ','), measure, sides: +sides, increment_kg: +inc, technique, mistakes: list(mistakes, ';'), alternatives: list(alts, ',') }
})
