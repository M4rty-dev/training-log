import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { CLOUD, VERSION } from '../config'
import { sb } from '../db/cloud'
import { SYNCED, db, getMeta, setMeta } from '../db/db'
import { useGarmin } from '../db/garmin'
import { plural } from '../logic/format'
import { useSync } from '../ui/hooks'
import { Page, Row, Skel } from '../ui/kit'

const mb = (n?: number) => n === undefined ? 'nezistené' : n >= 1e9 ? `${(n / 1e9).toFixed(1).replace('.', ',')} GB` : `${(n / 1e6).toFixed(1).replace('.', ',')} MB`, when = (v?: number | string | null) => v ? new Date(v).toLocaleString('sk-SK', { dateStyle: 'medium', timeStyle: 'short' }) : 'nikdy'
export const Diag = () => {
  const sync = useSync(), g = useGarmin(), [use, setUse] = useState<StorageEstimate>(), [ping, setPing] = useState<string>(''), [srv, setSrv] = useState<{ db_bytes: number; photo_bytes: number; photo_count: number; rows: number } | null>(null)
  const d = useLiveQuery(async () => ({ rows: Object.fromEntries(await Promise.all(SYNCED.map(async t => [t, await db[t].count()]))), wait: (await Promise.all(SYNCED.map(t => db[t].where('dirty').equals(1).count()))).reduce((a, b) => a + b, 0), synced: await getMeta<number>('synced'), backup: await getMeta<number>('backup'), errs: (await getMeta<{ at: number; msg: string }[]>('errors')) ?? [] }))
  useEffect(() => { void navigator.storage?.estimate?.().then(setUse); if (sb) { const t = performance.now(); void sb.rpc('my_usage').then(({ data, error }) => { setPing(error ? 'neodpovedá' : `odpovedá za ${Math.round(performance.now() - t)} ms`); if (data) setSrv(data as typeof srv) }) } }, []); if (!d) return <Skel back />
  return <Page title="Diagnostika" backTo="nastavenia"><div className="group mb-8"><Row title="Verzia" right={<span className="num">{VERSION}</span>} /><Row title="Databáza na serveri" right={<span>{CLOUD ? ping || 'zisťujem…' : 'nie je zapnutá'}</span>} /><Row title="Synchronizácia" sub={`Naposledy ${when(d.synced)}`} right={<span>{{ off: 'vypnutá', idle: 'v poriadku', busy: 'beží', offline: 'bez internetu', error: 'chyba' }[sync]}</span>} /><Row title="Čaká na odoslanie" right={<span className="num">{CLOUD ? d.wait : '–'}</span>} /><Row title="Garmin" sub={g.state?.last_ok ? `Naposledy ${when(g.state.last_ok)}` : undefined} right={<span>{g.state?.connected ? g.state.error ? 'chyba' : 'prepojený' : 'neprepojený'}</span>} /><Row title="Posledná záloha do súboru" right={<span>{when(d.backup)}</span>} /></div>
    <h2 className="mb-3">Miesto</h2><div className="group mb-8"><Row title="V telefóne" sub={use?.quota ? `z dostupných ${mb(use.quota)}` : undefined} right={<span className="num">{mb(use?.usage)}</span>} />{srv && <><Row title="Tvoje riadky na serveri" right={<span className="num">{srv.rows.toLocaleString('sk-SK')}</span>} /><Row title="Celá databáza" sub="Zadarmo je 500 MB" right={<span className="num">{mb(srv.db_bytes)}</span>} /><Row title={`Fotky (${srv.photo_count})`} sub="Zadarmo je 1 GB" right={<span className="num">{mb(srv.photo_bytes)}</span>} /></>}</div>
    <h2 className="mb-3">Záznamy v telefóne</h2><div className="group mb-8">{Object.entries(d.rows as Record<string, number>).filter(([, n]) => n).map(([t, n]) => <div key={t} className="li" style={{ minHeight: 42 }}><span className="flex-1 text-mut">{t}</span><span className="num">{n}</span></div>)}</div>
    <h2 className="mb-2">Chyby</h2>{d.errs.length ? <><div className="list mb-3">{[...d.errs].reverse().map(e => <Row key={e.at} title={<span className="font-normal break-words">{e.msg}</span>} sub={when(e.at)} />)}</div><button className="btn w-full" onClick={() => setMeta('errors', undefined)}>Vymazať {plural(d.errs.length, 'chybu', 'chyby', 'chýb')}</button></> : <p className="text-mut">Žiadna.</p>}<p className="text-mut text-[.92rem] mt-4">Heslá, kľúče, prihlásenie ani fotky sa sem nikdy nezapisujú. AI ani platená služba v appke nie je, takže nič navyše nestojí.</p></Page>
}
