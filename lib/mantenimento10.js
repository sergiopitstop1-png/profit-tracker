// ════════════════════════════════════════════════════════════════════
// MANTENIMENTO 10 SLOT AL GIORNO (27/12/2026, richiesta di Sergio) · logica pura, senza React né database.
// Niente più mantenimento sport: ogni giorno 10 conti fanno una slot, partendo da quelli fermi da più tempo.
// Qualsiasi giocata registrata (sport o casinò) azzera il conteggio del conto.
// I conti delle profilazioni mirate li gestisce Sergio a mano: non entrano nei 10.
// ════════════════════════════════════════════════════════════════════
export const SLOT_AL_GIORNO = 10
export const GIORNI_FERMO = 60

const hash = (t) => { let h = 2166136261; const s = String(t); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0 }
const giorni = (da, a) => Math.round((Date.parse(a) - Date.parse(da)) / 86400000)
const domenica = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay() === 0

// movimenti = [{ id, data }] → Map id → { prima: ultima data PRIMA di oggi, oggi: true se mosso oggi }
export function mappaMovimenti(movimenti, oggi) {
  const m = new Map()
  for (const x of movimenti || []) {
    const id = String(x?.id ?? ''), data = String(x?.data || '').slice(0, 10)
    if (!id || !data || data > oggi) continue
    const r = m.get(id) || { prima: '', oggi: false }
    if (data === oggi) r.oggi = true
    else if (data > r.prima) r.prima = data
    m.set(id, r)
  }
  return m
}

// books: conti · escludi(book) → true se non entra nel giro · senzaSlot(book) → true se il book non ha slot
// L'ordine guarda solo i movimenti fino a ieri, quindi i 10 di oggi non cambiano man mano che li segni fatti.
export function pianoMantenimento({ books, movimenti, mirateIds = new Set(), oggi, escludi = () => false, senzaSlot = () => false, quanti = SLOT_AL_GIORNO }) {
  const mov = mappaMovimenti(movimenti, oggi)
  const giro = [], aParte = [], mirateFerme = []
  for (const book of books || []) {
    if (escludi(book)) continue
    const r = mov.get(String(book.id)) || { prima: '', oggi: false }
    const fermoDa = r.oggi ? 0 : r.prima ? giorni(r.prima, oggi) : null   // null = mai registrato
    const voce = { book, ultimo: r.prima, fattoOggi: r.oggi, fermoDa }
    const fermo = !r.oggi && (fermoDa === null || fermoDa > GIORNI_FERMO)
    if (mirateIds.has(String(book.id))) { if (fermo) mirateFerme.push(voce) }
    else if (senzaSlot(book)) { if (fermo) aParte.push(voce) }
    else giro.push(voce)
  }
  const ordina = (a, b) => a.ultimo.localeCompare(b.ultimo) || hash(a.book.id) - hash(b.book.id)
  // la domenica niente Bet365
  const candidati = domenica(oggi) ? giro.filter(v => !/bet\s*365/i.test(v.book.nome || '')) : giro
  return {
    oggi: [...candidati].sort(ordina).slice(0, quanti),
    totale: giro.length,
    fermi: giro.filter(v => !v.fattoOggi && (v.fermoDa === null || v.fermoDa > GIORNI_FERMO)).length,
    aParte: aParte.sort(ordina),
    mirateFerme: mirateFerme.sort(ordina),
  }
}
