'use server'
import { createClient } from '../../../lib/supabase-server'
import { readSchedule } from './readSchedule'
import { commands } from './schedule.mjs'

export async function openPhones(ids, group, mode) {
  const db = await createClient()
  const {data:{user}} = await db.auth.getUser()
  if (!user || !['due','unknown'].includes(group)) return 'Sessione o elenco non valido.'
  const current = await readSchedule()
  const batch = current && commands(ids,current[group],mode)
  if (!batch) return 'Elenco cambiato o telefono duplicato. Aggiorna e seleziona di nuovo.'
  const {data,error} = await db.from('comandi_telefoni').insert(batch).select('id,intestatari')
  if (mode !== undefined) return error || !data?.length ? 'Invio non confermato. Controlla i telefoni prima di riprovare.' : data
  return error ? 'Invio non riuscito.' : 'In coda per ' + ids.length + ' telefoni. Controlla l’apertura sui dispositivi.'
}
