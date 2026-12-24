let ctx: AudioContext | null = null
/** iPhone pustí zvuk až po dotyku, preto sa odomyká pri odškrtnutí série. */
export const unlock = () => { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume() } catch { /* bez zvuku */ } }
export const beep = () => { try { if (ctx) for (const [f, t] of [[880, 0], [880, .22], [1320, .44]]) { const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(.35, s + .02); g.gain.exponentialRampToValueAtTime(.0001, s + .18); o.connect(g).connect(ctx.destination); o.start(s); o.stop(s + .2) } } catch { /* bez zvuku */ } try { navigator.vibrate?.([120, 80, 120]) } catch { /* iPhone vibrovanie webu nedovolí */ } }
