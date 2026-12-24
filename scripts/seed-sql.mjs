// Vyrobí supabase/seed.sql z src/data. Spúšťa sa po každej zmene zoznamu cvikov: npm run seed
import fs from 'node:fs'
import { parseExercises } from '../src/data/parse.js'
const q = s => `'${String(s).replaceAll("'", "''")}'`
const ex = parseExercises(fs.readFileSync('src/data/exercises.txt', 'utf8'))
const mus = [...fs.readFileSync('src/data/muscles.ts', 'utf8').matchAll(/\['(\w\w)', '([^']+)', '(front|back)'\]/g)]
const out = ['-- Vygenerované skriptom scripts/seed-sql.mjs, neupravuj ručne. Dá sa spustiť opakovane.',
  'insert into public.muscle_groups (id, name, side, sort) values', mus.map((m, i) => `  (${q(m[1])}, ${q(m[2])}, ${q(m[3])}, ${i})`).join(',\n') + '\non conflict (id) do update set name = excluded.name, side = excluded.side, sort = excluded.sort;',
  'insert into public.exercises (id, name, equipment, category, measure, sides, increment_kg, technique, mistakes, alternatives) values',
  ex.map(e => `  (${[e.id, e.name, e.equipment, e.category, e.measure].map(q).join(', ')}, ${e.sides}, ${e.increment_kg}, ${q(e.technique)}, ${q(e.mistakes.join('; '))}, ${q(e.alternatives.join(','))})`).join(',\n') + '\non conflict (id) do update set name = excluded.name, equipment = excluded.equipment, category = excluded.category, measure = excluded.measure, sides = excluded.sides, increment_kg = excluded.increment_kg, technique = excluded.technique, mistakes = excluded.mistakes, alternatives = excluded.alternatives, updated_at = now() where exercises.user_id is null;',
  'delete from public.exercise_muscles where user_id is null;',
  'insert into public.exercise_muscles (id, exercise_id, muscle_id, role) values',
  ex.flatMap(e => [...e.primary.map(m => [m, 'primary']), ...e.secondary.map(m => [m, 'secondary'])].map(([m, r]) => `  (${q(e.id + ':' + m)}, ${q(e.id)}, ${q(m)}, ${q(r)})`)).join(',\n') + ';', '']
fs.writeFileSync('supabase/seed.sql', out.join('\n'))
console.log(ex.length, 'cvikov')
