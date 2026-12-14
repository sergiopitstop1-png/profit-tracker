import { age } from './activity.mjs'

// Administrative dates only. Never write these to the activity log.
// The book id fixes the slot even when other accounts leave the list.
export function firstReview(id) {
  let hash = 2166136261
  for (const char of String(id)) hash = Math.imul(hash ^ char.charCodeAt(0),16777619)
  return new Date(Date.UTC(2026,11,15) + ((hash >>> 0) % 30)*86400000).toISOString().slice(0,10)
}

export function schedule(rows, today) {
  const unknown = []
  const due = []
  const next = []
  for (const {id,nome,intestatario,last} of rows) {
    const days = age(last,today)
    const item = {id:String(id),nome,intestatario,last,days}
    if (days === null) {
      item.deadline = firstReview(id)
      unknown.push(item)
    } else {
      item.deadline = new Date(Date.parse(last)+30*86400000).toISOString().slice(0,10)
    }
    if (item.deadline <= today) due.push(item)
    else next.push(item)
  }
  for (const list of [due,next,unknown]) list.sort((a,b)=>a.deadline.localeCompare(b.deadline))
  return {due,unknown,next}
}

export function commands(ids, rows) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 30) return null
  const phones = new Set()
  const grouped = new Map()
  for (const id of ids) {
    const row = rows.find(r => String(r.id) === id)
    if (!row?.nome?.trim() || !row.intestatario?.trim()) return null
    const key = row.intestatario.trim().toLowerCase()
    if (phones.has(key)) return null
    phones.add(key)
    if (!grouped.has(row.nome)) grouped.set(row.nome,{azione:'app',url:row.nome,intestatari:[]})
    grouped.get(row.nome).intestatari.push(row.intestatario)
  }
  return [...grouped.values()]
}
