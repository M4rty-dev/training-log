/** Malý čítač formátu FIT: iba správy, ktoré appka potrebuje. Overený proti oficiálnemu Garmin SDK v testoch. */
const EPOCH = 631_065_600 /* FIT čas sa počíta od 31. 12. 1989 */
type Val = number | number[] | null
export interface FitMsg { num: number; f: Record<number, Val> }
const TYPES: Record<number, [number, (d: DataView, o: number, le: boolean) => number, number]> = {
  0: [1, (d, o) => d.getUint8(o), 0xff], 1: [1, (d, o) => d.getInt8(o), 0x7f], 2: [1, (d, o) => d.getUint8(o), 0xff], 3: [2, (d, o, l) => d.getInt16(o, l), 0x7fff], 4: [2, (d, o, l) => d.getUint16(o, l), 0xffff], 5: [4, (d, o, l) => d.getInt32(o, l), 0x7fffffff], 6: [4, (d, o, l) => d.getUint32(o, l), 0xffffffff],
  8: [4, (d, o, l) => d.getFloat32(o, l), NaN], 9: [8, (d, o, l) => d.getFloat64(o, l), NaN], 10: [1, (d, o) => d.getUint8(o), 0], 11: [2, (d, o, l) => d.getUint16(o, l), 0], 12: [4, (d, o, l) => d.getUint32(o, l), 0], 13: [1, (d, o) => d.getUint8(o), 0xff],
}
export const readFit = (buf: ArrayBuffer, want = new Set([18, 20, 23, 34, 216])): FitMsg[] => {
  const d = new DataView(buf), out: FitMsg[] = []; let base = 0
  const bad = () => new Error('Súbor FIT je poškodený.')
  while (base + 12 <= d.byteLength) {
    const head = d.getUint8(base), size = d.getUint32(base + 4, true), end = base + head + size; if (head < 12 || String.fromCharCode(...new Uint8Array(buf, base + 8, 4)) !== '.FIT' || end > d.byteLength) { if (out.length) break; throw bad() }
    const defs = new Map<number, { num: number; le: boolean; fields: [number, number, number][]; dev: number }>(); let o = base + head, ts = 0
    while (o < end) {
      const h = d.getUint8(o++), short = !!(h & 0x80), local = short ? (h >> 5) & 3 : h & 15
      if (!short && h & 0x40) { const le = d.getUint8(o + 1) === 0, num = d.getUint16(o + 2, le), n = d.getUint8(o + 4); o += 5; const fields: [number, number, number][] = []; for (let i = 0; i < n; i++, o += 3) fields.push([d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2) & 31]); let dev = 0; if (h & 0x20) { const k = d.getUint8(o++); for (let i = 0; i < k; i++, o += 3) dev += d.getUint8(o + 1) } defs.set(local, { num, le, fields, dev }); continue }
      const def = defs.get(local); if (!def) throw bad(); const f: Record<number, Val> = {}
      for (const [id, len, type] of def.fields) { const t = TYPES[type]; if (o + len > end) throw bad(); if (t && len >= t[0]) { const v = Array.from({ length: Math.floor(len / t[0]) }, (_, i) => t[1](d, o + i * t[0], def.le)).map(x => Number.isNaN(x) || x === t[2] ? null : x); f[id] = v.length === 1 ? v[0] : v.filter((x): x is number => x !== null) } o += len }
      o += def.dev
      if (short) { const off = h & 31; ts = (ts & ~31) + off + (off < (ts & 31) ? 32 : 0); f[253] = ts } else if (typeof f[253] === 'number') ts = f[253]
      if (want.has(def.num)) out.push({ num: def.num, f })
    }
    base = end + 2
  }
  if (!out.length) throw bad(); return out
}
export const fitTime = (v: Val) => typeof v === 'number' && v > 0 ? new Date((v + EPOCH) * 1000) : null
