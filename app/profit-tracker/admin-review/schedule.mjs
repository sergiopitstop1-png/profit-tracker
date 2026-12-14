import { age } from './activity.mjs'

export function schedule(rows, today) {
  const unknown = []
  const due = []
  const next = []
  for (const {id,nome,intestatario,last} of rows) {
    const days = age(last,today)
    const item = {id:String(id),nome,intestatario,last,days}
    if (days === null) { unknown.push(item); continue }
    item.deadline = new Date(Date.parse(last)+30*86400000).toISOString().slice(0,10)
    if (days >= 30) due.push(item)
    else next.push(item)
  }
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
