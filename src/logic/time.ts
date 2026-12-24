/** "4:05", "1:02:03", "245" (sekundy) alebo "4,5" nie. Nezmysel vráti null. */
export const parseTime = (s: string) => { const t = s.trim().replace(/[.,]/g, ':'); if (!/^\d{1,3}(:\d{1,2}){0,2}$/.test(t)) return null; const p = t.split(':').map(Number); if (p.slice(1).some(x => x > 59)) return null; return p.reduce((a, x) => a * 60 + x, 0) }
/** Tempo na 100 m pri plávaní */
export const pace100 = (s: number, m: number) => m > 0 ? s / m * 100 : null
export const paceKm = (s: number, m: number) => m > 0 ? s / m * 1000 : null
