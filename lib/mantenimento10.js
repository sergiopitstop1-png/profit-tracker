// ════════════════════════════════════════════════════════════════════
// MANTENIMENTO 10 SLOT AL GIORNO (27/12/2026, richiesta di Sergio) · logica pura, senza React né database.
// Niente più mantenimento sport: ogni giorno 10 conti fanno una slot, partendo da quelli fermi da più tempo.
// Qualsiasi giocata registrata (sport o casinò) azzera il conteggio del conto.
// I conti delle profilazioni mirate li gestisce Sergio a mano: non entrano nei 10.
// ════════════════════════════════════════════════════════════════════
export const SLOT_AL_GIORNO = 10
export const GIORNI_FERMO = 60
// 28/12/2026 (Sergio): questi book tornano nel giro al massimo una volta ogni tot giorni, per ogni conto
export const INTERVALLI_BOOK = { netwin: 120, codere: 120 }
const intervallo = (book) => INTERVALLI_BOOK[String(book.nome || '').toLowerCase().replace(/[^a-z0-9]/g, '')] || 0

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

// books: conti · escludi(book) → true se non entra nel giro
// L'ordine guarda solo i movimenti fino a ieri, quindi i 10 di oggi non cambiano man mano che li segni fatti.
export function pianoMantenimento({ books, movimenti, mirateIds = new Set(), oggi, escludi = () => false, quanti = SLOT_AL_GIORNO, rinvii = new Map() }) {
  const mov = mappaMovimenti(movimenti, oggi)
  const giro = [], mirateFerme = []
  for (const book of books || []) {
    if (escludi(book)) continue
    const r = mov.get(String(book.id)) || { prima: '', oggi: false }
    const fermoDa = r.oggi ? 0 : r.prima ? giorni(r.prima, oggi) : null   // null = mai registrato
    const voce = { book, ultimo: r.prima, fattoOggi: r.oggi, fermoDa }
    const fermo = !r.oggi && (fermoDa === null || fermoDa > (intervallo(book) || GIORNI_FERMO))
    // 29/12/2026: slot rimandata (o sito offline) → fuori fino alla data. Il giorno stesso del rinvio resta nei 10 (la pagina la nasconde),
    // così non ne entra un'altra al suo posto.
    const rinvio = rinvii.get(String(book.id))
    const rimandato = !!rinvio && rinvio.a > oggi && rinvio.giorno < oggi
    voce.inPausa = !r.oggi && (rimandato || (fermoDa !== null && fermoDa < intervallo(book)))
    if (mirateIds.has(String(book.id))) { if (fermo) mirateFerme.push(voce) }
    else giro.push(voce)
  }
  const ordina = (a, b) => a.ultimo.localeCompare(b.ultimo) || hash(a.book.id) - hash(b.book.id)
  // la domenica niente Bet365
  const candidati = giro.filter(v => !v.inPausa && !(domenica(oggi) && /bet\s*365/i.test(v.book.nome || '')))
  // un cliente al massimo una volta al giorno: se oggi ha già giocato su un altro conto, i suoi restanti aspettano
  const cliente = (b) => String(b.intestatario || '').trim().toLowerCase() || `conto ${b.id}`
  const giaOggi = new Set((books || []).filter(b => mov.get(String(b.id))?.oggi).map(cliente))
  const usati = new Set(), scelti = []
  for (const v of [...candidati].sort(ordina)) {
    if (scelti.length >= quanti) break
    const c = cliente(v.book)
    if (usati.has(c) || (giaOggi.has(c) && !v.fattoOggi)) continue
    usati.add(c); scelti.push(v)
  }

  return {
    oggi: scelti,
    totale: giro.length,
    fermi: giro.filter(v => !v.fattoOggi && (v.fermoDa === null || v.fermoDa > (intervallo(v.book) || GIORNI_FERMO))).length,
    mirateFerme: mirateFerme.sort(ordina),
  }
}
