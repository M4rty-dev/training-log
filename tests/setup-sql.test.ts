import fs from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { expect, it } from 'vitest'

it('setup.sql pre Supabase prejde na prázdnom projekte a zodpovedá migráciám', async () => {
  const sql = fs.readFileSync('supabase/setup.sql', 'utf8'); for (const f of fs.readdirSync('supabase/migrations')) expect(sql, 'spusti npm run setup-sql').toContain(fs.readFileSync('supabase/migrations/' + f, 'utf8')); expect(sql).toContain(fs.readFileSync('supabase/seed.sql', 'utf8'))
  const pg = new PGlite(); await pg.exec(fs.readFileSync('stack/bootstrap.sql', 'utf8')); await pg.exec(sql); expect((await pg.query('select (select count(*)::int from public.exercises) e, (select count(*)::int from storage.buckets) b')).rows).toEqual([{ e: 132, b: 1 }])
  await expect(pg.exec(sql), 'druhé spustenie nič nepokazí').rejects.toThrow(); await pg.exec('rollback'); expect((await pg.query('select count(*)::int e from public.exercises')).rows).toEqual([{ e: 132 }])
}, 60_000)
