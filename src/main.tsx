import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { getMeta, setMeta } from './db/db'
import './styles.css'

/** Posledných 20 chýb pre Diagnostiku. Iba text chyby, nič z obsahu. */
const note = (msg: string) => void getMeta<{ at: number; msg: string }[]>('errors').then(async a => { await setMeta('errors', [...(a ?? []), { at: Date.now(), msg: msg.slice(0, 200) }].slice(-20)) }).catch(() => {})
addEventListener('error', e => note(e.message)); addEventListener('unhandledrejection', e => note(String((e.reason as Error)?.message ?? e.reason)))

/* klávesnica na iPhone prekryje spodok stránky; hárky sa podľa --kb posunú nad ňu */
const vv = window.visualViewport, kb = () => { const h = vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0; document.documentElement.style.setProperty('--kb', (h > 80 ? h : 0) + 'px') }
vv?.addEventListener('resize', kb); vv?.addEventListener('scroll', kb)

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost' && import.meta.env.PROD) navigator.serviceWorker?.register('./sw.js').catch(() => {})
void navigator.storage?.persist?.()
