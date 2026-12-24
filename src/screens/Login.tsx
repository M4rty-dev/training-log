import { useState } from 'react'
import { sb, sync } from '../db/cloud'

/** Registrácia tu zámerne nie je. Účet sa vytvára v Supabase, takže sa nikto cudzí neprihlási. */
export const Login = () => {
  const [mail, setMail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); const { error } = await sb!.auth.signInWithPassword({ email: mail.trim(), password: pw }); setBusy(false); if (error) setErr(error.status === 400 ? 'E-mail alebo heslo nesedí.' : error.status === 429 ? 'Priveľa pokusov. Skús to o pár minút.' : 'Prihlásenie sa nepodarilo. Skontroluj internet.'); else void sync() }
  return <main className="min-h-dvh grid items-center px-6"><form className="w-full max-w-[400px] mx-auto" onSubmit={submit}><h1 className="mb-6">Tréning</h1><label className="block mb-3">E-mail<input className="field mt-1" type="email" autoComplete="username" required value={mail} onChange={e => setMail(e.target.value)} /></label><label className="block mb-4">Heslo<input className="field mt-1" type="password" autoComplete="current-password" required value={pw} onChange={e => setPw(e.target.value)} /></label>{err && <p role="alert" className="text-bad font-semibold">{err}</p>}<button className="btn btn-p w-full" disabled={busy}>{busy ? 'Prihlasujem…' : 'Prihlásiť sa'}</button></form></main>
}
