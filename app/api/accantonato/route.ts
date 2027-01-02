// 02/01/2027 · Il Profit Tracker scrive qui l'accantonato e le spese previste del mese (le "detrazioni" della Cassa disponibile).
// La chiusura di fine mese (funzione chiudi_periodo, a mezzanotte sul server) li legge da dashboard_settings e li salva nel periodo.
// Solo admin: un collaboratore (vip) non deve poter scrivere questi numeri.
// In più, a gennaio 2027, finché non esiste nessun periodo del 2027, salva UNA volta le detrazioni di apertura
// (dashboard_settings.detrazioni_apertura_2027): la chiusura del 31/12/2026 non aveva l'accantonato.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function èAdmin(req: NextRequest) {
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { get(name) { return req.cookies.get(name)?.value }, set() {}, remove() {} },
  })
  // getUser verifica il token con Supabase, non si fida del solo cookie
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false
  const { data: profile } = await supabase.from('user_profiles').select('role').eq('id', user.id).single()
  return profile?.role === 'admin'
}

const r2 = (v: number) => Math.round(v * 100) / 100
const valido = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 10_000_000

export async function POST(req: NextRequest) {
  if (!(await èAdmin(req))) return NextResponse.json({ error: 'Accesso riservato agli admin' }, { status: 403 })
  const body = await req.json().catch(() => ({}))
  if (!valido(body?.accantonato) || !valido(body?.spese_previste)) return NextResponse.json({ error: 'numeri non validi' }, { status: 400 })
  const accantonato = r2(body.accantonato)
  const spese = r2(body.spese_previste)

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const modifiche: Record<string, number | string> = {
    accantonato_corrente: accantonato,
    spese_previste_corrente: spese,
    detrazioni_aggiornate: new Date().toISOString(),
  }

  // Detrazioni di apertura del 2027: una volta sola, a gennaio, prima di qualunque periodo del 2027
  const oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })
  if (oggi.startsWith('2027-01')) {
    const { data: imp } = await sb.from('dashboard_settings').select('detrazioni_apertura_2027').eq('id', 1).maybeSingle()
    if (imp && imp.detrazioni_apertura_2027 == null) {
      const { count } = await sb.from('weekly_snapshots').select('id', { count: 'exact', head: true }).gte('snapshot_date', '2027-01-01')
      if (!count) modifiche.detrazioni_apertura_2027 = r2(accantonato + spese)
    }
  }

  const { error } = await sb.from('dashboard_settings').update(modifiche).eq('id', 1)
  if (error) return NextResponse.json({ error: `${error.message}. Esegui supabase/cassa_libera.sql` }, { status: 500 })
  return NextResponse.json({ ok: true, ...modifiche })
}
