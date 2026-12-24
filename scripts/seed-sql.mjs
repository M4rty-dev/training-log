// Vyrobí supabase/seed.sql z src/data. Spúšťa sa po každej zmene zoznamu cvikov: npm run seed
// Na server idú iba údaje, na ktoré sa odkazujú tréningy. Techniku a chyby má appka v sebe.
import fs from 'node:fs'
import { parseExercises } from '../src/data/parse.js'
const ex = parseExercises(fs.readFileSync('src/data/exercises.txt', 'utf8'))
const mus = [...fs.readFileSync('src/data/muscles.ts', 'utf8').matchAll(/\['(\w\w)', '([^']+)', '(front|back)'\]/g)]
fs.writeFileSync('supabase/seed.sql', `-- Vygenerované skriptom scripts/seed-sql.mjs, neupravuj ručne. Dá sa spustiť opakovane.
insert into public.muscle_groups (id, name, side, sort) values ${mus.map((m, i) => `('${m[1]}','${m[2]}','${m[3]}',${i})`).join(',')}
on conflict (id) do update set name = excluded.name, side = excluded.side, sort = excluded.sort;
create temporary table s as select string_to_array(l, '|') f from string_to_table($t$${ex.map(e => [e.id, e.name, e.equipment, e.category, e.measure, e.sides, e.increment_kg, e.primary.join(','), e.secondary.join(',')].join('|')).join('\n')}$t$, E'\\n') l;
insert into public.exercises (id, name, equipment, category, measure, sides, increment_kg) select f[1], f[2], f[3], f[4], f[5], f[6]::smallint, f[7]::numeric from s
on conflict (id) do update set name = excluded.name, equipment = excluded.equipment, category = excluded.category, measure = excluded.measure, sides = excluded.sides, increment_kg = excluded.increment_kg where exercises.user_id is null;
delete from public.exercise_muscles where user_id is null;
insert into public.exercise_muscles (id, exercise_id, muscle_id, role) select f[1] || ':' || m, f[1], m, 'primary' from s, string_to_table(f[8], ',') m where m <> ''
union all select f[1] || ':' || m, f[1], m, 'secondary' from s, string_to_table(f[9], ',') m where m <> '';
drop table s;
`)
console.log(ex.length, 'cvikov')
