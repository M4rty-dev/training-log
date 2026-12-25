import { sb } from './cloud'
import { alive, db, patch, put, remove, uid } from './db'
import type { Pose } from './types'

const MAX = 1600
/** Prekreslenie cez canvas obrázok zmenší a zahodí všetky metadáta vrátane GPS a typu telefónu. */
export const clean = async (src: Blob): Promise<{ blob: Blob; width: number; height: number }> => {
  if (src.size > 40e6) throw new Error('Fotka je príliš veľká.'); let bmp: ImageBitmap; try { bmp = await createImageBitmap(src, { imageOrientation: 'from-image' }) } catch { throw new Error('Toto nie je obrázok, ktorý sa dá otvoriť.') }
  const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height)), width = Math.max(1, Math.round(bmp.width * k)), height = Math.max(1, Math.round(bmp.height * k)), c = document.createElement('canvas'); c.width = width; c.height = height; c.getContext('2d')!.drawImage(bmp, 0, 0, width, height); bmp.close()
  for (const q of [.86, .75, .6]) { const blob = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', q)); if (blob && blob.size <= 2.9e6) return { blob, width, height } } throw new Error('Fotku sa nepodarilo zmenšiť.')
}
export const addPhoto = async (src: Blob, pose: Pose, taken_on: string, weight_kg: number | null) => { const { blob, width, height } = await clean(src), id = uid(); if (pose === 'profile') for (const p of alive(await db.photos.toArray()).filter(x => x.pose === 'profile')) await dropPhoto(p.id); await db.photo_files.put({ id, blob }); await put('photos', { id, pose, taken_on, weight_kg, width, height, bytes: blob.size, note: '', uploaded: false }); void syncPhotos(); return id }
/** Fotka tabule patrí k tréningu: v poznámke má wod:<id>. Medzi progresovými fotkami sa neukazuje. */
export const addBoard = async (src: Blob, session: string, day: string) => { await dropBoard(session); const id = await addPhoto(src, 'custom', day, null); await patch('photos', id, { note: 'wod:' + session }); void syncPhotos() }
export const boardOf = async (session: string) => alive(await db.photos.toArray()).find(p => p.note === 'wod:' + session)
export const dropBoard = async (session: string) => { const p = await boardOf(session); if (p) await dropPhoto(p.id) }
export const dropPhoto = async (id: string) => { await db.photo_files.delete(id); await remove('photos', id); void syncPhotos() }
const me = async () => (await sb?.auth.getSession())?.data.session?.user.id
let busy = false
/** Nahrá nové a zmaže odstránené. Súbor ide do priečinka s id používateľa, kam iný nemá prístup. */
export const syncPhotos = async () => {
  const u = await me(); if (!sb || !u || busy || !navigator.onLine) return; busy = true
  try { for (const p of await db.photos.toArray()) { const path = `${u}/${p.id}.jpg`; if (p.deleted && p.uploaded) { const { error } = await sb.storage.from('photos').remove([path]); if (!error) await patch('photos', p.id, { uploaded: false }) } else if (!p.deleted && !p.uploaded) { const f = await db.photo_files.get(p.id); if (f) { const { error } = await sb.storage.from('photos').upload(path, f.blob, { contentType: 'image/jpeg', upsert: true }); if (!error) await patch('photos', p.id, { uploaded: true }) } } } } finally { busy = false }
}
/** Obrázok z telefónu, alebo cez odkaz platný minútu. Do verejnej pamäte prehliadača sa nedostane. */
export const photoBlob = async (id: string): Promise<Blob | null> => { const f = await db.photo_files.get(id); if (f) return f.blob; const u = await me(); if (!sb || !u) return null; const { data } = await sb.storage.from('photos').createSignedUrl(`${u}/${id}.jpg`, 60); if (!data) return null; try { const r = await fetch(data.signedUrl, { cache: 'no-store' }); if (!r.ok) return null; const blob = await r.blob(); await db.photo_files.put({ id, blob }); return blob } catch { return null } }
/** Pred vymazaním účtu: všetky súbory v mojom priečinku, aj také, o ktorých databáza nevie. */
export const wipePhotos = async () => { const u = await me(); if (!sb || !u) return; for (;;) { const { data, error } = await sb.storage.from('photos').list(u, { limit: 100 }); if (error) throw error; if (!data.length) return; const r = await sb.storage.from('photos').remove(data.map(f => `${u}/${f.name}`)); if (r.error) throw r.error; if (!r.data?.length) return } }
