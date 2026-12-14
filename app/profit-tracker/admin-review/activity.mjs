export const romeDay = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(now)

export function age(date, today) {
  if (!date || date > today || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const stamp = Date.parse(date)
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0,10) !== date) return null
  return (Date.parse(today) - stamp) / 86400000
}

export function band(days) {
  return days === null ? 'Senza data' : days >= 30 ? '30+' :
    days >= 25 ? '25–29' : days >= 20 ? '20–24' : '0–19'
}

export function summarize(books, history, reviews, today) {
  const rows = new Map(books.filter(b =>
    !['PROP', 'PUNTI E MONETE'].includes(String(b.nome).trim().replace(/\s+/g,' ').toUpperCase())
  ).map(b => [String(b.id), {...b, log: [], last: null, candidate: null}]))
  for (const {rec, data} of history) {
    const row = rows.get(String(rec?.bookId))
    const date = String(data || rec?.data || '').slice(0,10)
    if (!row || age(date, today) === null || rec.manualeProf !== true ||
        !['Sport', 'Casinò / slot'].includes(rec.tipoOp)) continue
    if (!row.candidate || date > row.candidate) row.last = row.candidate = date
  }
  for (const entry of reviews) {
    const row = rows.get(String(entry.book_id))
    if (!row) continue
    row.log.push(entry)
    const d = entry.activity_date
    if (age(d, today) !== null && (!row.last || d > row.last)) row.last = d
  }
  return Array.from(rows.values(), row => ({...row, days: age(row.last, today)}))
    .sort((a,b) => (b.days ?? -1) - (a.days ?? -1))
}
