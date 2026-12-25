import { useState } from 'react'
import { applyFiles, type FileImport } from '../db/importer'
import { fmtDate } from '../logic/dates'
import { plural } from '../logic/format'
import { EXTRA } from '../logic/import'
import { Row, Sheet, toast } from './kit'
import { SPORT } from './sport'

/** Čo je v súbore, ešte pred uložením. */
export const ImportSheet = ({ r, onClose }: { r: FileImport; onClose: () => void }) => { const n = r.activities.length + r.sessions.length, [busy, setBusy] = useState(false); return <Sheet title="Čo je v súboroch" onClose={onClose} foot={<button className="btn btn-p w-full" disabled={!n || busy} onClick={async () => { setBusy(true); try { toast(`Pridané: ${plural(await applyFiles(r), 'záznam', 'záznamy', 'záznamov')}`); onClose() } catch { toast('Uloženie sa nepodarilo.'); setBusy(false) } }}>{n ? `Pridať ${plural(n, 'záznam', 'záznamy', 'záznamov')}` : 'Nič nové'}</button>}>
  <div className="list mb-4">{r.activities.length > 0 && <Row title={plural(r.activities.length, 'nová aktivita', 'nové aktivity', 'nových aktivít')} sub={r.activities.slice(0, 3).map(a => `${a.name || SPORT[a.sport]} ${fmtDate(a.started_at)}`).join(', ') + (r.activities.length > 3 ? ' a ďalšie' : '')} />}{r.sessions.length > 0 && <Row title={`${plural(r.sessions.length, 'tréning', 'tréningy', 'tréningov')} z ${r.app}`} sub={`od ${fmtDate(r.sessions.reduce((a, s) => s.started_at < a ? s.started_at : a, r.sessions[0].started_at))}, ${plural(r.sessions.reduce((a, s) => a + s.items.reduce((b, i) => b + i.sets.length, 0), 0), 'séria', 'série', 'sérií')}`} />}{r.dupes > 0 && <Row title={`${plural(r.dupes, 'záznam už máš', 'záznamy už máš', 'záznamov už máš')}`} sub="Preskočia sa" />}{!n && !r.dupes && <Row title="Nič sa nedá pridať" />}</div>
  {r.sessions.some(s => s.open) && <p className="text-mut">V {r.app} si pri niektorých zabudol stlačiť koniec ({r.sessions.filter(s => s.open).length}). Dĺžka sa im neráta.</p>}{r.bad.length > 0 && <div className="card mb-4"><p className="font-semibold">Preskočené, zjavný preklep</p><p className="text-mut">{r.bad.slice(0, 6).join('; ')}</p></div>}
  {r.missing.length > 0 && <div className="card mb-4"><p className="font-semibold">Nové cviky ({r.missing.length})</p><p className="text-mut">{r.missing.slice(0, 12).join(', ')}{r.missing.length > 12 ? '…' : ''}. Pribudnú medzi tvoje cviky.{r.missing.some(n => !EXTRA[n.toLowerCase().trim()]) && ` Svaly doplň sám pri: ${r.missing.filter(n => !EXTRA[n.toLowerCase().trim()]).slice(0, 8).join(', ')}.`}</p></div>}{r.errors.map(e => <p key={e} className="text-bad">{e}</p>)}</Sheet> }
