/**
 * Adresa projektu a verejný (publishable) kľúč Supabase. Oba sú určené do prehliadača,
 * dáta chráni prihlásenie a RLS pravidlá v databáze. Tajný kľúč (sb_secret_…) sem nikdy nepatrí.
 * Kým sú prázdne, appka ukladá iba do tohto zariadenia.
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? ''
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? ''
export const CLOUD = !!(SUPABASE_URL && SUPABASE_KEY)
export const VERSION = '0.10.0'
