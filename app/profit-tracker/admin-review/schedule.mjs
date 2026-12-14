import { age } from './activity.mjs'

// Administrative dates only. Never write these to the activity log.
// The book id fixes the slot even when other accounts leave the list.
export function firstReview(id) {
  let hash = 2166136261
  for (const char of String(id)) hash = Math.imul(hash ^ char.charCodeAt(0),16777619)
  return new Date(Date.UTC(2026,11,15) + ((hash >>> 0) % 30)*86400000).toISOString().slice(0,10)
}

const start = '2026-12-14'
const shift = (date, n) => new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10)

// Replay closed Rome days. Keep the actual operation dates untouched.
export function schedule(rows, today, history = [], reviews = []) {
  const events = new Map()
  const deadlines = new Map(rows.map(r => [String(r.id), firstReview(r.id)]))
  function record(id, day) {
    id = String(id)
    if (!deadlines.has(id) || age(day,today) === null) return
    if (day < start) {
      const previous = events.get(id)
      if (!previous || day > previous) events.set(id,day)
      return
    }
    if (!byDay.has(day)) byDay.set(day,new Set())
    byDay.get(day).add(id)
  }
  const byDay = new Map()
  for (const {rec,data} of history) {
    if (rec?.manualeProf === true && ['Sport','Casinò / slot'].includes(rec.tipoOp))
      record(rec.bookId,String(data || rec.data || '').slice(0,10))
  }
  for (const review of reviews) record(review.book_id,review.activity_date)
  for (const row of rows) record(row.id,row.last)
  for (const [id,day] of events) deadlines.set(id,shift(day,30))
  let pauses = 0
  // Store deadlines relative to the cumulative pause count. A new
  // operation absorbs prior pauses and starts a fresh 30-day period.
  for (let day=start; day<=today; day=shift(day,1)) {
    const done = byDay.get(day)
    if (done) {
      for (const id of done) deadlines.set(id,shift(day,30-pauses))
    } else if (day < today) {
      const cutoff = shift(day,-pauses)
      for (const deadline of deadlines.values()) {
        if (deadline <= cutoff) { pauses++; break }
      }
    }
  }
  const unknown = []
  const due = []
  const next = []
  for (const {id,nome,intestatario,last} of rows) {
    const days = age(last,today)
    const item = {id:String(id),nome,intestatario,last,days}
    item.deadline = shift(deadlines.get(item.id),pauses)
    if (days === null) unknown.push(item)
    if (item.deadline <= today) due.push(item)
    else next.push(item)
  }
  for (const list of [due,next,unknown]) list.sort((a,b)=>a.deadline.localeCompare(b.deadline))
  return {due,unknown,next,pauses,workedToday:byDay.has(today)}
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
