import { useState } from 'react'
import { sb, sync } from '../db/cloud'
import { Logo } from '../ui/sport'

/** Registrácia tu zámerne nie je. Účet sa vytvára v Supabase, takže sa nikto cudzí neprihlási. */
export const Login = () => {
  const [mail, setMail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); const { error } = await sb!.auth.signInWithPassword({ email: mail.trim(), password: pw }); setBusy(false); if (error) setErr(error.status === 400 ? 'E-mail alebo heslo nesedí.' : error.status === 429 ? 'Priveľa pokusov. Skús to o pár minút.' : 'Prihlásenie sa nepodarilo. Skontroluj internet.'); else void sync() }
  return <main className="min-h-dvh grid content-between px-6 relative overflow-hidden" style={{ paddingTop: 'calc(9vh + var(--top))', paddingBottom: 'calc(24px + max(var(--bot), var(--kb)))', '--tone': 'var(--data)' } as React.CSSProperties}><div className="glow" aria-hidden />
    <div className="relative w-full max-w-[400px] mx-auto"><Logo size={92} /><h1 className="mt-6" style={{ fontSize: 'clamp(2.8rem, 14vw, 3.8rem)', lineHeight: .95 }}>Hybrid Athlete</h1><p className="text-mut text-[1.1rem] mt-4">Sila, CrossFit, schody a zásah. Všetko na jednom mieste.</p></div>
    <form className="relative w-full max-w-[400px] mx-auto mt-10" onSubmit={submit}><label className="block mb-3">E-mail<input className="field mt-1.5" type="email" autoComplete="username" required value={mail} onChange={e => setMail(e.target.value)} /></label><label className="block mb-5">Heslo<input className="field mt-1.5" type="password" autoComplete="current-password" required value={pw} onChange={e => setPw(e.target.value)} /></label>{err && <p role="alert" className="text-bad font-semibold">{err}</p>}<button className="btn btn-p w-full" disabled={busy}>{busy ? 'Prihlasujem…' : 'Prihlásiť sa'}</button></form></main>
}
