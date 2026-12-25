import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vitest/config'

/** Prehliadač smie načítať kód iba z adresy appky a dáta iba z tvojho Supabase. Cudzí skript by sa nespustil. */
const csp = () => { let url = ''; return { name: 'csp', apply: 'build' as const, configResolved(c: { env: Record<string, string> }) { url = c.env.VITE_SUPABASE_URL ? new URL(c.env.VITE_SUPABASE_URL).origin : '' }, transformIndexHtml: () => process.env.NO_CSP ? [] : [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' ${url}; object-src 'none'; base-uri 'none'; form-action 'none'` }, injectTo: 'head-prepend' as const }] } }
/** Doplní do service workera zoznam súborov a číslo zostavenia. Appka tak funguje bez signálu hneď po prvom otvorení. */
const offline = () => { let out = ''; return { name: 'offline', apply: 'build' as const, configResolved(c: { root: string; build: { outDir: string } }) { out = path.resolve(c.root, c.build.outDir) }, closeBundle() { const files = fs.readdirSync(path.join(out, 'assets')).filter(f => !f.includes('vietnamese')).map(f => './assets/' + f).sort(), f = path.join(out, 'sw.js'), s = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, s.replace("'__FILES__'", files.map(x => `'${x}'`).join(', ')).replace('__BUILD__', createHash('sha256').update(files.join() + fs.readFileSync(path.join(out, 'index.html'), 'utf8')).digest('hex').slice(0, 10))) } } }
export default defineConfig({ base: './', plugins: [react(), tailwind(), csp(), offline()], build: { target: 'es2022', chunkSizeWarningLimit: 900 }, test: { setupFiles: ['tests/setup.ts'], include: ['tests/**/*.test.ts'] } })
