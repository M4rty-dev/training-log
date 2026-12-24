export const num = (v: number | null | undefined, d = 2) => v === null || v === undefined ? '' : String(+v.toFixed(d)).replace('.', ',').replace('-', '−')
export const parseNum = (s: string) => { const v = parseFloat(s.replace(',', '.')); return Number.isFinite(v) ? v : null }
export const plural = (n: number, one: string, few: string, many: string) => `${num(n)} ${n === 1 ? one : n > 1 && n < 5 && Number.isInteger(n) ? few : many}`
export const nrm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
/** Celé kilá s medzerou po tisícoch */
export const kg = (v: number) => `${Math.round(v).toLocaleString('sk-SK')} kg`
