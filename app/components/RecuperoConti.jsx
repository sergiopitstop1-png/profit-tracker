"use client";
// ════════════════════════════════════════════════════════════════════
// RECUPERO CONTI LIMITATI
// Convenzione concordata con Sergio (25/09/2026): nella NOTA del book scrivi
//   "limitato bonus"  → si segue il recupero per limitazione bonus/promo della scheda Profiliamo del book
//   "limitato sport"  → si segue il recupero per limitazione sport
// Vale anche per i conti dormienti. Un conto con "chiuso" nella nota è escluso.
// Stato del recupero (passi fatti, tentativi col supporto) in Supabase: tabella recupero_conti.
// Le procedure per ogni book arrivano da ProfitTrackerClient (getRecuperoProtocollo), che ha le schede.
// ════════════════════════════════════════════════════════════════════
import React, { useState, useEffect } from 'react'
import { supabase } from '../profit-tracker/supabaseClient'
import { togliParola, aggiornaNotaBook, annullaAvvisiFlusso } from './noteConti'

export const GIORNI_PRIMO_CONTATTO = 14   // dopo quanti giorni di volume blando contattare il supporto
export const GIORNI_TRA_TENTATIVI = 30    // dopo un "no" del supporto, riprova dopo questi giorni
export const GIORNI_VERIFICA_SPORT = 30   // 27/09/2026: ogni 30 giorni verifica se la limitazione sport è stata tolta
// 27/12/2026 (Sergio) — RECUPERO A MANO: niente coda automatica né tetto. Ogni conto limitato ha un flag nella sezione
// Recuperi; solo i conti col flag ricevono azioni e avvisi, e i 14 giorni contano dal flag.
// Il flag sta in recupero_conti.passi_fatti.flag (data di accensione), così i vecchi attivo_dal automatici non contano.
// Dopo MAX_RIFIUTI no del supporto il flag si spegne da solo e compare un richiamo dopo GIORNI_RICHIAMO.
export const MAX_RIFIUTI = 3
export const GIORNI_RICHIAMO = 90
const GIORNI_ARRETRATI = 14   // operazioni non generate perché l'app era chiusa: si recuperano fino a 14 giorni indietro
// 12/10/2026 (Sergio) — AZZERAMENTO DEL RECUPERO: i conteggi ripartono da questa data (stessa di LUCY_AZZERAMENTO nel client).
// Passi fatti e tentativi col supporto restano salvati: cambiano solo le scadenze (primo contatto, nuovo tentativo, verifica sport).
// Per tornare indietro: rimetti qui una data precedente.
export const AZZERAMENTO_RECUPERO = '2026-10-12'

// 27/09/2026 — PAUSA PROFILAZIONE: impostata da ProfitTrackerClient. I giorni di pausa non contano per i 14 giorni
// prima del contatto col supporto; in pausa "totale" il recupero non genera azioni.
let PAUSA_REC = { giorni: () => 0, totale: () => false }
export function impostaPausaRecupero(p) { PAUSA_REC = { ...PAUSA_REC, ...(p || {}) } }

// 24/10/2026 (Sergio) — se il conto ha già mosso (bet di Lucy o registrate a mano) nella STESSA settimana del recupero,
// il recupero settimanale non si ripropone: meglio farlo su chi non ha mosso il conto da più tempo. Impostato da ProfitTrackerClient.
let MOV_REC = { ultimo: () => null }
export function impostaMovimentiRecupero(m) { MOV_REC = { ...MOV_REC, ...(m || {}) } }
// stessa suddivisione in settimane usata per il giorno del recupero (7 giorni dall'1 gennaio)
const numSettimana = (iso) => { const d = new Date(iso + 'T00:00:00'); return d.getFullYear() * 100 + Math.floor((d - new Date(d.getFullYear(), 0, 1)) / (7 * 86400000)) }
export function haMossoQuestaSettimana(bookId, oggi) {
  let u = null
  try { u = MOV_REC.ultimo(bookId) } catch { u = null }
  return !!u && String(u) <= oggi && numSettimana(String(u).slice(0, 10)) === numSettimana(oggi)
}

const oggiISO = () => new Date().toLocaleDateString('sv-SE')
const diffGiorni = (da, a) => Math.round((new Date(a + 'T00:00:00') - new Date(da + 'T00:00:00')) / 86400000)
const addGiorniISO = (iso, n) => { if (!n) return iso; const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE') }
const dataIt = (iso) => iso ? iso.split('-').reverse().join('/') : ''
const hashStr = (t) => { let h = 2166136261; const s = String(t); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0 }

// Limitazioni lette dalla nota: ['bonus'], ['sport'], ['bonus','sport'] oppure [] (anche se "chiuso")
export function limitazioniDaNota(note) {
  const n = String(note || '').toLowerCase()
  if (!n || n.includes('chiuso')) return []
  const out = []
  if (/limitat[oa]\s+bonus/.test(n)) out.push('bonus')
  if (/limitat[oa]\s+sport/.test(n)) out.push('sport')
  return out
}

// 16/10/2026 (Sergio) — "LIMITATO SPORT NON SCOMMETTE" (o simili: "non può scommettere", "non scommette più"):
// lo sport è bloccato, come col pulsante "non scommette più", ma NON per sempre: dopo 60 giorni compare un avviso
// "riprova a scommettere". Nel frattempo il conto lavora solo sul casinò (azioni sport tolte, mai negli incroci sport).
export const GIORNI_RIPROVA_SPORT = 60
const RE_NON_SCOMMETTE = /\bnon\s+(?:puo\s+|riesce\s+a\s+|vuole\s+)?(?:piu\s+)?scommett/
export function nonScommetteDaNota(note) {
  if (!limitazioniDaNota(note).includes('sport')) return false   // serve "limitato sport" (e niente "chiuso")
  return RE_NON_SCOMMETTE.test(String(note || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''))
}
// Sport bloccato: per sempre (books.sport_bloccato, a mano) oppure per ora (frase "non scommette" nella nota)
export const sportBloccatoBook = (book) => !!book?.sport_bloccato || nonScommetteDaNota(book?.note)
// Toglie dalla nota la frase "non scommette…" (resta il resto, es. "LIMITATO SPORT")
export function togliNonScommette(note) {
  const t = String(note || '').replace(/\\n/g, ' ').replace(/\s+/g, ' ')
  const senza = t.replace(/\bnon\s+(?:può\s+|puo\s+|riesce\s+a\s+|vuole\s+)?(?:più\s+|piu\s+)?scommett\w*(?:\s+(?:più|piu)(?![a-zà-ü]))?/gi, ' ')
  return senza.replace(/^[\s\-–,;:.()]+|[\s\-–,;:.()]+$/g, '').replace(/\s*[-–]\s*[-–]\s*/g, ' - ').replace(/\s+/g, ' ').trim().toUpperCase()
}

// "LIMITATO SPORT - MAX 2 EURO" (anche "massimo 1,5 €", "max. 2€"): puntata massima del conto. null se non c'è (o se non è limitato sport).
// Il recupero sport lavora con bet da 2 €: se il massimo è più basso si scende a quello. Dopo 60 giorni compare l'avviso "prova una bet più alta".
const RE_MAX_EURO = /\b(?:max|massimo)\.?\s*:?\s*(\d+(?:[.,]\d+)?)\s*(?:€|eur)/
export function maxEuroDaNota(note) {
  if (!limitazioniDaNota(note).includes('sport')) return null
  const m = String(note || '').toLowerCase().match(RE_MAX_EURO)
  if (!m) return null
  const v = Number(m[1].replace(',', '.'))
  return Number.isFinite(v) && v > 0 ? v : null
}
// Toglie dalla nota la frase "max X euro" (resta il resto, es. "LIMITATO SPORT")
export function togliMaxEuro(note) {
  const t = String(note || '').replace(/\\n/g, ' ').replace(/\s+/g, ' ')
  return t.replace(/\b(?:max|massimo)\.?\s*:?\s*\d+(?:[.,]\d+)?\s*(?:€|euro|eur)/gi, ' ')
    .replace(/^[\s\-–,;:.()]+|[\s\-–,;:.()]+$/g, '').replace(/\s*[-–]\s*[-–]\s*/g, ' - ').replace(/\s+/g, ' ').trim().toUpperCase()
}
const fmtEuro = (v) => String(Math.round(v * 100) / 100).replace('.', ',')

// Conti in recupero: [{ book, tipo, proto, stato }]
export function contiInRecupero(books, recuperi, getRecuperoProtocollo) {
  const out = []
  for (const book of books || []) {
    for (const tipo of limitazioniDaNota(book.note)) {
      if (tipo === 'sport' && sportBloccatoBook(book)) continue   // sport bloccato (per sempre o "non scommette" in nota): niente recupero sport
      const stato = (recuperi || []).find(r => String(r.book_id) === String(book.id) && r.tipo === tipo) || null
      out.push({ book, tipo, proto: getRecuperoProtocollo(book.nome, tipo), stato })
    }
  }
  return out.sort((a, b) => (a.book.nome || '').localeCompare(b.book.nome || '') || (a.book.intestatario || '').localeCompare(b.book.intestatario || ''))
}

// 28/12/2026 (Sergio): gruppo Lottomatica limitato bonus → non si recupera: si chiude e si riapre dopo 100 giorni
export const GIORNI_RIAPERTURA = 100
export const daChiudereERiaprire = (book, tipo = 'bonus') => tipo === 'bonus' && /lottomatica|goldbet|planetwin/.test(String(book?.nome || '').toLowerCase().replace(/[^a-z0-9]/g, '')) && limitazioniDaNota(book?.note).includes('bonus')
export const riapriDal = (stato) => { const c = stato?.passi_fatti?.chiuso; if (!c) return null; const d = new Date(c + 'T12:00:00'); d.setDate(d.getDate() + GIORNI_RIAPERTURA); return d.toLocaleDateString('sv-SE') }
export function avvisiRiapri(books, recuperi, oggi = oggiISO()) {
  const out = []
  for (const r of recuperi || []) {
    const d = riapriDal(r)
    if (!d || d > oggi) continue
    const book = (books || []).find(b => String(b.id) === String(r.book_id))
    if (!book || !daChiudereERiaprire(book, r.tipo)) continue
    out.push({ chiave: `rec|${book.id}|${r.tipo}|riapri|${r.passi_fatti.chiuso}`, tipo: 'recupero', book_id: book.id, data_prevista: d, titolo: `Riapri il conto (chiuso il ${r.passi_fatti.chiuso.split('-').reverse().join('/')})`, sottotitolo: '🔁 Chiudi e riapri', meta: { flusso: r.tipo, book_id: String(book.id), azione: 'riapri' } })
  }
  return out
}
// conto riaperto: "limitato bonus" esce dalla nota e il conto torna nel mantenimento
export async function segnaRiaperto(book, stato, { setBooks, setRecuperi, setAvvisi }) {
  const oggi = new Date().toLocaleDateString('sv-SE')
  await aggiornaNotaBook(book, togliParola(book.note, 'bonus'), `conto riaperto il ${oggi.split('-').reverse().join('/')}`, setBooks)
  await annullaAvvisiFlusso(book.id, 'bonus', 'conto riaperto', setAvvisi)
  await registraEsitoRecupero(book, 'bonus', stato, 'recuperato')
  if (stato) {
    await supabase.from('recupero_conti').delete().eq('id', stato.id)
    setRecuperi(prev => prev.filter(r => r.id !== stato.id))
  }
}

export const flagDal = (stato) => stato?.passi_fatti?.flag || null
export const recuperoAttivo = (item) => !!flagDal(item?.stato)
// tentativi col supporto da quando il flag è acceso (i precedenti restano nello storico ma non contano più)
export const tentativiDalFlag = (stato) => (stato?.tentativi || []).filter(t => String(t.data) >= (flagDal(stato) || ''))
export const rifiutiDalFlag = (stato) => tentativiDalFlag(stato).filter(t => t.esito === 'no').length
export function statoFlagAcceso(stato, oggi) {
  const passi = { ...(stato?.passi_fatti || {}), flag: oggi }; delete passi.richiamo
  return { passi_fatti: passi, attivo_dal: oggi, in_attesa_manuale: false }
}
export function statoFlagSpento(stato, richiamo = null) {
  const passi = { ...(stato?.passi_fatti || {}) }; delete passi.flag; delete passi.richiamo
  if (richiamo) passi.richiamo = richiamo
  return { passi_fatti: passi, attivo_dal: null, in_attesa_manuale: true }
}
export const dataRichiamo = (oggi) => addGiorniISO(oggi, GIORNI_RICHIAMO)
// quante operazioni a settimana richiede un recupero acceso (le volte al mese diventano quota settimanale)
export function operazioniSettimana(proto) {
  const p = proto?.periodica
  if (!p) return 0
  return p.frequenza === 'settimanale' ? 1 : p.frequenza === 'mensile' ? (p.volte || 1) * 12 / 52 : 0
}

// L'azione di recupero di oggi è SPORT? (solo queste le colloca Lucy negli incroci; Slot/Virtuali/offline sono a mano)
export function recuperoSport(testo) {
  const m = String(testo || '').match(/oggi (Sport|Slot|Virtuali|giochi offline)\s*$/i)
  return m ? /^sport$/i.test(m[1]) : /sport/i.test(String(testo || ''))
}

// Esito finale di un recupero, per il riepilogo per book (tabella recupero_esiti)
export async function registraEsitoRecupero(book, tipo, stato, esito) {
  try {
    await supabase.from('recupero_esiti').insert([{ book_id: String(book.id), nome: book.nome || '', intestatario: book.intestatario || '', tipo, iniziato: stato?.iniziato || null, attivo_dal: stato?.attivo_dal || null, chiuso_il: oggiISO(), esito, tentativi: (stato?.tentativi || []).length }])
  } catch { /* il riepilogo è un di più */ }
}

// Prossimo contatto col supporto: { data, motivo } — i giorni contano da quando il recupero è ATTIVO
export function prossimoContatto(item, oggi = oggiISO()) {
  const inizio00 = flagDal(item.stato) || item.stato?.iniziato || oggi
  const inizio0 = inizio00 < AZZERAMENTO_RECUPERO ? AZZERAMENTO_RECUPERO : inizio00   // 12/10/2026: si riparte da zero
  const inizio = addGiorniISO(inizio0, PAUSA_REC.giorni(inizio0, oggi))   // + giorni di pausa
  const tentativi = tentativiDalFlag(item.stato)
  const primo = item.proto?.primoContattoGiorni ?? GIORNI_PRIMO_CONTATTO
  if (!tentativi.length) {
    const d = new Date(new Date(inizio + 'T00:00:00').getTime() + primo * 86400000).toLocaleDateString('sv-SE')
    return { data: d, motivo: 'primo contatto' }
  }
  const ultimo = [...tentativi].sort((a, b) => String(a.data).localeCompare(String(b.data))).slice(-1)[0]
  if (ultimo.esito === 'attesa') return { data: null, motivo: 'in attesa di risposta' }
  const d = new Date(new Date(ultimo.data + 'T00:00:00').getTime() + GIORNI_TRA_TENTATIVI * 86400000).toLocaleDateString('sv-SE')
  // 12/10/2026: un nuovo tentativo che sarebbe scaduto prima dell'azzeramento riparte come un primo contatto
  if (d < AZZERAMENTO_RECUPERO) return { data: new Date(new Date(AZZERAMENTO_RECUPERO + 'T00:00:00').getTime() + primo * 86400000).toLocaleDateString('sv-SE'), motivo: 'nuovo tentativo' }
  return { data: d, motivo: 'nuovo tentativo' }
}

// 16/10/2026: "da 2€" → "da X€" se la nota dice "max X euro" con X sotto i 2 €
function testoConMax(testo, book) {
  const mx = maxEuroDaNota(book?.note)
  return mx != null && mx < 2 ? String(testo).replace(/da 2€/g, `da ${fmtEuro(mx)}€`) : testo
}

// Azioni di oggi per l'agenda
export function azioniRecuperoOggi(item, oggi = oggiISO()) {
  const { book, tipo, proto } = item
  if (!proto || !proto.disponibile) return []
  const azioni = []
  const d = new Date(oggi + 'T00:00:00')
  const settimana = Math.floor((d - new Date(d.getFullYear(), 0, 1)) / (7 * 86400000))
  const giorno = d.getDay()
  const lbl = tipo === 'sport' ? 'limitato sport' : 'limitato bonus'
  const p = proto.periodica
  if (p && p.frequenza === 'settimanale') {
    const g = hashStr(`${book.id}|${tipo}|sett${settimana}|giorno`) % 7
    if (giorno === g && !haMossoQuestaSettimana(book.id, oggi)) {
      const sezioni = p.sezioni || []
      const sez = sezioni.length ? sezioni[hashStr(`${book.id}|${tipo}|sett${settimana}|sez`) % sezioni.length] : ''
      azioni.push(`🔧 Recupero (${lbl}): ${testoConMax(p.testo, book)}${sez ? ` — oggi ${sez}` : ''}`)
    }
  }
  if (p && p.frequenza === 'mensile') {
    // un giorno casuale in ognuna delle (volte) parti del mese, così le giornate sono distanziate
    const volte = p.volte || 1
    const seg = Math.floor(28 / volte)
    const giorni = new Set()
    for (let k = 0; k < volte; k++) giorni.add(k * seg + 1 + (hashStr(`${book.id}|${tipo}|${d.getFullYear()}-${d.getMonth()}|${k}`) % seg))
    if (giorni.has(d.getDate())) {
      const sezioni = p.sezioni || []
      const sez = sezioni.length ? sezioni[hashStr(`${book.id}|${tipo}|${oggi}|sez`) % sezioni.length] : ''
      azioni.push(`🔧 Recupero (${lbl}): ${p.testo}${sez ? ` — oggi ${sez}` : ''}`)
    }
  }
  const pc = prossimoContatto(item, oggi)
  if (pc.data && oggi >= pc.data) azioni.push(`🔧 Recupero (${lbl}): ${proto.testoContatto || 'contatta il supporto (chat/mail) per info sulle promozioni, da GIOCATORE, poi chiedi la rivalutazione del conto'}`)
  return azioni
}

// 27/09/2026 — Avvisi PERSISTENTI del recupero (tabella avvisi_conti, vedi AvvisiConti.jsx).
// Stesse regole di azioniRecuperoOggi, ma ogni avviso ha una chiave stabile: resta finché Sergio non lo segna Fatto.
//   periodica → una chiave per giornata · contatto → una chiave per data di contatto (non si duplica ogni giorno)
//   verifica sport → ogni 30 giorni dall'inizio del recupero sport
export function avvisiRecupero(item, oggi = oggiISO()) {
  const { book, tipo, proto, stato } = item
  if (!proto || !proto.disponibile) return []
  if (!recuperoAttivo(item)) return []          // flag spento: nessuna azione
  if (PAUSA_REC.totale()) return []             // profilazione in pausa totale: il recupero si ferma
  const out = []
  const lbl = tipo === 'sport' ? 'limitato sport' : 'limitato bonus'
  const base = `rec|${book.id}|${tipo}`
  const meta = { flusso: tipo, book_id: String(book.id) }
  // periodica: se oggi azioniRecuperoOggi la prevede
  const periodiche = azioniRecuperoOggi({ ...item, stato: { ...(stato || {}), tentativi: [{ data: '9999-12-31', esito: 'attesa' }] } }, oggi)
  periodiche.forEach((testo, i) => out.push({ chiave: `${base}|per|${oggi}|${i}`, tipo: 'recupero', data_prevista: oggi, titolo: testo.replace(/^🔧 Recupero \([^)]*\): /, ''), sottotitolo: `🔧 Recupero ${lbl}`, meta: { ...meta, azione: 'periodica' } }))
  const pc = prossimoContatto(item, oggi)
  if (pc.data && oggi >= pc.data) out.push({ chiave: `${base}|contatto|${pc.data}`, tipo: 'recupero', data_prevista: pc.data, titolo: proto.testoContatto || 'contatta il supporto (chat/mail) per info sulle promozioni, da GIOCATORE, poi chiedi la rivalutazione del conto', sottotitolo: `🔧 Recupero ${lbl} · ${pc.motivo}`, meta: { ...meta, azione: 'contatto' } })
  const inizioAtt0 = flagDal(stato)
  const inizioAtt = inizioAtt0 && inizioAtt0 < AZZERAMENTO_RECUPERO ? AZZERAMENTO_RECUPERO : inizioAtt0   // 12/10/2026: la verifica ogni 30 giorni riparte da zero
  if (tipo === 'sport' && inizioAtt) {
    const n = Math.floor(diffGiorni(inizioAtt, oggi) / GIORNI_VERIFICA_SPORT)
    if (n >= 1) {
      const d = new Date(new Date(inizioAtt + 'T00:00:00').getTime() + n * GIORNI_VERIFICA_SPORT * 86400000).toLocaleDateString('sv-SE')
      out.push({ chiave: `${base}|verifica|${d}`, tipo: 'recupero', data_prevista: d, titolo: 'verifica se la limitazione sport è stata tolta', sottotitolo: `🔧 Recupero limitato sport · controllo ogni ${GIORNI_VERIFICA_SPORT} giorni`, meta: { ...meta, azione: 'verifica_sport' } })
    }
  }
  return out
}

// Avvisi di oggi più le operazioni periodiche dei giorni in cui l'app non è stata aperta (dal flag, max 14 giorni)
export function avvisiRecuperoConArretrati(item, oggi = oggiISO()) {
  if (!recuperoAttivo(item)) return []
  const out = avvisiRecupero(item, oggi)
  const limite = addGiorniISO(oggi, -GIORNI_ARRETRATI)
  let d = flagDal(item.stato) > limite ? flagDal(item.stato) : limite
  for (; d < oggi; d = addGiorniISO(d, 1)) out.push(...avvisiRecupero(item, d).filter(r => r.meta?.azione === 'periodica'))
  return out
}

// Richiamo dopo i rifiuti: il flag è spento, dopo 90 giorni si ripropone di riaccenderlo
export function avvisiRichiamo(books, recuperi, oggi = oggiISO()) {
  const out = []
  for (const r of recuperi || []) {
    const d = r.passi_fatti?.richiamo
    if (!d || d > oggi || flagDal(r)) continue
    const book = (books || []).find(b => String(b.id) === String(r.book_id))
    if (!book || !limitazioniDaNota(book.note).includes(r.tipo)) continue
    out.push({ chiave: `rec|${book.id}|${r.tipo}|richiamo|${d}`, tipo: 'recupero', book_id: book.id, data_prevista: d, titolo: `sono passati ${GIORNI_RICHIAMO} giorni dai rifiuti: se vuoi riprovare, riaccendi il flag nella sezione Recuperi`, sottotitolo: `🔧 Recupero limitato ${r.tipo}`, meta: { flusso: r.tipo, book_id: String(book.id), azione: 'richiamo' } })
  }
  return out
}

// 16/10/2026 — Avviso "riprova a scommettere" per i conti con "LIMITATO SPORT NON SCOMMETTE" in nota.
// Conta 60 giorni dall'inizio del recupero sport (colonna iniziato, mai prima dell'azzeramento); se alla verifica
// il conto non scommette ancora, il prossimo avviso arriva dopo altri 60 giorni.
export function avvisiRiprovaSport(books, recuperi, oggi = oggiISO()) {
  const out = []
  for (const book of books || []) {
    if (book.sport_bloccato || !nonScommetteDaNota(book.note)) continue   // bloccato per sempre: nessun nuovo tentativo
    const stato = (recuperi || []).find(r => String(r.book_id) === String(book.id) && r.tipo === 'sport')
    const inizio0 = stato?.iniziato
    if (!inizio0) continue   // la riga del recupero la crea il client appena vede la nota
    if (!flagDal(stato)) continue   // 28/12/2026 (Sergio): senza spunta nessun avviso di recupero
    const inizio = inizio0 < AZZERAMENTO_RECUPERO ? AZZERAMENTO_RECUPERO : inizio0
    const n = Math.floor(diffGiorni(inizio, oggi) / GIORNI_RIPROVA_SPORT)
    if (n < 1) continue
    const d = addGiorniISO(inizio, n * GIORNI_RIPROVA_SPORT)
    out.push({
      chiave: `rec|${book.id}|sport|riprova|${d}`, tipo: 'recupero', book_id: book.id, data_prevista: d,
      titolo: 'riprova a scommettere sullo sport: la nota dice "non scommette" da almeno 60 giorni',
      sottotitolo: `🔧 Limitato sport · nuovo tentativo ogni ${GIORNI_RIPROVA_SPORT} giorni`,
      meta: { flusso: 'sport', book_id: String(book.id), azione: 'riprova_sport' },
    })
  }
  // "MAX X EURO": dopo 60 giorni prova una bet più alta; se la accetta, la frase esce dalla nota
  for (const book of books || []) {
    if (sportBloccatoBook(book)) continue
    const mx = maxEuroDaNota(book.note)
    if (mx == null) continue
    const stato = (recuperi || []).find(r => String(r.book_id) === String(book.id) && r.tipo === 'sport')
    const inizio0 = stato?.iniziato
    if (!inizio0 || !flagDal(stato)) continue
    const inizio = inizio0 < AZZERAMENTO_RECUPERO ? AZZERAMENTO_RECUPERO : inizio0
    const n = Math.floor(diffGiorni(inizio, oggi) / GIORNI_RIPROVA_SPORT)
    if (n < 1) continue
    const d = addGiorniISO(inizio, n * GIORNI_RIPROVA_SPORT)
    out.push({
      chiave: `rec|${book.id}|sport|alza|${d}`, tipo: 'recupero', book_id: book.id, data_prevista: d,
      titolo: `prova una bet più alta di ${fmtEuro(mx)} €: la nota dice "max ${fmtEuro(mx)} euro" da almeno 60 giorni`,
      sottotitolo: `🔧 Limitato sport · nuovo tentativo ogni ${GIORNI_RIPROVA_SPORT} giorni`,
      meta: { flusso: 'sport', book_id: String(book.id), azione: 'riprova_max' },
    })
  }
  return out
}

// ─── STILI ──────────────────────────────────────────────────────────
const inp = { background: '#0b1220', color: '#f8fafc', border: '1px solid rgba(51,65,85,0.9)', borderRadius: 8, padding: '5px 8px', fontSize: 12 }
const btn = (c) => ({ padding: '5px 10px', borderRadius: 8, border: `1px solid ${c}66`, background: `${c}1a`, color: c, fontWeight: 700, fontSize: 12, cursor: 'pointer' })

// ─── SEZIONE RECUPERI (27/12/2026) ──────────────────────────────────
// Tutti i conti limitati (dalle note), per classe e per book, con il flag per farli entrare in recupero.
const CLASSI = [['A', 'Classe A'], ['B', 'Classe B'], ['C', 'Classe C']]
const GIORNI_ROSSO = 60
export default function RecuperoContiPanel({ books, recuperi, setRecuperi, setBooks, setAvvisi, getClasseBook, getRecuperoProtocollo, ultimoMovimento, onMessage, onError }) {
  const lista = contiInRecupero(books, recuperi, getRecuperoProtocollo)
  const [aperto, setAperto] = useState(null)
  const [nuovoTent, setNuovoTent] = useState({})
  const [salvando, setSalvando] = useState(false)
  const [soloAccesi, setSoloAccesi] = useState(false)
  const [esiti, setEsiti] = useState([])   // storico: recuperati e "non scommette più"
  useEffect(() => { supabase.from('recupero_esiti').select('nome,esito').then(({ data }) => setEsiti(data || [])) }, [recuperi])
  const oggi = oggiISO()
  const chiave = (it) => `${it.book.id}|${it.tipo}`

  async function assicuraRiga(it) {
    if (it.stato) return it.stato
    const { data, error } = await supabase.from('recupero_conti').upsert([{ book_id: it.book.id, tipo: it.tipo, iniziato: oggi }], { onConflict: 'book_id,tipo' }).select().single()
    if (error) { onError('Errore recupero: ' + error.message); return null }
    setRecuperi(prev => [...prev.filter(r => !(String(r.book_id) === String(it.book.id) && r.tipo === it.tipo)), data])
    return data
  }
  async function aggiorna(it, campi) {
    const riga = await assicuraRiga(it)
    if (!riga) return
    const { data, error } = await supabase.from('recupero_conti').update(campi).eq('id', riga.id).select().single()
    if (error) { onError('Errore recupero: ' + error.message); return }
    setRecuperi(prev => prev.map(r => r.id === riga.id ? data : r))
  }
  async function spuntaPasso(it, idx) {
    const fatti = { ...(it.stato?.passi_fatti || {}) }
    if (fatti[idx]) delete fatti[idx]; else fatti[idx] = oggi
    await aggiorna(it, { passi_fatti: fatti })
  }
  async function aggiungiTentativo(it) {
    const f = nuovoTent[chiave(it)] || { data: oggi, esito: 'attesa', nota: '' }
    const tentativi = [...(it.stato?.tentativi || []), { data: f.data || oggi, esito: f.esito, nota: (f.nota || '').trim() }]
    await aggiorna(it, { tentativi })
    setNuovoTent(p => ({ ...p, [chiave(it)]: { data: oggi, esito: 'attesa', nota: '' } }))
  }
  async function eliminaTentativo(it, i) {
    const tentativi = (it.stato?.tentativi || []).filter((_, k) => k !== i)
    await aggiorna(it, { tentativi })
  }
  async function recuperato(it) {
    if (!window.confirm(`${it.book.nome} · ${it.book.intestatario || ''}: segnare come RECUPERATO (limitazione ${it.tipo})? La parola chiave esce dalla nota (il testo originale resta nello storico).`)) return
    setSalvando(true)
    try { await aggiornaNotaBook(it.book, togliParola(it.book.note, it.tipo), `recuperato ${it.tipo} il ${dataIt(oggi)}`, setBooks) }
    catch (error) { setSalvando(false); onError('Errore aggiornamento nota: ' + error.message); return }
    await annullaAvvisiFlusso(it.book.id, it.tipo, `recuperato ${it.tipo} il ${dataIt(oggi)}`, setAvvisi)
    await registraEsitoRecupero(it.book, it.tipo, it.stato, 'recuperato')
    if (it.stato) {
      await supabase.from('recupero_conti').delete().eq('id', it.stato.id)
      setRecuperi(prev => prev.filter(r => r.id !== it.stato.id))
    }
    setSalvando(false)
    onMessage(`${it.book.nome} (${it.book.intestatario || '—'}) recuperato 🎉 — nota aggiornata`)
  }

  const nonSiRecupera = (it) => /bet\s*365/i.test(it.book.nome || '')
  const accendibile = (it) => !nonSiRecupera(it) && !!it.proto?.disponibile

  async function accendi(it) { await aggiorna(it, statoFlagAcceso(it.stato, oggi)) }
  async function spegni(it) {
    await aggiorna(it, statoFlagSpento(it.stato))
    await annullaAvvisiFlusso(it.book.id, it.tipo, 'recupero spento', setAvvisi)
  }
  async function cambiaFlag(it) {
    setSalvando(true)
    try { if (recuperoAttivo(it)) await spegni(it); else await accendi(it) } finally { setSalvando(false) }
  }
  async function cambiaBook(nome, voci, acceso) {
    const daCambiare = voci.filter(it => accendibile(it) && recuperoAttivo(it) !== acceso)
    if (!daCambiare.length || !window.confirm(`${nome}: ${acceso ? 'accendo' : 'spengo'} il recupero su ${daCambiare.length} conti?`)) return
    setSalvando(true)
    try { for (const it of daCambiare) { if (acceso) await accendi(it); else await spegni(it) } } finally { setSalvando(false) }
    onMessage(`🔧 ${nome}: ${daCambiare.length} recuperi ${acceso ? 'accesi' : 'spenti'}`)
  }
  async function sportBloccato(it, valore) {
    const msg = valore
      ? `${it.book.nome} · ${it.book.intestatario || ''}: questo conto NON potrà MAI PIÙ scommettere sullo sport?\nEsce dal recupero sport e da tutti gli incroci sport di Lucy (resta per il casinò).`
      : `${it.book.nome} · ${it.book.intestatario || ''}: riabilitare lo sport su questo conto?`
    if (!window.confirm(msg)) return
    setSalvando(true)
    const { error } = await supabase.from('books').update({ sport_bloccato: valore }).eq('id', it.book.id)
    if (error) { setSalvando(false); onError('Errore: ' + error.message + ' (hai lanciato sport_bloccato.sql?)'); return }
    setBooks(prev => prev.map(b => b.id === it.book.id ? { ...b, sport_bloccato: valore } : b))
    if (valore && it.stato) {
      await registraEsitoRecupero(it.book, it.tipo, it.stato, 'non scommette più')
      await supabase.from('recupero_conti').delete().eq('id', it.stato.id)
      setRecuperi(prev => prev.filter(r => r.id !== it.stato.id))
    }
    setSalvando(false)
    onMessage(valore ? `🚫 ${it.book.nome} (${it.book.intestatario || '—'}): sport bloccato per sempre` : `✅ ${it.book.nome} (${it.book.intestatario || '—'}): sport riabilitato`)
  }
  const bloccati = (books || []).filter(b => b.sport_bloccato)

  async function chiuso(it) {
    if (!window.confirm(`${it.book.nome} · ${it.book.intestatario || ''}: hai CHIUSO il conto?\nSaldo registrato: ${Number(it.book.saldo || 0).toFixed(2).replace('.', ',')} € (prelevalo prima di chiudere).\nTi ricordo di riaprirlo tra ${GIORNI_RIAPERTURA} giorni.`)) return
    setSalvando(true)
    const p = { ...(it.stato?.passi_fatti || {}), chiuso: oggi }
    delete p.flag; delete p.richiamo
    await aggiorna(it, { passi_fatti: p, attivo_dal: null })
    await annullaAvvisiFlusso(it.book.id, it.tipo, 'conto chiuso', setAvvisi)
    setSalvando(false)
  }
  async function annullaChiuso(it) {
    if (!window.confirm(`${it.book.nome} · ${it.book.intestatario || ''}: annullo la chiusura?`)) return
    setSalvando(true)
    const p = { ...(it.stato?.passi_fatti || {}) }
    delete p.chiuso
    await aggiorna(it, { passi_fatti: p })
    await annullaAvvisiFlusso(it.book.id, it.tipo, 'chiusura annullata', setAvvisi)
    setSalvando(false)
  }
  async function riaperto(it) {
    if (!window.confirm(`${it.book.nome} · ${it.book.intestatario || ''}: conto RIAPERTO? "limitato bonus" esce dalla nota.`)) return
    setSalvando(true)
    try { await segnaRiaperto(it.book, it.stato, { setBooks, setRecuperi, setAvvisi }) }
    catch (e) { onError('Errore: ' + e.message) }
    setSalvando(false)
  }

  const accesi = lista.filter(recuperoAttivo)
  const aSettimana = Math.ceil(accesi.reduce((n, it) => n + operazioniSettimana(it.proto), 0))
  const classeDi = (nome) => { const c = getClasseBook ? getClasseBook(nome) : 'C'; return c === 'A' ? 'A' : c === 'B' || c === 'B_CASINO' ? 'B' : 'C' }
  const perBook = new Map()
  for (const it of lista) {
    if (soloAccesi && !recuperoAttivo(it)) continue
    const k = String(it.book.nome || '—').trim().toLowerCase()
    if (!perBook.has(k)) perBook.set(k, { nome: it.book.nome || '—', voci: [] })
    perBook.get(k).voci.push(it)
  }

  const riga = (it) => {
    const k = chiave(it)
    const isOpen = aperto === k
    const proto = it.proto
    const on = recuperoAttivo(it)
    const fatti = it.stato?.passi_fatti || {}
    const tentativi = it.stato?.tentativi || []
    const ultimoTent = [...tentativi].sort((a, b) => String(a.data).localeCompare(String(b.data))).slice(-1)[0]
    const pc = on && proto?.disponibile ? prossimoContatto(it, oggi) : null
    const azOggi = on ? azioniRecuperoOggi(it, oggi) : []
    const nPassi = proto?.passi?.length || 0
    const nFatti = Object.keys(fatti).filter(x => /^\d+$/.test(x)).length
    const f = nuovoTent[k] || { data: oggi, esito: 'attesa', nota: '' }
    const mov = ultimoMovimento ? ultimoMovimento(it.book.id) : ''
    const giorniFermo = mov ? diffGiorni(mov, oggi) : null
    const chiudi = daChiudereERiaprire(it.book, it.tipo)
    const chiusoIl = chiudi ? it.stato?.passi_fatti?.chiuso : null
    return (
      <div key={k} style={{ borderTop: '1px solid rgba(51,65,85,0.5)' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '6px 4px', fontSize: 12 }}>
          {chiudi
            ? (chiusoIl
              ? <button style={btn('#22c55e')} disabled={salvando} onClick={() => riaperto(it)}>✅ Riaperto</button>
              : <button style={btn('#fb923c')} disabled={salvando} onClick={() => chiuso(it)}>🔒 Chiuso</button>)
            : accendibile(it) || on
            ? <input type="checkbox" checked={on} disabled={salvando} onChange={() => cambiaFlag(it)} title={on ? 'Spegni il recupero' : 'Fai entrare in recupero'} style={{ width: 17, height: 17 }} />
            : <span style={{ width: 17, textAlign: 'center' }}>—</span>}
          <b style={{ color: '#f8fafc', cursor: 'pointer' }} onClick={() => setAperto(isOpen ? null : k)}>{it.book.intestatario || '—'} {isOpen ? '▾' : '▸'}</b>
          <span style={{ color: it.tipo === 'bonus' ? '#f87171' : '#facc15' }}>limitato {it.tipo}</span>
          {nonSiRecupera(it) ? <span style={{ color: '#94a3b8' }}>non si recupera</span> : !proto?.disponibile && <span style={{ color: '#fb923c' }} title={proto?.motivo || ''}>manca scheda</span>}
          <span style={{ color: giorniFermo === null || giorniFermo > GIORNI_ROSSO ? '#f87171' : '#94a3b8' }}>{mov ? `mosso il ${dataIt(mov)} (${giorniFermo} gg)` : 'mai mosso'}</span>
          {chiudi && <span style={{ marginLeft: 'auto', color: chiusoIl ? '#94a3b8' : '#fb923c' }}>
            {chiusoIl ? <>chiuso il {dataIt(chiusoIl)} · riapri dal {dataIt(riapriDal(it.stato))} <button onClick={() => annullaChiuso(it)} disabled={salvando} style={{ marginLeft: 6, background: 'transparent', border: '1px solid rgba(100,116,139,.6)', color: '#94a3b8', borderRadius: 6, fontSize: 10, padding: '0 5px', cursor: 'pointer' }}>annulla</button></> : `da chiudere · saldo ${Number(it.book.saldo || 0).toFixed(2).replace('.', ',')} €`}
          </span>}
          {!chiudi && <span style={{ marginLeft: 'auto', color: '#64748b' }}>
            {tentativi.length ? `tentativi ${tentativi.length} · ultimo ${ultimoTent.esito === 'ok' ? 'sbloccato' : ultimoTent.esito === 'no' ? 'rifiutato' : 'in attesa'} ${dataIt(ultimoTent.data)}` : 'nessun tentativo'}
            {on ? ` · acceso dal ${dataIt(flagDal(it.stato))}${pc?.data ? ` · supporto dal ${dataIt(pc.data)}` : pc ? ` · ${pc.motivo}` : ''}` : fatti.richiamo ? ` · richiamo il ${dataIt(fatti.richiamo)}` : ''}
          </span>}
        </div>
        {isOpen && (
          <div style={{ padding: '4px 14px 12px 30px', fontSize: 12, color: '#cbd5e1' }}>
                    {!proto?.disponibile ? (
                      <div style={{ color: '#fca5a5' }}>{proto?.motivo || 'Nessuna procedura di recupero per questo book.'}</div>
                    ) : (
                      <>
                        <div style={{ color: '#94a3b8', marginBottom: 6 }}>Fonte: {proto.fonte}{proto.nota ? ` · ${proto.nota}` : ''}</div>
                        {azOggi.length > 0 && <div style={{ color: '#fbbf24', fontWeight: 700, marginBottom: 6 }}>{azOggi.map((a, i) => <div key={i}>{a}</div>)}</div>}
                        <div style={{ fontWeight: 800, color: '#f8fafc', margin: '6px 0 4px' }}>Passaggi</div>
                        {proto.passi.map((p, i) => (
                          <label key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '2px 0', cursor: 'pointer', color: fatti[i] ? '#64748b' : '#e2e8f0', textDecoration: fatti[i] ? 'line-through' : 'none' }}>
                            <input type="checkbox" checked={!!fatti[i]} onChange={() => spuntaPasso(it, i)} style={{ marginTop: 2 }} />
                            <span>{p}{fatti[i] ? <span style={{ color: '#22c55e', textDecoration: 'none' }}> · fatto il {dataIt(fatti[i])}</span> : null}</span>
                          </label>
                        ))}
                        <div style={{ fontWeight: 800, color: '#f8fafc', margin: '10px 0 4px' }}>Tentativi con il supporto</div>
                        {tentativi.length === 0 && <div style={{ color: '#64748b' }}>Nessun tentativo ancora{pc?.data ? ` · primo contatto previsto dal ${dataIt(pc.data)}` : ''}</div>}
                        {tentativi.map((t, i) => (
                          <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '2px 0' }}>
                            <span style={{ color: '#94a3b8' }}>{dataIt(t.data)}</span>
                            <b style={{ color: t.esito === 'ok' ? '#22c55e' : t.esito === 'no' ? '#f87171' : '#fbbf24' }}>{t.esito === 'ok' ? 'sbloccato' : t.esito === 'no' ? 'rifiutato' : 'in attesa'}</b>
                            <span>{t.nota}</span>
                            <button onClick={() => eliminaTentativo(it, i)} style={{ background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer', marginLeft: 'auto' }}>🗑</button>
                          </div>
                        ))}
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 }}>
                          <input type="date" value={f.data} onChange={e => setNuovoTent(p => ({ ...p, [k]: { ...f, data: e.target.value } }))} style={inp} />
                          <select value={f.esito} onChange={e => setNuovoTent(p => ({ ...p, [k]: { ...f, esito: e.target.value } }))} style={inp}>
                            <option value="attesa">in attesa di risposta</option>
                            <option value="no">rifiutato</option>
                            <option value="ok">sbloccato</option>
                          </select>
                          <input value={f.nota} placeholder="nota (operatore, cosa hai detto…)" onChange={e => setNuovoTent(p => ({ ...p, [k]: { ...f, nota: e.target.value } }))} style={{ ...inp, flex: 1, minWidth: 160 }} />
                          <button style={btn('#38bdf8')} onClick={() => aggiungiTentativo(it)}>Registra tentativo</button>
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Dopo un rifiuto si riprova dopo {GIORNI_TRA_TENTATIVI} giorni; al terzo il flag si spegne e ti richiamo dopo {GIORNI_RICHIAMO}.</div>
                      </>
                    )}
            {azOggi.length === 0 && on && <div style={{ color: '#64748b', marginTop: 4 }}>Nessuna operazione oggi ({nFatti}/{nPassi} passi fatti).</div>}
            <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
              {it.tipo === 'sport' && <button style={btn('#f87171')} disabled={salvando} onClick={() => sportBloccato(it, true)} title="Il book non fa più scommettere: esce per sempre dallo sport">🚫 Non scommette più</button>}
              <button style={btn('#22c55e')} disabled={salvando} onClick={() => recuperato(it)}>✅ Recuperato</button>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.35)', borderRadius: 16, padding: '14px 16px', marginBottom: 16 }}>
      <div style={{ fontSize: 14, fontWeight: 900, color: '#fca5a5' }}>🔧 Recuperi accesi: {accesi.length} su {lista.length} · circa {aSettimana} operazioni a settimana</div>
      <div style={{ fontSize: 12, color: '#94a3b8', margin: '4px 0 8px' }}>La spunta fa entrare il conto in recupero. Lottomatica, Goldbet e Planetwin365 limitati bonus si chiudono e si riaprono dopo {GIORNI_RIAPERTURA} giorni. Le operazioni di oggi arrivano negli Avvisi. I conti si aggiungono scrivendo "limitato bonus" o "limitato sport" nella nota.</div>
      <button style={btn('#94a3b8')} onClick={() => setSoloAccesi(!soloAccesi)}>{soloAccesi ? 'Mostra tutti' : 'Mostra solo gli accesi'}</button>
      {CLASSI.map(([cl, titolo]) => {
        const gruppi = [...perBook.values()].filter(g => classeDi(g.nome) === cl).sort((a, b) => a.nome.localeCompare(b.nome))
        if (!gruppi.length) return null
        return (
          <div key={cl} style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 900, color: '#f8fafc' }}>{titolo}</div>
            {gruppi.map(g => {
              const on = g.voci.filter(recuperoAttivo).length
              const puo = g.voci.filter(accendibile).length
              return (
                <div key={g.nome} style={{ background: 'rgba(11,18,32,0.75)', border: '1px solid rgba(51,65,85,0.7)', borderRadius: 12, padding: '8px 10px', marginTop: 6 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <b style={{ color: '#f8fafc', fontSize: 13 }}>{g.nome}</b>
                    <span style={{ fontSize: 12, color: '#64748b' }}>{on} accesi su {g.voci.length}{(() => { const n = esiti.filter(e => e.esito === 'recuperato' && String(e.nome || '').trim().toLowerCase() === g.nome.trim().toLowerCase()).length; return n ? ` · ✅ ${n} recuperati` : '' })()}</span>
                    <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                      {on < puo && <button style={btn('#22c55e')} disabled={salvando} onClick={() => cambiaBook(g.nome, g.voci, true)}>Attiva tutti</button>}
                      {on > 0 && <button style={btn('#94a3b8')} disabled={salvando} onClick={() => cambiaBook(g.nome, g.voci, false)}>Spegni tutti</button>}
                    </span>
                  </div>
                  {[...g.voci].sort((a, b) => (a.book.intestatario || '').localeCompare(b.book.intestatario || '')).map(riga)}
                </div>
              )
            })}
          </div>
        )
      })}
      {lista.length === 0 && <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 8 }}>Nessun conto limitato nelle note.</div>}
          {bloccati.length > 0 && (
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4, padding: '8px 10px', borderRadius: 10, background: 'rgba(11,18,32,0.6)', border: '1px solid rgba(51,65,85,0.6)' }}>
              <b style={{ color: '#f87171' }}>🚫 Sport bloccato per sempre ({bloccati.length})</b> — fuori da tutti gli incroci sport, restano per il casinò:
              {bloccati.map(b => (
                <span key={b.id} style={{ marginLeft: 8, whiteSpace: 'nowrap' }}>
                  {b.nome} · {b.intestatario || '—'}
                  <button onClick={() => sportBloccato({ book: b, stato: null }, false)} title="Riabilita lo sport" style={{ marginLeft: 4, background: 'transparent', border: '1px solid rgba(100,116,139,.6)', color: '#94a3b8', borderRadius: 6, fontSize: 10, padding: '0 5px', cursor: 'pointer' }}>annulla</button>
                </span>
              ))}
            </div>
          )}
    </div>
  )
}
