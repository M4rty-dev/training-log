import type { SportData } from '../db/types'
import { num } from './format'

/** Skratky a názvy z tabule. Poradie rozhoduje: dlhšie a presnejšie názvy sú prvé. */
const MOVES: [RegExp, string][] = [
  [/clean\s*(?:&|and|\+|n)\s*jerks?|\bc\s*&\s*j\b|\bcj\b/, 'clean-and-jerk'], [/power\s*cleans?|\bpc\b/, 'power-clean'], [/power\s*snatch(?:es)?|\bps\b/, 'power-snatch'], [/(?:db|dumbbell)\s*snatch(?:es)?/, 'db-snatch'], [/snatch(?:es)?/, 'snatch'], [/cleans?\b/, 'clean'],
  [/push\s*press(?:es)?/, 'push-press'], [/push\s*jerks?|split\s*jerks?|\bs2oh?\b|shoulder\s*to\s*overhead/, 'push-jerk'], [/(?:shoulder|strict|overhead)\s*press(?:es)?|\bohp\b/, 'ohp'], [/bench(?:\s*press)?/, 'bench-press'], [/thrusters?/, 'thruster'], [/wall\s*balls?(?:\s*shots?)?|\bwbs?\b/, 'wall-ball'],
  [/overhead\s*squats?|\bohs\b/, 'overhead-squat'], [/front\s*squats?|\bfs\b/, 'front-squat'], [/goblet\s*squats?/, 'goblet-squat'], [/back\s*squats?|air\s*squats?|\bsquats?\b|drep/, 'back-squat'], [/romanian\s*deadlifts?|\brdl\b/, 'rdl'], [/sumo\s*deadlifts?/, 'sumo-deadlift'], [/dead\s*lifts?|\bdl\b|mŕtvy\s*ťah/, 'deadlift'], [/lunges?|výpad/, 'lunge'], [/step\s*ups?/, 'step-up'],
  [/bar\s*muscle\s*ups?|muscle\s*ups?|\bbmu\b|\bmu\b/, 'bar-muscle-up'], [/chest\s*to\s*bar(?:\s*pull\s*ups?)?|\bc2b\b|\bctb\b/, 'chest-to-bar'], [/pull\s*ups?|\bpu\b|zhyb/, 'kipping-pull-up'], [/hand\s*stand\s*push\s*ups?|\bhspu\b/, 'handstand-push-up'], [/push\s*ups?|klik/, 'push-up'], [/ring\s*rows?/, 'ring-row'], [/ring\s*dips?|\bdips?\b/, 'dip'], [/toes?\s*to\s*bar|\bt2b\b|\bttb\b/, 'toes-to-bar'], [/knees?\s*(?:raises?|to\s*elbows?)|\bk2e\b/, 'knee-raise'], [/rope\s*climbs?|šplh/, 'rope-climb'],
  [/ghd(?:\s*sit\s*ups?)?/, 'ghd-situp'], [/sit\s*ups?|brušá/, 'sit-up'], [/burpees?|angličák/, 'burpee'], [/box\s*jumps?(?:\s*overs?)?|\bbj\b/, 'box-jump'], [/double\s*unders?|\bdus?\b/, 'double-under'], [/(?:kb|kettlebell|russian|american)\s*swings?|\bkbs?\b/, 'kb-swing'], [/turkish\s*get\s*ups?|\btgu\b/, 'turkish-get-up'], [/farmers?\s*(?:carry|walk)/, 'farmer-carry'], [/sand\s*bag/, 'sandbag-carry'], [/sled/, 'sled-push'],
  [/(?:assault|echo|air)?\s*bike|\bbicykel/, 'assault-bike'], [/ski(?:\s*erg)?/, 'ski-erg'], [/\brow(?:ing|er)?\b|veslo/, 'row-erg'], [/\brun(?:ning)?\b|\bbeh\b/, 'run'],
]
const NAMED = 'fran cindy grace helen murph diane karen annie isabel elizabeth jackie nancy kelly angie barbara chelsea eva mary linda amanda nate dt fight gone bad filthy fifty chad kalsu randy jt the seven'.split(' ').filter(x => x.length > 3 || x === 'dt' || x === 'jt')
export interface Wod { title: string; type?: SportData['wod_type']; minutes?: number; cap?: number; rounds?: number; load?: number; moves: string[]; text: string }

/** Z prepísaného textu vytiahne iba to, čo v ňom naozaj je. Nič nedopĺňa ani neháda. */
export const parseWod = (raw: string): Wod => {
  const text = raw.replace(/\r/g, '').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n'), t = text.toLowerCase().replace(/[‐-–—-]/g, '-'), flat = t.replace(/-(?=[a-z])/g, ' ')
  const n = (r: RegExp) => { const m = r.exec(flat); return m ? Number(m.slice(1).find(x => x)) : undefined }
  const minutes = n(/(?:amrap|emom)\s*:?\s*(\d{1,2})\b|(\d{1,2})\s*(?:min(?:utes?|út)?\.?|'|’)?\s*(?:amrap|emom)/), cap = n(/(?:time\s*cap|\bcap|\btc)\s*:?\s*(\d{1,2})|(\d{1,2})\s*(?:min\.?|'|’)\s*(?:time\s*cap|cap\b)/), rounds = n(/(\d{1,2})\s*(?:rounds?|rds?\b|rft|kôl|kola|kolá)/)
  const type: Wod['type'] = /amrap/.test(flat) ? 'amrap' : /emom|every\s*\d/.test(flat) ? 'emom' : rounds && /for time|rft|na čas|rounds?|rds?\b/.test(flat) ? 'rft' : /for time|na čas|\d+(?:-\d+){2,}/.test(flat) || cap ? 'fortime' : /snatch|clean|jerk/.test(flat) && /\d\s*x\s*\d|\brm\b|\d\s*rm/.test(flat) ? 'oly' : /strength|sila|\d\s*x\s*\d|\d\s*rm/.test(flat) ? 'strength' : undefined
  const loads: number[] = []; for (const m of flat.matchAll(/(\d{1,3}(?:[.,]\d)?)(?:\s*\/\s*\d{1,3}(?:[.,]\d)?)?\s*(kg|kilo|lbs?|#)/g)) { const v = parseFloat(m[1].replace(',', '.')); loads.push(m[2].startsWith('k') ? v : Math.round(v * .4536 * 2) / 2) }
  const moves: string[] = []; for (const l of flat.split('\n')) { let rest = l; const here: [number, string][] = []; for (const [r, id] of MOVES) { const m = r.exec(rest); if (m) { here.push([m.index, id]); rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice(m.index + m[0].length) } } here.sort((a, b) => a[0] - b[0]).forEach(([, id]) => { if (!moves.includes(id)) moves.push(id) }) }
  const lines = text.split('\n'), quoted = /["„“”']([^"„“”'\n]{2,40})["“”']/.exec(text)?.[1], known = NAMED.find(x => new RegExp(`(^|[^a-z])${x}([^a-z]|$)`).test(lines.slice(0, 2).join(' ').toLowerCase())), head = lines.find(l => /^[^\d]{3,30}$/.test(l) && !/amrap|emom|for time|rounds?|wod|time cap|na čas|strength|metcon|warm/i.test(l) && !MOVES.some(([r]) => r.test(l.toLowerCase().replace(/-/g, ' '))))
  const title = quoted ?? (known ? known.length < 3 ? known.toUpperCase() : known[0].toUpperCase() + known.slice(1) : lines.length > 1 && head === lines[0] ? head : '') ?? ''
  return { title: title.trim(), type, minutes, cap, rounds, load: loads.length ? Math.max(...loads) : undefined, moves, text }
}
export const wodFacts = (w: Wod, type: string | undefined, name: (id: string) => string) => [w.title, type, w.minutes && `${w.minutes} min`, w.rounds && `${w.rounds} kôl`, w.cap && `limit ${w.cap} min`, w.load && `${num(w.load)} kg`, ...w.moves.map(name)].filter((x): x is string => !!x)
