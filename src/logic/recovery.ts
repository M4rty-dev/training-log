import type { Checkin, Session, WatchDay } from '../db/types'
import { isoDay } from './dates'
import { num } from './format'

export interface Signal { bad: boolean; text: string }
export type Level = 'plan' | 'hold' | 'less' | 'rest' | 'pain' | 'unknown'
export interface Verdict { level: Level; signals: Signal[]; title: string; text: string }
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null }

/**
 * Žiadne vymyslené skóre. Vypíšu sa signály, ktoré máš naozaj zapísané alebo namerané, a spočíta sa, koľko je zlých.
 * 0–1 zlý: podľa plánu, 2: ponechať váhy, 3: ubrať, 4 a viac: oddych. Bolesť má vždy prednosť.
 */
export const verdict = (c: Checkin | undefined, w: WatchDay | undefined, past: WatchDay[], recent: Pick<Session, 'started_at' | 'data'>[], fallingLifts: number, now = new Date()): Verdict => {
  const s: Signal[] = [], add = (bad: boolean, text: string) => s.push({ bad, text }), sleep = c?.sleep_h ?? (w?.sleep_s ? w.sleep_s / 3600 : null), rhr = c?.resting_hr ?? w?.resting_hr ?? null, hrv = c?.hrv ?? w?.hrv ?? null
  if (sleep !== null) add(sleep < 7, `Spánok ${num(sleep, 1)} h${sleep < 8 ? ', v tvojom veku sa odporúča 8 až 10' : ''}`)
  if (c?.sleep_q) add(c.sleep_q <= 2, `Kvalita spánku ${c.sleep_q}/5`); if (c?.energy) add(c.energy <= 2, `Energia ${c.energy}/5`); if (c?.soreness) add(c.soreness >= 4, `Únava svalov ${c.soreness}/5`); if (c?.stress) add(c.stress >= 4, `Stres ${c.stress}/5`); if (c?.motivation) add(c.motivation <= 1, `Motivácia ${c.motivation}/5`)
  const base = median(past.map(d => d.resting_hr).filter((x): x is number => x !== null)), hb = median(past.map(d => d.hrv).filter((x): x is number => x !== null)), n = past.filter(d => d.resting_hr !== null).length
  if (rhr !== null && base !== null && n >= 7) add(rhr >= base + 7, `Pokojový tep ${rhr}, bežne máš ${base}`); if (hrv !== null && hb !== null && past.filter(d => d.hrv !== null).length >= 7) add(hrv < hb * .8, `HRV ${hrv} ms, bežne ${hb}`)
  const body = s.length, days = new Set(recent.filter(x => +now - Date.parse(x.started_at) < 4 * 864e5 && isoDay(new Date(x.started_at)) !== isoDay(now)).map(x => isoDay(new Date(x.started_at)))).size, hard = recent.filter(x => (x.data?.rpe ?? 0) >= 9 && +now - Date.parse(x.started_at) < 36 * 36e5).length
  if (days >= 4) add(true, 'Tréning 4 dni po sebe'); if (hard) add(true, 'Za posledný deň a pol veľmi ťažký tréning (RPE 9 a viac)'); if (fallingLifts >= 2) add(true, `Klesá výkon v ${fallingLifts} cvikoch`)
  if (c?.pain.trim()) return { level: 'pain', signals: s, title: 'Najprv bolesť', text: `Zapísal si bolesť: ${c.pain.trim()}. Cez výraznú alebo dlhšiu bolesť netrénuj. Vynechaj, čo ju vyvoláva, a ak neprechádza, povedz to rodičom a lekárovi alebo fyzioterapeutovi.` }
  if (!body) return { level: 'unknown', signals: s, title: 'Ako sa dnes cítiš?', text: 'Bez údajov ti appka nič neporadí. Zaberie to pár ťuknutí.' }
  const bad = s.filter(x => x.bad).length
  return { signals: s, ...(bad >= 4 ? { level: 'rest' as const, title: 'Radšej oddych', text: 'Signálov je veľa naraz. Oddych, prechádzka alebo ľahké plávanie ti dnes dajú viac než ťažký tréning.' } : bad === 3 ? { level: 'less' as const, title: 'Uber', text: 'Menej sérií a väčšia rezerva. Voliteľný tréning vynechaj, namiesto neho môže byť ľahké plávanie.' } : bad === 2 ? { level: 'hold' as const, title: 'Nechaj váhy', text: 'Trénuj, ale dnes nepridávaj. Voliteľný tréning pokojne vynechaj.' } : { level: 'plan' as const, title: 'Podľa plánu', text: 'Nič nehovorí proti dnešnému tréningu.' }) }
}
