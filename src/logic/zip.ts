const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const crc = (b: Uint8Array) => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0 }
/** ZIP bez kompresie. JPEG sa už zmenšiť nedá, preto stačí toto a netreba knižnicu. */
export const zip = (files: { name: string; data: Uint8Array; date: Date }[]) => {
  const parts: Uint8Array[] = [], dir: Uint8Array[] = []; let at = 0
  for (const f of files) {
    const n = new TextEncoder().encode(f.name), c = crc(f.data), t = (f.date.getHours() << 11) | (f.date.getMinutes() << 5) | (f.date.getSeconds() >> 1), d = ((Math.max(1980, f.date.getFullYear()) - 1980) << 9) | ((f.date.getMonth() + 1) << 5) | f.date.getDate()
    const h = (dirh: boolean) => { const v = new DataView(new ArrayBuffer(dirh ? 46 : 30)); let o = 0; const u4 = (x: number) => { v.setUint32(o, x, true); o += 4 }, u2 = (x: number) => { v.setUint16(o, x, true); o += 2 }; u4(dirh ? 0x02014b50 : 0x04034b50); if (dirh) u2(20); u2(20); u2(0x800); u2(0); u2(t); u2(d); u4(c); u4(f.data.length); u4(f.data.length); u2(n.length); u2(0); if (dirh) { u2(0); u2(0); u2(0); u4(0); u4(at) } return new Uint8Array(v.buffer) }
    dir.push(h(true), n); const l = h(false); parts.push(l, n, f.data); at += l.length + n.length + f.data.length
  }
  const size = dir.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true)
  return new Blob([...parts, ...dir, new Uint8Array(e.buffer)] as BlobPart[], { type: 'application/zip' })
}
