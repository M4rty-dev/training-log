import { nrm } from './format'
const N: Record<string, number> = { nula: 0, jeden: 1, jedna: 1, jedno: 1, dva: 2, dve: 2, tri: 3, styri: 4, pat: 5, sest: 6, sedem: 7, osem: 8, devat: 9, desat: 10, jedenast: 11, dvanast: 12, trinast: 13, strnast: 14, patnast: 15, sestnast: 16, sedemnast: 17, osemnast: 18, devatnast: 19, dvadsat: 20 }
/** "25 kilogramov, 10 opakovaní, RIR 2". Bez slov sa berie poradie váha, opakovania, RIR. */
export const spoken = (s: string) => {
  const t = nrm(s).replace(/(\d)[.,](\d)/g, '$1.$2').replace(/\b[a-z]+\b/g, w => w in N ? String(N[w]) : w).replace(/(\d+) a pol\b/g, (_, n) => String(+n + .5)), n = '(\\d+(?:\\.\\d+)?)'
  const kg = t.match(new RegExp(n + '\\s*(?:kg|kil)')), rep = t.match(new RegExp(n + '\\s*(?:x\\b|krat|opak)')), rir = t.match(new RegExp('(?:rir|rezerv\\w*)\\s*' + n)), plain = [...t.matchAll(new RegExp(n, 'g'))].map(m => +m[1])
  const r = kg || rep || rir ? { weight_kg: kg ? +kg[1] : null, reps: rep ? +rep[1] : null, rir: rir ? +rir[1] : null } : { weight_kg: plain[0] ?? null, reps: plain[1] ?? null, rir: plain[2] ?? null }
  return { weight_kg: r.weight_kg !== null && r.weight_kg <= 1000 ? r.weight_kg : null, reps: r.reps !== null && r.reps <= 200 ? Math.round(r.reps) : null, rir: r.rir !== null && r.rir <= 10 ? r.rir : null }
}
