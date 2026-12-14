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

const SITO_PRINCIPALE_BOOK = {
  snai: 'https://www.snai.it/',
  sisal: 'https://www.sisal.it/',
  eurobet: 'https://www.eurobet.it/',
  lottomatica: 'https://www.lottomatica.it/',
  planetwin365: 'https://www.planetwin365.it/',
  pokerstars: 'https://www.pokerstars.it/',
  bet365: 'https://www.bet365.it/',
  daznbet: 'https://www.daznbet.it/',
  eplay24: 'https://www.eplay24.it/',
  netbet: 'https://www.netbet.it/',
  quigioco: 'https://www.quigioco.it/',
  giocodigitale: 'https://www.giocodigitale.it/it/games',   // 21/10/2026: prima usava l'ultimo indirizzo visto (mokabingo3.giocodigitale.it)
  betpoint: 'https://www.betpoint.it/',   // 07/12/2026: prima usava l'ultimo indirizzo visto (b2b.betpoint.it → ERR_EMPTY_RESPONSE)
}

export function destination(name, mode='auto') {
  const key = name.toLowerCase().replace(/[^a-z0-9]/g,'')
  if (mode==='chrome' || (mode==='auto' && key==='quigioco')) {
    if (!Object.hasOwn(SITO_PRINCIPALE_BOOK,key)) return null
    return {azione:'apri',url:SITO_PRINCIPALE_BOOK[key]}
  }
  return {azione:'app',url:name}
}

export function commands(ids, rows, mode='auto') {
  if (!['auto','app','chrome'].includes(mode)) return null
  if (!Array.isArray(ids) || !ids.length || ids.length > 30) return null
  const phones = new Set()
  const grouped = new Map()
  for (const id of ids) {
    const row = rows.find(r => String(r.id) === id)
    if (!row?.nome?.trim() || !row.intestatario?.trim()) return null
    const key = row.intestatario.trim().toLowerCase()
    if (phones.has(key)) return null
    phones.add(key)
    const target = destination(row.nome,mode)
    if (!target) return null
    if (!grouped.has(row.nome)) grouped.set(row.nome,{...target,intestatari:[]})
    grouped.get(row.nome).intestatari.push(row.intestatario)
  }
  return [...grouped.values()]
}
