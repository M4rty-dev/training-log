// Spojí migrácie a zoznam cvikov do jedného súboru, ktorý sa dá vložiť do SQL Editora v Supabase: npm run setup-sql
import fs from 'node:fs'
const f = fs.readdirSync('supabase/migrations').filter(x => x.endsWith('.sql')).sort()
fs.writeFileSync('supabase/setup.sql', ['-- Vygenerované. Spúšťa sa raz, na prázdnom projekte. Keď niečo zlyhá, nevykoná sa nič.', 'begin;', ...f.map(x => `-- ${x}\n${fs.readFileSync('supabase/migrations/' + x, 'utf8')}`), fs.readFileSync('supabase/seed.sql', 'utf8'), 'commit;', ''].join('\n'))
