import { MUSCLE_NAME, type MuscleId } from '../data/muscles'

/** Vlastná kresba, polovica tela sa zrkadlí. Každá plocha je jeden sval zo zoznamu. */
const BASE = 'M100 8c11 0 17 8 17 20 0 10-5 18-9 22v9c8 5 20 7 30 12 13 6 17 18 18 32 1 14 4 24 6 36 2 16 3 32 1 47-1 9-1 17-4 21-4 4-9 1-9-5 0-14-6-30-9-46-2-13-3-24-5-34-1 14-4 26-4 38 0 14 6 24 7 40 2 28-5 54-9 80 2 20 2 40-3 62-1 8-1 14 3 20 3 5-2 8-9 8-6 0-9-3-9-9 0-12-1-24-3-38-3-20-5-34-6-50-1-14-2-24-2-34h-1z'
const FRONT: [MuscleId, string][] = [
  ['tu', 'M104 60c6 3 14 5 22 8-8 3-15 4-22 3z'], ['cu', 'M102 75c10-3 20-4 29-4 1 5 1 9 0 13-9 1-19 3-29 6z'], ['ch', 'M102 93c10-3 20-5 29-6 2 7 1 14-3 20-7 7-17 9-26 5z'],
  ['df', 'M133 71c7 1 12 5 14 11-1 6-3 11-6 15-5-2-8-6-8-12z'], ['ds', 'M149 83c4 6 5 13 5 21-2 3-4 4-6 4-3-3-4-6-5-9 3-5 5-10 6-16z'],
  ['bi', 'M140 101c4 2 7 5 9 9 2 8 3 17 2 26-2 5-7 6-10 2-3-12-4-25-1-37z'], ['br', 'M153 112c3 8 5 17 5 26l-4 4c0-10-1-20-1-30z'], ['fo', 'M143 143c4 3 8 3 12 0 5 14 7 30 6 45-3 3-6 3-8 0-2-15-7-30-10-45z'],
  ['ab', 'M102 116c5 1 11 1 17-2 1 18 0 36-3 54-4 8-9 14-14 18z'], ['qu', 'M104 198c8-1 17-4 25-9 6 30 3 62-4 92-5 4-11 4-15 0-4-28-6-56-6-83z'],
]
const BACK: [MuscleId, string][] = [
  ['tu', 'M102 56c2 3 4 5 8 7 7 3 14 5 22 8-5 4-11 6-17 7-5-1-9-1-13-1z'], ['tm', 'M102 80c4 0 8 0 12 1 3 4 5 7 7 11-7 12-13 25-19 40z'], ['dr', 'M134 72c7 2 12 7 14 14-2 5-5 8-9 9-5-3-7-8-7-15 0-3 1-6 2-8z'], ['ds', 'M150 86c3 5 4 11 4 18-2 3-4 4-6 4-2-3-4-6-5-10 3-3 5-7 7-12z'],
  ['mb', 'M118 81c4 0 8-1 11-2 1 9 4 15 8 19-1 5-3 9-6 12-7 0-13 2-18 5 2-6 6-12 10-17-1-6-3-12-5-17z'], ['la', 'M131 113c0 12-3 23-6 33-5 7-12 11-20 13-1-9-1-16-1-23 2-7 5-14 8-19 6-3 12-4 19-4z'], ['lb', 'M102 140c1 8 2 15 3 22 4-1 8-3 12-6-1 9-1 17 0 25-5 1-10 2-15 4z'],
  ['tr', 'M142 101c4 3 7 6 10 9 2 9 3 18 2 27-3 4-7 5-11 3-3-13-4-26-1-39z'], ['fo', 'M144 144c4 2 7 2 11-1 5 14 7 30 6 45-3 3-6 3-8 0-2-15-7-29-9-44z'], ['gl', 'M102 189c9-3 18-4 26-5 6 11 7 22 3 33-9 6-19 8-29 6z'],
  ['ha', 'M104 228c9 1 18-1 26-6 3 20 1 41-5 61-5 4-11 4-15 0-4-18-6-37-6-55z'], ['ca', 'M111 294c5-4 10-4 14 0 3 18 1 36-5 52-2 3-5 3-7 0-3-18-4-36-2-52z'],
]
const Side = ({ parts, level, on, sel, label }: { parts: typeof FRONT; level: Partial<Record<MuscleId, number>>; on?: (m: MuscleId) => void; sel?: MuscleId; label: string }) => <svg viewBox="28 0 144 372" className="w-full" role="group" aria-label={label}>
  {['', 'matrix(-1 0 0 1 200 0)'].map((t, k) => <g key={k} transform={t || undefined}><path d={BASE} fill="var(--s2)" stroke="var(--s2)" strokeWidth=".6" />{parts.map(([m, d]) => { const v = Math.min(1, level[m] ?? 0); return <path key={m} d={d} fill={v > 0 ? `color-mix(in srgb, var(--data) ${Math.round(22 + v * 78)}%, var(--s2))` : 'var(--s3)'} stroke={sel === m ? 'var(--ink)' : 'var(--s1)'} strokeWidth={sel === m ? 2 : 1} style={on ? { cursor: 'pointer' } : undefined} onClick={on && (() => on(m))} {...(on && !k ? { role: 'button', tabIndex: 0, 'aria-label': MUSCLE_NAME[m], onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter') on(m) } } : { 'aria-hidden': true })} /> })}</g>)}
</svg>
/** level: 0 = nič, 1 = najviac */
export const BodyMap = (p: { level: Partial<Record<MuscleId, number>>; on?: (m: MuscleId) => void; sel?: MuscleId }) => <div className="grid grid-cols-2 gap-3 mx-auto" style={{ maxWidth: 380 }}><Side {...p} parts={FRONT} label="Predná strana tela" /><Side {...p} parts={BACK} label="Zadná strana tela" /></div>

/** Malá mapa na kartu: hlavné svaly sýto, pomocné slabšie. */
export const MiniBody = ({ main, help = [], width = 88 }: { main: MuscleId[]; help?: MuscleId[]; width?: number }) => { const level = { ...Object.fromEntries(help.map(m => [m, .28])), ...Object.fromEntries(main.map(m => [m, 1])) }; return <div className="grid grid-cols-2 gap-1 flex-none" style={{ width }} aria-hidden><Side level={level} parts={FRONT} label="" /><Side level={level} parts={BACK} label="" /></div> }
const ZOOM: Partial<Record<MuscleId, string>> = { qu: '58 180 84 84', ha: '58 210 84 84', gl: '62 160 76 76', ca: '58 280 84 84', ab: '62 104 76 76', fo: '28 120 84 84', lb: '64 112 72 72' }
/** Výrez tela pri svale, ktorý cvik trénuje */
export const MuscleThumb = ({ main, size = 50 }: { main: MuscleId[]; size?: number }) => { const m = main[0], back = m && !FRONT.some(p => p[0] === m), parts = back ? BACK : FRONT; return <svg width={size} height={size} viewBox={(m && ZOOM[m]) ?? '48 44 104 104'} className="flex-none rounded-full bg-s1" aria-hidden>{['', 'matrix(-1 0 0 1 200 0)'].map((t, k) => <g key={k} transform={t || undefined}><path d={BASE} fill="var(--s2)" />{parts.map(([id, d], i) => <path key={i} d={d} fill={main.includes(id) ? 'var(--data)' : 'var(--s3)'} stroke="var(--s1)" />)}</g>)}</svg> }
