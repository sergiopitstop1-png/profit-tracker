'use server'
import { createClient } from '../../../lib/supabase-server'
import { readSchedule } from './readSchedule'
import { commands, resolveSites, destination } from './schedule.mjs'

export async function openPhones(ids, group, mode) {
  const db = await createClient()
  const {data:{user}} = await db.auth.getUser()
  if (!user || !['due','unknown'].includes(group)) return 'Sessione o elenco non valido.'
  const current = await readSchedule()
  if (!current || !Array.isArray(ids) || !ids.length || ids.length>30) return 'Elenco non disponibile.'
  const rows = await resolveSites(db,ids,[...current.due,...current.next])
  const valid = rows.filter(r=>current[group].some(x=>x.id===r.id))
  const missing = valid.filter(r=>!destination(r.nome,r.host))
  if (missing.length) return 'Invio sospeso. Manca il sito Chrome per '+[...new Set(missing.map(r=>r.nome))].join(', ')
  const batch = commands(ids,valid)
  if (!batch) return 'Elenco cambiato o telefono duplicato. Aggiorna e seleziona di nuovo.'
  const {data,error} = await db.from('comandi_telefoni').insert(batch).select('id,intestatari')
  if (mode !== undefined) return error || !data?.length ? 'Invio non confermato. Controlla i telefoni prima di riprovare.' : data
  return error ? 'Invio non riuscito.' : 'In coda per ' + ids.length + ' telefoni. Controlla l’apertura sui dispositivi.'
}
