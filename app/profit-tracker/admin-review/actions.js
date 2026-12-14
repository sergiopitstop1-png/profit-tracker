'use server'

import { createClient } from '../../../lib/supabase-server'
import { age, romeDay } from './activity.mjs'

export async function submitReview(id, action, date, note) {
  const db = await createClient()
  const {data: {user}} = await db.auth.getUser()
  if (!user || typeof id !== 'string') return 'Sessione scaduta.'
  const {data: book} = await db.from('books').select('id,nome,intestatario')
    .eq('user_id', user.id).eq('id', id).single()
  if (!book) return 'Conto non disponibile.'
  if (action === 'app' && book.nome && book.intestatario) {
    const {error} = await db.from('comandi_telefoni').insert({
      azione: 'app', url: book.nome, intestatari: [book.intestatario]
    })
    return error ? 'Invio non riuscito.' : 'Comando in coda. Apertura sul telefono da verificare.'
  }
  if (action !== 'review' || typeof note !== 'string' || note.length > 300 ||
      typeof date !== 'string' || (date && age(date, romeDay()) === null)) return 'Dati non validi.'
  const {error} = await db.from('admin_reviews').insert({
    book_id: String(book.id), activity_date: date || null, note: note.trim()
  })
  return error ? 'Verifica non salvata. Controlla i permessi.' : 'Verifica salvata.'
}
