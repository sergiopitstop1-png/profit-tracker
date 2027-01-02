"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { supabase } from '../profit-tracker/supabaseClient'
import ContattiBook from './ContattiBook'   // 02/01/2027: popup con i contatti dell'assistenza di ogni book
import PromoScreenshotsPanel from './PromoScreenshotsPanel'
import ClientiMovimentazionePanel from './ClientiMovimentazionePanel'
import RisultatiPanel from './RisultatiPanel'
import CollaboratoriManager from './CollaboratoriManager'
import { PostItTab, PostItFloatingWidget } from './PostItWidget'
import MemoTab from './MemoTab'
import { calcolaRoyalty, RoyaltyRiepilogo, RoyaltyBadge, RoyaltyModal, inserisciPagamento } from './RoyaltyPanel'
import { RisparmiCard, calcolaRisparmi, maturaInteressi, normalizza as normalizzaRisparmi } from './RisparmiPanel'
import SlotConsigliate, { PulsanteSlot, parlaDiSlot, ListaSlotUnica } from './SlotConsigliate'
import ProfiliamoOggi from './ProfiliamoOggi'
import { LIVELLI_FEDELTA, FEDELTA_FINE_PROGRAMMA, pianoFedeltaSettimanale } from './livelliFedelta'   // 03/11/2026: livelli Argento/Oro (Premium Club, Gold Club)
import RecuperoContiPanel, { contiInRecupero, azioniRecuperoOggi, limitazioniDaNota, recuperoAttivo, rifiutiDalFlag, statoFlagSpento, dataRichiamo, flagDal, MAX_RIFIUTI, recuperoSport, sportBloccatoBook, avvisiRecuperoConArretrati, avvisiRichiamo, avvisiRiprovaSport, avvisiRiapri, segnaRiaperto, daChiudereERiaprire } from './RecuperoConti'
import RecuperiPronoxPanel, { contiPerRecupero } from './RecuperiPronox'
import RecuperiHunterbetPanel from './RecuperiHunterbet'
import AvvisoHunterbet from './AvvisoHunterbet'
import PagellaPronox from './PagellaPronox'
import SessioneLivePanel from './SessioneLive'
import Mantenimento10 from './Mantenimento10'
import { pianoMantenimento, mappaMovimenti } from '../../lib/mantenimento10'
import ArchivioLucy from './ArchivioLucy'
import RegoleMantenimento, { regolaMantPer, passiStakeMant } from './RegoleMantenimento'
import AvvisoManuale from './AvvisoManuale' // 03/10/2026: testo scorrevole che apre il manuale
import { scadenzaNota } from './noteConti' // 03/10/2026: scadenze scritte nelle note ("ENTRO 27/10")
import { pianoAvvisi } from './pianoAvvisi' // 03/10/2026: un avviso al giorno
import AvvisiContiPanel, { pianoDelGiorno, eAvvisoRecupero } from './AvvisiConti'
import LucyAvvisoMail from './LucyAvvisoMail'   // 07/10/2026: avviso sottile nuove opportunità / bonus accreditati
import PromoBonusPanel, { PromoScadenze } from './PromoBonus'   // 05/10/2026: tab Promo + striscia scadenze
import SelectCercabile from './SelectCercabile'   // 30/10/2026: menu wallet/book con ricerca mentre scrivi
import MailCriticheOkVisto from './MailCriticheOkVisto'   // 22/10/2026: popup mail critiche (inibizione bonus, conto sospeso, KYC) finché non premi «Ok visto» (solo admin)
import PromoNuovePopup from './PromoNuovePopup'   // 14/10/2026: popup promo segnalate nuove, finché non premi «Ok visto» (solo admin)
import RicaricheSim from './RicaricheSim'   // 30/11/2026: ricariche SIM tutte insieme
import PreparaAnno from './PreparaAnno'   // 28/11/2026: contabilità dell'anno nuovo
import PeriodiTab from './PeriodiTab'   // 28/11/2026: periodi per anno e archivio
import SceltaData from './SceltaData'   // 14/10/2026: calendario unico per scegliere le date (rimandi)
import DiretteAvviso from './DiretteAvviso'   // 09/10/2026: prossima diretta Accademia (solo admin)
import ProfilazioniMiratePanel, { prossimaMirata, tipoMirata } from './ProfilazioniMirate'   // 05/10/2026: prossimaMirata per il banner in Dashboard
import { impostaPausaRecupero, impostaMovimentiRecupero } from './RecuperoConti'
import PulsanteRegistra from './PulsanteRegistra'   // 24/10/2026: pulsante tondo trascinabile "Registra al volo" (apre il Registro manuale)
import RegistraRapido from './RegistraRapido'   // 24/10/2026: finestra piccola "Registra al volo" (3 dati + Salva)
import CalendarioAperture from './CalendarioAperture'
import { useAspetto, PannelloAspetto, NavRaggruppata, MenuIntestazione } from './AspettoDashboard'   // 12/10/2026: Dashboard meno affollata, con interruttori
// 12/10/2026 — Lucy Mail e Segnali ora si aprono dentro il Profit Tracker (barra sempre in alto), caricati solo quando servono
const LucyMailTab = dynamic(() => import('../profit-tracker/archivio-lucy/ArchivioLucyClient'), { ssr: false, loading: () => <div style={{ color: '#94a3b8', padding: 20 }}>Carico Lucy Mail…</div> })
const SegnaliTab = dynamic(() => import('../profit-tracker/segnali/SegnaliClient'), { ssr: false, loading: () => <div style={{ color: '#94a3b8', padding: 20 }}>Carico i segnali…</div> })

// V32 — rete di sicurezza 60 giorni sui conti in MANTENIMENTO
const MANT_LIMITE_GG = 60        // limite massimo tra due movimentazioni dello stesso conto
const MANT_ANTICIPO_GG = 15      // si comincia a proporre il conto dopo (60 - 15) = 45 giorni dall'ultimo movimento
const MANT_GIORNO_ZERO = '2026-09-19' // partenza del protocollo: prima scadenza dei conti senza storico = giorno zero + offset stabile (0-59)
// 12/10/2026 (Sergio) — NUOVO AZZERAMENTO da oggi, ora vale anche per il RECUPERO dei conti limitati (vedi AZZERAMENTO_RECUPERO in RecuperoConti.jsx, stessa data).
// Per tornare indietro basta rimettere qui la data precedente (i dati non vengono toccati, solo gli avvisi vecchi risultano chiusi).
// 10/10/2026 (Sergio) — AZZERAMENTO DELL'ARRETRATO, PROFILAZIONE e MANTENIMENTO:
// niente bet di profilazione arretrate né avvisi 🎯 per giorni prima di questa data; nessun conto di mantenimento risulta in ritardo
// o scaduto: tutti ripartono da qui, con le prime scadenze scaglionate nei 60 giorni successivi (stesso offset stabile di prima).
const LUCY_AZZERAMENTO = '2026-10-12'
// 10/10/2026: con il cambio dell'ora (25/10 e marzo) 24 ore non sono sempre un giorno: si arrotonda e si somma per data di calendario
const giorniTraLucy = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000)
const aggiungiGiorniLucy = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE') }
// 27/09/2026 — PAUSA PROFILAZIONE (es. sosta per le nazionali). Periodi dalla tabella profilazione_pause:
// { inizio, fine (null = in corso), ripresa_prevista, modo: 'sport' | 'totale' }. Letti dalle funzioni di agenda.
let PAUSE_PROF = []
// 28/09/2026 — conti dentro una PROFILAZIONE MIRATA: la loro profilazione casinò normale è sostituita dal gruppo
let MIRATE_IDS = new Set()
// 27/12/2026 (Sergio) — PROFILAZIONE IN STANDBY: la gestisce lui a mano con le mirate. Niente agenda, arretrati o avvisi
// di profilazione; livelli, cicli e storico restano salvati. Si riattiva dal pannello Mantenimento
// (riga 'impostazione|profilazione_attiva' in oggi_da_fare_stato: se c'è, la profilazione è attiva).
let PROF_STANDBY = true
const CHIAVE_PROF_ATTIVA = 'impostazione|profilazione_attiva'
// 02/10/2026 — REGOLE DI MANTENIMENTO DINAMICHE: le decide Sergio (tabella regole_mantenimento), generale + per bookmaker.
// Valori di partenza = le vecchie costanti (60 giorni, dal 45°, 5-30 €, 1 bet, riposo coperture 28 gg).
let REGOLE_MANT = {}
const regolaMant = (book) => regolaMantPer(REGOLE_MANT, book)
const RE_CASINO_MIRATE = /(slot|casin[oò]|live|roulette|blackjack|baccarat|numeri|spin|vxt)/i
import DashboardTab from './DashboardTab'
import { MICHELA_SETTIMANALE, MICHELA_PAGATO_KEYS, lunediDelMese, rateMichelaDelMese, SERVIZI_TUTTI, pianoServizi, impostaSospensioni, servizioSospeso, FIGLIO_G13, FIGLIO_SCHEDULE, pianoFiglio, inizioRata, pianoRata as pianoRataDa, pianoRateizzazione, RATEIZZAZIONE_KEY, RATEIZZAZIONE_DAL } from '../../lib/pianiRate'
import { calcolaPeriodi, totaliAnno, aperturaAnno, riferimentoCorrente, oggiRoma, inizioAnnoIso } from '../../lib/contiAnno'   // 28/11/2026: ogni anno riparte da zero
import { rateAperte, rateInArrivo, arretrati, daPagareTotale, prossimaDaPagare, pagataPer, oggiLocale } from '../../lib/rateAccantonamenti'   // 28/11/2026: rate non pagate che restano in evidenza
import { vociProfiliamo, vociPagamenti, rinvioValido, domaniIso, dataIt as dataItLista, AZZERAMENTO_LISTA } from '../../lib/oggiDaFare'   // 14/10/2026: Profiliamo per cliente e pagamenti servizi nella lista Oggi da fare
import AccantonamentiTab from './AccantonamentiTab'
import SmsTab from './SmsTab'
import Masaniello from './Masaniello'
import {
  container, pageWrap, header, title, subtitle, copyrightBox, tabsBar, tabButton,
  activeTabButton, successBox, errorBox, tabContent, statsGrid, statsGridCompact,
  stimeMonthsGrid, stimeMonthCard, stimeMonthHeader, stimeMonthTitle, stimeMonthTotal,
  stimeMonthBody, stimeRow, stimeDoneCol, stimeStatusButtons, stimeStatusButton,
  stimeStatusButtonPrevisto, stimeStatusButtonFatto, stimeStatusButtonAnnullato,
  stimeImportoCol, stimeVoceCol, stimeMiniInput, statCard, statLabel, statValue, statSub,
  heroGrid, heroSideGrid, dashboardGrid, transactionsLayout, panel, panelForm, heroCard,
  heroLabel, heroValue, heroSub, heroMiniRow, heroMiniBox, heroMiniLabel, heroMiniValue,
  panelHeader, panelTitle, panelSubtitle, sectionTopBar, sectionTitle, sectionDescription,
  primaryButtonGreen, primaryButtonBlue, secondaryButton, tinyGreenButton, tinyBlueButton,
  tinyOrangeButton, tinyOrangeButtonLarge, tinyRedButton, filterRow, input, textarea,
  filterInput, filterInputWide, tableWrap, table, tableLarge, th, thActions, tr, td,
  tdStrong, tdNote, tdNoteText, tdActions, noteTextarea, stackList, miniRowTitle,
  miniRowSub, rankRow, rankBadge, rankMain, rankValue, modalOverlay, modalCard,
  modalHeader, modalTitle, modalSubtitle, modalClose, modalActions, loadingScreen,
  loadingCard, hintBox
} from './styles'

// 05/10/2026: Supabase restituisce al massimo 1000 righe per richiesta: legge a pagine finché ci sono righe.
// Senza questo, con più di 1000 conti i book più nuovi (id più alti) non comparivano in Books.
async function tutteLeRighe(crea) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await crea().range(from, from + 999)
    if (error) return { data: out.length ? out : null, error }
    out.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return { data: out, error: null }
}

// 01/10/2026 — SEZIONE A SCOMPARSA (tab Profilazione, vista Operativa).
// Il contenuto resta montato anche da chiusa (display: none): i pannelli continuano a lavorare
// (avvisi, coda recuperi…) anche quando non li guardi. Si ricorda aperta/chiusa.
function Sezione({ id, titolo, badge, colore = '#38bdf8', aperta: apertaDefault = false, forzaApri, lampeggia = false, daFare = false, children }) {
  const chiave = `profittracker_sezione_${id}`
  const [aperta, setAperta] = useState(() => { try { const v = localStorage.getItem(chiave); return v == null ? apertaDefault : v === '1' } catch { return apertaDefault } })
  useEffect(() => { if (forzaApri) setAperta(true) }, [forzaApri])
  const cambia = () => setAperta(v => { const n = !v; try { localStorage.setItem(chiave, n ? '1' : '0') } catch {} return n })
  return (
    <div id={`sezione-${id}`} data-da-fare={daFare ? '1' : undefined} style={{ marginBottom: 12, scrollMarginTop: 12 }}>
      {lampeggia && !aperta ? <style>{`@keyframes sezPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(248,113,113,0) } 50% { box-shadow: 0 0 14px 2px rgba(248,113,113,.45) } } .sez-lampeggia { animation: sezPulse 1.6s ease-in-out infinite }`}</style> : null}
      <div className={lampeggia && !aperta ? 'sez-lampeggia' : undefined} onClick={cambia} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 12, border: `1px solid ${colore}55`, background: `${colore}12`, fontWeight: 800, color: '#e2e8f0', fontSize: 14 }}>
        <span>{titolo}</span>
        {badge ? <span style={{ fontSize: 11, fontWeight: 900, color: colore, background: `${colore}22`, border: `1px solid ${colore}66`, borderRadius: 999, padding: '2px 9px' }}>{badge}</span> : null}
        <span style={{ marginLeft: 'auto', color: '#94a3b8', fontSize: 12 }}>{aperta ? '▲ chiudi' : '▼ apri'}</span>
      </div>
      <div style={{ display: aperta ? 'block' : 'none', marginTop: 8 }}>{children}</div>
    </div>
  )
}

// 13/10/2026 — 🖥 MINI GRIGLIA: se è accesa sul PC dei telefoni (mini_griglia.py v7, porta 8765), "Apri telefoni" mostra SOLO i telefoni
// dell'operazione e ogni bet confermata/saltata/rimandata toglie il telefono di quel cliente. Se la griglia non è accesa non succede nulla.
const GRIGLIA_URL = 'http://127.0.0.1:8765'
// 21/10/2026: false = la lettura saldi in sequenza NON usa la mini griglia (i telefoni si guardano su Kiwi). Rimettere true per riaverla anche lì.
const GRIGLIA_NELLA_SEQUENZA = false

// 21/10/2026 — PUNTI & MONETE: colonna SNAI. Si scrivono le monete e il bonus si calcola a scaglioni (2/5/10 €).
// Sotto 1500 monete il bonus è 0 ma le monete restano. Tetto per ora 10 € (il gradino da 20 € a 10.000 monete si aggiungerà dopo).
// Il saldo del book PUNTI E MONETE (id 2) = bonus punti Sisal + bonus monete Snai, meno il 10% sul totale.
const PM_SNAI_SCAGLIONI = [[5500, 10], [3000, 5], [1500, 2]]
const pmBonusSnai = (monete) => {
  const m = Number(monete) || 0
  for (const [soglia, euro] of PM_SNAI_SCAGLIONI) if (m >= soglia) return euro
  return 0
}
const PM_SCONTO_BOOK = { sisal: 0.10, snai: 0.10 }   // 10% sul totale
const PM_BOOK_ID_FISSO = { sisal: '2', snai: '2' }    // book ID 2 = PUNTI E MONETE
const pmValoreCella = (book, punti) => book.id === 'snai' ? pmBonusSnai(punti) : Number(punti || 0) * Number(book.valorePunto || 0)
const pmTargetBook = (book) => book.bookId || PM_BOOK_ID_FISSO[book.id] || null
// Saldo del book collegato = somma dei totali (già scontati) di tutte le colonne che puntano a quel book
const pmSaldoCollegato = (target, booksArr, saldi, nomiClienti) => booksArr
  .filter(b => String(pmTargetBook(b)) === String(target))
  .reduce((tot, b) => {
    const somma = nomiClienti.reduce((x, nome) => x + pmValoreCella(b, saldi[`${b.id}__${nome}`] || 0), 0)
    return tot + somma * (1 - (PM_SCONTO_BOOK[b.id] || 0))
  }, 0)
// Monete Snai iniziali (lette dai telefoni il 21/10/2026). Si caricano UNA volta sola, se non ci sono ancora righe Snai.
const PM_SNAI_MONETE_INIZIALI = {
  alfonso: 2965, annarosa: 3021, antonello: 1501, denis: 1485, elia: 3149, evaristo: 3058, federica: 164, federico: 3198,
  gabriel: 178, italo: 1149, ivan: 2103, jonathan: 4739, laura: 2741, letizia: 2772, libero: 3306, luisa: 2355,
  massi: 1487, michela: 1154, nicola: 1343, paolo: 1344, renato: 3098, samuele: 1627, sergio: 2851, tatiana: 3763, ugo: 1768,
}
const grigliaPendenti = new Map()   // nome normalizzato del cliente -> bet ancora da fare in questa operazione
const normNomeGriglia = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
async function grigliaChiama(percorso, params = {}) {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 12000)
    const q = new URLSearchParams(params).toString()
    const r = await fetch(`${GRIGLIA_URL}${percorso}${q ? '?' + q : ''}`, { signal: ctrl.signal })
    clearTimeout(t)
    return await r.json()
  } catch { return null }   // griglia spenta, o il browser non ha il permesso di parlare col PC
}
// nomi = intestatari, uno per ogni bet ancora da fare (un cliente con 2 bet compare 2 volte)
async function grigliaMostra(nomi) {
  const lista = (nomi || []).filter(Boolean)
  if (!lista.length) return null
  // le bet ancora da fare si tengono a mente subito, anche se la chiamata diretta alla griglia viene bloccata dal browser:
  // la griglia riceve comunque i telefoni dal comando di apertura e, a bet fatta, il comando per toglierli
  grigliaPendenti.clear()
  for (const n of lista) { const k = normNomeGriglia(n); grigliaPendenti.set(k, (grigliaPendenti.get(k) || 0) + 1) }
  return await grigliaChiama('/mostra', { nomi: [...new Set(lista)].join('|') })
}
// una bet del cliente è stata fatta/saltata: quando non ne restano, il suo telefono sparisce dalla griglia
function grigliaFatto(intestatario) {
  const k = normNomeGriglia(intestatario)
  if (!k || !grigliaPendenti.has(k)) return
  const resta = grigliaPendenti.get(k) - 1
  if (resta > 0) { grigliaPendenti.set(k, resta); return }
  grigliaPendenti.delete(k)
  grigliaChiama('/fatto', { nome: intestatario })   // diretto (alcuni browser, come Brave, lo bloccano)
  // via sicura, che non dipende dal browser: un comando per la griglia attraverso il database (la griglia lo legge da sola)
  supabase.from('comandi_telefoni').insert([{ azione: 'griglia_fatto', url: '-', intestatari: [intestatario] }]).then(() => {}, () => {})
}

export default function ProfitTrackerClient() {
  const formatMonthKey = (date = new Date()) => {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    return `${y}-${m}`
  }
  const [activeTab, setActiveTab] = useState('dashboard')
  const [aspetto, setAspetto] = useAspetto()   // 12/10/2026: ⚙ Aspetto (ogni modifica si spegne da sola)
  // 05/10/2026 · 🎁 arrivo da Lucy Mail (/profit-tracker?tab=promo&...): apre la tab Promo con il modulo già compilato
  const [promoPrefill, setPromoPrefill] = useState(null)
  // 14/10/2026 · arrivo da "Oggi da fare" (/profit-tracker?tab=promo&cerca=Cliente+Book): la tab Promo si apre già filtrata su quella promo
  const [promoCerca, setPromoCerca] = useState('')
  // 12/10/2026 · ?tab=lucy-mail&vista=...&sezione=telegram e ?tab=segnali aprono le due tab (arrivo da avvisi e link)
  const [lucyMailDeep, setLucyMailDeep] = useState({ vista: '', sezione: '', canale: '' })
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search)
      const t = q.get('tab')
      if (t === 'lucy-mail' || t === 'segnali') {
        if (t === 'lucy-mail') setLucyMailDeep({ vista: q.get('vista') || '', sezione: q.get('sezione') || '', canale: '' })
        setActiveTab(t)
        window.history.replaceState(null, '', window.location.pathname)
        return
      }
      if (t !== 'promo') return
      if (q.get('mail_id')) setPromoPrefill(Object.fromEntries(q.entries()))
      if (q.get('cerca')) setPromoCerca(q.get('cerca') || '')
      setActiveTab('promo')
      window.history.replaceState(null, '', window.location.pathname)
    } catch {}
  }, [])
  const [teamSubTab, setTeamSubTab] = useState('promo')
  const [books, setBooks] = useState([])
  const [wallets, setWallets] = useState([])
  const [transactions, setTransactions] = useState([])
  const [totaleEsterni, setTotaleEsterni] = useState(0)
  const [contabilita, setContabilita] = useState([])
const [weeklySnapshots, setWeeklySnapshots] = useState([])
const [monthlySnapshots, setMonthlySnapshots] = useState([])
const [stimeCassa, setStimeCassa] = useState([])
const [annoStime, setAnnoStime] = useState(() => new Date().getFullYear())   // 28/11/2026: Contabilità per anno
const [preparaAnno, setPreparaAnno] = useState(null)
const [pendingRefresh, setPendingRefresh] = useState(false)
// Royalty clienti (tab Clienti): accordi e pagamenti, vedi RoyaltyPanel.jsx
const [royaltyAccordi, setRoyaltyAccordi] = useState([])
const [royaltyPagamenti, setRoyaltyPagamenti] = useState([])
const [royaltyModalCliente, setRoyaltyModalCliente] = useState(null)
// Risparmi Samu e Massi (tab Accantonamenti): movimenti e tassi, vedi RisparmiPanel.jsx
const [risparmiMovimenti, setRisparmiMovimenti] = useState([])
const [risparmiTassi, setRisparmiTassi] = useState([])
const [memoFutureNotes, setMemoFutureNotes] = useState([])
const [postItNotes, setPostItNotes] = useState([])
const [nuovoPostIt, setNuovoPostIt] = useState('')
const [postItEditingId, setPostItEditingId] = useState(null)
const [postItEditText, setPostItEditText] = useState('')
const [postItFloatPos, setPostItFloatPos] = useState(() => {
  try {
    const saved = localStorage.getItem('postItFloatPos')
    return saved ? JSON.parse(saved) : { x: null, y: null }
  } catch { return { x: null, y: null } }
})
const [postItMinimized, setPostItMinimized] = useState(() => {
  try { return localStorage.getItem('postItMinimized') === '1' } catch { return false }
})
const [postItDragging, setPostItDragging] = useState(false)
const postItDragOffset = React.useRef({ x: 0, y: 0 })
  const [dashboardSettings, setDashboardSettings] = useState({ accantonamento_royalty: 0, risparmi_samu_massi: 0, target_cassa: 0 })

const [stimeFilters, setStimeFilters] = useState({
  anno: new Date().getFullYear(),
  mese: new Date().getMonth() + 1
})

const [stimaForm, setStimaForm] = useState({
  anno: new Date().getFullYear(),
  mese: new Date().getMonth() + 1,
  voce: '',
  importo: '',
  stato: '',
  note: '',
  ordine: 0
})
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const [showBookModal, setShowBookModal] = useState(false)
  const [showWalletModal, setShowWalletModal] = useState(false)
  const [clienti, setClienti] = useState([])
  const [clientiEmail, setClientiEmail] = useState([])
  const [showClienteModal, setShowClienteModal] = useState(false)
  const [editingCliente, setEditingCliente] = useState(null)
  const [clienteForm, setClienteForm] = useState({ nome: '', email: '', telefono: '', sim_operatore: '', sim_importo: '', sim_giorno_scadenza: '', note: '' })
  const [showAdjustSaldoModal, setShowAdjustSaldoModal] = useState(false)
  const [showAdjustWalletSaldoModal, setShowAdjustWalletSaldoModal] = useState(false)
  const [showQuickBookTxModal, setShowQuickBookTxModal] = useState(false)

  const [selectedBook, setSelectedBook] = useState(null)
  const [selectedWallet, setSelectedWallet] = useState(null)
  const [bookForm, setBookForm] = useState({ nome: '', intestatario: '', saldo: '', note: '' })
  const [walletForm, setWalletForm] = useState({ nome: '', intestatario: '', saldo: '', note: '' })
  const [adjustSaldoForm, setAdjustSaldoForm] = useState({ nuovo_saldo: '', note: '' })
  const [pendingBookSaldi, setPendingBookSaldi] = useState({}) // { [bookId]: nuovoValore }
  const bookSaldoRefs = React.useRef({}) // { [bookId]: inputElement }

  const [adjustWalletSaldoForm, setAdjustWalletSaldoForm] = useState({ nuovo_saldo: '', note: '' })
  const [quickBookTxForm, setQuickBookTxForm] = useState({ tipo: 'versa', wallet_id: '', importo: '', note: '' })
  const [txForm, setTxForm] = useState({ tipo: '', da_tipo: '', importo: '', da_id: '', a_id: '', note: '', categoria_spesa: '' })

  const [bookFilters, setBookFilters] = useState({ nome: '', intestatario: '', saldoMin: '', saldoMax: '', nota: '', soloConNota: false })
  const [walletFilters, setWalletFilters] = useState({ nome: '', intestatario: '', saldoMin: '', saldoMax: '', nota: '', soloConNota: false })
  const [txFilters, setTxFilters] = useState({ tipo: '', azione: '', categoria: '', testo: '', importoMin: '', importoMax: '', dataFrom: '', dataTo: '' })
const [memoForm, setMemoForm] = useState({ data_reale: '', data_testo: '', importo: '', descrizione: '', colore: 'normal' })
const [isListening, setIsListening] = useState(false)
const [voiceTranscript, setVoiceTranscript] = useState('')
const [voiceStatus, setVoiceStatus] = useState('')
  const [isListeningContinuous, setIsListeningContinuous] = useState(false)
const [listBuffer, setListBuffer] = useState('')
const [profilazioneFilter, setProfilazioneFilter] = useState({ intestatario: '', book: '', livello: '' })
const [profilazioneSearch, setProfilazioneSearch] = useState('')
const [savingProfilo, setSavingProfilo] = useState({})
// Finestra "cosa vuoi profilare?" per i book con più profilazioni (es. Bet365)
const [sceltaVarianteBook, setSceltaVarianteBook] = useState(null)
// Finestra 🎰 Slot consigliate (lista Profiliamo): null = chiusa, altrimenti il testo dell'azione da cui è aperta
const [slotPopup, setSlotPopup] = useState(null)
// 12/10/2026 — PROFILIAMO ALLA GUIDA: per ogni book con conti 🟢 in profilazione, cosa fare oggi secondo Profiliamo (scritto da Lucy) + avviso se si discosta dal protocollo
const [profiliamoVoci, setProfiliamoVoci] = useState([])
const [profiliamoInfo, setProfiliamoInfo] = useState({ caricando: false, errore: '', quando: '', nota: '' })
const profiliamoTentato = React.useRef(false)
// Filtro della tab Clienti
const [clientiFiltro, setClientiFiltro] = useState({ testo: '', stato: 'tutti', royalty: 'tutti', ordine: 'sim' })
// Recupero conti limitati (tabella recupero_conti), vedi RecuperoConti.jsx
const [recuperiConti, setRecuperiConti] = useState([])
// 27/09/2026 — avvisi persistenti (tabella avvisi_conti), vedi AvvisiConti.jsx. null = non ancora caricati.
const [avvisiConti, setAvvisiConti] = useState(null)
// 01/10/2026 — sezione della tab Profilazione da aprire (dai pulsanti "Oggi" o dal banner della Dashboard)
const [sezioneDaAprire, setSezioneDaAprire] = useState(null)
// 14/10/2026: in Profilazione restano visibili solo Profilazioni mirate, scelta dei book e Archivio operazioni; gli altri pannelli lavorano in background (restano montati) e si gestiscono da "Oggi da fare"
const [mostraTuttiPannelli, setMostraTuttiPannelli] = useState(() => { try { return localStorage.getItem('profittracker_mostra_tutti_pannelli') === '1' } catch { return false } })
function cambiaMostraTutti() { setMostraTuttiPannelli(v => { const n = !v; try { localStorage.setItem('profittracker_mostra_tutti_pannelli', n ? '1' : '0') } catch {} return n }) }
const [pronoxDaFare, setPronoxDaFare] = useState(0)
const [regoleMant, setRegoleMantStato] = useState({})
const [profStandby, setProfStandbyStato] = useState(true)
PROF_STANDBY = profStandby
// movimenti che non stanno in lucy_bet_confermate: slot segnate da "Oggi da fare" e sessioni live
const [movimentiEsterni, setMovimentiEsterni] = useState(null)
const [rinviiSlot, setRinviiSlot] = useState(() => new Map())   // 29/12/2026: slot rimandate o sito offline
// servizi software sospesi (righe 'impostazione|servizio|<chiave>' in oggi_da_fare_stato)
const [sospensioni, setSospensioni] = useState({})
impostaSospensioni(sospensioni)
useEffect(() => {
  supabase.from('oggi_da_fare_stato').select('chiave,dettaglio').like('chiave', 'impostazione|servizio|%').then(({ data, error }) => {
    if (error) { console.warn('[Servizi] sospensioni non lette:', error.message); return }
    const out = {}
    for (const r of data || []) { try { out[String(r.chiave).split('|')[2]] = JSON.parse(r.dettaglio || '[]') } catch { /* riga rovinata: si ignora */ } }
    setSospensioni(out)
  })
}, [])
let mappaRecuperoCache = null
const mappaRecupero = { get: id => (mappaRecuperoCache ||= mappaMovimenti(movimentiConti(), lucyOggi())).get(id) }
useEffect(() => {
  const carica = async () => {
    try {
      const da = aggiungiGiorniLucy(new Date().toLocaleDateString('sv-SE'), -400)
      const [imp, lista, live, rinv] = await Promise.all([
        supabase.from('oggi_da_fare_stato').select('chiave').eq('chiave', CHIAVE_PROF_ATTIVA),
        supabase.from('oggi_da_fare_stato').select('chiave,giorno').eq('stato', 'fatto').like('chiave', 'conto|%').gte('giorno', da),
        supabase.from('live_sessioni').select('giorno,partecipanti').gte('giorno', da),
        supabase.from('oggi_da_fare_stato').select('chiave,giorno,rimanda_a').eq('stato', 'rimandato').eq('tag', 'slot').order('giorno', { ascending: true }),
      ])
      if (!rinv.error) setRinviiSlot(new Map((rinv.data || []).map(r => [String(r.chiave).split('|')[2], { giorno: r.giorno, a: r.rimanda_a }])))
      if (!imp.error) setProfStandbyStato(!(imp.data || []).length)
      const out = []
      for (const r of lista.data || []) out.push({ id: String(r.chiave).split('|')[2], data: r.giorno })
      for (const s of live.data || []) for (const x of s.partecipanti || []) out.push({ id: x?.id, data: s.giorno })
      setMovimentiEsterni(out)
    } catch (e) { console.warn('[Mantenimento] movimenti non letti:', e?.message || e); setMovimentiEsterni([]) }
  }
  carica()
  window.addEventListener('focus', carica)
  return () => window.removeEventListener('focus', carica)
}, [])
const setRegoleMant = (r) => { REGOLE_MANT = r || {}; setRegoleMantStato(REGOLE_MANT) }
useEffect(() => {
  supabase.from('regole_mantenimento').select('*').then(({ data, error }) => {
    if (!error && data) setRegoleMant(Object.fromEntries(data.map(r => [r.chiave, r])))
  })
}, [])
// 02/10/2026 — decisioni sulle bet degli incroci: SALTATA (non torna) o RIMANDATA (Lucy la ripropone)
const [lucyDecisioni, setLucyDecisioni] = useState([])
useEffect(() => {
  ;(async () => {
    const { data, error } = await supabase.from('lucy_decisioni').select('*')
      .gte('data', aggiungiGiorniLucy(new Date().toLocaleDateString('sv-SE'), -400)).order('creato', { ascending: true })
    if (!error) setLucyDecisioni(data || [])
  })()
}, [])
// 27/09/2026 — pausa profilazione
const [pauseProf, setPauseProfState] = useState([])
const [pausaForm, setPausaForm] = useState(null)   // { modo, ripresa } quando il pannello è aperto
// 28/09/2026 — PROFILAZIONI MIRATE
const [gruppiMirati, setGruppiMiratiState] = useState([])
const [fatteMirate, setFatteMirate] = useState([])
const setGruppiMirati = (v) => setGruppiMiratiState(prev => { const n = typeof v === 'function' ? v(prev) : v; MIRATE_IDS = new Set(n.filter(g => tipoMirata(g) === 'casino live').flatMap(g => (g.conti || []).map(String))); return n })
// 29/12/2026: tolto lo svuotamento una tantum delle mirate del 27/12. Il blocco era per singolo utente, quindi un altro accesso lo rieseguiva
// e cancellava i conti appena inseriti. La copia dei gruppi resta in oggi_da_fare_stato (chiave impostazione|mirate_svuotate_2026-12-27).
// 27/09/2026 — SALDI DA AGGIORNARE: conti usati (telefoni via Chrome, Lucy, registro manuale) dopo l'ultima verifica del saldo
const [bookAttivita, setBookAttivita] = useState([])
const [saldiDaAggAperto, setSaldiDaAggAperto] = useState(null)   // nome del book aperto nel pannello (null = solo i nomi dei book)
const [saldoRapido, setSaldoRapido] = useState({})
// 28/09/2026 — 📸 Leggi saldi con l'AI: { [book.id]: { stato, saldo, bonus, motivo, img } } + zoom della miniatura
const [lettureInCorso, setLettureInCorso] = useState('')
const [risultatiLettura, setRisultatiLettura] = useState(null)
// 14/10/2026 — ▶ LETTURA SALDI IN SEQUENZA: un book alla volta (apre sui telefoni, aspetta il login a mano, legge, conferma, prosegue)
// { fase: 'scelta'|'apertura'|'attesa'|'lettura'|'conferma'|'fine', elenco: [{ nome, nomi, sito, modo: 'apri'|'app'|'gia', on }], i, nota, riepilogo: [] }
const [seq, setSeq] = useState(null)
const [sceltaData, setSceltaData] = useState(null)   // 14/10/2026: finestra calendario { titolo, valore, minimo, etichettaAuto, onConferma }
// 28/09/2026 — 📈 Rendimento: somma dei delta delle correzioni saldo (manuali + automatiche) per cliente e per book
const [rendimento, setRendimento] = useState(null)   // { periodo, righe, caricando, cliente }   // { titolo, righe: [[chiave, esito]] }
const [zoomImg, setZoomImg] = useState(null)
// 29/09/2026 — 📷 screenshot di un telefono (salvato nella galleria del telefono + scaricabile dal Profit Tracker)
const [scatto, setScatto] = useState(null)   // { cerca, inCorso: nome, risultato: { nome, img, file, motivo } }
// 28/09/2026 — finestra "📱 Apri su telefoni": un book sui telefoni dei clienti che ce l'hanno
const [puliziaSel, setPuliziaSel] = useState(null)   // { cerca, esclusi: Set(nome), tutti: bool } finestra 🧹
  const [contattiBook, setContattiBook] = useState(null)   // 02/01/2027: null | { bookNome } ('' = elenco di tutti i book)
const [apriTel, setApriTel] = useState(null)   // + modo: 'chrome' | 'app', parola: nome dell'app   // { cerca, key, url, esclusi: Set(id), filtri: {...} }
// 27/09/2026 — registro di profilazione manuale
const [registroAperto, setRegistroAperto] = useState(false)
const [rapidoAperto, setRapidoAperto] = useState(false)   // 24/10/2026: Registra al volo
const [rapidoSolo, setRapidoSolo] = useState(false)   // 24/10/2026: aperto dal collegamento sul desktop: si vede solo la finestrella, poi la finestra si chiude
const [regFBook, setRegFBook] = useState('')   // 24/10/2026: filtri sull'elenco Registrazioni del Registro manuale
const [regFNome, setRegFNome] = useState('')
const [regFTipo, setRegFTipo] = useState('')
const [regForm, setRegForm] = useState({ cerca: '', bookIds: [], data: new Date().toLocaleDateString('sv-SE'), tipoOp: 'Sport', importo: '', descrizione: '', copreGiorno: true, cosa: '' })
// 24/10/2026 — "Registra al volo": Alt+R apre il Registro manuale; anche il link /profit-tracker?registra=1 (collegamento sul desktop di Windows)
useEffect(() => {
  const tasto = e => { if (e.altKey && !e.metaKey && (e.code === 'KeyR' || String(e.key).toLowerCase() === 'r')) { e.preventDefault(); setRapidoAperto(true) } }
  window.addEventListener('keydown', tasto, true)
  try {
    const u = new URL(window.location.href)
    if (u.searchParams.get('registra') === '1') { setRapidoAperto(true); setRapidoSolo(true); u.searchParams.delete('registra'); window.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash) }
  } catch {}
  return () => window.removeEventListener('keydown', tasto, true)
}, [])

// 24/10/2026 — Registra al volo dal PC (Alt+R, programma registra_rapido.py): le voci arrivano nella tabella registra_coda e le prende questa pagina,
// una alla volta, scrivendole nel Registro manuale con la stessa funzione del modulo (così non si sovrascrivono mai a vicenda).
// Una scheda che trova la voce già "presa" da un'altra scheda si ferma. Se la tabella non esiste ancora o non sei loggato, non fa niente.
const codaRef = useRef(null)
codaRef.current = async () => {
  if (!books.length) return
  let r
  try {
    const { data, error } = await supabase.from('registra_coda').select('*').eq('stato', 'attesa').order('id', { ascending: true }).limit(1)
    if (error) return
    r = (data || [])[0]
  } catch { return }
  if (!r) return
  const { data: presa } = await supabase.from('registra_coda').update({ stato: 'preso', preso_il: new Date().toISOString() }).eq('id', r.id).eq('stato', 'attesa').select('id')
  if (!presa || !presa.length) return
  const ids = Array.isArray(r.book_ids) ? r.book_ids.map(String) : []
  const libri = ids.map(id => books.find(b => String(b.id) === id)).filter(Boolean)
  let ok = false, motivo = '', resto = []
  if (!libri.length || libri.length !== ids.length) motivo = 'conto non trovato (forse eliminato)'
  else {
    // 28/10/2026: regola di Sergio — limitato = recupero; in profilazione SOLO se il conto lo è già (livello "attivo"); tutti gli altri
    // (mantenimento, senza livello, dormiente) = mantenimento. Così una registrazione non sposta più in Profilazione un conto normale.
    // 28/10/2026 (correzione): la classe si decide PER OGNI conto. Prima valeva quella del primo conto per tutti e un conto normale poteva finire in Profilazione.
    // Si registra un gruppo di conti della stessa classe alla volta; gli altri restano in coda e partono al giro dopo.
    const classe = b => b.profilo_livello === 'attivo' ? 'profilazione' : bookInRecuperoLimitato(b) ? 'recupero' : 'mantenimento'
    const cosa = classe(libri[0])
    const gruppo = libri.filter(b => classe(b) === cosa)
    resto = libri.filter(b => classe(b) !== cosa).map(b => String(b.id))
    ok = await registraProfilazioneManualeMulti({ libri: gruppo, data: new Date(r.creato).toLocaleDateString('sv-SE'), tipoOp: r.tipo_op || 'Sport', importo: r.importo || '', descrizione: r.nota || '', copreGiorno: true, cosa, senzaConferma: true })
    if (!ok) motivo = 'registrazione non riuscita (controlla importo e data)'
  }
  await supabase.from('registra_coda').update(ok && resto.length ? { stato: 'attesa', book_ids: resto, preso_il: null, messaggio: null } : { stato: ok ? 'fatto' : 'errore', messaggio: motivo || null }).eq('id', r.id)
  setTimeout(() => { if (codaRef.current) codaRef.current() }, 2000)   // altre voci in coda: dopo che la pagina ha aggiornato il registro
}
useEffect(() => {
  const t0 = setTimeout(() => { if (codaRef.current) codaRef.current() }, 5000)
  const t = setInterval(() => { if (codaRef.current) codaRef.current() }, 60000)
  return () => { clearTimeout(t0); clearInterval(t) }
}, [])
const setPauseProf = (righe) => { PAUSE_PROF = righe || []; setPauseProfState(PAUSE_PROF) }
// Appena un book ha "limitato bonus"/"limitato sport" nella nota, registra l'inizio del recupero (una volta sola).
const recuperiRegistratiRef = React.useRef(new Set())
useEffect(() => {
  if (!books.length) return
  const oggiIso = new Date().toLocaleDateString('sv-SE')
  const mancanti = []
  for (const b of books) for (const tipo of limitazioniDaNota(b.note)) {
    const k = `${b.id}|${tipo}`
    if (recuperiRegistratiRef.current.has(k)) continue
    recuperiRegistratiRef.current.add(k)
    if (!recuperiConti.some(r => String(r.book_id) === String(b.id) && r.tipo === tipo)) mancanti.push({ book_id: b.id, tipo, iniziato: oggiIso })
  }
  if (!mancanti.length) return
  supabase.from('recupero_conti').upsert(mancanti, { onConflict: 'book_id,tipo', ignoreDuplicates: true }).select()
    .then(({ data }) => { if (data && data.length) setRecuperiConti(prev => [...prev, ...data.filter(d => !prev.some(r => r.id === d.id))]) })
}, [books, recuperiConti])
// 27/12/2026 — recupero a mano: al terzo rifiuto il flag si spegne (richiamo dopo 90 giorni), e gli avvisi di recupero
// rimasti aperti su conti col flag spento si chiudono (restano nello storico)
const flagSpentiRef = React.useRef(new Set())
useEffect(() => {
  if (!recuperiConti.length) return
  const oggiIso = new Date().toLocaleDateString('sv-SE')
  for (const r of recuperiConti) {
    const marca = `${r.id}|${flagDal(r)}`
    if (!flagDal(r) || rifiutiDalFlag(r) < MAX_RIFIUTI || flagSpentiRef.current.has(marca)) continue
    flagSpentiRef.current.add(marca)
    supabase.from('recupero_conti').update(statoFlagSpento(r, dataRichiamo(oggiIso))).eq('id', r.id).select().single()
      .then(({ data, error }) => {
        if (error) { setErrorMessage('Recupero: ' + error.message); return }
        setRecuperiConti(prev => prev.map(x => x.id === data.id ? data : x))
        const b = books.find(x => String(x.id) === String(r.book_id))
        setMessage(`🔧 ${b ? `${b.nome} (${b.intestatario || '—'})` : 'Conto'}: ${MAX_RIFIUTI} rifiuti, recupero spento. Ti richiamo tra 90 giorni.`)
      })
  }
  const daChiudere = (avvisiConti || []).filter(a => a.stato === 'aperto' && a.tipo === 'recupero' && String(a.chiave || '').startsWith('rec|')
    && !['riprova_sport', 'riprova_max', 'richiamo', 'riapri'].includes(a.meta?.azione) && !flagSpentiRef.current.has('a' + a.id)
    && !recuperiConti.some(r => String(r.book_id) === String(a.book_id) && r.tipo === a.meta?.flusso && recuperoAttivo({ stato: r })))
  if (!daChiudere.length) return
  daChiudere.forEach(a => flagSpentiRef.current.add('a' + a.id))
  supabase.from('avvisi_conti').update({ stato: 'annullato', esito: 'recupero spento' }).in('id', daChiudere.map(a => a.id)).select()
    .then(({ data }) => { if (data) setAvvisiConti(prev => (prev || []).map(x => data.find(d => d.id === x.id) || x)) })
}, [books, recuperiConti, avvisiConti])
const [showAgendaPopup, setShowAgendaPopup] = useState(false)
const [agendaVista, setAgendaVista] = useState(false)
const [agendaAperto, setAgendaAperto] = useState(null)
const [popupAperto, setPopupAperto] = useState(null)
const [lucySportLoading, setLucySportLoading] = useState(false)
const [lucySportError, setLucySportError] = useState('')
const [lucySportProposte, setLucySportProposte] = useState([])
const [lucySportAggiornato, setLucySportAggiornato] = useState(null)
const [lucyLiveProposte, setLucyLiveProposte] = useState([])
const [lucySportNonCollocate, setLucySportNonCollocate] = useState([])
const [lucyTabellaAperta, setLucyTabellaAperta] = useState(false)
const [lucyLiveTabellaAperta, setLucyLiveTabellaAperta] = useState(false)
const [liveEsiti, setLiveEsiti] = useState({})   // gruppo live di oggi → 'giocata' | 'rimandata al gg/mm' (si vede nella Tabella Live)
const [lucyCostoMax, setLucyCostoMax] = useState(() => Number(localStorage.getItem('profittracker_lucy_costo_max') || 50))
  // 10/10/2026: massimo di incroci di MANTENIMENTO al giorno (rotazione: prima i conti fermi da più tempo)
  const [seguiProfiliamo, setSeguiProfiliamo] = useState(() => { try { return localStorage.getItem('profittracker_segui_profiliamo') !== '0' } catch { return true } })   // 13/10/2026: le bet di profilazione seguono i numeri di Profiliamo (se chiari)
  const [lucySoloConti, setLucySoloConti] = useState(() => { try { return localStorage.getItem('profittracker_lucy_solo_conti') !== '0' } catch { return true } })   // 14/10/2026: default attivo
  const [lucyIncrociMantMax, setLucyIncrociMantMax] = useState(() => { const n = Number(localStorage.getItem('profittracker_lucy_incroci_mant_max')); return Number.isFinite(n) && n >= 0 && localStorage.getItem('profittracker_lucy_incroci_mant_max') !== null ? n : 1 })
const [lucyCopMin, setLucyCopMin] = useState(() => { const v = Number(localStorage.getItem('profittracker_lucy_cop_min')); return v >= 50 && v <= 100 ? v : 85 })
const [lucyRinviate, setLucyRinviate] = useState([])
const [lucyOddsCrediti, setLucyOddsCrediti] = useState(() => {
  try { return JSON.parse(localStorage.getItem('profittracker_lucy_odds_crediti') || 'null') } catch { return null }
})
const [lucyOddsCacheInfo, setLucyOddsCacheInfo] = useState(null)
const [lucyPronoxDiag, setLucyPronoxDiag] = useState(null)
const [lucyForzaQuote, setLucyForzaQuote] = useState(false)
const [lucySync, setLucySync] = useState({ stato: 'init', msg: '' })
// 28/12/2026: gli avvisi di recupero si creano appena i dati sono caricati, anche senza aprire la scheda Profilazione
const recCreatiRef = useRef(new Set())
useEffect(() => {
  if (!books.length || !Array.isArray(avvisiConti) || (movimentiEsterni === null && lucySync?.stato !== 'errore')) return
  const oggi = lucyOggi()
  const righe = []
  for (const it of contiInRecupero(books, recuperiConti, getRecuperoProtocollo))
    for (const r of avvisiRecuperoConArretrati(it, oggi)) righe.push({ ...r, book_id: it.book.id })
  righe.push(...avvisiRiprovaSport(books, recuperiConti, oggi), ...avvisiRichiamo(books, recuperiConti, oggi), ...avvisiRiapri(books, recuperiConti, oggi))
  const nuove = righe.filter(r => !recCreatiRef.current.has(r.chiave) && !avvisiConti.some(a => a.chiave === r.chiave))
  if (!nuove.length) return
  nuove.forEach(r => recCreatiRef.current.add(r.chiave))
  const payload = nuove.map(r => ({ chiave: r.chiave, tipo: r.tipo, book_id: r.book_id != null ? String(r.book_id) : null, titolo: r.titolo, sottotitolo: r.sottotitolo || null, data_prevista: r.data_prevista || oggi, stato: 'aperto', meta: r.meta || {} }))
  supabase.from('avvisi_conti').upsert(payload, { onConflict: 'user_id,chiave', ignoreDuplicates: true }).select()
    .then(({ data, error }) => {
      if (error) { setErrorMessage('Errore avvisi recupero: ' + error.message); return }
      if (data && data.length) setAvvisiConti(prev => [...(prev || []), ...data.filter(d => !(prev || []).some(p => p.id === d.id))])
    })
}, [books, recuperiConti, avvisiConti, movimentiEsterni, lucySync])
const [lucyRecuperi, setLucyRecuperi] = useState([])
const [lucyQuoteManuali, setLucyQuoteManuali] = useState({})
const [lucyTabFiltro, setLucyTabFiltro] = useState('tutte')
// V55 — vista della scheda Profilazione: 'operativa' (pulita, di default) o 'completa' (come prima)
const [lucyVista, setLucyVista] = useState(() => { try { return localStorage.getItem('profittracker_vista_profilazione') === 'completa' ? 'completa' : 'operativa' } catch { return 'operativa' } })
const [gestioneContiAperta, setGestioneContiAperta] = useState(false)
const [impostazioniLucyAperte, setImpostazioniLucyAperte] = useState(false)
const [mostraLegendaMant, setMostraLegendaMant] = useState(false)
const [lucyTabSport, setLucyTabSport] = useState('tutti')
const [lucyConfermate, setLucyConfermate] = useState(() => {
  try { return JSON.parse(localStorage.getItem('profittracker_lucy_confermate') || '[]') } catch { return [] }
})
const [lucyStorico, setLucyStorico] = useState(() => {
  try { return JSON.parse(localStorage.getItem('profittracker_lucy_storico') || '[]') } catch { return [] }
})

  const [clientePromoAperto, setClientePromoAperto] = useState(null)
  const [promoFiltri, setPromoFiltri] = useState({ priorita: '', stato: '', mittente: '' })
  const [matrice, setMatrice] = useState([])
const [matriceFiltroVista, setMatriceFiltroVista] = useState('cliente') // 'cliente' | 'bookmaker'
const [matriceFiltroCliente, setMatriceFiltroCliente] = useState('')
const [matriceFiltroBook, setMatriceFiltroBook] = useState('')
const [matriceFiltroStato, setMatriceFiltroStato] = useState('DA APRIRE')
const [matriceAperto, setMatriceAperto] = useState(null)
const [docCliente, setDocCliente] = useState(null) // cliente aperto nel file manager
const [docFiles, setDocFiles] = useState([]) // file del cliente
const [docLoading, setDocLoading] = useState(false)
const [docUploading, setDocUploading] = useState(false)
const [puntiMoneteBooks, setPuntiMoneteBooks] = useState([])
const [puntiMoneteSaldi, setPuntiMoneteSaldi] = useState({})
const [puntiMoneteLoading, setPuntiMoneteLoading] = useState(false)
const [pmBooks, setPmBooks] = useState([])
const [pmSaldi, setPmSaldi] = useState({})
const [pmLoading, setPmLoading] = useState(true)
const [puntiMonetaCaricata, setPuntiMonetaCaricata] = useState(false)
const [matriceCaricata, setMatriceCaricata] = useState(false)
const [smsCaricato, setSmsCaricato] = useState(false)
const [speseCategoriaMese, setSpeseCategoriaMese] = useState([])
const [txLoadAll, setTxLoadAll] = useState(false)
const [speseMeseSelezionato, setSpeseMeseSelezionato] = useState(() => new Date().toISOString().slice(0, 7))
const [speseStorico, setSpeseStorico] = useState({}) // { 'YYYY-MM': [...tx] }
const [soglieBudget, setSoglieBudget] = useState({})
const [showSoglieEditor, setShowSoglieEditor] = useState(false)
const [pmNuovoBook, setPmNuovoBook] = useState({ nome: '', valorePunto: 0.001818, bookId: '' })
const [pmShowAggiungi, setPmShowAggiungi] = useState(false)

// SMS state
const [smsSelezionato, setSmsSelezionato] = useState(null)
const [smsClienti, setSmsClienti] = useState([])
const [smsFiltroCliente, setSmsFiltroCliente] = useState('')
const [smsFiltroDa, setSmsFiltroDa] = useState('')
const [smsFiltroDal, setSmsFiltroDal] = useState('')
const [smsFiltroAl, setSmsFiltroAl] = useState('')
const [showSmsPopup, setShowSmsPopup] = useState(false)
const [smsNuovi, setSmsNuovi] = useState([])
  // Credenziali
const [credenziali, setCredenziali] = useState([])
const [credenzialiLoading, setCredenzialiLoading] = useState(false)
const [credenzialiFiltro, setCredenzialiFiltro] = useState('')
const [showCredenzialeModal, setShowCredenzialeModal] = useState(false)
const [credenzialeForm, setCredenzialeForm] = useState({ book_id: '', bookmaker_manuale: '', intestatario_manuale: '', username: '', password: '', data_iscrizione: '', risposta_segreta: '', limite_settimanale: '', invio_documenti: false, note: '' })
const [credenzialeRivelata, setCredenzialeRivelata] = useState(null)
const [credenzialeRivelataLoading, setCredenzialeRivelataLoading] = useState(null)
  const [editingCredenziale, setEditingCredenziale] = useState(null)
const [generatoreCliente, setGeneratoreCliente] = useState('')
const [passwordLength, setPasswordLength] = useState(12)
const [passwordConSimboli, setPasswordConSimboli] = useState(true)
const [loginProposti, setLoginProposti] = useState([])
const [showImportModal, setShowImportModal] = useState(false)
const [testoCopiatoId, setTestoCopiatoId] = useState(null)
const [importTesto, setImportTesto] = useState('')
const [importInCorso, setImportInCorso] = useState(false)
const [importReport, setImportReport] = useState(null)
  useEffect(() => {
  loadData()
}, [])
  useEffect(() => { caricaLucyDaSupabase() }, [])
  // 20/10/2026: i saldi di book e wallet si rileggono dal database quando torni sulla scheda (o ci clicchi sopra)
  // dopo almeno 1 minuto dall'ultima lettura, così una pagina lasciata aperta non mostra saldi vecchi.
  // Si aggiorna solo il campo saldo: il resto dei dati (note, campi in modifica) resta com'è.
  useEffect(() => {
    let ultimaLettura = Date.now()
    let inCorso = false
    const aggiornaSaldi = async () => {
      if (inCorso) return
      inCorso = true
      try {
        const [b, w] = await Promise.all([
          tutteLeRighe(() => supabase.from('books').select('id,saldo').order('id', { ascending: true })),
          supabase.from('wallets').select('id,saldo').order('id', { ascending: true }),
        ])
        if (!b.error && b.data) {
          const m = new Map(b.data.map(x => [x.id, x.saldo]))
          setBooks(prev => prev.map(x => (m.has(x.id) ? { ...x, saldo: m.get(x.id) } : x)))
        }
        if (!w.error && w.data) {
          const m = new Map(w.data.map(x => [x.id, x.saldo]))
          setWallets(prev => prev.map(x => (m.has(x.id) ? { ...x, saldo: m.get(x.id) } : x)))
        }
        ultimaLettura = Date.now()
      } catch (e) { /* se fallisce si riprova alla prossima occasione */ }
      inCorso = false
    }
    const controlla = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - ultimaLettura < 60000) return
      aggiornaSaldi()
    }
    document.addEventListener('visibilitychange', controlla)
    window.addEventListener('focus', controlla)
    return () => {
      document.removeEventListener('visibilitychange', controlla)
      window.removeEventListener('focus', controlla)
    }
  }, [])
// 27/09/2026 — PAUSA PROFILAZIONE: caricamento; una pausa con data di ripresa passata si chiude da sola
useEffect(() => {
  supabase.from('profilazione_pause').select('*').order('inizio', { ascending: true }).then(async ({ data, error }) => {
    if (error) return
    let righe = data || []
    const oggiIso = new Date().toLocaleDateString('sv-SE')
    const daChiudere = righe.filter(p => !p.fine && p.ripresa_prevista && p.ripresa_prevista <= oggiIso)
    for (const p of daChiudere) {
      const { data: agg } = await supabase.from('profilazione_pause').update({ fine: p.ripresa_prevista }).eq('id', p.id).select().single()
      if (agg) righe = righe.map(x => x.id === agg.id ? agg : x)
    }
    setPauseProf(righe)
  })
}, [])
useEffect(() => {
  impostaPausaRecupero({
    giorni: (da, a) => giorniPausaBook(null, da, a),
    totale: () => pausaProfAttiva()?.modo === 'totale',
  })
}, [pauseProf])
// 24/10/2026 (Sergio): se un conto ha già mosso questa settimana (bet di Lucy o registrate a mano), il suo recupero settimanale non si ripropone
useEffect(() => {
  impostaMovimentiRecupero({ ultimo: (bookId) => ultimoMovimentoBookLucy(bookId) })
}, [lucyConfermate])
async function cambiaStandby() {
  const attiva = profStandby   // se ora è in standby la riattivo
  if (!window.confirm(attiva ? 'Riattivo la profilazione automatica (agenda e avvisi)?' : 'Metto la profilazione in standby? Livelli, cicli e storico restano salvati.')) return
  const uid = await lucyUserIdSync()
  const { error } = attiva
    ? await supabase.from('oggi_da_fare_stato').upsert({ user_id: uid, chiave: CHIAVE_PROF_ATTIVA, stato: 'fatto', giorno: lucyOggi(), aggiornato: new Date().toISOString() }, { onConflict: 'user_id,chiave' })
    : await supabase.from('oggi_da_fare_stato').delete().eq('chiave', CHIAVE_PROF_ATTIVA)
  if (error) { setErrorMessage('Impostazione non salvata: ' + error.message); return }
  setProfStandbyStato(!attiva)
}
async function avviaPausaProf(modo, ripresa) {
  const oggiIso = new Date().toLocaleDateString('sv-SE')
  if (ripresa && ripresa <= oggiIso) { setErrorMessage('La data di ripresa deve essere da domani in poi'); return }
  const cosa = modo === 'totale' ? 'TUTTA la profilazione (sport e casinò)' : 'la profilazione SPORT (slot e casinò continuano)'
  if (!window.confirm(`Metto in pausa ${cosa} da oggi${ripresa ? ` fino al ${ripresa.split('-').reverse().join('/')}` : ' finché non premi Riprendi'}?\n\nDurante la pausa: niente agenda né incroci di Lucy, nessuna bet arretrata.\nAlla ripresa cicli, 60 giorni del mantenimento e 14 giorni del recupero slittano dei giorni di pausa.`)) return
  const { data, error } = await supabase.from('profilazione_pause').insert([{ inizio: oggiIso, modo, ripresa_prevista: ripresa || null }]).select().single()
  if (error) { setErrorMessage('Pausa non salvata: lancia profilazione_pause.sql (' + error.message + ')'); return }
  setPauseProf([...PAUSE_PROF, data]); setPausaForm(null)
  setMessage(`⏸ Profilazione in pausa${ripresa ? ` fino al ${ripresa.split('-').reverse().join('/')}` : ''}`)
}
async function riprendiProf() {
  const p = pausaProfAttiva(); if (!p) return
  const oggiIso = new Date().toLocaleDateString('sv-SE')
  const gg = giorniTraLucy(p.inizio, oggiIso)
  if (!window.confirm(`Riprendo la profilazione da oggi?\nLa pausa è durata ${gg} ${gg === 1 ? 'giorno' : 'giorni'}: cicli e scadenze slittano di altrettanto.`)) return
  const { data, error } = await supabase.from('profilazione_pause').update({ fine: oggiIso }).eq('id', p.id).select().single()
  if (error) { setErrorMessage('Errore: ' + error.message); return }
  setPauseProf(PAUSE_PROF.map(x => x.id === data.id ? data : x))
  setMessage('▶ Profilazione ripresa')
}

// 27/09/2026 — attività dei conti rilevata sui telefoni (tabella book_attivita, scritta da /api/book-lavorati)
// 28/09/2026: si ricarica ogni minuto, così un book aperto sui telefoni compare nella lista senza ricaricare la pagina
useEffect(() => {
  const carica = () => {
    if (document.visibilityState !== 'visible') return
    const da = aggiungiGiorniLucy(new Date().toLocaleDateString('sv-SE'), -45)
    // 04/10/2026: Supabase restituisce al massimo 1000 righe per richiesta. Senza paginazione le attività
    // più recenti (quelle di oggi) restavano fuori e i conti appena usati non comparivano in "Saldi da aggiornare".
    ;(async () => {
      const tutte = []
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from('book_attivita').select('book_id,data,fonte,host,ultimo_visto').gte('data', da).order('id', { ascending: false }).range(from, from + 999)
        if (error) return
        tutte.push(...(data || []))
        if (!data || data.length < 1000) break
      }
      setBookAttivita(tutte)
    })()
  }
  carica()
  const t = setInterval(carica, 60000)
  document.addEventListener('visibilitychange', carica)
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', carica) }
}, [])
async function segnaSaldoVerificato(ids) {
  const lista = [...new Set((ids || []).map(Number))].filter(Boolean)
  if (!lista.length) return
  const oggiIso = new Date().toLocaleDateString('sv-SE')
  const ora = new Date().toISOString()   // 28/09/2026: anche l'ora, così un conto riusato più tardi nello stesso giorno ricompare
  const { error } = await supabase.from('books').update({ saldo_verificato_il: oggiIso, saldo_verificato_at: ora }).in('id', lista)
  if (error) { setErrorMessage('Saldo verificato non salvato: lancia saldi_orario.sql (' + error.message + ')'); return }
  setBooks(prev => prev.map(b => lista.includes(Number(b.id)) ? { ...b, saldo_verificato_il: oggiIso, saldo_verificato_at: ora } : b))
}
// Conti da ricontrollare: usati dopo l'ultima verifica del saldo (senza verifica: da lunedì scorso in poi)
function saldiDaAggiornare() {
  const oggiIso = new Date().toLocaleDateString('sv-SE')
  const g = new Date(oggiIso + 'T00:00:00').getDay()
  const lunediScorso = aggiungiGiorniLucy(oggiIso, -(((g + 6) % 7) + 7))
  const usi = new Map()   // book_id → Map(data → { fonti: Set, ultimo: ISO dell'ultimo utilizzo })
  const segna = (id, data, fonte, quando) => { if (!id || !data) return; const k = String(id); if (!usi.has(k)) usi.set(k, new Map()); const m = usi.get(k); if (!m.has(data)) m.set(data, { fonti: new Set(), ultimo: '' }); const g = m.get(data); g.fonti.add(fonte); const q = quando || `${data}T12:00:00Z`; if (q > g.ultimo) g.ultimo = q }
  for (const r of bookAttivita) segna(r.book_id, String(r.data).slice(0, 10), '📱', r.ultimo_visto ? new Date(r.ultimo_visto).toISOString() : null)
  for (const x of lucyConfermate) segna(x?.bookId, String(x?.data || '').slice(0, 10), x?.manualeProf ? '✍️' : '🎯', x?.creato ? new Date(x.creato).toISOString() : null)
  const out = []
  for (const b of books) {
    if (!b.nome || /punti e monete|in corso/i.test(b.nome)) continue
    const m = usi.get(String(b.id)); if (!m) continue
    const rif = b.saldo_verificato_il || lunediScorso
    const rifOra = b.saldo_verificato_at ? new Date(b.saldo_verificato_at).toISOString() : null
    // usato DOPO l'ultima verifica: con l'ora se c'è (anche nello stesso giorno), altrimenti per data
    const giorni = [...m.entries()].filter(([d, g]) => d <= oggiIso && (rifOra ? g.ultimo > rifOra : d > rif))
      .sort((a, c) => a[0].localeCompare(c[0])).map(([d, g]) => [d, g.fonti])
    if (!giorni.length) continue
    out.push({ book: b, giorni })
  }
  return out.sort((a, c) => String(a.book.intestatario || '').localeCompare(String(c.book.intestatario || '')) || String(a.book.nome).localeCompare(String(c.book.nome)))
}
// 28/09/2026 — AGENTE TELEFONI: apre un sito in Chrome sui telefoni di questi clienti (lo esegue lo script sul PC)
// 15/10/2026 — siti principali fissi: l'agente apre sempre la home del book, non l'ultimo indirizzo visitato
// (es. Snai finiva su areaprivata.snai.it, che dà 404). Solo i book non in elenco usano l'ultimo indirizzo visto.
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
function sitoBook(book) {
  const fisso = SITO_PRINCIPALE_BOOK[String(book.nome || '').toLowerCase().replace(/[^a-z0-9]/g, '')]
  if (fisso) return fisso
  const righe =bookAttivita.filter(r => String(r.book_id) === String(book.id) && r.host).sort((a, c) => String(c.data).localeCompare(String(a.data)))
  if (righe.length) return `https://${righe[0].host}/`
  const altro = bookAttivita.find(r => r.host && books.some(b => String(b.id) === String(r.book_id) && normalizzaBookKey(b.nome) === normalizzaBookKey(book.nome)))
  return altro ? `https://${altro.host}/` : `https://www.${String(book.nome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]/g, '')}.it/`
}
// indirizzo di un wallet (modificabile nella finestra prima di aprire)
function sitoWallet(nome) {
  const k = String(nome || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const noti = { paypal: 'https://www.paypal.com/myaccount/summary', skrill: 'https://account.skrill.com/', neteller: 'https://member.neteller.com/', revolut: 'https://app.revolut.com/', astropay: 'https://app.astropay.com/', satispay: 'https://web.satispay.com/' }
  const trovato = Object.keys(noti).find(x => k.includes(x))
  return trovato ? noti[trovato] : `https://www.${k}.com/`
}
// azione 'apri' = pagina in Chrome (url) · azione 'app' = l'app del book (url = parola, es. "sisal")
// silenzioso = true (lettura saldi in sequenza): niente conferma e restituisce una riga di resoconto per il banner
async function apriSuTelefoni(nomeBook, url, intestatari, azione = 'apri', silenzioso = false) {
  const nomi = [...new Set(intestatari.filter(Boolean))]
  if (!nomi.length) return silenzioso ? 'nessun telefono da aprire' : undefined
  const cosa = azione === 'app' ? `l'APP ${nomeBook} (parola "${url}")` : `${nomeBook} in Chrome (${url.replace(/^https?:\/\//, '').replace(/\/$/, '')})`
  if (!silenzioso && !window.confirm(`Apro ${cosa} sui telefoni di:\n${nomi.join('\n')}?`)) return
  if (!silenzioso || GRIGLIA_NELLA_SEQUENZA) grigliaMostra(nomi).then(g => {   // 21/10/2026: nella sequenza (silenzioso) la minigriglia resta ferma
    if (g && g.mancanti && g.mancanti.length) setErrorMessage(`🖥 Griglia: non trovo il telefono di ${g.mancanti.join(', ')} (vedi alias_griglia.json)`)
  })
  const { data, error } = await supabase.from('comandi_telefoni').insert([{ azione, url, intestatari: nomi }]).select().single()
  if (error) { setErrorMessage('Comando non inviato: lancia agente_telefoni.sql (' + error.message + ')'); return silenzioso ? 'comando non inviato: ' + error.message : undefined }
  setMessage(`📱 ${nomeBook}: apertura inviata a ${nomi.length} telefoni…`)
  // resoconto: lo script risponde di solito in pochi secondi; con tante app può servire un minuto
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 3000))
    if (i === 5) setMessage(`📱 ${nomeBook}: apertura in corso su ${nomi.length} telefoni…`)
    const { data: c } = await supabase.from('comandi_telefoni').select('stato,esito').eq('id', data.id).single()
    if (c?.stato === 'fatto') {
      const es = Object.entries(c.esito || {})
      const ok = es.filter(([, v]) => v === 'aperto').length
      const ko = es.filter(([, v]) => v !== 'aperto')
      if (ko.length) setErrorMessage(`📱 ${nomeBook}: aperto su ${ok} · non riuscito: ${ko.map(([n, v]) => `${n} (${v})`).join(', ')}`)
      else setMessage(`📱 ${nomeBook} aperto su ${ok} telefoni`)
      return silenzioso ? (ko.length ? `aperto su ${ok} · non riuscito: ${ko.map(([n, v]) => `${n} (${v})`).join(', ')}` : `aperto su ${ok} telefoni`) : undefined
    }
  }
  setErrorMessage(`📱 ${nomeBook}: nessuna risposta dal PC dei telefoni (lo script book_lavorati è acceso?)`)
  return silenzioso ? 'nessuna risposta dal PC dei telefoni (lo script book_lavorati è acceso?)' : undefined
}
// 01/10/2026 — 📱 APRI PIÙ CONTI INSIEME (gruppi live, sessioni live, incroci): una sola conferma,
// un comando per ogni book (ogni comando apre quel book sui telefoni dei suoi intestatari).
async function apriContiSuTelefoni(conti, titolo = 'il gruppo') {
  const perBook = new Map()
  for (const b of (conti || []).filter(Boolean)) {
    const k = String(b.nome || '').trim()
    if (!k || !b.intestatario) continue
    if (!perBook.has(k)) perBook.set(k, { url: sitoBook(b), nomi: new Set() })
    perBook.get(k).nomi.add(b.intestatario)
  }
  if (!perBook.size) return
  const elenco = [...perBook.entries()].map(([k, v]) => `${k}: ${[...v.nomi].join(', ')}`).join('\n')
  if (!window.confirm(`Apro ${titolo} sui telefoni?\n\n${elenco}`)) return
  const righe = [...perBook.entries()].map(([, v]) => ({ azione: 'apri', url: v.url, intestatari: [...v.nomi] }))
  // 13/10/2026: la griglia mostra solo i telefoni di questa operazione (se è accesa)
  grigliaMostra((conti || []).filter(b => b && b.intestatario).map(b => b.intestatario)).then(g => {
    if (g && g.mancanti && g.mancanti.length) setErrorMessage(`🖥 Griglia: non trovo il telefono di ${g.mancanti.join(', ')} (il nome sul telefono deve iniziare come il cliente: vedi alias_griglia.json)`)
  })
  const { data, error } = await supabase.from('comandi_telefoni').insert(righe).select('id')
  if (error) { setErrorMessage('Comando non inviato: ' + error.message); return }
  const ids = (data || []).map(r => r.id)
  setMessage(`📱 Apertura inviata: ${perBook.size} book…`)
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 3000))
    const { data: c } = await supabase.from('comandi_telefoni').select('stato,esito').in('id', ids)
    if ((c || []).length === ids.length && c.every(x => x.stato === 'fatto')) {
      const es = c.flatMap(x => Object.entries(x.esito || {}))
      const ko = es.filter(([, v]) => v !== 'aperto')
      if (ko.length) setErrorMessage(`📱 Aperti ${es.length - ko.length} · non riusciti: ${ko.map(([n, v]) => `${n} (${v})`).join(', ')}`)
      else setMessage(`📱 Tutto aperto: ${es.length} telefoni`)
      return
    }
  }
  setErrorMessage('📱 Nessuna risposta dal PC dei telefoni (lo script book_lavorati è acceso?)')
}
// 28/09/2026 — 🧹 Pulizia telefoni dal Profit Tracker (la esegue lo script sul PC, come pulizia_telefoni.bat)
// intestatari: [] = tutti i telefoni collegati (muletti compresi), altrimenti solo i telefoni di questi clienti
async function pulisciTelefoni(intestatari = []) {
  const quanti = intestatari.length ? `${intestatari.length} clienti:\n${intestatari.slice(0, 12).join(', ')}${intestatari.length > 12 ? '…' : ''}` : 'TUTTI i telefoni collegati (muletti compresi)'
  if (!window.confirm(`Pulizia di ${quanti}\n\n• chiude le schede di Chrome\n• chiude Chrome e libera la memoria\n• svuota la cache delle app\n• animazioni veloci\n\nLogin, cookie e password restano intatti. Dura circa un minuto.`)) return
  setPuliziaSel(null)
  const { data, error } = await supabase.from('comandi_telefoni').insert([{ azione: 'pulizia', url: '-', intestatari }]).select().single()
  if (error) { setErrorMessage('Comando non inviato: ' + error.message); return }
  setMessage('🧹 Pulizia telefoni avviata…')
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 3000))
    const { data: c } = await supabase.from('comandi_telefoni').select('stato,esito').eq('id', data.id).single()
    if (c?.stato === 'fatto') { setMessage(`🧹 Pulizia fatta su ${Object.keys(c.esito || {}).length} telefoni`); return }
  }
  setErrorMessage('🧹 Nessuna risposta dal PC dei telefoni (lo script book_lavorati è acceso?)')
}
// 📸 legge i saldi dei book APERTI sui telefoni (aperti a mano o dal Profit Tracker, login fatto a mano).
// filtro = nome del book (es. "Snai") per leggere solo quel book, '' = qualsiasi book aperto · nomi = [] per tutti i telefoni.
// Il server scrive i saldi da solo, con una riga "correzione automatica" in Transazioni.
// senzaConferma = true (lettura saldi in sequenza): parte subito e restituisce true se le letture sono arrivate, false altrimenti
async function leggiSaldiAperti(etichetta, filtro, nomi, senzaConferma = false) {
  const chi = nomi.length ? `${nomi.length} clienti` : 'tutti i telefoni'
  if (!senzaConferma && !window.confirm(`📸 Leggo i saldi ${filtro ? `di ${filtro} ` : ''}aperti su ${chi}?\n\nNon apre niente: fotografa il book che c'è in primo piano su ogni telefono e l'AI legge il saldo.\nPrima di scrivere ti mostro cosa ha letto e confermi tu (in Transazioni: "correzione automatica").`)) return false
  const { data, error } = await supabase.from('comandi_telefoni').insert([{ azione: 'leggi_saldi', url: filtro || '-', intestatari: [...new Set(nomi.filter(Boolean))] }]).select().single()
  if (error) { setErrorMessage('Comando non inviato: ' + error.message); return false }
  setLettureInCorso(etichetta)
  setMessage(`📸 Lettura saldi in corso (${chi})…`)
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 3000))
    const { data: c } = await supabase.from('comandi_telefoni').select('stato,esito').eq('id', data.id).single()
    if (c?.stato !== 'fatto') continue
    setLettureInCorso('')
    const righe = Object.entries(c.esito || {}).filter(([, e]) => e?.esito !== 'saltato')
    const n = t => righe.filter(([, e]) => e.esito === t).length
    setMessage(`📸 Letti: ${n('cambiato')} cambiati · ${n('invariato')} invariati · ${n('da controllare')} da controllare · ${n('non letto') + n('conto non trovato')} non letti — conferma nella finestra`)
    // preselezionati: cambiati e invariati; "da controllare" lo spunti tu se è giusto
    setRisultatiLettura({ titolo: `📸 Lettura saldi ${filtro ? `· ${filtro}` : ''}`, righe, sel: new Set(righe.filter(([, e]) => e.esito === 'cambiato' || e.esito === 'invariato').map(([k]) => k)), fatti: {} })
    return true
  }
  setLettureInCorso('')
  setErrorMessage('📸 Nessuna risposta dal PC dei telefoni (lo script book_lavorati è acceso?)')
  return false
}
// ✅ scrive le letture confermate: saldo + "correzione automatica" in Transazioni (prima la transazione, poi il saldo)
const GIORNI_SALDO_FERMO = 30   // saldo invariato da almeno tanti giorni → segnale: conto da usare (operazione spot)
// senzaConferma = true (pulsante "Scrivi e prosegui" della sequenza: il clic è già la conferma).
// Restituisce { agg, ver, err } (aggiornati, verificati, errori) oppure null se non ha scritto niente per scelta o mancanza di dati.
async function confermaLetture(senzaConferma = false) {
  const r = risultatiLettura; if (!r) return null
  const scelte = r.righe.filter(([k, e]) => r.sel.has(k) && e.book_id && e.saldo !== null && e.saldo !== undefined && !r.fatti[k])
  if (!scelte.length) return senzaConferma ? { agg: 0, ver: 0, err: 0 } : null
  const cambi = scelte.filter(([, e]) => Number(e.saldo) !== Number(e.prec))
  if (!senzaConferma && !window.confirm(`Confermo ${scelte.length} letture?\n\n${cambi.length} saldi da aggiornare (correzione automatica)\n${scelte.length - cambi.length} invariati (solo verificati)`)) return null
  const ora = new Date().toISOString(), oggiIso = new Date().toLocaleDateString('sv-SE')
  const fatti = { ...r.fatti }, nuoveTx = [], aggiornati = {}
  for (const [k, e] of scelte) {
    const book = books.find(b => String(b.id) === String(e.book_id)); if (!book) { fatti[k] = 'conto sparito'; continue }
    const prec = Number(book.saldo || 0), nuovo = Number(e.saldo)
    const verifica = { saldo_verificato_il: oggiIso, saldo_verificato_at: ora }
    if (nuovo !== prec) {
      const riga = { tipo: 'correzione automatica', importo: Math.abs(nuovo - prec), riferimento: `${book.nome}${book.intestatario ? ` (${book.intestatario})` : ''} | ${formatCurrency(prec)} -> ${formatCurrency(nuovo)}`, note: `Correzione automatica da lettura screenshot. Delta: ${formatCurrency(nuovo - prec)}`, data: ora, azione: 'auto_balance_adjustment' }
      let t = await supabase.from('transactions').insert([riga]).select().single()
      if (t.error) t = await supabase.from('transactions').insert([{ ...riga, tipo: 'correzione' }]).select().single()
      if (t.error) { fatti[k] = 'errore transazione: saldo non scritto'; continue }
      nuoveTx.push(t.data)
      const u = await supabase.from('books').update({ saldo: nuovo, ...verifica }).eq('id', book.id)
      if (u.error) { fatti[k] = 'errore saldo: ' + u.error.message; continue }
      aggiornati[book.id] = { saldo: nuovo, ...verifica, saldo_cambiato_at: ora }
      fatti[k] = '✅ aggiornato'
    } else {
      const u = await supabase.from('books').update(verifica).eq('id', book.id)
      if (u.error) { fatti[k] = 'errore: ' + u.error.message; continue }
      aggiornati[book.id] = verifica
      fatti[k] = '✓ verificato'
    }
  }
  if (nuoveTx.length) setTransactions(prev => [...nuoveTx, ...prev])
  setBooks(prev => prev.map(b => aggiornati[b.id] ? { ...b, ...aggiornati[b.id] } : b))
  setRisultatiLettura({ ...r, sel: new Set(), fatti })
  const agg = scelte.filter(([k]) => String(fatti[k] || '').startsWith('✅')).length
  const ver = scelte.filter(([k]) => String(fatti[k] || '').startsWith('✓')).length
  setMessage(`✅ ${Object.values(fatti).filter(x => x.startsWith('✅')).length} saldi aggiornati · ${Object.values(fatti).filter(x => x.startsWith('✓')).length} verificati`)
  return { agg, ver, err: scelte.length - agg - ver }
}
// ▶ LETTURA SALDI IN SEQUENZA (14/10/2026): per ogni book apre sui telefoni (la minigriglia mostra solo quelli), aspetta che fai il login a mano,
// poi "Leggi ora" fotografa i telefoni; controlli le letture e "Scrivi e prosegui" passa al book dopo. Nessun login automatico.
async function seqVaiA(i, s) {
  const el = s.elenco[i]
  if (!el) { setSeq({ ...s, i, fase: 'fine', nota: '' }); return }
  if (el.modo === 'gia') { setSeq({ ...s, i, fase: 'attesa', nota: 'Book già aperto da te: fai il login dove serve, poi premi "Leggi ora".' }); return }
  setSeq({ ...s, i, fase: 'apertura', nota: '' })
  const r = await apriSuTelefoni(el.nome, el.modo === 'app' ? el.nome : el.sito, el.nomi, el.modo === 'app' ? 'app' : 'apri', true)
  // se nel frattempo hai premuto Ferma (seq nullo) o sei già altrove, non tocco niente
  setSeq(prev => (prev && prev.i === i && prev.fase === 'apertura') ? { ...prev, fase: 'attesa', nota: `${r || 'aperto'} · fai il login dove serve, poi premi "Leggi ora".` } : prev)
}
async function seqLeggi(s) {
  const el = s.elenco[s.i]; if (!el) return
  setRisultatiLettura(null)
  setSeq({ ...s, fase: 'lettura', nota: '' })
  const ok = await leggiSaldiAperti(el.nome, el.nome, el.nomi, true)
  setSeq(prev => (prev && prev.i === s.i && prev.fase === 'lettura') ? { ...prev, fase: ok ? 'conferma' : 'attesa', nota: ok ? '' : 'Lettura non riuscita: controlla i telefoni e premi di nuovo "Leggi ora".' } : prev)
}
async function seqScriviEProsegui(s) {
  const el = s.elenco[s.i]; if (!el) return
  const esito = await confermaLetture(true)
  if (!esito) { setErrorMessage('Non ho scritto niente: le letture non sono più nella finestra. Premi "Rileggi".'); return }
  if (esito.err > 0) { setErrorMessage(`⚠️ ${el.nome}: ${esito.err} letture non scritte (guarda la finestra). Non proseguo: correggi o premi "Salta".`); return }
  setRisultatiLettura(null)
  seqVaiA(s.i + 1, { ...s, riepilogo: [...(s.riepilogo || []), { nome: el.nome, testo: `${esito.agg} aggiornati · ${esito.ver} verificati` }] })
}
function seqSalta(s) {
  const el = s.elenco[s.i]; if (!el) return
  const nonScritte = risultatiLettura ? risultatiLettura.righe.filter(([k, e]) => risultatiLettura.sel.has(k) && e.book_id && e.saldo !== null && e.saldo !== undefined && !risultatiLettura.fatti[k]).length : 0
  if (nonScritte && !window.confirm(`${el.nome}: ci sono ${nonScritte} letture selezionate non ancora scritte.\nSalto il book senza scriverle?`)) return
  setRisultatiLettura(null)
  seqVaiA(s.i + 1, { ...s, riepilogo: [...(s.riepilogo || []), { nome: el.nome, testo: 'saltato' }] })
}
function seqFerma() {
  setRisultatiLettura(null)
  setLettureInCorso('')
  setSeq(null)
}
// conto con saldo fermo: avviso "operazione spot" in plancia (resta finché non lo segni Fatto)
async function avvisoOperazioneSpot(bookId, giorni) {
  const book = books.find(b => String(b.id) === String(bookId)); if (!book) return
  const oggiIso = new Date().toLocaleDateString('sv-SE')
  const { data, error } = await supabase.from('avvisi_conti').insert([{ chiave: `spot|${book.id}|${oggiIso}`, tipo: 'nota', book_id: String(book.id), titolo: `Operazione spot: saldo fermo da ${giorni} giorni`, sottotitolo: `Saldo ${formatCurrency(Number(book.saldo || 0))} invariato: usa il conto`, data_prevista: oggiIso, stato: 'aperto', meta: { origine: 'saldo_fermo' } }]).select()
  if (error) { setErrorMessage(error.message.includes('duplicate') ? 'Avviso già creato oggi' : 'Errore avviso: ' + error.message); return }
  setAvvisiConti(prev => [...(prev || []), ...(data || [])])
  setMessage(`📌 Avviso creato in plancia: ${book.nome} (${book.intestatario || '—'})`)
}
// Le correzioni saldo registrano "Book (Cliente) | prima -> dopo": la loro somma è il risultato del gioco
// (versamenti e prelievi registrati hanno già mosso il saldo per conto loro).
const numeroEuro = t => { const x = String(t || '').replace(/[€\s]/g, '').replace(/\./g, '').replace(',', '.'); const n = Number(x); return Number.isFinite(n) ? n : null }
async function caricaRendimento(periodo) {
  setRendimento(prev => ({ ...(prev || {}), periodo, caricando: true, righe: prev?.righe || [] }))
  const oggi = new Date()
  const da = periodo === '7' ? new Date(Date.now() - 7 * 86400000)
    : periodo === '30' ? new Date(Date.now() - 30 * 86400000)
    : periodo === 'mese' ? new Date(oggi.getFullYear(), oggi.getMonth(), 1)
    : periodo === 'anno' ? new Date(oggi.getFullYear(), 0, 1) : new Date(2000, 0, 1)
  const righe = []
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await supabase.from('transactions').select('riferimento,data,tipo,azione')
      .in('azione', ['manual_balance_adjustment', 'auto_balance_adjustment']).gte('data', da.toISOString())
      .order('data', { ascending: false }).range(from, from + 999)
    if (error) { setErrorMessage('Rendimento: ' + error.message); break }
    for (const t of data || []) {
      const m = String(t.riferimento || '').match(/^(.*?)(?: \((.*)\))? \| (.*?) -> (.*)$/)
      if (!m) continue
      const prima = numeroEuro(m[3]), dopo = numeroEuro(m[4])
      if (prima === null || dopo === null) continue
      righe.push({ book: m[1].trim(), cliente: (m[2] || '—').trim(), delta: Math.round((dopo - prima) * 100) / 100, data: t.data, auto: t.azione === 'auto_balance_adjustment' })
    }
    if (!data || data.length < 1000) break
  }
  setRendimento(prev => ({ ...(prev || {}), periodo, caricando: false, righe }))
}
// 28/09/2026: cliente segnato "terminato" nella tab Clienti (per non proporre i suoi conti nelle scelte)
function clienteTerminato(intestatario) {
  const n = String(intestatario || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
  if (!n) return false
  return (clienti || []).some(c => c.terminato && String(c.nome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '') === n)
}
async function screenshotTelefono(nome) {
  setScatto(prev => ({ ...(prev || {}), inCorso: nome, risultato: null }))
  const { data, error } = await supabase.from('comandi_telefoni').insert([{ azione: 'screenshot', url: '-', intestatari: [nome] }]).select().single()
  if (error) { setErrorMessage('Comando non inviato: ' + error.message); setScatto(prev => ({ ...prev, inCorso: '' })); return }
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 2000))
    const { data: c } = await supabase.from('comandi_telefoni').select('stato,esito').eq('id', data.id).single()
    if (c?.stato !== 'fatto') continue
    const e = (c.esito || {})[nome] || {}
    if (e.stato !== 'ok') { setErrorMessage(`📷 ${nome}: ${e.motivo || 'screenshot non riuscito'}`); setScatto(prev => ({ ...prev, inCorso: '' })); return }
    setScatto(prev => ({ ...prev, inCorso: '', risultato: { nome, ...e } }))
    // l'immagine è grande: la tolgo dal comando una volta ricevuta
    supabase.from('comandi_telefoni').update({ esito: { [nome]: { stato: 'ok', file: e.file } } }).eq('id', data.id).then(() => {})
    return
  }
  setScatto(prev => ({ ...prev, inCorso: '' }))
  setErrorMessage('📷 Nessuna risposta dal PC dei telefoni (lo script book_lavorati è acceso?)')
}
// 25/11/2026 — 📷 screenshot di TUTTI i telefoni in un colpo: un comando per cliente inviato insieme, si controllano tutti insieme e le miniature
// compaiono man mano che arrivano (stessa tabella comandi_telefoni e stesso script del singolo)
async function screenshotTutti(nomiIn) {
  const visti = new Set()
  const nomi = nomiIn.filter(n => { const k = String(n).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, ''); if (!k || visti.has(k)) return false; visti.add(k); return true })
  if (!nomi.length) return
  setScatto(prev => ({ ...(prev || {}), inCorso: '', risultato: null, tutti: { nomi, res: {}, inCorso: true, scaduto: false } }))
  const { data, error } = await supabase.from('comandi_telefoni').insert(nomi.map(n => ({ azione: 'screenshot', url: '-', intestatari: [n] }))).select('id,intestatari')
  if (error) { setErrorMessage('Comandi non inviati: ' + error.message); setScatto(prev => ({ ...prev, tutti: null })); return }
  const idDi = new Map((data || []).map(c => [c.id, (c.intestatari || [])[0]]))
  const ricevuti = new Set()
  for (let giro = 0; giro < 150 && ricevuti.size < idDi.size; giro++) {   // fino a ~5 minuti
    await new Promise(r => setTimeout(r, 2000))
    const { data: righe } = await supabase.from('comandi_telefoni').select('id,stato,esito').in('id', [...idDi.keys()])
    const nuovi = {}
    for (const c of righe || []) {
      if (c.stato !== 'fatto' || ricevuti.has(c.id)) continue
      ricevuti.add(c.id)
      const nome = idDi.get(c.id)
      const e = (c.esito || {})[nome] || {}
      nuovi[nome] = e.stato === 'ok' ? { stato: 'ok', img: e.img, file: e.file } : { stato: 'ko', motivo: e.motivo || 'screenshot non riuscito' }
      // l'immagine è grande: la tolgo dal comando una volta ricevuta
      supabase.from('comandi_telefoni').update({ esito: { [nome]: { stato: e.stato || 'ko', file: e.file } } }).eq('id', c.id).then(() => {})
    }
    if (Object.keys(nuovi).length) setScatto(prev => prev?.tutti ? { ...prev, tutti: { ...prev.tutti, res: { ...prev.tutti.res, ...nuovi } } } : prev)
  }
  const mancanti = idDi.size - ricevuti.size
  setScatto(prev => prev?.tutti ? { ...prev, tutti: { ...prev.tutti, inCorso: false, scaduto: mancanti > 0 } } : prev)
  if (mancanti > 0) setErrorMessage(`📷 ${mancanti} telefoni non hanno risposto (lo script book_lavorati è acceso?)`)
}
function scaricaTuttiScreenshot(tutti) {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
  Object.entries(tutti.res).filter(([, r]) => r.stato === 'ok' && r.img).forEach(([nome, r], i) => {
    setTimeout(() => {
      const a = document.createElement('a')
      a.href = r.img; a.download = `screenshot_${nome.replace(/\s+/g, '_')}_${stamp}.${r.img.startsWith('data:image/png') ? 'png' : 'jpg'}`
      document.body.appendChild(a); a.click(); a.remove()
    }, i * 350)
  })
}
async function salvaSaldoRapido(book, invariato) {
  const oggiIso = new Date().toLocaleDateString('sv-SE')
  if (invariato) { await segnaSaldoVerificato([book.id]); setMessage(`✓ Saldo invariato: ${book.nome} (${book.intestatario || '—'})`); return }
  const nuovo = Number(String(saldoRapido[book.id] ?? '').replace(',', '.'))
  if (String(saldoRapido[book.id] ?? '').trim() === '' || Number.isNaN(nuovo) || nuovo < 0) { setErrorMessage('Scrivi il nuovo saldo'); return }
  const prec = Number(book.saldo || 0)
  if (nuovo !== prec) {
    let r = await updateSaldo('books', book.id, nuovo)
    if (r.error) { setErrorMessage('Errore saldo: ' + r.error.message); return }
    r = await salvaLogTransazione({ tipo: 'correzione', importo: Math.abs(nuovo - prec), riferimento: `${book.nome}${book.intestatario ? ` (${book.intestatario})` : ''} | ${formatCurrency(prec)} -> ${formatCurrency(nuovo)}`, note: `Correzione saldo (saldi da aggiornare). Delta: ${formatCurrency(nuovo - prec)}`, azione: 'manual_balance_adjustment' })
    if (r.data) setTransactions(prev => [r.data, ...prev])
    setBooks(prev => prev.map(b => b.id === book.id ? { ...b, saldo: nuovo } : b))
  }
  await segnaSaldoVerificato([book.id])
  setSaldoRapido(prev => { const n = { ...prev }; delete n[book.id]; return n })
  setMessage(`💾 ${book.nome} (${book.intestatario || '—'}): ${formatCurrency(nuovo)}`)
}

useEffect(() => {
  supabase.from('profilazioni_mirate').select('*').order('id').then(({ data, error }) => { if (!error) setGruppiMirati(data || []) })
  supabase.from('profilazioni_mirate_fatte').select('*').order('data', { ascending: false }).limit(2000).then(({ data, error }) => { if (!error) setFatteMirate(data || []) })
}, [])

// 27/09/2026 — CAMBIO GIORNO: se la pagina resta aperta da un giorno all'altro, si ricarica da sola
// (così partono fotografia del giorno, avvisi e recuperi della nuova giornata). Controllo ogni 5 minuti e quando
// torni sulla scheda; non ricarica mentre stai scrivendo in un campo.
useEffect(() => {
  const giornoCaricamento = new Date().toLocaleDateString('sv-SE')
  const controlla = () => {
    if (new Date().toLocaleDateString('sv-SE') === giornoCaricamento) return
    if (document.visibilityState !== 'visible') return
    const el = document.activeElement
    if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return
    window.location.reload()
  }
  const t = setInterval(controlla, 5 * 60000)
  document.addEventListener('visibilitychange', controlla)
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', controlla) }
}, [])

// 27/09/2026 — FOTOGRAFIA DEL GIORNO: al primo caricamento della giornata il Profit Tracker salva da solo le bet
// di profilazione sport previste oggi (stesse regole di Lucy), anche se gli incroci non vengono preparati.
// Così una giornata saltata non si perde: dal giorno dopo Lucy le ripropone come arretrate, in fondo al giro.
const fotoGiornoRef = React.useRef(false)
useEffect(() => {
  if (fotoGiornoRef.current || lucySync?.stato !== 'ok' || !books.length) return
  fotoGiornoRef.current = true
  const oggiL = lucyOggi()
  try { if (localStorage.getItem('pt_foto_attese') === oggiL) return } catch {}
  ;(async () => {
    try {
      const sportRx = /(sport|bet\b|scommess|superquote|doppia|exchange)/i
      const casinoRx = /(slot|casin[oò]|blackjack|roulette|numeri)/i
      const soloCasinoProf = b => /^(sisal|snai|pokerstars)$/i.test(String(b?.nome || '').toLowerCase().replace(/[^a-z0-9]/g, ''))
      const righe = []
      for (const book of books.filter(b => b.profilo_livello === 'attivo')) {
        const agenda = getAzioniOggi(book)
        if (!agenda || agenda.tipo === 'mantenimento') continue
        if (soloCasinoProf(book) || lucyMaiSport(book) || lucyNoSportInProfilazione(book)) continue
        let azione = (agenda.azioni || []).find(a => sportRx.test(a) && !casinoRx.test(a))
        if (!azione) azione = azioneSportDopoRicaricaLucy(book, agenda)
        if (!azione) continue
        const betRichieste = getNumeroBetRichieste(azione)
        const budgetTotale = variaBudgetGiornaliero(book, getBudgetSportTotale(book, azione))
        const stakes = distribuisciStakeVariabili(book, betRichieste, budgetTotale)
        for (let i = 0; i < betRichieste; i++) righe.push({ key: `${oggiL}|${book.id}|${i + 1}`, data: oggiL, book_id: String(book.id), bet_numero: i + 1, bet_richieste: betRichieste, stake: Number(stakes[i] || 0), budget_totale: Number(budgetTotale || 0), azione, rec: { book: book.nome, intestatario: book.intestatario, auto: true } })
      }
      if (righe.length) {
        const uid = await lucyUserIdSync()
        const { error } = await supabase.from('lucy_bet_attese').upsert(righe.map(r => ({ ...r, user_id: uid })), { onConflict: 'user_id,key', ignoreDuplicates: true })
        if (error) throw error
      }
      try { localStorage.setItem('pt_foto_attese', oggiL) } catch {}
    } catch (e) { console.warn('[Lucy] fotografia delle bet del giorno non riuscita:', e?.message || e) }
  })()
}, [lucySync, books])

// 27/09/2026 — RETE DI SICUREZZA LUCY
// 1) Se ieri (o prima) gli incroci sono stati preparati ma nessuna bet confermata, le bet attese non erano salvate
//    e sparivano: ora si salvano al primo caricamento del giorno dopo, così Lucy le ripropone.
// 2) Le bet di profilazione non fatte vengono riproposte da Lucy per LUCY_RECUPERO_MAX_GG giorni; oltre, invece di
//    sparire, diventano un avviso 🎯 in plancia che resta finché Sergio non lo segna Fatto.
const reteLucyRef = React.useRef(false)
useEffect(() => {
  if (profStandby || reteLucyRef.current || lucySync?.stato !== 'ok' || !Array.isArray(avvisiConti) || !books.length) return
  reteLucyRef.current = true
  ;(async () => {
    try {
      const raw = localStorage.getItem('profittracker_lucy_attese_oggi')
      const snap = raw ? JSON.parse(raw) : null
      if (snap && snap.data < lucyOggi() && !snap.salvato && Array.isArray(snap.righe) && snap.righe.length) {
        const uid = await lucyUserIdSync()
        const { error } = await supabase.from('lucy_bet_attese').upsert(snap.righe.map(r => ({ ...r, user_id: uid })), { onConflict: 'user_id,key', ignoreDuplicates: true })
        if (!error) localStorage.setItem('profittracker_lucy_attese_oggi', JSON.stringify({ ...snap, salvato: true }))
      }
    } catch (e) { console.warn('[Lucy] salvataggio attese del giorno prima fallito:', e?.message || e) }
    try {
      const oggiL = lucyOggi()
      const uid = await lucyUserIdSync()
      const { data: righe } = await supabase.from('lucy_bet_attese').select('*').eq('user_id', uid)
        .gte('data', LUCY_AZZERAMENTO > aggiungiGiorniLucy(oggiL, -365) ? LUCY_AZZERAMENTO : aggiungiGiorniLucy(oggiL, -365)).lt('data', aggiungiGiorniLucy(oggiL, -LUCY_RECUPERO_MAX_GG))   // 10/10/2026: niente arretrati prima dell'azzeramento
      const nuove = []
      for (const r of righe || []) {
        const book = books.find(b => String(b.id) === String(r.book_id))
        if (!book || book.profilo_livello !== 'attivo') continue            // ciclo finito o conto cambiato di stato
        if (giornoCopertoManuale(r.book_id, r.data)) continue
        const fatte = lucyConfermate.filter(x => String(x?.bookId) === String(r.book_id) && x.data === r.data && x.tipo === 'profilazione' && !x.recupero).length
        if (fatte >= Number(r.bet_numero)) continue
        if (lucyConfermate.some(x => x?.recuperoKey === r.key)) continue
        if (lucyDecisioni.some(d => d.decisione === 'saltata' && String(d.book_id) === String(r.book_id) && d.data === r.data)) continue // saltata da Sergio
        const chiave = `lucy|${r.key}`
        if ((avvisiConti || []).some(a => a.chiave === chiave)) continue
        nuove.push({ chiave, tipo: 'lucy', book_id: String(book.id), titolo: `Bet di profilazione non fatta dal ${String(r.data).split('-').reverse().join('/')} (bet ${r.bet_numero}${r.bet_richieste ? '/' + r.bet_richieste : ''}, ~${Math.round(Number(r.stake) || 0)}€)`, sottotitolo: r.azione ? String(r.azione).slice(0, 140) : null, data_prevista: new Date().toLocaleDateString('sv-SE'), stato: 'aperto', meta: { origine: 'lucy', key: r.key } })
      }
      if (nuove.length) {
        const { data } = await supabase.from('avvisi_conti').upsert(nuove, { onConflict: 'user_id,chiave', ignoreDuplicates: true }).select()
        if (data && data.length) setAvvisiConti(prev => [...(prev || []), ...data.filter(d => !(prev || []).some(p => p.id === d.id))])
      }
    } catch (e) { console.warn('[Lucy] rete di sicurezza bet arretrate:', e?.message || e) }
  })()
}, [lucySync, avvisiConti, books, lucyConfermate, profStandby])

// 10/10/2026 — AZZERAMENTO: gli avvisi 🎯 "Bet di profilazione non fatta" nati da giorni precedenti si chiudono una volta sola.
const azzeraAvvisiRef = React.useRef(false)
// ── Profiliamo alla guida: legge una volta al giorno da solo (poi solo con "↻ Aggiorna"), il risultato del giorno resta salvato nel browser ──
async function caricaProfiliamoAgenda(forza = false) {
  const chiave = `profiliamo-agenda-v2:${lucyOggi()}`
  if (!forza) {
    try {
      const c = JSON.parse(localStorage.getItem(chiave) || 'null')
      if (c && Array.isArray(c.voci)) { setProfiliamoVoci(c.voci); setProfiliamoInfo({ caricando: false, errore: '', quando: c.quando || '', nota: c.nota || '' }); return }
    } catch { /* niente cache */ }
  }
  // un "libro" = book + variante di protocollo del cliente (es. Goldbet · Casinò oppure Goldbet · VIP Live): ogni cliente si confronta col SUO protocollo
  const perNome = new Map()
  for (const b of books) {
    if (b.profilo_livello !== 'attivo') continue   // 28/10/2026: anche i limitati messi in profilazione
    const varianti = getVariantiProfilazione(b.nome) || []
    const variante = varianti.length ? (getVarianteProfilazione(b)?.label || '') : ''
    const k = `${b.nome}|${variante}`
    const x = perNome.get(k) || { id: `e${perNome.size + 1}`, nome: b.nome, variante, varianti: varianti.map(v => ({ label: v.label, desc: v.desc })), azioni: [] }
    for (const a of (getAzioniOggi(b)?.azioni || [])) if (!x.azioni.includes(a)) x.azioni.push(a)
    perNome.set(k, x)
  }
  if (!perNome.size) return
  setProfiliamoInfo(i => ({ ...i, caricando: true, errore: '' }))
  try {
    const r = await fetch('/api/accademia/profiliamo-agenda', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ libri: [...perNome.values()] }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j?.error || `errore ${r.status}`)
    const quando = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
    const nota = j.nota || (j.messaggi ? `${j.messaggi} messaggi letti` : '')
    setProfiliamoVoci(j.voci || [])
    setProfiliamoInfo({ caricando: false, errore: '', quando, nota })
    try { localStorage.setItem(chiave, JSON.stringify({ voci: j.voci || [], quando, nota })) } catch { /* niente cache */ }
  } catch (e) {
    setProfiliamoInfo(i => ({ ...i, caricando: false, errore: String(e?.message || e) }))
  }
}
useEffect(() => {
  if (profiliamoTentato.current || !books.length) return
  profiliamoTentato.current = true
  setTimeout(() => caricaProfiliamoAgenda(false), 6000)   // aspetta che il resto dei dati (bet confermate, pause) sia caricato, così il protocollo di oggi è completo
}, [books])   // eslint-disable-line react-hooks/exhaustive-deps

useEffect(() => {
  if (azzeraAvvisiRef.current || !Array.isArray(avvisiConti) || !avvisiConti.length) return
  azzeraAvvisiRef.current = true
  const ids = avvisiConti.filter(a => a.stato === 'aperto' && a.tipo === 'lucy' && a.meta?.origine === 'lucy' && String(a.meta?.key || '').slice(0, 10) < LUCY_AZZERAMENTO).map(a => a.id)
  // 12/10/2026: anche gli avvisi di recupero (contatti col supporto, verifiche, bet di recupero) con data precedente all'azzeramento
  const dataAvviso = (a) => String(a.data_prevista || '').slice(0, 10) || ((String(a.chiave || '').match(/\d{4}-\d{2}-\d{2}/) || [''])[0])
  const idsRec = avvisiConti.filter(a => a.stato === 'aperto' && a.tipo === 'recupero' && dataAvviso(a) && dataAvviso(a) < LUCY_AZZERAMENTO).map(a => a.id)
  const quando = LUCY_AZZERAMENTO.split('-').reverse().join('/')
  const chiudi = (lista, campi) => lista.length && supabase.from('avvisi_conti').update(campi).in('id', lista).select()
    .then(({ data }) => { if (data && data.length) setAvvisiConti(prev => (prev || []).map(a => data.find(d => d.id === a.id) || a)) })
  chiudi(ids, { stato: 'fatto', fatto_il: new Date().toLocaleDateString('sv-SE'), esito: `arretrato azzerato il ${quando}` })
  chiudi(idsRec, { stato: 'annullato', esito: `arretrato azzerato il ${quando}` })
}, [avvisiConti])

  // V55: il messaggio "Transazione eseguita correttamente" sparisce da solo dopo pochi secondi
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(''), 4500); return () => clearTimeout(t) }, [message])





// 19/11/2026 (Sergio): il book si scrive Eplay24, senza trattino. Anche se nel database c'e' ancora "Eplay24", in matrice e nei Book nuovi esce sempre Eplay24.
const nomeBookCanonico = n => (/^\s*e-?play24\s*$/i.test(String(n || '')) ? 'Eplay24' : n)
const CLASSI_BOOK = {
  A: ['bet365','snai','sisal','lottomatica','goldbet','planetwin365','eurobet','pokerstars'],
  B: ['netbet','bwin','betsson','william hill','stanleybet','eplay24','betfair'],
  B_CASINO: ['gioco digitale','starcasino','betflag','tombola','zonagioco','leovegas'],
  C: ['admiral','codere','betpoint','staryes','sportium','vincitu','marathonbet','domusbet','betpassion'],
}
const MANUTENZIONE = {
  A: { label: 'Serie A', frequenza: 'Bet 1 ogni 2 mesi (Slot 1 ogni 2 mesi se solo-casinò)', azioni: ['1 bet sportiva ogni 2 mesi (giorno random)', 'Se solo-casinò: 1 sessione slot 5-10€ ogni 2 mesi al posto della bet'] },
  B: { label: 'Serie B', frequenza: 'Bet 1 ogni 2 mesi (Slot 1 ogni 2 mesi se solo-casinò)', azioni: ['1 bet sportiva ogni 2 mesi (giorno random)', 'Se solo-casinò: 1 sessione slot 5-10€ ogni 2 mesi al posto della bet'] },
  C: { label: 'Serie C', frequenza: 'Bet 1 ogni 2 mesi (Slot 1 ogni 2 mesi se solo-casinò)', azioni: ['1 bet da 5-10€ ogni 2 mesi (giorno random)', 'Se solo-casinò: 1 sessione slot 5-10€ ogni 2 mesi al posto della bet'] }
}
function getClasseBook(nomeBook) {
  const nome = (nomeBook || '').toLowerCase().replace(/\.it$/, '').replace(/e-play24/g, 'eplay24').trim()
  for (const [classe, lista] of Object.entries(CLASSI_BOOK)) {
    if (lista.some(k => nome.includes(k))) return classe
  }
  return 'C'
}
function isSoloCasino(nomeBook) {
  // V45: confronto senza spazi né segni ("GiocoDigitale" = "gioco digitale", "Star Casino" = "starcasino")
  const nome = String(nomeBook || '').toLowerCase().replace(/\.it$/, '').replace(/[^a-z0-9]/g, '')
  return (CLASSI_BOOK['B_CASINO'] || []).some(k => nome.includes(String(k).replace(/[^a-z0-9]/g, '')))
}

// ══ LUCY SPORT — BOOK CHE NON DEVONO MAI GIOCARE SPORT ═══════════════════════════════
// Vale per le bet base, per le coperture di mantenimento, per gli extra e per i recuperi.
// Sono i SOLO-CASINÒ della classe B_CASINO qui sopra (gioco digitale, starcasino, betflag,
// tombola, zonagioco) più gli eventuali altri elencati in LUCY_BOOK_MAI_SPORT_EXTRA.
// Se un book di B_CASINO invece può fare sport, scrivilo in LUCY_BOOK_SPORT_CONSENTITI
// (nome senza spazi, minuscolo, es. 'betflag').
// ══ LUCY — REGOLE PER LA PROFILAZIONE (V49) ══════════════════════════════════════════════
//  · NetBet non va mai in profilazione (per ora): Lucy non lo usa né per lo sport né per il Live.
//  · Betsson in profilazione fa SOLO casinò: niente bet sportive di profilazione; in mantenimento
//    invece può fare bet sportive (protocollo e coperture).
const LUCY_BOOK_MAI_PROFILAZIONE = ['netbet']
// 26/09/2026: Betsson tolto — Sergio: "seguiamo la scheda alla lettera" (la scheda Profiliamo prevede 2-3 bet a quota 2.50)
const LUCY_BOOK_PROFILAZIONE_SOLO_CASINO = []
const LUCY_BOOK_MAI_SPORT_EXTRA = []
const LUCY_BOOK_SPORT_CONSENTITI = []
const normBookMaiSportLucy = s => String(s || '').toLowerCase().replace(/\.it$/, '').replace(/[^a-z0-9]/g, '')
function lucyMaiProfilazione(book) {
  const n = normBookMaiSportLucy(book?.nome)
  return !!n && LUCY_BOOK_MAI_PROFILAZIONE.some(k => n.includes(normBookMaiSportLucy(k)))
}
function lucyNoSportInProfilazione(book) {
  const n = normBookMaiSportLucy(book?.nome)
  return lucyMaiProfilazione(book) || (!!n && LUCY_BOOK_PROFILAZIONE_SOLO_CASINO.some(k => n.includes(normBookMaiSportLucy(k))))
}
// 26/09/2026: un conto "limitato sport" (nota) o con sport bloccato per sempre (books.sport_bloccato)
// non entra MAI negli incroci sport di Lucy (profilazione, mantenimento, coperture, extra). I "limitato bonus" sì.
// ─── PAUSA PROFILAZIONE ─────────────────────────────────────────────
// modo 'sport': si fermano profilazione e mantenimento sport (slot/casinò continuano). modo 'totale': si ferma tutto.
// I giorni di pausa NON contano: cicli di profilazione, 60 giorni del mantenimento e 14 giorni del recupero slittano.
function profiloCasinoPausa(book) {
  return lucyNoSportInProfilazione(book) || isSoloCasino(book?.nome) || /casin|slot|vip/i.test(String(getVarianteProfilazione(book)?.key || ''))
}
function finePausaProf(p) { return p.fine || (p.ripresa_prevista && p.ripresa_prevista <= lucyOggi() ? p.ripresa_prevista : null) }
function pausaProfAttiva() { const o = lucyOggi(); return PAUSE_PROF.find(p => o >= p.inizio && (!finePausaProf(p) || o < finePausaProf(p))) || null }
function pausaValePerBook(p, book) { return p.modo === 'totale' || !profiloCasinoPausa(book) }
function bookInPausaOggi(book) { const p = pausaProfAttiva(); return !!p && pausaValePerBook(p, book) }
// giorni di pausa che valgono per il conto nell'intervallo [da, a)
function giorniPausaBook(book, da, a) {
  if (!da || !a || da >= a || !PAUSE_PROF.length) return 0
  let n = 0
  for (const p of PAUSE_PROF) {
    if (book && !pausaValePerBook(p, book)) continue
    const f = finePausaProf(p) || a
    const s = p.inizio > da ? p.inizio : da, e = f < a ? f : a
    if (e > s) n += giorniTraLucy(s, e)
  }
  return n
}
// inizio del ciclo spostato in avanti dei giorni di pausa (il ciclo "si ferma" durante la pausa)
function inizioCicloEff(book) {
  const i = String(book.profilo_ciclo_inizio).slice(0, 10)
  return aggiungiGiorniLucy(i, giorniPausaBook(book, i, lucyOggi()))
}

function contoSportLimitato(book) {
  return !!book?.sport_bloccato || /limitat[oa]\s+sport/i.test(String(book?.note || ''))
}
// 10/10/2026 (Sergio): limitati del gruppo Eplay24 (Eplay24, Sportium, Betwin360): puntata massima 1 €,
// troppo poco per incroci e copertura; restano nel Masaniello di recupero a 1 € a bet
function eplayLimitato(book) {
  const n = String(book?.nome || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  return ['eplay24', 'sportium', 'betwin360'].some(k => n.includes(k)) && bookInRecuperoLimitato(book)
}
function lucyMaiSport(book) {
  if (contoSportLimitato(book) || eplayLimitato(book)) return true
  const n = normBookMaiSportLucy(book?.nome)
  if (!n) return false
  if (LUCY_BOOK_SPORT_CONSENTITI.some(k => n.includes(normBookMaiSportLucy(k)))) return false
  return [...(CLASSI_BOOK.B_CASINO || []), ...LUCY_BOOK_MAI_SPORT_EXTRA].some(k => n.includes(normBookMaiSportLucy(k)))
}
const AZIONI_ATTIVO = {
  'snai': {
    ricarica: ['Ricarica 200€ (settimane alterne)'],
    slot: ['Volume slot 30-40€ a spin bassi, alto RTP'],
    numeri: ['Live numeri 1k sui numeri'],
    sport: ['Bet sportiva VXT'],
    preleva: ['Preleva e lascia meno di 50€ (se saldo alto)']
  },
  'sisal': {
    ricarica: ['Ricarica 200€ (settimane alterne)'],
    slot: ['Volume slot 400-500€ — mine o alto RTP'],
    numeri: ['Live numeri 300-500€'],
    sport: ['Tutte le VXT disponibili'],
    preleva: ['Preleva strategico se saldo alto']
  },
  'pokerstars': {
    ricarica: ['Ricarica 200€ (settimane alterne)'],
    slot: ['Volume slot 400-500€ — mine o alto RTP'],
    numeri: ['Live numeri 300-500€'],
    sport: ['Tutte le VXT disponibili'],
    preleva: ['Preleva e lascia meno di 50€']
  },
  'bet365': {
    ricarica: ['Ricarica (Superquote: 5 volte a settimana)'],
    slot: ['Sport Expert: condizionata semplice'],
    numeri: ['Prepara multipla su Diretta.it — quota max 1.70'],
    sport: ['Bet Superquote 10-50€ — quota min 1.35, meglio live'],
    preleva: ['Verifica saldo']
  },
  'lottomatica': {
    ricarica: ['Ricarica conto'],
    slot: ['Sessione slot tradizionale'],
    numeri: ['Live numeri tradizionale'],
    sport: ['Bet sportiva — prova codici ricarica'],
    preleva: ['Preleva se opportuno']
  },
  'goldbet': {
    ricarica: ['Ricarica conto'],
    slot: ['Sessione slot'],
    numeri: ['Live numeri'],
    sport: ['Bet sportiva'],
    preleva: ['Preleva se opportuno']
  },
  'eurobet': {
    ricarica: ['Ricarica conto'],
    slot: ['Sessione slot — Main Sport'],
    numeri: ['Live numeri'],
    sport: ['Bet sportiva'],
    preleva: ['Preleva se opportuno']
  },
  'planetwin': {
    ricarica: ['Ricarica conto'],
    slot: ['Sessione slot — Main Sport'],
    numeri: ['Live numeri'],
    sport: ['Bet sportiva'],
    preleva: ['Preleva se opportuno']
  },
  'default': {
    ricarica: ['Ricarica conto (se prevista dal protocollo)'],
    slot: ['Sessione slot — spin bassi, alto RTP'],
    numeri: ['Live numeri'],
    sport: ['Bet sportiva / VXT'],
    preleva: ['Preleva strategico se saldo alto']
  }
}

function getAzioniAttivo(nomeBook) {
  const nome = (nomeBook || '').toLowerCase().replace(/\.it$/, '').trim()
  for (const [key, azioni] of Object.entries(AZIONI_ATTIVO)) {
    if (key !== 'default' && nome.includes(key)) return azioni
  }
  return AZIONI_ATTIVO['default']
}

function getAgendaAttivo(book, giorno, settimana) {
  const azioni = getAzioniAttivo(book.nome)
  // Ricarica: solo lun/mar/mer (giorni 1,2,3) — randomizzata tra questi
  const giornoRicarica = [1, 2, 3][hashBook(book.id, settimana * 10) % 3]
  // Slot: qualsiasi giorno tranne quello della ricarica
  const giorniSlot = [0,1,2,3,4,5,6].filter(g => g !== giornoRicarica)
  const giornoSlot = giorniSlot[hashBook(book.id, settimana * 10 + 1) % giorniSlot.length]
  // Numeri: qualsiasi giorno tranne ricarica e slot
  const giorniNumeri = [0,1,2,3,4,5,6].filter(g => g !== giornoRicarica && g !== giornoSlot)
  const giornoNumeri = giorniNumeri[hashBook(book.id, settimana * 10 + 2) % giorniNumeri.length]
  // Sport/VXT: qualsiasi altro giorno
  const giorniSport = [0,1,2,3,4,5,6].filter(g => g !== giornoRicarica && g !== giornoSlot && g !== giornoNumeri)
  const giornoSport = giorniSport[hashBook(book.id, settimana * 10 + 3) % giorniSport.length]
  // Preleva: qualsiasi altro giorno
  const giorniPreleva = [0,1,2,3,4,5,6].filter(g => g !== giornoRicarica && g !== giornoSlot && g !== giornoNumeri && g !== giornoSport)
  const giornoPreleva = giorniPreleva[hashBook(book.id, settimana * 10 + 4) % giorniPreleva.length]

  if (giorno === giornoRicarica) return azioni.ricarica
  if (giorno === giornoSlot) return azioni.slot
  if (giorno === giornoNumeri) return azioni.numeri
  if (giorno === giornoSport) return azioni.sport
  if (giorno === giornoPreleva) return azioni.preleva
  return null
}

// ============================================================
// NUOVI PROTOCOLLI ATTIVO — fonte: Profiliamo (aggiornamento luglio 2026)
// Si applicano SOLO a book con profilo_livello === 'attivo'.
// I book in mantenimento (A/B/C) restano sul sistema esistente sopra, invariato.
// ============================================================

const SLOT_CONSIGLIATE = {
  'Betsoft': ['Sugar Pop', 'Fruit Zen'],
  'Fazi': ['Tutte le "Hot 20, 40, 100"', 'Tutte le "Clover"', 'Tutte le "Crystal"', 'Tutte le "Turbo Hot"'],
  'Amusnet': ['Tutte le "Hot 20, 40, 100"', 'Golden Coins', 'Tutte le Extra Crown'],
  'Netent': ['Motorhead', 'Secret of Atlantis', 'Starburst', 'Tutte le Jack Hammer', 'Blood Suckers'],
  'Pragmatic': ['888 Dragon', 'Dragon Kingdom', 'Shining Hot 100'],
  'Endorphina': ['The Emirate Hit Slot'],
  'Habanero': ['Calaveras Explosivas', '12 Zodiac', 'Hot Summer'],
  'Thunderkick': ['1429 Uncharted Seas'],
  'Playtech': ['Halloween Fortune', 'Mr. Cashback', 'Desert Treasure', 'A Night Out', 'Lotto Madness'],
  'Games Global': ['9 Mask of Fire', '9 Pots of Gold', 'Diamond Inferno', 'Playboy Fortunes', '9 Mad Hats'],
  'Gioco Online': ['Pierino Tenta la Fortuna', 'Pigalle', 'Voodoo Curse'],
  'World Match': ['Re Mida', 'Banan King', 'Fruits Evolution', 'King Valley'],
  'Octavian': ['Scary Clown']
}

const PROTOCOLLO_STANDARD_SPORT = { ricarica: '50-100€', bet: '2-3 bet/sett da 10 a 25€', quotaMin: 1.35 }
const PROTOCOLLO_STANDARD_CASINO = { ricarica: '50-100€', slot: '50-100€ spin bassi' }
// CORREZIONE: quigioco, stanleybet, bwin, betfair, betpoint erano stati messi qui per errore —
// dal riscontro con gli screenshot originali hanno tutti template PROPRI, diversi dallo standard 50-100€.
const BOOK_SETTIMANA_MESE = ['dazn', 'eplay24', 'sportium', 'betwin360']
const BOOK_STANDARD = [
  'marathon', 'zonagioco', 'perlaplay', 'sunbet', 'betpassion',
  'giochi24', 'codere', 'vincitu', 'domusbet', 'daznbet', 'netwin', 'elabet', 'gioca7',
  'casino di venezia', 'staryes', 'bgame', 'stake', 'eplay24', 'betitaly',
  'totosi'
]

// Gruppo Lottomatica — Lottomatica / GoldBet / Planetwin365
// Profilazione Casinò: ciclo operativo 4 settimane, poi monitoraggio riservate.
const PROTOCOLLO_GRUPPO_LOTTOMATICA = {
  ricarica: '100€', live: '100€', slot: '100€', sport: '100€', settimane: 4,
  // 24/09/2026 — Profilazione Casinò (Profiliamo), uguale per Lottomatica, Goldbet e Planetwin365.
  // Scelta di Sergio: ricarica nello stesso giorno del Casinò Live, le 4 bet sport in un altro giorno.
  azioni: [
    'Giorno 1 (lun/mar/mer a rotazione): ricarica almeno 100€ + Casinò Live 100€ con almeno 3 amici (chi vince raddoppia) + 100€ slot spin basso',
    'Giorno 2 (un giorno successivo della settimana): Sport 100€ su 4 bet',
    'Usa tutte le valide per tutti',
    'Ripeti per 4 settimane',
    'Usa le riservate che arrivano e ripeti ogni 2 mesi',
    'Lottomatica e Goldbet: da fare se non stai profilando il conto con la VIP'
  ],
  recupero: [
    'Fai un volume di gioco blando 50-100€ su varie sezioni (Sport, Slot, Virtuali, ecc.)',
    "Cerca di fare bet 'piccole' e volumi su diversi giochi, comportati come un giocatore reale",
    "Accetta promozioni a caso, pur sapendo che non arriverà il bonus",
    'Contatta tramite chat o mail per info sulle promozioni: dai pareri da GIOCATORE, giraci intorno prima',
    'Una volta ottenute le info, richiedi la rivalutazione del conto gioco per tornare a giocare',
    'Se hai metodi di prelievo bloccati, chiedi anche lo sblocco nelle settimane successive per comodità',
    'Il conto può essere recuperato nel tempo: se ricevi picche, ripeti da capo senza pensarci troppo'
  ],
  // Profilazione VIP (Profiliamo) — solo Lottomatica e Goldbet
  vipLive: [
    'Ricarica 500€ anche su diverse ricariche',
    'GG1: 300€ casinò live + 200€ giochi offline (slot, bj, spin basso)',
    'GG2: 300€ casinò live + 200€ giochi offline (slot, bj, spin basso)',
    'GG3: 500€ casinò live totale su due bet + 300€ giochi offline (slot, bj, spin basso)',
    'Fai tutte le valide per tutti',
    'Ripeti altre 2 settimane · settimana 4: preleva e lascia 100-200€',
    'Fai almeno 2 conti in contemporanea · in fase profilativa accumula saldo',
    "Inizia la profilazione all'inizio del mese",
    'Se il conto passa VIP: usalo e dosalo in base alla ricezione promozionale (VIP senza promo)',
    'Se NON diventa subito VIP: usa il conto normalmente e ripeti il mese successivo'
  ],
  vipSenzaPromo: [
    'Ricarica almeno 1000€ su più ricariche',
    'Gioca a sezioni come da esempi',
    'Lunedì: 300€ Sport quota 2.50 in su',
    'Mercoledì: 300-400€ Casinò Live',
    'Giovedì: 500€ slot spin bassi + cashback',
    'Domenica: 150-200€ Virtuali, atteso su tante bet da 25€',
    'Lascia il conto fermo con poco saldo e controlla la inbox'
  ]
}
const BOOK_GRUPPO_LOTTOMATICA = ['planetwin365', 'planetwin', 'goldbet', 'lottomatica']

function getLivelloFedelta(nomeBook, key) {
  const n = getNomeNormalizzato(nomeBook)
  const book = n.includes('goldbet') ? LIVELLI_FEDELTA.goldbet : n.includes('lottomatica') ? LIVELLI_FEDELTA.lottomatica : null
  const liv = book?.livelli?.[key]
  return liv ? { ...liv, programma: book.programma } : null
}

// QuiGioco — template proprio (ciclo con fermo 14gg)
const PROTOCOLLO_QUIGIOCO = {
  ricarica: '50-100€', bet: '2-3 piccola da 10 a 25€ max', fermo: '14gg',
  azioni: ['Ricarica 50-100€', 'Gioca 2/3 bet piccola (da 10€ a 25€ max)', 'Sblocca il resto dei fondi su Virtuali come spiegato nella Entry, o Starburst/simili a spin basso', '2/3 giorni dopo: preleva e lascia tra 5€ e 20€ di saldo', 'Lascia il conto fermo e attendi', 'Se arrivano promo entro 14 giorni: falle e ripeti il giochino (già col saldo depositato per la promo)', 'Se NON arrivano: ripeti da capo fino a riceverle']
}

// Stanleybet — template proprio (ricarica min 50€, bet/gg, durata 1 mese)
const PROTOCOLLO_STANLEYBET = {
  ricaricaMin: '50€', betGg: '3-4', durata: '1 mese',
  azioniSport: ['Ricarica almeno 50€ a inizio settimana', 'Gioca 3/4 bet in un singolo giorno dopo la ricarica', 'Importo da 10 a 30€ massimo — quota minima 1.35, che si concludano in giornata/gg dopo', 'Ripeti per 1 mese ogni settimana', 'Utilizza le valide per tutti profittevoli'],
  azioniCasino: ['Ricarica almeno 50€ a inizio settimana', 'Gioca 50-100€ slot spin bassi (meglio 3/4 diverse) giorno dopo la ricarica', 'Ripeti per 1 mese ogni settimana', 'Utilizza le valide per tutti profittevoli'],
  gestione: ['Se vedi un calo nelle promozioni: ripeti da capo', 'Utilizza il buon senso nei prelievi'],
  recupero: ['Se limitato alle promozioni: vedi recupero stile Eurobet o Lottomatica e richiedi valutazione']
}

// Bwin — template proprio (ricarica min 30€, 3-4 bet/sett da 15-50€, 3 settimane)
const PROTOCOLLO_BWIN = {
  ricaricaMin: '30€', betSett: '3-4 da 15 a 50€', settimane: 3,
  azioni: ['Ricarica almeno 30€ a inizio settimana', 'Gioca 3/4 bet da 15 a massimo 50€ su incontri che giochi entro sera/gg dopo', 'Ripeti per 3 settimane', 'Utilizza le valide per tutti profittevoli'],
  gestione: ['Se non arrivano promozioni interessanti: preleva, lascia conto fermo con meno di 50€ e attendi 14gg', 'Se non arrivano promozioni interessanti: ripeti da capo', 'Utilizza il buon senso nei prelievi'],
  recupero: ['Se limitato alle promozioni: vedi recupero stile Eurobet o Lottomatica e richiedi valutazione', 'In alternativa se limitato alle puntate Sport: fai tante bet da 2€ in modo da sbloccarlo, successivamente chiedi in chat', 'Potresti anche attendere una promozione deposito e poi richiedere lo sblocco dei limiti, in quanto vuoi giocare allo Sport']
}

// Betfair / Betpoint — template Exchange proprio (20€ min, 2-3 bet/sett 5-20€, 3 settimane).
// NOTA: testo identico tra i due nello screenshot originale — probabile refuso Profiliamo,
// confermato da Sergio di tenerlo così com'è.
const PROTOCOLLO_BETFAIR = {
  ricaricaMin: '20€', betSett: '2-3 da 5-20€', settimane: 3,
  azioniSport: ['Ricarica almeno 20€', '2-3 scommesse a settimana da 5 a 20€ massimo', 'Ripetere per 3 settimane', 'Verificare eventuali promo in quanto non manda mail'],
  azioniCasino: ['Ricarica almeno 20€', '10-20€ slot per 3 giorni consecutivi a spin bassi', 'Ripetere per 3 settimane', 'Verificare eventuali promo in quanto non manda mail'],
  gestione: ['Da ripetere appena si vede un calo delle riservate, mediamente', "Tieni un Betfair che utilizzi solo per Exchange, così da non sbagliare e utilizzare match che giochi nello Sportbook e copri nell'Exchange"],
  recupero: ['Se limita alle promozioni: utilizza solo Exchange e tra un paio di mesi chiedi rivalutazione facendo lo gnorri (vedi esempi di Eurobet o Lotto)']
}
const BOOK_BETFAIR_EXCHANGE = ['betfair', 'betpoint']

// 24/09/2026 — SISAL (Profiliamo): Fase 1 (profilazione primaria), Fase 2 (accumulo volume), VIP (dopo Fase 1 e 2).
// Snai e PokerStars restano sul vecchio schema VIP Fase 1&2 finché non arrivano le loro schede.
const PROTOCOLLO_SISAL = {
  fase1: [
    'Ricarica almeno 100€ ogni settimana (se puoi movimenta il lunedì mattina, compresa la ricarica)',
    'Fai le valide per tutti, sia Sport che Casinò, quando disponibili',
    'Gioca almeno 150€ a settimana su 2/3 giorni consecutivi, offline e Casinò Live (VXT incluse)',
    '1 volta al mese gioca almeno 40€ Sport',
    'Ripeti ogni settimana: se arrivano promozioni usale per accumulare giocato',
    'Se NON arrivano promo dopo 6 settimane: preleva, lascia meno di 50€ e stai fermo (nessun movimento)',
    'N.B. Entra SEMPRE nel conto e verifica: raramente inviano mail per le promozioni'
  ],
  fase2: [
    'Ricarica almeno 100€ ogni settimana (se puoi movimenta il lunedì mattina, compresa la ricarica)',
    'Fai le valide per tutti, sia Sport che Casinò',
    'Aumenta i volumi oltre i 250€ a settimana su 2 giorni consecutivi, il resto dei giorni lascia sgonfiare il conto (offline e Casinò Live)',
    '1-2 volte al mese copri Sport da 50€ in su',
    'Se arrivano promozioni: usale e accumula giocato',
    'Se NON arrivano promo dopo 6 settimane: preleva, lascia meno di 50€ e stai fermo (nessun movimento)',
    'N.B. Entra SEMPRE nel conto e verifica: raramente inviano mail per le promozioni'
  ],
  vip: [
    'Accumula volumi nel tempo su una sezione principale e movimentazioni sporadiche sulle altre',
    'Il target del VIP è quello Casinò',
    'Il lunedì fai tutte le promozioni disponibili (cashback, Casinò Live, ecc.)',
    'Quando hai una promozione sul Casinò Live procedi sempre al raddoppio quando conveniente',
    'Ricarica almeno 200€ a settimana, anche in più ricariche',
    'Gioca per due giorni consecutivi (es. lun e mar) al Casinò Live da 300 a 500€ di volume totale',
    'Uno di questi due giorni fai volume di gioco su slot ad alto RTP da 200 a 300€',
    'Una volta ogni due settimane bet Sport da 40€ in su · una volta al mese 50-100€ ai Virtuali ad atteso',
    'Che vinci o che perdi poco importa, nel tempo si andranno ad assestare le posizioni',
    'Ripeti per 6 settimane, poi preleva, lascia meno di 50€ e lascia il conto fermo (controlla che non arrivi mail)',
    'Se arrivano promo VIP basta farle; quando non arrivano, se si è usato parecchio il conto, preleva e lascia fermo',
    'Se NON arrivano, ripeti da capo',
    'Prelievi: in fase di profilazione 1 al mese, poi dosati in base alla tua situazione (col VIP il prelievo diventa quasi immediato)'
  ],
  alzareVxt: [
    'Metodo 1: preleva e lascia meno di 50€ · lascia il conto fermo 14 giorni',
    'Entra nel conto e verifica se ci sono promo nella inbox o se i limiti si sono alzati',
    'Se dopo 14 giorni ancora non si sono alzati: usa il conto normalmente e fai 200€ slot a spin basso ogni settimana',
    'Fallo a rotazione con gli amici, così da non lasciare troppi conti fermi',
    'Metodo 2: utilizza ugualmente le promozioni e fai 200€ di slot extra tutte le settimane a spin basso'
  ],
  recupero: [
    'Se limitato alle promozioni: usa il recupero stile Eurobet o Lottomatica e richiedi la valutazione'
  ]
}

// 24/09/2026 — SNAI (Profiliamo): come Sisal Fase 1 e 2 ma SOLO CASINÒ (niente sport). Nessuna scheda VIP per ora.
const PROTOCOLLO_SNAI = {
  fase1: [
    'Ricarica almeno 100€ ogni settimana (se puoi movimenta il lunedì mattina, compresa la ricarica)',
    'Fai le valide per tutti Casinò quando disponibili',
    'Gioca almeno 150€ a settimana su 2/3 giorni consecutivi, offline e Casinò Live (VXT incluse)',
    'Ripeti ogni settimana: se arrivano promozioni usale per accumulare giocato',
    'Se NON arrivano promo dopo 6 settimane: preleva, lascia meno di 50€ e stai fermo (nessun movimento)',
    'N.B. Entra SEMPRE nel conto e verifica: raramente inviano mail per le promozioni'
  ],
  fase2: [
    'Ricarica almeno 100€ ogni settimana (se puoi movimenta il lunedì mattina, compresa la ricarica)',
    'Fai le valide per tutti Casinò',
    'Aumenta i volumi oltre i 250€ a settimana su 2 giorni consecutivi, il resto dei giorni lascia sgonfiare il conto (offline e Casinò Live)',
    'Se arrivano promozioni: usale e accumula giocato',
    'Se NON arrivano promo dopo 6 settimane: preleva, lascia meno di 50€ e stai fermo (nessun movimento)',
    'N.B. Entra SEMPRE nel conto e verifica: raramente inviano mail per le promozioni'
  ]
}

const PROTOCOLLI_VIP_FASE12 = {
  'sisal': { ricaricaSett: '100€+', giocatoSett: '200€+', sportMese: '40-50€' },
  'pokerstars': { ricaricaSett: '100€+', giocatoSett: '200€+', sportMese: '40€' },
  'snai': { ricaricaSett: '100€+', giocatoSett: '200€+', sportMese: '40-50€' }
}
const AZIONI_VIP_FASE12 = {
  fase1: ['Ricarica almeno {ricaricaSett} ogni settimana (movimenta, lunedì mattina compresa la ricarica)', 'Fai le valide per tutti sia Sport che Casinò quando disponibili', 'Gioca almeno {giocatoSett} ogni settimana su 2/3 giorni consecutivi offline e Cas. Live (le valide per tutti entrano nel conteggio)', '1 volta al mese gioca almeno {sportMese} Sport', 'Ripeti ogni settimana — se arrivano promozioni usale per accumulare giocato', 'Se NON arrivano promo dopo 6 settimane: preleva, lascia meno di 50€ e stai fermo (nessun movimento)', 'N.B. Entra nel conto e verifica: raramente inviano mail per le promozioni'],
  fase2: ['Ricarica almeno {ricaricaSett} ogni settimana (movimenta, lunedì mattina compresa la ricarica)', 'Fai le valide per tutti sia Sport che Casinò', 'Aumenta i volumi oltre i 300€ a settimana su 2gg consecutivi — il resto dei giorni lascia sgonfiare il conto (offline e Cas. Live)', '1/2 volte al mese copri Sport da 50€ in su', 'Se arrivano promozioni: usale e accumula giocato', 'Se NON arrivano promo dopo 6 settimane: preleva, lascia meno di 50€ e stai fermo (nessun movimento)', 'N.B. Entra nel conto e verifica: raramente inviano mail per le promozioni'],
  alzarePromo: [
    'Metodo 1: preleva e lascia meno di 50€, lascia conto fermo 14gg, entra nel conto e verifica se sono arrivate promo nella inbox o si sono alzati i limiti; se dopo 14gg ancora non si sono alzati, procedi a usare il conto normalmente e fai 200€ slot a spin basso ogni settimana. Fallo a rotazione con gli amici così da non lasciare troppi conti fermi',
    'Metodo 2: utilizza ugualmente le promozioni, fai giocato 200€ slot extra tutte le settimane a spin basso'
  ]
}

const PROTOCOLLI_VIP_LOTTO = {
  'goldbet': { ricarica: '1000€', slot: '500€', sport: '300€' },
  'lottomatica': { ricarica: '1000€', slot: '500€', sport: '300€' }
}
const AZIONI_VIP_LOTTO = {
  lottoVipLive: ['Ricarica 500€ anche su diverse ricariche', 'GG1: 300€ casinò live + 200€ giochi offline (slot, bj, spin basso)', 'GG2: 300€ casinò live + 200€ giochi offline (slot, bj, spin basso)', 'GG3: 500€ casinò live totale su due bet + 300€ giochi offline (slot, bj, spin basso)', 'Fai tutte le valide per tutti', 'Ripeti altre 2 settimane', 'Settimana 4 preleva, lascia 100-200€', 'Fai almeno 2 conti in contemporanea', 'In fase profilativa accumula saldo (preleva prima se ne hai bisogno, ovviamente)', "Inizia la profilazione all'inizio del mese", 'Se il conto passa VIP ottimo, usa il conto e dosalo in base alla ricezione promozionale (vedi VIP senza Promo)', 'Se il conto NON diventa subito VIP, utilizza il conto normalmente e ripeti il mese successivo'],
  vipSenzaPromo: ['Ricarica almeno 1000€ su + ricariche', 'Gioca a sezioni come da esempi', 'Lunedì 300€ sport quota 2.50 in su', 'Mercoledì 300-400€ casinò live', 'Giovedì 500€ slot spin bassi + cashback', 'Domenica 150-200€ virtuali atteso su tante bet da 25', 'Lascia conto fermo con poco saldo e controllo inbox']
}

const PROTOCOLLO_STARCASINO = {
  ricarica: 500, live: 1000, slot: '300',   // 26/09/2026: 300€ come nelle schede operative
  // 26/09/2026: riallineato alla scheda Profiliamo (live = 1000€ totali in due colpi da 500€)
  fase1: ['Deposita almeno 500', 'Gioca 1000€ totali (due colpi da 500€) al Casinò Live', 'Fai volume di 200-300 slot solite consigliate', 'Lascia conto fermo 14gg', "Consigliato iniziare Lunedì/Martedì", 'SE VINCI: dopo aver terminato il volume preleva e lascia meno di 50 — lascia conto fermo', 'SE PERDI: lascia conto fermo', 'Nei 14gg di fermo: se il conto risponde subito con promo Free Spin/Ricarica procedi a portarlo a casa; se il conto non risponde subito procedi col passaggio successivo', 'Una volta terminato: se il conto risponde, procedi a ripetere SOLO quando non arrivano promozioni in generale per almeno 1 mese; se il conto NON risponde, dai priorità ad altri conti e più avanti riprova'],
  gestioneConto: ['Se il conto dà parecchie promozioni settimanali (2 ricarica e free spin), salta qualche promozione ad esempio quella della domenica', 'Prima di prelevare fai un volume offline piccolo', "Quando è terminata la profilazione, evita di prelevare subito dopo il live", 'Prelievi consigliati quando ti servono i fondi, in quanto il prelievo è veloce'],
  recuperoContiLimitati: ['Limita solo la parte bonus', 'Puoi provare il recupero stile Lottomatica facendo un volume blando e richiedendo valutazione', 'Chiudere e riaprire al momento NON è consigliato', 'Quando parli con gli operatori fai lo gnorri', 'Cerca di far capire che vuoi giocare al loro sito su slot e giochi NON copribili', 'Accetta le promozioni anche se NON ti arriveranno i bonus']
}

const PROTOCOLLO_EUROBET = {
  // 26/09/2026: riallineato alla scheda Profiliamo "Eurobet · Profilazione Sport" rimandata da Sergio
  tecnica: 'Multipla', livelloVip: 'Classic', utilizzo: '2-3 gg/sett',
  profilazione: ['Raggiungi il Livello VIP "Classic" facendo volume di gioco nel mese (verificabile nel conto gioco)', 'Per il volume TOTALE utilizza le promozioni valide per tutti / riservate per volumi su Sport/Casinò', 'Extra volume: 2/3 bet Sport da 20 a 60€ — con storico puoi arrivare a bet da 150€+ per eventuali coperture', 'Raggiunto il VIP, usa le promozioni; se lo confermi nuovamente bene, altrimenti torna allo status standard', 'Allo status standard, controlla e utilizza le promozioni riservate quando sfruttabili', 'Se ritorni al VIP Classic perché ti hanno dato tante promozioni va bene ugualmente', "Facendo questo 'sali e scendi' diventi un bel cliente e il conto si auto-alimenta", 'In fase iniziale Sportiva, cerca un rating al 95% medio (controlla il matcher) o usalo come copertura', 'Se arrivano poche promozioni, fai nuovamente il Classic e ritorna allo status standard il mese successivo', 'N.B. Non è obbligatorio fare/mantenere il Classic ogni mese — dosalo in base alla tua situazione', "Cerca di utilizzare il conto 2/3 giorni alla settimana e concentra l'operatività"],
  recupero: ["Pazienza, può volerci 1 tentativo o 10, dipende dall'operatore che trovi", 'Se hai ricevuto limitazione con domiciliato, procedi a prelevare in quanto è una verifica', 'Fai 2/3 ricariche nel mese da 20€ in su', 'Fai un volume di gioco di 50-100€ su varie sezioni (Sport, Slot, Virtuali, ecc.)', "Cerca di fare bet 'piccole' e volumi su diversi giochi, comportati come un giocatore reale", 'Accetta promozioni a caso, pur sapendo che non arriverà il bonus', 'Contatta tramite chat o mail per info sulle promozioni: dai pareri da GIOCATORE, giraci intorno prima', 'Una volta ottenute le info, richiedi la rivalutazione del conto gioco per tornare a giocare', 'Se hai metodi di prelievo bloccati, chiedi anche lo sblocco nelle settimane successive per comodità', 'Il conto può essere recuperato nel tempo: se ricevi picche, ripeti da capo senza pensarci troppo']
}

const PROTOCOLLO_BETFLAG = {
  ricarica: 2000, giocato: 3000,
  azioni: ['Deposita almeno 2000', 'Gioca almeno 3000 su giochi offline lo stesso giorno', 'Alla notte preleva e lascia conto fermo due mesi', 'Se dopo 2 mesi arrivano promozioni usale e mantieni il conto semplicemente sbloccando il saldo + bonus', 'Se dopo 2 mesi ancora no promo, ripeti la profilazione', 'NON usare il conto neanche per bancare', "Dato l'importo elevato di ricarica, fallo solo su conti sani e amici vicini in caso di richiesta documenti"]
}

const PROTOCOLLO_MYLOTTERYPLAY = {
  ricaricheMese: '4+', slot: '50-100€ spin bassi',
  azioni: ['Ricarica 50€ almeno 4 volte al mese anche se hai saldo', 'Fai tutte le valide per tutti', 'Gioca 50-100€ extra a settimana Slot spin bassi'],
  gestione: ['Tutte le valide per tutti puoi farle', 'Usa il buon senso nei prelievi'],
  recupero: ['Se limitato alle promozioni: vedi recupero stile Eurobet o Lottomatica e richiedi valutazione']
}

// Bet365 — Profilazione Sportiva "Superquote" (caso speciale, non era nello schema standard)
const PROTOCOLLO_BET365 = {
  tecnica: 'Superquote', betSett: '10-15', ricaricheSett: '5/sett',
  finteRiservate: ['Tieni il conto attivo', 'Fai almeno una ricarica al mese', 'Fai almeno una bet sportiva da 20€ in su nel mese'],
  // 24/09/2026: tolti gli "800€ a settimana in Doppia" — il Bet365 Club non esiste più
  aumentoSuperquote: ['Almeno 10-15 bet a settimana da 10 a 50€ (varia importo) — quota minima 1.35, se puoi farle live meglio ancora', 'Ricarica almeno 5 volte nella settimana (anche se hai saldo) di qualsiasi importo — le bet possono essere fatte anche in un singolo giorno', 'N.B. Usa le coperture di importo più alto come mezzo per abbattere i costi', "Una volta che sale l'importo, mantieni il conto con qualche copertura nel mese"],
  aumentoSuperquotaA1: ['Fai coperture randomiche nel conto gioco', 'Almeno 2 a settimana e si rialzano in automatico'],
  recupero: ['NON DISPONIBILE se hai limitazione ai Bonus']
}

// 24/09/2026 — VARIANTI DI PROFILAZIONE: per alcuni book, quando lo metti in Profilazione, scegli COSA profilare.
// La scelta è salvata in books.profilo_variante. Il primo elemento è quello usato se la variante non è indicata.
const VARIANTI_PROFILAZIONE = {
  // Lottomatica e Goldbet (Planetwin365 ha solo la Casinò: nessuna scelta)
  gruppo_lottomatica_vip: [
    { key: 'casino', label: 'Casinò', desc: 'Profilazione Casinò: 4 settimane · giorno 1 ricarica 100€ + live 100€ + slot 100€ · giorno 2 sport 100€ su 4 bet' },
    { key: 'vip_live', label: 'VIP Live', desc: "4 settimane da inizio mese · ricarica 500€ · GG1-GG3 casinò live + giochi offline per 3 settimane · settimana 4 preleva" },
    { key: 'vip_senza_promo', label: 'VIP senza promo', desc: 'Conto già VIP: lun sport 300€ (q. 2.50+) · mer live 300-400€ · gio slot 500€ + cashback · dom virtuali 150-200€' },
  ],
  sisal: [
    { key: 'fase1', label: 'Fase 1 · Profilazione primaria', desc: 'Ricarica 100€/sett · almeno 150€/sett su 2-3 giorni consecutivi (offline + Casinò Live) · sport 40€ una volta al mese' },
    { key: 'fase2', label: 'Fase 2 · Accumulo volume', desc: 'Ricarica 100€/sett · oltre 250€/sett su 2 giorni consecutivi, poi il conto si sgonfia · sport 50€+ 1-2 volte al mese' },
    { key: 'vip', label: 'VIP (dopo Fase 1 e 2)', desc: 'Lunedì promo disponibili · ricarica 200€/sett · 2 giorni di Casinò Live 300-500€ + slot 200-300€ · 6 settimane poi fermo' },
  ],
  // PokerStars: stessa scheda di Sisal Fase 1 e 2 (sport compreso), nessuna scheda VIP per ora
  pokerstars: [
    { key: 'fase1', label: 'Fase 1 · Profilazione primaria', desc: 'Ricarica 100€/sett · almeno 150€/sett su 2-3 giorni consecutivi (offline + Casinò Live) · sport 40€ una volta al mese' },
    { key: 'fase2', label: 'Fase 2 · Accumulo volume', desc: 'Ricarica 100€/sett · oltre 250€/sett su 2 giorni consecutivi, poi il conto si sgonfia · sport 50€+ 1-2 volte al mese' },
  ],
  snai: [
    { key: 'fase1', label: 'Fase 1 · Profilazione primaria', desc: 'Solo casinò · ricarica 100€/sett · almeno 150€/sett su 2-3 giorni consecutivi (offline + Casinò Live)' },
    { key: 'fase2', label: 'Fase 2 · Accumulo volume', desc: 'Solo casinò · ricarica 100€/sett · oltre 250€/sett su 2 giorni consecutivi, poi il conto si sgonfia' },
  ],
  // Stanleybet: Profilazione Sport OPPURE Casinò (schede Profiliamo), ciclo di 1 mese
  stanleybet: [
    { key: 'sport', label: 'Sport', desc: '1 mese · ricarica 50€+ a inizio settimana · il giorno dopo 3/4 bet da 10 a 30€ (quota min 1.35)' },
    { key: 'casino', label: 'Casinò', desc: '1 mese · ricarica 50€+ a inizio settimana · il giorno dopo 50-100€ slot spin bassi (meglio 3/4 diverse)' },
  ],
  // DaznBet e gruppo Eplay24: due profilazioni alternative, entrambe una settimana al mese
  settimana_mese: [
    { key: 'sport', label: 'Sport', desc: 'Una settimana al mese: ricarica 50-100€ + 2/3 bet da 10 a 25€ (quota min 1.35)' },
    { key: 'casino', label: 'Casinò', desc: 'Una settimana al mese: ricarica 50-100€ + 50-100€ slot spin bassi' },
  ],
  bet365: [
    { key: 'superquote', label: 'Superquote', desc: '10-15 bet/sett da 10-50€ (quota min 1.35), ricarica 5 volte a settimana, 2 coperture randomiche/sett' },
    { key: 'finte_riservate', label: 'Finte riservate', desc: 'Conto attivo con il minimo: 1 ricarica al mese + 1 bet sportiva da 20€ in su al mese' },
  ],
}
function getVariantiProfilazione(nomeBook) {
  const tipo = getTipoProtocolloAttivo(nomeBook)
  if (tipo === 'gruppo_lottomatica') {
    const n = getNomeNormalizzato(nomeBook)
    if (!(n.includes('lottomatica') || n.includes('goldbet'))) return null
    // 03/11/2026: in più, la scelta del livello fedeltà da raggiungere ogni mese (Argento / Oro)
    const livelli = ['livello_argento', 'livello_oro'].map(key => {
      const l = getLivelloFedelta(nomeBook, key)
      const pi = pianoFedeltaSettimanale(l.base)
      const etichetta = key === 'livello_argento' ? 'Argento' : 'Oro'
      const sfumatura = l.nome !== etichetta ? ` (${l.nome})` : ''
      return { key, label: `Livello ${etichetta}${sfumatura}`, desc: `${l.programma} · ${l.base} Punti Base nel mese · doppie a quota totale 2.00+ per ${pi.sett}€ a settimana (${pi.n > 1 ? pi.n + ' doppie da ' : '1 doppia da '}${pi.importo}€)` }
    })
    return [...VARIANTI_PROFILAZIONE.gruppo_lottomatica_vip, ...livelli]
  }
  if (tipo === 'settimana_mese') return VARIANTI_PROFILAZIONE.settimana_mese
  if (tipo === 'vip_fase12') {
    const n = getNomeNormalizzato(nomeBook)
    return n.includes('sisal') ? VARIANTI_PROFILAZIONE.sisal : n.includes('snai') ? VARIANTI_PROFILAZIONE.snai : n.includes('pokerstars') ? VARIANTI_PROFILAZIONE.pokerstars : null
  }
  return VARIANTI_PROFILAZIONE[tipo] || null
}
// Tipo usato per la durata del ciclo e i promemoria di fine ciclo (tiene conto della variante)
function tipoCicloProfilazione(book) {
  const tipo = getTipoProtocolloAttivo(book?.nome)
  if (tipo !== 'gruppo_lottomatica') return tipo
  const v = getVarianteProfilazione(book)?.key
  if (v === 'vip_senza_promo') return null                    // continuativo, nessuna fine ciclo
  if (v === 'livello_argento' || v === 'livello_oro') return null   // 03/11/2026: obiettivo mensile continuativo
  if (v === 'vip_live') return 'gruppo_lottomatica_vip_live'  // 4 settimane, poi "è passato VIP?"
  return tipo
}
function getVarianteProfilazione(book) {
  const varianti = getVariantiProfilazione(book?.nome)
  if (!varianti) return null
  return varianti.find(v => v.key === book?.profilo_variante) || varianti[0]
}

const PROTOCOLLI_EXPERT = {
  'betsson': {
    // V54: in profilazione Betsson fa SOLO casinò (niente bet sportive: quelle stanno nel mantenimento)
    label: 'Betsson Expert',
    // 26/09/2026: riallineato alla scheda Profiliamo, alla lettera (promo BLACKJACK, non roulette; 2-3 bet a quota 2.50)
    azioni: ['3/4 promo Blackjack a settimana (es. Blackjack Evolution Cashback: entra con 200€ e gioca 100€ in un colpo unico)', 'Cashback 100%', 'Almeno 2 ricariche a settimana da 50€ in su', '2-3 bet da 15 a 25€ — quota minima 2.50', 'Appena ricevi le riservate, continua a fare le VXT + ricariche'],
    recupero: ['Se limitato alle promozioni: vedi recupero stile Eurobet o Lottomatica e richiedi valutazione']
  },
  'william hill': {
    // 26/09/2026: riallineato alla scheda Profiliamo "Profilazione Casinò Expert" (era letto "2/3 settimane a ruotare")
    label: 'William Hill Expert',
    azioni: ['Volume sulle promo per tutti 2-3 volte a settimana (ruote, es. Ruota dei Depositi)', 'Sblocco saldo offline (sulle slot pinnate)', 'Extra sblocco saldo 20-40€ su Blackjack offline', 'Se ricevi riservate nel weekend riduci i giocati generali'],
    recupero: ['Se limitato alle promozioni: vedi recupero stile Eurobet o Lottomatica e richiedi valutazione']
  },
  'netbet': {
    label: 'NetBet Expert',
    // 26/09/2026: riallineato alla scheda Profiliamo + schede operative (ricarica almeno 100€, saldo tra slot e casinò offline)
    // 27/09/2026: Casinò Expert e Profilazione Expert sono la stessa cosa (Sergio) → una sola profilazione; ricarica all'occorrenza
    azioni: ['Ricarica almeno 100€ all\'occorrenza e gioca il saldo tra slot (vedi lista) e casinò offline', 'Fai le promozioni VXT FUN 1/2 volte a settimana', 'Fai le cashback quando disponibili, almeno 1 volta a settimana', "Sblocca il saldo su diversi giochi ad alto RTP o metodi soliti — cerca di evitare di fare il cecchino e movimenta leggermente di più", 'Fallo solo sui conti che possono fornire diversi documenti nel caso peggiore', 'Preleva dopo aver fatto tutto offline, qualche giorno dopo', 'Finché manda VXT ripeti'],
    recupero: ['Se limitato alle promozioni: vedi recupero stile Eurobet o Lottomatica e richiedi valutazione']
  },
  'admiral': {
    label: 'AdmiralBet Expert',
    azioni: ['Ricarica almeno 500€', 'Gioca 400-500€ almeno con 4 amici sui numeri (se meno puoi procedere ugualmente, ma con maggior rischio book)', 'Il vincitore giocherà 200-300€ slot extra a spin bassi subito dopo', 'Fai 1 promo cashback disponibile per un importo minore nello stesso giorno', 'Alla notte preleva e lascia meno di 50€'],
    dueScenari: ['Arrivano riservate: utilizza tutte le riservate inviate', 'NON arrivano riservate: ripeti la settimana successiva'],
    gestione: ['Tieni conto fermo in attesa di nuove riservate per massimo 14gg', 'Ripeti appena vedi un calo nelle promo riservate, mediamente una volta ogni 2 mesi'],
    recupero: ['Se limitato alle promozioni: vedi recupero stile Eurobet o Lottomatica e richiedi valutazione']
  }
}

function getNomeNormalizzato(nomeBook) {
  return (nomeBook || '').toLowerCase().replace(/\.it$/, '').trim()
}

function getTipoProtocolloAttivo(nomeBook) {
  const nome = getNomeNormalizzato(nomeBook)
  if (nome.includes('starcasino')) return 'starcasino'
  if (nome.includes('eurobet')) return 'eurobet'
  if (nome.includes('betflag')) return 'betflag'
  if (nome.includes('bet365')) return 'bet365'
  if (nome.includes('mylotteryplay') || nome.includes('my lottery')) return 'mylotteryplay'
  if (nome.includes('quigioco')) return 'quigioco'
  if (nome.includes('stanleybet')) return 'stanleybet'
  if (nome.includes('bwin')) return 'bwin'
  if (BOOK_BETFAIR_EXCHANGE.some(k => nome.includes(k))) return 'betfair_exchange'
  if (BOOK_GRUPPO_LOTTOMATICA.some(k => nome.includes(k))) return 'gruppo_lottomatica'
  if (['sisal', 'pokerstars', 'snai'].some(k => nome.includes(k))) return 'vip_fase12'
  if (['betsson', 'william hill', 'netbet', 'admiral'].some(k => nome.includes(k))) return 'expert'
  // 26/09/2026 — schede Profiliamo "una settimana al mese" (Sport oppure Casinò): DaznBet e gruppo Eplay24 (Eplay24, Sportium, Betwin360)
  // 27/09/2026 — Totosì non ha scheda Profiliamo: protocollo interno di Sergio (Sport stile Eplay24, importi al 30%)
  if (nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes('totosi')) return 'totosi'
  if (BOOK_SETTIMANA_MESE.some(k => nome.replace(/[^a-z0-9]/g, '').includes(k))) return 'settimana_mese'
  if (BOOK_STANDARD.some(k => nome.includes(k))) return 'standard'
  return null
}

// ════════════════════════════════════════════════════════════════════
// RECUPERO CONTI LIMITATI (25/09/2026) — procedure dalle schede Profiliamo.
// tipo: 'bonus' (nota "limitato bonus") oppure 'sport' (nota "limitato sport"). Vedi RecuperoConti.jsx.
// ════════════════════════════════════════════════════════════════════
const VOLUME_BLANDO_SETTIMANALE = { frequenza: 'settimanale', testo: 'volume blando 15-25€ con bet/giocate piccole, comportati da giocatore normale (50-100€ nel mese)', sezioni: ['Sport', 'Slot', 'Virtuali', 'giochi offline'] }
function getRecuperoProtocollo(nomeBook, tipo) {
  const t = getTipoProtocolloAttivo(nomeBook)
  const n = getNomeNormalizzato(nomeBook)
  const LS = PROTOCOLLO_GRUPPO_LOTTOMATICA.recupero
  const stileLotto = (fonte) => ({ disponibile: true, fonte, nota: 'la scheda rimanda al recupero stile Eurobet / Lottomatica', passi: LS, periodica: VOLUME_BLANDO_SETTIMANALE })
  // Bet365 (indicazione di Sergio, 25/09/2026): una volta limitato o chiuso NON si recupera, qualunque limitazione
  if (t === 'bet365') return { disponibile: false, motivo: 'Bet365: una volta limitato o chiuso NON si recupera' }
  // 10/10/2026 (rettifica di Sergio): i limitati del gruppo Eplay24 (Eplay24, Sportium, Betwin360) fanno scommettere 1 € (non meno):
  // recupero stile Lottomatica come da scheda, con lo sport a puntate da 1 €.
  if (t === 'settimana_mese' && !n.includes('dazn')) return {
    ...stileLotto('Scheda gruppo Eplay24 (Profiliamo): recupero stile Lottomatica'),
    nota: 'il conto limitato fa puntare al massimo 1 €: bet sport da 1 €'
  }
  // 27/09/2026 (Sergio): Betpassion limitato bonus → come Bwin sport (bet da 2€ + richiesta di sblocco)
  if (tipo !== 'sport' && n.includes('betpassion')) return {
    disponibile: true, fonte: 'Regola Bwin sport (indicazione di Sergio)',
    passi: ['Fai tante bet da 2€ in modo da sbloccarlo', 'Successivamente chiedi in chat lo sblocco dei limiti sulle promozioni', 'In alternativa attendi una promozione deposito e poi richiedi lo sblocco'],
    periodica: { frequenza: 'settimanale', testo: 'tante bet da 2€ per sbloccare i limiti' },
    testoContatto: 'chiedi in chat lo sblocco dei limiti (vuoi giocare)'
  }
  // 27/09/2026 (Sergio): 888sport → recupero come Lottomatica
  if (tipo !== 'sport' && n.includes('888')) return { disponibile: true, fonte: 'Recupero Lottomatica (indicazione di Sergio)', passi: LS, periodica: VOLUME_BLANDO_SETTIMANALE }
  // 27/09/2026 (Sergio): Totosì → recupero del gruppo Eplay24 (stile Eurobet / Lottomatica)
  if (tipo !== 'sport' && t === 'totosi') return stileLotto('Recupero gruppo Eplay24 (indicazione di Sergio)')
  if (tipo === 'sport') {
    // 26/09/2026 (Sergio): la regola di recupero sport della scheda Bwin vale per TUTTI i limitati sport
    return {
      disponibile: true, fonte: t === 'bwin' ? 'Scheda Bwin (Profiliamo)' : 'Regola Bwin (Profiliamo), estesa a tutti i limitati sport',
      passi: ['Fai tante bet da 2€ in modo da sbloccarlo', 'Successivamente chiedi in chat lo sblocco dei limiti sulle puntate sport', 'In alternativa attendi una promozione deposito e poi richiedi lo sblocco dei limiti, perché vuoi giocare allo Sport'],
      periodica: { frequenza: 'settimanale', testo: 'tante bet sport da 2€ per sbloccare i limiti' },
      testoContatto: 'chiedi in chat lo sblocco dei limiti sulle puntate sport (vuoi giocare allo Sport)'
    }
  }
  // tipo bonus / promozioni
  if (t === 'eurobet') return {
    disponibile: true, fonte: 'Scheda Eurobet (Profiliamo)', passi: PROTOCOLLO_EUROBET.recupero,
    periodica: { frequenza: 'mensile', volte: 3, testo: 'ricarica da 20€ in su e gioca bet piccole, da giocatore reale (volume 50-100€ nel mese)', sezioni: ['Sport', 'Slot', 'Virtuali'] }
  }
  if (t === 'betfair_exchange') return {
    disponibile: true, fonte: 'Scheda Betfair (Profiliamo)',
    passi: ["Usa il conto solo per l'Exchange", 'Tra un paio di mesi chiedi la rivalutazione facendo lo gnorri (vedi esempi di Eurobet o Lottomatica)'],
    periodica: null, primoContattoGiorni: 60,
    testoContatto: 'sono passati 2 mesi: chiedi la rivalutazione del conto facendo lo gnorri'
  }
  if (t === 'starcasino') return { disponibile: true, fonte: 'Scheda StarCasino (Profiliamo)', passi: PROTOCOLLO_STARCASINO.recuperoContiLimitati, periodica: VOLUME_BLANDO_SETTIMANALE }
  if (t === 'gruppo_lottomatica') return { disponibile: true, fonte: 'Scheda Lottomatica / Goldbet / Planetwin365 (Profiliamo)', passi: LS, periodica: VOLUME_BLANDO_SETTIMANALE }
  if (t === 'vip_fase12') return stileLotto(n.includes('snai') ? 'Scheda Snai (Profiliamo)' : n.includes('pokerstars') ? 'Scheda PokerStars (Profiliamo)' : 'Scheda Sisal (Profiliamo)')
  if (t === 'stanleybet') return stileLotto('Scheda Stanleybet (Profiliamo)')
  if (t === 'quigioco') return stileLotto('Scheda QuiGioco (Profiliamo)')
  if (t === 'betflag') return stileLotto('Scheda BetFlag (Profiliamo)')
  if (t === 'expert' && n.includes('william hill')) return stileLotto('Scheda William Hill (Profiliamo)')
  if (t === 'expert' && n.includes('admiral')) return stileLotto('Scheda AdmiralBet (Profiliamo)')
  if (t === 'expert' && n.includes('betsson')) return stileLotto('Scheda Betsson (Profiliamo)')
  if (t === 'expert' && n.includes('netbet')) return { ...stileLotto('Scheda NetBet (Profiliamo)'), passi: [...LS, 'Richiedi la valutazione del conto (scheda NetBet)'], testoContatto: 'contatta il supporto da GIOCATORE e richiedi la valutazione del conto (scheda NetBet)' }
  if (t === 'mylotteryplay') return stileLotto('Scheda MyLotteryPlay (Profiliamo)')
  if (t === 'bwin') return stileLotto('Scheda Bwin (Profiliamo)')
  if (t === 'settimana_mese') return stileLotto(n.includes('dazn') ? 'Scheda DaznBet (Profiliamo)' : 'Scheda gruppo Eplay24 (Profiliamo)')
  return { disponibile: false, motivo: 'Manca la scheda di recupero di questo book: manda lo screenshot Profiliamo' }
}

// V48 — GIORNATA DI RICARICA: se oggi un conto ricarica e l'agenda non elenca altre azioni sport, la ricarica serve per
// giocare, quindi il conto entra nella tabella con il protocollo sport del suo bookmaker. Vale per Bwin, Stanleybet e
// Betfair Exchange. Il gruppo Lottomatica (Lottomatica/Goldbet/Planetwin365) non serve qui: la sua azione di ricarica
// contiene già lo sport del giorno stesso ("... + muovi il conto lo stesso giorno: Sport 50€ su 2 bet").
const SPORT_DOPO_RICARICA_LUCY = {
  bwin: 'Gioca 3/4 bet da 15 a 50€ max su incontri che giochi entro sera/gg dopo',
  betfair_exchange: '2-3 scommesse Exchange da 5-20€ (sport)'
}
function azioneSportDopoRicaricaLucy(book, agenda) {
  const azioni = agenda?.azioni || []
  if (!azioni.some(a => /ricaric/i.test(a))) return null
  if (azioni.some(a => /(slot|casin[oò]|blackjack|roulette|numeri)/i.test(a))) return null   // ricarica per il casinò
  return SPORT_DOPO_RICARICA_LUCY[getTipoProtocolloAttivo(book?.nome)] || null
}

function getAgendaAttivoV2(book, giorno, settimana) {
  const nome = getNomeNormalizzato(book.nome)
  const tipo = getTipoProtocolloAttivo(book.nome)
  if (!tipo) return null
  // V52: giorno di ricarica casuale (lun/mar/mer) per conto e per settimana, in TUTTI i protocolli con ricarica:
  // non ricaricano tutti lo stesso giorno (se capita a più conti insieme non è un problema).
  const hsTipo = k => hashStrLucy(`${book.id}|${book.nome}|${book.intestatario}|sett${settimana}|${tipo}|${k}`)

  if (tipo === 'settimana_mese' || tipo === 'totosi') {
    const isDazn = nome.includes('dazn')
    const isTotosi = tipo === 'totosi'
    const etichetta = book.nome || 'Conto'
    // 26/09/2026 — schede Profiliamo DaznBet: Profilazione Sport OPPURE Casinò (variante), sempre UNA settimana al mese.
    // La settimana cambia per conto e per mese; ricarica lun/mar/mer, la giocata in un giorno successivo della stessa settimana.
    const varDazn = isTotosi ? 'sport' : (getVarianteProfilazione(book)?.key || 'sport')
    const oggiD = new Date()
    const anno = oggiD.getFullYear(), mese = oggiD.getMonth()
    const hsM = k => hashStrLucy(`${book.id}|${book.nome}|${book.intestatario}|${anno}-${mese}|${isDazn ? 'dazn' : 'settmese'}|${k}`)
    const lunedi = []
    for (let d = 1; d <= new Date(anno, mese + 1, 0).getDate(); d++) if (new Date(anno, mese, d).getDay() === 1 && d + 6 <= new Date(anno, mese + 1, 0).getDate() + 0) lunedi.push(d)
    if (!lunedi.length) return null
    const lun = lunedi[hsM('sett') % lunedi.length]             // lunedì della settimana scelta
    const giornoRic = lun + (hsM('ric') % 3)                     // lun, mar o mer
    const giornoBet = giornoRic + 1 + (hsM('bet') % (lun + 6 - giornoRic))   // un giorno dopo, entro la domenica
    const oggiNum = oggiD.getDate()
    // Le aggiunte "VXT / alto RTP / cambia importo tra gli amici" vengono dalle schede operative di DaznBet
    // schede operative: DaznBet e Eplay24 variano la ricarica tra gli amici e fanno le VXT della settimana;
    // slot ad alto RTP (DaznBet) o a spin bassi (Eplay24); copertura sport su Bet365 (DaznBet) o AdmiralBet (Eplay24)
    if (isTotosi && oggiNum === giornoRic) return [`${etichetta}: ricarica 15-30€ — varia l'importo tra gli amici (settimana di profilazione sport del mese · protocollo interno)`]
    if (isTotosi && oggiNum === giornoBet) return [`${etichetta}: gioca 2/3 bet da 3 a 8€ — quota min 1.35, refertazione entro sera/gg dopo`]
    if (oggiNum === giornoRic) return [`${etichetta}: ricarica 50-100€ — varia l'importo tra gli amici (settimana di profilazione ${varDazn === 'casino' ? 'casinò' : 'sport'} del mese)`]
    if (oggiNum === giornoBet) return varDazn === 'casino'
      ? [`${etichetta}: gioca 50-100€ slot ${isDazn ? 'spin bassi ad alto RTP' : 'a spin bassi'} (vedi lista) + partecipa alle VXT della settimana · usa le valide per tutti se disponibili`]
      : [`${etichetta}: gioca 2/3 bet da 10 a 25€ — quota min 1.35, refertazione entro sera/gg dopo · usa le VXT se disponibili`]
    return null
  }

  if (tipo === 'standard') {
    const giornoRicarica = [1, 2, 3][hashBook(book.id, settimana * 10 + 50) % 3]
    const giorniSlot = [0, 1, 2, 3, 4, 5, 6].filter(g => g !== giornoRicarica)
    const giornoSlot = giorniSlot[hashBook(book.id, settimana * 10 + 51) % giorniSlot.length]
    const giorniSport = [0, 1, 2, 3, 4, 5, 6].filter(g => g !== giornoRicarica && g !== giornoSlot)
    const giornoSport = giorniSport[hashBook(book.id, settimana * 10 + 52) % giorniSport.length]

    if (giorno === giornoRicarica) return [`Ricarica ${PROTOCOLLO_STANDARD_SPORT.ricarica}`]
    if (giorno === giornoSlot) return [`Gioca ${PROTOCOLLO_STANDARD_CASINO.slot}`]
    if (giorno === giornoSport) return [`Gioca ${PROTOCOLLO_STANDARD_SPORT.bet} — quota min ${PROTOCOLLO_STANDARD_SPORT.quotaMin}, refertazione entro sera/gg dopo`]
    return null
  }

  if (tipo === 'vip_fase12' && (nome.includes('sisal') || nome.includes('snai') || nome.includes('pokerstars'))) {
    const isSnai = nome.includes('snai')                     // Snai: solo casinò, niente sport, niente VIP
    const haVip = nome.includes('sisal')                     // scheda VIP solo per Sisal
    const brand = isSnai ? 'Snai' : nome.includes('pokerstars') ? 'PokerStars' : 'Sisal'
    // SISAL (Profiliamo, 24/09/2026). Ricarica lun/mar/mer a rotazione casuale (regola generale: non tutti lo stesso giorno;
    // Profiliamo suggerisce il lunedì mattina). Le giornate di volume partono dal giorno della ricarica.
    const variante = getVarianteProfilazione(book)?.key || 'fase1'
    const hs = k => hashStrLucy(`${book.id}|${book.nome}|${book.intestatario}|sett${settimana}|${brand}|${variante}|${k}`)
    const oggiD = new Date()
    const hsMese = k => hashStrLucy(`${book.id}|${book.nome}|${book.intestatario}|${oggiD.getFullYear()}-${oggiD.getMonth()}|sisal|${variante}|${k}`)
    const giornoMese = k => 1 + (hsMese(k) % 28)
    const inizio = book.profilo_ciclo_inizio ? new Date(`${inizioCicloEff(book)}T00:00:00`) : null
    const giorniCiclo = inizio ? Math.floor((oggiD - inizio) / 86400000) : -1
    const azioni = []
    const R = [1, 2, 3][hs('ric') % 3]

    if (variante === 'vip' && haVip) {
      if (giorno === 1) azioni.push('Sisal VIP: fai tutte le promozioni disponibili (cashback, Casinò Live, ecc.) — sul Live raddoppia quando conviene')
      const giornoSlot = hs('slot') % 2 === 0 ? R : R + 1
      if (giorno === R) azioni.push('Sisal VIP: ricarica almeno 200€ (anche più ricariche) + Casinò Live, giorno 1 di 2 (300-500€ di volume totale nei due giorni)')
      if (giorno === R + 1) azioni.push('Sisal VIP: Casinò Live, giorno 2 di 2 (300-500€ di volume totale nei due giorni)')
      if (giorno === giornoSlot) azioni.push('Sisal VIP: slot ad alto RTP 200-300€')
      if (settimana % 2 === hs('sportpari') % 2) {
        const liberi = [4, 5, 6, 0].filter(g => g !== R + 1)
        if (giorno === liberi[hs('sport') % liberi.length]) azioni.push('Sisal VIP: bet Sport da 40€ in su (ogni due settimane)')
      }
      if (oggiD.getDate() === giornoMese('virtuali')) azioni.push('Sisal VIP: 50-100€ ai Virtuali ad atteso (una volta al mese)')
      if (giorniCiclo === 42) azioni.push('🏁 Sisal VIP, 6 settimane: preleva, lascia meno di 50€ e lascia il conto fermo (controlla che non arrivi mail). Promo VIP: falle; se non arrivano ripeti da capo')
      return azioni.length ? azioni : null
    }

    if (variante === 'fase2') {
      if (giorno === R) azioni.push(`${brand} Fase 2: ricarica almeno 100€ + volume giorno 1 di 2 (oltre 250€ nei due giorni, offline e Casinò Live)`)
      if (giorno === R + 1) azioni.push(`${brand} Fase 2: volume giorno 2 di 2 (offline e Casinò Live) — poi lascia sgonfiare il conto`)
      if (!isSnai && oggiD.getDate() === giornoMese('sport1')) azioni.push(`${brand} Fase 2: copri Sport da 50€ in su`)
      if (!isSnai && hsMese('sport2si') % 2 === 0 && oggiD.getDate() === 1 + ((giornoMese('sport1') + 13) % 28)) azioni.push(`${brand} Fase 2: copri Sport da 50€ in su (seconda del mese)`)
    } else {
      // Fase 1: almeno 150€ su 2 o 3 giorni consecutivi
      const nGiorni = 2 + (hs('ngiorni') % 2)
      const quota = nGiorni === 2 ? 75 : 50
      if (giorno === R) azioni.push(`${brand} Fase 1: ricarica almeno 100€ + volume ${quota}€ offline e Casinò Live, VXT incluse (giorno 1 di ${nGiorni}, almeno 150€ in settimana)`)
      for (let k = 1; k < nGiorni; k++) if (giorno === R + k) azioni.push(`${brand} Fase 1: volume ${quota}€ offline e Casinò Live, VXT incluse (giorno ${k + 1} di ${nGiorni})`)
      if (!isSnai && oggiD.getDate() === giornoMese('sport')) azioni.push(`${brand} Fase 1: gioca almeno 40€ Sport (una volta al mese)`)
    }
    if (giorniCiclo === 42) azioni.push(`🏁 ${brand}, 6 settimane: se NON sono arrivate promo preleva, lascia meno di 50€ e stai fermo (nessun movimento)`)
    return azioni.length ? azioni : null
  }

  if (tipo === 'vip_fase12') {
    const chiave = Object.keys(PROTOCOLLI_VIP_FASE12).find(k => nome.includes(k))
    const p = PROTOCOLLI_VIP_FASE12[chiave]
    if (!p) return null
    const giornoRicarica = [1, 2, 3][hsTipo('ric') % 3]
    const startVolume = [giornoRicarica + 1, giornoRicarica + 2, giornoRicarica + 3][hashBook(book.id, settimana * 10 + 53) % 3]   // i giorni di volume seguono la ricarica
    const giorniVolume = [startVolume, startVolume + 1 > 6 ? 0 : startVolume + 1]
    const giorniRimanenti = [0, 1, 2, 3, 4, 5, 6].filter(g => g !== giornoRicarica && !giorniVolume.includes(g))
    const giornoSport = giorniRimanenti[hashBook(book.id, settimana * 10 + 54) % giorniRimanenti.length]
    const mostraSportOggi = giorno === giornoSport && (hashBook(book.id, settimana + 700) % 2 === 0)

    if (giorno === giornoRicarica) return [`Ricarica ${p.ricaricaSett} (movimenta, compresa la ricarica)`]
    // V54: il gruppo Sisal entra nel Casinò Live (numeri/sestine): primo giorno volume offline, secondo giorno Live
    if (giorno === giorniVolume[0]) return [`Gioca ${p.giocatoSett} offline (slot spin bassi, valide per tutti)`]
    if (giorno === giorniVolume[1]) return ['Casinò Live: numeri/sestine — 10€ a numero, 60€ a sestina, ripeti almeno 3 volte']
    if (mostraSportOggi) return [`Copri Sport da ${p.sportMese}`]
    return null
  }

  if (tipo === 'vip_lotto') {
    const chiave = Object.keys(PROTOCOLLI_VIP_LOTTO).find(k => nome.includes(k))
    const p = PROTOCOLLI_VIP_LOTTO[chiave]
    if (!p) return null
    const giornoRicarica = [1, 2, 3][hsTipo('ric') % 3]
    const gg1 = giornoRicarica + 1, gg2 = giornoRicarica + 2, gg3 = giornoRicarica + 3   // GG1-GG3 = i tre giorni dopo la ricarica
    const giorniSportPossibili = [5, 6, 0].filter(g => g !== gg1 && g !== gg2 && g !== gg3)
    const giornoSport = giorniSportPossibili[hashBook(book.id, settimana * 10 + 55) % giorniSportPossibili.length]

    if (giorno === giornoRicarica) return [`Ricarica ${p.ricarica} (anche su diverse ricariche)`]
    if (giorno === gg1) return ['GG1: 300€ casinò live + 200€ giochi offline (slot, bj, spin basso)']
    if (giorno === gg2) return ['GG2: 300€ casinò live + 200€ giochi offline (slot, bj, spin basso)']
    if (giorno === gg3) return ['GG3: 500€ casinò live totale su due bet + 300€ giochi offline']
    if (giorno === giornoSport) return ['Sport quota 2.50+ (parte del giro VIP)']
    return null
  }

  if (tipo === 'starcasino') {
    // 26/09/2026 — scheda Profiliamo StarCasinò Fase 1: UN giro (non ogni settimana), poi 14 giorni di fermo.
    // Giorno 0 (meglio lunedì/martedì): deposito 500€ + Casinò Live 1000€ in due colpi da 500€.
    // Giorno 1: volume slot 200-300€; se hai vinto, finito il volume preleva e lascia meno di 50€. Poi fermo.
    // Fine dei 14 giorni: promemoria post-ciclo (risposta del conto, riservate, ripresa dopo 1 mese senza promo).
    const inizio = book.profilo_ciclo_inizio ? new Date(`${inizioCicloEff(book)}T00:00:00`) : null
    const gc = inizio ? Math.floor((new Date() - inizio) / 86400000) : 0
    if (gc === 0) return [`StarCasinò: deposita almeno ${PROTOCOLLO_STARCASINO.ricarica}€ + Casinò Live 1000€ totali (due colpi da 500€)`]
    if (gc === 1) return [`StarCasinò: volume ${PROTOCOLLO_STARCASINO.slot}€ slot solite consigliate — SE HAI VINTO, finito il volume preleva e lascia meno di 50€; poi conto FERMO 14 giorni`]
    return null
  }

  if (tipo === 'eurobet') {
    const giorniOperativi = [1, 3]
    const giornoExtra = [2, 4][hashBook(book.id, settimana * 10 + 58) % 2]
    if (giorno === giorniOperativi[0]) return ['Utilizza il conto (Livello VIP Classic) — controlla promo valide per tutti']
    if (giorno === giorniOperativi[1]) return ['Utilizza il conto — controlla riservate su Sport/Casinò']
    if (giorno === giornoExtra) return ['Extra: 2/3 bet sportive da 20 a 60€ (rating ~95%, o copertura)']
    return null
  }

  if (tipo === 'betflag') {
    // 26/09/2026 — scheda Profiliamo BetFlag: un giro all'inizio del ciclo, poi conto FERMO 2 mesi
    // (prima era un giorno ogni 60 da una data fissa, scollegato dall'inizio reale della profilazione).
    // Fine dei 2 mesi: promemoria post-ciclo (promo arrivate → usale e mantieni; no → ripeti la profilazione).
    const inizio = book.profilo_ciclo_inizio ? new Date(`${inizioCicloEff(book)}T00:00:00`) : null
    const gc = inizio ? Math.floor((new Date() - inizio) / 86400000) : 0
    if (gc === 0) return [`BetFlag: deposita almeno ${PROTOCOLLO_BETFLAG.ricarica}€ + gioca almeno ${PROTOCOLLO_BETFLAG.giocato}€ sui giochi offline oggi stesso · stanotte PRELEVA e lascia il conto fermo 2 mesi (non usarlo nemmeno per bancare)`]
    return null
  }

  if (tipo === 'bet365') {
    const variante = getVarianteProfilazione(book)?.key || 'superquote'

    if (variante === 'finte_riservate') {
      // FINTE RISERVATE: 1 ricarica al mese (giorno casuale lun-mer) + 1 bet sportiva da 20€+ in un giorno successivo del mese
      const oggi = new Date()
      const anno = oggi.getFullYear(), mese = oggi.getMonth()
      const giorniMese = new Date(anno, mese + 1, 0).getDate()
      const hsMese = k => hashStrLucy(`${book.id}|${book.nome}|${book.intestatario}|${anno}-${mese}|finte_riservate|${k}`)
      const lunMer = []
      for (let d = 1; d <= giorniMese; d++) { const w = new Date(anno, mese, d).getDay(); if (w >= 1 && w <= 3) lunMer.push(d) }
      const giornoRicarica = lunMer[hsMese('ric') % lunMer.length]
      const dopo = []
      for (let d = giornoRicarica + 1; d <= giorniMese; d++) dopo.push(d)
      const giornoBet = dopo.length ? dopo[hsMese('bet') % Math.min(dopo.length, 10)] : giornoRicarica // entro ~10 giorni dalla ricarica
      const oggiNum = oggi.getDate()
      const azioni = []
      if (oggiNum === giornoRicarica) azioni.push('Ricarica del mese (finte riservate) — qualsiasi importo')
      if (oggiNum === giornoBet) azioni.push('Bet sportiva del mese da 20€ in su (finte riservate)')
      return azioni.length ? azioni : null
    }

    // SUPERQUOTE: ricariche 5/sett + bet Superquote, 1 giorno di copertura randomica, 1 giorno di riposo
    const tuttiGiorni = [0, 1, 2, 3, 4, 5, 6]
    const giornoCopertura = tuttiGiorni[hashBook(book.id, settimana * 10 + 71) % 7]
    const restanti = tuttiGiorni.filter(g => g !== giornoCopertura)
    const giornoRiposo = restanti[hashBook(book.id, settimana * 10 + 70) % restanti.length]
    const giorniOperativi = restanti.filter(g => g !== giornoRiposo)

    if (giorno === giornoCopertura) return ['Copertura randomica nel conto gioco (almeno 2/sett, per aumento Superquota a 1)']
    if (giorniOperativi.includes(giorno)) return ['Ricarica (5/sett) + 2-3 bet Superquote da 10-50€ — quota min 1.35, meglio se live']
    return null
  }

  if (tipo === 'gruppo_lottomatica') {
    const inizio = book.profilo_ciclo_inizio ? new Date(`${inizioCicloEff(book)}T00:00:00`) : new Date()
    const oggi = new Date()
    const giorniCiclo = Math.max(0, Math.floor((oggi - inizio) / 86400000))
    const variante = getVarianteProfilazione(book)?.key || 'casino'   // Planetwin365: sempre Casinò
    const hs = k => hashStrLucy(`${book.id}|${book.nome}|${book.intestatario}|sett${settimana}|lotto|${variante}|${k}`)

    // LIVELLO ARGENTO / ORO (03/11/2026): obiettivo di Punti Base nel mese solare, con doppie a quota totale 2.00+ (1€ = 1 Punto Base).
    // 4 finestre da 7 giorni (1-7, 8-14, 15-21, 22-28): in ognuna Lucy propone le doppie, giorni diversi per conto e per mese.
    if (variante === 'livello_argento' || variante === 'livello_oro') {
      const liv = getLivelloFedelta(book.nome, variante)
      if (!liv) return null
      const oggiL = new Date()
      if (lucyOggi() > FEDELTA_FINE_PROGRAMMA) return null            // programma finito
      const gm = oggiL.getDate()
      const pi = pianoFedeltaSettimanale(liv.base)
      const meseKey = `${oggiL.getFullYear()}-${oggiL.getMonth() + 1}`
      const hm = k => hashStrLucy(`${book.id}|${book.nome}|${book.intestatario}|fedelta${meseKey}|${variante}|${k}`)
      const nome = `${liv.programma} · ${liv.nome}`
      const regole = 'quota TOTALE del biglietto 2.00+ (es. 1.40 × 1.45), niente cash out, saldo reale'
      if (gm <= 28) {
        const finestra = Math.floor((gm - 1) / 7)
        const inizioFin = finestra * 7 + 1
        const passo = Math.max(1, Math.floor(7 / pi.n))
        const partenza = hm(`w${finestra}`) % 7
        const giorniPiano = Array.from({ length: pi.n }, (_, i) => inizioFin + ((partenza + i * passo) % 7))
        const idx = giorniPiano.indexOf(gm)
        if (idx >= 0) {
          const parte = pi.n > 1 ? ` (doppia ${idx + 1} di ${pi.n} della settimana)` : ''
          return [`${nome}: doppia da ${pi.importo}€ a ${regole}${parte}. Obiettivo mese ${liv.base} Punti Base: ${pi.sett}€ a settimana. Se il contatore del Club è già oltre la soglia, salta.`]
        }
        return null
      }
      if (gm === 29) return [`${nome}: ultimi giorni del mese. Controlla nel Club il contatore dei Punti Base: se sei sotto ${liv.base}, copri la differenza con doppie a quota totale 2.00+ su eventi che si chiudono entro il ${new Date(oggiL.getFullYear(), oggiL.getMonth() + 1, 0).getDate()} (i punti contano alla chiusura delle selezioni).`]
      return null
    }

    // VIP SENZA PROMO (conto già VIP): giorni fissi come da Profiliamo, continuativo
    if (variante === 'vip_senza_promo') {
      if (giorno === 1) return ['VIP: Sport 300€ quota min 2.50 (ricarica almeno 1000€ totali, anche su più ricariche)']
      if (giorno === 3) return ['VIP: Casinò Live 300-400€']
      if (giorno === 4) return ['VIP: slot 500€ spin bassi + cashback']
      if (giorno === 0) return ['VIP: Virtuali 150-200€, atteso su tante bet da 25€ · poi lascia il conto fermo con poco saldo e controlla la inbox']
      return null
    }

    // VIP LIVE: 3 settimane di GG1-GG3 (tre giorni consecutivi, GG1 lun/mar/mer), settimana 4 preleva
    if (variante === 'vip_live') {
      if (giorniCiclo >= 28) return null                        // fine ciclo: ci pensa il promemoria post-ciclo
      if (giorniCiclo >= 21) {
        const giornoPrelievo = [1, 2, 3][hs('prel') % 3]
        return giorno === giornoPrelievo ? ['VIP Live settimana 4: preleva e lascia 100-200€ sul conto'] : null
      }
      const gg1 = [1, 2, 3][hs('gg1') % 3]
      if (giorno === gg1) return ['VIP Live GG1: ricarica 500€ (anche su più ricariche) + 300€ casinò live + 200€ giochi offline (slot, bj, spin basso)']
      if (giorno === gg1 + 1) return ['VIP Live GG2: 300€ casinò live + 200€ giochi offline (slot, bj, spin basso)']
      if (giorno === gg1 + 2) return ['VIP Live GG3: 500€ casinò live totale su due bet + 300€ giochi offline (slot, bj, spin basso)']
      return null
    }

    // CASINÒ (24/09/2026): giorno 1 = ricarica + Casinò Live + slot (lun/mar/mer a rotazione casuale),
    // giorno 2 = 4 bet sport per 100€ in un giorno successivo della stessa settimana (così c'è saldo).
    if (giorniCiclo < 28) {
      const giorno1 = [1, 2, 3][hs('ric') % 3]
      const ordineSett = [1, 2, 3, 4, 5, 6, 0]                  // lun..dom
      const dopo = ordineSett.slice(ordineSett.indexOf(giorno1) + 1)
      const giorno2 = dopo[hs('sport') % dopo.length]
      if (giorno === giorno1) return ['Ricarica almeno 100€ + Casinò Live 100€ con almeno 3 amici (chi vince raddoppia) + 100€ slot spin basso']
      if (giorno === giorno2) return ['Sport 100€ su 4 bet — quota min 1.35']
      return null
    }
    return null   // dopo le 4 settimane: promemoria riservate (getPromemoriaPostCiclo)
  }

  if (tipo === 'quigioco') {
    // 26/09/2026 — scheda Profiliamo QuiGioco: UN solo giro per ciclo (non ogni settimana).
    // Giorno 0 (inizio ciclo): ricarica + 2/3 bet piccole + sblocco del resto; 2-3 giorni dopo: preleva e lascia 5-20€;
    // poi conto fermo 14 giorni (a fine ciclo ci pensa il promemoria post-ciclo: promo sì → giochino, promo no → da capo).
    const inizio = book.profilo_ciclo_inizio ? new Date(`${inizioCicloEff(book)}T00:00:00`) : null
    if (!inizio) return ['QuiGioco: ricarica 50-100€ + gioca 2/3 bet piccole (da 10€ a 25€ max), poi sblocca il resto su Virtuali o Starburst/simili a spin basso']
    const gc = Math.floor((new Date() - inizio) / 86400000)
    const giornoPrelievo = 2 + (hashBook(book.id, 8200) % 2)   // 2 o 3 giorni dopo
    if (gc === 0) return ['QuiGioco: ricarica 50-100€ + gioca 2/3 bet piccole (da 10€ a 25€ max), poi sblocca il resto su Virtuali o Starburst/simili a spin basso']
    if (gc === giornoPrelievo) return ['QuiGioco: PRELEVA e lascia tra 5€ e 20€ di saldo — poi conto fermo, attendi le promo (14 giorni)']
    return null
  }

  if (tipo === 'stanleybet') {
    // 26/09/2026 — schede Profiliamo Stanleybet: Sport OPPURE Casinò (variante), per 1 mese ogni settimana.
    // Ricarica almeno 50€ a inizio settimana (lun/mar/mer a rotazione), la giocata il GIORNO DOPO la ricarica.
    const varSt = getVarianteProfilazione(book)?.key || 'sport'
    const giornoRicarica = [1, 2, 3][hsTipo('ric') % 3]
    const giornoAzione = giornoRicarica + 1
    if (giorno === giornoRicarica) return ['Stanleybet: ricarica almeno 50€ a inizio settimana']
    if (giorno === giornoAzione) return varSt === 'casino'
      ? ['Stanleybet: gioca 50-100€ slot spin bassi (meglio 3/4 diverse) — usa le valide per tutti profittevoli']
      : ['Stanleybet: gioca 3/4 bet da 10 a 30€ max in un singolo giorno — quota minima 1.35, che si concludano in giornata/gg dopo · VXT se disponibili']
    return null
  }


  if (tipo === 'bwin') {
    const giornoRicarica = [1, 2, 3][hsTipo('ric') % 3]
    const giorniRestanti = [0, 1, 2, 3, 4, 5, 6].filter(g => g !== giornoRicarica)
    const giornoBet = giorniRestanti[hashBook(book.id, settimana * 10 + 84) % giorniRestanti.length]
    if (giorno === giornoRicarica) return ['Ricarica almeno 30€ a inizio settimana']
    if (giorno === giornoBet) return ['Gioca 3/4 bet da 15 a 50€ max su incontri che giochi entro sera/gg dopo']
    return null
  }

  if (tipo === 'betfair_exchange') {
    const giornoRicarica = [1, 2, 3][hsTipo('ric') % 3]
    const giorniRestanti = [0, 1, 2, 3, 4, 5, 6].filter(g => g !== giornoRicarica)
    const giornoAzione = giorniRestanti[hashBook(book.id, settimana * 10 + 85) % giorniRestanti.length]
    if (giorno === giornoRicarica) return ['Ricarica almeno 20€ (usa solo Exchange)']
    if (giorno === giornoAzione) return ['2-3 scommesse Exchange da 5-20€ (sport) o 10-20€ slot 3gg consecutivi (casinò) — verifica promo, non manda mail']
    return null
  }

  if (tipo === 'mylotteryplay') {
    const giorniRicarica = [1, 2, 4, 5]
    const giornoRicaricaOggi = giorniRicarica[hashBook(book.id, settimana * 10 + 59) % giorniRicarica.length]
    const giornoSlot = [3, 6][hashBook(book.id, settimana * 10 + 60) % 2]
    if (giorno === giornoRicaricaOggi) return ['Ricarica 50€']
    if (giorno === giornoSlot) return [`Gioca ${PROTOCOLLO_MYLOTTERYPLAY.slot}`]
    return null
  }

  if (tipo === 'expert' && nome.includes('betsson')) {
    // 26/09/2026 — schede Profiliamo Betsson: 3-4 promo Blackjack a settimana, almeno 2 con ricarica da 50€ in su.
    // Giorno promo tipico (schede operative): ricarica, tavolo Live Blackjack Evolution con 200€, 100€ in un colpo unico,
    // promo Blackjack Evolution Cashback per ridurre i costi. Varianza alta: valuta tu il momento.
    const hsB = k => hashStrLucy(`${book.id}|${book.nome}|${book.intestatario}|sett${settimana}|betsson|${k}`)
    const nPromo = 3 + (hsB('n') % 2)
    const giorni = []
    for (let k = 0; giorni.length < nPromo && k < 30; k++) { const g = [1, 2, 3, 4, 5, 6][hsB('g' + k) % 6]; if (!giorni.includes(g)) giorni.push(g) }
    giorni.sort((a, b) => a - b)
    const conRicarica = giorni.slice(0, 2)   // almeno 2 ricariche a settimana, nei primi giorni promo
    // 2-3 bet sport a quota 2.50: in un giorno senza promo BJ (dopo la prima ricarica, così c'è saldo)
    const liberi = [0, 1, 2, 3, 4, 5, 6].filter(g => !giorni.includes(g) && (g === 0 || g > conRicarica[0]))
    const giornoSport = liberi.length ? liberi[hsB('sport') % liberi.length] : null
    if (giorno === giornoSport) return ['Betsson: gioca 2/3 bet da 15 a 25€ — quota min 2.50']
    if (!giorni.includes(giorno)) return null
    return [`Betsson: promo Blackjack della settimana (es. Blackjack Evolution Cashback) — ${conRicarica.includes(giorno) ? 'ricarica almeno 50€, ' : ''}entra al tavolo Live Blackjack Evolution con 200€ e gioca 100€ in un colpo unico · varianza alta, valuta il momento`]
  }

  if (tipo === 'expert' && nome.includes('netbet')) {
    // 26/09/2026 — schede Profiliamo NetBet Expert: 1-2 giorni VXT FUN a settimana (schede operative: ricarica almeno 100€
    // e gioca il saldo tra slot e casinò offline), cashback almeno 1 volta, prelievo qualche giorno dopo l'ultimo giro.
    const hsN = k => hashStrLucy(`${book.id}|${book.nome}|${book.intestatario}|sett${settimana}|netbet|${k}`)
    const nVxt = 1 + (hsN('n') % 2)
    const giorniVxt = []
    for (let k = 0; giorniVxt.length < nVxt && k < 20; k++) { const g = [1, 2, 3, 4][hsN('v' + k) % 4]; if (!giorniVxt.includes(g)) giorniVxt.push(g) }
    giorniVxt.sort((a, b) => a - b)
    const altri = [1, 2, 3, 4, 5].filter(g => !giorniVxt.includes(g))
    const giornoCash = altri[hsN('cash') % altri.length]
    const giornoPrel = Math.min(6, giorniVxt[giorniVxt.length - 1] + 2 + (hsN('p') % 2))   // qualche giorno dopo, entro sabato
    const azioni = []
    if (giorniVxt.includes(giorno)) azioni.push('NetBet: promo VXT FUN — se serve saldo ricarica almeno 100€ (all\'occorrenza) e gioca il saldo tra slot (vedi lista) e casinò offline, su più giochi ad alto RTP (niente "cecchino")')
    if (giorno === giornoCash) azioni.push('NetBet: fai la cashback disponibile (almeno 1 a settimana)')
    if (giorno === giornoPrel) azioni.push('NetBet: preleva, ora che hai fatto tutto offline')
    return azioni.length ? azioni : null
  }

  if (tipo === 'expert' && nome.includes('william hill')) {
    // 26/09/2026 — schede Profiliamo William Hill: 2-3 giorni a settimana promo per tutti (Ruota dei Depositi:
    // ricarica e sblocco del deposito su una slot pinnata) + 1 giorno extra 20-40€ Blackjack offline.
    const hsW = k => hashStrLucy(`${book.id}|${book.nome}|${book.intestatario}|sett${settimana}|wh|${k}`)
    const nPromo = 2 + (hsW('n') % 2)
    const feriali = [1, 2, 3, 4, 5]
    const scelti = []
    for (let k = 0; scelti.length < nPromo && k < 20; k++) { const g = feriali[hsW('p' + k) % feriali.length]; if (!scelti.includes(g)) scelti.push(g) }
    const restanti = feriali.filter(g => !scelti.includes(g))
    const giornoBj = restanti[hsW('bj') % restanti.length]
    if (scelti.includes(giorno)) return ['William Hill: partecipa alla promo per tutti della settimana (es. Ruota dei Depositi) — sblocca il deposito su una delle slot pinnate']
    if (giorno === giornoBj) return ['William Hill: extra sblocco saldo, gioca 20-40€ a Blackjack offline']
    return null
  }

  if (tipo === 'expert') {
    const chiave = Object.keys(PROTOCOLLI_EXPERT).find(k => nome.includes(k))
    const p = PROTOCOLLI_EXPERT[chiave]
    if (!p) return null
    const azioni = p.azioni
    const nGiorni = Math.min(azioni.length, 7)
    const giorniUsati = []
    let seedOffset = 60
    while (giorniUsati.length < nGiorni && seedOffset < 260) {
      const g = hashBook(book.id, settimana * 10 + seedOffset) % 7
      if (!giorniUsati.includes(g)) giorniUsati.push(g)
      seedOffset++
    }
    const idx = giorniUsati.indexOf(giorno)
    if (idx === -1) return null
    return [azioni[idx]]
  }

  return null
}

// Riassunto STATICO (non legato al giorno) del nuovo protocollo assegnato — usato nella colonna
// "Protocollo" della tabella Profilazione, solo per book con profilo_livello === 'attivo'.
function getRiassuntoProtocolloAttivo(nomeBook, variante = null) {
  const tipo = getTipoProtocolloAttivo(nomeBook)
  if (tipo === 'vip_fase12' && getNomeNormalizzato(nomeBook).includes('snai')) {
    const v = getVarianteProfilazione({ nome: nomeBook, profilo_variante: variante })
    const recupero = [...PROTOCOLLO_SISAL.recupero, ...PROTOCOLLO_GRUPPO_LOTTOMATICA.recupero]
    const sezioni = [{ titolo: '📈 Alzare promozioni VXT', righe: PROTOCOLLO_SISAL.alzareVxt }]
    if (v && v.key === 'fase2') return { durata: 'Snai Fase 2 · Accumulo volume (solo casinò)', capitale_min: 250, azioni: PROTOCOLLO_SNAI.fase2, sezioni, recupero, variante: v }
    return { durata: 'Snai Fase 1 · Profilazione primaria (solo casinò)', capitale_min: 150, azioni: PROTOCOLLO_SNAI.fase1, sezioni, recupero, variante: v }
  }
  if (tipo === 'vip_fase12' && getNomeNormalizzato(nomeBook).includes('pokerstars')) {
    const v = getVarianteProfilazione({ nome: nomeBook, profilo_variante: variante })
    const recupero = [...PROTOCOLLO_SISAL.recupero, ...PROTOCOLLO_GRUPPO_LOTTOMATICA.recupero]
    const sezioni = [{ titolo: '📈 Alzare promozioni VXT', righe: PROTOCOLLO_SISAL.alzareVxt }]
    if (v && v.key === 'fase2') return { durata: 'PokerStars Fase 2 · Accumulo volume', capitale_min: 250, azioni: PROTOCOLLO_SISAL.fase2, sezioni, recupero, variante: v }
    return { durata: 'PokerStars Fase 1 · Profilazione primaria', capitale_min: 150, azioni: PROTOCOLLO_SISAL.fase1, sezioni, recupero, variante: v }
  }
  if (tipo === 'vip_fase12' && getNomeNormalizzato(nomeBook).includes('sisal')) {
    const v = getVarianteProfilazione({ nome: nomeBook, profilo_variante: variante })
    const S = PROTOCOLLO_SISAL
    const recupero = [...S.recupero, ...PROTOCOLLO_GRUPPO_LOTTOMATICA.recupero]
    if (v && v.key === 'vip') return { durata: 'Sisal VIP (6 settimane, dopo Fase 1 e 2)', capitale_min: 500, azioni: S.vip, sezioni: [{ titolo: '📈 Alzare promozioni VXT', righe: S.alzareVxt }], recupero, variante: v }
    if (v && v.key === 'fase2') return { durata: 'Sisal Fase 2 · Accumulo volume', capitale_min: 250, azioni: S.fase2, sezioni: [{ titolo: '📈 Alzare promozioni VXT', righe: S.alzareVxt }], recupero, variante: v }
    return { durata: 'Sisal Fase 1 · Profilazione primaria', capitale_min: 150, azioni: S.fase1, sezioni: [{ titolo: '📈 Alzare promozioni VXT', righe: S.alzareVxt }], recupero, variante: v }
  }
  if (tipo === 'gruppo_lottomatica') {
    const v = getVarianteProfilazione({ nome: nomeBook, profilo_variante: variante })
    const P = PROTOCOLLO_GRUPPO_LOTTOMATICA
    if (v && v.key === 'vip_live') return { durata: 'VIP Live (4 sett., da inizio mese)', capitale_min: 500, azioni: P.vipLive, recupero: ['Se limitato alle promozioni: usa il recupero della Profilazione Casinò', ...P.recupero], variante: v }
    if (v && (v.key === 'livello_argento' || v.key === 'livello_oro')) {
      const liv = getLivelloFedelta(nomeBook, v.key)
      const pi = pianoFedeltaSettimanale(liv.base)
      return { durata: `${liv.programma} · Livello ${liv.nome} (mensile, continuativo)`, capitale_min: pi.importo,
        azioni: [
          `Obiettivo: ${liv.base} Punti Base nel mese solare (il contatore riparte da 0 il 1° di ogni mese)`,
          `Ogni settimana (giorni 1-28) ${pi.n > 1 ? pi.n + ' doppie da ' : '1 doppia da '}${pi.importo}€ a quota TOTALE 2.00+ (${pi.sett}€ a settimana)`,
          '1€ giocato = 1 Punto Base solo se la doppia ha quota totale 2.00+: sotto 2.00 vale la metà',
          'Niente cash out, niente giocate con bonus: non danno punti',
          'Controlla il contatore nell\'area del Club: se hai già superato la soglia, salta le doppie',
          'Il livello vale per il mese e per il successivo; per mantenerlo rifai la soglia ogni mese',
          'Il programma finisce il 31/01/2027'
        ],
        recupero: ['Se limitato alle promozioni: usa il recupero della Profilazione Casinò', ...P.recupero], variante: v }
    }
    if (v && v.key === 'vip_senza_promo') return { durata: 'VIP senza promo (continuativo)', capitale_min: 1000, azioni: P.vipSenzaPromo, recupero: ['Se limitato alle promozioni: usa il recupero della Profilazione Casinò', ...P.recupero], variante: v }
    return { durata: 'Profilazione Casinò (4 settimane)', capitale_min: 200, azioni: P.azioni.slice(0, v ? 6 : 5), recupero: P.recupero, variante: v }
  }
  if (tipo === 'settimana_mese') {
    const isDazn = getNomeNormalizzato(nomeBook).includes('dazn')
    const nomeEt = isDazn ? 'DaznBet' : nomeBook
    const v = getVarianteProfilazione({ nome: nomeBook, profilo_variante: variante })
    const recupero = ['Se conto limitato alle promo: vedi esempi di Eurobet o Lottomatica', ...PROTOCOLLO_GRUPPO_LOTTOMATICA.recupero]
    if (v && v.key === 'casino') return { durata: `${nomeEt} · Profilazione Casinò (una settimana al mese)`, capitale_min: 50, variante: v, recupero,
      azioni: isDazn
        ? ['Ricarica 50-100€ (cambia importo tra gli amici)', 'Gioca 50-100€ slot spin bassi ad alto RTP (vedi lista)', 'Partecipa alle VXT della settimana', 'Una settimana al mese', 'Utilizza le valide per tutti se disponibili · prelievi: usa il buon senso']
        : ['Ricarica 50-100€ (varia importi tra gli amici)', 'Gioca 50-100€ slot a spin bassi (vedi lista)', 'Partecipa alle VXT della settimana', 'Una settimana al mese', 'Utilizza le valide per tutti se disponibili · prelievi: usa il buon senso'] }
    return { durata: `${nomeEt} · Profilazione Sport (una settimana al mese)`, capitale_min: 50, variante: v, recupero,
      azioni: isDazn
        ? ['Ricarica 50-100€', 'Gioca 2/3 bet da 10 a 25€ — quota minima 1.35, refertazione entro sera/gg dopo', 'Usa le VXT se disponibili · copertura consigliata su Bet365', 'Una settimana al mese', 'Utilizza le valide per tutti se disponibili · prelievi: usa il buon senso']
        : ['Ricarica 50-100€', 'Gioca 2/3 bet da 10 a 25€ — quota minima 1.35, refertazione entro sera/gg dopo', 'Copertura: su qualsiasi book con lo sport (AdmiralBet per ora non è in uso) — la sceglie Lucy negli incroci', 'Una settimana al mese', 'Utilizza le valide per tutti se disponibili · prelievi: usa il buon senso'] }
  }
  if (tipo === 'totosi') return { durata: 'Totosì · Profilazione Sport (una settimana al mese) · protocollo interno, non in Profiliamo', capitale_min: 15,
    recupero: ['Se conto limitato alle promo: recupero del gruppo Eplay24 (vedi esempi di Eurobet o Lottomatica)', ...PROTOCOLLO_GRUPPO_LOTTOMATICA.recupero],
    azioni: ['Ricarica 15-30€ (varia importi tra gli amici)', 'Gioca 2/3 bet da 3 a 8€ — quota minima 1.35, refertazione entro sera/gg dopo', 'Una settimana al mese', 'Importi = Sport Eplay24 ridotti del 70%', 'Utilizza le valide per tutti se disponibili · prelievi: usa il buon senso'] }
  if (tipo === 'stanleybet') {
    const v = getVarianteProfilazione({ nome: nomeBook, profilo_variante: variante })
    const recupero = PROTOCOLLO_STANLEYBET.recupero
    const gestione = PROTOCOLLO_STANLEYBET.gestione
    if (v && v.key === 'casino') return { durata: 'Stanleybet · Profilazione Casinò (1 mese)', capitale_min: 50, variante: v, recupero, azioni: [...PROTOCOLLO_STANLEYBET.azioniCasino, ...gestione] }
    return { durata: 'Stanleybet · Profilazione Sport (1 mese)', capitale_min: 50, variante: v, recupero, azioni: [...PROTOCOLLO_STANLEYBET.azioniSport, 'Copertura consigliata su Bwin (profilazione incrociata)', ...gestione] }
  }
  if (tipo === 'bet365') {
    const v = getVarianteProfilazione({ nome: nomeBook, profilo_variante: variante })
    if (v && v.key === 'finte_riservate') return { durata: 'Bet365 Finte riservate', capitale_min: 20, azioni: PROTOCOLLO_BET365.finteRiservate, variante: v }
    return { durata: 'Bet365 Superquote', capitale_min: 50, azioni: PROTOCOLLO_BET365.aumentoSuperquote.slice(0, 3), variante: v }
  }
  if (!tipo) return null
  const nome = getNomeNormalizzato(nomeBook)

  if (tipo === 'expert') {
    const chiave = Object.keys(PROTOCOLLI_EXPERT).find(k => nome.includes(k))
    const p = PROTOCOLLI_EXPERT[chiave]
    if (!p) return null
    return { durata: p.label, capitale_min: null, azioni: (nome.includes('william hill') || nome.includes('betsson') || nome.includes('netbet')) ? p.azioni : p.azioni.slice(0, 3), recupero: p.recupero || null }
  }

  const RIASSUNTI = {
    standard: { durata: 'Standard (Sport + Casinò)', capitale_min: 50, azioni: ['Ricarica 50-100€', '2-3 bet/sett — quota min 1.35', 'Slot 50-100€ spin bassi'] },
    vip_fase12: { durata: 'VIP Fase 1 & 2', capitale_min: 100, azioni: ['Ricarica 100€+/sett', 'Volume 200€+/sett offline + Cas. Live', 'Sport 40-50€, 1-2 volte/mese'] },
    vip_lotto: { durata: 'VIP Lotto Live', capitale_min: 1000, azioni: ['Ricarica 500-1000€', 'GG1-3: casinò live + giochi offline', 'Sport 300€ (quota 2.50+)'] },
    gruppo_lottomatica: { durata: 'Gruppo Lottomatica — 4 sett. + monitoraggio', capitale_min: 100, azioni: PROTOCOLLO_GRUPPO_LOTTOMATICA.azioni.slice(0, 3) },
    quigioco: { durata: 'QuiGioco (ciclo fermo 14gg)', capitale_min: 50, azioni: PROTOCOLLO_QUIGIOCO.azioni.slice(0, 3) },

    bwin: { durata: 'Bwin (ciclo 3 settimane)', capitale_min: 30, azioni: PROTOCOLLO_BWIN.azioni.slice(0, 3) },
    betfair_exchange: { durata: 'Exchange (ciclo 3 settimane)', capitale_min: 20, azioni: PROTOCOLLO_BETFAIR.azioniSport.slice(0, 3) },
    starcasino: { durata: 'StarCasinò (a Fasi)', capitale_min: 500, azioni: PROTOCOLLO_STARCASINO.fase1.slice(0, 3) },
    eurobet: { durata: 'Eurobet (Multipla, VIP Classic)', capitale_min: null, azioni: PROTOCOLLO_EUROBET.profilazione.slice(0, 3) },
    betflag: { durata: 'BetFlag (ciclo 2 mesi)', capitale_min: 2000, azioni: PROTOCOLLO_BETFLAG.azioni.slice(0, 3) },
    bet365: { durata: 'Bet365 Superquote', capitale_min: null, azioni: PROTOCOLLO_BET365.aumentoSuperquote.slice(0, 3) },
    mylotteryplay: { durata: 'MyLotteryPlay (4+ ricariche/mese)', capitale_min: null, azioni: PROTOCOLLO_MYLOTTERYPLAY.azioni.slice(0, 3) }
  }
  return RIASSUNTI[tipo] || null
}

const AGENDA_MANUTENZIONE_A = {
  1: { label: 'Lunedì', azioni: ['Sessione slot 5-10€ (spin bassi)'] },
  3: { label: 'Mercoledì', azioni: ['1 bet sportiva anche piccola'] },
  0: { label: 'Domenica', azioni: [] }
}
const AGENDA_MANUTENZIONE_B = {
  1: { label: 'Lunedì', azioni: ['1 bet sportiva (solo settimane 1 e 3 del mese)', 'Sessione slot 5-10€ (solo settimana 2 del mese)'] },
  0: { label: 'Domenica', azioni: [] }
}
const AGENDA_MANUTENZIONE_C = {
  1: { label: 'Lunedì', azioni: ['1 bet da 5-10€ (solo prima settimana del mese)'] },
  0: { label: 'Domenica', azioni: [] }
}
const PROTOCOLLI = {
  'sisal': { durata: '2 mesi', capitale_min: 200, azioni: ['Ricarica 200€ a settimane alterne ad inizio settimana', 'Volume slot 800–1000/sett (mine o alto RTP)', 'Posizione perdente 500€ una volta al mese', 'Live numeri 300–500€ a settimane alterne', 'Tutte le VXT', 'Dosa il conto: quando ricevi promo usala e porta a casa', 'Quando il conto è fermo arrivano maggiori promo'] },
  'pokerstars': { durata: '2 mesi', capitale_min: 200, azioni: ['Ricarica 200€ a settimane alterne ad inizio settimana', 'Volume slot 800–1000/sett (mine o alto RTP)', 'Posizione perdente 500€ una volta al mese', 'Live numeri 300–500€ a settimane alterne', 'Tutte le VXT', 'Dosa il conto in base alla ricezione promo'] },
  'netbet': { durata: '1 mese', capitale_min: 200, azioni: ['Ricarica 200€ ad inizio settimana', 'Volume slot 250–300/sett', '2-3 bet extra mese da almeno 20€', 'Tutte le VXT', 'Numeri 100–200€ a settimane alterne con almeno 4 amici', 'Preleva e lascia meno di 50€ almeno 1 volta/mese'] },
  'betflag': { durata: '1 ciclo', capitale_min: 2000, azioni: ['La promo arriva nei conti NON limitati alla 100% rimborso', 'Volume 3–4k alla Take o giochi simili concentrati in un giorno', 'Ricarica almeno 2000€', 'Giorno dopo preleva e lascia conto FERMO con poco saldo per almeno 2 mesi'] },
  'sportbet': { durata: '1 mese', capitale_min: 200, azioni: ['Ricarica 200€ ad inizio settimana', 'Volume slot 500/sett alto RTP spin basso', '2-3 bet extra mese da almeno 20€', 'Tutte le VXT', 'Giochi live NON copribili 200€', 'Preleva e lascia meno di 50€ almeno 1 volta/mese'] },
  'totosi': { durata: '1 mese', capitale_min: 200, azioni: ['Ricarica almeno 200€', 'Volume slot 150–250/MESE', '2-3 bet extra mese da almeno 20€', 'Tutte le VXT', 'Preleva e lascia meno di 50€ una volta terminato'] },
  'betsson': { durata: 'continuativo', capitale_min: 200, azioni: ['Tutte le cashback segnalate (bj: 2-3/sett)', 'Usa Sport Expert se possibile', '200–300€ ogni 14gg sui numeri', 'Dosa volumi in base a ricezione riservate', 'Ricarica almeno 200€', 'Volume slot 150–250/MESE', '2-3 bet extra mese da almeno 20€', 'Tutte le VXT', 'Preleva e lascia meno di 50€', 'Appena ricevi riservate dosa i volumi'] },
  'william hill': { durata: 'continuativo', capitale_min: 0, azioni: ['2 promo per tutti dal lunedì al venerdì', 'Solo con sblocco saldo arrivano le promo Ricarica/Fun e ruote', 'Se inizi a ricevere promo: max 2-3/settimana'] },
  'admiral': { durata: 'continuativo', capitale_min: 500, azioni: ['Ricarica almeno 500€', '2 consecutive bet numeri da almeno 300€', 'Dove vinci fai volume slot da almeno 300€', 'Preleva e lascia conto con poco saldo'] },
  'gioco digitale': { durata: 'continuativo', capitale_min: 200, azioni: ['Ricarica 200€ ad inizio settimana', 'Slot 100–200€', 'Casinò live a settimane alterne 100–200€ sui numeri', 'Bug attivo: max 3-4 promo ricarica al giorno o promo Free Spin', 'Preleva e lascia con poco saldo ogni 14gg'] },
  'bwin': { durata: 'continuativo', capitale_min: 500, azioni: ['Ricarica 500€ ad inizio mese', 'Slot 100–200€', 'Casinò live a settimane alterne 100–200€ sui numeri', '2-3 bet sport fino a 50€/mese', 'Preleva e lascia con poco saldo ogni 14gg'] },
  'stanleybet': { durata: 'continuativo', capitale_min: 200, azioni: ['Ricarica 200€ ad inizio settimana', 'Volume slot 200–500€ ad inizio settimana', 'Sport 100–200€/sett se vuoi', 'Virtuali 150–200€ ogni 14gg per promo virtuali', 'Ricarica 200€ ad inizio settimana (ripeti)'] },
  'lottomatica': { durata: 'continuativo', capitale_min: 200, azioni: ['Metodo tradizionale', 'Se VIP e serve scossa: perdi 2–2.5k in una giornata', 'Prova sempre codici ricarica anche senza promo', 'Chiedi promozioni direttamente al book', 'Attenzione: gruppo Lottomatica potrebbe incrociare dati tra siti della stessa famiglia'] },
  'goldbet': { durata: 'continuativo', capitale_min: 200, azioni: ['Metodo tradizionale', 'Prova sempre codici ricarica', 'Chiedi promozioni direttamente al book', 'Attenzione: stesso gruppo Lottomatica'] },
  'planetwin365': { durata: 'continuativo', capitale_min: 200, azioni: ['Metodo tradizionale', 'Prova sempre codici ricarica', 'Main Sport fondamentale per promo'] },
  'eurobet': { durata: 'continuativo', capitale_min: 200, azioni: ['Metodo tradizionale', 'Prova sempre codici ricarica', 'Main Sport fondamentale per promo'] },
  'snai': { durata: 'continuativo', capitale_min: 300, azioni: ['Mini sessioni slot 30-40€ a spin bassi', 'Volume slot settimanale — spin bassi, alto RTP', 'Gioca sui numeri', 'Tutte le VXT disponibili', 'Dosa il conto: quando ricevi promo usala e porta a casa', 'Preleva e lascia meno di 50€ quando opportuno'] },
  'bet365': { durata: 'continuativo', capitale_min: 50, azioni: ['Due profilazioni: Superquote oppure Finte riservate (scegli quando lo metti in Profilazione)', 'Superquote: 10-15 bet/sett da 10-50€, quota min 1.35, ricarica 5/sett', 'Finte riservate: 1 ricarica + 1 bet da 20€+ al mese', 'Controlla testa a testa, classifiche e ultime 5 partite (Diretta.it)'] },
  'codere': { durata: 'continuativo', capitale_min: 200, azioni: ['Metodo tradizionale', 'Attenzione: può richiedere documentazione aggiuntiva', 'Utilizza amici con documentazione facile se richiesto', 'Usa volume di gioco per la metà di quello fatto su Sisal'] },
  'starcasino': { durata: 'continuativo', capitale_min: 200, azioni: ['Metodo tradizionale', 'Prova sempre codici ricarica'] },
  'sportium': { durata: 'continuativo', capitale_min: 200, azioni: ['Stesso gruppo Eplay24', 'Metodo tradizionale', 'Coordina le movimentazioni con Eplay24'] },
  'eplay24': { durata: 'continuativo', capitale_min: 200, azioni: ['Stesso gruppo Sportium', 'Metodo tradizionale', 'Coordina le movimentazioni con Sportium'] },
  'default': { durata: 'continuativo', capitale_min: 200, azioni: ['Metodo tradizionale', 'Ricarica periodica per mantenere conto attivo', 'Qualche bet sportiva mensile', 'Prova codici ricarica se disponibili', 'Chiedi promozioni direttamente al book'] }
}

function getProtocollo(nomeBook) {
  const nome = (nomeBook || '').toLowerCase().replace(/\.it$/, '').replace(/e-play24/g, 'eplay24').trim()
  for (const [key, proto] of Object.entries(PROTOCOLLI)) {
    if (nome.includes(key)) return { ...proto, key }
  }
  return { ...PROTOCOLLI['default'], key: 'default' }
}

// Calcola lo stato di un "accantonamento a rate" (usato per figlio, Paolo, Michela):
// dato uno schedule di {day, amount, key}, dice quanto e' gia' maturato, quanto resta
// da pagare questo mese, e quali rate sono scadute ma non ancora segnate come pagate.
function getSettimanaAnno() {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 1)
  return Math.ceil(((now - start) / 86400000 + start.getDay() + 1) / 7)
}

// V53 — FINE CICLO DI PROFILAZIONE: durata di ogni protocollo (giorni). I protocolli "continuativi" (Bet365, Eurobet,
// Betsson, William Hill, Admiral, NetBet, VIP...) non hanno una fine e non compaiono qui. Per aggiungere o cambiare
// una durata basta modificare questa tabella.
// V54 — CASINÒ LIVE (roulette): puntata fissa 10€ a numero, 60€ a sestina, da ripetere almeno 3 volte nel giorno del live.
const LUCY_LIVE_EURO_NUMERO = 10
const LUCY_LIVE_EURO_SESTINA = 60
const LUCY_LIVE_RIPETIZIONI = 3
// 26/09/2026 — StarCasinò (schede operative Profiliamo): Casinò Live 1000€ = 2 giri da 500€ su tavolo condiviso,
// copertura sui NUMERI con almeno 6 numeri a conto. Scelta di Sergio: StarCasinò 20 numeri × 25€ (= 500€ a giro)
// + 2 amici sui 17 numeri restanti a 25€ a numero. Costo certo: 25€ a giro (una puntata), 50€ per i 2 giri.
const LUCY_STAR_EURO_NUMERO = 25
const LUCY_STAR_NUMERI = 20
const LUCY_STAR_GIRI = 2
const LUCY_STAR_AMICI_BOOK = ['sisal', 'lottomatica', 'pokerstars', 'snai', 'goldbet', 'starcasino', 'planetwin']
const DURATA_CICLO_PROFILAZIONE_GG = { betflag: 60, starcasino: 15, gruppo_lottomatica: 28, gruppo_lottomatica_vip_live: 28, stanleybet: 30, bwin: 21, betfair_exchange: 21, quigioco: 14 }
const RISERVATE_CONTROLLO_GG = 7        // dopo la fine del ciclo: controllo riservate ogni 7 giorni
const RISERVATE_ATTESA_GG = 30          // se per 30 giorni non arrivano riservate: riprendi il ciclo
const RICHIAMO_NUOVO_CICLO_GG = 60      // in ogni caso: nuovo ciclo ogni 60 giorni dalla fine del ciclo

// Promemoria dopo la fine del ciclo. `oggiStr` = 'AAAA-MM-GG'. Restituisce null se il ciclo è ancora in corso
// (o il protocollo non ha una fine); altrimenti { azioni, badge, riprendi, giorniDalFine, giorniSenzaRiservata }
// (azioni vuote = oggi nessun promemoria).
function getPromemoriaPostCiclo(book, oggiStr, tipo) {
  const durata = DURATA_CICLO_PROFILAZIONE_GG[tipo]
  if (!durata || !book?.profilo_ciclo_inizio) return null
  const fine = aggiungiGiorniLucy(inizioCicloEff(book), durata)   // 27/09/2026: + giorni di pausa
  const giorniDalFine = giorniTraLucy(fine, oggiStr)
  if (giorniDalFine < 0) return null                                   // ciclo ancora in corso
  const ultima = book.profilo_ultima_riservata ? String(book.profilo_ultima_riservata).slice(0, 10) : null
  const base = ultima && ultima > fine ? ultima : fine                 // conteggio dei 30 giorni dall'ultima riservata (o dalla fine del ciclo)
  const giorniSenzaRiservata = giorniTraLucy(base, oggiStr)
  const azioni = []
  let riprendi = false
  if (giorniDalFine >= RICHIAMO_NUOVO_CICLO_GG) {
    azioni.push(`🔴 Richiamo: sono passati ${giorniDalFine} giorni dalla fine del ciclo — riprendi il ciclo di profilazione`)
    riprendi = true
  } else if (giorniSenzaRiservata >= RISERVATE_ATTESA_GG) {
    azioni.push(`🟠 Nessuna riservata da ${giorniSenzaRiservata} giorni — riprendi il ciclo di profilazione`)
    riprendi = true
  } else if (tipo === 'betflag' && giorniDalFine === 0) {
    azioni.push("✅ BetFlag, 2 mesi di fermo finiti: arrivate le promo? Sì → usale e mantieni il conto semplicemente sbloccando il saldo + bonus. No → ripeti la profilazione (premi '↻ riavvia ciclo')")
  } else if (tipo === 'starcasino' && giorniDalFine === 0) {
    azioni.push("✅ StarCasinò, 14 giorni di fermo finiti: il conto ha risposto con promo Free Spin/Ricarica? Sì → portale a casa e ripeti SOLO quando per almeno 1 mese non arrivano promozioni. No → dai priorità ad altri conti e riprova più avanti")
  } else if (tipo === 'bwin' && giorniDalFine === 0) {
    // Scheda Bwin (gestione conto): se non arrivano promozioni interessanti preleva, lascia < 50€ e fermo 14 giorni
    azioni.push('✅ Bwin, 3 settimane finite: se non arrivano promozioni interessanti PRELEVA, lascia meno di 50€ e tieni il conto fermo 14 giorni')
  } else if (tipo === 'bwin' && giorniDalFine === 14) {
    azioni.push("🟠 Bwin, 14 giorni di fermo finiti: ancora nessuna promozione interessante? Ripeti da capo (premi '↻ riavvia ciclo')")
    riprendi = true
  } else if (giorniDalFine === 0 && tipo === 'quigioco') {
    azioni.push("✅ QuiGioco, 14 giorni di fermo finiti: arrivate promo? Sì → falle e ripeti il giochino col saldo depositato per la promo. No → ripeti da capo. In entrambi i casi premi '↻ riavvia ciclo'")
    riprendi = true
  } else if (giorniDalFine === 0 && tipo === 'gruppo_lottomatica_vip_live') {
    azioni.push("✅ Fine VIP Live: il conto è passato VIP? Sì → in Profilazione premi 'cambia' e scegli 'VIP senza promo'. No → usalo normalmente e ripeti il VIP Live il mese prossimo")
  } else if (giorniDalFine === 0) {
    azioni.push('✅ Ciclo di profilazione finito: verifica se arrivano riservate (mail, inbox del conto)')
  } else if (giorniDalFine % RISERVATE_CONTROLLO_GG === 0) {
    azioni.push(`👁️ Controlla riservate / inbox del conto${ultima ? ` (ultima riservata: ${ultima})` : ''}`)
  }
  return { azioni, badge: riprendi ? '🟠 Riprendi ciclo' : '🟣 Fine ciclo', riprendi, giorniDalFine, giorniSenzaRiservata }
}

// V51: hash su testo (FNV-1a, sempre positivo): serve per scegliere giorni casuali ma stabili per conto e per settimana
function hashStrLucy(testo) {
  let h = 2166136261
  const t = String(testo)
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13
  return h >>> 0
}

function hashBook(bookId, settimana) {
  let h = (bookId * 2654435761 + settimana * 40503) >>> 0
  h = ((h ^ (h >> 16)) * 0x45d9f3b) >>> 0
  h = ((h ^ (h >> 16)) * 0x45d9f3b) >>> 0
  return h ^ (h >> 16)
}

function getGiornoAssegnato(book, frequenzaSettimane) {
  const settimana = getSettimanaAnno()
  const ciclo = Math.floor(settimana / frequenzaSettimane)
  const seed = hashBook(book.id, ciclo * 7 + 13)
  return seed % 7
}

// 06/10/2026 — Conto LIMITATO (nota "limitato bonus" / "limitato sport") = IN RECUPERO: resta in elenco ma non ha più
// un livello (profilazione / mantenimento / dormiente) e non riceve le azioni di quei livelli: lo segue solo il pannello
// "Recupero conti limitati". Quando togli la nota, torna al suo livello com'era. Stessa regola di contiInRecupero().
// Per escludere dai livelli SOLO i limitati bonus (e lasciare i limitati sport com'erano): metti ['bonus']
const LIMITATI_FUORI_DAI_LIVELLI = ['bonus', 'sport']
function bookInRecuperoLimitato(book) {
  return limitazioniDaNota(book?.note).some(t => LIMITATI_FUORI_DAI_LIVELLI.includes(t) && !(t === 'sport' && sportBloccatoBook(book)))   // 16/10/2026: vale anche "limitato sport non scommette" in nota
}
// 28/10/2026 (Sergio): un conto limitato può comunque essere messo in PROFILAZIONE (il casinò si può fare anche con la limitazione sport).
// Resta "in recupero" (chiave inglese) e fuori da incroci e coperture; in più, se il suo livello è 'attivo', segue Profiliamo.
function limitatoInProfilazione(book) {
  return bookInRecuperoLimitato(book) && book?.profilo_livello === 'attivo'
}
// 26/09/2026: per i conti limitati sport / sport bloccato si tolgono dall'agenda le azioni solo-sport
// (in mantenimento la bet diventa una sessione casinò/slot). Le azioni di recupero restano (vedi RecuperoConti).
function getAzioniOggi(book) {
  if (bookInRecuperoLimitato(book) && book.profilo_livello !== 'attivo') return null   // 06/10/2026: conto limitato = in recupero, niente azioni di profilazione/mantenimento (28/10: salvo se Sergio lo mette in profilazione)
  const a = getAzioniOggiBase(book)
  if (!a || !contoSportLimitato(book)) return a
  const soloSport = t => /(sport|bet\b|scommess|superquote|doppia|exchange)/i.test(t) && !/(slot|casin[oò]|blackjack|roulette|numeri|virtuali|ricarica)/i.test(t)
  const azioni = a.azioni.map(t => a.tipo === 'mantenimento' && soloSport(t) ? 'Sessione Casinò/slot da 5-30€ (conto limitato sport)' : t).filter(t => !soloSport(t))
  return azioni.length ? { ...a, azioni } : null
}
// conto in una profilazione mirata: tolgo le azioni di casinò (le fa il gruppo), resta lo sport
function togliCasinoMirate(book, azioni) {
  if (!azioni || !MIRATE_IDS.has(String(book?.id))) return azioni
  return azioni.filter(a => !RE_CASINO_MIRATE.test(String(a)))
}
function giorniPausaTotale(da, a) {
  if (!da || !a || da >= a) return 0
  let n = 0
  for (const p of PAUSE_PROF) {
    if (p.modo !== 'totale') continue
    const f = finePausaProf(p) || a, s = p.inizio > da ? p.inizio : da, e = f < a ? f : a
    if (e > s) n += giorniTraLucy(s, e)
  }
  return n
}
function getAzioniOggiBase(book) {
  const oggi = new Date()
  const giorno = oggi.getDay()
  const settimana = getSettimanaAnno()
  const livello = book.profilo_livello
  const proto = getProtocollo(book.nome)
  const classe = getClasseBook(book.nome)

  if (livello === 'attivo') {
    if (PROF_STANDBY) return null   // 27/12/2026: profilazione in standby
    if (bookInPausaOggi(book)) return null   // 28/09/2026: la pausa vale per TUTTI i conti in profilazione
    // Nuovo sistema (Profiliamo, luglio 2026): prova prima i protocolli ri-profilati
    const tipoNuovo = getTipoProtocolloAttivo(book.nome)
    if (tipoNuovo) {
      // V53: ciclo finito -> promemoria riservate / ripresa del ciclo al posto del protocollo operativo
      const post = getPromemoriaPostCiclo(book, lucyOggi(), tipoCicloProfilazione(book))
      if (post) {
        if (!post.azioni.length) return null
        return { tipo: 'attivo', label: ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'][giorno], azioni: post.azioni, badge: post.badge, postCiclo: true, riprendi: post.riprendi }
      }
      const azioniV2 = togliCasinoMirate(book, getAgendaAttivoV2(book, giorno, settimana))
      if (!azioniV2 || azioniV2.length === 0) return null
      return {
        tipo: 'attivo',
        label: ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'][giorno],
        azioni: azioniV2,
        badge: '🟢 Attivo'
      }
    }
    // Fallback: book non ancora ri-profilato -> vecchio sistema, invariato
    if (bookInPausaOggi(book)) return null   // 27/09/2026: profilazione in pausa
    const azioniGiorno = togliCasinoMirate(book, getAgendaAttivo(book, giorno, settimana))
    if (!azioniGiorno || azioniGiorno.length === 0) return null
    return {
      tipo: 'attivo',
      label: ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'][giorno],
      azioni: azioniGiorno,
      badge: '🟢 Attivo'
    }
  }

  // 27/12/2026: il mantenimento non passa più dall'agenda (niente più bet sport): sono le 10 slot al giorno di Mantenimento10
  return null
}

async function autoAssegnaProfiloDefault(booksData) {
  // V2: nessuna assegnazione automatica. È Sergio a decidere Profilazione / Mantenimento / Dormiente.
  return
}

// `variante`: per i book con più profilazioni possibili (es. Bet365: Superquote / Finte riservate).
// Se si mette in Profilazione un book così senza indicare la variante, si apre la finestra di scelta.
async function updateProfiloLivello(bookId, livello, variante = null) {
  const livelloNormalizzato = livello && livello.startsWith('mantenimento') ? 'mantenimento' : livello
  const corrente = books.find(b => b.id === bookId)
  const varianti = getVariantiProfilazione(corrente?.nome)
  if (livelloNormalizzato === 'attivo' && varianti && !variante) {
    setSceltaVarianteBook(corrente)
    return
  }
  setSavingProfilo(p => ({ ...p, [bookId]: true }))
  const cambiaVariante = livelloNormalizzato === 'attivo' && variante && corrente?.profilo_variante !== variante
  const oggiIso = new Date().toISOString().split('T')[0]
  // cambiare cosa si profila fa ripartire il ciclo da oggi
  const cicloInizio = livelloNormalizzato === 'attivo'
    ? (corrente?.profilo_livello === 'attivo' && corrente?.profilo_ciclo_inizio && !cambiaVariante ? corrente.profilo_ciclo_inizio : oggiIso)
    : null
  const varianteDaSalvare = livelloNormalizzato === 'attivo' && varianti ? (variante || corrente?.profilo_variante || varianti[0].key) : null
  livello = livelloNormalizzato
  const { error } = await supabase.from('books').update({
    profilo_livello: livello,
    profilo_ciclo_inizio: cicloInizio,
    profilo_variante: varianteDaSalvare
  }).eq('id', bookId)
  if (!error) {
    setBooks(prev => prev.map(b => b.id === bookId ? { ...b, profilo_livello: livello, profilo_ciclo_inizio: cicloInizio, profilo_variante: varianteDaSalvare } : b))
  } else {
    setErrorMessage('Errore aggiornamento profilazione: ' + error.message)
  }
  setSavingProfilo(p => ({ ...p, [bookId]: false }))
}

  async function loadData({ preserveMessages = false } = {}) {
    setLoading(true)
    if (!preserveMessages) {
      setMessage('')
      setErrorMessage('')
    }

    // ── FASE 1: dati critici per la dashboard (parallelo) ──────────────────
    const sei_mesi_fa = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString()
    const annoRoma = Number(oggiRoma().slice(0, 4))
    const [
      booksRes, walletsRes, txRes, contRes,
      weeklyRes, monthlyRes, stimeRes,
      risparmiMovRes, risparmiTassiRes, memoFutureNotesRes,
      dashboardSettingsRes, clientiRes, clientiEmailRes,
      esterniRes,
      postItRes,
      royaltyAccordiRes, royaltyPagamentiRes, recuperiContiRes, avvisiContiRes,
    ] = await Promise.all([
      tutteLeRighe(() => supabase.from('books').select('*').order('id', { ascending: true })),   // 05/10/2026: oltre 1000 conti
      supabase.from('wallets').select('*').order('id', { ascending: true }),
      supabase.from('transactions').select('*').order('data', { ascending: false }).gte('data', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()).limit(2000),
      supabase.from('contabilita').select('*').order('data_movimento', { ascending: false }).gte('data_movimento', sei_mesi_fa),
      supabase.from('weekly_snapshots').select('*').order('snapshot_date', { ascending: true }),
      supabase.from('monthly_snapshots').select('*').order('snapshot_month', { ascending: true }),
      tutteLeRighe(() => supabase.from('stime_cassa').select('*').order('anno', { ascending: true }).order('mese', { ascending: true }).order('ordine', { ascending: true }).order('id', { ascending: true })),
      supabase.from('risparmi_movimenti').select('*').order('data', { ascending: true }).order('id', { ascending: true }),
      supabase.from('risparmi_tassi').select('*').order('valido_dal', { ascending: true }),
      supabase.from('memo_future_notes').select('*').order('ordine', { ascending: true }).order('id', { ascending: true }),
      supabase.from('dashboard_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('clienti').select('*').order('nome', { ascending: true }),
      supabase.from('clienti_email').select('*').order('cliente_id', { ascending: true }),
      tutteLeRighe(() => supabase.from('transactions').select('id,importo').eq('azione', 'wallet_to_external').gte('data', inizioAnnoIso(annoRoma)).order('id', { ascending: true })),
      supabase.from('post_it_notes').select('*').order('fatto', { ascending: true }).order('created_at', { ascending: false }),
      supabase.from('royalty_accordi').select('*').order('valido_dal', { ascending: true }),
      supabase.from('royalty_pagamenti').select('*').order('id', { ascending: true }),
      supabase.from('recupero_conti').select('*').order('id', { ascending: true }),
      supabase.from('avvisi_conti').select('*').neq('stato', 'annullato').order('data_prevista', { ascending: true }),
    ])

    // Applica subito i dati critici e togli il loading
    const errors = []
    if (booksRes.error) errors.push('books'); else {
      const booksData = booksRes.data || []
      setBooks(booksData)
      setTimeout(() => autoAssegnaProfiloDefault(booksData), 500)
    }
    if (walletsRes.error) errors.push('wallets'); else setWallets(walletsRes.data || [])
    if (txRes.error) errors.push('transactions'); else setTransactions(txRes.data || [])
    if (contRes.error) errors.push('contabilita'); else setContabilita(contRes.data || [])
    if (weeklyRes.error) errors.push('weekly_snapshots'); else setWeeklySnapshots(weeklyRes.data || [])
    if (monthlyRes.error) errors.push('monthly_snapshots'); else setMonthlySnapshots(monthlyRes.data || [])
    if (stimeRes.error) errors.push('stime_cassa'); else setStimeCassa(stimeRes.data || [])
    if (risparmiMovRes.error || risparmiTassiRes.error) errors.push('risparmi')
    else {
      const movRisparmi = normalizzaRisparmi(risparmiMovRes.data)
      const tassiRisparmi = risparmiTassiRes.data || []
      setRisparmiMovimenti(movRisparmi)
      setRisparmiTassi(tassiRisparmi)
      // accredita gli interessi dei mesi non ancora registrati (anche arretrati)
      maturaInteressi(movRisparmi, tassiRisparmi).then(setRisparmiMovimenti).catch(() => {})
    }
    if (memoFutureNotesRes.error) errors.push('memo_future_notes'); else setMemoFutureNotes(memoFutureNotesRes.data || [])
    if (postItRes && postItRes.error) errors.push('post_it_notes'); else if (postItRes) setPostItNotes(postItRes.data || [])
    if (dashboardSettingsRes.error) {
      errors.push('dashboard_settings')
    } else {
      const ds = dashboardSettingsRes.data || { accantonamento_royalty: 0, risparmi_samu_massi: 0 }
      setDashboardSettings(ds)
      if (ds.soglie_budget) setSoglieBudget(ds.soglie_budget)
    }
    if (clientiRes && !clientiRes.error) setClienti(clientiRes.data || [])
    if (clientiEmailRes && !clientiEmailRes.error) setClientiEmail(clientiEmailRes.data || [])
    // numeric di Postgres: forzati a Number per sicurezza nei calcoli
    if (royaltyAccordiRes.error) errors.push('royalty_accordi'); else setRoyaltyAccordi((royaltyAccordiRes.data || []).map(a => ({ ...a, importo_mensile: Number(a.importo_mensile || 0) })))
    if (recuperiContiRes.error) errors.push('recupero_conti'); else setRecuperiConti(recuperiContiRes.data || [])
    if (avvisiContiRes.error) errors.push('avvisi_conti (lancia avvisi_conti.sql)'); else setAvvisiConti(avvisiContiRes.data || [])
    if (royaltyPagamentiRes.error) errors.push('royalty_pagamenti'); else setRoyaltyPagamenti((royaltyPagamentiRes.data || []).map(p => ({ ...p, importo: Number(p.importo || 0) })))
    if (esterniRes && !esterniRes.error) {
      const sommaEsterni = (esterniRes.data || []).reduce((t, tx) => t + Number(tx.importo || 0), 0)
      setTotaleEsterni(sommaEsterni)
    }
    if (errors.length) setErrorMessage(`Errore caricamento: ${errors.join(', ')}`)

    // ── UI visibile subito ─────────────────────────────────────────────────
    setLoading(false)

    // ── FASE 2: dati leggeri in background (non bloccano la UI) ───────────
    // Nota: Matrice, Punti & Monete e SMS NON vengono più caricati qui:
    // partono solo quando apri la tab corrispondente (vedi loadMatrice/loadPuntiMonete/loadSms più sotto).
    const meseCorrenteISO = new Date().toISOString().slice(0, 7)
    supabase.from('transactions').select('id, note, importo, categoria_spesa, data, azione').eq('azione', 'wallet_to_external').gte('data', meseCorrenteISO + '-01').lt('data', new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString())
      .then(({ data }) => { if (data) setSpeseCategoriaMese(data) })
  }

  async function loadMatrice() {
    if (matriceCaricata) return
    const [m1, m2, m3] = await Promise.all([
      supabase.from('matrice_bookmakers').select('*').order('bookmaker', { ascending: true }).range(0, 999),
      supabase.from('matrice_bookmakers').select('*').order('bookmaker', { ascending: true }).range(1000, 1999),
      supabase.from('matrice_bookmakers').select('*').order('bookmaker', { ascending: true }).range(2000, 2999),
    ])
    setMatrice([...(m1.data || []), ...(m2.data || []), ...(m3.data || [])].map(r => ({ ...r, bookmaker: nomeBookCanonico(r.bookmaker) })))
    setMatriceCaricata(true)
  }

  async function loadPuntiMonete() {
    if (puntiMonetaCaricata) return
    setPmLoading(true)
    if (!clienti || clienti.length === 0) return   // aspetto che i clienti siano caricati (serve per le monete Snai): si riprova quando arrivano
    const { data, error } = await supabase.from('punti_monete').select('*').order('book_nome').order('cliente_nome')
    if (!error && data && data.length > 0) {
      const bookMap = {}
      const saldiMap = {}
      data.forEach(r => {
        if (!bookMap[r.book_nome]) bookMap[r.book_nome] = { id: r.book_nome.toLowerCase(), nome: r.book_nome, valorePunto: Number(r.valore_punto), bookId: r.book_id ? String(r.book_id) : '' }
        saldiMap[`${r.book_nome.toLowerCase()}__${r.cliente_nome}`] = r.punti
      })
      // 21/10/2026: colonna Snai
      const snaiGiaSalvato = data.some(r => String(r.book_nome).toLowerCase() === 'snai')
      let snaiAppenaCaricato = false
      if (!snaiGiaSalvato) {
        const righe = []
        const nonTrovati = []
        const usati = new Set()
        Object.entries(PM_SNAI_MONETE_INIZIALI).forEach(([chiave, monete]) => {
          const c = clienti.find(x => String(x.nome || '').trim().toLowerCase() === chiave) || clienti.find(x => String(x.nome || '').trim().toLowerCase().startsWith(chiave + ' '))
          if (c && !usati.has(c.nome)) { usati.add(c.nome); righe.push({ book_nome: 'Snai', book_id: null, valore_punto: 0, cliente_nome: c.nome, punti: monete, updated_at: new Date().toISOString() }) }
          else nonTrovati.push(chiave)
        })
        if (righe.length > 0) {
          const { error: errSnai } = await supabase.from('punti_monete').upsert(righe, { onConflict: 'book_nome,cliente_nome' })
          if (!errSnai) {
            righe.forEach(r => { saldiMap[`snai__${r.cliente_nome}`] = r.punti })
            snaiAppenaCaricato = true
          } else { console.error('Snai monete iniziali:', errSnai) }
        }
        if (nonTrovati.length > 0) setMessage(`Monete Snai non assegnate (cliente non trovato): ${nonTrovati.join(', ')}`)
      }
      if (!bookMap['Snai'] && !Object.values(bookMap).some(b => b.id === 'snai')) bookMap['Snai'] = { id: 'snai', nome: 'Snai', valorePunto: 0, bookId: '' }
      const booksArr = Object.values(bookMap)
      setPuntiMoneteBooks(booksArr)
      setPmBooks(booksArr)
      setPmSaldi(saldiMap)
      if (snaiAppenaCaricato) {
        const nuovoSaldo = pmSaldoCollegato('2', booksArr, saldiMap, clienti.map(c => c.nome))
        await supabase.from('books').update({ saldo: nuovoSaldo }).eq('id', 2)
        setBooks(prev => prev.map(b => b.id === 2 ? { ...b, saldo: nuovoSaldo } : b))
      }
    }
    setPmLoading(false)
    setPuntiMonetaCaricata(true)
  }

  async function loadSms() {
    if (smsCaricato) return
    const { data, error } = await supabase.from('sms_clienti').select('*').order('data_ricezione', { ascending: false }).limit(500)
    if (!error && data) setSmsClienti(data)
    setSmsCaricato(true)
  }

  useEffect(() => {
    if (activeTab === 'matrice' || activeTab === 'credenziali') loadMatrice()
    else if (activeTab === 'punti-monete') loadPuntiMonete()
    else if (activeTab === 'sms') loadSms()
  }, [activeTab, clienti.length])
  // Prelievi verso l'esterno dall'inizio dell'anno (ora italiana), tutte le righe anche oltre 1000
  const prelieviAnno = (anno) => tutteLeRighe(() => supabase.from('transactions').select('id,importo').eq('azione', 'wallet_to_external').gte('data', inizioAnnoIso(anno)).order('id', { ascending: true }))
  const sommaImporti = (righe) => Math.round((righe || []).reduce((t, tx) => t + Number(tx.importo || 0), 0) * 100) / 100

  const saveWeeklySnapshot = async () => {
    try {
      const snapshotDate = oggiRoma()
      const anno = Number(snapshotDate.slice(0, 4))

      const totalCash =
  books.reduce((sum, b) => sum + Number(b.saldo || 0), 0) +
  wallets.reduce((sum, w) => sum + Number(w.saldo || 0), 0)

      const uscite = await prelieviAnno(anno)
      if (uscite.error) throw uscite.error
      const externalWithdrawals = sommaImporti(uscite.data)

      const baseCashMonth = aperturaAnno(weeklySnapshots, anno).valore
      const profit = totalCash + externalWithdrawals - baseCashMonth

      const riga = {
        snapshot_date: snapshotDate,
        total_cash: totalCash,
        external_withdrawals: externalWithdrawals,
        base_cash_month: baseCashMonth,
        profit: profit
      }
      // 02/01/2027: insieme al periodo si salvano accantonato e spese previste di adesso (servono al Cash Flow sulla cassa libera).
      // Se l'SQL supabase/cassa_libera.sql non è ancora stato eseguito, le colonne non esistono: si salva come prima.
      let { error } = await supabase
        .from('weekly_snapshots')
        .upsert([{ ...riga, accantonato: Math.round(Number(accantonamentiDaPagareTotale || 0) * 100) / 100, spese_previste: Math.round(Number(prelievoDelMese || 0) * 100) / 100 }], { onConflict: 'snapshot_date' })
      if (error && /accantonato|spese_previste/.test(error.message || '')) {
        ;({ error } = await supabase.from('weekly_snapshots').upsert([riga], { onConflict: 'snapshot_date' }))
      }

      if (error) throw error

      alert('Snapshot settimanale salvato')
      loadData()

    } catch (err) {
      console.error('Errore snapshot:', err)
      alert('Errore nel salvataggio')
    }
  }
// 28/11/2026: i conti per anno stanno in lib/contiAnno.js (i numeri del 2026 sono calcolati come prima)
const periodiConti = useMemo(() => calcolaPeriodi(weeklySnapshots, dashboardSettings), [weeklySnapshots, dashboardSettings])   // 02/01/2027: dal 2027 il Cash Flow è sulla cassa libera

const weeklyChartData = useMemo(() => periodiConti.map(item => ({
  name: new Date(item.snapshot_date).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit' }),
  profit: item.profittoPeriodo,
  totalCash: Number(item.total_cash || 0)
})), [periodiConti])

const weeklyProfitColor =
  weeklyChartData.length > 0 &&
  weeklyChartData[weeklyChartData.length - 1].profit < 0
    ? '#ef4444'
    : '#22c55e'
const canViewStimeCassa = true
function normalizeOwner(value) {
  return String(value || '').trim().toLowerCase()
}

function isSameOwner(a, b) {
  return normalizeOwner(a) === normalizeOwner(b)
}

 function formatCurrency(value) {
  const num = parseFloat(value)

  if (isNaN(num)) return '0,00 €'

  const parts = num.toFixed(2).split('.')
  const integer = parts[0]
  const decimal = parts[1]

  const withDots = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

  return `${withDots},${decimal} €`
}

  function formatDate(value) {
  if (!value) return '-'
  const normalized = value.endsWith('Z') || value.includes('+') ? value : value + 'Z'
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('it-IT')
}
function speak(text) {
  if (!window.speechSynthesis) return
  window.speechSynthesis.cancel()
  const utt = new SpeechSynthesisUtterance(text)
  utt.lang = 'it-IT'
  utt.rate = 0.95
  window.speechSynthesis.speak(utt)
}

useEffect(() => {
  const oggi = new Date()
  const oggiStr = oggi.toISOString().split('T')[0]

  // Scadenze da memo_future_notes
  const scadenzeMemo = memoFutureNotes.filter(row => {
    if (!row.data_reale) return false
    const diff = (new Date(row.data_reale + 'T00:00:00') - oggi) / (1000 * 60 * 60 * 24)
    return diff <= 30
  })

  // Scadenze da contabilità mese corrente (previsto + giorno compilato)
  const annoCorrente = oggi.getFullYear()
  const meseCorrente = oggi.getMonth() + 1
  const scadenzeContabilita = stimeCassa
    .filter(row => {
      if (row.stato !== 'previsto') return false
      if (Number(row.anno) !== annoCorrente || Number(row.mese) !== meseCorrente) return false
      const m = String(row.note || '').match(/\[g:(\d+)\]/)
      return m !== null
    })
    .map(row => {
      const m = String(row.note || '').match(/\[g:(\d+)\]/)
      const giorno = parseInt(m[1], 10)
      const dataReale = `${annoCorrente}-${String(meseCorrente).padStart(2,'0')}-${String(giorno).padStart(2,'0')}`
      const diff = (new Date(dataReale + 'T00:00:00') - oggi) / (1000 * 60 * 60 * 24)
      return { data_reale: dataReale, descrizione: row.voce || 'Spesa contabilità', diff }
    })
    .filter(r => r.diff <= 30)

  const tutteScadenze = [
    ...scadenzeMemo.map(r => ({ data_reale: r.data_reale, descrizione: r.descrizione })),
    ...scadenzeContabilita.map(r => ({ data_reale: r.data_reale, descrizione: r.descrizione }))
  ]

  if (tutteScadenze.length === 0) return

  const hashAttuale = oggiStr + '|' + tutteScadenze.map(r => r.data_reale + ':' + r.descrizione).join(',')
  const ultimoAvviso = localStorage.getItem('ultimoAvvisoScadenze')
  if (ultimoAvviso === hashAttuale) return

  const messaggi = tutteScadenze.map(row => {
    const giorni = Math.ceil((new Date(row.data_reale + 'T00:00:00') - oggi) / (1000 * 60 * 60 * 24))
    if (giorni < 0) return `SCADUTA: ${row.descrizione}, provvedere`
    return giorni === 0 ? `Oggi scade: ${row.descrizione}` : `Tra ${giorni} giorni: ${row.descrizione}`
  })
  const testo = `Attenzione. Hai ${tutteScadenze.length} scadenze in arrivo. ${messaggi.join('. ')}`
  setTimeout(() => {
    speak(testo)
    localStorage.setItem('ultimoAvvisoScadenze', hashAttuale)
  }, 1500)
}, [memoFutureNotes, stimeCassa])

useEffect(() => {
  if (books.length === 0) return
  const oggi = new Date().toISOString().split('T')[0]
  const ultimaVista = localStorage.getItem('agendaVistaData')
  if (ultimaVista === oggi) return
  const bookiAttivi = books.filter(b => b.profilo_livello === 'attivo' || (b.profilo_livello && b.profilo_livello.startsWith('mantenimento')))
  const azioniOggi = bookiAttivi.map(b => getAzioniOggi(b)).filter(Boolean)
  if (azioniOggi.length > 0 && !agendaVista) {
    setShowAgendaPopup(true)
  }
}, [books])

// Drag globale per il widget flottante Post-it
useEffect(() => {
  if (!postItDragging) return
  function onMove(e) {
    const x = e.clientX - postItDragOffset.current.x
    const y = e.clientY - postItDragOffset.current.y
    setPostItFloatPos({ x, y })
  }
  function onUp() {
    setPostItDragging(false)
    setPostItFloatPos(pos => {
      try { localStorage.setItem('postItFloatPos', JSON.stringify(pos)) } catch {}
      return pos
    })
  }
  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onUp)
  return () => {
    window.removeEventListener('mousemove', onMove)
    window.removeEventListener('mouseup', onUp)
  }
}, [postItDragging])

function startPostItDrag(e) {
  const rect = e.currentTarget.parentElement.getBoundingClientRect()
  postItDragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
  setPostItDragging(true)
}

function togglePostItMinimized() {
  setPostItMinimized(prev => {
    const next = !prev
    try { localStorage.setItem('postItMinimized', next ? '1' : '0') } catch {}
    return next
  })
}

// Popup SMS agli orari fissi: 9, 13, 17, 21
useEffect(() => {
  if (smsClienti.length === 0) return

  const ORI_CONTROLLO = [9, 13, 17, 21]

  const controlla = () => {
    const ora = new Date().getHours()
    if (!ORI_CONTROLLO.includes(ora)) return

    // Chiave univoca per ora+giorno: evita popup multipli nella stessa ora
    const chiaveOra = `smsVistaOra_${new Date().toISOString().slice(0, 13)}`
    if (localStorage.getItem(chiaveOra)) return

    const ultimaVista = localStorage.getItem('smsUltimaVista')
    const ieri = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const ultimaData = ultimaVista ? new Date(Number(ultimaVista)).toISOString() : ieri
    const nuovi = smsClienti.filter(s => s.data_ricezione && s.data_ricezione > ultimaData)

    if (nuovi.length > 0) {
      setSmsNuovi(nuovi)
      setShowSmsPopup(true)
      localStorage.setItem(chiaveOra, '1')
    }
  }

  controlla()
  const interval = setInterval(controlla, 60 * 1000)
  return () => clearInterval(interval)
}, [smsClienti])
// 28/11/2026: la chiusura di fine mese la fa il SERVER a mezzanotte (/api/cron/chiusura-periodo).
// Qui resta una riserva solo per il 2026: se dal giorno 4 il mese prima non ha nessun periodo, lo salva.
// Mai a cavallo d'anno: la chiusura del 31/12 non si ricostruisce con i saldi di gennaio.
useEffect(() => {
  if (books.length === 0 || wallets.length === 0) return
  const oggiIso = oggiRoma()
  const [anno, mese, giorno] = oggiIso.split('-').map(Number)
  if (anno !== 2026 || mese === 1 || giorno < 4) return
  const fine = new Date(Date.UTC(anno, mese - 1, 0)).toISOString().slice(0, 10)
  if (weeklySnapshots.length === 0 || weeklySnapshots.some(s => s.snapshot_date && s.snapshot_date.startsWith(fine.slice(0, 7)))) return
  prelieviAnno(anno).then(async (uscite) => {
    if (uscite.error) return
    const totalCash = books.reduce((sum, b) => sum + Number(b.saldo || 0), 0) + wallets.reduce((sum, w) => sum + Number(w.saldo || 0), 0)
    const externalWithdrawals = sommaImporti(uscite.data)
    const base = aperturaAnno(weeklySnapshots, anno).valore
    const { error } = await supabase.from('weekly_snapshots').upsert(
      [{ snapshot_date: fine, total_cash: totalCash, external_withdrawals: externalWithdrawals, base_cash_month: base, profit: totalCash + externalWithdrawals - base }],
      { onConflict: 'snapshot_date', ignoreDuplicates: true }
    )
    if (!error) loadData({ preserveMessages: true })
  })
}, [books, wallets, weeklySnapshots])

function correggiTrascrizione(testo) {
  const correzioni = {
    'aggiornasaldi': 'aggiornaS saldi',
    'premisto': 'premi stop',
    'bazzocchi': 'Bozoki',
    'bazzochi': 'Bozoki',
    'bazoki': 'Bozoki',
    'bazzoco': 'Bozoki',
    'evaristo': 'Evariste',
    'letizia': 'Leatizia',
    'genevieve': 'Genevieve',
    'bouah': 'Bouah',
    'boa ': 'Bouah ',
    'bua ': 'Bouah ',
  }
  let risultato = testo
  Object.entries(correzioni).forEach(([sbagliato, corretto]) => {
    const regex = new RegExp(sbagliato, 'gi')
    risultato = risultato.replace(regex, corretto)
  })
  return risultato
}
async function handleVoiceCommand(transcript) {
  setVoiceStatus('Elaborazione...')
  try {
    const response = await fetch('/api/voice', {
      method: 'POST',
      headers: { 
  'Content-Type': 'application/json',
 'x-api-key': process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY,
  'anthropic-version': '2023-06-01'
},
      body: JSON.stringify({
  model: 'claude-haiku-4-5-20251001',
  max_tokens: 1000,
  system: `Sei un assistente per un profit tracker. Interpreta il comando vocale e restituisci SOLO un JSON valido (nessun testo extra).

STRUTTURA 1 - Comando singolo:
{ "tipo": "singolo", "azione": "versa|preleva_book|preleva_esterno|trasferisci|correggi_book|correggi_wallet|sconosciuto", "intestatario": "nome cognome o null", "book_nome": "nome book o null", "wallet_nome": "nome wallet origine o null", "wallet_dest": "nome wallet destinazione o null", "importo": numero o null, "nuovo_saldo": numero o null, "note": "testo o null" }

REGOLE AZIONI:
- "versa X euro da [wallet] a [book]" → azione: "versa", wallet_nome: wallet, book_nome: book
- "preleva X euro da [book] a [wallet]" → azione: "preleva_book", book_nome: book, wallet_nome: wallet destinazione
- "preleva esterno X euro da [wallet]" → azione: "preleva_esterno", wallet_nome: wallet
- "trasferisci X euro da [wallet1] a [wallet2]" → azione: "trasferisci", wallet_nome: wallet1, wallet_dest: wallet2
- "correggi saldo [book] [intestatario] nuovo saldo X" → azione: "correggi_book"
- "correggi saldo wallet [wallet] [intestatario] nuovo saldo X" → azione: "correggi_wallet"

DISTINZIONE CHIAVE:
- Se preleva DA un BOOK (Bet365, Sisal, Betpoint ecc.) → preleva_book
- Se preleva DA un WALLET (Revolut, PayPal, Contanti ecc.) verso esterno → preleva_esterno
- I BOOK sono bookmaker, i WALLET sono metodi di pagamento

STRUTTURA 2 - Lista correzioni saldi:
{ "tipo": "lista", "book_nome": "nome book", "correzioni": [ { "intestatario": "nome cognome", "nuovo_saldo": numero }, ... ] }

STRUTTURA 3 - Lista versamenti misti:
{ "tipo": "lista_versamenti", "book_nome": "nome book", "versamenti": [ { "intestatario": "nome cognome", "importo": numero, "wallet_nome": "nome wallet" }, ... ] }

REGOLE nomi: usa il nome PIÙ SIMILE dalla lista, NON inventare nomi.
Books disponibili: ${books.map(b => b.nome + ' (' + b.intestatario + ')').join(', ')}
Wallets disponibili: ${wallets.map(w => w.nome + ' (' + w.intestatario + ')').join(', ')}`,
  messages: [{ role: 'user', content: transcript }]
})
    })
    const data = await response.json()
    const raw = data.content?.[0]?.text || '{}'
    const clean = raw.replace(/```json|```/g, '').trim()
    const cmd = JSON.parse(clean)
    await executeVoiceCommand(cmd, transcript)
  } catch (err) {
  setVoiceStatus('Errore: ' + err.message)
  speak('Errore')
  console.error('Voice error:', err)
}
}
const cleanN = (s) => (s || '').replace(/\s*\(.*?\)/g, '').trim().toLowerCase()
const extInt = (s) => { const m = (s || '').match(/\(([^)]+)\)/); return m ? m[1].toLowerCase() : '' }
function getNumeroBetRichieste(azione = '') {
  const a = String(azione).toLowerCase()
  if (/3\s*\/\s*4\s*bet/.test(a) || /3-4\s*bet/.test(a)) return 4
  if (/2\s*\/\s*3\s*bet/.test(a) || /2-3\s*bet/.test(a)) return 3
  if (/10-15\s*bet/.test(a)) return 10
  if (/\b4\s*bet\b/.test(a)) return 4      // 24/09/2026: gruppo Lottomatica "Sport 100€ su 4 bet"
  if (/\b2\s*bet\b/.test(a)) return 2      // V51: "Sport 50€ su 2 bet"
  const nMant = a.match(/\b(\d+)\s*bet\s*sportiv/)   // 02/10/2026: mantenimento con N bet (regole dinamiche)
  if (nMant) return Math.max(1, Number(nMant[1]))
  return 1
}

function getBudgetSportTotale(book, azione = '') {
  const nome = getNomeNormalizzato(book?.nome)
  if (BOOK_GRUPPO_LOTTOMATICA.some(k => nome.includes(k))) {
    const mSport = String(azione).match(/Sport\s*(\d+)\s*€/i)   // V51: "Sport 50€ su 2 bet" = 50€ per quella giornata
    return mSport ? Number(mSport[1]) : 100
  }
  if (nome.includes('bwin')) return 75
  if (nome.includes('stanleybet')) return 60
  if (nome.includes('betfair') || nome.includes('betpoint')) return 30
  const m = String(azione).match(/(\d+)\s*(?:a|-)\s*(\d+)\s*€/i)
  if (m) return ((Number(m[1]) + Number(m[2])) / 2) * getNumeroBetRichieste(azione)
  return 10 * getNumeroBetRichieste(azione)
}

function variaBudgetGiornaliero(book, budgetBase) {
  // Ogni conto ha una variazione indipendente e stabile per la giornata.
  // Esempio su base 100€: 90 / 95 / 100 / 105 / 110.
  // Il seed include il conto, quindi Michela e Massimiliano possono avere target diversi lo stesso giorno.
  if (!budgetBase || budgetBase <= 0) return budgetBase
  const seedText = `${new Date().toISOString().slice(0,10)}|budget|${book.id}|${book.nome}|${book.intestatario}`
  let seed = 2166136261
  for (let i=0;i<seedText.length;i++){ seed ^= seedText.charCodeAt(i); seed=Math.imul(seed,16777619) }
  seed += 0x6D2B79F5
  let x=seed
  x=Math.imul(x^(x>>>15),x|1); x^=x+Math.imul(x^(x>>>7),x|61)
  const r=((x^(x>>>14))>>>0)/4294967296
  const fattori=[0.90,0.95,1.00,1.05,1.10]
  const fattore=fattori[Math.min(fattori.length-1,Math.floor(r*fattori.length))]
  return Math.max(5, Math.round((budgetBase*fattore)/5)*5)
}

function getCapSportGiornaliero(book, budgetTotale=100) {
  const nome=getNomeNormalizzato(book?.nome)
  // Sisal ha un protocollo sport/volume più alto: non applichiamo il tetto standard 150€.
  // Per lo Sport di Lucy gli concediamo fino a 300€ al giorno, restando comunque sotto controllo.
  if (nome.includes('sisal')) return 300
  // (24/09/2026) Bet365 non ha più il tetto speciale da 800€: il Club che lo giustificava non esiste più.
  // Per i protocolli normali: circa +40% sul target, ma sui target ~100 non oltre 150€.
  const cap=Math.ceil((budgetTotale*1.40)/5)*5
  return budgetTotale<=120 ? Math.min(150,Math.max(budgetTotale,cap)) : Math.max(budgetTotale,cap)
}

function distribuisciStakeVariabili(book, nBet, budgetTotale) {
  if (nBet <= 1) return [budgetTotale]
  const seedText = `${new Date().toISOString().slice(0,10)}|sport|${book.id}|${book.nome}|${book.intestatario}`
  let seed = 2166136261
  for (let i=0;i<seedText.length;i++){ seed ^= seedText.charCodeAt(i); seed=Math.imul(seed,16777619) }
  const rnd=()=>{ seed+=0x6D2B79F5; let x=seed; x=Math.imul(x^(x>>>15),x|1); x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296 }
  const min = Math.max(5, Math.round((budgetTotale/nBet)*0.55/5)*5)
  let resto=budgetTotale; const out=[]
  for(let i=0;i<nBet-1;i++){
    const rim=nBet-i-1, media=resto/(rim+1)
    const lo=Math.min(min,resto-min*rim), hi=Math.max(lo,Math.min(resto-min*rim,media*1.65))
    let v=Math.round((lo+rnd()*(hi-lo))/5)*5
    v=Math.max(lo,Math.min(v,resto-min*rim)); out.push(v); resto-=v
  }
  out.push(resto)
  for(let i=out.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[out[i],out[j]]=[out[j],out[i]]}
  return out
}

function getQuotaMinSport(book, azione = '') {
  const nome = getNomeNormalizzato(book?.nome)
  if (nome.includes('betsson')) return 2.50
  const m = String(azione).match(/quota\s*(?:minima|min)\s*([0-9]+(?:[.,][0-9]+)?)/i)
  if (m) return Number(m[1].replace(',', '.'))
  if (BOOK_GRUPPO_LOTTOMATICA.some(k => nome.includes(k))) return 1.35
  return 1.01
}

function isLiveSoloSestine(book) {
  const n=getNomeNormalizzato(book?.nome)
  return n.includes('lottomatica') || n.includes('goldbet')
}
const SESTINE_ROULETTE = [
 [1,2,3,4,5,6],[4,5,6,7,8,9],[7,8,9,10,11,12],[10,11,12,13,14,15],
 [13,14,15,16,17,18],[16,17,18,19,20,21],[19,20,21,22,23,24],
 [22,23,24,25,26,27],[25,26,27,28,29,30],[28,29,30,31,32,33],[31,32,33,34,35,36]
]

function generaLucyLive(agendaItems = []) {
  const liveRegex = /(casin[oò]\s*live|live numeri|roulette|numeri)/i
  const target = agendaItems.filter(({ agenda }) =>
    (agenda?.azioni || []).some(a => liveRegex.test(a))
  )

  if (!target.length) {
    setLucyLiveProposte([])
    return
  }

  const attivi = books.filter(b => b.profilo_livello === 'attivo' && !lucyMaiProfilazione(b))
  const usati = new Set()
  const proposte = []

  target.forEach(({ book, agenda }) => {
    if (usati.has(book.id)) return

    // ── StarCasinò: 20 numeri × 25€ + 2 amici dei book a tavolo condiviso (almeno 6 numeri ciascuno) ──
    if (getNomeNormalizzato(book.nome).includes('starcasino')) {
      const azioneLive = agenda.azioni.find(a => liveRegex.test(a))
      const ammesso = b => LUCY_STAR_AMICI_BOOK.some(k => getNomeNormalizzato(b.nome).includes(k))
      // al massimo un amico "solo sestine" (Lottomatica/Goldbet): con due non resterebbero numeri per StarCasinò
      const candidati = attivi.filter(b => b.id !== book.id && !usati.has(b.id) && ammesso(b))
        .sort((a, b) => Number(isLiveSoloSestine(a)) - Number(isLiveSoloSestine(b)))
      const amiciStar = []
      for (const c of candidati) {
        if (amiciStar.length >= 2) break
        if (isLiveSoloSestine(c) && amiciStar.some(isLiveSoloSestine)) continue
        amiciStar.push(c)
      }
      if (amiciStar.length < 2) {
        proposte.push({ target: book, azione: azioneLive, insufficiente: true, amici: amiciStar, amiciRichiesti: 2 })
        return
      }
      ;[book, ...amiciStar].forEach(b => usati.add(b.id))
      const seedS = `${new Date().toISOString().slice(0,10)}|star|${book.id}|${book.intestatario}`
      let sd = 2166136261
      for (let i = 0; i < seedS.length; i++) { sd ^= seedS.charCodeAt(i); sd = Math.imul(sd, 16777619) }
      const rndS = () => { sd += 0x6D2B79F5; let t = sd; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
      const mescola = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rndS() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
      const occupati = new Set(), righe = []
      // prima la sestina vera per l'eventuale amico Lottomatica/Goldbet
      amiciStar.filter(isLiveSoloSestine).forEach(b => {
        const sest = mescola(SESTINE_ROULETTE)[0]
        sest.forEach(n => occupati.add(n))
        righe.push({ book: b, ruolo: 'Amico', tipo: 'Sestina', numeri: [...sest] })
      })
      const liberi = mescola(Array.from({ length: 37 }, (_, i) => i).filter(n => !occupati.has(n)))
      const numeriStar = liberi.slice(0, LUCY_STAR_NUMERI).sort((a, b) => a - b)
      const resto = liberi.slice(LUCY_STAR_NUMERI)
      const normali = amiciStar.filter(b => !isLiveSoloSestine(b))
      let pos = 0
      normali.forEach((b, i) => {
        const quanti = Math.ceil((resto.length - pos) / (normali.length - i))
        righe.push({ book: b, ruolo: 'Amico', tipo: 'Numeri', numeri: resto.slice(pos, pos + quanti).sort((a, b) => a - b) })
        pos += quanti
      })
      righe.unshift({ book, ruolo: 'Conto da lavorare', tipo: 'Numeri', numeri: numeriStar })
      proposte.push({
        target: book, azione: azioneLive, starcasino: true,
        gruppo: righe.map(g => {
          const perGiro = LUCY_STAR_EURO_NUMERO * g.numeri.length   // la sestina vale 6 × 25€ = 150€
          return { ...g, budget: perGiro, stakeNumeroIndicativo: LUCY_STAR_EURO_NUMERO, ripetizioni: LUCY_STAR_GIRI, budgetTotale: perGiro * LUCY_STAR_GIRI }
        })
      })
      return
    }

    const nome = getNomeNormalizzato(book.nome)
    const stessoGruppoLotto = BOOK_GRUPPO_LOTTOMATICA.some(k => nome.includes(k))
    let pool = attivi.filter(b => b.id !== book.id && !usati.has(b.id))

    // 13/10/2026: come amici si prendono PRIMA gli altri conti che oggi devono fare il Live (hanno Casinò Live in agenda): così fanno il loro Live dentro
    // questo gruppo e non restano fuori dalla tabella perché non ci sono abbastanza amici liberi (caso Laura Corà · Goldbet).
    const idTargetLive = new Set(target.map(t => t.book.id))
    const èGruppoLotto = b => BOOK_GRUPPO_LOTTOMATICA.some(k => getNomeNormalizzato(b.nome).includes(k))
    pool.sort((a,b) => {
      const ta = idTargetLive.has(a.id) ? 0 : 1, tb = idTargetLive.has(b.id) ? 0 : 1
      if (ta !== tb) return ta - tb
      // Per Lottomatica/GoldBet/Planetwin privilegia poi gli altri conti dello stesso gruppo.
      return stessoGruppoLotto ? (èGruppoLotto(a) ? 0 : 1) - (èGruppoLotto(b) ? 0 : 1) : 0
    })

    // 13/10/2026: le sestine coprono al massimo 36 numeri: nel gruppo di 6 deve esserci almeno UN conto non Lottomatica/Goldbet
    // (a lui vanno lo 0 e i numeri che restano). Prima con 6 conti Lottomatica/Goldbet l'ultimo restava senza sestina e spariva dalla tabella.
    const amici = []
    let speciali0 = isLiveSoloSestine(book) ? 1 : 0
    for (const c of pool) {
      if (amici.length >= 5) break
      if (isLiveSoloSestine(c)) { if (speciali0 >= 5) continue; speciali0++ }
      amici.push(c)
    }
    if (amici.length < 5) {
      proposte.push({
        target: book, azione: agenda.azioni.find(a => liveRegex.test(a)),
        insufficiente: true, amici, amiciRichiesti:5
      })
      return
    }

    const gruppo = [book, ...amici]
    gruppo.forEach(b => usati.add(b.id))

    // Matrice roulette 0-36 RANDOM ma senza duplicati.
    // Seed = data + conto target: resta stabile durante la giornata, cambia nei giorni/cicli successivi.
    const seedText = `${new Date().toISOString().slice(0,10)}|${book.id}|${book.nome}|${book.intestatario}`
    let seed = 2166136261
    for (let i=0; i<seedText.length; i++) {
      seed ^= seedText.charCodeAt(i)
      seed = Math.imul(seed, 16777619)
    }
    const rnd = () => {
      seed += 0x6D2B79F5
      let t = seed
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const numeri = Array.from({length: 37}, (_, i) => i)
    for (let i=numeri.length-1; i>0; i--) {
      const j = Math.floor(rnd() * (i+1))
      ;[numeri[i], numeri[j]] = [numeri[j], numeri[i]]
    }
    // Lottomatica/GoldBet ricevono sestine REALI; gli altri si dividono i numeri residui.
    const speciali = gruppo.filter(isLiveSoloSestine)
    const normali = gruppo.filter(b => !isLiveSoloSestine(b))
    const sestineMix=[...SESTINE_ROULETTE]
    for(let i=sestineMix.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[sestineMix[i],sestineMix[j]]=[sestineMix[j],sestineMix[i]]}
    const occupati=new Set(), assegnazioniLive=[]
    // 13/10/2026: le sestine si scelgono tutte insieme senza numeri in comune (con 5 conti è sempre possibile); prima la scelta una alla volta
    // poteva bloccarsi (es. 4-9, 10-15, 16-21, 22-27, 31-36 non lasciano posto a una sesta) e un conto restava fuori
    const sestineScelte=(()=>{
      const sol=[]
      const prova=()=>{
        if(sol.length===speciali.length) return true
        for(const x of sestineMix){
          if(sol.every(t=>t.every(n=>!x.includes(n)))){ sol.push(x); if(prova()) return true; sol.pop() }
        }
        return false
      }
      return prova()?sol:[]
    })()
    speciali.forEach((b,i)=>{
      const s=sestineScelte[i]
      if(s){s.forEach(n=>occupati.add(n));assegnazioniLive.push({book:b,tipo:'Sestina',numeri:[...s]})}
    })
    const residui=numeri.filter(n=>!occupati.has(n))
    let pos=0
    normali.forEach((b,i)=>{
      const quanti=Math.min(7,Math.ceil((residui.length-pos)/(normali.length-i)))
      assegnazioniLive.push({book:b,tipo:'Numeri',numeri:residui.slice(pos,pos+quanti).sort((a,b)=>a-b)})
      pos+=quanti
    })

    proposte.push({
      target: book,
      azione: agenda.azioni.find(a => liveRegex.test(a)),
      // V54: 10€ a numero, 60€ a sestina, da ripetere almeno 3 volte nel giorno del live
      gruppo: assegnazioniLive.map((g,i) => {
        const perGiro = g.tipo==='Sestina' ? LUCY_LIVE_EURO_SESTINA : LUCY_LIVE_EURO_NUMERO*g.numeri.length
        return {
          book:g.book,
          ruolo:g.book.id===book.id ? 'Conto da lavorare' : 'Amico',
          tipo:g.tipo,
          numeri:g.numeri,
          budget:perGiro,
          stakeNumeroIndicativo:LUCY_LIVE_EURO_NUMERO,
          ripetizioni:LUCY_LIVE_RIPETIZIONI,
          budgetTotale:perGiro*LUCY_LIVE_RIPETIZIONI
        }
      })
    })
  })

  setLucyLiveProposte(proposte)
}



// ── V31: storico Lucy su Supabase (tabelle lucy_bet_confermate e lucy_storico_giornate) ──
// localStorage resta come copia locale veloce. La fonte di verità è Supabase: cambiando PC
// lo storico e la rotazione dei conti ricompaiono da soli.
async function lucyUserIdSync() {
  const { data, error } = await supabase.auth.getUser()
  if(error || !data?.user?.id) throw new Error('utente non autenticato')
  return data.user.id
}

async function leggiTuttoLucy(tabella, colonne, uid, ordine) {
  const out=[]; const PAGE=1000
  for(let p=0;p<50;p++){
    let q=supabase.from(tabella).select(colonne).eq('user_id',uid)
    ordine.forEach(c=>{ q=q.order(c,{ascending:true}) })
    const { data, error } = await q.range(p*PAGE,p*PAGE+PAGE-1)
    if(error) throw error
    out.push(...(data||[]))
    if(!data || data.length<PAGE) break
  }
  return out
}

async function scriviBlocchiLucy(tabella, righe, conflitto) {
  for(let i=0;i<righe.length;i+=400){
    const { error } = await supabase.from(tabella).upsert(righe.slice(i,i+400),{onConflict:conflitto})
    if(error) throw error
  }
}

function rigaBetLucy(uid,x) {
  return { user_id:uid, key:x.key, data:x.data, tipo:x.tipo, book_id:String(x.bookId), creato:x.creato||new Date().toISOString(), rec:x }
}
function rigaGiornataLucy(uid,x) {
  return { user_id:uid, id:String(x.id), data:x.data, creato:x.creato||new Date().toISOString(), rec:x }
}

async function caricaLucyDaSupabase() {
  setLucySync({stato:'sync',msg:''})
  try {
    const uid=await lucyUserIdSync()
    const ultimaSync=localStorage.getItem('profittracker_lucy_last_sync')||''
    // Un record presente solo in locale viene caricato su Supabase se è nuovo (creato dopo l'ultima
    // sincronizzazione di questo PC) oppure se questo PC non si è mai sincronizzato (migrazione).
    // Se invece è vecchio e non è più su Supabase, è stato cancellato da un altro PC: si scarta.
    const daCaricare=(x)=>!ultimaSync || String(x?.creato||'')>ultimaSync

    const rowsBet=await leggiTuttoLucy('lucy_bet_confermate','key,rec',uid,['data','key'])
    const keysDb=new Set(rowsBet.map(r=>r.key))
    const soloLocaliBet=lucyConfermate.filter(x=>x?.key && !keysDb.has(x.key) && daCaricare(x))
    if(soloLocaliBet.length) await scriviBlocchiLucy('lucy_bet_confermate',soloLocaliBet.map(x=>rigaBetLucy(uid,x)),'user_id,key')
    const bet=[...rowsBet.map(r=>r.rec).filter(Boolean),...soloLocaliBet]

    const rowsGio=await leggiTuttoLucy('lucy_storico_giornate','id,rec',uid,['data','id'])
    const idsDb=new Set(rowsGio.map(r=>String(r.id)))
    const soloLocaliGio=lucyStorico.filter(x=>x?.id && !idsDb.has(String(x.id)) && daCaricare(x))
    if(soloLocaliGio.length) await scriviBlocchiLucy('lucy_storico_giornate',soloLocaliGio.map(x=>rigaGiornataLucy(uid,x)),'user_id,id')
    const gio=[...rowsGio.map(r=>r.rec).filter(Boolean),...soloLocaliGio].sort((a,b)=>String(b.data).localeCompare(String(a.data)))

    setLucyConfermate(bet); setLucyStorico(gio)
    try {
      localStorage.setItem('profittracker_lucy_confermate',JSON.stringify(bet))
      localStorage.setItem('profittracker_lucy_storico',JSON.stringify(gio))
      localStorage.setItem('profittracker_lucy_last_sync',new Date().toISOString())
    } catch {}
    setLucySync({stato:'ok',msg:''})
  } catch(e) {
    console.warn('[Lucy V31] sincronizzazione storico fallita:',e)
    setLucySync({stato:'errore',msg:e?.message||String(e)})
  }
}

async function sincronizzaLucyBet(prev,next) {
  try {
    const uid=await lucyUserIdSync()
    const prevKeys=new Set(prev.map(x=>x.key)), nextKeys=new Set(next.map(x=>x.key))
    const aggiunte=next.filter(x=>x?.key && !prevKeys.has(x.key))
    const rimosse=prev.filter(x=>x?.key && !nextKeys.has(x.key)).map(x=>x.key)
    if(aggiunte.length) await scriviBlocchiLucy('lucy_bet_confermate',aggiunte.map(x=>rigaBetLucy(uid,x)),'user_id,key')
    for(let i=0;i<rimosse.length;i+=200){
      const { error } = await supabase.from('lucy_bet_confermate').delete().eq('user_id',uid).in('key',rimosse.slice(i,i+200))
      if(error) throw error
    }
    setLucySync({stato:'ok',msg:''})
  } catch(e) {
    console.warn('[Lucy V31] salvataggio bet su Supabase fallito:',e)
    setLucySync({stato:'errore',msg:e?.message||String(e)})
  }
}

async function sincronizzaLucyGiornate(prev,next) {
  try {
    const uid=await lucyUserIdSync()
    const prevIds=new Set(prev.map(x=>String(x.id))), nextIds=new Set(next.map(x=>String(x.id)))
    // una conferma successiva nello stesso giorno sostituisce la precedente: si riscrivono anche gli id nuovi
    const aggiunte=next.filter(x=>x?.id && !prevIds.has(String(x.id)))
    const rimosse=prev.filter(x=>x?.id && !nextIds.has(String(x.id))).map(x=>String(x.id))
    if(aggiunte.length) await scriviBlocchiLucy('lucy_storico_giornate',aggiunte.map(x=>rigaGiornataLucy(uid,x)),'user_id,id')
    for(let i=0;i<rimosse.length;i+=200){
      const { error } = await supabase.from('lucy_storico_giornate').delete().eq('user_id',uid).in('id',rimosse.slice(i,i+200))
      if(error) throw error
    }
    setLucySync({stato:'ok',msg:''})
  } catch(e) {
    console.warn('[Lucy V31] salvataggio giornata su Supabase fallito:',e)
    setLucySync({stato:'errore',msg:e?.message||String(e)})
  }
}

// V32: ultimo movimento di un conto = data dell'ultima bet confermata (qualsiasi tipo) o segnata a mano
function ultimoMovimentoBookLucy(bookId) {
  let ultimo=''
  lucyConfermate.forEach(x=>{ if(x?.bookId===bookId && String(x.data)>ultimo) ultimo=String(x.data) })
  return ultimo||null
}

// 10/10/2026 — ultimo movimento "efficace" di un conto di mantenimento, dopo l'azzeramento dell'arretrato:
// se l'ultimo movimento vero è più vecchio del punto di ripartenza, il conto riparte da LUCY_AZZERAMENTO + il suo offset stabile
// (prima scadenza = 10/10 + offset, quindi scaglionata); se ha un movimento più recente vale quello vero.
function ultimoMantEffettivoLucy(book, regola) {
  const reale = ultimoMovimentoBookLucy(book.id)
  const offset = hashBook(book.id, 6060) % regola.ogni_giorni
  const partenza = aggiungiGiorniLucy(LUCY_AZZERAMENTO, offset - (regola.ogni_giorni - regola.anticipo_giorni))
  return reale && reale > partenza ? reale : partenza
}

// 27/09/2026 — REGISTRO DI PROFILAZIONE MANUALE: operazioni profilative fatte a mano su un conto.
// Il conto passa in Profilazione (qualunque stato avesse) ed entra nel giro con gli altri; se "copre la giornata",
// le bet di profilazione di quel giorno risultano fatte (niente doppioni negli incroci, niente arretrate).
// 23/10/2026: l'importo del registro manuale può essere un numero (10) oppure un intervallo (5/15, 5-15):
// per il mantenimento conta che ci sia stata una bet, non quanto. Con l'intervallo si salva la media (per i totali) e il testo "5-15".
function leggiImportoManuale(valore) {
  const s = String(valore ?? '').replace(',', '.').trim()
  const m = s.match(/^(\d+(?:\.\d+)?)\s*[\/\-–]\s*(\d+(?:\.\d+)?)$/)
  if (m) {
    const lo = Math.min(Number(m[1]), Number(m[2])), hi = Math.max(Number(m[1]), Number(m[2]))
    return { stake: Math.round((lo + hi) / 2 * 100) / 100, testo: `${lo}-${hi}`, intervallo: true }
  }
  const n = Number(s)
  return { stake: Number.isFinite(n) && n > 0 ? n : 0, testo: '', intervallo: false }
}
function giornoCopertoManuale(bookId, data) {
  return lucyConfermate.some(x => x?.manualeProf && x.copreGiorno && String(x.bookId) === String(bookId) && x.data === data)
}
function registroManualeProf() {
  return lucyConfermate.filter(x => x?.manualeProf).sort((a, b) => String(b.data).localeCompare(String(a.data)) || String(b.creato).localeCompare(String(a.creato)))
}
async function registraProfilazioneManuale({ book, data, tipoOp, importo, descrizione, copreGiorno, cosa = 'profilazione', senzaConferma = false }) {
  if (!book) { setErrorMessage('Scegli il conto'); return false }
  const oggiIso = lucyOggi()
  if (!data || data > oggiIso) { setErrorMessage('La data non può essere nel futuro'); return false }
  const imp = leggiImportoManuale(importo)
  if (String(importo || '').trim() && !imp.stake) { setErrorMessage('Importo non valido: scrivi un numero (10) o un intervallo (5/15)'); return false }
  // 14/10/2026: l'operazione può contare come mantenimento, profilazione o recupero. Solo la profilazione porta il conto in Profilazione.
  const cambia = !PROF_STANDBY && cosa === 'profilazione' && book.profilo_livello !== 'attivo'
  const stati = { dormiente: 'Dormiente', mantenimento: 'Mantenimento', attivo: 'Profilazione' }
  if (!senzaConferma && !window.confirm(`${book.nome} – ${book.intestatario || '—'}\n${data.split('-').reverse().join('/')} · ${tipoOp}${imp.stake ? ` · ${imp.testo || imp.stake}€` : ''}${descrizione ? `\n"${descrizione}"` : ''}\n\n${cambia ? `Il conto passa da ${stati[String(book.profilo_livello || '').startsWith('mantenimento') ? 'mantenimento' : book.profilo_livello] || 'non impostato'} a PROFILAZIONE.\n` : ''}${copreGiorno ? 'Le bet di profilazione di quel giorno risultano fatte.' : 'Conta come una movimentazione, le bet del giorno restano da fare.'}\n\nRegistro?`)) return false
  const rec = {
    key: `manprof|${data}|${book.id}|${Date.now()}`, data, creato: new Date().toISOString(), tipo: 'manuale',
    manualeProf: true, copreGiorno: cosa === 'profilazione' && !!copreGiorno, tipoOp, tipoConto: cosa,
    bookId: book.id, book: book.nome, intestatario: book.intestatario,
    partita: descrizione || `Operazione manuale (${tipoOp})`, orario: '—', mercato: tipoOp, esito: '—', stake: imp.stake, quota: 0, ...(imp.testo ? { stakeTesto: imp.testo } : {})
  }
  salvaLucyConfermate([...lucyConfermate, rec])
  if (cambia) await updateProfiloLivello(book.id, 'attivo')   // per i book con più profilazioni si apre la scelta
  setMessage(`✍️ Registrato: ${book.nome} (${book.intestatario || '—'})${cambia ? ' · ora in Profilazione' : ''}`)
  return true
}
// 16/10/2026 — stessa operazione su più conti in un colpo solo (es. una superquota giocata su 19 conti):
// una sola conferma e un solo salvataggio. I conti con più varianti di profilazione NON vengono spostati in
// automatico (serve la scelta della variante): l'operazione si registra comunque e te lo dico nel messaggio.
async function registraProfilazioneManualeMulti({ libri, data, tipoOp, importo, descrizione, copreGiorno, cosa = 'profilazione', senzaConferma = false }) {
  if (!libri || !libri.length) { setErrorMessage('Scegli almeno un conto'); return false }
  if (libri.length === 1) return registraProfilazioneManuale({ book: libri[0], data, tipoOp, importo, descrizione, copreGiorno, cosa, senzaConferma })
  const oggiIso = lucyOggi()
  if (!data || data > oggiIso) { setErrorMessage('La data non può essere nel futuro'); return false }
  const daCambiare = !PROF_STANDBY && cosa === 'profilazione' ? libri.filter(b => b.profilo_livello !== 'attivo') : []
  const conVarianti = daCambiare.filter(b => getVariantiProfilazione(b.nome))
  const senzaVarianti = daCambiare.filter(b => !getVariantiProfilazione(b.nome))
  const elenco = libri.slice(0, 25).map(b => `• ${b.nome} – ${b.intestatario || '—'}`).join('\n') + (libri.length > 25 ? `\n… e altri ${libri.length - 25}` : '')
  const imp = leggiImportoManuale(importo)
  if (String(importo || '').trim() && !imp.stake) { setErrorMessage('Importo non valido: scrivi un numero (10) o un intervallo (5/15)'); return false }
  const tot = Math.round(imp.stake * 100 * libri.length) / 100
  if (!senzaConferma && !window.confirm(`${libri.length} conti\n${elenco}\n\n${data.split('-').reverse().join('/')} · ${tipoOp}${imp.stake ? ` · ${imp.testo || imp.stake}€ a conto${imp.intervallo ? '' : ` (totale ${tot}€)`}` : ''}${descrizione ? `\n"${descrizione}"` : ''}\n\n${senzaVarianti.length ? `${senzaVarianti.length} conti passano a PROFILAZIONE.\n` : ''}${conVarianti.length ? `${conVarianti.length} conti hanno più profilazioni: restano dove sono (la variante va scelta a mano).\n` : ''}${cosa === 'profilazione' && copreGiorno ? 'Le bet di profilazione di quel giorno risultano fatte.' : 'Conta come una movimentazione, le bet del giorno restano da fare.'}\n\nRegistro?`)) return false
  const adesso = Date.now()
  const nuovi = libri.map(book => ({
    key: `manprof|${data}|${book.id}|${adesso}`, data, creato: new Date().toISOString(), tipo: 'manuale',
    manualeProf: true, copreGiorno: cosa === 'profilazione' && !!copreGiorno, tipoOp, tipoConto: cosa,
    bookId: book.id, book: book.nome, intestatario: book.intestatario,
    partita: descrizione || `Operazione manuale (${tipoOp})`, orario: '—', mercato: tipoOp, esito: '—', stake: imp.stake, quota: 0, ...(imp.testo ? { stakeTesto: imp.testo } : {})
  }))
  salvaLucyConfermate([...lucyConfermate, ...nuovi])
  for (const b of senzaVarianti) await updateProfiloLivello(b.id, 'attivo')
  setMessage(`✍️ Registrate ${libri.length} operazioni${senzaVarianti.length ? ` · ${senzaVarianti.length} conti ora in Profilazione` : ''}${conVarianti.length ? ` · ${conVarianti.length} conti con più profilazioni da spostare a mano` : ''}`)
  return true
}
function annullaRegistrazioneManuale(rec) {
  if (!window.confirm(`Tolgo dal registro: ${rec.book} – ${rec.intestatario || '—'} del ${String(rec.data).split('-').reverse().join('/')}?\n(lo stato del conto non cambia)`)) return
  salvaLucyConfermate(lucyConfermate.filter(x => x.key !== rec.key))
}

// Movimentazione fatta fuori da Lucy (es. bet di protocollo giocata a mano): conta come uso del conto.
function segnaMovimentatoLucy(book) {
  const key=`manuale|${lucyOggi()}|${book.id}`
  if(lucyConfermate.some(x=>x.key===key)) return
  const rec={
    key,data:lucyOggi(),creato:new Date().toISOString(),tipo:'manuale',
    bookId:book.id,book:book.nome,intestatario:book.intestatario,
    partita:'Movimentazione manuale',orario:'—',mercato:'—',esito:'—',stake:0,quota:0
  }
  salvaLucyConfermate([...lucyConfermate,rec])
}

// V33 — RECUPERI. Ogni volta che prepari gli incroci, Lucy salva su Supabase le bet di PROFILAZIONE attese
// per quel giorno (tabella lucy_bet_attese). Il giorno dopo, quelle non confermate vengono riproposte per
// LUCY_RECUPERO_MAX_GG giorni. "Fatta" non si segna: si deduce dalle bet confermate in Lucy (la k-esima bet
// confermata del giorno copre la bet numero k) o dalla conferma della riga di recupero. Le bet di mantenimento
// non servono: restano in agenda finché non le movimenti (V32).
function calcolaRecuperiLucy(righe, dataOggi) {
  const out=[]
  ;(righe||[]).forEach(r=>{
    if(!r || r.data>=dataOggi) return
    if(r.data<LUCY_AZZERAMENTO) return   // 10/10/2026: arretrato azzerato, si riparte da oggi
    if(giorniTraLucy(r.data,dataOggi)>LUCY_RECUPERO_MAX_GG) return
    const book=books.find(b=>String(b.id)===String(r.book_id))
    if(!book || book.profilo_livello!=='attivo' || lucyMaiSport(book) || lucyNoSportInProfilazione(book)) return          // ciclo finito, conto cambiato di stato o solo-casinò
    if (giornoCopertoManuale(r.book_id, r.data)) return false   // 27/09/2026: profilazione registrata a mano quel giorno
    const fatte=lucyConfermate.filter(x=>String(x?.bookId)===String(r.book_id) && x.data===r.data && x.tipo==='profilazione' && !x.recupero).length
    if(fatte>=Number(r.bet_numero)) return                        // già coperta dalle bet confermate quel giorno
    if(lucyConfermate.some(x=>x?.recuperoKey===r.key)) return     // già recuperata
    if(lucyDecisioni.some(d=>d.decisione==='saltata'&&String(d.book_id)===String(r.book_id)&&d.data===r.data)) return // 02/10/2026: saltata da Sergio
    out.push({ key:r.key, dataOrigine:r.data, book, betNumero:Number(r.bet_numero), betRichieste:Number(r.bet_richieste)||null,
      stake:Number(r.stake)||0, budgetTotale:Number(r.budget_totale)||0, azione:r.azione||'' })
  })
  return out
}

// V34: scrive su Supabase le bet attese di oggi (istantanea dell'ultima preparazione) solo se la giornata è "vera",
// cioè c'è almeno una conferma. Idempotente: le chiavi già presenti non vengono toccate.
async function salvaAtteseOggiLucy() {
  try {
    const raw=localStorage.getItem('profittracker_lucy_attese_oggi')
    if(!raw) return
    const snap=JSON.parse(raw)
    if(!snap || snap.data!==lucyOggi() || snap.salvato || !Array.isArray(snap.righe) || !snap.righe.length) return
    const uid=await lucyUserIdSync()
    const { error } = await supabase.from('lucy_bet_attese').upsert(snap.righe.map(r=>({...r,user_id:uid})),{onConflict:'user_id,key',ignoreDuplicates:true})
    if(error) throw error
    localStorage.setItem('profittracker_lucy_attese_oggi',JSON.stringify({...snap,salvato:true}))
  } catch(e) {
    console.warn('[Lucy V34] salvataggio bet attese fallito:',e?.message||e)
  }
}

// V53: registra che è arrivata una riservata (riparte il conteggio dei 30 giorni)
async function segnaRiservataRicevuta(book) {
  const oggi = lucyOggi()
  const { error } = await supabase.from('books').update({ profilo_ultima_riservata: oggi }).eq('id', book.id)
  if (error) {
    setErrorMessage(`Non riesco a salvare la riservata (${error.message}). Su Supabase esegui: alter table books add column if not exists profilo_ultima_riservata date;`)
    return
  }
  setBooks(prev => prev.map(b => b.id === book.id ? { ...b, profilo_ultima_riservata: oggi } : b))
  setMessage(`📩 Riservata registrata per ${book.nome} · ${book.intestatario}: i 30 giorni ripartono da oggi.`)
}

// V53: riparte il ciclo di profilazione da oggi
async function riavviaCicloProfilo(book) {
  if (!window.confirm(`Riavviare da oggi il ciclo di profilazione di ${book.nome} · ${book.intestatario}?`)) return
  const oggi = lucyOggi()
  const { error } = await supabase.from('books').update({ profilo_ciclo_inizio: oggi }).eq('id', book.id)
  if (error) { setErrorMessage(`Non riesco a riavviare il ciclo: ${error.message}`); return }
  await supabase.from('books').update({ profilo_ultima_riservata: null }).eq('id', book.id)   // se la colonna non c'è, non importa
  setBooks(prev => prev.map(b => b.id === book.id ? { ...b, profilo_ciclo_inizio: oggi, profilo_ultima_riservata: null } : b))
  setMessage(`↻ Ciclo di profilazione riavviato da oggi per ${book.nome} · ${book.intestatario}.`)
}

// V53: quanti conti in profilazione sono in ciclo, a fine ciclo o da riavviare
function riepilogoPostCicloLucy() {
  const oggiStr = lucyOggi()
  let inCiclo = 0, fineCiclo = 0, daRiavviare = 0
  books.filter(b => b.profilo_livello === 'attivo').forEach(b => {
    const tipo = tipoCicloProfilazione(b)
    if (!DURATA_CICLO_PROFILAZIONE_GG[tipo] || !b.profilo_ciclo_inizio) return
    const p = getPromemoriaPostCiclo(b, oggiStr, tipo)
    if (!p) inCiclo++
    else if (p.riprendi) daRiavviare++
    else fineCiclo++
  })
  return { inCiclo, fineCiclo, daRiavviare }
}

// Riepilogo della "rete 60 giorni" sui conti in mantenimento
function riepilogoMantenimento60Lucy() {
  const p = pianoMant10()
  const daFare = p.oggi.filter(v => !v.fattoOggi).length
  return { totale: p.totale, ok: p.totale - p.fermi, daFare, scaduti: 0, inAttesa: 0 }
}

// 27/12/2026 — 10 slot al giorno. Entrano tutti i conti, tranne dormienti, chiusi, limitati col recupero acceso,
// clienti terminati e, se la profilazione è attiva, quelli in profilazione. I conti delle mirate li gestisce Sergio.
function movimentiConti() {
  return [
    ...lucyConfermate.map(x => ({ id: x?.bookId, data: x?.data })),
    ...(fatteMirate || []).flatMap(f => (f.conti || []).map(id => ({ id, data: f.data }))),
    ...(movimentiEsterni || []),
  ]
}
function pianoMant10() {
  return pianoMantenimento({
    books, movimenti: movimentiConti(), oggi: lucyOggi(), rinvii: rinviiSlot,
    mirateIds: new Set((gruppiMirati || []).flatMap(g => (g.conti || []).map(String))),
    escludi: b => b.profilo_livello === 'dormiente' || /\bchius[oa]\b/i.test(String(b.note || '')) && !/chiuder\w*\s+e\s+riaprir/i.test(String(b.note || ''))
      || recuperiConti.some(r => String(r.book_id) === String(b.id) && recuperoAttivo({ stato: r }) && limitazioniDaNota(b.note).includes(r.tipo)) || daChiudereERiaprire(b) || (!PROF_STANDBY && b.profilo_livello === 'attivo') || clienteTerminato(b.intestatario),
  })
}

function salvaLucyConfermate(next) {
  const prev=lucyConfermate
  setLucyConfermate(next)
  try { localStorage.setItem('profittracker_lucy_confermate', JSON.stringify(next)) } catch {}
  sincronizzaLucyBet(prev,next)
}

function lucyOggi() { return new Date().toLocaleDateString('sv-SE') }

// V43: etichetta "sport · campionato" per la tabella (es. "🏈 Football americano · NFL")
function sportLabelLucy(p) {
  const raw=String(p?.lega||'').replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\uFE0F?\s*/u,'').trim()
  const tab={ATP:'🎾 Tennis · ATP',WTA:'🎾 Tennis · WTA',MLB:'⚾ Baseball · MLB',NFL:'🏈 Football americano · NFL',NHL:'🏒 Hockey · NHL',
    MLS:'⚽ Calcio · MLS','Liga MX':'⚽ Calcio · Liga MX','J-League':'⚽ Calcio · J-League','Europa League':'⚽ Calcio · Europa League'}
  if(tab[raw]) return tab[raw]
  if(p?.mercato==='Tennis Vincente') return `🎾 Tennis${raw && raw!=='Tennis'?` · ${raw}`:''}`
  return `⚽ Calcio${raw?` · ${raw}`:''}`
}

// ── V47: tabella bet a BLOCCHI — un riquadro per incrocio, colori per esito, filtri ───────────────
function righeIncrocioLucy(p, pi) {
  const rows0=[
    ...(p.assegnazioni||[]).map(a=>({...a,tipoRiga:a.recupero?'RECUPERO PROF.':a.tipoConto==='recupero'?(a.spot?'OPERAZIONE SPOT':'RECUPERO CONTO'):a.tipoConto==='mantenimento'?'MANT. PROTOCOLLO':'PROFILAZIONE'})),
    ...(p.extraProfilazione||[]).map(a=>({...a,tipoRiga:'EXTRA PROF.'})),
    ...(p.integrazioni||[]).map(a=>({...a,tipoRiga:'MANTENIMENTO'}))
  ]
  // 14/10/2026: ogni riga ha un id (serve per scrivere la tua quota); se cambi una quota Lucy ricalcola gli stake come negli incroci senza quote,
  // lasciando com'erano le bet già confermate
  rows0.forEach((a,i)=>{ if(!a.rid) rows0[i]={...a,rid:`A|${a.book.id}|${a.esito}`} })
  const cambiate=quoteCambiateLucy(p,pi,rows0)
  const rowsBase=cambiate?rows0.map(a=>{
    const tipoR=(a.tipoRiga==='PROFILAZIONE'||a.tipoRiga==='RECUPERO PROF.')?'profilazione':(a.tipoRiga==='RECUPERO CONTO'||a.tipoRiga==='OPERAZIONE SPOT')?'recupero':a.tipoRiga==='EXTRA PROF.'?'extra':'mantenimento'
    const rec=lucyConfermate.find(x=>x.data===lucyOggi() && x.tipo===tipoR && x.partita===`${p.home} - ${p.away}` && x.mercato===p.mercato && String(x.bookId)===String(a.book.id) && x.esito===a.esito)
    return rec?{...a,stake:Number(rec.stake),quota:Number(rec.quota),fissa:true}:a
  }):rows0
  const rows=(p.manuale||cambiate)?righeManualiLucy(p,pi,rowsBase):rows0
  const riep=(p.manuale||cambiate)?riepilogoManualeLucy(p,pi,rows):null
  const dettagli=rows.map(a=>{
    const tipo=(a.tipoRiga==='PROFILAZIONE'||a.tipoRiga==='RECUPERO PROF.')?'profilazione':(a.tipoRiga==='RECUPERO CONTO'||a.tipoRiga==='OPERAZIONE SPOT')?'recupero':a.tipoRiga==='EXTRA PROF.'?'extra':'mantenimento'
    const key=keyBetLucy(p,a,tipo)
    return {a,tipo,key,ok:lucyConfermate.some(x=>x.key===key),pronta:!(p.manuale||cambiate)||(Number(a.stake)>0&&Number(a.quota)>0)}
  })
  return {dettagli,riep,cambiate}
}

// 14/10/2026 (Sergio) · SOLO CONTI: un incrocio senza partita. Lucy dice su quali conti fare l'operazione e l'importo della prima bet;
// la partita e il mercato li scegli tu (matcher ADP) e il conto di copertura lo usi per l'altra gamba (importo e quota li dà il matcher).
function bloccoSoloContiLucy(p, pi, numero) {
  const {dettagli}=righeIncrocioLucy(p,pi)
  const fatte=dettagli.filter(d=>d.ok).length
  const th={padding:'4px 8px',textAlign:'left',fontSize:9,color:'#64748b',fontWeight:800,borderBottom:'1px solid #e2e8f0',background:'#f8fafc'}
  const ruolo=a=>({
    'PROFILAZIONE':{t:'Profilazione',bg:'#dcfce7',tx:'#166534'},
    'RECUPERO CONTO':{t:'Recupero conto',bg:'#fee2e2',tx:'#991b1b'},
    'OPERAZIONE SPOT':{t:'Operazione spot',bg:'#fef9c3',tx:'#854d0e'},
    'RECUPERO PROF.':{t:'Profilazione arretrata',bg:'#ffedd5',tx:'#9a3412'},
    'MANT. PROTOCOLLO':{t:'Mantenimento',bg:'#fef3c7',tx:'#92400e'},
    'MANTENIMENTO':{t:'Copertura',bg:'#e0e7ff',tx:'#3730a3'},
    'EXTRA PROF.':{t:'Extra',bg:'#f3e8ff',tx:'#6b21a8'}
  }[a.tipoRiga]||{t:a.tipoRiga,bg:'#e2e8f0',tx:'#334155'})
  return (
    <div key={`inc-${pi}`} style={{border:'1px solid #94a3b8',borderRadius:10,overflow:'hidden',background:'#fff',marginBottom:12,boxShadow:'0 1px 3px rgba(0,0,0,.08)'}}>
      <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',padding:'7px 10px',background:'#e2e8f0',borderBottom:'1px solid #cbd5e1'}}>
        <span style={{background:'#1e293b',color:'#fff',borderRadius:6,padding:'2px 8px',fontWeight:900,fontSize:12}}>#{numero}</span>
        <span style={{fontWeight:900,fontSize:13}}>🔎 {p.home}</span>
        <span style={{marginLeft:'auto',display:'flex',gap:10,alignItems:'center',fontSize:11}}>
          {dettagli.some(d=>!d.ok) && <button title="Apre i book di questo incrocio (bet non ancora fatte) sui telefoni giusti" onClick={()=>apriContiSuTelefoni(dettagli.filter(d=>!d.ok).map(d=>d.a.book), `l'incrocio #${numero}`)} style={{background:'#0ea5e9',color:'white',border:0,borderRadius:6,padding:'3px 8px',fontWeight:900,fontSize:10,cursor:'pointer'}}>📱 Apri tutti ({dettagli.filter(d=>!d.ok).length})</button>}
          <span style={{fontWeight:800,color:fatte===dettagli.length&&dettagli.length>0?'#166534':'#475569'}}>{fatte}/{dettagli.length} fatte</span>
        </span>
      </div>
      <div style={{overflowX:'auto'}}>
      <table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}>
        <thead><tr><th style={th}>CONTO</th><th style={th}>RUOLO</th><th style={{...th,textAlign:'right'}}>IMPORTO PRIMA BET</th><th style={{...th,textAlign:'right'}}>QUOTA MIN</th><th style={th}></th></tr></thead>
        <tbody>
          {dettagli.map(({a,tipo,key,ok},ri)=>{
            const r=ruolo(a); const dec=!ok&&decisioneBetLucy(key); const copertura=a.tipoRiga==='MANTENIMENTO'
            const dettaglio=[a.betNumero&&a.betRichieste?`bet ${a.betNumero}/${a.betRichieste}`:null,a.budgetTotale?`target ${Number(a.budgetTotale).toFixed(0)}€`:null].filter(Boolean).join(' · ')
            return (
              <tr key={`${pi}-${ri}-${a.book.id}`} style={{background:ok?'#f0fdf4':dec?'#f1f5f9':'#fff',borderBottom:'1px solid #f1f5f9',opacity:dec?0.7:1}}>
                <td style={{padding:'5px 8px'}}>
                  <div style={{fontWeight:900}}>{a.book.nome}</div>
                  <div style={{color:'#475569'}}>{a.book.intestatario}</div>
                  {dettaglio && <div style={{fontSize:9,color:'#94a3b8'}}>{dettaglio}</div>}
                </td>
                <td style={{padding:'5px 8px'}}><span style={{background:r.bg,color:r.tx,borderRadius:6,padding:'2px 7px',fontWeight:800,fontSize:10,whiteSpace:'nowrap'}}>{r.t}</span></td>
                <td style={{padding:'5px 8px',fontWeight:900,fontSize:13,textAlign:'right'}}>{copertura ? <i style={{color:'#64748b',fontWeight:600,fontSize:11}}>lo dà il matcher</i> : `${Number(a.stake||0).toFixed(2)} €`}</td>
                <td style={{padding:'5px 8px',textAlign:'right',color:'#475569',fontWeight:700}}>{!copertura && a.quotaMin ? Number(a.quotaMin).toFixed(2) : '—'}</td>
                <td style={{padding:'5px 8px',textAlign:'right',whiteSpace:'nowrap'}}>
                  {ok ? <span style={{color:'#166534',fontWeight:900,fontSize:11}}>✓ fatta</span>
                    : dec ? <span style={{color:'#64748b',fontWeight:800,fontSize:11}}>{dec.decisione==='saltata'?'⏭ saltata':'🔁 rimandata'}</span>
                    : <span>
                        <button onClick={()=>confermaSingolaBetLucy(p,a,tipo)} style={{background:'#2563eb',color:'white',border:0,borderRadius:6,padding:'6px 9px',fontSize:10,fontWeight:900,cursor:'pointer'}}>FATTA</button>
                        <button title="Rimanda: Lucy la ripropone nei prossimi giorni" onClick={()=>decidiBetLucy(p,a,tipo,'rimandata')} style={{marginLeft:4,background:'#fef3c7',color:'#92400e',border:'1px solid #fcd34d',borderRadius:6,padding:'5px 7px',fontSize:10,fontWeight:900,cursor:'pointer'}}>🔁</button>
                        <button title="Salta: non viene riproposta" onClick={()=>decidiBetLucy(p,a,tipo,'saltata')} style={{marginLeft:3,background:'#fee2e2',color:'#991b1b',border:'1px solid #fca5a5',borderRadius:6,padding:'5px 7px',fontSize:10,fontWeight:900,cursor:'pointer'}}>⏭</button>
                      </span>}
                </td>
              </tr>)
          })}
        </tbody>
      </table>
      </div>
      <div style={{padding:'5px 10px',fontSize:10,background:'#f8fafc',borderTop:'1px solid #e2e8f0',color:'#475569'}}>
        Scegli la partita dal matcher: gioca il conto base con l&apos;importo indicato (quota minima del protocollo) e usa il conto di copertura per l&apos;altra gamba.
      </div>
    </div>
  )
}

function bloccoIncrocioLucy(p, pi, numero) {
  if(p.segnaposto) return bloccoSoloContiLucy(p,pi,numero)
  const {dettagli,riep,cambiate}=righeIncrocioLucy(p,pi)
  const palette=[{bg:'#dbeafe',bd:'#60a5fa',tx:'#1e3a8a'},{bg:'#fce7f3',bd:'#f472b6',tx:'#831843'},{bg:'#dcfce7',bd:'#4ade80',tx:'#14532d'}]
  const col=e=>palette[Math.max(0,(p.esiti||[]).findIndex(([n])=>n===e))%palette.length]
  const ruoli={
    'PROFILAZIONE':{t:'Profilazione',bg:'#dcfce7',tx:'#166534'},
    'RECUPERO CONTO':{t:'Recupero conto',bg:'#fee2e2',tx:'#991b1b'},
    'OPERAZIONE SPOT':{t:'Operazione spot',bg:'#fef9c3',tx:'#854d0e'},
    'RECUPERO PROF.':{t:'Profilazione arretrata',bg:'#ffedd5',tx:'#9a3412'},   // 10/10/2026: non è un conto limitato, è una bet di profilazione non fatta nei giorni scorsi
    'MANT. PROTOCOLLO':{t:'Mant. protocollo',bg:'#fef3c7',tx:'#92400e'},
    'MANTENIMENTO':{t:'Mantenimento',bg:'#e0e7ff',tx:'#3730a3'},   // 13/10/2026 (Sergio): i conti di mantenimento usati come copertura si chiamano Mantenimento
    'EXTRA PROF.':{t:'Extra',bg:'#f3e8ff',tx:'#6b21a8'}
  }
  const fatte=dettagli.filter(d=>d.ok).length
  const ricalcolato = p.manuale || cambiate
  const costo = ricalcolato ? (riep&&riep.completo?riep.costo:null) : costoPeggioreIncrocioLucy(p)
  const scenari = ricalcolato ? (riep&&riep.completo ? (p.esiti||[]).map(([e],i)=>({esito:e,netto:riep.nets[i]})) : []) : (p.scenari||[])
  const th={padding:'4px 8px',textAlign:'left',fontSize:9,color:'#64748b',fontWeight:800,borderBottom:'1px solid #e2e8f0',background:'#f8fafc'}
  return (
    <div key={`inc-${pi}`} style={{border:'1px solid #94a3b8',borderRadius:10,overflow:'hidden',background:'#fff',marginBottom:12,boxShadow:'0 1px 3px rgba(0,0,0,.08)'}}>
      <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',padding:'7px 10px',background:'#e2e8f0',borderBottom:'1px solid #cbd5e1'}}>
        <span style={{background:'#1e293b',color:'#fff',borderRadius:6,padding:'2px 8px',fontWeight:900,fontSize:12}}>#{numero}</span>
        <span style={{fontWeight:800,color:'#1e3a8a',fontSize:11}}>{sportLabelLucy(p)}</span>
        <span style={{fontWeight:900,fontSize:13}}>{p.segnaposto ? `🔎 ${p.home}` : `${p.home} – ${p.away}`}</span>
        <span style={{background:'#fff',border:'1px solid #94a3b8',borderRadius:6,padding:'1px 7px',fontWeight:900,fontSize:11}}>🕒 {p.orario||'—'}</span>
        <span style={{background:'#fff',border:'1px solid #94a3b8',borderRadius:6,padding:'1px 7px',fontWeight:700,fontSize:11}}>{p.mercato||''}</span>
        {p.manuale && <span style={{background:'#fde68a',color:'#92400e',borderRadius:6,padding:'1px 7px',fontWeight:800,fontSize:10}}>🧮 SENZA QUOTE</span>}
        <span style={{marginLeft:'auto',display:'flex',gap:10,alignItems:'center',fontSize:11}}>
          {dettagli.some(d=>!d.ok) && <button title="Apre tutti i book di questo incrocio (bet non ancora fatte) sui telefoni giusti" onClick={()=>apriContiSuTelefoni(dettagli.filter(d=>!d.ok).map(d=>d.a.book), `l'incrocio #${numero} (${p.home} – ${p.away})`)} style={{background:'#0ea5e9',color:'white',border:0,borderRadius:6,padding:'3px 8px',fontWeight:900,fontSize:10,cursor:'pointer'}}>📱 Apri tutti ({dettagli.filter(d=>!d.ok).length})</button>}
          <span style={{fontWeight:800,color:fatte===dettagli.length&&dettagli.length>0?'#166534':'#475569'}}>{fatte}/{dettagli.length} fatte</span>
          <span style={{fontWeight:900,color:costo==null?'#92400e':(costo>0.005?'#b91c1c':'#166534')}}>{costo==null?'quote da inserire':`costo max ${Number(costo).toFixed(2)} €`}</span>
        </span>
      </div>
      {(p.pronox||p.pronoxManuale) && (
        <div style={{padding:'3px 10px',fontSize:10,background:'#f0fdfa',color:'#0f766e',borderBottom:'1px solid #ccfbf1'}}>
          🧠 PronoX: <b>{p.pronox?.preferito||p.pronoxManuale}</b>
          {p.pronox ? <> · fiducia {(p.pronox.prob*100).toFixed(1)}% (modello {(p.pronox.probModello*100).toFixed(1)}% · mercato {(p.pronox.probMercato*100).toFixed(1)}%) · copertura {p.coperturaMancante?.length ? 'prevista' : ''} sull'esito opposto al {Math.round(p.pronox.protezione*100)}%</> : ' (solo indicazione: senza quote non si calcola la fiducia)'}
        </div>
      )}
      {p.coperturaMancante?.length>0 && (()=>{
        // valore atteso delle bet base secondo PronoX (fiducia sull'esito giocato × quota − 1)
        const base=(p.assegnazioni||[]).find(a=>a.esito===p.pronox?.preferito)
        const ev=p.pronox&&base ? p.pronox.prob*Number(base.quota)-1 : null
        const qMin=p.pronox ? (1.03/p.pronox.prob) : null
        return (
          <div style={{padding:'6px 10px',fontSize:11,background:'#fee2e2',color:'#991b1b',borderBottom:'1px solid #fca5a5',fontWeight:700}}>
            ⚠️ {p.coperturaMancante.some(m=>m.parziale)?'COPERTURA INSUFFICIENTE':'COPERTURA MANCANTE'}: {p.coperturaMancante.map(m=>`mancano ${m.importo.toFixed(2)} € su ${m.esito}`).join(' · ')} — {p.coperturaMancante.some(m=>m.parziale)?'la copertura trovata è troppo piccola rispetto a quella necessaria.':'nessun conto di mantenimento né di recupero libero.'}
            {ev!=null && <> Valore atteso delle bet base secondo PronoX: <b>{ev>=0?'+':''}{(ev*100).toFixed(1)}%</b> (quota minima {qMin.toFixed(2)}).</>}
            {' '}{ev!=null&&ev>=0.03 ? 'Puoi giocarle scoperte.' : 'Copri a mano o salta le bet base.'}
          </div>)
      })()}
      {/* 13/10/2026: l'ultima colonna (CONFERMA + rimanda + salta) era troppo stretta e il tasto salta veniva tagliato; se la finestra è stretta scorre in orizzontale */}
      <div style={{overflowX:'auto'}}>
      <table style={{width:'100%',minWidth:660,borderCollapse:'collapse',fontSize:11,tableLayout:'fixed'}}>
        <colgroup><col style={{width:'27%'}}/><col style={{width:'13%'}}/><col style={{width:'15%'}}/><col style={{width:'11%'}}/><col style={{width:'8%'}}/><col style={{width:'26%'}}/></colgroup>
        <thead><tr>{['CONTO','RUOLO','ESITO','IMPORTO','QUOTA',''].map((h,i)=><th key={i} style={th}>{h}</th>)}</tr></thead>
        <tbody>
          {dettagli.map(({a,tipo,key,ok,pronta},ri)=>{
            const r=a.daRecupero?{t:'Copertura · recupero',bg:'#ffe4e6',tx:'#9f1239'}:(ruoli[a.tipoRiga]||ruoli['MANTENIMENTO'])
            const c=col(a.esito)
            const dettaglio=[
              a.betNumero?`bet ${a.betNumero}/${a.betRichieste}`:null,
              a.capGiornaliero?`cap ${Number(a.capGiornaliero).toFixed(0)}€`:(a.budgetTotale&&a.tipoRiga!=='MANTENIMENTO'?`target ${Number(a.budgetTotale).toFixed(0)}€`:null),
              a.recupero&&a.dataOrigine?`dal ${String(a.dataOrigine).slice(5).split('-').reverse().join('/')}`:null,
              a.giaInAgenda?'in agenda oggi':null,
              a.daRicarica?'dopo ricarica':null,
              a.daProfiliamo?'📣 numeri da Profiliamo':null,
              (a.stakeOriginale!=null && Number(a.stakeOriginale)!==Number(a.stake))?`stake ridotta da ${Number(a.stakeOriginale).toFixed(0)}€ per coprire con un conto da 5€ senza sovra-coprire`:null
            ].filter(Boolean).join(' · ')
            const ridotta=a.coperturaSuggeritaTotale!=null && a.copertura100Totale!=null && Math.abs(Number(a.coperturaSuggeritaTotale)-Number(a.copertura100Totale))>0.005
            return (
              <tr key={`${pi}-${ri}-${a.book.id}`} style={{background:ok?'#f0fdf4':(!ok&&decisioneBetLucy(key))?'#f1f5f9':'#fff',borderBottom:'1px solid #f1f5f9',opacity:(!ok&&decisioneBetLucy(key))?0.7:1}}>
                <td style={{padding:'5px 8px'}}>
                  <div style={{fontWeight:900}}>{a.book.nome}</div>
                  <div style={{color:'#475569'}}>{a.book.intestatario}</div>
                  {dettaglio && <div style={{fontSize:9,color:'#94a3b8'}}>{dettaglio}</div>}
                  {ridotta && <div style={{fontSize:9,color:'#b45309'}}>copertura ridotta da PronoX: {Number(a.coperturaSuggeritaTotale).toFixed(2)} € (al 100%: {Number(a.copertura100Totale).toFixed(2)} €)</div>}
                </td>
                <td style={{padding:'5px 8px'}}><span style={{background:r.bg,color:r.tx,borderRadius:6,padding:'2px 7px',fontWeight:800,fontSize:10,whiteSpace:'nowrap'}}>{r.t}</span></td>
                <td style={{padding:'5px 8px'}}><span style={{display:'inline-block',background:c.bg,border:`1px solid ${c.bd}`,color:c.tx,borderRadius:6,padding:'2px 8px',fontWeight:900}}>{a.esito}</span></td>
                <td style={{padding:'5px 8px',fontWeight:900,fontSize:13,textAlign:'right'}}>
                  {a.stake===null ? <i style={{color:'#64748b',fontWeight:600,fontSize:11}}>da calcolare</i>
                    : a.stake===0 ? <span style={{color:'#64748b',fontSize:11}}>0 · non serve</span>
                    : <>{Number(a.stake||0).toFixed(2)} €{p.manuale && a.tipoRiga==='MANTENIMENTO' && a.stake>LUCY_MANT_MAX ? <div style={{fontSize:9,color:'#b91c1c'}}>⚠ oltre {LUCY_MANT_MAX}€: aggiungi un conto</div> : null}</>}
                </td>
                <td style={{padding:(p.manuale||(!ok&&!decisioneBetLucy(key)&&!a.fissa))?'3px 8px':'5px 8px',textAlign:'right'}}>
                  {(p.manuale || (!ok && !decisioneBetLucy(key) && !a.fissa))
                    ? (() => {
                        // 14/10/2026: la quota si può scrivere anche negli incroci con le quote di Lucy (vuoto = quota di Lucy)
                        const scritta=lucyQuoteManuali[`${pi}|${a.rid}`]??''
                        const mia=!p.manuale && Number(String(scritta).replace(',','.'))>1 && Math.abs(Number(String(scritta).replace(',','.'))-Number(a.quota||0))>1e-9
                        return <input type="text" inputMode="decimal" value={scritta}
                          title={p.manuale?undefined:'Quota di Lucy. Scrivi qui quella che vedi sul book: gli stake si ricalcolano da soli.'}
                          placeholder={p.manuale ? (a.tipoRiga==='MANTENIMENTO' ? 'quota' : (a.quotaMin?`min ${a.quotaMin}`:'quota')) : Number(a.quota||0).toFixed(2)}
                          onChange={e=>{const v=e.target.value; setLucyQuoteManuali(prev=>({...prev,[`${pi}|${a.rid}`]:v}))}}
                          style={{width:64,textAlign:'right',border:`1px solid ${mia?'#d97706':'#94a3b8'}`,borderRadius:4,padding:'3px 4px',fontWeight:800,background:(p.manuale||mia)?'#fffbeb':'#fff'}} />
                      })()
                    : <span style={{fontWeight:700}}>{Number(a.quota||0).toFixed(2)}</span>}
                </td>
                <td style={{padding:'4px 8px',textAlign:'right'}}>
                  {ok
                    ? <button onClick={()=>annullaSingolaBetLucy(key)} style={{background:'#16a34a',color:'white',border:0,borderRadius:6,padding:'6px 9px',fontSize:10,fontWeight:900,cursor:'pointer'}}>✓ FATTA</button>
                    : decisioneBetLucy(key)
                    ? <span style={{whiteSpace:'nowrap'}}>
                        <b style={{fontSize:10,color:decisioneBetLucy(key).decisione==='saltata'?'#b91c1c':'#b45309'}}>{decisioneBetLucy(key).decisione==='saltata'?'⏭ SALTATA':'🔁 RIMANDATA'}</b>
                        <button title="Annulla la decisione" onClick={()=>annullaDecisioneLucy(decisioneBetLucy(key))} style={{marginLeft:4,background:'white',border:'1px solid #cbd5e1',borderRadius:6,padding:'3px 6px',fontSize:10,cursor:'pointer'}}>↩</button>
                      </span>
                    : <span style={{whiteSpace:'nowrap'}}>
                        <button disabled={!pronta} title={pronta?'':'Inserisci le quote per calcolare lo stake'} onClick={()=>confermaSingolaBetLucy(p,a,tipo)}
                          style={{background:pronta?'#2563eb':'#94a3b8',color:'white',border:0,borderRadius:6,padding:'6px 9px',fontSize:10,fontWeight:900,cursor:pronta?'pointer':'not-allowed'}}>CONFERMA</button>
                        <button title="Rimanda: Lucy la ripropone nei prossimi giorni" onClick={()=>decidiBetLucy(p,a,tipo,'rimandata')} style={{marginLeft:4,background:'#fef3c7',color:'#92400e',border:'1px solid #fcd34d',borderRadius:6,padding:'5px 7px',fontSize:10,fontWeight:900,cursor:'pointer'}}>🔁</button>
                        <button title="Salta: non viene riproposta" onClick={()=>decidiBetLucy(p,a,tipo,'saltata')} style={{marginLeft:3,background:'#fee2e2',color:'#991b1b',border:'1px solid #fca5a5',borderRadius:6,padding:'5px 7px',fontSize:10,fontWeight:900,cursor:'pointer'}}>⏭</button>
                      </span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      </div>
      {true && (
        <div style={{padding:'5px 10px',fontSize:10,background:p.manuale?'#fffbeb':'#f8fafc',borderTop:'1px solid #e2e8f0',color:p.manuale?'#92400e':'#475569'}}>
          {scenari.length>0 && <div>Risultato se piazzi tutto{cambiate?' (con le tue quote)':''}: {scenari.map((s,i)=>(
            <span key={i} style={{marginRight:14}}>esce <b>{s.esito}</b> → <b style={{color:Number(s.netto)>=0?'#166534':'#b91c1c'}}>{Number(s.netto)>=0?'+':''}{Number(s.netto).toFixed(2)} €</b></span>))}</div>}
          {!p.manuale && !cambiate && <div style={{color:'#64748b'}}>✏️ La quota non è quella che vedi sul book? Scrivila nella colonna QUOTA: gli stake delle coperture si ricalcolano da soli.</div>}
          {cambiate && <div style={{color:'#92400e',fontWeight:700}}>✏️ Hai cambiato delle quote: gli stake delle coperture sono ricalcolati. Le bet già confermate restano come le hai giocate. <button onClick={()=>setLucyQuoteManuali(prev=>Object.fromEntries(Object.entries(prev).filter(([k])=>!k.startsWith(`${pi}|`))))} style={{marginLeft:6,background:'white',border:'1px solid #d97706',borderRadius:6,padding:'2px 8px',fontSize:10,fontWeight:800,cursor:'pointer',color:'#92400e'}}>↺ torna alle quote di Lucy</button></div>}
          {p.manuale && <div>🧮 Scrivi nella colonna QUOTA la quota che vedi sul book di ogni riga: le coperture si calcolano da sole (copertura = (ritorno massimo − ritorno già coperto) ÷ quota del conto). Nelle bet base il campo vuoto mostra la quota minima del protocollo.</div>}
          {riep && riep.warn.map((w,wi)=><div key={wi} style={{color:'#b91c1c',fontWeight:800}}>⚠ {w}</div>)}
        </div>
      )}
    </div>
  )
}

function cambiaVistaProfilazione(v) {
  setLucyVista(v)
  try { localStorage.setItem('profittracker_vista_profilazione', v) } catch {}
}

// 01/10/2026 — VISTA OPERATIVA PULITA: sezioni a scomparsa + riga "Oggi" + chat nel banner della Dashboard
function conSezione(props, node) {
  const { nascosta, ...sez } = props
  const corpo = lucyVista !== 'operativa' ? node : <Sezione {...sez} forzaApri={sezioneDaAprire?.id === props.id ? sezioneDaAprire.t : null}>{node}</Sezione>
  // pannello "di servizio": resta montato (calcola e carica i dati) ma non si vede, salvo che lo apra un pulsante di "Oggi da fare" o l'interruttore "Mostra tutti i pannelli"
  if (nascosta && !mostraTuttiPannelli && sezioneDaAprire?.id !== props.id) return <div style={{ display: 'none' }}>{corpo}</div>
  return corpo
}
function apriSezioneProfilazione(id) {
  if (lucyVista !== 'operativa') cambiaVistaProfilazione('operativa')
  if (activeTab !== 'profilazione') handleTabChange('profilazione')
  setSezioneDaAprire({ id, t: Date.now() })
  setTimeout(() => { try { document.getElementById('sezione-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) } catch {} }, 350)
}
// avvisi aperti da fare oggi (o in ritardo). I recuperi SPORT li colloca Lucy negli incroci: non si contano qui.
// 03/10/2026: scadenza scritta nella nota del conto ("ENTRO 27/10"); con 2 giorni o meno l'avviso è già da fare
function scadenzaAvviso(a) {
  const ids = a.book_id != null ? [a.book_id] : (a.meta?.book_ids || [])
  const date = ids.map(id => books.find(b => String(b.id) === String(id))).filter(Boolean).map(b => scadenzaNota(b.note, lucyOggi())).filter(Boolean)
  if (a.meta?.scadenza) date.push(a.meta.scadenza)
  return date.length ? date.sort()[0] : null
}
const recuperoSportLucy = (a) => a.tipo === 'recupero' && a.meta?.azione === 'periodica' && recuperoSport(a.titolo)
// 03/10/2026 — UN AVVISO AL GIORNO (stessa regola del pannello Avvisi): tra quelli da fare se ne propone uno,
// prima chi ha una scadenza, poi il più vecchio; in più solo se una scadenza non verrebbe rispettata.
// 03/10/2026: stessa funzione del pannello Avvisi → Dashboard e pannello mostrano sempre lo stesso avviso
// 27/12/2026 (Sergio): Lucy non fa più incroci, i recuperi sport li gestisce lui → restano tutti in plancia
const lucyCollocaConto = () => false
// in standby non si mostrano gli avvisi 🎯 delle bet di profilazione non fatte (restano salvati)
// 28/12/2026: i "riprova" (dalle note) già creati restano nascosti finché il conto non ha la spunta in Recuperi
const riprovaSenzaSpunta = (a) => a.stato === 'aperto' && ['riprova_sport', 'riprova_max'].includes(a.meta?.azione)
  && !recuperiConti.some(r => String(r.book_id) === String(a.book_id) && r.tipo === 'sport' && recuperoAttivo({ stato: r }))
const avvisiVisibili = () => (avvisiConti || []).filter(a => !riprovaSenzaSpunta(a) && !(PROF_STANDBY && a.tipo === 'lucy' && a.meta?.origine === 'lucy'))
function pianoAvvisiOggi(avvisi = avvisiVisibili()) {
  return pianoDelGiorno({ avvisi, books, lucyColloca: lucyCollocaConto, oggi: lucyOggi() })
}
function avvisiDaFareOggi() {
  return pianoAvvisiOggi().oggi
}
const eChat = (a) => a.tipo === 'assistenza' || (a.tipo === 'recupero' && a.meta?.azione === 'contatto')
// chat da sentire: assistenza e contatti del recupero. Restano finché non annoti l'esito (pannello Avvisi)
// 03/10/2026: nel banner va l'avviso del giorno (uno solo, salvo scadenze urgenti), di qualunque tipo
function chatDaSentireOggi(avvisi) {
  const oggi = lucyOggi()
  const piano = pianoAvvisiOggi(avvisi)
  return piano.oggi.map(a => {
    const b = books.find(x => String(x.id) === String(a.book_id))
    const ritardo = Math.max(0, Math.round((new Date(oggi + 'T00:00:00') - new Date(a.data_prevista + 'T00:00:00')) / 86400000))
    const sc = scadenzaAvviso(a), gg = sc ? giorniTraLucy(oggi, sc) : null
    const chi = b ? `${b.nome} · ${b.intestatario || '—'}` : (a.meta?.intestatario || '')
    const etichetta = eChat(a) ? '📞 [CHAT]' : sc ? '⏰ [SCADENZA]' : '📌 [AVVISO DEL GIORNO]'
    const testoData = sc ? (gg < 0 ? `SCADUTA DA ${-gg} GIORN${gg === -1 ? 'O' : 'I'}` : gg === 0 ? 'SCADE OGGI' : `SCADE IL ${sc.split('-').reverse().join('/')} (TRA ${gg} GIORN${gg === 1 ? 'O' : 'I'})`) : null
    return { id: eChat(a) ? a.id : 'sc-' + a.id, recupero: eAvvisoRecupero(a), etichetta, titolo: a.titolo, chi, ritardo, testoData }
  })
}
// recuperi di oggi per il riquadro rosso della Dashboard
function recuperiRossiOggi() {
  const oggi = lucyOggi()
  return avvisiDaFareOggi().filter(eAvvisoRecupero).map(a => {
    const b = books.find(x => String(x.id) === String(a.book_id))
    const azione = a.meta?.azione
    return {
      id: a.id,
      chi: b ? `${b.nome} · ${b.intestatario || '—'}` : '',
      titolo: a.titolo,
      ritardo: Math.max(0, Math.round((new Date(oggi + 'T00:00:00') - new Date(a.data_prevista + 'T00:00:00')) / 86400000)),
      // le operazioni semplici si chiudono da qui; quelle con un esito (chat, verifiche) negli Avvisi
      fatto: azione === 'periodica' || (azione === 'riapri' && b) ? () => segnaRecuperoFatto(a, b) : null,
      apri: azione === 'periodica' || azione === 'riapri' ? null : () => apriSezioneProfilazione(azione === 'richiamo' ? 'coda' : 'avvisi'),
      etichettaApri: azione === 'richiamo' ? '👉 Vai ai Recuperi' : '📝 Annota esito',
    }
  })
}
async function segnaRecuperoFatto(a, b) {
  if (!window.confirm(`Confermi di aver fatto:\n${a.titolo}\n${b ? `${b.nome} – ${b.intestatario || '—'}` : ''}`)) return
  const { data, error } = await supabase.from('avvisi_conti').update({ stato: 'fatto', fatto_il: lucyOggi(), esito: 'fatto' }).eq('id', a.id).select().single()
  if (error) { setErrorMessage('Errore avvisi: ' + error.message); return }
  setAvvisiConti(prev => (prev || []).map(x => x.id === data.id ? data : x))
  if (a.meta?.azione === 'riapri' && b) {
    try { await segnaRiaperto(b, recuperiConti.find(r => String(r.book_id) === String(b.id) && r.tipo === 'bonus'), { setBooks, setRecuperi: setRecuperiConti, setAvvisi: setAvvisiConti }) }
    catch (e) { setErrorMessage('Errore: ' + e.message) }
  }
}

function contaOggiProfilazione(nAgenda = 0) {
  const lista = avvisiDaFareOggi()
  const chat = lista.filter(eChat).length
  const avvisi = lista.length - chat
  const incroci = lucySportProposte.reduce((s, p, pi) => { const { dettagli } = righeIncrocioLucy(p, pi); return { tot: s.tot + dettagli.length, fatte: s.fatte + dettagli.filter(d => d.ok).length } }, { tot: 0, fatte: 0 })
  const tot = lista.length
  return { chat, avvisi, agenda: nAgenda, pronox: pronoxDaFare, incroci, avvisiTesto: tot ? `${tot} da fare${chat ? ` · ${chat} chat` : ''}` : '' }
}

// 14/10/2026 — pagina "Oggi da fare" (/profit-tracker/da-fare, si apre dal tastino 📋 Oggi da fare della Dashboard).
// Qui si prepara la fotografia di ciò che il Profit Tracker già calcola: bet e incroci di Lucy, sessioni Live, conti da movimentare,
// avvisi del giorno, profilazioni mirate. La pagina la legge dal browser (localStorage) e la completa con Masaniello di recupero e promo.
// Fatto e Rimanda della pagina non scrivono nulla nelle tabelle di Lucy.

// Agenda di oggi (conti in profilazione o mantenimento con qualcosa da fare): la stessa che usa il bottone "Prepara bet"
const agendaOggiLucy = () => books
  .filter(b => b.profilo_livello === 'attivo' || (b.profilo_livello && b.profilo_livello.startsWith('mantenimento')))
  .map(b => ({ book: b, agenda: getAzioniOggi(b) }))
  .filter(x => x.agenda !== null)

// Preparazione sospesa anche per le richieste da schede già aperte.
async function preparaOggiDaFare() { return }

// 14/10/2026 — BET SALVATE: le bet generate da Lucy si salvano su Supabase (tabella lucy_proposte_giorno, una riga al giorno).
// Se ricarichi il Profit Tracker tornano com'erano (stesse quote di quando le hai generate, "Prepara bet" le rigenera) e
// la pagina Oggi da fare ne ricava l'archivio con l'esito (fatta / saltata / rimandata). I conti si salvano come riferimento (id) e si rimettono dai conti caricati.
const proposteSalvateProva = useRef(null)
const eBookLucy = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && v.id != null && typeof v.nome === 'string' && ('saldo' in v || 'intestatario' in v)
function ripristinaProposteSalvate() {
  if (PROF_STANDBY) return Promise.resolve(false)
  if (proposteSalvateProva.current === 'fatto') return Promise.resolve(false)
  if (!proposteSalvateProva.current) {
    proposteSalvateProva.current = (async () => {
      try {
        const uid = await lucyUserIdSync()
        const { data, error } = await supabase.from('lucy_proposte_giorno').select('dati').eq('user_id', uid).eq('giorno', lucyOggi()).maybeSingle()
        if (error || !data?.dati) return false
        let mancanti = false
        const dati = JSON.parse(JSON.stringify(data.dati), (k, v) => {
          if (v && typeof v === 'object' && v.__bookId !== undefined) { const b = books.find(x => String(x.id) === String(v.__bookId)); if (!b) mancanti = true; return b || null }
          return v
        })
        if (mancanti || !Array.isArray(dati.sport) || !Array.isArray(dati.live)) return false   // un conto non esiste più: meglio rigenerare
        setLucySportProposte(dati.sport); setLucyLiveProposte(dati.live)
        setLucySportNonCollocate(dati.nonCollocate || []); setLucyRinviate(dati.rinviate || [])
        if (dati.errore) setLucySportError(dati.errore)
        if (dati.aggiornato) setLucySportAggiornato(new Date(dati.aggiornato))
        return dati.sport.length > 0
      } catch (e) { console.warn('[Lucy] bet salvate non lette:', e?.message || e); return false }
    })().then(r => { proposteSalvateProva.current = 'fatto'; return r })
  }
  return proposteSalvateProva.current
}
useEffect(() => { if (books.length) ripristinaProposteSalvate() }, [books.length])
// 14/10/2026: "giocata" / "rimandata al gg/mm" dei gruppi Live restano visibili anche dopo un ricaricamento (si leggono dalla lista Oggi da fare)
useEffect(() => {
  if (!books.length) return
  ;(async () => {
    try {
      const oggi = lucyOggi()
      const { data, error } = await supabase.from('oggi_da_fare_stato').select('chiave,stato,rimanda_a').like('chiave', `live|${oggi}|%`)
      if (error || !data) return
      const esiti = {}
      for (const r of data) {
        const id = String(r.chiave).split('|')[2]
        if (!id) continue
        if (r.stato === 'fatto') esiti[id] = 'giocata'
        else if (r.stato === 'rimandato' && r.rimanda_a && !esiti[id]) esiti[id] = `rimandata al ${dataItLista(r.rimanda_a)}`
      }
      setLiveEsiti(prev => ({ ...esiti, ...prev }))
    } catch { /* tabella non disponibile: resta l'etichetta di sessione */ }
  })()
}, [books.length])
useEffect(() => {
  if (!books.length || lucySportLoading) return
  if (!lucySportProposte.length && !lucyLiveProposte.length) return
  const t = setTimeout(async () => {
    try {
      const uid = await lucyUserIdSync()
      const dati = JSON.parse(JSON.stringify({ sport: lucySportProposte, live: lucyLiveProposte, nonCollocate: lucySportNonCollocate, rinviate: lucyRinviate, errore: lucySportError || '', aggiornato: lucySportAggiornato || new Date() }, (k, v) => eBookLucy(v) ? { __bookId: v.id } : v))
      const righe = fotografiaOggiDaFare().voci.filter(v => /^(bet|live)\|/.test(v.key)).map(({ key, sezione, titolo, dettaglio, tag }) => ({ key, sezione, titolo, dettaglio, tag }))
      const { error } = await supabase.from('lucy_proposte_giorno').upsert({ user_id: uid, giorno: lucyOggi(), dati, righe, aggiornato: new Date().toISOString() }, { onConflict: 'user_id,giorno' })
      if (error) console.warn('[Lucy] bet non salvate (hai lanciato lucy_proposte_giorno.sql?):', error.message)
    } catch (e) { console.warn('[Lucy] bet non salvate:', e?.message || e) }
  }, 1500)
  return () => clearTimeout(t)
}, [lucySportProposte, lucyLiveProposte, lucySportLoading])

// 28/10/2026 · le profilazioni mirate di oggi o scadute (una voce per gruppo)
function vociMirateOggi() {
  const voci = []
  const oggiM = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })
  const traGiorni = (iso) => Math.round((new Date(iso + 'T12:00:00') - new Date(oggiM + 'T12:00:00')) / 86400000)
  ;(gruppiMirati || []).forEach(g => {
    if (!(g.conti || []).length) return   // gruppo svuotato, ancora da rifare
    const r = prossimaMirata(g, fatteMirate || [], giorniPausaTotale)
    if (!r?.prossima) return
    const tra = traGiorni(r.prossima)
    if (tra > 0) return
    const nomiBook = [...new Set((g.conti || []).map(id => books.find(x => String(x.id) === String(id))?.nome).filter(Boolean))]
    voci.push({ key: `mirata|${g.id}|${r.prossima}`, sezione: 'mirate', titolo: g.nome, dettaglio: `${tra < 0 ? `scaduta da ${-tra} giorn${tra === -1 ? 'o' : 'i'}` : 'OGGI'} (${r.prossima.split('-').reverse().join('/')}) · ${(g.conti || []).length} conti${nomiBook.length ? ` · ${nomiBook.slice(0, 4).join(', ')}${nomiBook.length > 4 ? '…' : ''}` : ''}`, tag: 'mirata' })
  })
  return voci
}
// 28/10/2026 · cosa dice Profiliamo di fare oggi, una voce per cliente in profilazione
function vociProfiliamoOggi(oggi) {
  if (PROF_STANDBY) return []
  try {
    const contiProf = books
      .filter(b => b.profilo_livello === 'attivo')
      .map(b => ({ id: b.id, nome: b.nome, intestatario: b.intestatario, variante: (getVariantiProfilazione(b.nome) || []).length ? (getVarianteProfilazione(b)?.label || '') : '' }))
    return vociProfiliamo(contiProf, profiliamoVoci || [], oggi || lucyOggi())
  } catch { return [] }   // Profiliamo non letto: nessun avviso
}
// 28/10/2026 · AVVISI ROSSI della Dashboard con Apri / Salta: l'azione di Profiliamo (una sola riga) e le profilazioni mirate.
// "Salta" si ricorda per oggi (oggi_da_fare_stato, chiave rosso|…) e non viene riproposta; domani Profiliamo dice la sua cosa nuova.
const [rossiSaltati, setRossiSaltati] = useState([])
useEffect(() => {
  if (!books.length) return
  ;(async () => {
    try {
      const { data, error } = await supabase.from('oggi_da_fare_stato').select('chiave').like('chiave', 'rosso|%').eq('giorno', lucyOggi())
      if (!error && data) setRossiSaltati(data.map(r => r.chiave))
    } catch { /* tabella non disponibile: Salta vale solo finché la pagina resta aperta */ }
  })()
}, [books.length])
async function saltaRosso(chiave, sezione, titolo) {
  setRossiSaltati(prev => prev.includes(chiave) ? prev : [...prev, chiave])
  try {
    const uid = await lucyUserIdSync()
    const { error } = await supabase.from('oggi_da_fare_stato').upsert({ user_id: uid, chiave, stato: 'fatto', giorno: lucyOggi(), sezione, titolo, tag: 'saltata', aggiornato: new Date().toISOString() }, { onConflict: 'user_id,chiave' })
    if (error) console.warn('[Oggi da fare] Salta non salvato:', error.message)
  } catch (e) { console.warn('[Oggi da fare] Salta non salvato:', e?.message || e) }
}
function azioniRosseOggi() {
  const oggi = lucyOggi()
  const out = []
  const prof = vociProfiliamoOggi(oggi)
  const kP = `rosso|profiliamo|${oggi}`
  if (prof.length && !rossiSaltati.includes(kP)) {
    const att = prof.filter(v => v.tag === 'attenzione').length
    out.push({ id: kP, colore: '#c4b5fd', testo: `📣 AZIONE DI PROFILIAMO — ${prof.length} ${prof.length === 1 ? 'conto' : 'conti'} da movimentare oggi${att ? ` (⚠️ ${att} si discostano dal tuo protocollo)` : ''}`, apri: () => apriSezioneProfilazione('profiliamo-oggi'), salta: () => saltaRosso(kP, 'profiliamo', 'Azione di Profiliamo') })
  }
  const mir = vociMirateOggi()
  if (mir.length) out.push({ id: `rosso|mirate|${oggi}`, colore: '#a78bfa', testo: `🎯 PROFILAZIONI MIRATE — ${mir.length} oggi o scadute: ${mir.slice(0, 3).map(m => m.titolo).join(', ')}${mir.length > 3 ? '…' : ''}`, apri: () => apriSezioneProfilazione('mirate') })
  return out
}

function fotografiaOggiDaFare() {
  const oggi = lucyOggi()
  const euro = (n) => Number(n || 0).toFixed(2).replace('.', ',') + ' €'
  const voci = []
  const bookConBet = new Set(), bookInLive = new Set()

  // bet e incroci di Lucy (compaiono dopo "Prepara bet")
  lucySportProposte.forEach((p, pi) => {
    const { dettagli } = righeIncrocioLucy(p, pi)
    dettagli.forEach(d => {
      const a = d.a
      if (!a?.book || a.stake === 0) return   // stake 0 = "non serve"
      const dec = decisioneBetLucy(d.key)
      bookConBet.add(String(a.book.id))
      voci.push({
        key: `bet|${d.key}`,
        sezione: d.tipo === 'mantenimento' ? 'bet_mant' : 'bet_prof',
        titolo: `${a.book.nome} · ${a.book.intestatario || '—'}`,
        dettaglio: p.segnaposto   // 14/10/2026: modalità solo conti, niente partita né esito
          ? `${p.home} · ${a.tipoRiga === 'MANTENIMENTO' ? 'copertura (importo dal matcher)' : `prima bet ${euro(a.stake)}${a.quotaMin ? ` · quota minima ${Number(a.quotaMin).toFixed(2).replace('.', ',')}` : ''}`}`
          : `${p.home} – ${p.away}${p.orario ? ` (${p.orario})` : ''} · ${a.esito}${a.stake == null ? ' · importo da calcolare' : ` · ${euro(a.stake)}`}${Number(a.quota) > 0 ? ` @ ${Number(a.quota).toFixed(2)}` : ''}`,
        tag: d.tipo,
        fatta: !!d.ok || !!dec,
        nota: d.ok ? 'confermata in Lucy' : dec ? (dec.decisione === 'saltata' ? 'saltata in Lucy' : 'rimandata in Lucy') : null,
      })
    })
  })

  // sessioni Live (casinò), preparate insieme alle bet
  lucyLiveProposte.forEach((p, pi) => {
    if (!p?.target) return
    bookInLive.add(String(p.target.id))
    if (p.insufficiente) {
      voci.push({ key: `live|${oggi}|${p.target.id}|manca`, sezione: 'live', titolo: `Incrocio Live #${pi + 1} · ${p.target.nome} · ${p.target.intestatario || '—'}`, dettaglio: `mancano conti amici: ne ho trovati ${(p.amici || []).length} su ${p.amiciRichiesti || 5}`, tag: 'attenzione' })
      return
    }
    ;(p.gruppo || []).forEach((g, gi) => {
      bookInLive.add(String(g.book.id))
      voci.push({
        key: `live|${oggi}|${p.target.id}|${g.book.id}|${gi}`,
        sezione: 'live',
        titolo: `${g.ruolo} · ${g.book.nome} · ${g.book.intestatario || '—'}`,
        dettaglio: `Incrocio Live #${pi + 1} · ${g.tipo === 'Sestina' ? 'Sestina' : 'Numeri'}: ${(g.numeri || []).join(', ')} · ${g.budget}€ a giro${g.ripetizioni ? ` · ripeti almeno ${g.ripetizioni}×` : ''}`,
        tag: 'live',
      })
    })
  })

  // conti da movimentare: se per un conto le bet (o il Live) sono già nelle sezioni sopra, qui restano solo le altre azioni
  const eSport = t => /(sport|bet\b|scommess|superquote|doppia|exchange)/i.test(t) && !/(slot|casin[oò]|blackjack|roulette|numeri|virtuali|ricarica)/i.test(t)
  const eLive = t => /(casin[oò]\s*live|live numeri|roulette|numeri)/i.test(t)
  agendaOggiLucy().forEach(({ book: b, agenda: ag }) => {
    let azioni = ag.azioni || []
    if (bookConBet.has(String(b.id))) azioni = azioni.filter(t => !eSport(t))
    if (bookInLive.has(String(b.id))) azioni = azioni.filter(t => !eLive(t))
    if (!azioni.length) return
    voci.push({ key: `conto|${oggi}|${b.id}`, sezione: 'conti', titolo: `${b.nome} · ${b.intestatario || '—'}`, dettaglio: azioni.join(' · '), tag: ag.tipo })
  })

  // 27/12/2026: le 10 slot di mantenimento (il "Fatto" della lista vale come movimento, tag 'slot')
  pianoMant10().oggi.forEach(v => {
    voci.push({ key: `conto|${oggi}|${v.book.id}`, sezione: 'conti', titolo: `${v.book.nome} · ${v.book.intestatario || '—'}`, dettaglio: `Slot da ${stakeMantenimentoProtocolloLucy(v.book)} € (mantenimento)`, tag: 'slot', fatta: v.fattoOggi, apri: { url: sitoBook(v.book), nome: v.book.intestatario } })
  })

  // avvisi e chat del giorno
  // 27/12/2026: nella lista si riparte da zero, gli arretrati restano solo se hanno una scadenza
  const { scadenzaDi } = pianoAvvisiOggi()
  chatDaSentireOggi(avvisiVisibili().filter(a => String(a.data_prevista || '') > AZZERAMENTO_LISTA.slice(0, 10) || scadenzaDi(a))).forEach(c => {
    voci.push({ key: `avviso|${c.id}`, sezione: 'avvisi', titolo: `${c.etichetta} ${c.titolo}`, dettaglio: [c.chi, c.testoData || (c.ritardo > 0 ? `in ritardo di ${c.ritardo} giorn${c.ritardo === 1 ? 'o' : 'i'}` : '')].filter(Boolean).join(' · '), tag: c.etichetta.includes('CHAT') ? 'chat' : c.etichetta.includes('SCADENZA') ? 'scadenza' : 'avviso' })
  })

  // profilazioni mirate e Profiliamo: dal 28/10/2026 non sono voci della lista ma avvisi rossi in Dashboard (la fotografia le tiene lo stesso, la pagina le nasconde)
  voci.push(...vociMirateOggi())
  voci.push(...vociProfiliamoOggi(oggi))

  // pagamenti dei servizi (ChatGPT, Supabase, Anthropic, Vercel): restano finché non sono segnati "Pagato" nel mese
  try {
    for (const r of rateAperte(pianoServizi, dashboardSettings || {})) {
      voci.push(...vociPagamenti([{ key: r.key, amount: r.amount, nome: r.periodo < oggiLocale().slice(0, 7) ? `${r.nome} (arretrato ${r.periodo})` : r.nome, day: r.day }], r.periodo))
    }
  } catch { /* accantonamenti non ancora caricati */ }

  // stato delle bet (la pagina lo mostra) e conti utilizzabili per il Masaniello di recupero (la pagina calcola da sola la scheda proposta)
  const bet = {
    stato: lucySportLoading ? 'in_corso' : lucySportProposte.length ? 'pronte' : /non trova lavorazioni/i.test(lucySportError || '') ? 'nessuna' : lucySportError ? 'errore' : 'da_preparare',
    errore: lucySportError || '',
  }
  let contiRecupero = []
  try { contiRecupero = contiPerRecupero(books, recuperiConti || [], getRecuperoProtocollo) } catch { contiRecupero = [] }
  return { voci, bet, contiRecupero }
}
useEffect(() => {
  if (!books.length) return   // finché i conti non sono caricati non pubblico nulla (si sovrascriverebbe una fotografia buona con una vuota)
  try {
    localStorage.setItem('profittracker_oggi_da_fare', JSON.stringify({ giorno: lucyOggi(), aggiornato: new Date().toISOString(), ...fotografiaOggiDaFare() }))
  } catch { /* spazio pieno o storage bloccato: la pagina mostrerà l'avviso "fotografia mancante" */ }
}, [books, lucySportProposte, lucySportLoading, lucySportError, lucyLiveProposte, lucyConfermate, lucyDecisioni, avvisiConti, gruppiMirati, fatteMirate, recuperiConti, profiliamoVoci, dashboardSettings, movimentiEsterni, rinviiSlot, profStandby, sospensioni, bookAttivita])

// la pagina "Oggi da fare" può chiedere di preparare le bet (pulsante "⚽ Prepara bet") anche se il Profit Tracker è aperto in un'altra scheda
const preparaOggiRef = useRef(null)
useEffect(() => { preparaOggiRef.current = preparaOggiDaFare })
// la pagina "Oggi da fare" apre da qui le schede vere: Tabella bet (con Apri telefoni), Recuperi PronoX, Live, mirate, Profiliamo, agenda, avvisi
function apriDaOggiDaFare(dove) {
  if (dove === 'tabella_bet') { if (activeTab !== 'profilazione') handleTabChange('profilazione'); setLucyTabellaAperta(true); return }
  if (dove === 'tabella_live') { if (activeTab !== 'profilazione') handleTabChange('profilazione'); setLucyLiveTabellaAperta(true); return }   // gli incroci Live di oggi (conto da lavorare + amici)
  apriSezioneProfilazione(dove)
}
const apriDaOggiRef = useRef(null)
useEffect(() => { apriDaOggiRef.current = apriDaOggiDaFare })
const apriInSospeso = useRef(null)
useEffect(() => {
  try { window.name = 'profittracker_main' } catch { /* nome scheda non impostabile */ }   // così la pagina Oggi da fare ritrova questa scheda
  const leggi = () => { try { const r = JSON.parse(localStorage.getItem('profittracker_oggi_apri') || 'null'); return r && r.dove && Date.now() - r.t < 60000 ? r : null } catch { return null } }
  apriInSospeso.current = leggi()   // richiesta arrivata mentre questa scheda si stava aprendo
  const su = (e) => { if (e.key === 'profittracker_oggi_apri') { const r = leggi(); if (r) apriDaOggiRef.current?.(r.dove) } }
  window.addEventListener('storage', su)
  return () => window.removeEventListener('storage', su)
}, [])
useEffect(() => {
  const r = apriInSospeso.current
  if (!r || !books.length) return
  apriInSospeso.current = null
  setTimeout(() => { if (r.dove === 'tabella_bet') preparaOggiRef.current?.(); apriDaOggiRef.current?.(r.dove) }, 800)
}, [books])
useEffect(() => {
  const su = (e) => { if (e.key === 'profittracker_oggi_richiesta') preparaOggiRef.current?.() }
  window.addEventListener('storage', su)
  return () => window.removeEventListener('storage', su)
}, [])

function keyBetLucy(p,a,tipo='profilazione') {
  return `${lucyOggi()}|${p.home}|${p.away}|${p.mercato}|${a.book.id}|${a.esito}|${Number(a.stake||0).toFixed(2)}|${tipo}`
}

function confermaSingolaBetLucy(p,a,tipo='profilazione') {
  const key=keyBetLucy(p,a,tipo)
  if (lucyConfermate.some(x=>x.key===key)) return
  const rec={
    key,data:lucyOggi(),creato:new Date().toISOString(),tipo,
    bookId:a.book.id,book:a.book.nome,intestatario:a.book.intestatario,
    partita:`${p.home} - ${p.away}`,sport:sportLabelLucy(p),orario:p.orario||'—',mercato:p.mercato,esito:a.esito,
    stake:Number(a.stake||0),quota:Number(a.quota||0),
    betNumero:a.betNumero||null,betRichieste:a.betRichieste||null,
    recupero:!!a.recupero,recuperoKey:a.recuperoKey||null,dataOrigine:a.dataOrigine||null
  }
  salvaLucyConfermate([...lucyConfermate,rec])
  salvaAtteseOggiLucy()
  grigliaFatto(a.book.intestatario)   // 13/10/2026: il telefono di questo cliente sparisce dalla griglia
  // 27/09/2026: una bet di recupero confermata in Lucy chiude l'avviso di recupero di quel conto (oggi o in ritardo)
  if (tipo==='recupero') chiudiAvvisiRecuperoDaLucy(a.book.id)
}

async function chiudiAvvisiRecuperoDaLucy(bookId, esitoAvviso = 'bet di recupero confermata in Lucy') {
  const oggiIso=new Date().toLocaleDateString('sv-SE')
  const ids=(avvisiConti||[]).filter(x=>x.stato==='aperto'&&String(x.book_id)===String(bookId)&&x.data_prevista<=oggiIso&&((x.tipo==='recupero'&&x.meta?.azione==='periodica'&&recuperoSport(x.titolo))||x.meta?.origine==='saldo_fermo')).map(x=>x.id)
  if(!ids.length) return
  const { data, error } = await supabase.from('avvisi_conti').update({ stato:'fatto', fatto_il:oggiIso, esito:esitoAvviso }).in('id',ids).select()
  if(!error&&data) setAvvisiConti(prev=>(prev||[]).map(x=>data.find(d=>d.id===x.id)||x))
}

// 02/10/2026 — ⏭ SALTA / 🔁 RIMANDA una bet degli incroci (tutto resta nell'archivio)
// RIMANDATA: non cambia nulla nel motore → Lucy la ripropone nei prossimi giorni (profilazione: bet attese;
//            recupero: l'avviso del recupero resta aperto; mantenimento: il conto resta da muovere).
// SALTATA:   profilazione → non viene più riproposta; recupero → l'azione di oggi si chiude come saltata;
//            mantenimento → vale per oggi (il conto va comunque mosso entro 60 giorni).
// In entrambi i casi il conto esce dalle bet di OGGI (anche se rifai Prepara bet).
function decisioneBetLucy(key) { return lucyDecisioni.find(d => d.chiave === key && d.data === lucyOggi()) }
async function decidiBetLucy(p, a, tipo, decisione) {
  const verbo = decisione === 'saltata' ? 'SALTARE' : 'RIMANDARE'
  const motivo = window.prompt(`${verbo} la bet di ${a.book.nome} · ${a.book.intestatario || '—'} (${Number(a.stake || 0).toFixed(2)} € su ${a.esito})?\n\nMotivo (facoltativo):`, '')
  if (motivo === null) return
  const riga = { data: lucyOggi(), decisione, chiave: keyBetLucy(p, a, tipo), tipo, book_id: String(a.book.id), book_nome: a.book.nome,
    intestatario: a.book.intestatario || null, partita: `${p.home} - ${p.away}`, sport: sportLabelLucy(p), mercato: p.mercato,
    esito: a.esito, stake: Number(a.stake || 0), quota: Number(a.quota || 0), motivo: motivo.trim() || null }
  const { data, error } = await supabase.from('lucy_decisioni').insert([riga]).select().single()
  if (error) { setErrorMessage('Decisione non salvata: ' + error.message + ' (hai lanciato archivio_lucy.sql?)'); return }
  setLucyDecisioni(prev => [...prev, data])
  grigliaFatto(a.book.intestatario)   // 13/10/2026: bet saltata/rimandata → il telefono esce dalla griglia
  if (decisione === 'saltata' && tipo === 'recupero') chiudiAvvisiRecuperoDaLucy(a.book.id, 'bet di recupero SALTATA in Lucy')
  setMessage(decisione === 'saltata' ? `⏭ Saltata: ${a.book.nome} · ${a.book.intestatario || '—'}` : `🔁 Rimandata: ${a.book.nome} · ${a.book.intestatario || '—'} — Lucy la ripropone nei prossimi giorni`)
}
async function annullaDecisioneLucy(d) {
  if (!window.confirm(`Annullo "${d.decisione}" per ${d.book_nome} · ${d.intestatario || '—'}?`)) return
  const { error } = await supabase.from('lucy_decisioni').delete().eq('id', d.id)
  if (error) { setErrorMessage(error.message); return }
  setLucyDecisioni(prev => prev.filter(x => x.id !== d.id))
}
// 14/10/2026 — Fatto / Rimanda di un gruppo Live: oltre all'archivio, si segna anche nella lista "Oggi da fare" (stesse chiavi delle voci Live della pagina)
async function segnaLiveNellaLista(p, pi, stato, rimandaA) {
  try {
    const uid = await lucyUserIdSync()
    const oggi = lucyOggi(), adesso = new Date().toISOString()
    const righe = (p.gruppo || []).map((g, gi) => ({
      user_id: uid, chiave: `live|${oggi}|${p.target.id}|${g.book.id}|${gi}`, stato, giorno: oggi, rimanda_a: rimandaA || null, sezione: 'live',
      titolo: `${g.ruolo} · ${g.book.nome} · ${g.book.intestatario || '—'}`,
      dettaglio: `Incrocio Live #${pi + 1} · ${g.tipo === 'Sestina' ? 'Sestina' : 'Numeri'}: ${(g.numeri || []).join(', ')} · ${g.budget}€ a giro${g.ripetizioni ? ` · ripeti almeno ${g.ripetizioni}×` : ''}`,
      tag: 'live', aggiornato: adesso,
    }))
    const { error } = await supabase.from('oggi_da_fare_stato').upsert(righe, { onConflict: 'user_id,chiave' })
    if (error) console.warn('[Oggi da fare] Live non segnato nella lista:', error.message)
  } catch (e) { console.warn('[Oggi da fare] Live non segnato nella lista:', e?.message || e) }
}
// 🔁 RIMANDA un gruppo Live: torna nella lista "Oggi da fare" nel giorno scelto (di default domani)
function rimandaLiveLucy(p, pi) {
  const domani = domaniIso(lucyOggi())
  setSceltaData({
    titolo: `🔁 Rimandare il gruppo live ${pi + 1} (${(p.gruppo || []).length} conti) a quale giorno?`, sottotitolo: 'Torna in "Oggi da fare" nel giorno scelto.', valore: domani, minimo: domani, etichettaAuto: null,
    onConferma: async (data) => {
      setSceltaData(null)
      if (!rinvioValido(data, lucyOggi())) { setErrorMessage('Data non valida: scegli un giorno da domani in poi.'); return }
      await segnaLiveNellaLista(p, pi, 'rimandato', data)
      setLiveEsiti(prev => ({ ...prev, [`${p.target.id}`]: `rimandata al ${dataItLista(data)}` }))
      setMessage(`🔁 Gruppo live ${pi + 1} rimandato al ${dataItLista(data)}: lo ritrovi in "Oggi da fare" quel giorno`)
    },
  })
}

// 02/10/2026 — ✓ GIOCATA su un gruppo del Casino Live di Lucy: finisce in live_sessioni (origine 'lucy') e nell'archivio
async function giocataLiveLucy(p, pi) {
  const gr = p.gruppo || []
  if (!gr.length) return
  const giri = window.prompt(`Gruppo live ${pi + 1} (${gr.length} conti): quanti giri avete giocato davvero?`, String(gr[0]?.ripetizioni || LUCY_LIVE_RIPETIZIONI))
  if (giri === null) return
  const giorno = lucyOggi()
  const { count } = await supabase.from('live_sessioni').select('id', { count: 'exact', head: true }).eq('giorno', giorno)
  const stake = Number(gr.find(g => g.tipo !== 'Sestina')?.stakeNumeroIndicativo || LUCY_LIVE_EURO_NUMERO || 10)
  const { error } = await supabase.from('live_sessioni').insert([{
    giorno, numero: (count || 0) + 1, origine: 'lucy', gruppo: `Lucy live ${pi + 1}`, stake, giri: Number(gr[0]?.ripetizioni || 0),
    giri_fatti: Math.max(0, parseInt(giri, 10) || 0),
    partecipanti: gr.map(g => ({ id: g.book.id, nome: g.book.nome, intestatario: g.book.intestatario, tipo: g.tipo, numeri: g.numeri || [] })),
  }])
  if (error) { setErrorMessage('Sessione live non salvata: ' + error.message); return }
  await segnaLiveNellaLista(p, pi, 'fatto')
  setLiveEsiti(prev => ({ ...prev, [`${p.target.id}`]: 'giocata' }))
  setMessage(`🎰 Gruppo live ${pi + 1} registrato nell'archivio`)
}

function annullaSingolaBetLucy(key) {
  salvaLucyConfermate(lucyConfermate.filter(x=>x.key!==key))
}

function azzeraConfermeOggiLucy() {
  if (!window.confirm('Azzerare SOLO le conferme di oggi? Lo storico delle altre giornate non viene toccato.')) return
  const oggi=lucyOggi()
  salvaLucyConfermate(lucyConfermate.filter(x=>x.data!==oggi || x.tipo==='manuale'))
  // V34: azzerare la giornata cancella anche le bet attese di oggi (su Supabase e in locale)
  try { localStorage.removeItem('profittracker_lucy_attese_oggi') } catch {}
  ;(async()=>{ try { const uid=await lucyUserIdSync(); await supabase.from('lucy_bet_attese').delete().eq('user_id',uid).eq('data',oggi); await supabase.from('lucy_proposte_giorno').delete().eq('user_id',uid).eq('giorno',oggi) } catch {} })()
  setLucySportProposte([])
  setLucySportNonCollocate([])
  setLucyRinviate([])
  setLucySportError('Conferme di oggi azzerate. Premi PREPARA INCROCI SPORT per ricalcolare da zero.')
}

function confermateOggiLucy() {
  return lucyConfermate.filter(x=>x.data===lucyOggi())
}

function costoTeoricoSportOggi() {
  // Somma il peggior P/L teorico dei soli incroci attualmente proposti.
  return lucySportProposte.reduce((s,p)=>{
    const vals=(p.scenari||[]).map(x=>Number(x.netto||0))
    return s+(vals.length?Math.min(...vals):0)
  },0)
}

// 13/10/2026: numeri della roulette (0-36) che nessuna riga del gruppo copre: se non è vuoto il costo "teorico" non vale
function numeriScopertiLive(p) {
  const coperti=new Set((p?.gruppo||[]).flatMap(g=>g.numeri||[]))
  return Array.from({length:37},(_,i)=>i).filter(n=>!coperti.has(n))
}
function costoZeroLiveOggi() {
  // V54: con 10€ su ogni numero (60€ a sestina) tutto il tavolo è coperto: puntata 370€, rientro 360€ qualunque numero esca,
  // quindi il costo teorico è 10€ a giro; per ogni incrocio completo si moltiplica per le ripetizioni.
  return lucyLiveProposte.filter(p=>!p.insufficiente).reduce((s,p)=>{
    const perGiro=(p.gruppo||[]).reduce((z,g)=>z+Number(g.budget||0),0)
    const stakeNum=Number(p.gruppo?.[0]?.stakeNumeroIndicativo)||LUCY_LIVE_EURO_NUMERO   // StarCasinò: 25€
    const giri=Number(p.gruppo?.[0]?.ripetizioni)||LUCY_LIVE_RIPETIZIONI
    return s+Math.max(0,perGiro-36*stakeNum)*giri
  },0)
}

function salvaLucyStorico(next) {
  const prev=lucyStorico
  setLucyStorico(next)
  try { localStorage.setItem('profittracker_lucy_storico', JSON.stringify(next)) } catch {}
  sincronizzaLucyGiornate(prev,next)
}

function confermaGiocateLucy() {
  if (!lucySportProposte.length) return
  const righe = new Map()
  const aggiungi = (a, tipo, incrocio) => {
    if (!a?.book || !Number(a.stake)) return
    const key = `${a.book.id}|${a.book.nome}|${a.book.intestatario}`
    if (!righe.has(key)) righe.set(key,{
      bookId:a.book.id, book:a.book.nome, intestatario:a.book.intestatario,
      profilazione:0, extraProfilazione:0, mantenimento:0, totale:0, dettagli:[]
    })
    const r=righe.get(key)
    const v=Number(a.stake)
    if(tipo==='profilazione') r.profilazione+=v
    if(tipo==='extra') r.extraProfilazione+=v
    if(tipo==='mantenimento') r.mantenimento+=v
    r.totale+=v
    r.dettagli.push({incrocio,esito:a.esito,stake:v,quota:a.quota,tipo})
  }
  lucySportProposte.forEach((p,idx)=>{
    const nome=`${p.home} - ${p.away}`
    ;(p.assegnazioni||[]).forEach(a=>aggiungi(a,a.tipoConto==='mantenimento'?'mantenimento':'profilazione',nome))
    ;(p.extraProfilazione||[]).forEach(a=>aggiungi(a,'extra',nome))
    ;(p.integrazioni||[]).forEach(a=>aggiungi(a,'mantenimento',nome))
  })
  const oggi=lucyOggi()
  const record={
    id:`${Date.now()}`, data:oggi, creato:new Date().toISOString(),
    righe:[...righe.values()].sort((a,b)=>b.totale-a.totale),
    totale:[...righe.values()].reduce((s,r)=>s+r.totale,0)
  }
  // Una conferma successiva nello stesso giorno sostituisce la fotografia precedente,
  // evitando doppioni accidentali.
  const next=[record,...lucyStorico.filter(x=>x.data!==oggi)]
  salvaLucyStorico(next)
  salvaAtteseOggiLucy()
}

function cancellaGiornataLucy(id) {
  if (!window.confirm('Cancellare questa giornata dallo storico Lucy?')) return
  salvaLucyStorico(lucyStorico.filter(x=>x.id!==id))
}

function cancellaTuttoStoricoLucy() {
  if (!window.confirm('Cancellare TUTTO lo storico Lucy? Questa operazione non è annullabile.')) return
  salvaLucyStorico([])
}


function getOrarioPartitaLucy(c) {
  const raw=c?.ora || c?.utcDate || c?.date || c?.commence_time || c?.kickoff || c?.orario
  if(!raw) return '—'
  try {
    const d=new Date(raw)
    if(Number.isNaN(d.getTime())) return String(raw)
    return d.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})
  } catch { return String(raw) }
}


function costoPeggioreIncrocioLucy(p) {
  const vals=(p?.scenari||[]).map(x=>Number(x.netto||0))
  if(!vals.length) return 0
  return Math.max(0,-Math.min(...vals))
}

function normalizzaProbPronoxLucy(prob) {
  const n=Number(prob||0)
  if(!Number.isFinite(n) || n<=0) return 0
  return n>1 ? Math.min(1,n/100) : Math.min(1,n)
}

// ── Parametri coperture di mantenimento (V29) ─────────────────────────────
const LUCY_MANT_MIN = regolaMant(null).stake_min   // puntata minima su un conto di mantenimento (regola generale)
const LUCY_MANT_MAX = regolaMant(null).stake_max   // puntata massima su un conto di mantenimento (regola generale)
const LUCY_MANT_MAX_TOT = 90     // oltre questo buco totale: una sola puntata extra su un conto in profilazione
const LUCY_SOLO_CONTI_MAX = 5      // 14/10/2026 (Sergio): modalità "Lucy dice i conti, io scelgo la partita": massimo 5 incroci al giorno per tutto
const LUCY_MANUALI_MAX = 12         // V38: massimo incroci in modalità manuale (senza quote) per volta
const LUCY_RECUPERO_MAX_GG = 90    // 27/09/2026 (era 3): una bet arretrata di profilazione si ripropone finché il conto è in profilazione, in coda dopo quelle del giorno
const LUCY_MANT_RIPOSO_GG = regolaMant(null).riposo_giorni   // riposo tra due usi dello stesso conto (regola generale; ogni book può avere il suo)

// V30: assegnazione degli esiti ai conti di profilazione a COSTO MINIMO (solo senza segnale PronoX).
// Con coperture complete il costo dell'incrocio è R*(somma(1/quota)-1), dove R = max sugli esiti di
// (puntata base sull'esito * quota). Quindi si sceglie l'assegnazione che minimizza R: la puntata grossa
// va sull'esito a quota bassa, quelle piccole sugli altri. Prova tutte le combinazioni (max 3^3).
// stakes[i] = importo del conto i; opzioni[i] = esiti [[esito,quota],...] ammessi per quel conto.
function assegnaEsitiCostoMinimoLucy(stakes, opzioni) {
  if(!stakes.length || opzioni.length!==stakes.length || opzioni.some(o=>!o.length)) return null
  let best=null
  const cur=[]
  const rec=i=>{
    if(i===stakes.length){
      const B=new Map(); const Q=new Map()
      cur.forEach(([e,q],k)=>{B.set(e,(B.get(e)||0)+Number(stakes[k]||0)); Q.set(e,q)})
      let R=0; B.forEach((b,e)=>{R=Math.max(R,b*Q.get(e))})
      if(!best || R<best.R-1e-9) best={R,scelte:cur.slice()}
      return
    }
    opzioni[i].forEach(sc=>{cur.push(sc);rec(i+1);cur.pop()})
  }
  rec(0)
  return best?best.scelte:null
}

// V46: puntata del protocollo di MANTENIMENTO = variabile da 5 a 30 € (multipli di 5), diversa per conto e per giorno
// ma stabile durante la giornata (stesso conto e stesso giorno = stessa cifra a ogni ricalcolo).
function stakeMantenimentoProtocolloLucy(book) {
  const seedText = `${lucyOggi()}|mant-protocollo|${book?.id}|${book?.nome}|${book?.intestatario}`
  let seed = 2166136261
  for (let i=0;i<seedText.length;i++){ seed ^= seedText.charCodeAt(i); seed=Math.imul(seed,16777619) }
  seed += 0x6D2B79F5
  let x=seed
  x=Math.imul(x^(x>>>15),x|1); x^=x+Math.imul(x^(x>>>7),x|61)
  const r=((x^(x>>>14))>>>0)/4294967296
  const passi=passiStakeMant(regolaMant(book))   // 02/10/2026: dal minimo al massimo della regola, a passi di 5 €
  return passi[Math.min(passi.length-1,Math.floor(r*passi.length))]
}

// V56 — COPERTURA SOTTO IL MINIMO. Se il residuo da coprire è tra 2 e 4 € non si sovra-copre con una puntata da 5 €
// (perdita in più): si sposta la differenza dalla bet base dello stesso esito. Esempio: base 35 + copertura 3,31 ->
// base 33 + copertura 5 (totale 38 invece di 40). Il conto di mantenimento si muove comunque con una puntata valida.
// Conviene togliere `shift` euro dalla bet base? Confronto il costo nel caso peggiore delle due strade:
//  · con spostamento: si punta cInt in più (base -shift +5€ di copertura), ritorno sull'esito = (base - shift + 5) × quota
//  · senza spostamento: si punta 5€ in più, ritorno = (base + 5) × quota
// Costo peggiore = puntato totale - min(ritorno dell'esito, ritorno obiettivo R). Con quote alte sotto-coprire costa di più.
function convieneSpostareLucy(baseStake, shift, cInt, quota, R) {
  const fSposta = cInt - Math.min(R, (baseStake - shift + LUCY_MANT_MIN) * quota)
  const fNo = LUCY_MANT_MIN - Math.min(R, (baseStake + LUCY_MANT_MIN) * quota)
  return fSposta <= fNo + 1e-9
}

function bilanciaCoperturaMinimaLucy(assegnazioni, esito, necessario, quota, R) {
  const cInt = Math.round(Number(necessario) || 0)
  if (cInt < 2 || cInt >= LUCY_MANT_MIN) return null
  const shift = LUCY_MANT_MIN - cInt
  const base = assegnazioni.filter(a => a.esito === esito).sort((x, y) => Number(y.stake) - Number(x.stake))[0]
  if (!base) return null
  const nuova = Math.round((Number(base.stake) - shift) * 100) / 100
  if (nuova < Math.max(LUCY_MANT_MIN, Math.round(Number(base.stake) * 0.6))) return null   // la bet base non può scendere troppo
  if (quota && R && !convieneSpostareLucy(Number(base.stake), shift, cInt, Number(quota), Number(R))) return null
  return { base, shift, nuovaStake: nuova }
}

// Divide il totale in poche puntate intere tra 5 e 30 €: 83 -> 28+28+27, 23 -> 23, 31 -> 16+15.
function pianoStakeMantenimentoLucy(totale) {
  const tot=Math.round(Number(totale)||0)
  if((Number(totale)||0)<2) return []            // sotto 2€ non vale la pena
  if(tot<LUCY_MANT_MIN) return [LUCY_MANT_MIN]   // tra 2 e 5€: una puntata minima da 5€, meglio di un esito scoperto
  const n=Math.max(1,Math.ceil(tot/LUCY_MANT_MAX))
  const base=Math.floor(tot/n)
  const resto=tot-base*n
  return Array.from({length:n},(_,i)=>base+(i<resto?1:0))
}

// Fattore di copertura in base alla probabilità (già mescolata col mercato).
// "Copertura minima" (default 85%) è il livello raggiunto con probabilità >= 85%;
// a 75% e 65% si riduce di 2/3 e 1/3 di quel massimo; sotto 65% copertura completa.
// Con copertura minima = 100 PronoX non riduce mai nulla.
function protezionePronoxLucy(prob, sport='calcio') {
  const p=normalizzaProbPronoxLucy(prob)
  const forza = p>=0.85 ? 1 : p>=0.75 ? 2/3 : p>=0.65 ? 1/3 : 0
  const copMin = Math.min(1, Math.max(0.5, (Number(lucyCopMin)||85)/100))
  return Math.round((1-(1-copMin)*forza)*1000)/1000
}

async function caricaFeedPronoxAutomaticoLucy(dateRichieste) {
  const dateLista=Array.isArray(dateRichieste)?dateRichieste:[dateRichieste]
  const dataOggi=dateLista[0]
  // V29: Lucy legge SOLO la tabella pronox_lucy_signals (tutti i segnali del modello corretto,
  // con dati di affidabilità). pronox_daily_picks non viene più usata: conteneva i 5+3 pick
  // dell'email, scelti per probabilità più alta, cioè proprio i valori più estremi del modello.
  // Se la tabella non c'è o è vuota, Lucy resta neutra (coperture al 100%) e non si blocca.
  const { data, error } = await supabase
    .from('pronox_lucy_signals')
    .select('pick_date,sport,league,home_team,away_team,match_time,market,selection,label,probability,clamped,odds_a,odds_b')
    .in('pick_date', dateLista)
    .eq('clamped', false)
  if(error) {
    console.warn('[Lucy V29] feed PronoX non leggibile:', error.message)
    return {date:dataOggi,matches:[],source:'supabase',errore:error.message}
  }
  const rows=Array.isArray(data)?data:[]
  const grouped=new Map()
  rows.forEach(r=>{
    const sport=String(r.sport||'calcio').toLowerCase()
    const k=`${sport}|${r.home_team||''}|${r.away_team||''}`
    if(!grouped.has(k)) grouped.set(k,{
      sport, league:r.league||'', home:r.home_team||'', away:r.away_team||'', time:r.match_time||'',
      giorno: r.pick_date===dataOggi ? 'oggi' : 'domani',
      signals:[], tennisOdds:null
    })
    const m=grouped.get(k)
    const prob=normalizzaProbPronoxLucy(r.probability)
    const type = r.market==='TENNIS_ML' ? 'TENNIS_ML' : r.market==='OU25' ? 'OU25' : '1X2'
    m.signals.push({type,label:String(r.label||'').trim(),prob,strong:prob>=0.80,isValue:false,source:'pronox_lucy_signals'})
    if(sport==='tennis' && Number(r.odds_a)>1 && Number(r.odds_b)>1) m.tennisOdds={a:Number(r.odds_a),b:Number(r.odds_b)}
  })
  return {date:dataOggi,matches:[...grouped.values()],source:'supabase'}
}

// `esiti` = [[esito, quota], ...] del mercato con le quote reali dei book.
// Senza quote reali non c'è segnale. La probabilità usata è 50% modello + 50% mercato
// (quote depurate dal margine). Se il modello supera il mercato di oltre 30 punti il
// segnale è considerato inaffidabile e Lucy resta neutra su quella partita.
function segnalePronoxPerMercatoLucy(match, mercato, esiti) {
  if(!match) return null
  const sig=(match.signals||[]).filter(s=>Number(s?.prob)>0 && !s?.isSuspicious)
  let s=null, preferito=null
  if(mercato==='1X2') {
    s=sig.find(x=>x.type==='1X2' || /CASA VINCE|OSPITE VINCE/i.test(x.label||''))
    if(s) preferito=/CASA VINCE/i.test(s.label||'')?'1':/OSPITE VINCE/i.test(s.label||'')?'2':null
  } else if(mercato==='Over/Under 2.5') {
    s=sig.find(x=>/OVER 2\.5|UNDER 2\.5/i.test(x.label||''))
    if(s) preferito=/OVER 2\.5/i.test(s.label||'')?'Over 2.5':'Under 2.5'
  } else if(mercato==='Tennis Vincente') {
    s=sig.find(x=>x.type==='TENNIS_ML' || / vince$/i.test(x.label||''))
    if(s) preferito=String(s.label||'').replace(/\s+vince$/i,'').trim()
  }
  if(!s || !preferito) return null

  const pModello=normalizzaProbPronoxLucy(s.prob)
  const inv=(Array.isArray(esiti)?esiti:[]).map(([e,q])=>[e,Number(q)>1?1/Number(q):0])
  const totInv=inv.reduce((z,[,v])=>z+v,0)
  const riga=inv.find(([e])=>e===preferito)
  if(!riga || !(totInv>0) || !(riga[1]>0)) return null   // niente quota reale = niente segnale
  const pMercato=riga[1]/totInv
  if(pModello-pMercato>0.30) return null                  // divario incredibile: segnale inaffidabile
  const prob=0.5*pModello+0.5*pMercato
  return {label:s.label,prob,probModello:pModello,probMercato:pMercato,preferito,protezione:protezionePronoxLucy(prob,match.sport),strong:prob>=0.80,isValue:!!s.isValue,sport:match.sport||'calcio'}
}

// ── V38: MODALITÀ MANUALE (partite senza quote) ─────────────────────────────
// Pronostico PronoX solo come informazione (senza quote non si può mescolare col mercato).
function preferitoPronoxManualeLucy(pm, mercato) {
  if(!pm) return null
  const sig=pm.signals||[]
  if(mercato==='1X2') {
    const s=sig.find(x=>/CASA VINCE|OSPITE VINCE/i.test(x.label||''))
    return s ? (/CASA VINCE/i.test(s.label)?'1':'2') : null
  }
  if(mercato==='Over/Under 2.5') {
    const s=sig.find(x=>/OVER 2\.5|UNDER 2\.5/i.test(x.label||''))
    return s ? (/OVER 2\.5/i.test(s.label)?'Over 2.5':'Under 2.5') : null
  }
  return null
}

// Quota inserita a mano per una riga (0 = mancante o non valida)
// 14/10/2026: negli incroci con le quote di Lucy dove non scrivi nulla vale la quota di Lucy; le bet già confermate (fissa) restano come sono
function quotaManualeLucy(pi, a, p) {
  if(a.fissa) return Number(a.quota)>1 ? Number(a.quota) : 0
  const v=String(lucyQuoteManuali[`${pi}|${a.rid}`]??'').replace(',','.')
  const q=Number(v)
  if(q>1) return q
  if(p && !p.manuale && Number(a.quota)>1) return Number(a.quota)
  return 0
}
// 14/10/2026: l'incrocio con le quote di Lucy ha almeno una quota che hai cambiato tu (valida e diversa da quella di Lucy)
function quoteCambiateLucy(p, pi, righe) {
  if(p.manuale) return false
  return righe.some(a=>{
    if(a.fissa) return false
    const q=Number(String(lucyQuoteManuali[`${pi}|${a.rid}`]??'').replace(',','.'))
    return q>1 && Math.abs(q-Number(a.quota||0))>1e-9
  })
}

// Calcola quote e stake delle coperture dalle quote inserite.
// R = ritorno massimo delle bet base; copertura sull'esito e = (R - ritorno base su e) / quota del conto di copertura.
function righeManualiLucy(p, pi, righe) {
  const basi=righe.filter(a=>a.tipoRiga!=='MANTENIMENTO')
  const okBasi=basi.length>0 && basi.every(a=>quotaManualeLucy(pi,a,p)>0)
  const ritorno=e=>basi.filter(a=>a.esito===e).reduce((s,a)=>s+Number(a.stake||0)*quotaManualeLucy(pi,a,p),0)
  const R=okBasi ? Math.max(...p.esiti.map(([e])=>ritorno(e))) : 0
  const aggiustamenti=[]
  const out=righe.map(a=>{
    const q=quotaManualeLucy(pi,a,p)
    if(a.fissa) return a   // già confermata: stake e quota restano quelle giocate
    if(a.tipoRiga!=='MANTENIMENTO') return {...a,quota:q}
    if(!okBasi || !q) return {...a,quota:q,stake:null}
    const c=(R-ritorno(a.esito))/q
    if(c<2) return {...a,quota:q,stake:0}
    if(Math.round(c)<LUCY_MANT_MIN) { aggiustamenti.push({esito:a.esito,shift:LUCY_MANT_MIN-Math.round(c),cInt:Math.round(c),q}); return {...a,quota:q,stake:LUCY_MANT_MIN} }
    return {...a,quota:q,stake:Math.round(c)}
  })
  // V56: sotto il minimo di 5€ la differenza si toglie dalla bet base dello stesso esito (niente sovra-copertura)
  aggiustamenti.forEach(({esito,shift,cInt,q})=>{
    let idx=-1
    out.forEach((a,i)=>{ if(a.tipoRiga!=='MANTENIMENTO' && a.esito===esito && (idx<0 || Number(a.stake)>Number(out[idx].stake))) idx=i })
    if(idx<0) return
    const b=out[idx]; const nuova=Math.round((Number(b.stake)-shift)*100)/100
    if(nuova>=Math.max(LUCY_MANT_MIN,Math.round(Number(b.stake)*0.6)) && convieneSpostareLucy(Number(b.stake),shift,cInt,q,R)) out[idx]={...b,stakeOriginale:b.stakeOriginale??b.stake,stake:nuova}
  })
  return out
}

function riepilogoManualeLucy(p, pi, righe) {
  const basi=righe.filter(a=>a.tipoRiga!=='MANTENIMENTO')
  const coperture=righe.filter(a=>a.tipoRiga==='MANTENIMENTO')
  const warn=[]
  if(!(basi.length>0 && basi.every(a=>a.quota>0))) return {completo:false,costo:0,nets:[0],warn}
  const esiti=p.esiti.map(([e])=>e)
  const baseRit=e=>basi.filter(a=>a.esito===e).reduce((s,a)=>s+a.stake*a.quota,0)
  const R=Math.max(...esiti.map(baseRit))
  esiti.forEach(e=>{
    if(!coperture.some(a=>a.esito===e) && baseRit(e)<R-0.5)
      warn.push(`Manca un conto di copertura su ${e}: servono ≈ ${(R-baseRit(e)).toFixed(2)} € di ritorno in più (stake = questo importo ÷ quota del conto che usi). Aggiungi un conto di mantenimento.`)
  })
  const ritorno=e=>righe.filter(a=>a.esito===e && a.stake>0 && a.quota>0).reduce((s,a)=>s+a.stake*a.quota,0)
  const S=righe.reduce((s,a)=>s+(a.stake>0?a.stake:0),0)
  const nets=esiti.map(e=>ritorno(e)-S)
  const completo=coperture.every(a=>a.stake!==null)
  return {completo,costo:Math.max(0,-Math.min(...nets)),nets,warn}
}

// 10/10/2026: data in cui un conto di Mantenimento è "dovuto" (stessa formula dell'agenda). Più è vecchia, più il conto è in coda da tempo.
function prossimaMantLucy(book) {
  const oggiStr = lucyOggi()
  const regola = regolaMant(book)
  const offset = hashBook(book.id, 6060) % regola.ogni_giorni
  const dovutoIniziale = aggiungiGiorniLucy(MANT_GIORNO_ZERO, offset)
  const ultimo = ultimoMantEffettivoLucy(book, regola)   // 10/10/2026: azzeramento dell'arretrato
  const pausa = ultimo ? giorniPausaBook(book, ultimo, oggiStr) : giorniPausaBook(book, dovutoIniziale, oggiStr)
  return ultimo ? aggiungiGiorniLucy(ultimo, regola.ogni_giorni - regola.anticipo_giorni + pausa) : aggiungiGiorniLucy(dovutoIniziale, pausa)
}

async function generaLucySport(agendaItemsTutti = [], forzaQuote = false) {
  // 26/09/2026: le azioni di RECUPERO dei conti limitati (anche dormienti) entrano negli incroci con il ruolo
  // "Recupero conto" e una puntata piccola (15-25€), non come Profilazione. Per il resto i dormienti restano fuori.
  // 02/10/2026: i conti con una bet SALTATA o RIMANDATA oggi non vengono riproposti oggi
  const decisiOggiLucy = new Set(lucyDecisioni.filter(d => d.data === lucyOggi()).map(d => String(d.book_id)))
  const agendaItems = (agendaItemsTutti || []).filter(x => x?.agenda?.tipo === 'recupero' || x?.book?.profilo_livello !== 'dormiente')
    .filter(x => !decisiOggiLucy.has(String(x?.book?.id)))
  const sportItems = []
  const sportRegex = /(sport|bet\b|scommess|superquote|doppia|exchange)/i
  const casinoOnlyRegex = /(slot|casin[oò]|blackjack|roulette|numeri)/i

  const bookSoloCasinoProfilazioneLucy = b => /^(sisal|snai|pokerstars)$/i.test(String(b?.nome||'').toLowerCase().replace(/[^a-z0-9]/g,''))
  agendaItems.forEach(({ book, agenda }) => {
    // HARD RULE V28: Sisal, SNAI e PokerStars NON entrano MAI nel pool PROFILAZIONE SPORT.
    // Il vecchio controllo dipendeva da agenda.tipo e poteva lasciarli passare quando il campo
    // non era valorizzato in modo coerente. Qui il filtro e' sul bookmaker, prima di creare lo slot.
    if(bookSoloCasinoProfilazioneLucy(book)) return
    if(lucyMaiSport(book)) return   // V45: i solo-casinò non fanno mai sport
    const isRecuperoLucy = agenda?.tipo === 'recupero'
    if(!isRecuperoLucy && agenda?.tipo !== 'mantenimento' && lucyNoSportInProfilazione(book)) return   // V49: NetBet mai in profilazione
    const azioniSport = (agenda?.azioni || []).filter(a => sportRegex.test(a) && !casinoOnlyRegex.test(a))
    let azione = azioniSport[0]
    let daRicarica = false
    if (!azione && agenda?.tipo !== 'mantenimento' && !isRecuperoLucy) {
      // V48: giornata di sola ricarica -> si gioca sport col protocollo del book
      const alt = azioneSportDopoRicaricaLucy(book, agenda)
      if (alt) { azione = alt; daRicarica = true }
    }
    if (!azione) return
    const betRichieste = isRecuperoLucy ? 1 : getNumeroBetRichieste(azione)
    // V46: un conto in MANTENIMENTO gioca una puntata variabile da 5 a 30 € a bet, qualunque sia il book
    // (prima prendeva il budget di profilazione del bookmaker: 70 € su Bwin, 100 € sul gruppo Lottomatica...)
    const isMantenimentoLucy = agenda?.tipo === 'mantenimento'
    // recupero conto: una bet piccola tra 15 e 25€ (volume blando), multipli di 5, stabile nella giornata
    const budgetBase = isRecuperoLucy ? [15, 20, 25][hashStrLucy(`${lucyOggi()}|recupero|${book.id}`) % 3]
      : isMantenimentoLucy ? stakeMantenimentoProtocolloLucy(book) * betRichieste : getBudgetSportTotale(book, azione)
    let budgetTotale = (isMantenimentoLucy || isRecuperoLucy) ? budgetBase : variaBudgetGiornaliero(book, budgetBase)
    // 13/10/2026 · PROFILIAMO ALLA GUIDA: per le bet di PROFILAZIONE già dovute oggi, se Profiliamo ha scritto in modo chiaro
    // n. di bet / importo totale / quota minima per lo STESSO book e la STESSA variante del cliente, valgono i suoi numeri al posto del protocollo.
    // Cosa manca nel messaggio resta come da protocollo. Non cambia i giorni, non tocca mantenimento, recupero e spot.
    let betR = betRichieste, quotaMinP = null, daProfiliamo = false
    if (seguiProfiliamo && !isRecuperoLucy && !isMantenimentoLucy && !agenda?.spot) {
      const varCliente = (getVariantiProfilazione(book.nome) || []).length ? (getVarianteProfilazione(book)?.label || '') : ''
      const voce = (profiliamoVoci || []).find(v => v.book === book.nome && (v.variante || '') === varCliente && !v.altraVariante && v.sport)
      if (voce) {
        const sp = voce.sport
        if (sp.n_bet) { betR = sp.n_bet; daProfiliamo = true }
        if (sp.importo_totale) { budgetTotale = sp.importo_totale; daProfiliamo = true } else if (sp.n_bet && betRichieste > 0) { budgetTotale = Math.round(budgetTotale / betRichieste * betR) }
        if (sp.quota_min) { quotaMinP = sp.quota_min; daProfiliamo = true }
      }
    }
    sportItems.push({
      book, azione, betRichieste: betR, budgetBase: daProfiliamo ? budgetTotale : budgetBase, budgetTotale, daRicarica, daProfiliamo,
      // V31: un conto in MANTENIMENTO con bet di protocollo oggi resta mantenimento (prima finiva etichettato PROFILAZIONE)
      tipoConto: agenda?.tipo==='mantenimento' ? 'mantenimento' : isRecuperoLucy ? 'recupero' : 'profilazione',
      spot: !!agenda?.spot,   // 28/09/2026: operazione spot (saldo fermo) — stessa gestione del recupero conto
      stakeVariabili: distribuisciStakeVariabili(book, betR, budgetTotale),
      quotaMin: quotaMinP != null ? quotaMinP : getQuotaMinSport(book, azione)
    })
  })

  // 10/10/2026 (Sergio) — ROTAZIONE DEL MANTENIMENTO: ogni giorno 1 incrocio con 3 conti base presi a rotazione tra TUTTI i conti di
  // mantenimento (dal 28/10/2026 anche quelli senza livello; un movimento registrato a mano con la riga dettata/Chat Lucy conta: sta in lucy_bet_confermate) (si arriva a toccarli tutti in circa 60 giorni), anche se oggi non sono "dovuti" in agenda. Si parte da quelli con
  // la scadenza più vecchia (o mai usati); un conto usato da meno di `riposo_giorni` giorni non rientra.
  if (Number(lucyIncrociMantMax) > 0) {
    const gruppoBase = 3
    const giaMant = sportItems.filter(s => s.tipoConto === 'mantenimento').length
    const daAggiungere = Math.max(0, gruppoBase - giaMant)
    if (daAggiungere > 0) {
      const oggiRot = lucyOggi()
      const inUso = new Set(sportItems.map(s => String(s.book.id)))
      const rotazione = books
        // 28/10/2026 (Sergio): tutti i conti sono in mantenimento, salvo quelli espressamente in profilazione (attivo) o dormienti;
        // un conto senza livello conta come mantenimento. I limitati (recupero) li porta già l'agenda di recupero dentro l'incrocio; "chiuso" in nota li esclude.
        .filter(b => b.profilo_livello !== 'attivo' && b.profilo_livello !== 'dormiente' && !/chiuso/i.test(String(b.note || '')))
        .filter(b => !inUso.has(String(b.id)))
        .filter(b => !bookInRecuperoLimitato(b) && !lucyMaiSport(b) && !bookSoloCasinoProfilazioneLucy(b))
        .filter(b => !decisiOggiLucy.has(String(b.id)) && !bookInPausaOggi(b))
        .filter(b => { const r = regolaMant(b); return r.gioco !== 'casino' && !(r.gioco === 'auto' && isSoloCasino(b.nome)) })
        .filter(b => { const u = ultimoMovimentoBookLucy(b.id); return !u || (u < oggiRot && giorniTraLucy(u, oggiRot) >= regolaMant(b).riposo_giorni) })
        .sort((a, b) => String(prossimaMantLucy(a)).localeCompare(String(prossimaMantLucy(b))) || String(a.id).localeCompare(String(b.id)))
        .slice(0, daAggiungere)
      rotazione.forEach(book => {
        const regola = regolaMant(book)
        const azione = `${regola.numero_bet} bet sportiv${regola.numero_bet > 1 ? 'e' : 'a'} da ${regola.stake_min}-${regola.stake_max}€`
        const betRichieste = getNumeroBetRichieste(azione)
        const budgetBase = stakeMantenimentoProtocolloLucy(book) * betRichieste
        sportItems.push({
          book, azione, betRichieste, budgetBase, budgetTotale: budgetBase, daRicarica: false,
          tipoConto: 'mantenimento', spot: false,
          stakeVariabili: distribuisciStakeVariabili(book, betRichieste, budgetBase),
          quotaMin: getQuotaMinSport(book, azione)
        })
      })
    }
  }

  generaLucyLive(agendaItems)

  if (!sportItems.length) {
    setLucySportProposte([])
    setLucySportError('Oggi Lucy non trova lavorazioni Sport da incrociare.')
    return
  }

  setLucySportLoading(true)
  setLucySportError('')
  try {
    // Football-Data resta la fonte del calendario PronoX.
    // TheRundown fornisce le quote. V26 mantiene invariata la route quote:
    // passa il nome lega alla route, che lo risolve dal catalogo /api/v2/sports.
    // Così Lucy può usare tutti i principali campionati europei supportati.
    // V35: ogni lega porta anche l'ID sport TheRundown (Premier 11, Ligue 1 12, Bundesliga 13, LaLiga 14,
    // Serie A 15, Champions 16). Con l'ID la route salta la ricerca per nome nel catalogo, che per
    // Bundesliga, La Liga e Ligue 1 non trovava nulla. Se l'account non li include, la risposta di
    // TheRundown dirà perché e Lucy lo mostra.
    const leghe = [
      ['Serie A','SA','Serie A',15], ['Premier League','PL','EPL',11],
      ['Bundesliga','BL1','Bundesliga',13], ['La Liga','PD','La Liga',14],
      ['Ligue 1','FL1','Ligue 1',12], ['Champions League','CL','Champions League',16],
      // Queste restano nel calendario PronoX; se TheRundown non le espone oggi
      // la route restituisce semplicemente nessuna quota, senza inventare dati.
      ['Championship','ELC','Championship'], ['Eredivisie','DED','Eredivisie'],
      ['Serie B Brasile','BSA','Brazil'], ['World Cup','WC','World Cup']
    ]
    if (lucySoloConti) leghe.splice(0)   // 14/10/2026: le partite le scegli tu: niente calendario e niente quote (risparmia anche i crediti TheRundown)
    const oggi = new Date()
    const y = oggi.getFullYear(), m = String(oggi.getMonth()+1).padStart(2,'0'), d = String(oggi.getDate()).padStart(2,'0')
    const dataOggi = `${y}-${m}-${d}`
    const dataDomani = aggiungiGiorniLucy(dataOggi,1)
    const pronoxFeed=await caricaFeedPronoxAutomaticoLucy([dataOggi,dataDomani])
    const normTeam=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\b(fc|cf|ac|as|calcio|club|cfc|afc|ud|bc|1913|1908|1899)\b/g,'').replace(/[^a-z0-9]/g,'')
    const teamMatchLucy=(a,b)=>{
      const x=normTeam(a), y=normTeam(b)
      if(!x||!y) return false
      if(x===y || x.includes(y) || y.includes(x)) return true
      // tolleranza minima per suffissi/prefissi del provider, senza fare matching aggressivo
      const m=Math.min(x.length,y.length), M=Math.max(x.length,y.length)
      return m>=5 && M-m<=2 && x.slice(0,m-1)===y.slice(0,m-1)
    }
    const sleepLucy = ms => new Promise(resolve=>setTimeout(resolve,ms))

    // V38: OGGI + DOMANI. Football-Data in una sola chiamata per lega (i due giorni); le partite già iniziate
    // vengono escluse (non si può più giocare pre-partita). TheRundown: una chiamata per lega e per giorno.
    const adessoMs = Date.now()
    const giornoLocaleLucy = utc => { try { return new Date(utc).toLocaleDateString('sv-SE') } catch { return '' } }
    // V40: Football-Data ha un limite di 10 richieste al minuto e Lucy ne fa 10 a ogni pressione: due pressioni
    // ravvicinate potevano restituire "nessuna partita" senza dire perché. Ora i calendari si tengono 10 minuti
    // in memoria del browser (se Football-Data risponde con un errore si usa l'ultima copia) e gli errori si vedono.
    const fdCacheKey = code => `profittracker_lucy_fd_${code}_${dataOggi}`
    const fdCacheGet = code => { try { const o=JSON.parse(localStorage.getItem(fdCacheKey(code))||'null'); return o && Array.isArray(o.matches) ? o : null } catch { return null } }
    const fdCacheSet = (code,matches) => { try { localStorage.setItem(fdCacheKey(code),JSON.stringify({t:Date.now(),matches})) } catch {} }
    const erroriFD=[]
    const fixturesPerLega = await Promise.all(leghe.map(async ([lega,fdCode,trLeague,trSportId]) => {
      const cached=fdCacheGet(fdCode)
      let tutte=[]
      if(cached && Date.now()-cached.t < 10*60000) {
        tutte=cached.matches
      } else {
        try {
          const fr=await fetch(`/api/footballdata?endpoint=competitions/${fdCode}/matches&dateFrom=${dataOggi}&dateTo=${dataDomani}`)
          const fj=await fr.json()
          if(Array.isArray(fj?.matches)) { tutte=fj.matches; fdCacheSet(fdCode,tutte) }
          else { erroriFD.push(`${lega}: ${fj?.message||fj?.error||`HTTP ${fr.status}`}`); tutte=cached?cached.matches:[] }
        } catch(e) {
          erroriFD.push(`${lega}: ${e?.message||'errore di rete'}`)
          tutte=cached?cached.matches:[]
        }
      }
      const fixtures=tutte.filter(f=>{
        const g=giornoLocaleLucy(f?.utcDate)
        if(g!==dataOggi && g!==dataDomani) return false
        if(f?.status && !['SCHEDULED','TIMED'].includes(f.status)) return false
        return new Date(f.utcDate).getTime() > adessoMs + 5*60000
      }).map(f=>({...f,_giorno:giornoLocaleLucy(f.utcDate)===dataOggi?'oggi':'domani'}))
      return {lega,fdCode,trLeague,trSportId,fixtures,grezze:tutte.length}
    }))

    const erroriQuote=[]
    const riepilogoLeghe=[]
    const quotePerSport = new Map()
    const chiamate=[]
    fixturesPerLega.filter(x=>x.trLeague).forEach(x=>{
      ;['oggi','domani'].forEach(g=>{
        if(x.fixtures.some(f=>f._giorno===g) && !chiamate.some(c=>c.trLeague===x.trLeague && c.giorno===g))
          chiamate.push({trLeague:x.trLeague,trSportId:x.trSportId,giorno:g,data:g==='oggi'?dataOggi:dataDomani})
      })
    })

    for (let i=0;i<chiamate.length;i++) {
      const ch=chiamate[i]
      if(i>0) await sleepLucy(1200)
      const chiave=`${ch.trLeague}|${ch.giorno}`
      try {
        const forceParam=forzaQuote?'&force=1':''
        const sidParam=ch.trSportId?`&sport_id=${ch.trSportId}`:''
        const rr=await fetch(`/api/therundown?league=${encodeURIComponent(ch.trLeague)}&date=${ch.data}${sidParam}${forceParam}`, {cache:'no-store'})
        const rj=await rr.json()
        if(!rr.ok || !rj?.ok) {
          erroriQuote.push(`${ch.trLeague}: ${rj?.error||rj?.message||'errore'} (HTTP ${rr.status})`)
          quotePerSport.set(chiave,[])
          continue
        }
        quotePerSport.set(chiave,Array.isArray(rj?.partite)?rj.partite:[])
        riepilogoLeghe.push({lega:`${ch.trLeague} ${ch.giorno}`,eventi:Number(rj?.eventi_trovati??(Array.isArray(rj?.partite)?rj.partite.length:0)),con1x2:Number(rj?.eventi_con_1x2??0)})
        const qa=rj?.quota_api||{}
        if(qa.remaining!=null || qa.usati!=null) {
          const info={remaining:qa.remaining,used:qa.usati,last:qa.usati,monthly_remaining:qa.monthly_remaining,delay_seconds:qa.delay_seconds,at:new Date().toISOString()}
          setLucyOddsCrediti(info); try{localStorage.setItem('profittracker_lucy_odds_crediti',JSON.stringify(info))}catch{}
        }
        if(rj?.cache) setLucyOddsCacheInfo({status:rj.cache.hit?'HIT':(forzaQuote?'REFRESH':'MISS'),age:0,at:new Date()})
      } catch(e) {
        erroriQuote.push(`TheRundown ${ch.trLeague}: ${e?.message||'errore rete'}`)
        quotePerSport.set(chiave,[])
      }
    }

    const risultati = fixturesPerLega.map(({lega,trLeague,fixtures}) => {
      // le quote di oggi e di domani si cercano insieme: una partita di notte può stare nel giorno UTC accanto
      const odds=trLeague ? [...(quotePerSport.get(`${trLeague}|oggi`)||[]),...(quotePerSport.get(`${trLeague}|domani`)||[])] : []
      return fixtures.map(f=>{
        const hn=f?.homeTeam?.name||'', an=f?.awayTeam?.name||''
        const h=normTeam(hn), a=normTeam(an)
        const og=odds.find(g=>{
          const gh=normTeam(g.casa), ga=normTeam(g.trasferta)
          return (gh===h || gh.includes(h) || h.includes(gh)) && (ga===a || ga.includes(a) || a.includes(ga))
        })
        const mercati=[]
        const q=og?.quote?.esito_1x2
        if(q?.['1'] && q?.X && q?.['2']) mercati.push({nome:'1X2',esiti:[['1',Number(q['1'])],['X',Number(q.X)],['2',Number(q['2'])]]})
        const ou25=(og?.quote?.over_under||[]).find(x=>Math.abs(Number(x?.linea)-2.5)<0.01)
        if(ou25?.over && ou25?.under) mercati.push({nome:'Over/Under 2.5',esiti:[['Over 2.5',Number(ou25.over)],['Under 2.5',Number(ou25.under)]]})
        return {lega,home:hn,away:an,ora:f.utcDate,giorno:f._giorno,mercati,_haQuote:mercati.length>0,_provider:og?'TheRundown':null}
      })
    })

    // 14/10/2026 (Sergio) · SOLO CONTI: Lucy non cerca partite. Prepara fino a 5 incroci al giorno (in tutto, contando quelli già fatti oggi)
    // con i conti, gli esiti e le puntate; la partita la scegli tu e scrivi le quote nella tabella: le coperture si calcolano da sole.
    const incrociGiaOggi=new Set(lucyConfermate.filter(x=>x.data===lucyOggi() && !x.manualeProf).map(x=>`${x.partita}|${x.mercato}`)).size
    const incrociResidui=Math.max(0,LUCY_SOLO_CONTI_MAX-incrociGiaOggi)
    if(lucySoloConti && incrociResidui===0) throw new Error(`Oggi hai già fatto ${incrociGiaOggi} incroci: il massimo è ${LUCY_SOLO_CONTI_MAX} al giorno (modalità "solo conti"). Per cambiare spegni "SOLO CONTI" nelle impostazioni di Lucy.`)
    const tuttePartite=lucySoloConti
      ? Array.from({length:incrociResidui},(_,i)=>({lega:'Scegli tu',home:`Incrocio ${incrociGiaOggi+i+1} · scegli tu la partita`,away:'',ora:null,giorno:'oggi',mercati:[],_haQuote:false,_provider:null,segnaposto:true}))
      : risultati.flat()
    const eventi=tuttePartite.filter(e=>e.mercati.length)
    // V38: senza quote Lucy NON si ferma: prepara comunque gli incroci in modalità manuale (vedi sotto).
    const senzaQuote=tuttePartite.filter(e=>!e.mercati.length)
    const avvisiQuote=[]
    if (!lucySoloConti && tuttePartite.length && !eventi.length) {
      // Championship, Eredivisie e Brasile non sono nel catalogo del tuo account: non contano come errore
      const dettaglio=[...new Set(erroriQuote)].filter(e=>!/^(Championship|Eredivisie|Brazil):/.test(e)).slice(0,8).join(' · ')
      const risp=riepilogoLeghe.map(r=>`${r.lega} ${r.eventi} eventi`).join(' · ')
      avvisiQuote.push(`Nessuna quota TheRundown per le ${tuttePartite.length} partite di calcio di oggi e domani.`
        +(risp?` TheRundown ha risposto: ${risp}.`:'')
        +(dettaglio?` Errori: ${dettaglio}.`:''))
    }

    // V42 — ALTRI SPORT da TheRundown, oggi e domani, con quote reali (utili quando il calcio delle leghe
    // principali è fermo, per esempio nelle pause per le Nazionali). TheRundown è sia calendario sia quote:
    //  · tennis ATP (38) e WTA (39): 2 esiti = i due giocatori ('1' casa, '2' ospite; la 'X' non esiste)
    //  · MLB (3), NFL (2), NHL (6): 2 esiti (vincente) + Over/Under sulla linea principale
    //  · MLS (10), Liga MX (34), J-League (19), Europa League (33): 1X2 + Over/Under 2.5, come il calcio
    const cognomeLucy = s => { const t=String(s||'').trim().split(/\s+/).filter(Boolean); return normTeam(t[t.length-1]||'') }
    const sportExtra=lucySoloConti ? [] : [   // 14/10/2026: in modalità solo conti nessuna ricerca di partite
      {tipo:'tennis',nome:'ATP',id:38,icona:'🎾'},{tipo:'tennis',nome:'WTA',id:39,icona:'🎾'},
      {tipo:'due',nome:'MLB',id:3,icona:'⚾'},{tipo:'due',nome:'NFL',id:2,icona:'🏈'},{tipo:'due',nome:'NHL',id:6,icona:'🏒'},
      {tipo:'calcio',nome:'MLS',id:10,icona:'⚽'},{tipo:'calcio',nome:'Liga MX',id:34,icona:'⚽'},
      {tipo:'calcio',nome:'J-League',id:19,icona:'⚽'},{tipo:'calcio',nome:'Europa League',id:33,icona:'⚽'}
    ]
    const extraRd=[]
    try {
      const visti=new Set()
      let serveAttesa=chiamate.length>0
      for (const sp of sportExtra) {
        for (const [giorno,data] of [['oggi',dataOggi],['domani',dataDomani]]) {
          if(serveAttesa) await sleepLucy(1000)
          try {
            const rr=await fetch(`/api/therundown?league=${encodeURIComponent(sp.nome)}&date=${data}&sport_id=${sp.id}${forzaQuote?'&force=1':''}`,{cache:'no-store'})
            const rj=await rr.json()
            serveAttesa=!(rj?.cache?.hit)
            if(!rr.ok || !rj?.ok) { erroriQuote.push(`${sp.nome}: ${rj?.error||rj?.message||'errore'} (HTTP ${rr.status})`); serveAttesa=true; continue }
            const lista=Array.isArray(rj?.partite)?rj.partite:[]
            riepilogoLeghe.push({lega:`${sp.nome} ${giorno}`,eventi:lista.length,con1x2:0})
            lista.forEach(g=>{
              if(!g?.casa || !g?.trasferta) return
              const q=g?.quote?.esito_1x2||{}
              const h=Number(q['1']), d=Number(q.X), a=Number(q['2'])
              let giornoEv=giorno
              const t=Date.parse(g?.data)
              if(!Number.isNaN(t)) {
                if(t < adessoMs + 5*60000) return          // già iniziata
                const gl=giornoLocaleLucy(g.data)
                if(gl===dataOggi) giornoEv='oggi'; else if(gl===dataDomani) giornoEv='domani'; else return
              }
              const chiave = sp.tipo==='tennis' ? `${sp.nome}|${cognomeLucy(g.casa)}|${cognomeLucy(g.trasferta)}` : `${sp.nome}|${normTeam(g.casa)}|${normTeam(g.trasferta)}`
              if(visti.has(chiave)) return
              const righeOu=(Array.isArray(g?.quote?.over_under)?g.quote.over_under:[]).filter(x=>Number(x?.over)>1 && Number(x?.under)>1)
              let ou=null
              if(sp.tipo==='calcio') ou=righeOu.find(x=>Math.abs(Number(x.linea)-2.5)<0.01)||null
              else if(sp.tipo==='due') ou=[...righeOu].sort((x,y)=>Math.abs(x.over-x.under)-Math.abs(y.over-y.under))[0]||null   // linea principale = la più equilibrata
              const ok2 = h>1 && a>1
              const ok3 = ok2 && d>1
              if(sp.tipo==='calcio' ? !(ok3 || ou) : sp.tipo==='tennis' ? !ok2 : !(ok2 || ou)) return   // niente quote utilizzabili
              visti.add(chiave)
              extraRd.push({sp,home:g.casa,away:g.trasferta,ora:Number.isNaN(t)?null:g.data,giorno:giornoEv,h,d,a,ou,ok2,ok3})
            })
          } catch(e) { erroriQuote.push(`TheRundown ${sp.nome}: ${e?.message||'errore rete'}`); serveAttesa=true }
        }
      }
    } catch(e) { console.warn('[Lucy V42] altri sport TheRundown non disponibili:',e?.message||e) }
    const tennisRd=extraRd.filter(x=>x.sp.tipo==='tennis')
    const altriSportRd=extraRd.filter(x=>x.sp.tipo!=='tennis')

    // V41: si ferma SOLO se non c'è né calcio né tennis (prima usciva subito quando il calcio era vuoto,
    // per esempio nelle pause per le Nazionali, senza nemmeno provare il tennis).
    if (!tuttePartite.length && !extraRd.length) {
      const grezze=fixturesPerLega.reduce((s,x)=>s+x.grezze,0)
      const errTennis=[...new Set(erroriQuote)].filter(e=>/^(TheRundown )?(ATP|WTA|MLB|NFL|NHL|MLS|Liga MX|J-League|Europa League):/.test(e)||/^TheRundown (ATP|WTA|MLB|NFL|NHL|MLS|Liga MX|J-League|Europa League)/.test(e))
      throw new Error('Nessuna partita ancora da giocare per oggi e domani. '
        +'Calcio: '+(erroriFD.length ? `Football-Data ha risposto con errori: ${erroriFD.join(' · ')} (limite 10 richieste al minuto, riprova tra un minuto). `
          : grezze>0 ? `Football-Data ne elenca ${grezze} ma sono già iniziate o finite. `
          : 'nessuna nei campionati collegati (se sono in corso le pause per le Nazionali è normale). ')
        +'Altri sport TheRundown (tennis, MLB, NFL, NHL, MLS, Liga MX, J-League, Europa League): '+(errTennis.length ? `errori ${errTennis.join(' · ')}.` : 'nessuna partita con quote nelle prossime ore.'))
    }

    const candidati=[]
    eventi.forEach(ev => ev.mercati.forEach(merc => {
      const pm=(pronoxFeed?.matches||[]).find(x=>x.sport==='calcio' && teamMatchLucy(x.home,ev.home) && teamMatchLucy(x.away,ev.away))
      const pronox=segnalePronoxPerMercatoLucy(pm,merc.nome,merc.esiti)
      const inv = merc.esiti.reduce((s,[,q]) => s + (q ? 1/q : 99), 0)
      const dispersione = Math.max(...merc.esiti.map(x=>x[1])) - Math.min(...merc.esiti.map(x=>x[1]))
      // V28: se PronoX ha un segnale reale per questo mercato, l'evento deve venire PRIMA
      // degli eventi senza segnale. Il vecchio bonus -0.015 era troppo piccolo e Lucy finiva
      // per scegliere quasi sempre il dutching matematicamente piu economico ignorando PronoX.
      const prioritaPronox = pronox ? -100 : 0
      candidati.push({ ...ev, mercato:merc.nome, esiti:merc.esiti, pronox, tier:0, score:prioritaPronox + inv + dispersione*0.02 + (ev.giorno==='domani'?1000:0) })
    }))

    const pronoxCalcioOggi=(pronoxFeed?.matches||[]).filter(x=>x.sport==='calcio')
    const candidatiConPronox=candidati.filter(x=>x.pronox)
    setLucyPronoxDiag({
      feedCalcio:pronoxCalcioOggi.length,
      matchMercati:candidatiConPronox.length,
      eventiQuote:eventi.length,
      feedErrore:pronoxFeed?.errore||'',
      tennisRd:tennisRd.length,
      altriSport:altriSportRd.length,
      // Championship, Eredivisie e Brasile non esistono nel catalogo TheRundown del tuo account: non è un guasto, niente avviso
      erroriQuote:[...new Set(erroriQuote)].filter(e=>!/^(Championship|Eredivisie|Brazil):/.test(e)),
      picks:pronoxCalcioOggi.map(x=>`${x.home} - ${x.away}`),
      matched:[...new Set(candidatiConPronox.map(x=>`${x.home} - ${x.away} · ${x.mercato}`))]
    })
    console.info('[Lucy V28] PronoX server feed', {
      data:dataOggi,
      pronoxCalcio:pronoxCalcioOggi.length,
      mercatiAbbinati:candidatiConPronox.length,
      picks:pronoxCalcioOggi.map(x=>`${x.home} - ${x.away}`)
    })

    // Tennis: PronoX esporta già giocatori, probabilità e quote del suo feed tennis.
    // Finché non scopriamo dinamicamente gli ID ATP/WTA TheRundown, Lucy usa queste quote
    // SOLO quando PronoX le ha realmente disponibili: nessuna quota viene inventata.
    // V42: candidati dagli altri sport TheRundown (tennis con pronostico PronoX abbinato per cognomi, se c'è)
    const tennisChiaviRd=new Set(tennisRd.map(t=>`${cognomeLucy(t.home)}|${cognomeLucy(t.away)}`))
    extraRd.forEach(ev=>{
      const sp=ev.sp
      const lega=`${sp.icona} ${sp.nome}`
      // V44 — PRECEDENZA: 0 = calcio vero (leghe principali, Champions, Europa League), 1 = MLS/Liga MX/J-League,
      // 2 = tennis, 3 = MLB/NFL/NHL. Dentro ogni fascia prima oggi poi domani, poi il dutching più economico.
      const tier=({'Europa League':0,MLS:1,'Liga MX':1,'J-League':1,ATP:2,WTA:2,MLB:3,NFL:3,NHL:3})[sp.nome] ?? 3
      const aggiungi=(merc,esiti,pronox=null)=>{
        const inv=esiti.reduce((z,[,q])=>z+1/q,0)
        const qs=esiti.map(x=>x[1])
        candidati.push({lega,home:ev.home,away:ev.away,ora:ev.ora,giorno:ev.giorno,mercato:merc,esiti,pronox,tier,_provider:`TheRundown ${sp.nome}`,
          score:tier*10000+(pronox?-100:0)+inv+(Math.max(...qs)-Math.min(...qs))*0.02+(ev.giorno==='domani'?1000:0)})
      }
      if(sp.tipo==='tennis') {
        const merc='Tennis Vincente'
        const esiti=[[ev.home,ev.h],[ev.away,ev.a]]
        const pmT=(pronoxFeed?.matches||[]).find(x=>x.sport==='tennis' && (
          (cognomeLucy(x.home)===cognomeLucy(ev.home) && cognomeLucy(x.away)===cognomeLucy(ev.away)) ||
          (cognomeLucy(x.home)===cognomeLucy(ev.away) && cognomeLucy(x.away)===cognomeLucy(ev.home))))
        let pronox=null
        const sigT=(pmT?.signals||[]).find(s=>/ vince$/i.test(s.label||''))
        if(sigT) {
          // si rimappa il favorito PronoX sul nome usato da TheRundown
          const cogFav=cognomeLucy(String(sigT.label).replace(/\s+vince$/i,''))
          const nomeRd=cognomeLucy(ev.home)===cogFav ? ev.home : (cognomeLucy(ev.away)===cogFav ? ev.away : null)
          if(nomeRd) pronox=segnalePronoxPerMercatoLucy({sport:'tennis',signals:[{type:'TENNIS_ML',label:`${nomeRd} vince`,prob:sigT.prob}]},merc,esiti)
        }
        aggiungi(merc,esiti,pronox)
      } else if(sp.tipo==='due') {
        if(ev.ok2) aggiungi('Vincente',[[ev.home,ev.h],[ev.away,ev.a]])
        if(ev.ou) aggiungi(`Over/Under ${ev.ou.linea}`,[[`Over ${ev.ou.linea}`,Number(ev.ou.over)],[`Under ${ev.ou.linea}`,Number(ev.ou.under)]])
      } else {
        if(ev.ok3) aggiungi('1X2',[['1',ev.h],['X',ev.d],['2',ev.a]])
        if(ev.ou) aggiungi('Over/Under 2.5',[['Over 2.5',Number(ev.ou.over)],['Under 2.5',Number(ev.ou.under)]])
      }
    })
    ;(lucySoloConti ? [] : (pronoxFeed?.matches||[])).filter(x=>x.sport==='tennis' && x.tennisOdds?.a && x.tennisOdds?.b)   // 14/10/2026: in modalità solo conti niente partite dal feed PronoX
      .filter(tm=>!tennisChiaviRd.has(`${cognomeLucy(tm.home)}|${cognomeLucy(tm.away)}`) && !tennisChiaviRd.has(`${cognomeLucy(tm.away)}|${cognomeLucy(tm.home)}`))
      .forEach(tm=>{
      const merc='Tennis Vincente'
      const esiti=[[tm.home,Number(tm.tennisOdds.a)],[tm.away,Number(tm.tennisOdds.b)]].filter(x=>x[1]>1)
      const pronox=segnalePronoxPerMercatoLucy(tm,merc,esiti)
      if(esiti.length!==2) return
      const inv=esiti.reduce((z,[,q])=>z+1/q,0)
      candidati.push({lega:tm.league||'Tennis',home:tm.home,away:tm.away,ora:tm.time,giorno:tm.giorno||'oggi',mercato:merc,esiti,pronox,tier:2,_provider:'PronoX Tennis',score:20000+inv-(pronox?0.015:0)+(tm.giorno==='domani'?1000:0)})
    })
    // 03/10/2026 — REGOLA DI SERGIO: MAI BET SOTTO QUOTA 1,40 (base, coperture, extra, spot, mantenimento).
    // In un incrocio si gioca OGNI esito del mercato, quindi una partita entra solo se TUTTI i suoi esiti
    // sono quotati almeno 1,40. Così spariscono anche le partite sbilanciate (es. Alcaraz 1,04 – Arnaldi 11),
    // dove la copertura dello sfavorito sarebbe impossibile e l'incrocio diventerebbe una scommessa secca.
    const LUCY_QUOTA_MIN_ASSOLUTA = 1.40
    for (let i = candidati.length - 1; i >= 0; i--) {
      const qs = (candidati[i].esiti || []).map(([, q]) => Number(q)).filter(q => q > 1)
      if (qs.length && Math.min(...qs) < LUCY_QUOTA_MIN_ASSOLUTA) candidati.splice(i, 1)
    }
    candidati.sort((a,b)=>a.score-b.score)

    // Ogni conto genera N "slot bet". Quindi Lottomatica 100€ su 3/4 bet compare su 4 partite diverse.
    // Le conferme della giornata diventano memoria operativa:
    // al secondo calcolo Lucy considera già eseguite quantità e numero di bet.
    // 24/10/2026 (Sergio): anche una bet di RECUPERO registrata a mano (Registro manuale) vale come fatta oggi su quel conto
    const giaFatte = confermateOggiLucy().filter(x=>!x.recupero && (x.tipo==='profilazione' || x.tipo==='extra' || x.tipo==='mantenimento' || x.tipo==='recupero' || (x.manualeProf && x.tipoConto==='recupero')))
    sportItems.forEach(item=>{
      const fatteConto=giaFatte.filter(x=>x.bookId===item.book.id)
      const nFatte=fatteConto.filter(x=>x.tipo==='profilazione' || (item.tipoConto==='mantenimento' && x.tipo==='mantenimento') || (item.tipoConto==='recupero' && (x.tipo==='recupero' || (x.manualeProf && x.tipoConto==='recupero')))).length
      const euroFatti=fatteConto.reduce((s,x)=>s+Number(x.stake||0),0)
      // 27/09/2026: se oggi il conto è stato profilato a mano (registro manuale), la giornata è coperta
      if (giornoCopertoManuale(item.book.id, lucyOggi()) && item.tipoConto!=='recupero') { item.betGiaFatte=item.betRichieste; item.betRichiesteResidue=0; item.budgetResiduo=0; item.stakeVariabili=[]; item.euroGiaFatti=euroFatti; return }
      item.betGiaFatte=nFatte
      item.euroGiaFatti=euroFatti
      item.betRichiesteResidue=Math.max(0,item.betRichieste-nFatte)
      item.budgetResiduo=Math.max(0,item.budgetTotale-euroFatti)
      if(item.betRichiesteResidue>0){
        item.stakeVariabili=distribuisciStakeVariabili(item.book,item.betRichiesteResidue,item.budgetResiduo)
      } else item.stakeVariabili=[]
    })

    const slot = []
    sportItems.forEach(item => {
      for (let i=0; i<item.betRichiesteResidue; i++) {
        slot.push({ ...item, betNumero:item.betGiaFatte+i+1, importoIndicativo:item.stakeVariabili[i] })
      }
    })

    // 10/10/2026 — ROTAZIONE MANTENIMENTO: al massimo `lucyIncrociMantMax` incroci al giorno con i conti di mantenimento,
    // scegliendo quelli con la scadenza più vecchia (= fermi da più tempo). Le partite già confermate oggi contano.
    const eMantBase = s => s.tipoConto==='mantenimento' && !s.recupero
    const partiteMantFatte = new Set(giaFatte.filter(x=>x.tipo==='mantenimento' && !x.recupero).map(x=>x.partita)).size
    const idsMantScartate = new Set()  // conti di mantenimento dovuti oggi ma fuori dal tetto: restano disponibili come copertura
    let incrociMantResidui = Math.max(0, Number(lucyIncrociMantMax) - partiteMantFatte)
    const prossimaDi = new Map()
    slot.forEach(s => { if(eMantBase(s) && !prossimaDi.has(s.book.id)) prossimaDi.set(s.book.id, prossimaMantLucy(s.book)) })
    {
      const ordinati = slot.filter(eMantBase).sort((a,b)=>String(prossimaDi.get(a.book.id)).localeCompare(String(prossimaDi.get(b.book.id))))
      let k = 0
      for (let i=0;i<slot.length;i++) if(eMantBase(slot[i])) slot[i] = ordinati[k++]
      // niente mantenimento oltre il tetto: servono al più 3 conti base per incrocio
      const tenuti = new Set(ordinati.slice(0, incrociMantResidui * 3))
      for (let i=slot.length-1;i>=0;i--) if(eMantBase(slot[i]) && !tenuti.has(slot[i])) { idsMantScartate.add(slot[i].book.id); slot.splice(i,1) }
    }
    const chiudiMantSeTetto = (gruppoFatto) => {
      if(!gruppoFatto.some(eMantBase)) return
      incrociMantResidui = Math.max(0, incrociMantResidui - 1)
      if(incrociMantResidui === 0) for (let i=slot.length-1;i>=0;i--) if(eMantBase(slot[i])) { idsMantScartate.add(slot[i].book.id); slot.splice(i,1) }
    }

    // V33: 1) salva le bet di profilazione attese oggi; 2) riprende quelle arretrate dei giorni scorsi.
    // Se la tabella non esiste o Supabase non risponde Lucy va avanti senza recuperi.
    let recuperi=[]
    try {
      const attese=slot.filter(s=>!s.recupero && s.tipoConto!=='mantenimento' && s.tipoConto!=='recupero').map(s=>({
        key:`${dataOggi}|${s.book.id}|${s.betNumero}`, data:dataOggi, book_id:String(s.book.id),
        bet_numero:s.betNumero, bet_richieste:s.betRichieste||null, stake:Number(s.importoIndicativo||0),
        budget_totale:Number(s.budgetTotale||0), azione:s.azione||'', rec:{book:s.book.nome,intestatario:s.book.intestatario}
      }))
      // V34: PREPARA INCROCI non scrive nulla su Supabase. Le bet attese restano in un'istantanea locale e vanno
      // sul database solo quando confermi almeno una bet oggi: le prove senza conferme non lasciano tracce.
      try { localStorage.setItem('profittracker_lucy_attese_oggi',JSON.stringify({data:dataOggi,righe:attese,salvato:false})) } catch {}
      if(lucyConfermate.some(x=>x?.data===dataOggi && x.tipo!=='manuale')) await salvaAtteseOggiLucy()
      const { data:righeAttese, error:errR } = await supabase.from('lucy_bet_attese')
        .select('key,data,book_id,bet_numero,bet_richieste,stake,budget_totale,azione')
        .gte('data',aggiungiGiorniLucy(dataOggi,-LUCY_RECUPERO_MAX_GG)).lt('data',dataOggi)
      if(errR) throw errR
      recuperi=calcolaRecuperiLucy(righeAttese,dataOggi)
    } catch(e) {
      console.warn('[Lucy V33] recuperi non disponibili:',e?.message||e)
    }
    setLucyRecuperi(recuperi.map(r=>({book:r.book.nome,intestatario:r.book.intestatario,dataOrigine:r.dataOrigine,stake:r.stake})))
    // 27/09/2026: le arretrate vanno IN FONDO (prima quelle del giorno), così non bloccano il giro normale
    slot.push(...recuperi.map(r=>({
      book:r.book, azione:r.azione||'Recupero', betRichieste:r.betRichieste, betNumero:r.betNumero,
      budgetBase:r.budgetTotale, budgetTotale:r.budgetTotale, stakeVariabili:[r.stake], importoIndicativo:r.stake,
      quotaMin:getQuotaMinSport(r.book,r.azione||''), tipoConto:'profilazione',
      recupero:true, recuperoKey:r.key, dataOrigine:r.dataOrigine
    })))

    // Filler: conti in Mantenimento. Priorità a quelli già in agenda oggi.
    const idsMantOggi = new Set(
      agendaItems.filter(x => String(x.agenda?.tipo || '').toLowerCase().includes('manten')).map(x => x.book.id)
    )
    const idsProfilazioneOggiLucy = new Set(sportItems.filter(x=>!idsMantScartate.has(x.book.id)).map(x=>x.book.id))
    // V29: rotazione. Ultimo uso di ogni conto = ultima bet di mantenimento CONFERMATA in Lucy.
    // Un conto usato meno di LUCY_MANT_RIPOSO_GG giorni fa non viene riproposto; tra i disponibili
    // passano prima quelli in agenda oggi, poi quelli fermi da più tempo. I dormienti non entrano mai
    // (il pool contiene solo conti con livello mantenimento).
    const ultimoUsoMantLucy = new Map()
    lucyConfermate.forEach(x=>{
      const cur=ultimoUsoMantLucy.get(x.bookId)||''
      if(String(x.data)>cur) ultimoUsoMantLucy.set(x.bookId,String(x.data))
    })
    const giorniDaUsoMant = b => {
      const d=ultimoUsoMantLucy.get(b.id)
      return d ? Math.floor((new Date(dataOggi)-new Date(d))/86400000) : 9999
    }
    const poolMantenimento = books
      .filter(b => b.profilo_livello && String(b.profilo_livello).startsWith('mantenimento'))
      .filter(b => !bookInRecuperoLimitato(b))         // 06/10/2026: i conti limitati sono in recupero, non fanno da copertura di mantenimento
      .filter(b => b.profilo_livello !== 'dormiente')
      .filter(b => !lucyMaiSport(b))                   // V45: i solo-casinò non fanno mai sport, nemmeno come copertura
      .filter(b => !idsProfilazioneOggiLucy.has(b.id)) // mai PROF + MANT sullo stesso conto nello stesso giorno
      .filter(b => !decisiOggiLucy.has(String(b.id)))
      .filter(b => giorniDaUsoMant(b) > 0)             // già usato oggi: mai due volte
      .filter(b => idsMantOggi.has(b.id) || giorniDaUsoMant(b) >= regolaMant(b).riposo_giorni) // riposo del suo bookmaker
      .filter(b => regolaMant(b).gioco !== 'casino')   // regola "sempre casinò": niente coperture sport
      // 10/10/2026: per la copertura prima i conti di mantenimento con la scadenza più vecchia (ruotano tutti), non a caso
      .sort((a,b) => (Number(idsMantOggi.has(b.id)) - Number(idsMantOggi.has(a.id))) || String(prossimaMantLucy(a)).localeCompare(String(prossimaMantLucy(b))) || (giorniDaUsoMant(b) - giorniDaUsoMant(a)))
    const usoMant = new Set()
    const usatiMantOggiLucy = new Set() // un conto di mantenimento = una sola bet al giorno
    // 02/10/2026 — se non c'è un conto di mantenimento libero, la copertura la fa un conto IN RECUPERO
    // (solo limitati bonus: possono scommettere normalmente). Mai i conti che oggi hanno già bet base.
    const idsBaseOggiLucy = new Set(sportItems.map(x => x.book.id))
    const poolRecuperoCopertura = contiInRecupero(books, recuperiConti, getRecuperoProtocollo)
      .filter(it => it.tipo !== 'sport' && it.proto?.disponibile)
      .map(it => it.book)
      .filter((b, i, arr) => arr.findIndex(x => x.id === b.id) === i)
      .filter(b => !b.sport_bloccato && !lucyMaiSport(b) && !limitazioniDaNota(b.note).includes('sport')) // limitati anche sport: non reggono una copertura. I DORMIENTI limitati SÌ: muoverli fa parte del recupero
      .filter(b => !/bet365|betfair|admiral/i.test(String(b.nome || '')))
      .filter(b => !idsBaseOggiLucy.has(b.id))
      .filter(b => !decisiOggiLucy.has(String(b.id)))

    const proposte=[]
    const eventiUsatiPerBook = new Map()
    // V22: stesso BOOKMAKER + stessa PARTITA = un solo esito, anche con intestatari diversi.
    // Esempio: se Bwin è già su 1 in Bournemouth-Liverpool, nessun altro Bwin può andare su X/2.
    const esitoPerBookmakerEvento = new Map()
    const bookNomeKeyLucy = b => String(b?.nome || b?.bookmaker || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'')
    // Totale Sport già assegnato oggi per singolo conto: impedisce che gli EXTRA
    // si accumulino su Federico/Michela/etc. attraverso più incroci.
    const totaleSportPerBook = new Map()
    confermateOggiLucy().forEach(x=>totaleSportPerBook.set(x.bookId,(totaleSportPerBook.get(x.bookId)||0)+Number(x.stake||0)))
    const budgetTargetPerBook = new Map(sportItems.map(x=>[x.book.id,x.budgetTotale]))
    let giro = 0
    // 10/10/2026: due passate. 1) incroci di MANTENIMENTO (solo conti di mantenimento, tetto giornaliero);
    // 2) profilazione / recupero come da protocollo, in una sezione a parte (esiste solo se oggi ci sono bet sport di profilazione).
    let classe = 'mant'

    while (true) {
      if (!(slot.some(s=>(classe==='mant')===!!eMantBase(s)) && proposte.length < 20 && giro < candidati.length * 4)) {
        if (classe==='mant') { classe='altro'; giro=0; continue }
        break
      }
      const c = candidati[giro % candidati.length]
      giro++
      const nEsiti = c.esiti.length

      // Costruisce un gruppo: REGOLA ASSOLUTA = un solo esito per conto sulla stessa partita.
      // Quindi lo stesso book+intestatario non può mai comparire due volte nello stesso incrocio/evento.
      const gruppo = []
      const contiNelGruppo = new Set()
      const eventoKey = `${c.home}|${c.away}`
      for (let i=0; i<slot.length && gruppo.length<nEsiti; i++) {
        const s = slot[i]
        if ((classe==='mant') !== !!eMantBase(s)) continue
        const key = s.book.id
        const gia = eventiUsatiPerBook.get(key) || new Set()
        if (gia.has(eventoKey)) continue
        if (contiNelGruppo.has(key)) continue
        // V28: distribuzione. Nello stesso incrocio preferiamo un solo conto per bookmaker.
        // Evita concentrazioni tipo due Bwin sulla stessa partita quando esistono alternative.
        const bookmakerKey = bookNomeKeyLucy(s.book)
        if (gruppo.some(g => bookNomeKeyLucy(g.book) === bookmakerKey)) continue

        // Deve esistere almeno un esito che rispetta la quota minima del protocollo.
        if (!c.esiti.some(([,q]) => q >= s.quotaMin)) continue
        gruppo.push(s)
        contiNelGruppo.add(key)
      }
      if (gruppo.length < nEsiti) continue

      // Rimuove dal pool gli slot scelti.
      gruppo.forEach(g => {
        const idx = slot.indexOf(g)
        if (idx >= 0) slot.splice(idx,1)
      })

      // V30: senza segnale PronoX, esiti assegnati a costo minimo invece che a rotazione.
      let scelteOttime = null
      if(!c.pronox?.preferito) {
        const opzioniGruppo = gruppo.map(x=>{
          const esitoGia = esitoPerBookmakerEvento.get(`${bookNomeKeyLucy(x.book)}|${eventoKey}`)
          let comp = c.esiti.filter(([,q]) => q >= x.quotaMin)
          if(esitoGia) comp = comp.filter(([esito])=>esito===esitoGia)
          return comp
        })
        scelteOttime = assegnaEsitiCostoMinimoLucy(gruppo.map(x=>Number(x.importoIndicativo||0)), opzioniGruppo)
      }
      const assegnazioni = gruppo.map((x,i) => {
        const eventoKey = `${c.home}|${c.away}`
        const bookmakerEventoKey = `${bookNomeKeyLucy(x.book)}|${eventoKey}`
        const esitoGiaBookmaker = esitoPerBookmakerEvento.get(bookmakerEventoKey)
        let compatibili = c.esiti.filter(([,q]) => q >= x.quotaMin)
        // Se lo stesso bookmaker è già presente sull'evento, può usare SOLO lo stesso esito.
        if(esitoGiaBookmaker) compatibili = compatibili.filter(([esito])=>esito===esitoGiaBookmaker)
        if(!compatibili.length) return null
        // V28: se PronoX esiste, le puntate base vengono orientate sul pronostico.
        // La copertura viene poi costruita sull'esito opposto: ridurla lascia quindi
        // esposizione NELLA direzione indicata da PronoX (non contro il pronostico).
        let scelta
        if (c.pronox?.preferito) {
          scelta = compatibili.find(([esito]) => esito === c.pronox.preferito) || compatibili[i % compatibili.length]
        } else {
          scelta = (scelteOttime?.[i] && compatibili.find(([esito])=>esito===scelteOttime[i][0])) || compatibili[i % compatibili.length]
        }
        esitoPerBookmakerEvento.set(bookmakerEventoKey, scelta[0])
        if (!eventiUsatiPerBook.has(x.book.id)) eventiUsatiPerBook.set(x.book.id, new Set())
        eventiUsatiPerBook.get(x.book.id).add(eventoKey)
        return { ...x, esito:scelta[0], quota:scelta[1], stake:x.importoIndicativo }
      }).filter(Boolean)
      if(assegnazioni.length < nEsiti) {
        // Non forziamo mai un incrocio che richiederebbe un esito opposto sullo stesso bookmaker.
        gruppo.forEach(g=>slot.push(g))
        continue
      }
      assegnazioni.forEach(a=>{
        totaleSportPerBook.set(a.book.id,(totaleSportPerBook.get(a.book.id)||0)+Number(a.stake||0))
      })

      // INTEGRAZIONE PROGRESSIVA:
      // 1) il mantenimento copre il residuo a blocchi da max 10€ (es. 27 = 10+10+7);
      // 2) fino a 30€ Lucy può usare più conti di mantenimento;
      // 3) oltre 30€ NON crea una lunga catena: assegna il residuo come puntata EXTRA
      //    a un conto già in Profilazione, anche se così supera il target giornaliero.
      const ritorniBase = c.esiti.map(([esito,quota]) => ({
        esito, quota,
        ritorno: assegnazioni.filter(a=>a.esito===esito).reduce((s,a)=>s+a.stake*a.quota,0)
      }))
      const targetRitorno = Math.max(...ritorniBase.map(r=>r.ritorno))
      const integrazioni=[]
      const extraProfilazione=[]
      const coperturaMancante=[] // 02/10/2026: esiti che andavano coperti ma nessun conto era libero
      const contiProfilo = new Set(assegnazioni.map(a=>a.book.id))

      ritorniBase.forEach(r=>{
        let necessario=Math.max(0,(targetRitorno-r.ritorno)/r.quota)
        const necessario100=necessario
        // PronoX riduce solo la copertura dell'esito contrario. Lucy conserva SEMPRE
        // anche l'importo neutro 100%, mostrato accanto all'importo suggerito.
        if(c.pronox?.preferito && r.esito!==c.pronox.preferito) necessario*=Number(c.pronox.protezione||1)
        const necessarioSuggerito=necessario
        if(necessario < 2) return

        if(necessario <= LUCY_MANT_MAX_TOT){
          // V29: puntate intere tra 5 e 30 €, il minor numero di conti possibile.
          // Esempio 83€ -> 28 + 28 + 27 su tre conti di mantenimento distinti.
          let pianoMant
          const adj = bilanciaCoperturaMinimaLucy(assegnazioni, r.esito, necessario, r.quota, targetRitorno)
          if (adj) {
            // V56: copertura minima da 5€ senza sovra-coprire: la differenza si toglie dalla bet base
            if (adj.base.stakeOriginale == null) adj.base.stakeOriginale = adj.base.stake
            adj.base.stake = adj.nuovaStake
            totaleSportPerBook.set(adj.base.book.id, Math.max(0,(totaleSportPerBook.get(adj.base.book.id)||0) - adj.shift))
            pianoMant = [LUCY_MANT_MIN]
          } else {
            pianoMant = pianoStakeMantenimentoLucy(necessario)
          }
          for(const stakeMant of pianoMant){
            const libero=b=>{
              const k=`${b.id}|${c.home}|${c.away}`
              const bk=`${bookNomeKeyLucy(b)}|${c.home}|${c.away}`
              const esitoGia=esitoPerBookmakerEvento.get(bk)
              return !contiProfilo.has(b.id) && !usoMant.has(k) && !usatiMantOggiLucy.has(b.id) && (!esitoGia || esitoGia===r.esito)
            }
            let candidato=poolMantenimento.find(libero)
            const daRecupero=!candidato
            if(!candidato) candidato=poolRecuperoCopertura.find(libero)
            if(!candidato) break
            integrazioni.push({
              book:candidato,esito:r.esito,quota:r.quota,stake:stakeMant,
              coperturaSuggeritaTotale:necessarioSuggerito,copertura100Totale:necessario100,
              giaInAgenda:idsMantOggi.has(candidato.id),daRecupero
            })
            usoMant.add(`${candidato.id}|${c.home}|${c.away}`)
            usatiMantOggiLucy.add(candidato.id)
            esitoPerBookmakerEvento.set(`${bookNomeKeyLucy(candidato)}|${c.home}|${c.away}`, r.esito)
          }
        } else {
          // Buco > LUCY_MANT_MAX_TOT: una sola puntata extra di Profilazione, invece di una lunga catena di mantenimenti.
          // Deve essere un conto di profilazione che NON è già stato usato su questa partita,
          // così resta valida la regola "un conto = un solo esito per evento".
          const candidatiExtra = sportItems
            .map(x=>x.book)
            .filter((b,i,arr)=>arr.findIndex(z=>z.id===b.id)===i)
            .filter(b=>!contiProfilo.has(b.id))
            .filter(b=>{
              const esitoGia=esitoPerBookmakerEvento.get(`${bookNomeKeyLucy(b)}|${c.home}|${c.away}`)
              return !esitoGia || esitoGia===r.esito
            })
            .map(b=>{
              const target=budgetTargetPerBook.get(b.id)||getBudgetSportTotale(b,'')
              const cap=getCapSportGiornaliero(b,target)
              const usato=totaleSportPerBook.get(b.id)||0
              return {book:b,target,cap,usato,disponibile:Math.max(0,cap-usato)}
            })
            .filter(x=>x.disponibile>=2)
            // Prima il conto che può assorbire l'extra senza avvicinarsi troppo al cap.
            .sort((a,b)=>b.disponibile-a.disponibile)

          const scelto=candidatiExtra[0]
          if(scelto){
            const stakeExtra=Math.min(Math.round(necessario*100)/100,Math.floor(scelto.disponibile*100)/100)
            if(stakeExtra>=2){
              extraProfilazione.push({
                book:scelto.book,esito:r.esito,quota:r.quota,
                stake:stakeExtra,extra:true,
                coperturaSuggeritaTotale:necessarioSuggerito,copertura100Totale:necessario100,
                totalePrima:scelto.usato,capGiornaliero:scelto.cap
              })
              totaleSportPerBook.set(scelto.book.id,scelto.usato+stakeExtra)
              esitoPerBookmakerEvento.set(`${bookNomeKeyLucy(scelto.book)}|${c.home}|${c.away}`, r.esito)
              contiProfilo.add(scelto.book.id)
            }
          }
        }
      })

      ritorniBase.forEach(r=>{
        let necessario=Math.max(0,(targetRitorno-r.ritorno)/r.quota)
        if(c.pronox?.preferito && r.esito!==c.pronox.preferito) necessario*=Number(c.pronox.protezione||1)
        if(necessario < 2) return
        const piazzato=[...integrazioni,...extraProfilazione].filter(a=>a.esito===r.esito).reduce((s,a)=>s+Number(a.stake||0),0)
        // 03/10/2026: avviso anche quando la copertura c'è ma è troppo piccola (sotto l'80% del necessario)
        if(piazzato < necessario*0.8) coperturaMancante.push({esito:r.esito,quota:r.quota,importo:Math.round((necessario-piazzato)*100)/100,parziale:piazzato>=2})
      })
      const giocato=assegnazioni.reduce((s,a)=>s+a.stake,0)+integrazioni.reduce((s,a)=>s+a.stake,0)+extraProfilazione.reduce((s,a)=>s+a.stake,0)
      const scenari=c.esiti.map(([esito])=>{
        const vp=assegnazioni.filter(a=>a.esito===esito).reduce((s,a)=>s+a.stake*a.quota,0)
        const vm=integrazioni.filter(a=>a.esito===esito).reduce((s,a)=>s+a.stake*a.quota,0)
        const vx=extraProfilazione.filter(a=>a.esito===esito).reduce((s,a)=>s+a.stake*a.quota,0)
        return {esito,netto:vp+vm+vx-giocato}
      })

      proposte.push({ ...c, orario:(c.giorno==='domani'?'dom ':'')+getOrarioPartitaLucy(c), assegnazioni, integrazioni, extraProfilazione, scenari, coperturaMancante, sezione:classe })
      chiudiMantSeTetto(gruppo)
    }

    // Applica il budget massimo di COSTO della giornata.
    // Lucy tiene gli incroci migliori finché il peggior P/L cumulativo resta nel tetto scelto.
    const ordinate=[...proposte].sort((a,b)=>((a.tier||0)-(b.tier||0)) || (costoPeggioreIncrocioLucy(a)-costoPeggioreIncrocioLucy(b)))
    const accettate=[], rinviate=[]
    let costoUsato=0
    ordinate.forEach(p=>{
      const costo=costoPeggioreIncrocioLucy(p)
      // il tetto di costo vale per il mantenimento; la profilazione segue il protocollo e non viene rinviata
      if(p.sezione==='altro' || costoUsato+costo <= Number(lucyCostoMax||0)+0.001){
        accettate.push(p); if(p.sezione!=='altro') costoUsato+=costo
      } else rinviate.push({...p,costoStimato:costo})
    })

    // V38 — MODALITÀ MANUALE: partite senza quote (oggi e domani). Le bet base restano quelle di protocollo
    // (importo noto); le quote e le coperture le inserisci tu nella tabella e le coperture si calcolano da sole.
    // Ogni partita è usata con Over/Under 2.5 (2 esiti) e poi con 1X2 (3 esiti). Prima oggi, poi domani.
    const manProposte=[]
    if(slot.length && senzaQuote.length) {
      const partiteMan=[...senzaQuote].sort((x,y)=>new Date(x.ora)-new Date(y.ora))
      const defEsiti={'Over/Under 2.5':[['Over 2.5',null],['Under 2.5',null]],'1X2':[['1',null],['X',null],['2',null]]}
      const manCand=['Over/Under 2.5','1X2'].flatMap(m=>['oggi','domani'].flatMap(g=>
        partiteMan.filter(e=>e.giorno===g).map(ev=>({...ev,mercato:m,esiti:defEsiti[m]}))))
      let gm=0
      while(slot.length && manProposte.length<(lucySoloConti?incrociResidui:LUCY_MANUALI_MAX) && gm<manCand.length) {
        const c=manCand[gm]; gm++
        const nEsiti=c.esiti.length
        const eventoKey=`${c.home}|${c.away}`
        const gruppo=[]; const contiNelGruppo=new Set()
        for(let i=0;i<slot.length && gruppo.length<nEsiti;i++){
          const s=slot[i]; const key=s.book.id
          if(gruppo.length && !!eMantBase(s)!==!!eMantBase(gruppo[0])) continue   // mai mantenimento e profilazione nello stesso incrocio
          const gia=eventiUsatiPerBook.get(key)||new Set()
          if(gia.has(eventoKey)) continue
          if(contiNelGruppo.has(key)) continue
          const bk=bookNomeKeyLucy(s.book)
          if(gruppo.some(g=>bookNomeKeyLucy(g.book)===bk)) continue
          if(esitoPerBookmakerEvento.has(`${bk}|${eventoKey}`)) continue
          gruppo.push(s); contiNelGruppo.add(key)
        }
        if(gruppo.length<(lucySoloConti?1:nEsiti)) continue   // 14/10/2026: in modalità solo conti basta 1 conto base; le coperture le mettono i conti di mantenimento
        gruppo.forEach(g=>{ const idx=slot.indexOf(g); if(idx>=0) slot.splice(idx,1) })
        chiudiMantSeTetto(gruppo)

        const pm=(pronoxFeed?.matches||[]).find(x=>x.sport==='calcio' && teamMatchLucy(x.home,c.home) && teamMatchLucy(x.away,c.away))
        const pref=preferitoPronoxManualeLucy(pm,c.mercato)
        const nomiEsiti=c.esiti.map(([e])=>e)
        const ordineEsiti=pref ? [pref,...nomiEsiti.filter(e=>e!==pref)] : nomiEsiti
        // la puntata più grossa va sull'esito preferito (o sul primo): riduce le coperture necessarie
        const perStake=[...gruppo].sort((x,y)=>Number(y.importoIndicativo||0)-Number(x.importoIndicativo||0))
        const assegnazioni=perStake.map((x,i)=>{
          const esito=ordineEsiti[i]
          esitoPerBookmakerEvento.set(`${bookNomeKeyLucy(x.book)}|${eventoKey}`,esito)
          if(!eventiUsatiPerBook.has(x.book.id)) eventiUsatiPerBook.set(x.book.id,new Set())
          eventiUsatiPerBook.get(x.book.id).add(eventoKey)
          totaleSportPerBook.set(x.book.id,(totaleSportPerBook.get(x.book.id)||0)+Number(x.importoIndicativo||0))
          return {...x,esito,quota:null,stake:x.importoIndicativo,rid:`B|${x.book.id}`}
        })

        // "Ancora" = esito con il ritorno massimo (puntata × quota): non richiede un conto di copertura.
        // Le quote reali non ci sono ancora: si usano quote tipiche (favorito ~1.6, pareggio ~3.8, sfavorito ~5.5;
        // senza pronostico 2.2 / 3.4 / 3.6; Over/Under ~1.9). Se dopo l'inserimento risulta sbagliata la tabella avvisa.
        const quoteTipiche = c.mercato==='Over/Under 2.5'
          ? {'Over 2.5':1.9,'Under 2.5':1.9}
          : (pref ? {[pref]:1.6,X:3.8,[pref==='1'?'2':'1']:5.5} : {'1':2.2,X:3.4,'2':3.6})
        const ancora = assegnazioni.reduce((best,a)=>{
          const r=Number(a.stake||0)*(quoteTipiche[a.esito]||2)
          return (!best || r>best.r) ? {esito:a.esito,r} : best
        },null)?.esito
        const contiProfilo=new Set(assegnazioni.map(a=>a.book.id))
        const integrazioni=[]
        nomiEsiti.filter(e=>e!==ancora).forEach(esito=>{
          const cand=poolMantenimento.find(b=>{
            const bk=bookNomeKeyLucy(b)
            return !contiProfilo.has(b.id) && !usoMant.has(`${b.id}|${c.home}|${c.away}`) && !usatiMantOggiLucy.has(b.id) && !esitoPerBookmakerEvento.has(`${bk}|${eventoKey}`)
          })
          if(!cand) return
          integrazioni.push({book:cand,esito,quota:null,stake:null,rid:`C|${cand.id}`,giaInAgenda:idsMantOggi.has(cand.id)})
          usoMant.add(`${cand.id}|${c.home}|${c.away}`)
          usatiMantOggiLucy.add(cand.id)
          contiProfilo.add(cand.id)
          esitoPerBookmakerEvento.set(`${bookNomeKeyLucy(cand)}|${eventoKey}`,esito)
        })
        manProposte.push({...c,orario:(c.giorno==='domani'?'dom ':'')+getOrarioPartitaLucy(c),assegnazioni,integrazioni,extraProfilazione:[],scenari:[],manuale:true,sezione:gruppo.some(eMantBase)?'mant':'altro',pronoxManuale:pref||null,ancora})
      }
    }

    const nonCollocate=[
      ...slot.map(s => ({
        book:s.book, betNumero:s.betNumero, betRichieste:s.betRichieste,
        stake:s.importoIndicativo, budgetTotale:s.budgetTotale, motivo:'nessuna partita compatibile',
        tipoConto:s.tipoConto, spot:s.spot
      })),
      ...rinviate.flatMap(p => (p.assegnazioni||[]).map(a => ({
        book:a.book, betNumero:a.betNumero, betRichieste:a.betRichieste,
        stake:a.stake, budgetTotale:a.budgetTotale, motivo:'rinviata per budget costo',
        tipoConto:a.tipoConto, spot:a.spot
      })))
    ]
    setLucySportNonCollocate(nonCollocate)
    setLucyRinviate(rinviate)

    let msgErr=''
    if (nonCollocate.length || rinviate.length) {
      msgErr=`Lucy resta entro il costo massimo di ${Number(lucyCostoMax).toFixed(0)}€. ${rinviate.length} incroci rinviati; ${nonCollocate.length} bet restano da completare. Le bet già confermate oggi non vengono riproposte.`
    }
    const msgManuale=manProposte.length && lucySoloConti
      ? `Lucy ti dice i conti di ${manProposte.length} incroci (massimo ${LUCY_SOLO_CONTI_MAX} al giorno): per ognuno trovi i conti da usare e l'importo della prima bet. La partita la scegli tu dal matcher e il conto di copertura lo usi per l'altra gamba.`
      : manProposte.length
      ? `${manProposte.length} incroci in MODALITÀ MANUALE (partite senza quote): nella tabella inserisci la quota che vedi sul book di ogni riga e le coperture si calcolano da sole. Le bet base hanno l'importo di protocollo.`
      : ''
    const msgTutti=[msgErr,...avvisiQuote,msgManuale].filter(Boolean).join(' ')
    if (msgTutti) setLucySportError(msgTutti)

    setLucyQuoteManuali({})
    setLucySportProposte([...accettate,...manProposte])
    setLucySportAggiornato(new Date())
  } catch (e) {
    setLucySportProposte([])
    setLucySportError(e?.message || String(e))
  } finally {
    setLucySportLoading(false)
  }
}

async function executeVoiceCommand(cmd) {
  // MODALITÀ LISTA
  if (cmd.tipo === 'lista' && cmd.correzioni && cmd.correzioni.length > 0) {
    const risultati = []
    const errori = []
    const booksLocali = books.map(b => ({ ...b }))
    const nuoveTransazioni = []
    for (const correzione of cmd.correzioni) {
      const book = booksLocali.find(b =>
        (b.nome || '').toLowerCase().includes((cmd.book_nome || '').toLowerCase()) &&
        (b.intestatario || '').toLowerCase().includes((correzione.intestatario || '').toLowerCase())
      )
      if (!book) {
        errori.push(correzione.intestatario)
        continue
      }
      await updateSaldo('books', book.id, correzione.nuovo_saldo)
      const r = await salvaLogTransazione({
        tipo: 'correzione',
        importo: correzione.nuovo_saldo,
        riferimento: `book:${book.id}:${book.nome}:${book.intestatario}`,
        note: `Correzione saldo vocale → ${correzione.nuovo_saldo}`,
        azione: 'manual_balance_adjustment'
      })
      if (r.data) nuoveTransazioni.push(r.data)
      book.saldo = correzione.nuovo_saldo
      risultati.push(`${book.intestatario} → ${correzione.nuovo_saldo}€`)
    }
    if (risultati.length) {
      setBooks(booksLocali)
      if (nuoveTransazioni.length) setTransactions(prev => [...nuoveTransazioni, ...prev])
    }
    const msg = risultati.length > 0
      ? `✅ Aggiornati ${risultati.length}: ${risultati.join(', ')}`
      : '❌ Nessun book trovato'
    const errMsg = errori.length > 0 ? ` | Non trovati: ${errori.join(', ')}` : ''
    setVoiceStatus(msg + errMsg)
    speak(`Fatto. Aggiornati ${risultati.length} saldi su ${cmd.book_nome}.${errori.length > 0 ? ' Non trovati: ' + errori.join(', ') : ''}`)
    return
  }
// LISTA VERSAMENTI MISTI
  if (cmd.tipo === 'lista_versamenti' && cmd.versamenti && cmd.versamenti.length > 0) {
    const risultati = []
    const errori = []
    const walletsLocali = wallets.map(w => ({ ...w }))
    const booksLocali = books.map(b => ({ ...b }))
    const nuoveTransazioni = []
    for (const v of cmd.versamenti) {
      const wallet = walletsLocali.find(w =>
        (w.nome || '').toLowerCase().includes((v.wallet_nome || '').toLowerCase()) &&
        (w.intestatario || '').toLowerCase().includes((v.intestatario || '').toLowerCase())
      )
      const book = booksLocali.find(b =>
        (b.nome || '').toLowerCase().includes((cmd.book_nome || '').toLowerCase()) &&
        (b.intestatario || '').toLowerCase().includes((v.intestatario || '').toLowerCase())
      )
      if (!wallet || !book) { errori.push(v.intestatario); continue }
      if (Number(wallet.saldo) < v.importo) { errori.push(`${v.intestatario} (saldo insufficiente)`); continue }
      const rMov = await muoviDueSaldi(
        { table: 'wallets', id: wallet.id, delta: -v.importo },
        { table: 'books', id: book.id, delta: v.importo }
      )
      if (rMov.error) { errori.push(`${v.intestatario} (${rMov.error.message})`); continue }
      const r = await salvaLogTransazione({
        tipo: 'versa', importo: v.importo,
        riferimento: `wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario} -> book:${book.id}:${book.nome}:${book.intestatario}`,
        note: `Versamento vocale da ${wallet.nome} a ${book.nome}`,
        azione: 'wallet_to_book'
      })
      if (r.data) nuoveTransazioni.push(r.data)
      wallet.saldo = rMov.saldoA
      book.saldo = rMov.saldoB
      risultati.push(`${v.intestatario} ${v.importo}€`)
    }
    if (risultati.length) {
      setWallets(walletsLocali)
      setBooks(booksLocali)
      if (nuoveTransazioni.length) setTransactions(prev => [...nuoveTransazioni, ...prev])
    }
    const msg = risultati.length > 0 ? `✅ Versati ${risultati.length}: ${risultati.join(', ')}` : '❌ Nessun versamento eseguito'
    const errMsg = errori.length > 0 ? ` | Errori: ${errori.join(', ')}` : ''
    setVoiceStatus(msg + errMsg)
    speak(`Fatto. Eseguiti ${risultati.length} versamenti su ${cmd.book_nome}.${errori.length > 0 ? ' Errori: ' + errori.join(', ') : ''}`)
    return
  }

  // COMANDO SINGOLO
  if (cmd.azione === 'sconosciuto') {
    setVoiceStatus('Comando non riconosciuto')
    speak('Comando non riconosciuto')
    return
  }
  if (cmd.azione === 'versa') {
  const intW = extInt(cmd.wallet_nome) || (cmd.intestatario || '').toLowerCase()
  const intB = extInt(cmd.book_nome) || (cmd.intestatario || '').toLowerCase()
  const wallet = wallets.find(w =>
    (w.nome || '').toLowerCase().includes(cleanN(cmd.wallet_nome)) &&
    (!intW || (w.intestatario || '').toLowerCase().includes(intW))
  ) || wallets.find(w => (w.nome || '').toLowerCase().includes(cleanN(cmd.wallet_nome)))
  const book = books.find(b =>
    (b.nome || '').toLowerCase().includes(cleanN(cmd.book_nome)) &&
    (!intB || (b.intestatario || '').toLowerCase().includes(intB))
  ) || books.find(b => (b.nome || '').toLowerCase().includes(cleanN(cmd.book_nome)))
    if (!wallet || !book || !cmd.importo) { setVoiceStatus('Wallet o book non trovato'); speak('Non ho trovato il wallet o il book'); return }
    if (Number(wallet.saldo) < cmd.importo) { speak('Saldo wallet insufficiente'); return }
    const rMovVersa = await muoviDueSaldi(
      { table: 'wallets', id: wallet.id, delta: -cmd.importo },
      { table: 'books', id: book.id, delta: cmd.importo }
    )
    if (rMovVersa.error) { setVoiceStatus(`❌ Versamento non eseguito: ${rMovVersa.error.message}`); speak('Versamento non eseguito'); return }
    const nuovoSaldoWallet1 = rMovVersa.saldoA
    const nuovoSaldoBook1 = rMovVersa.saldoB
    const rVersa = await salvaLogTransazione({
      tipo: 'versa', importo: cmd.importo,
      riferimento: `wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario} -> book:${book.id}:${book.nome}:${book.intestatario}`,
      note: cmd.note || `Versamento vocale da ${wallet.nome} a ${book.nome}`,
      azione: 'wallet_to_book'
    })
    applyLocalWalletSaldo(wallet.id, nuovoSaldoWallet1)
    applyLocalBookSaldo(book.id, nuovoSaldoBook1)
    applyLocalNuovaTransazione(rVersa.data)
    setVoiceStatus(`✅ Versati ${cmd.importo}€ da ${wallet.nome} a ${book.nome}`)
    speak(`Fatto. Versati ${cmd.importo} euro da ${wallet.nome} a ${book.nome}`)
    return
  }
  if (cmd.azione === 'trasferisci') {
  const cleanNome = (s) => (s || '').replace(/\s*\(.*?\)/g, '').trim().toLowerCase()
const extractInt = (s) => {
  const match = (s || '').match(/\(([^)]+)\)/)
  return match ? match[1].toLowerCase() : ''
}

const intFrom = extractInt(cmd.wallet_nome)
const intTo = extractInt(cmd.wallet_dest)

const walletFrom = wallets.find(w =>
  (w.nome || '').toLowerCase().includes(cleanNome(cmd.wallet_nome)) &&
  (!intFrom || (w.intestatario || '').toLowerCase().includes(intFrom))
) || wallets.find(w =>
  (w.nome || '').toLowerCase().includes(cleanNome(cmd.wallet_nome))
)
const walletTo = wallets.find(w =>
  (w.nome || '').toLowerCase().includes(cleanNome(cmd.wallet_dest)) &&
  (!intTo || (w.intestatario || '').toLowerCase().includes(intTo))
) || wallets.find(w =>
  (w.nome || '').toLowerCase().includes(cleanNome(cmd.wallet_dest))
)

  const debugMsg = `from: "${cmd.wallet_nome}" int_from: "${cmd.intestatario_from}" | to: "${cmd.wallet_dest}" int_to: "${cmd.intestatario_to}" | importo: ${cmd.importo} | walletFrom: ${walletFrom?.nome} | walletTo: ${walletTo?.nome}`
setVoiceStatus(debugMsg)
if (!walletFrom || !walletTo || !cmd.importo) {
  speak('Wallet non trovato')
  return
}
  if (String(walletFrom.id) === String(walletTo.id)) { speak('Origine e destinazione uguali'); return }
  if (Number(walletFrom.saldo) < cmd.importo) { speak('Saldo insufficiente'); return }
  const rMovTrasf = await muoviDueSaldi(
    { table: 'wallets', id: walletFrom.id, delta: -cmd.importo },
    { table: 'wallets', id: walletTo.id, delta: cmd.importo }
  )
  if (rMovTrasf.error) { setVoiceStatus(`❌ Trasferimento non eseguito: ${rMovTrasf.error.message}`); speak('Trasferimento non eseguito'); return }
  const nuovoSaldoFrom2 = rMovTrasf.saldoA
  const nuovoSaldoTo2 = rMovTrasf.saldoB
  const rTrasf = await salvaLogTransazione({
    tipo: 'trasferisci', importo: cmd.importo,
    riferimento: `wallet:${walletFrom.id}:${walletFrom.nome}:${walletFrom.intestatario} -> wallet:${walletTo.id}:${walletTo.nome}:${walletTo.intestatario}`,
    note: cmd.note || `Trasferimento vocale da ${walletFrom.nome} a ${walletTo.nome}`,
    azione: 'wallet_to_wallet'
  })
  applyLocalWalletSaldo(walletFrom.id, nuovoSaldoFrom2)
  applyLocalWalletSaldo(walletTo.id, nuovoSaldoTo2)
  applyLocalNuovaTransazione(rTrasf.data)
  setVoiceStatus(`✅ Trasferiti ${cmd.importo}€ da ${walletFrom.nome} (${walletFrom.intestatario}) a ${walletTo.nome} (${walletTo.intestatario})`)
  speak(`Fatto. Trasferiti ${cmd.importo} euro da ${walletFrom.nome} a ${walletTo.nome}`)
  return
}
  
  if (cmd.azione === 'preleva_book') {
    const book = books.find(b =>
      (b.nome || '').toLowerCase().includes((cmd.book_nome || '').toLowerCase()) &&
      (!cmd.intestatario || (b.intestatario || '').toLowerCase().includes(cmd.intestatario.toLowerCase()))
    )
    const wallet = wallets.find(w =>
      (w.nome || '').toLowerCase().includes((cmd.wallet_nome || '').toLowerCase()) &&
      (!cmd.intestatario || (w.intestatario || '').toLowerCase().includes(cmd.intestatario.toLowerCase()))
    )
    if (!book || !wallet || !cmd.importo) { speak('Book o wallet non trovato'); return }
    if (Number(book.saldo) < cmd.importo) { speak('Saldo book insufficiente'); return }
    const rMovPrel = await muoviDueSaldi(
      { table: 'books', id: book.id, delta: -cmd.importo },
      { table: 'wallets', id: wallet.id, delta: cmd.importo }
    )
    if (rMovPrel.error) { setVoiceStatus(`❌ Prelievo non eseguito: ${rMovPrel.error.message}`); speak('Prelievo non eseguito'); return }
    const nuovoSaldoBook2 = rMovPrel.saldoA
    const nuovoSaldoWallet2 = rMovPrel.saldoB
    const rPrelBook = await salvaLogTransazione({
      tipo: 'preleva', importo: cmd.importo,
      riferimento: `book:${book.id}:${book.nome}:${book.intestatario} -> wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario}`,
      note: cmd.note || `Prelievo vocale da ${book.nome} a ${wallet.nome}`,
      azione: 'book_to_wallet'
    })
    applyLocalBookSaldo(book.id, nuovoSaldoBook2)
    applyLocalWalletSaldo(wallet.id, nuovoSaldoWallet2)
    applyLocalNuovaTransazione(rPrelBook.data)
    setVoiceStatus(`✅ Prelevati ${cmd.importo}€ da ${book.nome} a ${wallet.nome}`)
    speak(`Fatto. Prelevati ${cmd.importo} euro da ${book.nome} a ${wallet.nome}`)
    return
  }
  if (cmd.azione === 'preleva_esterno') {
    const wallet = wallets.find(w =>
      (w.nome || '').toLowerCase().includes((cmd.wallet_nome || '').toLowerCase()) &&
      (!cmd.intestatario || (w.intestatario || '').toLowerCase().includes(cmd.intestatario.toLowerCase()))
    )
    if (!wallet || !cmd.importo) { speak('Wallet non trovato o importo mancante'); return }
    if (Number(wallet.saldo) < cmd.importo) { speak('Saldo wallet insufficiente'); return }
    const rMovEst = await muoviSaldo('wallets', wallet.id, -cmd.importo)
    if (rMovEst.error) { setVoiceStatus(`❌ Prelievo non eseguito: ${rMovEst.error.message}`); speak('Prelievo non eseguito'); return }
    const nuovoSaldoWallet3 = rMovEst.saldo
    const riferimento = `wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario} -> esterno`
    const rPrelEst = await salvaLogTransazione({
      tipo: 'preleva', importo: cmd.importo, riferimento,
      note: cmd.note || `Prelievo esterno vocale da ${wallet.nome}`,
      azione: 'wallet_to_external'
    })
    const rSpesa = await salvaSpesaGestione({ importo: cmd.importo, riferimento, note: cmd.note || `Prelievo esterno vocale da ${wallet.nome}` })
    applyLocalWalletSaldo(wallet.id, nuovoSaldoWallet3)
    applyLocalNuovaTransazione(rPrelEst.data)
    applyLocalNuovaContabilita(rSpesa.data)
    setTotaleEsterni(prev => prev + cmd.importo) // FIX: allinea subito il totale prelievi esterni (stesso bug del form manuale)
    setVoiceStatus(`✅ Prelevati ${cmd.importo}€ da ${wallet.nome} verso esterno`)
    speak(`Fatto. Prelevati ${cmd.importo} euro da ${wallet.nome}`)
    return
  }
  if (cmd.azione === 'correggi_book') {
    const book = books.find(b =>
      (b.nome || '').toLowerCase().includes((cmd.book_nome || '').toLowerCase()) &&
      (!cmd.intestatario || (b.intestatario || '').toLowerCase().includes(cmd.intestatario.toLowerCase()))
    )
    if (!book || cmd.nuovo_saldo == null) { speak('Book non trovato o saldo mancante'); return }
    await updateSaldo('books', book.id, cmd.nuovo_saldo)
    const rCorrBook = await salvaLogTransazione({
      tipo: 'correzione', importo: cmd.nuovo_saldo,
      riferimento: `book:${book.id}:${book.nome}:${book.intestatario}`,
      note: `Correzione saldo vocale → ${cmd.nuovo_saldo}`,
      azione: 'manual_balance_adjustment'
    })
    applyLocalBookSaldo(book.id, cmd.nuovo_saldo)
    applyLocalNuovaTransazione(rCorrBook.data)
    setVoiceStatus(`✅ Saldo ${book.nome} aggiornato a ${cmd.nuovo_saldo}€`)
    speak(`Fatto. Saldo di ${book.nome} aggiornato a ${cmd.nuovo_saldo} euro`)
    return
  }
  if (cmd.azione === 'correggi_wallet') {
    const wallet = wallets.find(w =>
      (w.nome || '').toLowerCase().includes((cmd.wallet_nome || '').toLowerCase()) &&
      (!cmd.intestatario || (w.intestatario || '').toLowerCase().includes(cmd.intestatario.toLowerCase()))
    )
    if (!wallet || cmd.nuovo_saldo == null) { speak('Wallet non trovato o saldo mancante'); return }
    await updateSaldo('wallets', wallet.id, cmd.nuovo_saldo)
    applyLocalWalletSaldo(wallet.id, cmd.nuovo_saldo)
    setVoiceStatus(`✅ Saldo ${wallet.nome} aggiornato a ${cmd.nuovo_saldo}€`)
    speak(`Fatto. Saldo di ${wallet.nome} aggiornato a ${cmd.nuovo_saldo} euro`)
    return
  }
  setVoiceStatus('Azione non ancora supportata: ' + cmd.azione)
  speak('Azione non ancora supportata')
}
function startListening() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!SR) { speak('Microfono non supportato da questo browser'); return }
  const rec = new SR()
  rec.lang = 'it-IT'
  rec.interimResults = false
  rec.maxAlternatives = 1
  rec.onstart = () => { setIsListening(true); setVoiceStatus('In ascolto...'); setVoiceTranscript('') }
  rec.onresult = (e) => {
    const t = e.results[0][0].transcript
    setVoiceTranscript(t)
    setIsListening(false)
    handleVoiceCommand(correggiTrascrizione(t))
  }
  rec.onerror = () => { setIsListening(false); setVoiceStatus('Errore microfono') }
  rec.onend = () => setIsListening(false)
  rec.start()
}

// riferimento al recognizer continuo per poterlo fermare
const continuousRecRef = React.useRef(null)
 const listBufferRef = React.useRef('') 
const mediaRecorderRef = React.useRef(null)
const audioChunksRef = React.useRef([])

function startContinuousListening() {
  if (!navigator.mediaDevices) {
    speak('Microfono non supportato')
    return
  }

  setIsListeningContinuous(true)
  setListBuffer('')
  setVoiceStatus('🔴 Registrazione attiva — parla, poi premi stop')
  speak('Registrazione attiva. Parla e premi stop quando hai finito.')

  navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
    const mediaRecorder = new MediaRecorder(stream)
    mediaRecorderRef.current = mediaRecorder
    audioChunksRef.current = []

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) audioChunksRef.current.push(e.data)
    }

    mediaRecorder.onstop = async () => {
      stream.getTracks().forEach(t => t.stop())
      setVoiceStatus('Trascrizione in corso...')
      speak('Elaboro la lista.')

      const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
      const formData = new FormData()
      formData.append('file', blob, 'audio.webm')
      formData.append('model', 'whisper-1')
      formData.append('language', 'it')

      try {
        const res = await fetch('/api/whisper', {
          method: 'POST',
          body: formData
        })
        const data = await res.json()
        const testo = data.text || ''
        setVoiceTranscript(testo)
        setListBuffer(testo)
        setVoiceStatus('Trascritto: ' + testo)
        await handleVoiceCommand(correggiTrascrizione(testo))
      } catch (err) {
        setVoiceStatus('Errore trascrizione: ' + err.message)
        speak('Errore nella trascrizione')
      }
    }

    setTimeout(() => mediaRecorder.start(), 2000)
  }).catch(() => {
    setIsListeningContinuous(false)
    setVoiceStatus('Errore accesso microfono')
  })
}

function stopContinuousListening() {
  if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
    mediaRecorderRef.current.stop()
  }
  mediaRecorderRef.current = null
  setIsListeningContinuous(false)
  setListBuffer('')
}
  async function addMemoFutureNote() {
  if (!memoForm.descrizione.trim()) { setErrorMessage('Inserisci almeno la descrizione'); return }
  const { data, error } = await supabase.from('memo_future_notes').insert([{
    data_reale: memoForm.data_reale || null,
    data_testo: memoForm.data_testo || memoForm.data_reale || '',
    importo: memoForm.importo ? Number(memoForm.importo) : 0,
    descrizione: memoForm.descrizione.trim(),
    colore: memoForm.colore,
    ordine: memoFutureNotes.length + 1
  }]).select().single()
  if (error) { setErrorMessage('Errore salvataggio memo'); return }
  if (data) setMemoFutureNotes(prev => [...prev, data])
  setMemoForm({ data_reale: '', data_testo: '', importo: '', descrizione: '', colore: 'normal' })
}

async function deleteMemoFutureNote(id) {
  if (!confirm('Eliminare questa memo?')) return
  const { error } = await supabase.from('memo_future_notes').delete().eq('id', id)
  if (error) { setErrorMessage('Errore eliminazione memo'); return }
  setMemoFutureNotes(prev => prev.filter(n => n.id !== id))
}
  async function updateMemoFutureNote(id, campo, valore) {
  const { error } = await supabase.from('memo_future_notes').update({ [campo]: valore }).eq('id', id)
  if (error) { setErrorMessage('Errore aggiornamento memo'); return }
  setMemoFutureNotes(prev => prev.map(n => n.id === id ? { ...n, [campo]: valore } : n))
}

async function addPostIt() {
  if (!nuovoPostIt.trim()) return
  const { data, error } = await supabase.from('post_it_notes').insert([{ testo: nuovoPostIt.trim() }]).select().single()
  if (error) { setErrorMessage('Errore salvataggio post-it'); return }
  if (data) setPostItNotes(prev => [data, ...prev])
  setNuovoPostIt('')
}

async function togglePostIt(id, fattoAttuale) {
  const { error } = await supabase.from('post_it_notes').update({ fatto: !fattoAttuale }).eq('id', id)
  if (error) { setErrorMessage('Errore aggiornamento post-it'); return }
  setPostItNotes(prev => prev.map(n => n.id === id ? { ...n, fatto: !fattoAttuale } : n))
}

async function deletePostIt(id) {
  const { error } = await supabase.from('post_it_notes').delete().eq('id', id)
  if (error) { setErrorMessage('Errore eliminazione post-it'); return }
  setPostItNotes(prev => prev.filter(n => n.id !== id))
}

function startEditPostIt(nota) {
  setPostItEditingId(nota.id)
  setPostItEditText(nota.testo)
}

function cancelEditPostIt() {
  setPostItEditingId(null)
  setPostItEditText('')
}

async function saveEditPostIt(id) {
  const testoTrim = postItEditText.trim()
  if (!testoTrim) { cancelEditPostIt(); return }
  const { error } = await supabase.from('post_it_notes').update({ testo: testoTrim }).eq('id', id)
  if (error) { setErrorMessage('Errore modifica post-it'); return }
  setPostItNotes(prev => prev.map(n => n.id === id ? { ...n, testo: testoTrim } : n))
  setPostItEditingId(null)
  setPostItEditText('')
}
  function currentMonthLabel(dateValue = new Date()) {
    const date = new Date(dateValue)
    if (Number.isNaN(date.getTime())) return ''
    return date.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
  }

  function getEntityLabel(item) {
    return `${item.nome} — ${item.intestatario || 'Senza intestatario'} (${formatCurrency(item.saldo)})`
  }

  function getNoteColor(note) {
    if (!note) return '#94a3b8'
    const n = String(note).toLowerCase()
    if (n.includes('chiuso')) return '#ef4444'
    if (n.includes('limitato bonus')) return '#ef4444'
    if (n.includes('limitato sport')) return '#facc15'
    return '#f8fafc'
  }

  function resetAdjustSaldoForm(book) {
    setAdjustSaldoForm({ nuovo_saldo: String(book?.saldo ?? ''), note: '' })
  }

  function resetAdjustWalletSaldoForm(wallet) {
  setAdjustWalletSaldoForm({ nuovo_saldo: String(wallet?.saldo ?? ''), note: '' })
  }

  function clearBookFilters() {
    setBookFilters({ nome: '', intestatario: '', saldoMin: '', saldoMax: '', nota: '', soloConNota: false })
  }

  function clearWalletFilters() {
    setWalletFilters({ nome: '', intestatario: '', saldoMin: '', saldoMax: '', nota: '', soloConNota: false })
  }

  function clearTxFilters() {
  setTxFilters({ tipo: '', azione: '', categoria: '', testo: '', importoMin: '', importoMax: '', dataFrom: '', dataTo: '' })
}
  async function updateNote(table, id, newNote) {
    const { error } = await supabase.from(table).update({ note: newNote }).eq('id', id)
    if (error) { setErrorMessage(`Errore aggiornamento note ${table}`); return }
    if (table === 'books') setBooks(prev => prev.map(b => b.id === id ? { ...b, note: newNote } : b))
    else if (table === 'wallets') setWallets(prev => prev.map(w => w.id === id ? { ...w, note: newNote } : w))
  }

  async function updateSaldo(table, id, saldo) {
    return supabase.from(table).update({ saldo }).eq('id', id)
  }

  // 20/10/2026: movimenti di saldo atomici. Il database fa "saldo = saldo + delta" (delta negativo = toglie) e
  // restituisce il saldo vero: una pagina rimasta aperta con saldi vecchi non cancella più le operazioni fatte altrove.
  // Se la riga non viene aggiornata dà errore (prima falliva in silenzio). Usa la funzione SQL cambia_saldo
  // (supabase/cambia_saldo.sql). NON si ritenta in automatico: un secondo tentativo potrebbe contare due volte.
  async function muoviSaldo(table, id, delta) {
    const { data, error } = await supabase.rpc('cambia_saldo', { p_tabella: table, p_id: id, p_importo: delta })
    if (error) return { error, saldo: null }
    return { error: null, saldo: Number(data) }
  }
  // Due movimenti insieme (a poi b). Se il secondo fallisce, il primo viene annullato.
  async function muoviDueSaldi(a, b) {
    const ra = await muoviSaldo(a.table, a.id, a.delta)
    if (ra.error) return { error: ra.error }
    const rb = await muoviSaldo(b.table, b.id, b.delta)
    if (rb.error) {
      const undo = await muoviSaldo(a.table, a.id, -a.delta)
      const msg = undo.error ? `${rb.error.message} (ATTENZIONE: il primo saldo non è stato ripristinato, controllalo)` : rb.error.message
      return { error: { message: msg } }
    }
    return { error: null, saldoA: ra.saldo, saldoB: rb.saldo }
  }

  // Manda una richiesta di aggiornamento saldi al poller sul PC.
  // book = chiave minuscola senza spazi (es. "lottomatica"), deve combaciare
  // con la chiave usata in config.json sul PC.
  // onlyClient = null per tutti i clienti di quel book, oppure un nome preciso.
  // Normalizza il nome di un book in una chiave stabile per config.json:
  // minuscolo, senza accenti, senza spazi. Cosi' "AdmiralBet", "Admiralbet"
  // e "ADMIRALBET" diventano tutti "admiralbet" e non creano doppioni.
  function normalizzaBookKey(nome) {
    return (nome || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // toglie gli accenti
      .toLowerCase()
      .replace(/\s+/g, '')
  }

  async function eseguiSaldoJob(book, onlyClient) {
    try {
      const res = await fetch('https://sergioapicella.it/api/saldo-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ book, only_client: onlyClient || null })
      })
      const data = await res.json()
      if (data.error) { setErrorMessage(`Errore avvio aggiornamento: ${data.error}`); return }
      setErrorMessage(onlyClient
        ? `✅ Aggiornamento ${book} per ${onlyClient} avviato — pronto tra qualche minuto`
        : `✅ Aggiornamento ${book} avviato per tutti i clienti — pronto tra qualche minuto`)
      setTimeout(() => setErrorMessage(''), 6000)
    } catch (e) {
      setErrorMessage(`Errore avvio aggiornamento: ${e.message}`)
    }
  }

  // Come eseguiSaldoJob, ma chiede prima conferma con una finestra di dialogo
  // — usata dai tastini per singolo book, cosi' un click per sbaglio non
  // manda comunque la richiesta.
  async function queueSaldoJob(book, onlyClient, labelVisualizzato) {
    const label = labelVisualizzato || book
    const messaggio = onlyClient
      ? `Aggiornare il saldo di ${label} per ${onlyClient}?`
      : `Aggiornare il saldo di ${label} per tutti i clienti?`
    if (!window.confirm(messaggio)) return
    await eseguiSaldoJob(book, onlyClient)
  }

  // ── Aggiornamenti locali dopo scritture su Supabase, senza ricaricare tutto con loadData() ──
  function applyLocalWalletSaldo(id, nuovoSaldo) {
    setWallets(prev => prev.map(w => w.id === id ? { ...w, saldo: nuovoSaldo } : w))
  }
  function applyLocalBookSaldo(id, nuovoSaldo) {
    setBooks(prev => prev.map(b => b.id === id ? { ...b, saldo: nuovoSaldo } : b))
  }
  function applyLocalNuovaTransazione(row) {
    if (row) setTransactions(prev => [row, ...prev])
  }
  function applyLocalRimuoviTransazione(id) {
    setTransactions(prev => prev.filter(t => t.id !== id))
  }
  function applyLocalNuovaContabilita(row) {
    if (row) setContabilita(prev => [row, ...prev])
  }
  function applyLocalRimuoviContabilita(id) {
    setContabilita(prev => prev.filter(c => c.id !== id))
  }
async function updateStimaCassa(id, field, value) {
  const { error } = await supabase
    .from('stime_cassa')
    .update({ [field]: value })
    .eq('id', id)

  if (error) {
    setErrorMessage('Errore aggiornamento stima di cassa')
    return
  }

  setStimeCassa(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r))
  setPendingRefresh(true)
}
function parseEuroInput(value) {
  let raw = String(value || '')
    .replace(/€/g, '')
    .replace(/\s/g, '')

  const hasDot = raw.includes('.')
  const hasComma = raw.includes(',')

  if (hasDot && hasComma) {
    raw = raw.replace(/\./g, '').replace(',', '.')
  } else if (hasComma) {
    raw = raw.replace(',', '.')
  }

  return Number(raw)
}

async function cambiaSospensioneServizio(servizio) {
  const sospeso = servizioSospeso(sospensioni, servizio.key)
  if (!window.confirm(sospeso ? `Riattivo ${servizio.nome}?` : `Sospendo ${servizio.nome}? Non lo accantono e non te lo ricordo finché non lo riattivi.`)) return
  const oggiIso = lucyOggi()
  const storia = sospensioni[servizio.key] || []
  const nuova = sospeso ? storia.map(i => i.al ? i : { ...i, al: oggiIso }) : [...storia, { dal: oggiIso, al: null }]
  const uid = await lucyUserIdSync()
  const { error } = await supabase.from('oggi_da_fare_stato').upsert({ user_id: uid, chiave: `impostazione|servizio|${servizio.key}`, stato: 'fatto', giorno: oggiIso, sezione: 'impostazioni', titolo: servizio.nome, dettaglio: JSON.stringify(nuova), aggiornato: new Date().toISOString() }, { onConflict: 'user_id,chiave' })
  if (error) { setErrorMessage('Sospensione non salvata: ' + error.message); return }
  setSospensioni(prev => ({ ...prev, [servizio.key]: nuova }))
  setMessage(sospeso ? `▶️ ${servizio.nome} riattivato` : `⏸ ${servizio.nome} sospeso`)
}

async function updateDashboardSetting(field, value) {
  const numericValue = parseEuroInput(value)

  if (Number.isNaN(numericValue)) {
    setErrorMessage('Inserisci un valore valido')
    return
  }

  const { error } = await supabase
    .from('dashboard_settings')
    .update({ [field]: numericValue })
    .eq('id', 1)

  if (error) {
    setErrorMessage('Errore aggiornamento dashboard settings')
    return
  }

  setDashboardSettings((prev) => ({
    ...prev,
    [field]: numericValue
  }))
}
// ── CLIENTI CRUD ──────────────────────────────────────────
async function saveCliente(e) {
  e.preventDefault()
  const payload = {
    nome: clienteForm.nome.trim(),
    email: clienteForm.email.trim(),
    telefono: clienteForm.telefono.trim(),
    sim_operatore: clienteForm.sim_operatore.trim(),
    sim_importo: clienteForm.sim_importo ? Number(clienteForm.sim_importo) : 0,
    sim_giorno_scadenza: clienteForm.sim_giorno_scadenza ? Number(clienteForm.sim_giorno_scadenza) : null,
    note: clienteForm.note.trim()
  }
  if (editingCliente) {
    const { error } = await supabase.from('clienti').update(payload).eq('id', editingCliente.id)
    if (error) { setErrorMessage('Errore aggiornamento cliente'); return }
  } else {
    const { data: nuovoCliente, error } = await supabase.from('clienti').insert([payload]).select().single()
    if (error) { setErrorMessage('Errore inserimento cliente'); return }
    // Aggiungi automaticamente tutti i bookmaker in matrice con stato DA APRIRE
    const { data: bookmakerData } = await supabase.from('matrice_bookmakers').select('bookmaker').eq('cliente', 'Sergio Apicella').limit(100)
    const bookmakerUnici = [...new Set((bookmakerData || []).map(m => nomeBookCanonico(m.bookmaker)))]
    if (bookmakerUnici.length > 0 && nuovoCliente) {
      const righeMatrice = bookmakerUnici.map(book => ({
        bookmaker: book,
        cliente: nuovoCliente.nome,
        stato: 'DA APRIRE'
      }))
      await supabase.from('matrice_bookmakers').insert(righeMatrice)
    }
  }
  setShowClienteModal(false)
  setEditingCliente(null)
  setClienteForm({ nome: '', email: '', telefono: '', sim_operatore: '', sim_importo: '', sim_giorno_scadenza: '', note: '' })
  loadData({ preserveMessages: true })
}

async function deleteCliente(id) {
  if (!window.confirm('Eliminare questo cliente?')) return
  const clienteDaEliminare = clienti.find(c => c.id === id)
  await supabase.from('clienti').delete().eq('id', id)
  if (clienteDaEliminare) await supabase.from('matrice_bookmakers').delete().eq('cliente', clienteDaEliminare.nome)
  loadData({ preserveMessages: true })
}

async function toggleSimRinnovato(cliente) {
  const oggi = new Date()
  const meseKey = `${oggi.getFullYear()}-${String(oggi.getMonth() + 1).padStart(2, '0')}`
  const nuovoRinnovato = !(cliente.sim_rinnovato && cliente.sim_rinnovato_mese === meseKey)
  await supabase.from('clienti').update({
    sim_rinnovato: nuovoRinnovato,
    sim_rinnovato_mese: nuovoRinnovato ? meseKey : null
  }).eq('id', cliente.id)
  setClienti(prev => prev.map(c => c.id === cliente.id ? { ...c, sim_rinnovato: nuovoRinnovato, sim_rinnovato_mese: nuovoRinnovato ? meseKey : null } : c))
}

const pianoRata = (key) => pianoRataDa(key, dashboardSettings, { paoloSchedule: PAOLO_SCHEDULE })

// 28/11/2026: "Pagato" chiude la rata aperta più vecchia di quel campo (vedi lib/rateAccantonamenti.js)
async function toggleAccantonamentoPagato(fieldKey) {
  const rata = prossimaDaPagare(pianoRata(fieldKey), fieldKey, dashboardSettings, oggiLocale(), inizioRata(fieldKey))
  if (!rata) return
  // 10/10/2026: prima l'errore veniva ignorato e il "Pagato" tornava dopo il ricaricamento. Ora lo vedi subito.
  const { data, error } = await supabase.from('dashboard_settings').update({ [fieldKey]: rata.periodo }).eq('id', 1).select(fieldKey)
  if (error || !data || data.length === 0) {
    const motivo = error?.message || 'nessuna riga aggiornata'
    setErrorMessage(`Pagato NON salvato (${motivo}). Se la colonna "${fieldKey}" non esiste, esegui supabase_accantonamenti_servizi.sql nel SQL Editor di Supabase.`)
    return
  }
  setDashboardSettings(prev => ({ ...prev, [fieldKey]: rata.periodo }))
}

async function togglePaoloAttivo() {
  const nuovoValore = !dashboardSettings.paolo_attivo
  const modifiche = { paolo_attivo: nuovoValore }
  if (!nuovoValore && rateAperte(PAOLO_SCHEDULE, dashboardSettings).length) {
    setErrorMessage('Paolo ha rate scadute non ancora segnate Pagato: chiudile prima di disattivarlo.')
    return
  }
  if (nuovoValore) {
    // all'attivazione non nascono arretrati: contano solo le rate da oggi in poi
    const oggiIso = oggiLocale()
    const d = new Date(oggiIso + 'T12:00:00')
    const mesePrima = new Date(d.getFullYear(), d.getMonth() - 1, 1).toLocaleDateString('sv-SE').slice(0, 7)
    for (const r of PAOLO_SCHEDULE) modifiche[r.key] = Number(oggiIso.slice(8)) > r.day ? oggiIso.slice(0, 7) : mesePrima
  }
  const { error } = await supabase.from('dashboard_settings').update(modifiche).eq('id', 1)
  if (error) { setErrorMessage('Paolo non aggiornato: ' + error.message); return }
  setDashboardSettings(prev => ({ ...prev, ...modifiche }))
}

async function toggleClienteTerminato(cliente) {
  const nuovoTerminato = !cliente.terminato
  if (nuovoTerminato && !window.confirm(`Segnare "${cliente.nome}" come cliente terminato?`)) return
  await supabase.from('clienti').update({ terminato: nuovoTerminato }).eq('id', cliente.id)
  setClienti(prev => prev.map(c => c.id === cliente.id ? { ...c, terminato: nuovoTerminato } : c))
}
// ──────────────────────────────────────────────────────────

// 28/11/2026: aggiungi / togli righe in Contabilità
async function aggiungiRigaStima(anno, mese, righe) {
  const ordine = righe.reduce((m, r) => Math.max(m, Number(r.ordine ?? 0)), 0) + 1
  const { data, error } = await supabase.from('stime_cassa').insert([{ anno, mese, voce: 'Nuova voce', importo: 0, stato: 'previsto', note: '', ordine }]).select().single()
  if (error) { setErrorMessage('Riga non aggiunta: ' + error.message); return }
  setStimeCassa(prev => [...prev, data])
}

async function eliminaRigaStima(row) {
  if (!window.confirm(`Elimino "${row.voce || 'riga senza nome'}" (${formatCurrency(row.importo)}) da ${String(row.mese).padStart(2, '0')}/${row.anno}?`)) return
  const { error } = await supabase.from('stime_cassa').delete().eq('id', row.id)
  if (error) { setErrorMessage('Riga non eliminata: ' + error.message); return }
  setStimeCassa(prev => prev.filter(r => r.id !== row.id))
}

async function updateStatoStima(row, nuovoStato) {
  const payload = { stato: nuovoStato }

  if (nuovoStato === 'annullato') {
    payload.importo = 0
  }

  const { error } = await supabase
    .from('stime_cassa')
    .update(payload)
    .eq('id', row.id)

  if (error) {
    setErrorMessage('Errore aggiornamento stato contabilità')
    return
  }

  setStimeCassa(prev => prev.map(r => r.id === row.id ? { ...r, ...payload } : r))
  setPendingRefresh(true)
} 
  async function salvaLogTransazione({ tipo, importo, riferimento, note, azione, categoria_spesa }) {
    return supabase.from('transactions').insert([{
      tipo,
      importo,
      riferimento,
      note,
      data: new Date().toISOString(),
      azione,
      ...(categoria_spesa ? { categoria_spesa } : {})
    }]).select().single()
  }

  async function salvaSpesaGestione({ importo, note, riferimento }) {
    const now = new Date().toISOString()
    return supabase.from('contabilita').insert([{
      mese: currentMonthLabel(now),
      data_movimento: now,
      stato: 'uscita',
      voce: 'spesa gestione',
      categoria: 'gestione',
      importo: Number(importo),
      note: `${riferimento}${note ? ` | ${note}` : ''}`,
    }]).select().single()
  }

  async function handleDeleteBook(book) {
    setMessage('')
    setErrorMessage('')
    if (Number(book.saldo || 0) !== 0) {
      setErrorMessage('Puoi eliminare un book solo se il saldo è 0')
      return
    }
    const ok = window.confirm(`Eliminare il book ${book.nome}?`)
    if (!ok) return

    const { error } = await supabase.from('books').delete().eq('id', book.id)
if (error) {
  setErrorMessage(`Errore eliminazione book: ${error.message}`)
  return
}


setBooks(prev => prev.filter(b => b.id !== book.id))
setMessage('Book eliminato correttamente')
  }

  async function handleDeleteWallet(wallet) {
    setMessage('')
    setErrorMessage('')
    if (Number(wallet.saldo || 0) !== 0) {
      setErrorMessage('Puoi eliminare un wallet solo se il saldo è 0')
      return
    }
    const ok = window.confirm(`Eliminare il wallet ${wallet.nome}?`)
    if (!ok) return

    const { error } = await supabase.from('wallets').delete().eq('id', wallet.id)
if (error) {
  setErrorMessage(`Errore eliminazione wallet: ${error.message}`)
  return
}


setWallets(prev => prev.filter(w => w.id !== wallet.id))
setMessage('Wallet eliminato correttamente')
  }

async function handleDeleteTransaction(tx) {
  setMessage('')
  setErrorMessage('')

  if (
    tx.azione === 'manual_balance_adjustment' ||
    tx.azione === 'manual_balance_adjustment_wallet' ||
    tx.azione === 'auto_balance_adjustment'
  ) {
    setErrorMessage('Le correzioni saldo non sono eliminabili in sicurezza')
    return
  }

  // 28/11/2026: anno chiuso = non si tocca. Il controllo sta PRIMA di rimettere a posto i saldi.
  // (la data del movimento è salvata in UTC, anche quando arriva senza fuso)
  const quandoTx = String(tx.data || '').replace(' ', 'T')
  const annoTx = Number(oggiRoma(new Date(/(Z|[+-]\d\d:?\d\d)$/.test(quandoTx) ? quandoTx : quandoTx + 'Z')).slice(0, 4))
  if (annoTx < Number(oggiRoma().slice(0, 4)) && weeklySnapshots.some(s => s.snapshot_date === `${annoTx}-12-31`)) {
    setErrorMessage(`Il ${annoTx} è chiuso: i suoi movimenti non si possono eliminare`)
    return
  }

  const ok = window.confirm(
    `Eliminare il movimento ${tx.riferimento}? L'operazione ripristinerà i saldi.`
  )
  if (!ok) return

  const importo = Number(tx.importo || 0)
  const riferimento = String(tx.riferimento || '')

  function parseRefPart(part) {
    const clean = String(part || '').trim()

    if (!clean) return null
    if (clean === 'esterno') return { type: 'external' }

    const pieces = clean.split(':')
    const type = pieces[0] || null
    const id = pieces[1] ? String(pieces[1]).trim() : null
    const nome = pieces[2] ? String(pieces[2]).trim() : null
    const intestatario = pieces.slice(3).join(':').trim() || null

    return {
      raw: clean,
      type,
      id,
      nome,
      intestatario
    }
  }

  const [leftRaw, rightRaw] = riferimento.split('->').map((s) => s?.trim())
  const fromRef = parseRefPart(leftRaw)
  const toRef = parseRefPart(rightRaw)

  function findWallet(ref) {
    if (!ref) return null

    if (ref.id) {
      const byId = wallets.find((w) => String(w.id) === String(ref.id))
      if (byId) return byId
    }

    if (ref.nome && ref.intestatario) {
      const byCombo = wallets.find(
        (w) =>
          String(w.nome || '').trim() === ref.nome &&
          String(w.intestatario || '').trim() === ref.intestatario
      )
      if (byCombo) return byCombo
    }

    if (ref.nome) {
      return wallets.find((w) => String(w.nome || '').trim() === ref.nome) || null
    }

    return null
  }

  function findBook(ref) {
    if (!ref) return null

    if (ref.id) {
      const byId = books.find((b) => String(b.id) === String(ref.id))
      if (byId) return byId
    }

    if (ref.nome && ref.intestatario) {
      const byCombo = books.find(
        (b) =>
          String(b.nome || '').trim() === ref.nome &&
          String(b.intestatario || '').trim() === ref.intestatario
      )
      if (byCombo) return byCombo
    }

    if (ref.nome) {
      return books.find((b) => String(b.nome || '').trim() === ref.nome) || null
    }

    return null
  }

  async function runWithRetry(fn, label, retries = 3) {
    let lastError

    for (let i = 0; i < retries; i++) {
      try {
        const result = await fn()

        if (result?.error) {
          throw new Error(`${label}: ${result.error.message}`)
        }

        return result
      } catch (error) {
        lastError = error
        if (i < retries - 1) {
          await new Promise((resolve) => setTimeout(resolve, 500))
        }
      }
    }

    throw lastError
  }

  try {
    let contMatchIdDaRimuovere = null

    if (tx.azione === 'wallet_to_book') {
      const wallet = findWallet(fromRef)
      const book = findBook(toRef)

      if (!wallet || !book) {
        throw new Error('Wallet o book non trovato per il rollback')
      }
      if (Number(book.saldo || 0) < importo) {
        throw new Error('Saldo book insufficiente per annullare il movimento')
      }

      const rMov = await muoviDueSaldi(
        { table: 'books', id: book.id, delta: -importo },
        { table: 'wallets', id: wallet.id, delta: importo }
      )
      if (rMov.error) throw new Error(`Rollback saldi: ${rMov.error.message}`)

      applyLocalBookSaldo(book.id, rMov.saldoA)
      applyLocalWalletSaldo(wallet.id, rMov.saldoB)
    }

    if (tx.azione === 'book_to_wallet') {
      const book = findBook(fromRef)
      const wallet = findWallet(toRef)

      if (!wallet || !book) {
        throw new Error('Book o wallet non trovato per il rollback')
      }
      if (Number(wallet.saldo || 0) < importo) {
        throw new Error('Saldo wallet insufficiente per annullare il movimento')
      }

      const rMov = await muoviDueSaldi(
        { table: 'wallets', id: wallet.id, delta: -importo },
        { table: 'books', id: book.id, delta: importo }
      )
      if (rMov.error) throw new Error(`Rollback saldi: ${rMov.error.message}`)

      applyLocalWalletSaldo(wallet.id, rMov.saldoA)
      applyLocalBookSaldo(book.id, rMov.saldoB)
    }

    if (tx.azione === 'wallet_to_wallet') {
      const fromWallet = findWallet(fromRef)
      const toWallet = findWallet(toRef)

      if (!fromWallet || !toWallet) {
        throw new Error('Wallet non trovato per il rollback')
      }
      if (Number(toWallet.saldo || 0) < importo) {
        throw new Error('Saldo wallet destinazione insufficiente per annullare il movimento')
      }

      const rMov = await muoviDueSaldi(
        { table: 'wallets', id: toWallet.id, delta: -importo },
        { table: 'wallets', id: fromWallet.id, delta: importo }
      )
      if (rMov.error) throw new Error(`Rollback saldi: ${rMov.error.message}`)

      applyLocalWalletSaldo(toWallet.id, rMov.saldoA)
      applyLocalWalletSaldo(fromWallet.id, rMov.saldoB)
    }

    if (tx.azione === 'wallet_to_external') {
      const wallet = findWallet(fromRef)

      if (!wallet) {
        throw new Error('Wallet non trovato per il rollback')
      }

      const rMov = await muoviSaldo('wallets', wallet.id, importo)
      if (rMov.error) throw new Error(`Rollback saldo wallet: ${rMov.error.message}`)

      applyLocalWalletSaldo(wallet.id, rMov.saldo)

      const contMatch = contabilita.find(
        (row) =>
          String(row.note || '').includes(riferimento) &&
          Number(row.importo || 0) === importo
      )

      if (contMatch) {
        await runWithRetry(
          () => supabase.from('contabilita').delete().eq('id', contMatch.id),
          'Eliminazione contabilità collegata'
        )
        contMatchIdDaRimuovere = contMatch.id
      }
    }

    await runWithRetry(
      () => supabase.from('transactions').delete().eq('id', tx.id),
      'Eliminazione transazione'
    )

    applyLocalRimuoviTransazione(tx.id)
    if (contMatchIdDaRimuovere) applyLocalRimuoviContabilita(contMatchIdDaRimuovere)

    setMessage('Movimento eliminato e saldi ripristinati')
  } catch (error) {
    setErrorMessage(`Errore eliminazione movimento: ${error.message}`)
  }
}
  function resetTxForm() {
    setTxForm({ tipo: '', da_tipo: '', importo: '', da_id: '', a_id: '', note: '', categoria_spesa: '' })
  }

  function openQuickBookTx(book, tipo) {
    setSelectedBook(book)
    setQuickBookTxForm({ tipo, wallet_id: '', importo: '', note: '' })
    setShowQuickBookTxModal(true)
  }

  async function addBook(e) {
    e.preventDefault()
    if (!bookForm.nome.trim() || !bookForm.intestatario.trim() || bookForm.saldo === '') {
      setErrorMessage('Compila tutti i campi obbligatori del book')
      return
    }
    const newBook = {
  nome: bookForm.nome.trim(),
  intestatario: bookForm.intestatario.trim(),
  saldo: Number(bookForm.saldo),
  note: bookForm.note.trim(),
}

const { data, error } = await supabase.from('books').insert([newBook]).select()

if (error) return setErrorMessage('Errore nel salvataggio del book')

if (data && data.length) setBooks(prev => [...prev, ...data])

setShowBookModal(false)
setBookForm({ nome: '', intestatario: '', saldo: '', note: '' })
setMessage('Book salvato correttamente')
  }
  async function addWallet(e) {
    e.preventDefault()
    if (!walletForm.nome.trim() || !walletForm.intestatario.trim() || walletForm.saldo === '') {
      setErrorMessage('Compila tutti i campi obbligatori del wallet')
      return
    }
    const newWallet = {
  nome: walletForm.nome.trim(),
  intestatario: walletForm.intestatario.trim(),
  saldo: Number(walletForm.saldo),
  note: walletForm.note.trim(),
}

const { data, error } = await supabase.from('wallets').insert([newWallet]).select()

if (error) return setErrorMessage('Errore nel salvataggio del wallet')

if (data && data.length) setWallets(prev => [...prev, ...data])

setShowWalletModal(false)
setWalletForm({ nome: '', intestatario: '', saldo: '', note: '' })
setMessage('Wallet salvato correttamente')
  }

  async function handleAdjustSaldo(e) {
    e.preventDefault()
    if (!selectedBook) return setErrorMessage('Book non selezionato')
    const nuovoSaldo = Number(adjustSaldoForm.nuovo_saldo)
    if (Number.isNaN(nuovoSaldo) || nuovoSaldo < 0) return setErrorMessage('Inserisci un saldo valido')
    

    const saldoPrecedente = Number(selectedBook.saldo || 0)
    const differenza = nuovoSaldo - saldoPrecedente

    let r = await updateSaldo('books', selectedBook.id, nuovoSaldo)
    if (r.error) return setErrorMessage(`Errore correzione saldo: ${r.error.message}`)

    r = await salvaLogTransazione({
      tipo: 'correzione',
      importo: Math.abs(differenza),
      riferimento: `${selectedBook.nome}${selectedBook.intestatario ? ` (${selectedBook.intestatario})` : ''} | ${formatCurrency(saldoPrecedente)} -> ${formatCurrency(nuovoSaldo)}`,
      note: `Correzione saldo manuale. Delta: ${formatCurrency(differenza)}${adjustSaldoForm.note.trim() ? `. Motivo: ${adjustSaldoForm.note.trim()}` : ''}`,
      azione: 'manual_balance_adjustment',
    })
    if (r.error) return setErrorMessage(`Errore correzione saldo: ${r.error.message}`)

    applyLocalBookSaldo(selectedBook.id, nuovoSaldo)
    applyLocalNuovaTransazione(r.data)

    setShowAdjustSaldoModal(false)
    setSelectedBook(null)
    setMessage('Saldo corretto e transazione registrata')
  }
  async function handleSalvaBookSaldi() {
    const entries = Object.entries(pendingBookSaldi)
    if (entries.length === 0) return
    // 12/10/2026: conferma prima di salvare (segna anche come verificati i saldi, quindi li toglie da "Saldi da aggiornare")
    if (!window.confirm(`Salvo ${entries.length} ${entries.length === 1 ? 'saldo' : 'saldi'}?\n\nI conti salvati risultano anche verificati e spariscono da "Saldi da aggiornare".`)) return
    let errori = []
    const nuoveTransazioni = []
    const saldiAggiornati = {}
    for (const [idStr, valoreRaw] of entries) {
      const id = Number(idStr)
      const nuovoSaldo = Number(String(valoreRaw).replace(',', '.'))
      const book = books.find(b => b.id === id)
      if (!book || Number.isNaN(nuovoSaldo) || nuovoSaldo < 0) continue
      const saldoPrecedente = Number(book.saldo || 0)
      if (nuovoSaldo === saldoPrecedente) continue
      const differenza = nuovoSaldo - saldoPrecedente
      let r = await updateSaldo('books', id, nuovoSaldo)
      if (r.error) { errori.push(book.nome); continue }
      const intestatario = book.intestatario ? ` (${book.intestatario})` : ''
      r = await salvaLogTransazione({
        tipo: 'correzione',
        importo: Math.abs(differenza),
        riferimento: `${book.nome}${intestatario} | ${formatCurrency(saldoPrecedente)} -> ${formatCurrency(nuovoSaldo)}`,
        note: `Correzione saldo inline. Delta: ${formatCurrency(differenza)}`,
        azione: 'manual_balance_adjustment',
      })
      if (r.error) { errori.push(`tx:${book.nome}`); continue }
      saldiAggiornati[id] = nuovoSaldo
      if (r.data) nuoveTransazioni.push(r.data)
    }
    if (Object.keys(saldiAggiornati).length) {
      setBooks(prev => prev.map(b => saldiAggiornati[b.id] !== undefined ? { ...b, saldo: saldiAggiornati[b.id] } : b))
    }
    if (nuoveTransazioni.length) setTransactions(prev => [...nuoveTransazioni, ...prev])
    // 27/09/2026: anche i saldi riscritti uguali contano come verificati
    // solo i conti con un valore valido (prima venivano segnati verificati anche quelli scartati)
    await segnaSaldoVerificato(entries.filter(([, v]) => { const n = Number(String(v).replace(',', '.')); return !Number.isNaN(n) && n >= 0 }).map(([id]) => id))
    setPendingBookSaldi({})
    if (errori.length > 0) setErrorMessage(`Errori: ${errori.join(', ')}`)
    else setMessage(`✅ ${entries.length} saldo/i aggiornati e transazioni registrate`)
  }

async function handleAdjustWalletSaldoPrompt(wallet) {
  setMessage('')
  setErrorMessage('')

  const nuovoSaldoInput = window.prompt(
    `Nuovo saldo per ${wallet.nome}:`,
    String(wallet.saldo ?? 0)
  )
  if (nuovoSaldoInput === null) return

  const nuovoSaldo = Number(String(nuovoSaldoInput).replace(',', '.'))
  if (Number.isNaN(nuovoSaldo) || nuovoSaldo < 0) {
    setErrorMessage('Inserisci un saldo valido')
    return
  }

 const nota = window.prompt('Motivo correzione saldo wallet:')
if (nota === null) return

  const saldoPrecedente = Number(wallet.saldo || 0)
  const differenza = nuovoSaldo - saldoPrecedente

  let r = await updateSaldo('wallets', wallet.id, nuovoSaldo)
  if (r.error) {
    setErrorMessage(`Errore correzione saldo wallet: ${r.error.message}`)
    return
  }

  r = await salvaLogTransazione({
    tipo: 'correzione',
    importo: Math.abs(differenza),
    riferimento: `${wallet.nome} | ${formatCurrency(saldoPrecedente)} -> ${formatCurrency(nuovoSaldo)}`,
    note: `Correzione saldo wallet manuale. Delta: ${formatCurrency(differenza)}${nota.trim() ? `. Motivo: ${nota.trim()}` : ''}`,
    azione: 'manual_balance_adjustment_wallet',
  })
  if (r.error) {
    setErrorMessage(`Errore correzione saldo wallet: ${r.error.message}`)
    return
  }

  applyLocalWalletSaldo(wallet.id, nuovoSaldo)
  applyLocalNuovaTransazione(r.data)

  setMessage('Saldo wallet corretto e transazione registrata')
}
  async function handleAdjustWalletSaldo(e) {
  e.preventDefault()
  if (!selectedWallet) return setErrorMessage('Wallet non selezionato')

  const nuovoSaldo = Number(adjustWalletSaldoForm.nuovo_saldo)
  if (Number.isNaN(nuovoSaldo) || nuovoSaldo < 0) {
    return setErrorMessage('Inserisci un saldo valido')
  }
  

  const saldoPrecedente = Number(selectedWallet.saldo || 0)
  const differenza = nuovoSaldo - saldoPrecedente

  let r = await updateSaldo('wallets', selectedWallet.id, nuovoSaldo)
  if (r.error) return setErrorMessage(`Errore correzione saldo wallet: ${r.error.message}`)

  r = await salvaLogTransazione({
    tipo: 'correzione',
    importo: Math.abs(differenza),
    riferimento: `${selectedWallet.nome} | ${formatCurrency(saldoPrecedente)} -> ${formatCurrency(nuovoSaldo)}`,
    note: `Correzione saldo wallet manuale. Delta: ${formatCurrency(differenza)}${adjustWalletSaldoForm.note.trim() ? `. Motivo: ${adjustWalletSaldoForm.note.trim()}` : ''}`,
    azione: 'manual_balance_adjustment_wallet',
  })
  if (r.error) return setErrorMessage(`Errore correzione saldo wallet: ${r.error.message}`)

  applyLocalWalletSaldo(selectedWallet.id, nuovoSaldo)
  applyLocalNuovaTransazione(r.data)

  setShowAdjustWalletSaldoModal(false)
  setSelectedWallet(null)
  setMessage('Saldo wallet corretto e transazione registrata')
}

  async function handleQuickBookTransaction(e) {
    e.preventDefault()
    if (!selectedBook) return setErrorMessage('Book non selezionato')

    const importo = Number(quickBookTxForm.importo)
    if (!quickBookTxForm.wallet_id) return setErrorMessage('Seleziona un wallet compatibile')
    if (!importo || importo <= 0) return setErrorMessage('Inserisci un importo valido')

    const wallet = wallets.find((w) => String(w.id) === String(quickBookTxForm.wallet_id))
    const book = books.find((b) => String(b.id) === String(selectedBook.id))
    if (!wallet || !book) return setErrorMessage('Wallet o book non trovato')
    if (!isSameOwner(wallet.intestatario, book.intestatario)) return setErrorMessage('Wallet e book hanno intestatari diversi')

    let r
    let nuovoSaldoWallet, nuovoSaldoBook
    if (quickBookTxForm.tipo === 'versa') {
      if (Number(wallet.saldo || 0) < importo) return setErrorMessage('Saldo wallet insufficiente')
      const rMov = await muoviDueSaldi(
        { table: 'wallets', id: wallet.id, delta: -importo },
        { table: 'books', id: book.id, delta: importo }
      )
      if (rMov.error) return setErrorMessage(rMov.error.message)
      nuovoSaldoWallet = rMov.saldoA
      nuovoSaldoBook = rMov.saldoB
      r = await salvaLogTransazione({
  tipo: 'versa',
  importo,
  riferimento: `wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario} -> book:${book.id}:${book.nome}:${book.intestatario}`,
  note: quickBookTxForm.note || `Versa rapido da wallet ${wallet.nome} a book ${book.nome}`,
  azione: 'wallet_to_book'
})
      if (r.error) return setErrorMessage(r.error.message)
    } else {
      // book_to_wallet: il book può andare in negativo, nessun controllo saldo
      const rMov = await muoviDueSaldi(
        { table: 'books', id: book.id, delta: -importo },
        { table: 'wallets', id: wallet.id, delta: importo }
      )
      if (rMov.error) return setErrorMessage(rMov.error.message)
      nuovoSaldoBook = rMov.saldoA
      nuovoSaldoWallet = rMov.saldoB
      r = await salvaLogTransazione({
  tipo: 'preleva',
  importo,
  riferimento: `book:${book.id}:${book.nome}:${book.intestatario} -> wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario}`,
  note: quickBookTxForm.note || `Prelievo rapido da book ${book.nome} a wallet ${wallet.nome}`,
  azione: 'book_to_wallet'
})
      if (r.error) return setErrorMessage(r.error.message)
    }

    applyLocalWalletSaldo(wallet.id, nuovoSaldoWallet)
    applyLocalBookSaldo(book.id, nuovoSaldoBook)
    applyLocalNuovaTransazione(r.data)

    setShowQuickBookTxModal(false)
    setSelectedBook(null)
    setMessage('Transazione rapida eseguita correttamente')
  }

  function handleTransactionChange(e) {
    const { name, value } = e.target
    setTxForm((prev) => {
      const next = { ...prev, [name]: value }
      if (name === 'tipo') {
        next.da_tipo = ''
        next.da_id = ''
        next.a_id = ''
        next.note = ''
      }
      if (name === 'da_tipo') {
        next.da_id = ''
        next.a_id = ''
      }
      if (name === 'da_id') next.a_id = ''
      return next
    })
  }

  // 30/11/2026: ricariche SIM. Per ogni riga fa gli stessi 3 passi del prelievo esterno (saldo, transazione, contabilità).
  // Se un passo fallisce annulla quella riga e si ferma. Ritorna gli id delle righe registrate.
  // Se è scelta una voce «Spese Sim» di Contabilità (voceId), alla fine la scala del totale registrato.
  async function registraRicaricheSim(righe, voceId) {
    const esito = await salvaRicaricheSim(righe)
    const totale = righe.filter((r) => esito.fatte.includes(r.id)).reduce((t, r) => t + Math.round(r.importo * 100), 0) / 100
    if (!voceId || !totale) return esito
    return { ...esito, voce: await scalaVoceSim(voceId, totale) }
  }

  // Le spese in Contabilità sono negative: -167 con 10 € di ricariche diventa -157. Non va mai sopra lo zero.
  // Rilegge la riga dal database e scrive solo se nel frattempo non è cambiata. Lo stato (Prev./Fatto) non si tocca.
  async function scalaVoceSim(voceId, totale) {
    const manuale = `Voce «Spese Sim» NON scalata: togli ${formatCurrency(totale)} a mano in Contabilità`
    try {
      const letta = await supabase.from('stime_cassa').select('id,importo,stato').eq('id', voceId).single()
      if (letta.error) return { ok: false, testo: `${manuale} (${letta.error.message}).` }
      if (letta.data.stato !== 'previsto') return { ok: false, testo: `${manuale} se serve (la riga non è più in «Prev.»).` }
      const prima = Number(letta.data.importo || 0)
      const dopo = Math.min(0, Math.round((prima + totale) * 100)) / 100
      const scritta = await supabase.from('stime_cassa').update({ importo: dopo }).eq('id', voceId).eq('importo', letta.data.importo).select()
      if (scritta.error || !scritta.data?.length) return { ok: false, testo: `${manuale}${scritta.error ? ` (${scritta.error.message})` : ' (la riga è cambiata nel frattempo)'}.` }
      setStimeCassa((prev) => prev.map((r) => (r.id === voceId ? { ...r, importo: dopo } : r)))
      const oltre = Math.round((prima + totale) * 100) / 100
      return { ok: true, testo: `Voce «Spese Sim»: da ${formatCurrency(prima)} a ${formatCurrency(dopo)}.${oltre > 0 && prima <= 0 ? ` Hai superato il previsto di ${formatCurrency(oltre)}.` : ''}` }
    } catch (e) {
      return { ok: false, testo: `Non so se la voce «Spese Sim» è stata scalata (${e.message}): controllala in Contabilità.` }
    }
  }

  async function salvaRicaricheSim(righe) {
    const fatte = []
    for (const riga of righe) {
      const wallet = wallets.find((w) => String(w.id) === String(riga.wallet_id))
      if (!wallet) return { fatte, errore: 'wallet non trovato' }
      const importo = riga.importo
      const chi = `${wallet.nome} (${wallet.intestatario}), ${formatCurrency(importo)}`
      const riferimento = `wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario} -> esterno`

      const rMov = await muoviSaldo('wallets', wallet.id, -importo)
      if (rMov.error) return { fatte, errore: `${chi}: ${rMov.error.message}. Prima di riprovare controlla il saldo di questo wallet.` }

      // annulla quello che è già stato scritto per questa riga e compone il messaggio
      const annulla = async (motivo, txId) => {
        if (txId) {
          const del = await supabase.from('transactions').delete().eq('id', txId)
          if (del.error) return `${chi}: ${motivo}. ATTENZIONE: la transazione è rimasta senza voce in contabilità e il saldo è già scalato: eliminala dall'elenco e ricontrolla il saldo.`
        }
        const undo = await muoviSaldo('wallets', wallet.id, importo)
        if (undo.error) {
          applyLocalWalletSaldo(wallet.id, rMov.saldo)
          return `${chi}: ${motivo}. ATTENZIONE: il saldo non è stato ripristinato, controllalo.`
        }
        applyLocalWalletSaldo(wallet.id, undo.saldo)
        return `${chi}: ${motivo}. Questa riga è stata annullata.`
      }

      const rTx = await salvaLogTransazione({ tipo: 'preleva', importo, riferimento, note: 'sim', azione: 'wallet_to_external', categoria_spesa: 'Attività Lavorativa' })
      if (rTx.error) return { fatte, errore: await annulla(rTx.error.message) }
      const rSpesa = await salvaSpesaGestione({ importo, riferimento, note: 'sim' })
      if (rSpesa.error) return { fatte, errore: await annulla(rSpesa.error.message, rTx.data.id) }

      applyLocalWalletSaldo(wallet.id, rMov.saldo)
      applyLocalNuovaTransazione(rTx.data)
      applyLocalNuovaContabilita(rSpesa.data)
      setSpeseCategoriaMese((prev) => [rTx.data, ...prev])
      setTotaleEsterni((prev) => prev + importo)
      fatte.push(riga.id)
    }
    return { fatte, errore: null }
  }

  async function handleTransaction(e) {
    e.preventDefault()
    const importo = Number(txForm.importo)
    if (!txForm.tipo) return setErrorMessage('Seleziona il tipo di transazione')
    if (!importo || importo <= 0) return setErrorMessage('Inserisci un importo valido')

    let r
    let auditPayload = null

    if (txForm.tipo === 'versa') {
      if (!txForm.da_id || !txForm.a_id) return setErrorMessage('Seleziona wallet origine e book destinazione')
      const wallet = wallets.find((w) => String(w.id) === String(txForm.da_id))
      const book = books.find((b) => String(b.id) === String(txForm.a_id))
      if (!wallet || !book) return setErrorMessage('Wallet o book non trovato')
      if (!isSameOwner(wallet.intestatario, book.intestatario)) return setErrorMessage('Wallet e book hanno intestatari diversi')
      if (Number(wallet.saldo || 0) < importo) return setErrorMessage('Saldo wallet insufficiente')

      const rMov = await muoviDueSaldi(
        { table: 'wallets', id: wallet.id, delta: -importo },
        { table: 'books', id: book.id, delta: importo }
      )
      if (rMov.error) return setErrorMessage(rMov.error.message)
      const nuovoSaldoWallet = rMov.saldoA
      const nuovoSaldoBook = rMov.saldoB
      r = await salvaLogTransazione({
  tipo: 'versa',
  importo,
  riferimento: `wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario} -> book:${book.id}:${book.nome}:${book.intestatario}`,
  note: txForm.note || `Versa da wallet ${wallet.nome} a book ${book.nome}`,
  azione: 'wallet_to_book'
})
      if (r.error) return setErrorMessage(r.error.message)

      applyLocalWalletSaldo(wallet.id, nuovoSaldoWallet)
      applyLocalBookSaldo(book.id, nuovoSaldoBook)
      applyLocalNuovaTransazione(r.data)

        auditPayload = {
  action: 'CREATE',
  entity: 'transaction',
  new_value: {
    tipo: 'versa',
    azione: 'wallet_to_book',
    importo,
    da: wallet.nome,
    a: book.nome,
    note: txForm.note || ''
  }
}
    }

    if (txForm.tipo === 'preleva') {
      if (txForm.da_tipo === 'book') {
        if (!txForm.da_id || !txForm.a_id) return setErrorMessage('Seleziona book origine e wallet destinazione')
        const book = books.find((b) => String(b.id) === String(txForm.da_id))
        const wallet = wallets.find((w) => String(w.id) === String(txForm.a_id))
        if (!book || !wallet) return setErrorMessage('Book o wallet non trovato')
        if (!isSameOwner(book.intestatario, wallet.intestatario)) return setErrorMessage('Book e wallet hanno intestatari diversi')

        const rMov = await muoviDueSaldi(
          { table: 'books', id: book.id, delta: -importo },
          { table: 'wallets', id: wallet.id, delta: importo }
        )
        if (rMov.error) return setErrorMessage(rMov.error.message)
        const nuovoSaldoBook = rMov.saldoA
        const nuovoSaldoWallet = rMov.saldoB
        r = await salvaLogTransazione({
  tipo: 'preleva',
  importo,
  riferimento: `book:${book.id}:${book.nome}:${book.intestatario} -> wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario}`,
  note: txForm.note || `Prelievo da book ${book.nome} a wallet ${wallet.nome}`,
  azione: 'book_to_wallet'
})
        if (r.error) return setErrorMessage(r.error.message)

        applyLocalBookSaldo(book.id, nuovoSaldoBook)
        applyLocalWalletSaldo(wallet.id, nuovoSaldoWallet)
        applyLocalNuovaTransazione(r.data)
      }

      if (txForm.da_tipo === 'wallet') {
        if (!txForm.da_id) return setErrorMessage('Seleziona wallet origine')
        const wallet = wallets.find((w) => String(w.id) === String(txForm.da_id))
        if (!wallet) return setErrorMessage('Wallet non trovato')
        if (Number(wallet.saldo || 0) < importo) return setErrorMessage('Saldo wallet insufficiente')

        const rMov = await muoviSaldo('wallets', wallet.id, -importo)
        if (rMov.error) return setErrorMessage(rMov.error.message)
        const nuovoSaldoWallet = rMov.saldo
        const riferimento = `wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario} -> esterno`
        r = await salvaLogTransazione({ tipo: 'preleva', importo, riferimento, note: txForm.note || `Prelievo esterno da wallet ${wallet.nome}`, azione: 'wallet_to_external', categoria_spesa: txForm.categoria_spesa || null })
        if (r.error) return setErrorMessage(r.error.message)
        const txRow = r.data
        r = await salvaSpesaGestione({ importo, riferimento, note: txForm.note || `Prelievo esterno da wallet ${wallet.nome}` })
        if (r.error) return setErrorMessage(r.error.message)

        applyLocalWalletSaldo(wallet.id, nuovoSaldoWallet)
        applyLocalNuovaTransazione(txRow)
        applyLocalNuovaContabilita(r.data)
        setTotaleEsterni(prev => prev + importo) // FIX: allinea subito il totale prelievi esterni, altrimenti il profitto scende finché non si ricarica la pagina
      }
    }

    if (txForm.tipo === 'trasferisci') {
      if (!txForm.da_id || !txForm.a_id) return setErrorMessage('Seleziona wallet origine e wallet destinazione')
      if (String(txForm.da_id) === String(txForm.a_id)) return setErrorMessage('Origine e destinazione non possono essere uguali')
      const from = wallets.find((w) => String(w.id) === String(txForm.da_id))
      const to = wallets.find((w) => String(w.id) === String(txForm.a_id))
      if (!from || !to) return setErrorMessage('Wallet non trovato')
      if (Number(from.saldo || 0) < importo) return setErrorMessage('Saldo wallet origine insufficiente')

      const rMov = await muoviDueSaldi(
        { table: 'wallets', id: from.id, delta: -importo },
        { table: 'wallets', id: to.id, delta: importo }
      )
      if (rMov.error) return setErrorMessage(rMov.error.message)
      const nuovoSaldoFrom = rMov.saldoA
      const nuovoSaldoTo = rMov.saldoB
      r = await salvaLogTransazione({ tipo: 'trasferisci', importo, riferimento: `wallet:${from.id}:${from.nome}:${from.intestatario} -> wallet:${to.id}:${to.nome}:${to.intestatario}`, note: txForm.note || `Trasferimento da wallet ${from.nome} a wallet ${to.nome}`, azione: 'wallet_to_wallet' })
      if (r.error) return setErrorMessage(r.error.message)

      applyLocalWalletSaldo(from.id, nuovoSaldoFrom)
      applyLocalWalletSaldo(to.id, nuovoSaldoTo)
      applyLocalNuovaTransazione(r.data)
    }


    resetTxForm()
    setMessage('Transazione eseguita correttamente')
  }

  const walletsCompatibiliQuick = useMemo(() => {
    if (!selectedBook) return []
    return wallets.filter((wallet) => isSameOwner(wallet.intestatario, selectedBook.intestatario))
  }, [wallets, selectedBook])

  const totaleBooks = useMemo(() => books.reduce((t, b) => t + Number(b.saldo || 0), 0), [books])
  const totaleWallets = useMemo(() => wallets.reduce((t, w) => t + Number(w.saldo || 0), 0), [wallets])
  const totaleCassa = totaleBooks + totaleWallets
  // 28/11/2026: il riferimento è l'ultimo periodo dell'anno in corso; a inizio anno è la cassa di chiusura
  const annoOggi = Number(oggiRoma().slice(0, 4))
  const riferimento = riferimentoCorrente(weeklySnapshots, annoOggi)
  const basePeriodo = riferimento.base
  const totaleUsciteEsterne = totaleEsterni - riferimento.prelieviGiaContati
  const guadagnoCorrente = (totaleCassa - basePeriodo) + totaleUsciteEsterne

// Guadagno e cash flow dell'anno corrente: somma dei periodi dell'anno
const { profitto: guadagnoAnnuo, cashFlow: cashFlowAnnuo } = useMemo(() => totaliAnno(periodiConti, annoOggi), [periodiConti, annoOggi])
  
  const filteredBooks = useMemo(() =>
  books
    .filter((book) => {
      const nomeMatch = (book.nome || '').toLowerCase().includes(bookFilters.nome.toLowerCase())
      const intestatarioMatch = (book.intestatario || '').toLowerCase().includes(bookFilters.intestatario.toLowerCase())
      const saldoMinMatch = bookFilters.saldoMin === '' ? true : Number(book.saldo || 0) >= Number(bookFilters.saldoMin)
      const saldoMaxMatch = bookFilters.saldoMax === '' ? true : Number(book.saldo || 0) <= Number(bookFilters.saldoMax)
      const notaMatch = bookFilters.soloConNota ? !!(book.note && book.note.trim() !== '') : (book.note || '').toLowerCase().includes(bookFilters.nota.toLowerCase())
      return nomeMatch && intestatarioMatch && saldoMinMatch && saldoMaxMatch && notaMatch
    })
    .sort((a, b) => Number(b.saldo || 0) - Number(a.saldo || 0))
, [books, bookFilters])

  const filteredWallets = useMemo(() =>
  wallets
    .filter((wallet) => {
      const nomeMatch = (wallet.nome || '').toLowerCase().includes(walletFilters.nome.toLowerCase())
      const intestatarioMatch = (wallet.intestatario || '').toLowerCase().includes(walletFilters.intestatario.toLowerCase())
      const saldoMinMatch = walletFilters.saldoMin === '' ? true : Number(wallet.saldo || 0) >= Number(walletFilters.saldoMin)
      const saldoMaxMatch = walletFilters.saldoMax === '' ? true : Number(wallet.saldo || 0) <= Number(walletFilters.saldoMax)
      const notaMatch = walletFilters.soloConNota ? !!(wallet.note && wallet.note.trim() !== '') : (wallet.note || '').toLowerCase().includes(walletFilters.nota.toLowerCase())
      return nomeMatch && intestatarioMatch && saldoMinMatch && saldoMaxMatch && notaMatch
    })
    .sort((a, b) => Number(b.saldo || 0) - Number(a.saldo || 0))
, [wallets, walletFilters])

  const filteredTransactions = useMemo(() => transactions.filter((tx) => {
  const tipoMatch = txFilters.tipo ? tx.tipo === txFilters.tipo : true
  const azioneMatch = txFilters.azione ? (tx.azione || '') === txFilters.azione : true
  const categoriaMatch = txFilters.categoria ? (tx.categoria_spesa || '') === txFilters.categoria : true
  const text = `${tx.riferimento || ''} ${tx.note || ''} ${tx.azione || ''}`.toLowerCase()
  const testoMatch = text.includes(txFilters.testo.toLowerCase())
  const importoMinMatch = txFilters.importoMin === '' ? true : Number(tx.importo || 0) >= Number(txFilters.importoMin)
  const importoMaxMatch = txFilters.importoMax === '' ? true : Number(tx.importo || 0) <= Number(txFilters.importoMax)
  const txDate = tx.data ? new Date(tx.data) : null
  const dataFromMatch = txFilters.dataFrom === '' ? true : txDate && txDate >= new Date(txFilters.dataFrom + 'T00:00:00')
  const dataToMatch = txFilters.dataTo === '' ? true : txDate && txDate <= new Date(txFilters.dataTo + 'T23:59:59')
  return tipoMatch && azioneMatch && categoriaMatch && testoMatch && importoMinMatch && importoMaxMatch && dataFromMatch && dataToMatch
}), [transactions, txFilters])
const stimeCassaByMonth = useMemo(() => {
  const grouped = stimeCassa.reduce((acc, row) => {
    const anno = Number(row.anno)
    const mese = Number(row.mese)
    const key = `${anno}-${String(mese).padStart(2, '0')}`

    if (!acc[key]) {
      acc[key] = {
        key,
        anno,
        mese,
        rows: []
      }
    }

    acc[key].rows.push(row)
    return acc
  }, {})

  return Object.values(grouped)
    .map((monthGroup) => ({
      ...monthGroup,
      rows: [...monthGroup.rows].sort((a, b) => {
        const ordineA = Number(a.ordine ?? 0)
        const ordineB = Number(b.ordine ?? 0)
        if (ordineA !== ordineB) return ordineA - ordineB
        return Number(a.id) - Number(b.id)
      }),
      totale: monthGroup.rows.reduce((sum, row) => sum + Number(row.importo || 0), 0)
    }))
    .sort((a, b) => {
      const currentKey = formatMonthKey()
      if (a.key === currentKey) return -1
      if (b.key === currentKey) return 1
      const aIsFuture = a.key > currentKey
      const bIsFuture = b.key > currentKey
      if (aIsFuture && bIsFuture) {
        if (a.anno !== b.anno) return a.anno - b.anno
        return a.mese - b.mese
      }
      if (!aIsFuture && !bIsFuture) {
        if (a.anno !== b.anno) return b.anno - a.anno
        return b.mese - a.mese
      }
      return aIsFuture ? -1 : 1
    })
}, [stimeCassa])

const meseCorrenteKey = formatMonthKey()

function handleTabChange(tab) {
  if (pendingRefresh && activeTab === 'contabilita' && tab !== 'contabilita') {
    const conferma = window.confirm('⚠️ Hai modifiche non aggiornate in Contabilità.\nVuoi aggiornare prima di cambiare tab?')
    if (conferma) {
      loadData({ preserveMessages: true }).then(() => {
        setPendingRefresh(false)
        setActiveTab(tab)
      })
      return
    }
    setPendingRefresh(false)
  }
  setActiveTab(tab)
}
async function loadCredenziali() {
  setCredenzialiLoading(true)
  try {
    const res = await fetch('/api/credenziali')
    const data = await res.json()
    setCredenziali(data.credenziali || [])
  } catch (e) {
    console.error(e)
  } finally {
    setCredenzialiLoading(false)
  }
}

async function copiaTesto(testo, chiaveId) {
  try {
    await navigator.clipboard.writeText(testo)
    setTestoCopiatoId(chiaveId)
    setTimeout(() => setTestoCopiatoId(prev => (prev === chiaveId ? null : prev)), 1500)
  } catch (e) {
    alert('Non sono riuscito a copiare: ' + String(e))
  }
}

async function copiaPassword(c) {
  const chiaveId = `pw-${c.id}`
  if (credenzialeRivelata && credenzialeRivelata.id === c.id) {
    copiaTesto(credenzialeRivelata.password, chiaveId)
    return
  }
  setCredenzialeRivelataLoading(c.id)
  try {
    const res = await fetch(`/api/credenziali?reveal=${c.id}`)
    const data = await res.json()
    if (data.credenziale) {
      copiaTesto(data.credenziale.password, chiaveId)
    }
  } catch (e) {
    console.error(e)
  } finally {
    setCredenzialeRivelataLoading(null)
  }
}

async function rivelaCredenziale(id) {
  setCredenzialeRivelataLoading(id)
  try {
    const res = await fetch(`/api/credenziali?reveal=${id}`)
    const data = await res.json()
    if (data.credenziale) {
      setCredenzialeRivelata(data.credenziale)
    }
  } catch (e) {
    console.error(e)
  } finally {
    setCredenzialeRivelataLoading(null)
  }
}

function generaLoginCredenziale() {
  const nomeCompleto = generatoreCliente || books.find(b => String(b.id) === String(credenzialeForm.book_id))?.intestatario || ''
  const nome = String(nomeCompleto).trim().split(/\s+/)[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
  if (!nome) { alert('Seleziona prima il cliente'); return }
  const anno = String(new Date().getFullYear()).slice(-2)
  const n = nome
  const radice = n.length > 4 ? n.slice(0, Math.max(3, n.length - 2)) : n
  const fine = n.length > 3 ? n.slice(-3) : n
  const candidati = [
    n + Math.floor(10 + Math.random() * 90),
    radice + ['ino','etto','ix','one','ino'][Math.floor(Math.random()*5)],
    fine + radice,
    radice + anno,
    n.slice(0, Math.ceil(n.length/2)) + ['api','zen','fox','max','lab'][Math.floor(Math.random()*5)]
  ].map(x => x.replace(/[^a-z0-9]/g,'').slice(0,18))
  setLoginProposti([...new Set(candidati)].slice(0,5))
}

function generaPasswordCredenziale() {
  const minuscole = 'abcdefghijkmnopqrstuvwxyz'
  const maiuscole = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const numeri = '23456789'
  const simboli = '!@#$%&*+-_?'
  const gruppi = [minuscole, maiuscole, numeri, ...(passwordConSimboli ? [simboli] : [])]
  const chars = gruppi.join('')
  const casuale = (set) => {
    const a = new Uint32Array(1)
    crypto.getRandomValues(a)
    return set[a[0] % set.length]
  }
  const obbligatori = gruppi.map(casuale)
  const resto = Array.from({ length: Math.max(0, passwordLength - obbligatori.length) }, () => casuale(chars))
  const tutti = [...obbligatori, ...resto]
  for (let i = tutti.length - 1; i > 0; i--) {
    const a = new Uint32Array(1); crypto.getRandomValues(a)
    const j = a[0] % (i + 1); [tutti[i], tutti[j]] = [tutti[j], tutti[i]]
  }
  setCredenzialeForm(prev => ({ ...prev, password: tutti.join('') }))
}

async function salvaCredenziale(e) {
  e.preventDefault()
  try {
    const isEdit = !!editingCredenziale
    const res = await fetch('/api/credenziali', {
      method: isEdit ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(isEdit ? { ...credenzialeForm, id: editingCredenziale } : credenzialeForm)
    })
    const data = await res.json()
    if (data.ok) {
      setShowCredenzialeModal(false)
      setEditingCredenziale(null)
      setCredenzialeForm({ book_id: '', bookmaker_manuale: '', intestatario_manuale: '', username: '', password: '', data_iscrizione: '', risposta_segreta: '', limite_settimanale: '', invio_documenti: false, note: '' })
      setCredenzialeRivelata(null)
      loadCredenziali()
    } else {
      alert('Errore: ' + (data.error || 'sconosciuto'))
    }
  } catch (e) {
    alert('Errore: ' + String(e))
  }
}
async function apriModificaCredenziale(c) {
  setCredenzialeRivelataLoading(c.id)
  try {
    const res = await fetch(`/api/credenziali?reveal=${c.id}`)
    const data = await res.json()
    if (data.credenziale) {
      setEditingCredenziale(c.id)
      setCredenzialeForm({
        book_id: c.book_id ? String(c.book_id) : '',
        bookmaker_manuale: c.book_id ? '' : (c.bookmaker || ''),
        intestatario_manuale: c.book_id ? '' : (c.intestatario || ''),
        username: data.credenziale.username,
        password: data.credenziale.password,
        data_iscrizione: c.data_iscrizione || '',
        risposta_segreta: data.credenziale.risposta_segreta || '',
        limite_settimanale: c.limite_settimanale ?? '',
        invio_documenti: !!c.invio_documenti,
        note: c.note || ''
      })
      setShowCredenzialeModal(true)
    }
  } catch (e) {
    alert('Errore: ' + String(e))
  } finally {
    setCredenzialeRivelataLoading(null)
  }
}
function normalizzaTesto(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function parseDataItaliana(s) {
  const v = String(s || '').trim()
  if (!v) return null
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  m = v.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
  if (m) {
    const a = parseInt(m[1], 10)
    const b = parseInt(m[2], 10)
    const anno = m[3]
    let giorno, mese
    if (a > 12 && b <= 12) { giorno = a; mese = b } // formato italiano gg/mm
    else if (b > 12 && a <= 12) { mese = a; giorno = b } // formato americano mm/gg
    else { giorno = a; mese = b } // ambiguo: default italiano gg/mm
    if (mese < 1 || mese > 12 || giorno < 1 || giorno > 31) return null
    return `${anno}-${String(mese).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`
  }
  return null
}

function parseNumeroItaliano(s) {
  const v = String(s || '').trim().replace(/[€\s]/g, '').replace(',', '.')
  if (!v) return ''
  const n = parseFloat(v)
  return isNaN(n) ? '' : n
}

function parseBooleanoItaliano(s) {
  const v = normalizzaTesto(s)
  return ['si', 'sì', 'yes', 'true', 'x', '1'].includes(v)
}

async function eseguiImportazione() {
  setImportInCorso(true)
  setImportReport(null)
  try {
    const righeTesto = importTesto.split('\n').map(r => r.replace(/\r$/, '')).filter(r => r.trim() !== '')

    const righe = righeTesto
      .filter(riga => normalizzaTesto(riga.split('\t')[0]) !== 'nome') // salta eventuale riga di intestazione
      .map(riga => {
        const cols = riga.split('\t')
        const nome = (cols[0] || '').trim()
        const cognome = (cols[1] || '').trim()
        const dataIscrizione = cols[2] || ''
        const bookmaker = (cols[3] || '').trim()
        const username = (cols[4] || '').trim()
        const password = (cols[5] || '').trim()
        const rispostaSegreta = (cols[6] || '').trim()
        const limiteSettimanale = cols[7] || ''
        const invioDocumenti = cols[8] || ''
        const note = (cols[9] || '').trim()

        const nomeCompleto = `${nome} ${cognome}`.trim()
        const bookTrovato = books.find(b =>
          normalizzaTesto(b.intestatario) === normalizzaTesto(nomeCompleto) &&
          normalizzaTesto(b.nome) === normalizzaTesto(bookmaker)
        )

        return {
          username,
          password,
          data_iscrizione: parseDataItaliana(dataIscrizione),
          risposta_segreta: rispostaSegreta || null,
          limite_settimanale: parseNumeroItaliano(limiteSettimanale) || null,
          invio_documenti: parseBooleanoItaliano(invioDocumenti),
          note: note || null,
          book_id: bookTrovato ? bookTrovato.id : null,
          bookmaker_manuale: bookTrovato ? null : bookmaker,
          intestatario_manuale: bookTrovato ? null : nomeCompleto
        }
      })
      .filter(r => r.username && r.password)

    if (righe.length === 0) {
      alert('Nessuna riga valida trovata (serve almeno username e password per riga)')
      return
    }

    const res = await fetch('/api/credenziali/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ righe })
    })
    const data = await res.json()
    if (data.ok) {
      setImportReport(data)
      loadCredenziali()
    } else {
      alert('Errore: ' + (data.error || 'sconosciuto'))
    }
  } catch (e) {
    alert('Errore: ' + String(e))
  } finally {
    setImportInCorso(false)
  }
}

function credenzialeCorrisponde(c, filtro) {
  if (!filtro) return true
  const testoRiga = [c.intestatario, c.bookmaker, c.username, c.note].filter(Boolean).join(' ').toLowerCase()
  const parole = filtro.toLowerCase().trim().split(/\s+/)
  return parole.every(parola => testoRiga.includes(parola))
}

async function eliminaCredenziale(id) {
  if (!window.confirm('Eliminare questa credenziale?')) return
  try {
    await fetch(`/api/credenziali?id=${id}`, { method: 'DELETE' })
    loadCredenziali()
  } catch (e) {
    alert('Errore: ' + String(e))
  }
}
const currentMonthRef = React.useRef(null)
useEffect(() => {
  if (activeTab === 'contabilita' && currentMonthRef.current) {
    setTimeout(() => {
      currentMonthRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 150)
  }
}, [activeTab])
 useEffect(() => {
  if (activeTab === 'credenziali') {
    loadCredenziali()
  }
}, [activeTab]) 

const totaleSpeseMeseCorrente = useMemo(() => {
  const meseCorrente = stimeCassaByMonth.find((item) => item.key === meseCorrenteKey)

  if (!meseCorrente) return 0

  return meseCorrente.rows.reduce((sum, row) => {
    return row.stato === 'previsto'
      ? sum + Number(row.importo || 0)
      : sum
  }, 0)
}, [stimeCassaByMonth, meseCorrenteKey])
 const prelievoDelMese = Math.abs(Number(totaleSpeseMeseCorrente || 0))
const meseCorrenteNum = new Date().getMonth() + 1

// Spese programmate totale anno (tutte le voci previsto di tutti i mesi)
const totaleSpeseProgrammateAnno = useMemo(() => {
  const annoCorrente = new Date().getFullYear()
  return stimeCassa
    .filter(r => r.stato === 'previsto' && Number(r.anno) === annoCorrente)
    .reduce((sum, r) => sum + Math.abs(Number(r.importo || 0)), 0)
}, [stimeCassa])

// Media mensile residua: spese anno / mesi rimanenti (incluso mese corrente)
const mediaMensileResidua = useMemo(() => {
  const mesiRimanenti = 12 - meseCorrenteNum + 1
  if (mesiRimanenti <= 0) return 0
  return totaleSpeseProgrammateAnno / mesiRimanenti
}, [totaleSpeseProgrammateAnno, meseCorrenteNum])
// ROYALTY — dal 23/09/2026 calcolate dalle tabelle royalty_accordi / royalty_pagamenti (tab Clienti),
// non più dal Memo. Accantonamento = somma dei saldi dei clienti (maturato - royalty e anticipi pagati).
// I nomi delle variabili restano quelli vecchi perché li usa AccantonamentiTab:
//   royaltyTotale2026 = maturato totale ad oggi, royaltyPagato2026 = pagato totale (royalty + anticipi),
//   mediaMensileRoyalty = quanto matura ogni mese con gli accordi attivi.
const royaltyGiornoMensile = Number(dashboardSettings.royalty_giorno_mensile || 26)
const royaltyCalc = calcolaRoyalty(royaltyAccordi, royaltyPagamenti, royaltyGiornoMensile)
const royaltyTotale2026 = royaltyCalc.totaleMaturato
const royaltyPagato2026 = royaltyCalc.totalePagato
const mediaMensileRoyalty = royaltyCalc.quotaMensileAttuale
const accantonamentoRoyalty = royaltyCalc.totaleSaldo
const nomeClienteRoyalty = (id) => clienti.find(c => String(c.id) === String(id))?.nome || ''
// Avvisi per banner e Accantonamenti: mensili (2 gg prima), annuali 20/12 e 30/6 e benvenuti (5 gg prima)
const royaltyAvvisi = royaltyCalc.avvisi.map(m => ({ ...m, nome: nomeClienteRoyalty(m.cliente_id) }))

// Promemoria ogni 60 giorni: valutare se inserire altri book in profilazione (dashboard_settings.promemoria_nuovi_book)
const PROMEMORIA_NUOVI_BOOK_GG = 60
const promemoriaNuoviBook = (() => {
  const ultimo = dashboardSettings.promemoria_nuovi_book
  if (!ultimo) return null
  const giorni = Math.floor((new Date(new Date().toLocaleDateString('sv-SE') + 'T00:00:00') - new Date(String(ultimo).slice(0, 10) + 'T00:00:00')) / 86400000)
  return giorni >= PROMEMORIA_NUOVI_BOOK_GG ? { giorni } : null
})()
async function promemoriaNuoviBookFatto() {
  const oggiIso = new Date().toLocaleDateString('sv-SE')
  const { error } = await supabase.from('dashboard_settings').update({ promemoria_nuovi_book: oggiIso }).eq('id', 1)
  if (error) { setErrorMessage('Errore promemoria: ' + error.message); return }
  setDashboardSettings(prev => ({ ...prev, promemoria_nuovi_book: oggiIso }))
  setMessage('Ok: te lo ricordo tra 60 giorni')
}

// Azioni di recupero dei conti limitati per le agende di oggi (vale anche per i dormienti)
const agendaRecuperoOggi = () => contiInRecupero(books, recuperiConti, getRecuperoProtocollo)
  .map(it => ({ book: it.book, agenda: { tipo: 'recupero', azioni: azioniRecuperoOggi(it) } }))
  .filter(x => x.agenda.azioni.length > 0)
// 27/09/2026 — Lucy continua a ricevere le azioni di recupero (ruolo "Recupero conto", 15-25€), ma ora le prende dagli
// AVVISI aperti di oggi e in ritardo: così un recupero non fatto ieri torna negli incroci invece di perdersi.
// Nell'agenda a video non compaiono (stanno negli Avvisi), qui servono solo a Lucy.
const agendaRecuperoLucy = () => {
  if (pausaProfAttiva()) return []   // in pausa i recuperi sport restano congelati in coda
  const oggiIso = new Date().toLocaleDateString('sv-SE')
  const perBook = new Map()
  for (const a of avvisiConti || []) {
    if (a.stato !== 'aperto' || a.tipo !== 'recupero' || a.meta?.azione !== 'periodica' || a.data_prevista > oggiIso) continue
    if (!recuperoSport(a.titolo)) continue   // Slot / Virtuali / giochi offline: li fa Sergio a mano (restano negli avvisi)
    const book = books.find(b => String(b.id) === String(a.book_id))
    if (!book) continue
    const lbl = a.meta?.flusso === 'sport' ? 'limitato sport' : 'limitato bonus'
    const x = perBook.get(book.id) || { book, agenda: { tipo: 'recupero', azioni: [], avvisiIds: [] } }
    x.agenda.azioni.push(`🔧 Recupero (${lbl}): ${a.titolo}`)
    x.agenda.avvisiIds.push(a.id)
    if (!x.agenda.dataPiuVecchia || a.data_prevista < x.agenda.dataPiuVecchia) x.agenda.dataPiuVecchia = a.data_prevista
    perBook.set(book.id, x)
  }
  // 28/09/2026 — OPERAZIONE SPOT (saldo fermo): una bet sport piccola, ruolo "Operazione spot", in fondo al giro.
  // Se il conto ha già un recupero sport oggi, basta quella bet (una sola bet per conto).
  for (const a of avvisiConti || []) {
    if (a.stato !== 'aperto' || a.meta?.origine !== 'saldo_fermo' || a.data_prevista > oggiIso) continue
    const book = books.find(b => String(b.id) === String(a.book_id))
    if (!book || perBook.has(book.id)) continue
    perBook.set(book.id, { book, agenda: { tipo: 'recupero', spot: true, azioni: ['Operazione spot: 1 bet sport da 15-25€ (saldo fermo)'], avvisiIds: [a.id], dataPiuVecchia: '0000' } })
  }
  // prima i recuperi di oggi, poi quelli rimasti indietro (in fondo al giro)
  return [...perBook.values()].sort((x, y) => String(y.agenda.dataPiuVecchia).localeCompare(String(x.agenda.dataPiuVecchia)))
}

// "Pagato" su un avviso (mensilità, annuale o benvenuto) dal banner, da Accantonamenti o dal riepilogo Clienti.
// L'uscita sul wallet la registra Sergio a mano.
async function pagaRoyaltyMensile(m) {
  try {
    const data = await inserisciPagamento({
      cliente_id: m.cliente_id, tipo: 'royalty', importo: m.importo,
      data: new Date().toLocaleDateString('sv-SE'), periodo: m.periodo, nota: m.trattieni ? 'trattenuto' : m.periodo === 'benvenuto' ? 'giro benvenuto' : m.tipo === 'annuale' ? 'annuale' : 'mensilità'
    })
    setRoyaltyPagamenti(prev => [...prev, { ...data, importo: Number(data.importo) }])
    setMessage(m.trattieni ? `Royalty ${m.periodo} di ${nomeClienteRoyalty(m.cliente_id)} trattenuta: resta nel suo saldo.` : `Royalty ${m.periodo} di ${nomeClienteRoyalty(m.cliente_id)} (${formatCurrency(m.importo)}) segnata come pagata. Ricorda di registrare l'uscita sul wallet usato.`)
  } catch (e) {
    setErrorMessage('Errore registrazione royalty: ' + e.message)
  }
}

async function cambiaGiornoRoyalty(giorno) {
  const { error } = await supabase.from('dashboard_settings').update({ royalty_giorno_mensile: giorno }).eq('id', 1)
  if (error) { setErrorMessage('Errore aggiornamento giorno royalty'); return }
  setDashboardSettings(prev => ({ ...prev, royalty_giorno_mensile: giorno }))
  setMessage(`Giorno di pagamento dei mensili impostato al ${giorno}`)
}
// Accantonamento rinnovo club: importo annuo modificabile da dashboard (default 3.500 €), scadenza 30/9.
// Le 4 rate reali (set-ott-nov-dic 2026) sono già in Contabilità: l'accantonamento sintetico parte da zero
// e non conta fino al 1° ottobre 2026, poi accumula 12 mesi per volta (ott->set) anche se si sovrappone
// alle rate reali dei mesi successivi (voluto, per prudenza).
const CLUB_RINNOVO_ANNUO = Number(dashboardSettings.rinnovo_club_annuo || 3500)
const mediaMensileClub = CLUB_RINNOVO_ANNUO / 12
const CLUB_CICLO_INIZIO = new Date(2026, 9, 1) // 1 ottobre 2026
const oggiClub = new Date()
let meseCicloClub = 0
let accantonamentoClub = 0
if (oggiClub >= CLUB_CICLO_INIZIO) {
  const mesiTrascorsiClub = (oggiClub.getFullYear() - CLUB_CICLO_INIZIO.getFullYear()) * 12 + (oggiClub.getMonth() - CLUB_CICLO_INIZIO.getMonth()) + 1
  meseCicloClub = ((mesiTrascorsiClub - 1) % 12) + 1
  accantonamentoClub = mediaMensileClub * meseCicloClub
}
// Accantonamenti a rate. I pagamenti reali finiscono anche in Contabilità quando li fai:
// l'accantonamento sintetico resta prudenziale e gli avvisi continuano a seguire le scadenze.

// Massimiliano Università: 500 € al mese (250 € fino a novembre 2026), unica scadenza il giorno 13.
const sommaRate = (lista) => lista.reduce((s, r) => s + r.amount, 0)
const giornoFiglio = new Date().getDate()
const accantonamentoFiglio = sommaRate(FIGLIO_SCHEDULE.filter(r => r.day <= giornoFiglio))
const totaleMensileFiglio = sommaRate(FIGLIO_SCHEDULE)
const residuoMensileFiglio = daPagareTotale(pianoFiglio, dashboardSettings)
const rateFiglioDaPagare = rateAperte(pianoFiglio, dashboardSettings)

// Paolo (collaboratore, bisettimanale): non ancora operativo -> non conta finché non lo attivi.
const PAOLO_ATTIVO = !!dashboardSettings.paolo_attivo
const PAOLO_R15 = Number(dashboardSettings.paolo_r15 ?? 1000)
const PAOLO_R30 = Number(dashboardSettings.paolo_r30 ?? 1000)
const PAOLO_SCHEDULE = [
  { day: 15, amount: PAOLO_R15, key: 'paolo_r15_pagato_mese', label: 'giorno 15' },
  { day: 30, amount: PAOLO_R30, key: 'paolo_r30_pagato_mese', label: 'giorno 30' },
]
const accantonamentoPaolo = PAOLO_ATTIVO ? sommaRate(PAOLO_SCHEDULE.filter(r => r.day <= new Date().getDate())) : 0
const totaleMensilePaolo = sommaRate(PAOLO_SCHEDULE)
const residuoPaolo = PAOLO_ATTIVO ? daPagareTotale(PAOLO_SCHEDULE, dashboardSettings) : 0
const ratePaoloDaPagare = PAOLO_ATTIVO ? rateAperte(PAOLO_SCHEDULE, dashboardSettings) : []

// Michela: 260 € ogni lunedì. Lo schedule nasce dal calendario del mese corrente:
// 4 lunedì = 1.040 €, 5 lunedì = 1.300 €.
const lunediMichela = lunediDelMese(oggiLocale().slice(0, 7))
const MICHELA_SCHEDULE = rateMichelaDelMese(oggiLocale().slice(0, 7))
const accantonamentoMichela = sommaRate(MICHELA_SCHEDULE.filter(r => r.day <= new Date().getDate()))
const totaleMensileMichela = sommaRate(MICHELA_SCHEDULE)
const residuoMensileMichela = daPagareTotale(rateMichelaDelMese, dashboardSettings)
const rateMichelaDaPagare = rateAperte(rateMichelaDelMese, dashboardSettings)

// Servizi software: 22 € al mese ciascuno. L'intero importo è accantonato dal 1° del mese;
// quando viene segnato Pagato sparisce dagli accantonamenti perché l'uscita reale è già nei wallet.
// 23/10/2026: aggiunto API-Football (19 € al mese, scade il 23), conta dal mese di novembre 2026 ('dal' = primo mese in cui compare).
// 09/11/2026: aggiunto Sbostats (9,99 € al mese, scade il 9), conta dal mese di dicembre 2026.
const MESE_ORA_SERVIZI = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
const SERVIZI_SCHEDULE = SERVIZI_TUTTI.filter(x => !x.dal || x.dal <= MESE_ORA_SERVIZI)
const totaleMensileServizi = sommaRate(SERVIZI_SCHEDULE.filter(x => !servizioSospeso(sospensioni, x.key)))
const rateServiziDaPagare = rateAperte(pianoServizi, dashboardSettings)
const accantonamentoServizi = daPagareTotale(pianoServizi, dashboardSettings)

// Antonello: 1.050€ ogni 3 mesi (350€/mese equivalente). Settembre 2026 già pagato/in Contabilità,
// quindi il ciclo sintetico parte da ottobre 2026. Prossime rate reali: dic 2026, mar 2027, giu 2027,
// poi il contratto finisce -> da luglio 2027 in poi l'accantonamento torna a 0 in automatico.
const ANTONELLO_IMPORTO = Number(dashboardSettings.antonello_importo_trimestrale ?? 1050)
const ANTONELLO_INIZIO = new Date(2026, 9, 1)
const ANTONELLO_FINE = new Date(2027, 5, 30, 23, 59, 59)   // 28/11/2026: il 30 giugno è compreso tutto
const oggiAntonello = new Date()
let meseCicloAntonello = 0
let accantonamentoAntonello = 0
let antonelloTrimestrePagato = false
if (oggiAntonello >= ANTONELLO_INIZIO && oggiAntonello <= ANTONELLO_FINE) {
  const mesiTrascorsiAntonello = (oggiAntonello.getFullYear() - ANTONELLO_INIZIO.getFullYear()) * 12 + (oggiAntonello.getMonth() - ANTONELLO_INIZIO.getMonth()) + 1
  meseCicloAntonello = ((mesiTrascorsiAntonello - 1) % 3) + 1
  // 01/12/2026: se la rata di fine trimestre è segnata «Pagato», il trimestre non è più da accantonare
  // (i soldi sono già usciti dal wallet). Riparte da 1/3 il primo mese del trimestre dopo.
  const fineTrimestre = new Date(oggiAntonello.getFullYear(), oggiAntonello.getMonth() + 3 - meseCicloAntonello, 1).toLocaleDateString('sv-SE').slice(0, 7)
  antonelloTrimestrePagato = pagataPer(dashboardSettings, 'antonello_pagato_trimestre', fineTrimestre)
  accantonamentoAntonello = antonelloTrimestrePagato ? 0 : (ANTONELLO_IMPORTO / 3) * meseCicloAntonello
}
// 28/11/2026: le rate trimestrali non pagate restano (e restano accantonate) anche dopo la fine del mese e del contratto
const pianoAntonello = pianoRata('antonello_pagato_trimestre')
const antonelloDaPagare = rateAperte(pianoAntonello, dashboardSettings, oggiLocale(), inizioRata('antonello_pagato_trimestre'))
accantonamentoAntonello += arretrati(pianoAntonello, dashboardSettings, oggiLocale(), inizioRata('antonello_pagato_trimestre'))

// 22/12/2026: rateizzazione, scadenza il 15 da gennaio 2027. Accantonato = rata del mese non pagata + arretrati.
const rateizzazioneMese = pianoRateizzazione(oggiLocale().slice(0, 7))[0] || null
const accantonamentoRateizzazione = daPagareTotale(pianoRateizzazione, dashboardSettings, oggiLocale(), RATEIZZAZIONE_DAL)
const rateizzazioneDaPagare = rateAperte(pianoRateizzazione, dashboardSettings, oggiLocale(), RATEIZZAZIONE_DAL)

// 29/10/2026 (Sergio): l'obiettivo mensile del banner "SPESE COPERTE" = media delle spese programmate (Contabilità)
// + le spese MENSILI di accantonamento: royalty, club (rinnovo/12), Massimiliano, Paolo (solo se attivo), Michela, servizi software, Antonello (trimestrale/3, solo nel periodo del contratto).
const accantonamentiMensiliObiettivo =
  Number(mediaMensileRoyalty || 0) +
  Number(mediaMensileClub || 0) +
  Number(totaleMensileFiglio || 0) +
  (PAOLO_ATTIVO ? Number(totaleMensilePaolo || 0) : 0) +
  Number(totaleMensileMichela || 0) +
  Number(totaleMensileServizi || 0) +
  Number(rateizzazioneMese?.amount || 0) +
  ((new Date() >= ANTONELLO_INIZIO && new Date() <= ANTONELLO_FINE) ? ANTONELLO_IMPORTO / 3 : 0)
const obiettivoMensileSpese = mediaMensileResidua + accantonamentiMensiliObiettivo

const accantonamentiAvvisiCount = rateFiglioDaPagare.length + ratePaoloDaPagare.length + rateMichelaDaPagare.length + rateServiziDaPagare.length + antonelloDaPagare.length + rateizzazioneDaPagare.length +
  royaltyCalc.avvisi.filter(a => a.giorniRitardo >= 0).length

// 13/11/2026 (Sergio): gli accantonamenti in scadenza (rate non ancora segnate "Pagato") compaiono anche nel riquadro rosso
// "Avvisi scadenze" della Dashboard: quelle già scadute o di oggi, e quelle che scadono nei prossimi 3 giorni.
// diff = giorno della rata - oggi (negativo = in ritardo). Il royalty ha già le sue righe e non è qui.
const accantonamentiScadenze = (() => {
  const oggiIso = oggiLocale()
  const out = []
  const aggiungi = (chi, piano, inizio) => [
    ...rateAperte(piano, dashboardSettings, oggiIso, inizio),
    ...rateInArrivo(piano, dashboardSettings, oggiIso, inizio),
  ].forEach(r => {
    const diff = Math.round((new Date(r.scadenza + 'T12:00:00') - new Date(oggiIso + 'T12:00:00')) / 86400000)
    if (diff > 3) return
    out.push({ id: r.id, key: r.key, chi: r.nome || chi, importo: r.amount, etichetta: r.label, diff, pagabile: r.pagabile })
  })
  aggiungi('Massimiliano Università', pianoFiglio)
  if (PAOLO_ATTIVO) aggiungi('Paolo', PAOLO_SCHEDULE)
  aggiungi('Michela', rateMichelaDelMese)
  aggiungi('Servizio', pianoServizi)
  aggiungi('Rateizzazione', pianoRateizzazione, RATEIZZAZIONE_DAL)
  // Antonello: preavviso solo dal giorno della rata, come prima
  antonelloDaPagare.forEach(r => out.push({ id: r.id, key: r.key, chi: 'Antonello', importo: r.amount, etichetta: r.label, diff: Math.round((new Date(r.scadenza + 'T12:00:00') - new Date(oggiIso + 'T12:00:00')) / 86400000), pagabile: r.pagabile }))
  return out.sort((a, b) => a.diff - b.diff)
})()

// Totale "da pagare questo mese" mostrato in Dashboard e in cima al tab Accantonamenti:
// parte dal totale mensile pieno e scala solo quando segni "Pagato" (non quando passa il giorno).
// Royalty e Club restano invariati: Royalty scala gi\xe0 da s\xe9 coi pagamenti registrati nella tab Clienti, Club non ha un pulsante "pagato".
// Risparmi Samu e Massi: saldo dal conto deposito (risparmi_movimenti). Dal 23/09/2026 fa parte degli accantonamenti.
const risparmiSamuMassi = calcolaRisparmi(risparmiMovimenti, risparmiTassi).totale
const accantonamentiDaPagareTotale =
  risparmiSamuMassi +
  accantonamentoRoyalty +
  accantonamentoClub +
  residuoMensileFiglio +
  residuoPaolo +
  residuoMensileMichela +
  accantonamentoServizi +
  accantonamentoAntonello +
  accantonamentoRateizzazione

// I risparmi di Samu e Massi sono già dentro accantonamentiDaPagareTotale
const cassaDisponibile =
  totaleCassa -
  prelievoDelMese -
  accantonamentiDaPagareTotale

// 02/01/2027 · CASSA LIBERA NEI PERIODI: l'app scrive sul server accantonato e spese previste (le detrazioni della Cassa disponibile)
// ogni volta che cambiano e ogni 20 minuti finché è aperta; la chiusura di mezzanotte le legge e le salva nel periodo.
// Scrive solo l'admin (il server risponde 403 agli altri e da lì in poi smetto di provarci).
const detrazAccantonato = Math.round(Number(accantonamentiDaPagareTotale || 0) * 100) / 100
const detrazSpese = Math.round(Number(prelievoDelMese || 0) * 100) / 100
const detrazioniPronte = !loading && dashboardSettings.id != null
const detrazioniRef = useRef({ accantonato: 0, spese_previste: 0, pronte: false, vietato: false })
detrazioniRef.current.accantonato = detrazAccantonato
detrazioniRef.current.spese_previste = detrazSpese
detrazioniRef.current.pronte = detrazioniPronte
const inviaDetrazioni = useCallback(async () => {
  const d = detrazioniRef.current
  if (!d.pronte || d.vietato) return
  try {
    const r = await fetch('/api/accantonato', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accantonato: d.accantonato, spese_previste: d.spese_previste }) })
    if (r.status === 403 || r.status === 401) d.vietato = true
    else if (!r.ok) console.warn('Detrazioni non salvate:', (await r.json().catch(() => ({}))).error || r.status)
  } catch { /* rete assente: riprovo al prossimo giro */ }
}, [])
useEffect(() => {
  if (!detrazioniPronte) return
  const t = setTimeout(inviaDetrazioni, 4000)
  return () => clearTimeout(t)
}, [detrazioniPronte, detrazAccantonato, detrazSpese, inviaDetrazioni])
useEffect(() => {
  const ogni20 = setInterval(inviaDetrazioni, 20 * 60 * 1000)
  const alRitorno = () => { if (document.visibilityState === 'visible') inviaDetrazioni() }
  document.addEventListener('visibilitychange', alRitorno)
  return () => { clearInterval(ogni20); document.removeEventListener('visibilitychange', alRitorno) }
}, [inviaDetrazioni])

const targetCassa = Number(dashboardSettings.target_cassa || 0)
const mancaAlTarget = targetCassa > 0 ? targetCassa - cassaDisponibile : 0
const targetRaggiunto = targetCassa > 0 && cassaDisponibile >= targetCassa
  const totaleBooksFiltrati = useMemo(() => filteredBooks.reduce((t, b) => t + Number(b.saldo || 0), 0), [filteredBooks])
  const totaleWalletsFiltrati = useMemo(() => filteredWallets.reduce((t, w) => t + Number(w.saldo || 0), 0), [filteredWallets])
  const ultimeTransazioni = useMemo(() => transactions.slice(0, 8), [transactions])
  const topBooks = useMemo(() => [...books].sort((a, b) => Number(b.saldo || 0) - Number(a.saldo || 0)).slice(0, 5), [books])
  const topWallets = useMemo(() => [...wallets].sort((a, b) => Number(b.saldo || 0) - Number(a.saldo || 0)).slice(0, 5), [wallets])
  const walletsOrdinati = useMemo(() => [...wallets].sort((a, b) => (a.intestatario || '').localeCompare(b.intestatario || '') || (a.nome || '').localeCompare(b.nome || '')), [wallets])

  function renderOrigineSelect() {
    if (txForm.tipo === 'versa') {
      return <SelectCercabile name='da_id' value={txForm.da_id} onChange={handleTransactionChange} style={input} placeholder='Seleziona wallet origine' options={walletsOrdinati.map((wallet) => ({ value: wallet.id, label: getEntityLabel(wallet) }))} />
    }
    if (txForm.tipo === 'preleva' && txForm.da_tipo === 'book') {
      return <SelectCercabile name='da_id' value={txForm.da_id} onChange={handleTransactionChange} style={input} placeholder='Seleziona book origine' options={books.map((book) => ({ value: book.id, label: getEntityLabel(book) }))} />
    }
    if (txForm.tipo === 'preleva' && txForm.da_tipo === 'wallet') {
      return <>
        <SelectCercabile name='da_id' value={txForm.da_id} onChange={handleTransactionChange} style={input} placeholder='Seleziona wallet origine' options={walletsOrdinati.map((wallet) => ({ value: wallet.id, label: getEntityLabel(wallet) }))} />
        <select name='categoria_spesa' value={txForm.categoria_spesa} onChange={handleTransactionChange} style={{ ...input, borderColor: txForm.categoria_spesa ? 'rgba(56,189,248,0.6)' : 'rgba(51,65,85,0.6)', color: txForm.categoria_spesa ? '#38bdf8' : '#94a3b8' }}>
          <option value=''>📂 Categoria spesa (opzionale)</option>
          <option value='Auto'>🚗 Auto</option>
          <option value='Alimentari'>🛒 Alimentari</option>
          <option value='Ristoranti/Svago/Viaggi'>✈️ Ristoranti/Svago/Viaggi</option>
          <option value='Abbigliamento'>👕 Abbigliamento</option>
          <option value='Salute/Farmacia'>💊 Salute/Farmacia</option>
          <option value='Tecnologia/Abbonamenti'>📱 Tecnologia/Abbonamenti</option>
          <option value='Famiglia'>👨‍👩‍👦 Famiglia</option>
          <option value='Attività Lavorativa'>💼 Attività Lavorativa</option>
          <option value='Altro'>📦 Altro</option>
          <option value='Spese Personali Sergio'>🚬 Spese Personali Sergio</option>
        </select>
      </>
    }
    if (txForm.tipo === 'trasferisci') {
      return <SelectCercabile name='da_id' value={txForm.da_id} onChange={handleTransactionChange} style={input} placeholder='Seleziona wallet origine' options={walletsOrdinati.map((wallet) => ({ value: wallet.id, label: getEntityLabel(wallet) }))} />
    }
    return null
  }

  function renderDestinazioneSelect() {
    if (txForm.tipo === 'versa') {
      const walletOrigine = wallets.find((w) => String(w.id) === String(txForm.da_id))
      const booksCompatibili = walletOrigine ? books.filter((book) => isSameOwner(book.intestatario, walletOrigine.intestatario)) : []
      return <SelectCercabile name='a_id' value={txForm.a_id} onChange={handleTransactionChange} style={input} placeholder={walletOrigine ? 'Seleziona book destinazione' : 'Prima seleziona wallet origine'} options={booksCompatibili.map((book) => ({ value: book.id, label: getEntityLabel(book) }))} />
    }
    if (txForm.tipo === 'preleva' && txForm.da_tipo === 'book') {
      const bookOrigine = books.find((b) => String(b.id) === String(txForm.da_id))
      const walletsCompatibili = bookOrigine ? walletsOrdinati.filter((wallet) => isSameOwner(wallet.intestatario, bookOrigine.intestatario)) : []
      return <SelectCercabile name='a_id' value={txForm.a_id} onChange={handleTransactionChange} style={input} placeholder={bookOrigine ? 'Seleziona wallet destinazione' : 'Prima seleziona book origine'} options={walletsCompatibili.map((wallet) => ({ value: wallet.id, label: getEntityLabel(wallet) }))} />
    }
    if (txForm.tipo === 'trasferisci') {
      const walletsDisponibili = walletsOrdinati.filter((wallet) => String(wallet.id) !== String(txForm.da_id))
      return <SelectCercabile name='a_id' value={txForm.a_id} onChange={handleTransactionChange} style={input} placeholder={txForm.da_id ? 'Seleziona wallet destinazione' : 'Prima seleziona wallet origine'} options={walletsDisponibili.map((wallet) => ({ value: wallet.id, label: getEntityLabel(wallet) }))} />
    }
    return null
  }

  const badge = (tipo) => ({
    display: 'inline-flex',
    alignItems: 'center',
    padding: '6px 10px',
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 800,
    background: tipo === 'versa' ? 'rgba(34,197,94,0.16)' : tipo === 'preleva' ? 'rgba(59,130,246,0.16)' : tipo === 'trasferisci' ? 'rgba(168,85,247,0.16)' : 'rgba(249,115,22,0.16)',
    color: tipo === 'versa' ? '#86efac' : tipo === 'preleva' ? '#93c5fd' : tipo === 'trasferisci' ? '#d8b4fe' : '#fdba74',
    border: tipo === 'versa' ? '1px solid rgba(34,197,94,0.35)' : tipo === 'preleva' ? '1px solid rgba(59,130,246,0.35)' : tipo === 'trasferisci' ? '1px solid rgba(168,85,247,0.35)' : '1px solid rgba(249,115,22,0.35)'
  })

  const StatCard = ({ label, value, sub, accent = '#38bdf8' }) => (
    <div style={{ ...statCard, borderColor: `${accent}55` }}>
      <div style={statLabel}>{label}</div>
      <div style={statValue}>{value}</div>
      <div style={statSub}>{sub}</div>
    </div>
  )

  if (loading) return <div style={loadingScreen}><div style={loadingCard}>Caricamento in corso...</div></div>

 return (
    <div className="pt-mobile" style={container}>
      <AvvisoManuale />
      <AvvisoHunterbet onApri={() => apriSezioneProfilazione('hunterbet-masaniello')} />
     {message && (
  <div style={{
    position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)',
    background: 'rgba(15,23,42,0.97)', border: '1px solid rgba(56,189,248,0.4)',
    color: '#f8fafc', padding: '10px 24px', borderRadius: 12, zIndex: 9999,
    fontSize: 13, fontWeight: 600, boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
    whiteSpace: 'nowrap'
  }}>{message}</div>
)} 
      <style>{`
        @keyframes blinkBorder {
          0%, 100% { border-color: #ef4444; }
          50% { border-color: transparent; }
          }
@keyframes blinkPrevisto {
  0%, 100% { box-shadow: 0 0 0px rgba(59,130,246,0); }
  50%       { box-shadow: 0 0 10px rgba(59,130,246,0.55); }
}
        }
      `}</style>
      <div style={pageWrap}>
        {aspetto.headerCompatto ? (
        <header style={header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img src="/WhatsApp Image 2026-05-23 at 22.05.05.jpeg" alt="SGM Logo" style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover' }} />
            <div>
              <h1 style={title}>Profit Tracker - La scalata al SUCCESSO</h1>
              <p style={subtitle}>books · wallets · transactions</p>
            </div>
          </div>
          <MenuIntestazione stile={tabButton} testoCopyright="© Sergio Apicella — Tutti i diritti riservati" />
        </header>
        ) : (
        <header style={header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <img src="/WhatsApp Image 2026-05-23 at 22.05.05.jpeg" alt="SGM Logo" style={{ width: 80, height: 80, borderRadius: 14, objectFit: 'cover' }} />
            <div>
              <h1 style={title}>Profit Tracker - La scalata al SUCCESSO</h1>
              <p style={subtitle}>books · wallets · transactions</p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <a href="/" style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
              borderRadius: 10, border: '1px solid rgba(255,255,255,0.15)',
              background: 'rgba(255,255,255,0.05)', color: '#e8ecf5',
              fontWeight: 700, fontSize: 12, textDecoration: 'none',
            }}>🏠 Home</a>
            <a href="/admin/pronostici-manuale" style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
              borderRadius: 10, border: '1px solid rgba(200,241,53,0.4)',
              background: 'rgba(200,241,53,0.08)', color: '#c8f135',
              fontWeight: 700, fontSize: 12, textDecoration: 'none',
            }}>🎾 Esito manuale pronostici</a>
            <a href="/iscritti" style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
              borderRadius: 10, border: '1px solid rgba(56,139,253,0.4)',
              background: 'rgba(56,139,253,0.08)', color: '#388BFD',
              fontWeight: 700, fontSize: 12, textDecoration: 'none',
            }}>👥 Iscritti</a>
            <div style={copyrightBox}>© Sergio Apicella — Tutti i diritti riservati</div>
          </div>
        </header>
        )}

        <div style={{ display: 'flex', alignItems: 'stretch', gap: 10, marginBottom: 12 }}>
          {guadagnoCorrente >= obiettivoMensileSpese && obiettivoMensileSpese > 0 && (
            <div style={{ flex: 1, background: 'linear-gradient(135deg, rgba(34,197,94,0.15), rgba(16,185,129,0.10))', border: '2px solid rgba(34,197,94,0.5)', borderRadius: 14, padding: '12px 20px', display: 'flex', alignItems: 'center', gap: 12, animation: 'blinkPrevisto 2s ease-in-out infinite' }}>
              <span style={{ fontSize: 28 }}>🏆</span>
              <div>
                <div style={{ color: '#22c55e', fontWeight: 900, fontSize: 15 }}>BRAVO! SPESE COPERTE PER QUESTO MESE!</div>
                <div style={{ color: '#86efac', fontSize: 12, marginTop: 2 }}>Profitto {formatCurrency(guadagnoCorrente)} · Obiettivo {formatCurrency(obiettivoMensileSpese)} (spese {formatCurrency(mediaMensileResidua)} + accantonamenti {formatCurrency(accantonamentiMensiliObiettivo)}) · Sei a +{formatCurrency(guadagnoCorrente - obiettivoMensileSpese)} 💪</div>
              </div>
            </div>
          )}
          <div style={{ flex: '0 0 260px', border: `1px solid ${targetRaggiunto ? 'rgba(34,197,94,0.5)' : 'rgba(168,85,247,0.5)'}`, background: targetRaggiunto ? 'rgba(34,197,94,0.08)' : 'rgba(168,85,247,0.06)', color: '#f8fafc', padding: '10px 16px', borderRadius: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: targetRaggiunto ? '#22c55e' : '#a855f7', marginBottom: 6, letterSpacing: 1 }}>🎯 TARGET CASSA</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type='text'
                defaultValue={targetCassa ? targetCassa.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''}
                placeholder='Es. 100.000,00'
                onFocus={(e) => { e.target.value = targetCassa || '' }}
                onBlur={(e) => {
                  updateDashboardSetting('target_cassa', e.target.value)
                  const num = parseEuroInput(e.target.value)
                  if (!isNaN(num)) e.target.value = num.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur() }}
                style={{ background: 'transparent', border: 'none', borderBottom: `1px solid ${targetRaggiunto ? 'rgba(34,197,94,0.5)' : 'rgba(168,85,247,0.5)'}`, color: '#f8fafc', fontWeight: 800, fontSize: 16, width: 130, outline: 'none', padding: '2px 0' }}
              />
              <span style={{ color: '#94a3b8', fontSize: 14 }}>€</span>
            </div>
            {targetCassa > 0 && (
              <div style={{ marginTop: 6 }}>
                {targetRaggiunto
                  ? <span style={{ color: '#22c55e', fontWeight: 900, fontSize: 13 }}>🎉 TARGET RAGGIUNTO! +{formatCurrency(cassaDisponibile - targetCassa)}</span>
                  : <span style={{ color: '#f87171', fontWeight: 900, fontSize: 14, animation: 'blinkPrevisto 1.5s ease-in-out infinite' }}>Mancano {formatCurrency(mancaAlTarget)} 🔥</span>
                }
              </div>
            )}
          </div>
        </div>

        {message && <div style={successBox}>{message}</div>}

        {slotPopup !== null && <SlotConsigliate contesto={slotPopup || null} onClose={() => setSlotPopup(null)} />}
        {showAgendaPopup && (() => {
          const giorno = new Date().getDay()
          const giornoLabel = ['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'][giorno]
          const bookiConAzioni = books
            .filter(b => b.profilo_livello === 'attivo' || (b.profilo_livello && b.profilo_livello.startsWith('mantenimento')))
            .map(b => ({ book: b, agenda: getAzioniOggi(b) }))
            .filter(x => x.agenda !== null)
          return (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: 16 }}>
              <div style={{ width: '100%', maxWidth: 560, background: 'linear-gradient(180deg,rgba(15,23,42,0.99),rgba(2,6,23,1))', border: '1px solid rgba(51,65,85,0.95)', borderRadius: 22, padding: 24, maxHeight: '80vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <div>
                    <h2 style={{ margin: 0, color: '#f8fafc', fontSize: 18 }}>📋 Agenda di oggi — {giornoLabel}</h2>
                    <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: 13 }}>{bookiConAzioni.filter(x=>x.agenda.tipo==='attivo').length} attivi · {bookiConAzioni.filter(x=>x.agenda.tipo!=='attivo').length} mantenimento · {bookiConAzioni.length} totali</p>
                  </div>
                  <button style={{ border: '1px solid rgba(71,85,105,0.95)', background: 'rgba(15,23,42,0.82)', color: '#e2e8f0', width: 38, height: 38, borderRadius: 12, cursor: 'pointer', fontSize: 18 }}
                    onClick={() => { setShowAgendaPopup(false); setAgendaVista(true); localStorage.setItem('agendaVistaData', new Date().toISOString().split('T')[0]) }}>×</button>
                </div>
                {(() => {
                  const nomiProf = new Set(bookiConAzioni.filter(x => x.book.profilo_livello === 'attivo').map(x => x.book.nome))
                  const varBook = (b) => { const vv = getVariantiProfilazione(b.nome) || []; return vv.length ? (getVarianteProfilazione(b)?.label || '') : '' }
                  const voci = profiliamoVoci.filter(v => nomiProf.has(v.book))
                  const senza = [...nomiProf].filter(n => !voci.some(v => v.book === n))
                  return (
                    <div style={{ marginBottom: 14, border: '1px solid rgba(16,185,129,0.45)', background: 'rgba(16,185,129,0.07)', borderRadius: 14, padding: '10px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <b style={{ color: '#6ee7b7', fontSize: 13 }}>📣 Profiliamo oggi</b>
                        <span style={{ color: '#94a3b8', fontSize: 11 }}>{profiliamoInfo.caricando ? 'Lucy sta leggendo…' : `${voci.length} book con indicazioni${profiliamoInfo.quando ? ` · letto alle ${profiliamoInfo.quando}` : ''}`}</span>
                        <button disabled={profiliamoInfo.caricando} onClick={() => caricaProfiliamoAgenda(true)} style={{ marginLeft: 'auto', background: '#334155', color: 'white', border: 0, borderRadius: 8, padding: '3px 9px', fontWeight: 800, fontSize: 11, cursor: 'pointer' }}>↻ Aggiorna</button>
                      </div>
                      {profiliamoInfo.errore && <div style={{ color: '#fca5a5', fontSize: 12, marginTop: 6 }}>⚠️ {profiliamoInfo.errore}</div>}
                      {voci.map(v => {
                        const clienti = bookiConAzioni.filter(x => x.book.profilo_livello === 'attivo' && x.book.nome === v.book && varBook(x.book) === (v.variante || '')).map(x => x.book.intestatario).filter(Boolean)
                        return (
                          <div key={v.id || v.book} style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(51,65,85,0.6)' }}>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                              <b style={{ color: '#f8fafc', fontSize: 13 }}>{v.book}{v.variante ? <span style={{ color: '#93c5fd', fontWeight: 600, fontSize: 11 }}> · {v.variante}</span> : null}</b>
                              <span style={{ color: '#94a3b8', fontSize: 11 }}>{clienti.length} {clienti.length === 1 ? 'cliente' : 'clienti'}: {clienti.slice(0, 6).join(', ')}{clienti.length > 6 ? '…' : ''}</span>
                              {v.link && <a href={v.link} target="_blank" rel="noreferrer" style={{ color: '#4ade80', fontSize: 11 }}>↗ messaggio</a>}
                            </div>
                            <div style={{ color: '#e2e8f0', fontSize: 13, marginTop: 2, whiteSpace: 'pre-wrap' }}>{v.azione}</div>
                            {v.altraVariante && <div style={{ marginTop: 4, color: '#bfdbfe', background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.5)', borderRadius: 8, padding: '4px 8px', fontSize: 12 }}>ℹ️ Profiliamo parla della variante «{v.altraVariante}»: questi clienti seguono «{v.variante}». Non è uno scostamento; se vuoi passarli a «{v.altraVariante}» cambia la variante in Profilazione.</div>}
                            {v.scostamento && <div style={{ marginTop: 4, color: '#fecaca', background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.5)', borderRadius: 8, padding: '4px 8px', fontSize: 12 }}>⚠️ Si discosta dal protocollo: {v.scostamento}</div>}
                          </div>
                        )
                      })}
                      {senza.length > 0 && <div style={{ marginTop: 8, color: '#94a3b8', fontSize: 11 }}>Nessuna indicazione di Profiliamo per: {senza.join(', ')} → vale il protocollo di Lucy (sotto).</div>}
                      {!profiliamoInfo.caricando && !profiliamoInfo.errore && nomiProf.size > 0 && voci.length === 0 && <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 6 }}>{profiliamoInfo.nota || 'Nessuna indicazione trovata nei messaggi recenti.'}</div>}
                    </div>
                  )
                })()}
                {bookiConAzioni.length === 0 ? (
                  <div style={{ color: '#94a3b8', textAlign: 'center', padding: '24px 0' }}>Nessuna azione prevista per oggi 🎉</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {(() => {
                      const gruppi = {}
                      bookiConAzioni.forEach(({ book, agenda }) => {
                        agenda.azioni.forEach(az => {
                          if (!gruppi[az]) gruppi[az] = []
                          gruppi[az].push(book)
                        })
                      })
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {Object.entries(gruppi).map(([azione, bookList]) => {
                            const perBook = {}
                            bookList.forEach(b => {
                              if (!perBook[b.nome]) perBook[b.nome] = []
                              perBook[b.nome].push(b.intestatario)
                            })
                            const isOpen = popupAperto === azione
                            return (
                              <div key={azione} style={{ background: 'rgba(11,18,32,0.8)', border: `1px solid ${isOpen ? 'rgba(56,189,248,0.4)' : 'rgba(51,65,85,0.75)'}`, borderRadius: 12, overflow: 'hidden' }}>
                                <div onClick={() => setPopupAperto(popupAperto === azione ? null : azione)}
                                  style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', userSelect: 'none' }}>
                                  <span style={{ color: '#38bdf8', fontSize: 12, display: 'inline-block', transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}>▶</span>
                                  <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: 13 }}>{azione}{parlaDiSlot(azione) && <PulsanteSlot onClick={() => setSlotPopup(azione)} />}</span>
                                  <span style={{ marginLeft: 'auto', fontSize: 11, background: 'rgba(56,189,248,0.12)', color: '#38bdf8', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>{bookList.length}</span>
                                </div>
                                {isOpen && (
                                  <div style={{ padding: '4px 14px 10px', borderTop: '1px solid rgba(51,65,85,0.4)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                                    {Object.entries(perBook).map(([bookNome, intestatari]) => (
                                      <div key={bookNome} style={{ fontSize: 12, color: '#cbd5e1', padding: '2px 0' }}>
                                        <span style={{ color: '#38bdf8', fontWeight: 700 }}>{bookNome}</span>
                                        <span style={{ color: '#64748b' }}> — </span>
                                        <span style={{ color: '#94a3b8' }}>{intestatari.join(', ')}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )
                    })()}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
                  <button style={{ padding: '10px 18px', borderRadius: 12, border: '1px solid rgba(51,65,85,0.95)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: 13 }}
                    onClick={() => { setShowAgendaPopup(false); setAgendaVista(true); localStorage.setItem('agendaVistaData', new Date().toISOString().split('T')[0]) }}>Chiudi</button>
                  <button style={{ padding: '10px 18px', borderRadius: 12, border: 'none', background: '#1D4ED8', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}
                    onClick={() => { setShowAgendaPopup(false); setAgendaVista(true); setActiveTab('profilazione'); localStorage.setItem('agendaVistaData', new Date().toISOString().split('T')[0]) }}>Vai a Profilazione →</button>
                </div>
              </div>
            </div>
          )
        })()}
        {errorMessage && <div style={errorBox}>{errorMessage}</div>}

        {(() => { const p = pausaProfAttiva(); if (!p) return null; const d = x => String(x).split('-').reverse().join('/'); return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12, padding: '10px 16px', borderRadius: 14, border: '2px solid rgba(251,191,36,0.6)', background: 'linear-gradient(135deg, rgba(251,191,36,0.14), rgba(217,119,6,0.08))' }}>
            <span style={{ fontSize: 22 }}>⏸</span>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ color: '#fbbf24', fontWeight: 900, fontSize: 15 }}>PROFILAZIONE {p.modo === 'totale' ? 'IN PAUSA (TUTTO)' : 'SPORT IN PAUSA'}</div>
              <div style={{ color: '#fde68a', fontSize: 12, marginTop: 2 }}>Dal {d(p.inizio)}{p.ripresa_prevista ? ` · ripresa automatica il ${d(p.ripresa_prevista)}` : ' · finché non riprendi'}{p.modo === 'sport' ? ' · slot e casinò continuano' : ''} · cicli e scadenze slittano dei giorni di pausa</div>
            </div>
            <button onClick={riprendiProf} style={{ background: '#16a34a', color: 'white', border: 0, borderRadius: 10, padding: '9px 16px', fontWeight: 900, fontSize: 13, cursor: 'pointer' }}>▶ Riprendi</button>
          </div>
        ) })()}

        {scatto && (() => {
          const clienti0 = [...new Set(books.map(b => String(b.intestatario || '').trim()).filter(n => n && !clienteTerminato(n)))].sort((a, b) => a.localeCompare(b))
          const q = scatto.cerca.trim().toLowerCase()
          const lista = q ? clienti0.filter(n => n.toLowerCase().includes(q)) : clienti0
          const r = scatto.risultato
          return (
            <div onClick={() => setScatto(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.8)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <div onClick={e => e.stopPropagation()} style={{ background: '#0f172a', border: '1px solid #475569', borderRadius: 16, padding: 18, width: scatto.tutti ? 'min(1100px, 100%)' : 'min(760px, 100%)', maxHeight: '90vh', overflowY: 'auto', color: '#e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <div style={{ fontSize: 16, fontWeight: 900 }}>📷 {scatto.tutti ? 'Screenshot di tutti i telefoni' : 'Screenshot di un telefono'}</div>
                  <button onClick={() => setScatto(null)} style={{ background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 8, padding: '6px 10px', cursor: 'pointer' }}>Chiudi</button>
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>Fotografa lo schermo così com'è. L'immagine viene salvata nella <b>Galleria del telefono</b> (cartella Screenshots, per allegarla da lì) e la puoi <b>scaricare sul PC</b> da qui.</div>
                {!r && !scatto.tutti && <>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
                    <button disabled={!!scatto.inCorso || !lista.length} onClick={() => screenshotTutti(lista)} style={{ background: '#16a34a', color: 'white', border: 0, borderRadius: 10, padding: '9px 16px', fontWeight: 900, cursor: 'pointer', opacity: (scatto.inCorso || !lista.length) ? 0.5 : 1 }}>📷 Tutti i telefoni ({lista.length})</button>
                    <span style={{ fontSize: 11, color: '#94a3b8' }}>{q ? 'Solo i clienti filtrati qui sotto. ' : ''}Un comando per cliente, tutti insieme: le miniature arrivano man mano.</span>
                  </div>
                  <input autoFocus placeholder="Cerca cliente…" value={scatto.cerca} onChange={e => setScatto({ ...scatto, cerca: e.target.value })} style={{ background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 8, padding: '7px 9px', fontSize: 13, width: '100%' }} />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 4, marginTop: 8 }}>
                    {lista.map(n => <button key={n} disabled={!!scatto.inCorso} onClick={() => screenshotTelefono(n)} style={{ textAlign: 'left', padding: '7px 10px', borderRadius: 8, border: '1px solid #334155', background: scatto.inCorso === n ? '#334155' : 'rgba(11,18,32,0.75)', color: '#e2e8f0', fontSize: 12, cursor: scatto.inCorso ? 'default' : 'pointer' }}>{scatto.inCorso === n ? '⏳ ' : '📷 '}{n}</button>)}
                  </div>
                </>}
                {scatto.tutti && (() => {
                  const t = scatto.tutti
                  const fatti = Object.keys(t.res).length
                  const ok = Object.values(t.res).filter(x => x.stato === 'ok').length
                  return (
                    <div>
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
                        <div style={{ fontSize: 13, fontWeight: 800 }}>{t.inCorso ? '⏳ ' : '✅ '}{fatti} / {t.nomi.length} · {ok} riusciti{fatti - ok > 0 ? ` · ${fatti - ok} con errore` : ''}{t.scaduto ? ' · alcuni non hanno risposto' : ''}</div>
                        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                          {ok > 0 && <button onClick={() => scaricaTuttiScreenshot(t)} style={{ background: '#16a34a', color: 'white', border: 0, borderRadius: 10, padding: '8px 14px', fontWeight: 900, cursor: 'pointer' }}>⬇️ Scarica tutti ({ok})</button>}
                          <button disabled={t.inCorso} onClick={() => setScatto({ ...scatto, tutti: null })} style={{ background: '#334155', color: 'white', border: 0, borderRadius: 10, padding: '8px 14px', fontWeight: 800, cursor: 'pointer', opacity: t.inCorso ? 0.5 : 1 }}>↩ Indietro</button>
                        </div>
                      </div>
                      <div style={{ height: 6, borderRadius: 4, background: '#1e293b', marginBottom: 10 }}><div style={{ height: 6, borderRadius: 4, background: '#22c55e', width: `${Math.round(100 * fatti / t.nomi.length)}%`, transition: 'width .3s' }} /></div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
                        {t.nomi.map(n => { const x = t.res[n]; return (
                          <div key={n} style={{ border: '1px solid #334155', borderRadius: 10, padding: 6, background: 'rgba(11,18,32,0.75)', textAlign: 'center' }}>
                            <div style={{ fontSize: 11, fontWeight: 800, marginBottom: 4, color: x?.stato === 'ko' ? '#fca5a5' : '#e2e8f0' }}>{n}</div>
                            {!x && <div style={{ fontSize: 11, color: '#64748b', padding: '30px 0' }}>{t.inCorso ? '⏳ in attesa…' : '—'}</div>}
                            {x?.stato === 'ko' && <div style={{ fontSize: 11, color: '#fca5a5', padding: '20px 0' }}>{x.motivo}</div>}
                            {x?.stato === 'ok' && x.img && <a href={x.img} download={`screenshot_${n.replace(/\s+/g, '_')}.${x.img.startsWith('data:image/png') ? 'png' : 'jpg'}`} title="Scarica"><img src={x.img} alt={n} style={{ width: '100%', borderRadius: 6, display: 'block' }} /></a>}
                          </div>) })}
                      </div>
                    </div>)
                })()}
                {r && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 13, marginBottom: 8 }}>✅ <b>{r.nome}</b> · salvato sul telefono in <b>{r.file}</b>{r.motivo ? ` · ${r.motivo}` : ''}</div>
                    {r.img && <img src={r.img} alt="" style={{ maxHeight: '60vh', maxWidth: '100%', borderRadius: 10, border: '1px solid #334155' }} />}
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 10 }}>
                      {r.img && <a href={r.img} download={`screenshot_${r.nome.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${r.img.startsWith('data:image/png') ? 'png' : 'jpg'}`} style={{ background: '#16a34a', color: 'white', borderRadius: 10, padding: '9px 16px', fontWeight: 900, textDecoration: 'none' }}>⬇️ Scarica sul PC</a>}
                      <button onClick={() => setScatto({ ...scatto, risultato: null })} style={{ background: '#334155', color: 'white', border: 0, borderRadius: 10, padding: '9px 16px', fontWeight: 800, cursor: 'pointer' }}>📷 Un altro</button>
                    </div>
                  </div>
                )}
              </div>
            </div>)
        })()}
        {rendimento && (() => {
          const r = rendimento
          const somma = (lista, chiave) => { const m = new Map(); for (const x of lista) { const k = x[chiave]; const v = m.get(k) || { nome: k, delta: 0, n: 0, auto: 0 }; v.delta += x.delta; v.n++; if (x.auto) v.auto++; m.set(k, v) } return [...m.values()].map(v => ({ ...v, delta: Math.round(v.delta * 100) / 100 })).sort((a, b) => b.delta - a.delta) }
          const base = r.cliente ? r.righe.filter(x => x.cliente === r.cliente) : r.righe
          const perCliente = somma(r.righe, 'cliente'), perBook = somma(base, 'book')
          const tot = Math.round(r.righe.reduce((a, x) => a + x.delta, 0) * 100) / 100
          const cella = v => <span style={{ color: v > 0 ? '#4ade80' : v < 0 ? '#f87171' : '#94a3b8', fontWeight: 800 }}>{v > 0 ? '+' : ''}{formatCurrency(v)}</span>
          const tab = (titolo, lista, clic) => (
            <div style={{ flex: 1, minWidth: 280 }}>
              <div style={{ fontSize: 13, fontWeight: 900, color: '#cbd5e1', margin: '4px 0 6px' }}>{titolo}</div>
              <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                <thead><tr style={{ color: '#94a3b8', textAlign: 'right' }}><th style={{ textAlign: 'left', padding: 4 }}>Nome</th><th>Correzioni</th><th style={{ paddingRight: 4 }}>Delta</th></tr></thead>
                <tbody>{lista.map(v => (
                  <tr key={v.nome} onClick={clic ? () => clic(v.nome) : undefined} style={{ textAlign: 'right', borderTop: '1px solid rgba(51,65,85,0.5)', cursor: clic ? 'pointer' : 'default', background: r.cliente === v.nome ? 'rgba(34,197,94,0.1)' : 'transparent' }}>
                    <td style={{ textAlign: 'left', padding: 4, color: '#f8fafc', fontWeight: 700 }}>{v.nome}</td><td style={{ color: '#94a3b8' }}>{v.n}{v.auto ? ` (${v.auto} auto)` : ''}</td><td style={{ paddingRight: 4 }}>{cella(v.delta)}</td>
                  </tr>))}</tbody>
              </table>
            </div>)
          return (
            <div onClick={() => setRendimento(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.8)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <div onClick={e => e.stopPropagation()} style={{ background: '#0f172a', border: '1px solid rgba(34,197,94,0.5)', borderRadius: 16, padding: 18, width: 'min(980px, 100%)', maxHeight: '88vh', overflowY: 'auto', color: '#e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                  <div style={{ fontSize: 16, fontWeight: 900, color: '#86efac' }}>📈 Rendimento · totale {cella(tot)}</div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {[['7', '7 giorni'], ['30', '30 giorni'], ['mese', 'Questo mese'], ['anno', "Quest'anno"], ['tutto', 'Tutto']].map(([k, l]) => <button key={k} onClick={() => caricaRendimento(k)} style={{ padding: '5px 10px', borderRadius: 8, fontSize: 12, fontWeight: 800, cursor: 'pointer', border: '1px solid #475569', background: r.periodo === k ? '#16a34a' : 'transparent', color: r.periodo === k ? 'white' : '#cbd5e1' }}>{l}</button>)}
                    <button onClick={() => setRendimento(null)} style={{ padding: '5px 10px', borderRadius: 8, fontSize: 12, cursor: 'pointer', border: '1px solid #475569', background: '#020617', color: '#f8fafc' }}>Chiudi</button>
                  </div>
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 10 }}>Somma delle correzioni di saldo (manuali e automatiche) dei book: è il risultato del gioco, perché versamenti e prelievi registrati hanno già mosso il saldo per conto loro. Un versamento o prelievo NON registrato finisce qui e falsa il numero. Clic su un cliente per vedere i suoi book.</div>
                {r.caricando ? <div style={{ fontSize: 13, color: '#94a3b8' }}>Caricamento…</div> : (
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    {tab('Per cliente', perCliente, nome => setRendimento({ ...r, cliente: r.cliente === nome ? null : nome }))}
                    {tab(r.cliente ? `Book di ${r.cliente}` : 'Per book', perBook)}
                  </div>)}
              </div>
            </div>)
        })()}
        {seq && seq.fase === 'scelta' && (() => {
          const agg = (idx, patch) => setSeq({ ...seq, elenco: seq.elenco.map((x, j) => j === idx ? { ...x, ...patch } : x) })
          const scelti = seq.elenco.filter(x => x.on && x.nomi.length)
          return (
          <div onClick={() => setSeq(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.8)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <div onClick={e => e.stopPropagation()} style={{ background: '#0f172a', border: '1px solid rgba(217,70,239,0.5)', borderRadius: 16, padding: 18, width: 'min(720px, 100%)', maxHeight: '88vh', overflowY: 'auto', color: '#e2e8f0' }}>
              <div style={{ fontSize: 16, fontWeight: 900, color: '#f0abfc', marginBottom: 6 }}>▶ Lettura saldi in sequenza</div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>Per ogni book: lo apro sui telefoni dei clienti (la griglia mostra solo quelli), tu fai il login dove serve e premi «Leggi ora», controlli le letture e premi «Scrivi e prosegui». Il login resta sempre a mano.</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {seq.elenco.map((x, idx) => (
                  <div key={x.nome} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 13, padding: '6px 8px', borderRadius: 8, background: 'rgba(11,18,32,0.75)' }}>
                    <input type="checkbox" checked={x.on} onChange={() => agg(idx, { on: !x.on })} />
                    <b style={{ color: '#f8fafc', minWidth: 150 }}>{x.nome}</b>
                    <span style={{ color: '#94a3b8', flex: 1, minWidth: 100 }}>{x.nomi.length} telefoni</span>
                    <select value={x.modo} onChange={e => agg(idx, { modo: e.target.value })} style={{ background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 8, padding: '4px 8px' }}>
                      <option value="apri">Apri in Chrome</option>
                      <option value="app">Apri l&apos;app</option>
                      <option value="gia">Già aperto (non aprire)</option>
                    </select>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                <button onClick={() => setSeq(null)} style={{ background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 10, padding: '9px 14px', cursor: 'pointer' }}>Annulla</button>
                <button disabled={!scelti.length} onClick={() => seqVaiA(0, { ...seq, elenco: scelti, riepilogo: [] })} style={{ background: scelti.length ? '#a21caf' : '#334155', color: 'white', border: 0, borderRadius: 10, padding: '9px 16px', fontWeight: 900, cursor: scelti.length ? 'pointer' : 'default' }}>▶ Avvia · {scelti.length} book</button>
              </div>
            </div>
          </div>)
        })()}
        {seq && seq.fase !== 'scelta' && (() => {
          const el = seq.elenco[seq.i]
          const prossimo = seq.elenco[seq.i + 1]
          const btn = bg => ({ background: bg, color: 'white', border: 0, borderRadius: 10, padding: '8px 14px', fontWeight: 900, cursor: 'pointer', fontSize: 13 })
          const attesaFase = seq.fase === 'apertura' || seq.fase === 'lettura'
          return (
          <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 1060, display: 'flex', justifyContent: 'center', padding: 10, pointerEvents: 'none' }}>
            <div style={{ pointerEvents: 'auto', background: '#0f172a', border: '1px solid rgba(217,70,239,0.7)', borderRadius: 14, padding: '10px 14px', width: 'min(900px, 100%)', color: '#e2e8f0', boxShadow: '0 8px 30px rgba(0,0,0,0.6)' }}>
              {seq.fase === 'fine' ? (<>
                <div style={{ fontWeight: 900, color: '#f0abfc', marginBottom: 6 }}>✅ Lettura saldi finita · {seq.elenco.length} book</div>
                <div style={{ fontSize: 12, color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 8, maxHeight: 140, overflowY: 'auto' }}>
                  {(seq.riepilogo || []).map((x, k) => <span key={k}><b>{x.nome}</b> · {x.testo}</span>)}
                </div>
                <button onClick={() => setSeq(null)} style={btn('#334155')}>Chiudi</button>
              </>) : (<>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <div style={{ fontWeight: 900, color: '#f0abfc' }}>▶ Lettura saldi · book {seq.i + 1}/{seq.elenco.length} · {el?.nome} <span style={{ color: '#94a3b8', fontWeight: 600 }}>({el?.nomi.length} telefoni)</span></div>
                  <div style={{ fontSize: 12, color: '#cbd5e1' }}>
                    {seq.fase === 'apertura' && '📱 Apro sui telefoni…'}
                    {seq.fase === 'lettura' && '📸 Lettura in corso…'}
                    {seq.fase === 'attesa' && (seq.nota || 'Fai il login dove serve, poi premi "Leggi ora".')}
                    {seq.fase === 'conferma' && 'Controlla le letture nella finestra (togli la spunta a quelle sbagliate), poi scrivi e prosegui.'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  {seq.fase === 'attesa' && <button onClick={() => seqLeggi(seq)} style={btn('#a21caf')}>📸 Leggi ora</button>}
                  {seq.fase === 'conferma' && <button disabled={!risultatiLettura} onClick={() => seqScriviEProsegui(seq)} style={btn(risultatiLettura ? '#16a34a' : '#334155')}>{prossimo ? `✅ Scrivi e prosegui → ${prossimo.nome}` : '✅ Scrivi e finisci'}</button>}
                  {seq.fase === 'conferma' && <button onClick={() => seqLeggi(seq)} style={btn('#0ea5e9')}>🔁 Rileggi</button>}
                  {!attesaFase && <button onClick={() => seqSalta(seq)} style={btn('#334155')}>⏭ Salta questo book</button>}
                  <button onClick={seqFerma} style={btn('#7f1d1d')}>⏹ Ferma</button>
                </div>
              </>)}
            </div>
          </div>)
        })()}
        {risultatiLettura && (() => {
          const r = risultatiLettura
          const giorniDa = iso => iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null
          const selezionabili = r.righe.filter(([k, e]) => e.book_id && e.saldo !== null && e.saldo !== undefined && !r.fatti[k])
          const toggle = k => { const x = new Set(r.sel); if (x.has(k)) x.delete(k); else x.add(k); setRisultatiLettura({ ...r, sel: x }) }
          return (
          <div onClick={() => setRisultatiLettura(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.8)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <div onClick={e => e.stopPropagation()} style={{ background: '#0f172a', border: '1px solid rgba(217,70,239,0.5)', borderRadius: 16, padding: 18, width: 'min(900px, 100%)', maxHeight: seq ? '70vh' : '88vh', overflowY: 'auto', color: '#e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div style={{ fontSize: 16, fontWeight: 900, color: '#f0abfc' }}>{r.titolo}</div>
                <button onClick={() => setRisultatiLettura(null)} style={{ background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 8, padding: '6px 10px', cursor: 'pointer' }}>Chiudi</button>
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>Controlla le miniature (clic per ingrandire) e togli la spunta alle letture sbagliate. Niente viene scritto finché non confermi.</div>
              {r.righe.length === 0 && <div style={{ fontSize: 13, color: '#94a3b8' }}>Nessun book aperto trovato sui telefoni.</div>}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {r.righe.map(([k, e]) => {
                  const col = e.esito === 'cambiato' ? '#4ade80' : e.esito === 'invariato' ? '#93c5fd' : '#fbbf24'
                  const puo = e.book_id && e.saldo !== null && e.saldo !== undefined && !r.fatti[k]
                  const gFermo = e.esito === 'invariato' ? giorniDa(e.cambiato_at) : null
                  const fermo = gFermo !== null && gFermo >= GIORNI_SALDO_FERMO
                  return (
                  <div key={k} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 12, padding: '6px 8px', borderRadius: 8, background: fermo ? 'rgba(251,191,36,0.08)' : 'rgba(11,18,32,0.75)', border: fermo ? '1px solid rgba(251,191,36,0.4)' : '1px solid transparent' }}>
                    <input type="checkbox" disabled={!puo} checked={puo && r.sel.has(k)} onChange={() => toggle(k)} />
                    {e.img ? <img src={e.img} alt="" onClick={() => setZoomImg(e.img)} style={{ height: 44, borderRadius: 4, cursor: 'zoom-in', border: '1px solid #334155' }} /> : <span style={{ width: 20 }} />}
                    <b style={{ color: '#f8fafc', minWidth: 200 }}>{k}</b>
                    <span style={{ color: col, fontWeight: 800, minWidth: 100 }}>{r.fatti[k] || e.esito}</span>
                    <span style={{ color: '#cbd5e1', flex: 1, minWidth: 160 }}>
                      {e.saldo !== undefined && e.saldo !== null ? `${formatCurrency(Number(e.prec || 0))} → ${formatCurrency(Number(e.saldo))}${e.bonus ? ` (+${e.bonus} bonus)` : ''}` : ''}
                      {e.testo ? <span style={{ color: '#a5b4fc' }}>{` · letto: "${e.testo}"`}</span> : null}
                      {e.motivo ? ` ${e.motivo}` : ''}
                      {gFermo !== null && <span style={{ color: fermo ? '#fbbf24' : '#94a3b8', fontWeight: fermo ? 800 : 400 }}>{` · ${fermo ? '💤 ' : ''}invariato da ${gFermo} gg`}</span>}
                    </span>
                    {fermo && <>
                      <button onClick={() => avvisoOperazioneSpot(e.book_id, gFermo)} title="Crea un avviso in plancia per usare il conto" style={{ background: '#b45309', color: 'white', border: 0, borderRadius: 8, padding: '4px 8px', fontWeight: 800, fontSize: 11, cursor: 'pointer' }}>📌 Operazione spot</button>
                      <button onClick={() => updateProfiloLivello(e.book_id, 'attivo')} title="Mette il conto in profilazione" style={{ background: '#16a34a', color: 'white', border: 0, borderRadius: 8, padding: '4px 8px', fontWeight: 800, fontSize: 11, cursor: 'pointer' }}>🟢 In profilazione</button>
                    </>}
                  </div>) })}
              </div>
              {selezionabili.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12, alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: '#94a3b8' }}>{[...r.sel].filter(k => selezionabili.some(([x]) => x === k)).length} selezionate</span>
                  <button onClick={() => confermaLetture()} style={{ background: '#16a34a', color: 'white', border: 0, borderRadius: 10, padding: '9px 16px', fontWeight: 900, cursor: 'pointer' }}>✅ Conferma e scrivi</button>
                </div>
              )}
            </div>
          </div>
          ) })()}
        {zoomImg && (
          <div onClick={() => setZoomImg(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.85)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out' }}>
            <img src={zoomImg} alt="" style={{ maxHeight: '90vh', maxWidth: '90vw', borderRadius: 10 }} />
          </div>
        )}
        {contattiBook && <ContattiBook supabase={supabase} bookNome={contattiBook.bookNome} nomiBook={[...new Set(books.map(b => b.nome).filter(Boolean))]} onClose={() => setContattiBook(null)} />}
        {puliziaSel && (() => {
          const clienti = [...new Set(books.map(b => String(b.intestatario || '').trim()).filter(Boolean))].sort((a, c) => a.localeCompare(c))
          const q = puliziaSel.cerca.trim().toLowerCase()
          const visibili = q ? clienti.filter(n => n.toLowerCase().includes(q)) : clienti
          const scelti = clienti.filter(n => !puliziaSel.esclusi.has(n))
          const tutti = scelti.length === clienti.length
          const inp = { background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 8, padding: '6px 9px', fontSize: 13 }
          return (
            <div onClick={() => setPuliziaSel(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <div onClick={e => e.stopPropagation()} style={{ background: '#0f172a', border: '1px solid rgba(167,139,250,0.5)', borderRadius: 16, padding: 18, width: 'min(620px, 100%)', maxHeight: '88vh', overflowY: 'auto', color: '#e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <div style={{ fontSize: 16, fontWeight: 900, color: '#c4b5fd' }}>🧹 Pulisci telefoni</div>
                  <button onClick={() => setPuliziaSel(null)} style={{ ...inp, cursor: 'pointer' }}>Chiudi</button>
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>Schede di Chrome, memoria, cache e animazioni. Login, cookie e password restano intatti.</div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
                  <input placeholder="Cerca cliente…" value={puliziaSel.cerca} onChange={e => setPuliziaSel({ ...puliziaSel, cerca: e.target.value })} style={{ ...inp, flex: 1, minWidth: 160 }} />
                  <button onClick={() => setPuliziaSel({ ...puliziaSel, esclusi: new Set() })} style={{ ...inp, cursor: 'pointer' }}>tutti</button>
                  <button onClick={() => setPuliziaSel({ ...puliziaSel, esclusi: new Set(clienti) })} style={{ ...inp, cursor: 'pointer' }}>nessuno</button>
                  <span style={{ fontSize: 12, color: '#94a3b8' }}>{scelti.length} di {clienti.length}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 4 }}>
                  {visibili.map(n => (
                    <label key={n} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, padding: '5px 8px', borderRadius: 8, background: 'rgba(11,18,32,0.75)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={!puliziaSel.esclusi.has(n)} onChange={e => { const x = new Set(puliziaSel.esclusi); if (e.target.checked) x.delete(n); else x.add(n); setPuliziaSel({ ...puliziaSel, esclusi: x }) }} />{n}
                    </label>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12, alignItems: 'center' }}>
                  {tutti && <span style={{ fontSize: 11, color: '#94a3b8' }}>tutti selezionati = anche i muletti</span>}
                  <button disabled={!scelti.length} onClick={() => pulisciTelefoni(tutti ? [] : scelti)} style={{ background: scelti.length ? '#7c3aed' : '#334155', color: 'white', border: 0, borderRadius: 10, padding: '9px 16px', fontWeight: 900, cursor: scelti.length ? 'pointer' : 'default' }}>🧹 Pulisci {tutti ? 'tutti i telefoni' : `${scelti.length} telefoni`}</button>
                </div>
              </div>
            </div>
          )
        })()}
        {apriTel && (() => {
          const nk = x => normalizzaBookKey(x)
          // 28/09/2026: oltre ai book anche i WALLET (PayPal, Skrill…) presi dalla tab Wallets, chiave "w:nome"
          const nomi = [
            ...new Map(books.filter(b => b.nome && !/punti e monete|in corso/i.test(b.nome)).map(b => [nk(b.nome), b.nome])).entries(),
            ...new Map(wallets.filter(w => w.nome && w.intestatario).map(w => ['w:' + nk(w.nome), w.nome])).entries(),
          ]
          const q = apriTel.cerca.trim().toLowerCase()
          const trovati = q ? nomi.filter(([, n]) => n.toLowerCase().includes(q)).slice(0, 15) : []
          const isWallet = String(apriTel.key || '').startsWith('w:')
          const elencoDi = k => String(k).startsWith('w:') ? wallets.filter(w => w.intestatario && 'w:' + nk(w.nome) === k) : books.filter(b => nk(b.nome) === k)
          const conti = apriTel.key ? elencoDi(apriTel.key).filter(b => !clienteTerminato(b.intestatario)).sort((a, c) => String(a.intestatario || '').localeCompare(String(c.intestatario || ''))) : []
          const f = apriTel.filtri
          const nota = b => String(b.note || '').toLowerCase()
          const escluso = b => isWallet ? (f.soloSaldo && !(Number(b.saldo || 0) > 0)) : (f.chiusi && /\bchius[oa]\b/.test(nota(b)) && !/chiuder\w*\s+e\s+riaprir/.test(nota(b)))
            || (f.limBonus && /limitat[oa]\s+bonus/.test(nota(b)))
            || (f.limSport && (b.sport_bloccato || /limitat[oa]\s+sport/.test(nota(b))))
            || (f.soloProf && b.profilo_livello !== 'attivo')
            || (f.soloSaldo && !(Number(b.saldo || 0) > 0))
          const scelti = conti.filter(b => !escluso(b) && !apriTel.esclusi.has(b.id))
          const liv = b => bookInRecuperoLimitato(b) ? (b.profilo_livello === 'attivo' ? '🔧🟢' : '🔧') : b.profilo_livello === 'attivo' ? '🟢' : String(b.profilo_livello || '').startsWith('mantenimento') ? '🟡' : b.profilo_livello === 'dormiente' ? '⚫' : '·'
          const inp = { background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 8, padding: '7px 9px', fontSize: 13 }
          const filtro = (k, l) => <label key={k} style={{ display: 'flex', gap: 5, alignItems: 'center', fontSize: 12, cursor: 'pointer', color: '#cbd5e1' }}><input type="checkbox" checked={!!f[k]} onChange={e => setApriTel({ ...apriTel, filtri: { ...f, [k]: e.target.checked } })} />{l}</label>
          return (
            <div onClick={() => setApriTel(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <div onClick={e => e.stopPropagation()} style={{ background: '#0f172a', border: '1px solid rgba(14,165,233,0.5)', borderRadius: 16, padding: 18, width: 'min(760px, 100%)', maxHeight: '88vh', overflowY: 'auto', color: '#e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ fontSize: 16, fontWeight: 900, color: '#7dd3fc' }}>📱 Apri un book sui telefoni</div>
                  <button onClick={() => setApriTel(null)} style={{ ...inp, cursor: 'pointer' }}>Chiudi</button>
                </div>
                {!apriTel.key ? (
                  <>
                    <input autoFocus placeholder="Quale book? (es. eurobet)" value={apriTel.cerca} onChange={e => setApriTel({ ...apriTel, cerca: e.target.value })} style={{ ...inp, width: '100%' }} />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {trovati.map(([k, n]) => <button key={k} onClick={() => { const w = k.startsWith('w:'); const primo = elencoDi(k)[0]; setApriTel({ ...apriTel, key: k, url: w ? sitoWallet(n) : (primo ? sitoBook(primo) : ''), parola: String(n).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''), esclusi: new Set() }) }} style={{ ...inp, cursor: 'pointer', padding: '5px 10px' }}>{k.startsWith('w:') ? '💳 ' : ''}{n} <span style={{ color: '#64748b' }}>{elencoDi(k).length}</span></button>)}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
                      <b style={{ fontSize: 15, color: '#f8fafc' }}>{conti[0]?.nome}</b>
                      <button onClick={() => setApriTel({ ...apriTel, key: '', cerca: '' })} style={{ ...inp, cursor: 'pointer', padding: '3px 8px', fontSize: 12 }}>cambia book</button>
                      <span style={{ display: 'inline-flex', borderRadius: 8, overflow: 'hidden', border: '1px solid #475569' }}>
                        {[['chrome', '🌐 Chrome'], ['app', '📲 App']].map(([m, l]) => <button key={m} onClick={() => setApriTel({ ...apriTel, modo: m })} style={{ padding: '5px 10px', fontSize: 12, fontWeight: 800, border: 0, cursor: 'pointer', background: (apriTel.modo || 'chrome') === m ? '#0ea5e9' : 'transparent', color: (apriTel.modo || 'chrome') === m ? 'white' : '#94a3b8' }}>{l}</button>)}
                      </span>
                      {(apriTel.modo || 'chrome') === 'chrome'
                        ? <input value={apriTel.url} onChange={e => setApriTel({ ...apriTel, url: e.target.value })} style={{ ...inp, flex: 1, minWidth: 200, fontSize: 12 }} title="Indirizzo che si apre sui telefoni" />
                        : <input value={apriTel.parola || ''} onChange={e => setApriTel({ ...apriTel, parola: e.target.value })} style={{ ...inp, flex: 1, minWidth: 140, fontSize: 12 }} title="Parola contenuta nel nome dell'app (es. sisal, bet365)" placeholder="parola dell'app (es. sisal)" />}
                    </div>
                    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 8, padding: '8px 10px', borderRadius: 10, background: 'rgba(14,165,233,0.06)' }}>
                      {isWallet ? filtro('soloSaldo', 'solo con saldo') : <>{filtro('chiusi', 'escludi i chiusi')}{filtro('limBonus', 'escludi limitati bonus')}{filtro('limSport', 'escludi limitati sport')}{filtro('soloProf', 'solo in profilazione')}{filtro('soloSaldo', 'solo con saldo')}</>}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 6, fontSize: 12 }}>
                      <button onClick={() => setApriTel({ ...apriTel, esclusi: new Set() })} style={{ ...inp, cursor: 'pointer', padding: '3px 8px', fontSize: 12 }}>tutti</button>
                      <button onClick={() => setApriTel({ ...apriTel, esclusi: new Set(conti.map(b => b.id)) })} style={{ ...inp, cursor: 'pointer', padding: '3px 8px', fontSize: 12 }}>nessuno</button>
                      <span style={{ color: '#94a3b8', alignSelf: 'center' }}>{scelti.length} di {conti.length} conti</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      {conti.map(b => { const fuori = escluso(b); const sp = !fuori && !apriTel.esclusi.has(b.id); return (
                        <label key={b.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, padding: '5px 8px', borderRadius: 8, background: 'rgba(11,18,32,0.75)', opacity: fuori ? 0.4 : 1, cursor: fuori ? 'default' : 'pointer' }}>
                          <input type="checkbox" disabled={fuori} checked={sp} onChange={e => { const n = new Set(apriTel.esclusi); if (e.target.checked) n.delete(b.id); else n.add(b.id); setApriTel({ ...apriTel, esclusi: n }) }} />
                          <span>{isWallet ? '💳' : liv(b)}</span><b style={{ color: '#f8fafc', minWidth: 160 }}>{b.intestatario || '—'}</b>
                          <span style={{ color: '#94a3b8', flex: 1 }}>{String(b.note || '').replace(/\\n/g, ' ').slice(0, 60)}</span>
                          <span style={{ color: '#94a3b8' }}>{formatCurrency(Number(b.saldo || 0))}</span>
                        </label>) })}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                      <button disabled={!scelti.length || !((apriTel.modo || 'chrome') === 'app' ? apriTel.parola : apriTel.url)} onClick={() => { const app = apriTel.modo === 'app'; const nome = conti[0]?.nome, dest = app ? String(apriTel.parola || '').trim().toLowerCase() : apriTel.url, nomi = scelti.map(b => b.intestatario); setApriTel(null); apriSuTelefoni(nome, dest, nomi, app ? 'app' : 'apri') }} style={{ background: scelti.length ? '#0ea5e9' : '#334155', color: 'white', border: 0, borderRadius: 10, padding: '9px 16px', fontWeight: 900, cursor: scelti.length ? 'pointer' : 'default' }}>📱 Apri {apriTel.modo === 'app' ? "l'app" : ''} su {scelti.length} telefoni</button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )
        })()}
        <PulsanteRegistra onClick={() => setRapidoAperto(true)} />
        {rapidoAperto && <RegistraRapido books={books}
          cosaAuto={b => bookInRecuperoLimitato(b) && b.profilo_livello !== 'attivo' ? 'recupero' : PROF_STANDBY ? 'mantenimento' : b.profilo_livello === 'attivo' ? 'profilazione' : String(b.profilo_livello || '').startsWith('mantenimento') ? 'mantenimento' : 'profilazione'}
          onSalva={({ libri, tipoOp, importo, descrizione, cosa }) => registraProfilazioneManualeMulti({ libri, data: lucyOggi(), tipoOp, importo, descrizione, copreGiorno: true, cosa, senzaConferma: true })}
          solo={rapidoSolo}
          onClose={() => { setRapidoAperto(false); if (rapidoSolo) setTimeout(() => { try { window.close() } catch {} }, 3000) }}
          onCompleto={() => { setRapidoAperto(false); setRapidoSolo(false); setRegistroAperto(true) }} />}
        {rapidoSolo && !rapidoAperto && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#020617', color: '#e2e8f0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, textAlign: 'center', padding: 20 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>✍️ Registrazione chiusa: questa finestra si chiude da sola</div>
            <div style={{ fontSize: 13, color: '#94a3b8' }}>Se non si chiude, puoi chiuderla tu oppure aprire il Profit Tracker.</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setRapidoAperto(true)} style={{ background: '#9333ea', color: 'white', border: 0, borderRadius: 10, padding: '9px 16px', fontWeight: 900, cursor: 'pointer' }}>➕ Registra un'altra</button>
              <button onClick={() => setRapidoSolo(false)} style={{ background: '#1e293b', color: '#e2e8f0', border: '1px solid #475569', borderRadius: 10, padding: '9px 16px', fontWeight: 800, cursor: 'pointer' }}>Apri il Profit Tracker</button>
            </div>
          </div>
        )}
        {registroAperto && (() => {
          const q = regForm.cerca.trim().toLowerCase()
          const parole = q.split(/\s+/).filter(Boolean)   // 14/10/2026: tutte le parole devono comparire (nell'ordine che vuoi), fino a 80 conti con scorrimento
          const trovati = q.length < 2 ? [] : books.filter(b => { const t = `${b.nome} ${b.intestatario || ''}`.toLowerCase(); return parole.every(w => t.includes(w)) }).sort((a, b) => String(a.intestatario || '').localeCompare(String(b.intestatario || ''), 'it', { sensitivity: 'base' }) || String(a.nome || '').localeCompare(String(b.nome || ''), 'it', { sensitivity: 'base' })).slice(0, 80)   // 23/10/2026: elenco in ordine alfabetico dal nome dell'intestatario, poi per book
          const cosaAuto = scelto => PROF_STANDBY ? (scelto && bookInRecuperoLimitato(scelto) && scelto.profilo_livello !== 'attivo' ? 'recupero' : 'mantenimento') : !scelto ? 'profilazione' : scelto.profilo_livello === 'attivo' ? 'profilazione' : bookInRecuperoLimitato(scelto) ? 'recupero' : String(scelto.profilo_livello || '').startsWith('mantenimento') ? 'mantenimento' : 'profilazione'
          const scelti = (regForm.bookIds || []).map(id => books.find(b => String(b.id) === String(id))).filter(Boolean)   // 16/10/2026: più conti insieme
          const staScelto = b => scelti.some(x => String(x.id) === String(b.id))
          const cambiaScelta = b => setRegForm({ ...regForm, bookIds: staScelto(b) ? scelti.filter(x => String(x.id) !== String(b.id)).map(x => x.id) : [...scelti.map(x => x.id), b.id] })
          const aggiungiTrovati = () => setRegForm({ ...regForm, bookIds: [...scelti.map(x => x.id), ...trovati.filter(b => !staScelto(b)).map(b => b.id)] })
          const cosa = regForm.cosa || cosaAuto(scelto)
          const scelto = scelti[0]
          const tutteReg = registroManualeProf()
          const regFiltroAttivo = !!(regFBook || regFNome || regFTipo)
          const regFiltrate = tutteReg.filter(r => (!regFBook || r.book === regFBook) && (!regFNome || r.intestatario === regFNome) && (!regFTipo || r.tipoOp === regFTipo))
          const reg = regFiltrate.slice(0, regFiltroAttivo ? 300 : 60)
          const regOpz = (campo) => [...new Set(tutteReg.map(r => r[campo]).filter(Boolean))].sort((x, y) => String(x).localeCompare(String(y), 'it'))
          const inp = { background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 8, padding: '7px 9px', fontSize: 13 }
          const liv = b => bookInRecuperoLimitato(b) ? (b.profilo_livello === 'attivo' ? '🔧 Limitato · 🟢 Profilazione' : '🔧 Limitato - in recupero') : b.profilo_livello === 'attivo' ? '🟢 Profilazione' : String(b.profilo_livello || '').startsWith('mantenimento') ? '🟡 Mantenimento' : b.profilo_livello === 'dormiente' ? '⚫ Dormiente' : '— non impostato'
          return (
            <div onClick={() => setRegistroAperto(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <div onClick={e => e.stopPropagation()} style={{ background: '#0f172a', border: '1px solid rgba(147,51,234,0.5)', borderRadius: 16, padding: 18, width: 'min(820px, 100%)', maxHeight: '88vh', overflowY: 'auto', color: '#e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <div style={{ fontSize: 16, fontWeight: 900, color: '#c084fc' }}>✍️ Registro di profilazione manuale</div>
                  <button onClick={() => setRegistroAperto(false)} style={{ ...inp, cursor: 'pointer' }}>Chiudi</button>
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>Operazioni fatte a mano (es. una punta presa dal matcher). Scegli se contano come Mantenimento, Profilazione o Recupero: finiscono nell&apos;Archivio operazioni e il conto risulta mosso. Solo la Profilazione porta il conto in Profilazione.</div>
                <div style={{ display: 'grid', gap: 8, gridTemplateColumns: '1fr 1fr', alignItems: 'center' }}>
                  <div style={{ gridColumn: '1 / -1', position: 'relative' }}>
                    {scelti.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                        <b style={{ color: '#c084fc', fontSize: 12 }}>{scelti.length} {scelti.length === 1 ? 'conto scelto' : 'conti scelti'}</b>
                        {scelti.map(b => <span key={b.id} style={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 999, padding: '2px 4px 2px 10px', fontSize: 12, display: 'inline-flex', gap: 6, alignItems: 'center' }}><b>{b.nome}</b><span style={{ color: '#94a3b8' }}>{b.intestatario || '—'}</span><button onClick={() => cambiaScelta(b)} title="Togli" style={{ background: 'transparent', color: '#94a3b8', border: 0, cursor: 'pointer', fontSize: 12 }}>✕</button></span>)}
                        {scelti.length > 1 && <button onClick={() => setRegForm({ ...regForm, bookIds: [] })} style={{ ...inp, cursor: 'pointer', padding: '2px 8px', fontSize: 12 }}>Svuota</button>}
                      </div>
                    )}
                    <input autoFocus placeholder="Cerca conto: book o intestatario (es. bet365 ivan). Puoi sceglierne più di uno" value={regForm.cerca} onChange={e => setRegForm({ ...regForm, cerca: e.target.value })} style={{ ...inp, width: '100%' }} />
                    {trovati.length > 0 && (
                      <div style={{ marginTop: 4, border: '1px solid #334155', borderRadius: 8, maxHeight: 300, overflowY: 'auto' }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 10px', fontSize: 12, color: '#94a3b8', background: '#0b1220', position: 'sticky', top: 0 }}>
                          <span>{trovati.length} trovati · clicca per scegliere o togliere</span>
                          <button onClick={aggiungiTrovati} disabled={trovati.every(staScelto)} style={{ ...inp, marginLeft: 'auto', cursor: trovati.every(staScelto) ? 'default' : 'pointer', padding: '2px 8px', fontSize: 12 }}>Scegli tutti i {trovati.length} trovati</button>
                        </div>
                        {trovati.map(b => <div key={b.id} onClick={() => cambiaScelta(b)} style={{ padding: '6px 10px', cursor: 'pointer', display: 'flex', gap: 8, fontSize: 13, borderTop: '1px solid #1e293b', background: staScelto(b) ? 'rgba(147,51,234,0.22)' : 'transparent' }}><span style={{ width: 16 }}>{staScelto(b) ? '✔' : ''}</span><b>{b.nome}</b><span style={{ color: '#94a3b8' }}>{b.intestatario || '—'}</span><span style={{ marginLeft: 'auto', fontSize: 12 }}>{liv(b)}</span></div>)}
                      </div>
                    )}
                  </div>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>Data <input type="date" value={regForm.data} max={lucyOggi()} onChange={e => setRegForm({ ...regForm, data: e.target.value })} style={inp} /></label>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>Tipo <select value={regForm.tipoOp} onChange={e => setRegForm({ ...regForm, tipoOp: e.target.value })} style={inp}><option>Sport</option><option>Casinò / slot</option><option>Ricarica</option><option>Promo / VXT</option><option>Altro</option></select></label>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }} title="Mantenimento e Recupero non cambiano lo stato del conto: contano solo come operazione fatta. Profilazione porta il conto in Profilazione.">Conta come <select value={cosa} onChange={e => setRegForm({ ...regForm, cosa: e.target.value })} style={inp}><option value="mantenimento">Mantenimento</option><option value="profilazione">Profilazione</option><option value="recupero">Recupero</option></select></label>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>Importo € <input placeholder="10 oppure 5/15" title="Un importo (10) oppure un intervallo se hai fatto bet diverse (5/15)" value={regForm.importo} onChange={e => setRegForm({ ...regForm, importo: e.target.value.replace(',', '.') })} style={{ ...inp, width: 120 }} /></label>
                  <input placeholder="Partita e giocata (es. Inter-Milan, punta 1) · facoltativo" value={regForm.descrizione} onChange={e => setRegForm({ ...regForm, descrizione: e.target.value })} style={inp} />
                  {cosa === 'profilazione' && <label style={{ gridColumn: '1 / -1', display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, color: '#cbd5e1', cursor: 'pointer' }}><input type="checkbox" checked={regForm.copreGiorno} onChange={e => setRegForm({ ...regForm, copreGiorno: e.target.checked })} /> Copre la profilazione di quel giorno (Lucy non propone altre bet di profilazione su questo conto per quella data)</label>}
                  <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                    <button disabled={!scelti.length} onClick={async () => { const ok = await registraProfilazioneManualeMulti({ libri: scelti, data: regForm.data, tipoOp: regForm.tipoOp, importo: regForm.importo, descrizione: regForm.descrizione.trim(), copreGiorno: regForm.copreGiorno, cosa }); if (ok) setRegForm({ ...regForm, bookIds: [], cerca: '', importo: '', descrizione: '', cosa: '' }) }} style={{ background: scelti.length ? '#9333ea' : '#334155', color: 'white', border: 0, borderRadius: 10, padding: '9px 16px', fontWeight: 900, cursor: scelti.length ? 'pointer' : 'default' }}>✍️ Registra{scelti.length > 1 ? ` ${scelti.length} conti` : ''}</button>
                  </div>
                </div>
                <div style={{ marginTop: 16, fontSize: 13, fontWeight: 800, color: '#cbd5e1' }}>Registrazioni · {regFiltroAttivo ? `${regFiltrate.length} di ${tutteReg.length}` : tutteReg.length}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 }}>
                  <select value={regFBook} onChange={e => setRegFBook(e.target.value)} style={inp}><option value="">Tutti i book</option>{regOpz('book').map(o => <option key={o} value={o}>{o}</option>)}</select>
                  <select value={regFNome} onChange={e => setRegFNome(e.target.value)} style={inp}><option value="">Tutti i nomi</option>{regOpz('intestatario').map(o => <option key={o} value={o}>{o}</option>)}</select>
                  <select value={regFTipo} onChange={e => setRegFTipo(e.target.value)} style={inp}><option value="">Tutti i tipi di giocata</option>{regOpz('tipoOp').map(o => <option key={o} value={o}>{o}</option>)}</select>
                  {regFiltroAttivo && <button onClick={() => { setRegFBook(''); setRegFNome(''); setRegFTipo('') }} style={{ ...inp, cursor: 'pointer', padding: '5px 10px', fontSize: 12 }}>✕ Azzera filtri</button>}
                </div>
                {reg.length === 0 && <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>{regFiltroAttivo ? 'Nessuna registrazione con questi filtri.' : 'Ancora nessuna registrazione.'}</div>}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                  {reg.map(r => (
                    <div key={r.key} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12, padding: '6px 8px', borderRadius: 8, background: 'rgba(11,18,32,0.75)', border: '1px solid rgba(51,65,85,0.6)' }}>
                      <span style={{ color: '#94a3b8', width: 78 }}>{String(r.data).split('-').reverse().join('/')}</span>
                      <b style={{ color: '#f8fafc' }}>{r.book}</b><span style={{ color: '#94a3b8' }}>{r.intestatario || '—'}</span>
                      <span style={{ color: '#c084fc' }}>{r.tipoOp}</span>{(r.stakeTesto || r.stake) ? <span>{r.stakeTesto || r.stake}€</span> : null}<span style={{ background: '#1e293b', borderRadius: 6, padding: '1px 7px', fontSize: 11, color: '#fcd34d', fontWeight: 800 }}>{r.tipoConto === 'mantenimento' ? '🟡 mantenimento' : r.tipoConto === 'recupero' ? '🔧 recupero' : '🟢 profilazione'}</span>
                      <span style={{ color: '#cbd5e1', flex: 1, minWidth: 120 }}>{r.partita}</span>
                      {r.copreGiorno && <span style={{ color: '#22c55e' }}>✓ giornata coperta</span>}
                      <button onClick={() => annullaRegistrazioneManuale(r)} title="Togli dal registro" style={{ ...inp, cursor: 'pointer', padding: '2px 8px', fontSize: 12 }}>✕</button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )
        })()}
        {aspetto.pulsantiGruppi ? (
          <NavRaggruppata
            activeTab={activeTab}
            tabButton={tabButton}
            activeTabButton={activeTabButton}
            tabsBar={tabsBar}
            onTab={(t) => {
              if (t === 'lucy-chat') { window.open('/profit-tracker/lucy-chat', '_blank'); return }   // 15/10/2026: chat con Lucy, pagina a parte
              if (t === 'calcolatore-1t') { window.open('/profit-tracker/calcolatore-1t', '_blank'); return }   // 04/11/2026: calcolatore Over 0.5 1T + assicurazione 0-0, pagina a parte
              if (t === 'stime-cassa') {
                if (!canViewStimeCassa) { setAccessDenied('⛔ Accesso non consentito'); setTimeout(() => setAccessDenied(''), 2500); return }
                setActiveTab('stime-cassa'); return
              }
              handleTabChange(t)
            }}
            extra={<PannelloAspetto aspetto={aspetto} setAspetto={setAspetto} stile={tabButton} />}
          />
        ) : (
        <nav style={tabsBar}>
          <button style={activeTab === 'dashboard' ? activeTabButton : tabButton} onClick={() => handleTabChange('dashboard')}>Dashboard</button>
          <button style={activeTab === 'accantonamenti' ? activeTabButton : tabButton} onClick={() => handleTabChange('accantonamenti')}>💰 Accantonamenti</button>
          <button style={activeTab === 'books' ? activeTabButton : tabButton} onClick={() => handleTabChange('books')}>Books</button>
          <button style={activeTab === 'wallets' ? activeTabButton : tabButton} onClick={() => handleTabChange('wallets')}>Wallets</button>
          <button style={activeTab === 'transactions' ? activeTabButton : tabButton} onClick={() => handleTabChange('transactions')}>Transactions</button>
          <button style={activeTab === 'periodi' ? activeTabButton : tabButton} onClick={() => handleTabChange('periodi')}>Periodi</button>
          <button style={activeTab === 'memo' ? activeTabButton : tabButton} onClick={() => handleTabChange('memo')}>Memo</button>
          <button style={activeTab === 'post-it' ? activeTabButton : tabButton} onClick={() => handleTabChange('post-it')}>📌 Post-it</button>
          <button style={activeTab === 'profilazione' ? activeTabButton : tabButton} onClick={() => handleTabChange('profilazione')}>Profilazione</button>
         <button
  style={activeTab === 'clienti' ? activeTabButton : tabButton}
  onClick={() => handleTabChange('clienti')}
>Clienti</button>

  <button style={activeTab === 'matrice' ? activeTabButton : tabButton} onClick={() => handleTabChange('matrice')}>Matrice</button>
          <button style={activeTab === 'punti-monete' ? activeTabButton : tabButton} onClick={() => handleTabChange('punti-monete')}>🏆 Punti &amp; Monete</button>
          <button style={activeTab === 'credenziali' ? activeTabButton : tabButton} onClick={() => handleTabChange('credenziali')}>🔑 Credenziali</button>
          {/* 12/10/2026 — la tab SMS è stata tolta dalla barra: gli SMS stanno in Lucy Mail (Mail e SMS). Il codice SmsTab resta. */}
          <button style={activeTab === 'team' ? activeTabButton : tabButton} onClick={() => handleTabChange('team')}>👥 Team</button>
          <button style={activeTab === 'masaniello' ? activeTabButton : tabButton} onClick={() => handleTabChange('masaniello')}>🎲 Masaniello</button>
          <button style={activeTab === 'promo' ? activeTabButton : tabButton} onClick={() => handleTabChange('promo')}>🎁 Promo</button>
          {/* 12/10/2026 — Segnali e Lucy Mail sono tab come le altre: la barra resta sempre in alto */}
          <button style={activeTab === 'segnali' ? activeTabButton : { ...tabButton, borderColor: 'rgba(56,189,248,0.6)' }} title="Segnali del canale ScoreTrend in tempo reale, con la pagella" onClick={() => handleTabChange('segnali')}>📡 Segnali</button>
          <button style={activeTab === 'lucy-mail' ? activeTabButton : { ...tabButton, borderColor: 'rgba(34,197,94,0.6)' }} title="Email e SMS dei bookmaker analizzati da Lucy" onClick={() => handleTabChange('lucy-mail')}>📬 Lucy Mail</button>
          {/* 15/10/2026 — chat con Lucy, pagina a parte (28/10/2026: può registrare operazioni dopo il sì di Sergio) */}
          <button style={{ ...tabButton, borderColor: 'rgba(34,197,94,0.6)' }} title="Chatta con Lucy (legge tutto; registra operazioni solo dopo il tuo sì)" onClick={() => window.open('/profit-tracker/lucy-chat', '_blank')}>💬 Chat Lucy</button>
          {/* 04/11/2026 — calcolatore Over 0.5 1T + assicurazione sullo 0-0 finale (solo calcolo, pagina a parte) */}
          <button style={{ ...tabButton, borderColor: 'rgba(251,191,36,0.6)' }} title="Calcolatore Over 0.5 1T: quanto coprire sullo 0-0 e piano Masaniello" onClick={() => window.open('/profit-tracker/calcolatore-1t', '_blank')}>🧮 Calcolatore 1T</button>
          {/* 13/10/2026 — Strumenti: per ora la lista slot unica (Profilazione + Accademia) */}
          <button style={activeTab === 'slot-consigliate' ? activeTabButton : tabButton} title="Strumenti: lista slot unica (Profilazione + Accademia)" onClick={() => handleTabChange('slot-consigliate')}>🎰 Lista slot</button>
<button
  style={activeTab === 'stime-cassa' ? activeTabButton : tabButton}
  onClick={() => {
   if (!canViewStimeCassa) {
  setAccessDenied('⛔ Accesso non consentito')
  setTimeout(() => setAccessDenied(''), 2500)
  return
}
    setActiveTab('stime-cassa')
  }}
>
  Contabilità
</button>       
          <PannelloAspetto aspetto={aspetto} setAspetto={setAspetto} stile={tabButton} />
        </nav>
        )}

       {/* 05/10/2026 · 🎁 PROMO IN SCADENZA (lampeggia entro 2 giorni) */}
       {sceltaData && <SceltaData {...sceltaData} onAnnulla={() => setSceltaData(null)} />}
       {activeTab === 'dashboard' && (
          <DashboardTab
            aspetto={aspetto}
            onPreparaOggi={preparaOggiDaFare}
            striscePrima={<><LucyAvvisoMail />
<DiretteAvviso />
<PromoNuovePopup />
<MailCriticheOkVisto /></>}
            strisceOggi={<>
<PromoScadenze onApri={() => handleTabChange('promo')} Sezione={Sezione} />
       {/* 05/10/2026 · 🎯 PROFILAZIONI MIRATE IN ARRIVO: scadute, oggi, domani e nei 3 giorni dopo */}
       {(() => {
          const oggiM = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })
          const traGiorni = (iso) => Math.round((new Date(iso + 'T12:00:00') - new Date(oggiM + 'T12:00:00')) / 86400000)
          const dataIt = (iso) => iso.split('-').reverse().join('/')
          // 05/10/2026: 📅 rimanda dalla Dashboard alla data scelta da Sergio (dal 14/10 sul calendario)
          const rimanda = (g, prossima) => setSceltaData({
            titolo: `📅 "${g.nome}": a quando la rimandi?`, valore: prossima, minimo: oggiM, etichettaAuto: `Cadenza automatica (${g.ogni_giorni} gg)`,
            onConferma: async (iso) => {
              setSceltaData(null)
              const { error } = await supabase.from('profilazioni_mirate').update({ prossima_manuale: iso }).eq('id', g.id)
              if (error) { setErrorMessage('Data non salvata: ' + error.message); return }
              setGruppiMirati(prev => prev.map(x => x.id === g.id ? { ...x, prossima_manuale: iso } : x))
              setMessage(iso ? `📅 ${g.nome}: rimandata al ${dataIt(iso)}` : `📅 ${g.nome}: cadenza automatica ogni ${g.ogni_giorni} giorni`)
            },
          })
          const prossime = (gruppiMirati || [])
            .map(g => ({ g, ...prossimaMirata(g, fatteMirate || [], giorniPausaTotale) }))
            .map(r => ({ ...r, tra: traGiorni(r.prossima) }))
            .filter(r => r.tra <= 3)
            .sort((a, b) => a.prossima.localeCompare(b.prossima))
          if (!prossime.length) return null
          return (
            <Sezione id="dash_mirate" titolo="🎯 Profilazioni mirate in arrivo" badge={`${prossime.length}${prossime.some(r => r.tra <= 0) ? ` · ${prossime.filter(r => r.tra <= 0).length} oggi` : ''}`} colore="#a78bfa" aperta={false} daFare={prossime.some(r => r.tra <= 0)}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '2px 0' }}>
              {prossime.map(({ g, prossima, tra }) => {
                const nomiBook = [...new Set((g.conti || []).map(id => (books || []).find(b => String(b.id) === String(id))?.nome).filter(Boolean))]
                const quando = tra < 0 ? `scaduta da ${-tra} gg` : tra === 0 ? 'OGGI' : tra === 1 ? 'domani' : `tra ${tra} gg`
                const colore = tra <= 0 ? '#fca5a5' : tra === 1 ? '#fde68a' : '#c4b5fd'
                return (
                  <span key={g.id} style={{ display: 'inline-flex', alignItems: 'stretch', borderRadius: 999, border: `1px solid ${colore}88`, background: `${colore}1a`, overflow: 'hidden' }}>
                    <button onClick={() => handleTabChange('profilazione')} title="Apri Profilazione"
                      style={{ padding: '4px 10px', border: 'none', background: 'transparent', color: colore, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                      {g.nome} · <b>{quando}</b> ({dataIt(prossima)}) · {(g.conti || []).length} conti{nomiBook.length ? ` · ${nomiBook.slice(0, 3).join(', ')}${nomiBook.length > 3 ? '…' : ''}` : ''}
                    </button>
                    <button onClick={() => rimanda(g, prossima)} title="Rimanda a una data che scegli tu"
                      style={{ padding: '4px 9px', border: 'none', borderLeft: `1px solid ${colore}55`, background: `${colore}22`, color: colore, fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
                      📅 rimanda
                    </button>
                  </span>
                )
              })}
            </div>
            </Sezione>
          )
        })()}


            </>}
            memoFutureNotes={memoFutureNotes}
            stimeCassa={stimeCassa}
            clienti={clienti}
            guadagnoCorrente={guadagnoCorrente}
            basePeriodo={basePeriodo}
            totaleUsciteEsterne={totaleUsciteEsterne}
            guadagnoAnnuo={guadagnoAnnuo}
            cashFlowAnnuo={cashFlowAnnuo}
            accantonamentiTotale={accantonamentiDaPagareTotale}
            accantonamentiAvvisiCount={accantonamentiAvvisiCount}
            goToAccantonamenti={() => handleTabChange('accantonamenti')}
            updateDashboardSetting={updateDashboardSetting}
            parseEuroInput={parseEuroInput}
            meseCorrenteNum={meseCorrenteNum}
            risparmiSamuMassi={risparmiSamuMassi}
            setDashboardSettings={setDashboardSettings}
            totaleCassa={totaleCassa}
            totaleBooks={totaleBooks}
            totaleWallets={totaleWallets}
            prelievoDelMese={prelievoDelMese}
            currentMonthLabel={currentMonthLabel}
            totaleSpeseProgrammateAnno={totaleSpeseProgrammateAnno}
            mediaMensileResidua={mediaMensileResidua}
            obiettivoMensileSpese={obiettivoMensileSpese}
            accantonamentiMensiliObiettivo={accantonamentiMensiliObiettivo}
            cassaDisponibile={cassaDisponibile}
            weeklyChartData={weeklyChartData}
            weeklyProfitColor={weeklyProfitColor}
            topBooks={topBooks}
            topWallets={topWallets}
            ultimeTransazioni={ultimeTransazioni}
            formatDate={formatDate}
            formatCurrency={formatCurrency}
            saveWeeklySnapshot={saveWeeklySnapshot}
            royaltyAvvisi={royaltyAvvisi}
            onPagaRoyaltyMensile={pagaRoyaltyMensile}
            accantonamentiScadenze={accantonamentiScadenze}
            onPagaAccantonamento={toggleAccantonamentoPagato}
            promemoriaNuoviBook={promemoriaNuoviBook}
            chatDaSentire={chatDaSentireOggi().filter(c => !c.recupero)}
            recuperiOggi={recuperiRossiOggi()}
            azioniRosse={azioniRosseOggi()}
            onApriChat={() => apriSezioneProfilazione('avvisi')}
            onEliminaMemo={deleteMemoFutureNote}
            onPromemoriaNuoviBookFatto={promemoriaNuoviBookFatto}
          />
        )}
        {activeTab === 'accantonamenti' && (
          <AccantonamentiTab
            formatCurrency={formatCurrency}
            updateDashboardSetting={updateDashboardSetting}
            toggleAccantonamentoPagato={toggleAccantonamentoPagato}
            togglePaoloAttivo={togglePaoloAttivo}
            meseCorrenteNum={meseCorrenteNum}
            accantonamentoRoyalty={accantonamentoRoyalty}
            mediaMensileRoyalty={mediaMensileRoyalty}
            royaltyTotale2026={royaltyTotale2026}
            royaltyPagato2026={royaltyPagato2026}
            royaltyMensiliDaPagare={royaltyAvvisi}
            royaltyBenvenutiDaPagare={[]}
            onPagaRoyalty={pagaRoyaltyMensile}
            goToClienti={() => handleTabChange('clienti')}
            risparmiSlot={
              <RisparmiCard
                movimenti={risparmiMovimenti}
                tassi={risparmiTassi}
                setMovimenti={setRisparmiMovimenti}
                setTassi={setRisparmiTassi}
                onMessage={setMessage}
                onError={setErrorMessage}
                panelStyle={panel}
              />
            }
            accantonamentoClub={accantonamentoClub}
            mediaMensileClub={mediaMensileClub}
            meseCicloClub={meseCicloClub}
            rinnovoClubAnnuo={CLUB_RINNOVO_ANNUO}
            accantonamentoFiglio={accantonamentoFiglio}
            totaleMensileFiglio={totaleMensileFiglio}
            residuoMensileFiglio={residuoMensileFiglio}
            giornoFiglio={giornoFiglio}
            figlioG13={FIGLIO_G13}
            rateFiglioDaPagare={rateFiglioDaPagare}
            paoloAttivo={PAOLO_ATTIVO}
            accantonamentoPaolo={accantonamentoPaolo}
            residuoPaolo={residuoPaolo}
            totaleMensilePaolo={totaleMensilePaolo}
            paoloR15={PAOLO_R15}
            paoloR30={PAOLO_R30}
            ratePaoloDaPagare={ratePaoloDaPagare}
            accantonamentoMichela={accantonamentoMichela}
            totaleMensileMichela={totaleMensileMichela}
            residuoMensileMichela={residuoMensileMichela}
            michelaSettimanale={MICHELA_SETTIMANALE}
            lunediMichela={lunediMichela}
            rateMichelaDaPagare={rateMichelaDaPagare}
            accantonamentoServizi={accantonamentoServizi}
            totaleMensileServizi={totaleMensileServizi}
            serviziSchedule={SERVIZI_SCHEDULE}
            serviziSospesi={SERVIZI_SCHEDULE.filter(x => servizioSospeso(sospensioni, x.key)).map(x => x.key)}
            onSospendiServizio={cambiaSospensioneServizio}
            rateServiziDaPagare={rateServiziDaPagare}
            accantonamentoAntonello={accantonamentoAntonello}
            meseCicloAntonello={meseCicloAntonello}
            antonelloImporto={ANTONELLO_IMPORTO}
            antonelloDaPagare={antonelloDaPagare}
            antonelloTrimestrePagato={antonelloTrimestrePagato}
            accantonamentoRateizzazione={accantonamentoRateizzazione}
            rateizzazioneMese={rateizzazioneMese}
            rateizzazioneDaPagare={rateizzazioneDaPagare}
            accantonamentiTotale={accantonamentiDaPagareTotale}
          />
        )}
        {activeTab === 'lucy-mail' && (
          <LucyMailTab
            incorporato
            vistaIniziale={lucyMailDeep.vista}
            sezioneIniziale={lucyMailDeep.sezione}
            canaleIniziale={lucyMailDeep.canale}
            onVaiAPromo={(p) => { setPromoPrefill(p); setActiveTab('promo') }}
          />
        )}
        {activeTab === 'segnali' && <SegnaliTab incorporato />}
        {activeTab === 'slot-consigliate' && (
          <div>
            <div style={{ fontSize: 19, fontWeight: 900, color: '#f8fafc', marginBottom: 10 }}>🎰 Lista slot</div>
            <ListaSlotUnica incorporato />
          </div>
        )}
        {activeTab === 'masaniello' && <Masaniello />}
        {activeTab === 'periodi' && (
          <PeriodiTab periodi={periodiConti} snapshots={weeklySnapshots} impostazioni={dashboardSettings} formatCurrency={formatCurrency} formatDate={formatDate}
            stili={{ tabContent, sectionTopBar, sectionTitle, sectionDescription, statCard, statLabel, statValue, statSub, panel, panelHeader, panelTitle, panelSubtitle, tableWrap, tableLarge, th, td, tdStrong, tr }} />
        )}
       {activeTab === 'profilazione' && (() => {
  const intestatari = [...new Set(books.map(b => b.intestatario).filter(Boolean))].sort()
  const giorno = new Date().getDay()
  const giornoLabel = ['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'][giorno]
  const agendaOggi = books
    .filter(b => b.profilo_livello === 'attivo' || (b.profilo_livello && b.profilo_livello.startsWith('mantenimento')))
    .map(b => ({ book: b, agenda: getAzioniOggi(b) }))
    .filter(x => x.agenda !== null)

  const filteredProf = books.filter(b => {
    const matchInt = !profilazioneFilter.intestatario || (b.intestatario || '').toLowerCase().includes(profilazioneFilter.intestatario.toLowerCase())
    const matchBook = !profilazioneFilter.book || (b.nome || '').toLowerCase().includes(profilazioneFilter.book.toLowerCase())
    const limitatoRec = bookInRecuperoLimitato(b)
    // 11/10/2026 (Sergio): filtro anche per i "Non impostati" (stesso criterio del contatore: nessun livello e non in recupero)
    const matchLiv = !profilazioneFilter.livello || (profilazioneFilter.livello === 'nessuno' ? (!b.profilo_livello && !limitatoRec) : profilazioneFilter.livello === 'recupero' ? limitatoRec : ((!limitatoRec || (profilazioneFilter.livello === 'attivo' && b.profilo_livello === 'attivo')) && (b.profilo_livello === profilazioneFilter.livello || (profilazioneFilter.livello === 'mantenimento' && b.profilo_livello && b.profilo_livello.startsWith('mantenimento')))))
    const matchSearch = !profilazioneSearch || (b.nome || '').toLowerCase().includes(profilazioneSearch.toLowerCase()) || (b.intestatario || '').toLowerCase().includes(profilazioneSearch.toLowerCase())
    return matchInt && matchBook && matchLiv && matchSearch
  })

  const totAttivi = books.filter(b => b.profilo_livello === 'attivo').length   // 28/10/2026: compresi i limitati messi in profilazione (compaiono anche tra i recuperi)
  const totMantenimento = books.filter(b => b.profilo_livello && b.profilo_livello.startsWith('mantenimento') && !bookInRecuperoLimitato(b)).length
  const totDormienti = books.filter(b => b.profilo_livello === 'dormiente' && !bookInRecuperoLimitato(b)).length
  const totNessuno = books.filter(b => !b.profilo_livello && !bookInRecuperoLimitato(b)).length
  const totRecupero = books.filter(b => bookInRecuperoLimitato(b)).length   // 06/10/2026: limitati = in recupero
  const capitaleStimato = books.filter(b => b.profilo_livello === 'attivo').reduce((sum, b) => {
    const proto = getProtocollo(b.nome)
    return sum + (proto.capitale_min || 200)
  }, 0)

  const getLivelloBadge = (livello) => {
    if (livello === 'attivo') return { bg: 'rgba(34,197,94,0.18)', color: '#22c55e', label: '🟢 Profilazione' }
    if (livello && livello.startsWith('mantenimento')) return { bg: 'rgba(251,191,36,0.18)', color: '#fbbf24', label: '🟡 Mantenimento' }
    if (livello === 'dormiente') return { bg: 'rgba(100,116,139,0.18)', color: '#94a3b8', label: '⚫ Dormiente' }
    return { bg: 'rgba(51,65,85,0.3)', color: '#64748b', label: '— Non impostato' }
  }

  return (
    <div style={tabContent}>
      <div style={sectionTopBar}>
        <div>
          <h2 style={sectionTitle}>Profilazione</h2>
          <p style={sectionDescription}>Gestisci il livello di profilazione per ogni account bookmaker</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div title="Operativa = solo ciò che serve ogni giorno · Completa = tutte le schede di Lucy, i riepiloghi e l'elenco conti"
            style={{ display: 'flex', border: '1px solid rgba(56,189,248,0.45)', borderRadius: 9, overflow: 'hidden' }}>
            {[['operativa', 'Operativa'], ['completa', 'Completa']].map(([v, t]) => (
              <button key={v} onClick={() => cambiaVistaProfilazione(v)}
                style={{ background: lucyVista === v ? 'rgba(56,189,248,0.28)' : 'transparent', color: lucyVista === v ? '#e0f2fe' : '#94a3b8', border: 0, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>{t}</button>
            ))}
          </div>
          {lucyVista === 'completa' && <button style={{ ...tinyBlueButton, fontSize: 13, padding: '8px 16px' }} onClick={() => setShowAgendaPopup(true)}>📋 Agenda di oggi</button>}
        </div>

      </div>

      {/* V55 — VISTA OPERATIVA: solo ciò che serve ogni giorno */}
      {lucyVista === 'operativa' && (() => {
        const cont = lucySportProposte.reduce((s, p, pi) => { const { dettagli } = righeIncrocioLucy(p, pi); return { tot: s.tot + dettagli.length, fatte: s.fatte + dettagli.filter(d => d.ok).length } }, { tot: 0, fatte: 0 })
        const rete = riepilogoMantenimento60Lucy()
        const cicli = riepilogoPostCicloLucy()
        const problemi = []
        if (rete.scaduti > 0) problemi.push(`${rete.scaduti} conti in mantenimento scaduti (≥${regolaMant(null).ogni_giorni} gg)`)
        if (cicli.daRiavviare > 0) problemi.push(`${cicli.daRiavviare} cicli di profilazione da riavviare`)
        if (lucySync.stato === 'errore') problemi.push('storico Lucy non sincronizzato')
        if (lucyOddsCrediti?.remaining != null && Number(lucyOddsCrediti.remaining) < 100) problemi.push('datapoint TheRundown quasi finiti')
        if (lucyPronoxDiag?.erroriQuote?.length) problemi.push('quote mancanti per alcune leghe')
        const avvisi = []
        if (cicli.fineCiclo > 0) avvisi.push(`${cicli.fineCiclo} conti a fine ciclo: controlla le riservate`)
        if (rete.daFare > 0) avvisi.push(`${rete.daFare} conti in mantenimento da movimentare`)
        if (promemoriaNuoviBook) avvisi.push(`sono passati ${promemoriaNuoviBook.giorni} giorni: vuoi inserire altri book in profilazione?`)
        const colore = problemi.length ? '#ef4444' : (avvisi.length ? '#f59e0b' : '#22c55e')
        const testoColore = problemi.length ? '#fca5a5' : (avvisi.length ? '#fcd34d' : '#86efac')
        const testoStato = problemi.length ? problemi.join(' · ') : (avvisi.length ? avvisi.join(' · ') : 'Tutto in regola')
        const btn = (bg, attivo = true) => ({ background: attivo ? bg : '#334155', color: 'white', border: 0, borderRadius: 10, padding: '10px 14px', fontSize: 12, fontWeight: 900, cursor: attivo ? 'pointer' : 'default', opacity: attivo ? 1 : 0.7 })
        const campo = { display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(15,23,42,.75)', border: '1px solid #334155', borderRadius: 9, padding: '5px 8px' }
        const inputNum = { background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 6, padding: '5px 6px', fontWeight: 900, textAlign: 'right' }
        return (
          <div style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button style={btn('#2563eb')} onClick={() => setShowAgendaPopup(true)}>📋 Agenda di oggi · {agendaOggi.length}</button>
              <button style={btn('#d97706')} onClick={() => setSlotPopup('')}>🎰 Slot consigliate</button>
              <button style={btn('#0f766e', lucySportProposte.length > 0 || pronoxDaFare > 0)} disabled={!lucySportProposte.length && !pronoxDaFare} onClick={() => setLucyTabellaAperta(true)}>📊 Tabella bet{lucySportProposte.length ? ` · ${cont.fatte}/${cont.tot} fatte` : ''}{pronoxDaFare ? ` · 🎯 ${pronoxDaFare}` : ''}</button>
              <button style={btn('#7c3aed', lucyLiveProposte.length > 0)} disabled={!lucyLiveProposte.length} onClick={() => setLucyLiveTabellaAperta(true)}>🎰 Tabella Live{lucyLiveProposte.length ? ` · ${lucyLiveProposte.length}` : ''}</button>
              <button style={btn('#16a34a', lucySportProposte.length > 0)} disabled={!lucySportProposte.length} onClick={confermaGiocateLucy}>✓ Conferma e archivia</button>
              <button style={btn('#9333ea')} onClick={() => setRegistroAperto(true)}>✍️ Registro manuale</button>
              {pausaProfAttiva()
                ? <button style={{ ...btn('#16a34a'), marginLeft: 'auto' }} onClick={riprendiProf}>▶ Riprendi profilazione</button>
                : <button style={{ ...btn('#b45309'), marginLeft: 'auto' }} onClick={() => setPausaForm(pausaForm ? null : { modo: 'sport', ripresa: '' })}>⏸ Pausa</button>}
              <button title="Impostazioni e dettagli di Lucy" onClick={() => setImpostazioniLucyAperte(v => !v)} style={{ ...btn('#334155'), padding: '10px 12px' }}>⚙️</button>
            </div>
            {pausaForm && !pausaProfAttiva() && (
              <div style={{ marginTop: 10, padding: '12px 14px', borderRadius: 12, border: '1px solid rgba(251,191,36,0.45)', background: 'rgba(251,191,36,0.07)', display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', fontSize: 12, color: '#e2e8f0' }}>
                <b style={{ color: '#fbbf24' }}>⏸ Metti in pausa</b>
                <label style={{ display: 'flex', gap: 5, alignItems: 'center', cursor: 'pointer' }}><input type="radio" checked={pausaForm.modo === 'sport'} onChange={() => setPausaForm({ ...pausaForm, modo: 'sport' })} /> Solo sport <span style={{ color: '#94a3b8' }}>(slot e casinò continuano)</span></label>
                <label style={{ display: 'flex', gap: 5, alignItems: 'center', cursor: 'pointer' }}><input type="radio" checked={pausaForm.modo === 'totale'} onChange={() => setPausaForm({ ...pausaForm, modo: 'totale' })} /> Tutto</label>
                <label style={{ display: 'flex', gap: 5, alignItems: 'center' }}>Ripresa automatica il <input type="date" value={pausaForm.ripresa} min={aggiungiGiorniLucy(lucyOggi(), 1)} onChange={e => setPausaForm({ ...pausaForm, ripresa: e.target.value })} style={{ background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 6, padding: '4px 6px' }} /> <span style={{ color: '#94a3b8' }}>(facoltativa)</span></label>
                <button style={btn('#b45309')} onClick={() => avviaPausaProf(pausaForm.modo, pausaForm.ripresa)}>Conferma pausa</button>
                <button style={btn('#334155')} onClick={() => setPausaForm(null)}>Annulla</button>
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 9, fontSize: 12, color: '#cbd5e1' }}>
              <span style={{ width: 10, height: 10, borderRadius: 99, background: colore, display: 'inline-block' }} />
              <span style={{ fontWeight: 700, color: testoColore }}>{testoStato}</span>
              {lucySportProposte.length > 0 && <span style={{ color: '#64748b' }}>· {lucySportProposte.length} {lucySportProposte.length === 1 ? 'incrocio pronto' : 'incroci pronti'} · costo teorico {Math.abs(costoTeoricoSportOggi()).toFixed(2)}€ / max {Number(lucyCostoMax).toFixed(0)}€</span>}
              <button onClick={() => setMostraLegendaMant(v => !v)} style={{ marginLeft: 'auto', background: 'transparent', border: '1px solid rgba(100,116,139,.6)', color: '#94a3b8', borderRadius: 8, fontSize: 11, padding: '2px 8px', cursor: 'pointer' }}>ℹ️ regole mantenimento</button>
            </div>
            {impostazioniLucyAperte && (
              <div style={{ marginTop: 9, padding: '10px 12px', borderRadius: 10, background: 'rgba(15,23,42,.75)', border: '1px solid #334155', display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <div style={campo}>
                    <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>💰 COSTO MAX OGGI</span>
                    <input type="number" min="0" step="5" value={lucyCostoMax}
                      onChange={e => { const v = Math.max(0, Number(e.target.value) || 0); setLucyCostoMax(v); try { localStorage.setItem('profittracker_lucy_costo_max', String(v)) } catch {} }}
                      style={{ ...inputNum, width: 70 }} />
                    <span style={{ fontSize: 11, color: '#cbd5e1' }}>€</span>
                  </div>
                  <div style={campo} title="Se attivo, per le bet di profilazione Lucy usa n. di bet, importo e quota minima scritti da Profiliamo (quando sono chiari); altrimenti segue il protocollo. Dopo averlo cambiato premi di nuovo «Prepara bet».">
                    <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>📣 SEGUI PROFILIAMO</span>
                    <input type="checkbox" checked={seguiProfiliamo} onChange={e => { setSeguiProfiliamo(e.target.checked); try { localStorage.setItem('profittracker_segui_profiliamo', e.target.checked ? '1' : '0') } catch {} }} />
                  </div>
                  <div style={campo} title="Se attivo, Lucy ti dice solo i conti da incrociare (massimo 5 incroci al giorno in tutto) e la partita la scegli tu. Se spento, Lucy cerca anche le partite e le quote.">
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: '#94a3b8', fontWeight: 800, cursor: 'pointer' }}>
                      <input type="checkbox" checked={lucySoloConti} onChange={e => { setLucySoloConti(e.target.checked); try { localStorage.setItem('profittracker_lucy_solo_conti', e.target.checked ? '1' : '0') } catch {} }} />
                      🔎 SOLO CONTI (max 5 incroci/giorno, partita scelta da me)
                    </label>
                  </div>
                  <div style={campo} title="Quanti incroci al giorno Lucy costruisce con i conti in Mantenimento (prima quelli fermi da più tempo). Gli incroci di Profilazione non sono limitati da questo valore.">
                    <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>🔁 INCROCI MANT./GIORNO</span>
                    <input type="number" min="0" max="5" step="1" value={lucyIncrociMantMax}
                      onChange={e => { const v = Math.min(5, Math.max(0, Math.floor(Number(e.target.value) || 0))); setLucyIncrociMantMax(v); try { localStorage.setItem('profittracker_lucy_incroci_mant_max', String(v)) } catch {} }}
                      style={{ ...inputNum, width: 50 }} />
                  </div>
                  <div style={campo} title="Livello minimo di copertura quando PronoX è molto sicuro (probabilità ≥ 85%). 100 = copertura sempre completa, PronoX non riduce nulla.">
                    <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>🛡️ COPERTURA MIN</span>
                    <input type="number" min="50" max="100" step="5" value={lucyCopMin}
                      onChange={e => { const v = Math.min(100, Math.max(50, Number(e.target.value) || 100)); setLucyCopMin(v); try { localStorage.setItem('profittracker_lucy_cop_min', String(v)) } catch {} }}
                      style={{ ...inputNum, width: 60 }} />
                    <span style={{ fontSize: 11, color: '#cbd5e1' }}>%</span>
                  </div>
                  {confermateOggiLucy().length > 0 && (
                    <button onClick={azzeraConfermeOggiLucy} title="Cancella solo la memoria operativa delle bet confermate oggi"
                      style={{ background: '#7f1d1d', color: '#fecaca', border: '1px solid #991b1b', borderRadius: 8, padding: '8px 10px', fontSize: 11, fontWeight: 900, cursor: 'pointer' }}>↺ Azzera conferme oggi</button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11, color: '#94a3b8' }}>
                  <span title={lucySync.msg || ''} style={{ color: lucySync.stato === 'errore' ? '#fca5a5' : lucySync.stato === 'ok' ? '#86efac' : '#94a3b8', fontWeight: 800 }}>
                    {lucySync.stato === 'ok' ? `☁️ Storico Lucy su Supabase · ${lucyConfermate.length} bet` : lucySync.stato === 'errore' ? `⚠️ Storico NON sincronizzato: ${lucySync.msg}` : '☁️ Sincronizzo lo storico…'}
                    <button onClick={() => caricaLucyDaSupabase()} style={{ marginLeft: 6, background: 'transparent', border: '1px solid #475569', color: '#cbd5e1', borderRadius: 6, fontSize: 10, padding: '1px 6px', cursor: 'pointer' }}>↻</button>
                  </span>
                  <span>🧊 Cache quote: 15 min</span>
                  {lucyOddsCrediti?.remaining != null && <span style={{ color: Number(lucyOddsCrediti.remaining) < 100 ? '#fca5a5' : '#86efac', fontWeight: 800 }}>TheRundown: {lucyOddsCrediti.remaining} datapoint rimasti</span>}
                  {lucyOddsCrediti?.last != null && <span>ultima chiamata: {lucyOddsCrediti.last} datapoint</span>}
                  {lucySportAggiornato && <span>ultimo calcolo: {lucySportAggiornato.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</span>}
                </div>
                {lucyPronoxDiag && (
                  <div style={{ fontSize: 11, color: '#93c5fd' }}>
                    {lucyPronoxDiag.erroriQuote?.length > 0 && <div style={{ color: '#fdba74', marginBottom: 3 }}>⚠️ Quote non disponibili per: {lucyPronoxDiag.erroriQuote.join(' · ')}</div>}
                    🧠 PronoX: {lucyPronoxDiag.feedCalcio} pronostici calcio · {lucyPronoxDiag.matchMercati} mercati abbinati · 🎾 tennis con quote: {lucyPronoxDiag.tennisRd ?? 0} · 🏟️ altri sport con quote: {lucyPronoxDiag.altriSport ?? 0}
                    {lucyPronoxDiag.feedErrore ? ` · segnali non leggibili (${lucyPronoxDiag.feedErrore})` : lucyPronoxDiag.feedCalcio === 0 ? ' · nessun segnale PronoX per oggi e domani: Lucy resta neutra, coperture al 100%' : ''}
                  </div>
                )}
              </div>
            )}
            {/* 02/10/2026 — le regole di mantenimento si aprono QUI, sotto il pulsante (prima finivano dentro l'Agenda, spesso chiusa) */}
            {mostraLegendaMant && lucyVista === 'operativa' && (
              <div style={{ marginTop: 9 }}>
                <RegoleMantenimento regole={regoleMant} setRegole={setRegoleMant} books={books} onMessage={setMessage} onError={setErrorMessage} />
              </div>
            )}
            {lucyRecuperi.length > 0 && (
              <div style={{ fontSize: 11, marginTop: 9, padding: '7px 9px', borderRadius: 8, background: 'rgba(249,115,22,.10)', border: '1px solid rgba(249,115,22,.40)', color: '#fdba74' }}>
                ↩️ {lucyRecuperi.length} bet arretrate riproposte: {lucyRecuperi.map(r => `${r.book} · ${r.intestatario} (dal ${String(r.dataOrigine).slice(5).split('-').reverse().join('/')}, ~${Math.round(r.stake)}€)`).join(' — ')}
              </div>
            )}
            {lucySportError && <div style={{ color: '#fbbf24', fontSize: 12, padding: '8px 10px', background: 'rgba(251,191,36,0.08)', borderRadius: 9, marginTop: 9 }}>{lucySportError}</div>}
          </div>
        )
      })()}


      {/* 14/10/2026: interruttore discreto per rivedere tutti i pannelli di servizio */}
      {lucyVista === 'operativa' && <div style={{ textAlign: 'right', margin: '0 0 8px' }}>
        <button onClick={cambiaMostraTutti} style={{ background: 'transparent', border: '1px solid rgba(100,116,139,.5)', color: '#94a3b8', borderRadius: 999, padding: '3px 12px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>{mostraTuttiPannelli ? '🔧 Nascondi i pannelli di servizio' : '🔧 Mostra tutti i pannelli'}</button>
      </div>}
      {/* 01/10/2026 — OGGI: cosa c'è da fare, a colpo d'occhio. Un clic apre la sezione */}
      {lucyVista === 'operativa' && mostraTuttiPannelli && (() => {
        const c = contaOggiProfilazione(agendaOggi.length)
        const chip = (id, icona, testo, n, colore) => (
          <button key={id} onClick={() => apriSezioneProfilazione(id)}
            style={{ background: n > 0 ? `${colore}22` : 'rgba(30,41,59,.6)', color: n > 0 ? colore : '#64748b', border: `1px solid ${n > 0 ? colore + '88' : '#334155'}`, borderRadius: 999, padding: '7px 13px', fontSize: 12, fontWeight: 900, cursor: 'pointer' }}>
            {icona} {n} {testo}
          </button>)
        return (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '0 0 14px', padding: '10px 12px', borderRadius: 12, background: 'rgba(15,23,42,.6)', border: '1px solid rgba(51,65,85,.8)' }}>
            <b style={{ color: '#e2e8f0', fontSize: 13, marginRight: 4 }}>📌 Oggi</b>
            {chip('avvisi', '📞', c.chat === 1 ? 'chat da sentire' : 'chat da sentire', c.chat, '#f472b6')}
            {chip('avvisi', '⚠️', c.avvisi === 1 ? 'avviso' : 'avvisi', c.avvisi, '#fbbf24')}
            {chip('agenda', '📋', 'in agenda', c.agenda, '#60a5fa')}
            {chip('pronox', '🎯', 'bet recupero PronoX', c.pronox, '#34d399')}
            <button onClick={() => setLucyTabellaAperta(true)} disabled={!c.incroci.tot && !c.pronox}
              style={{ background: (c.incroci.tot || c.pronox) ? 'rgba(14,165,233,.15)' : 'rgba(30,41,59,.6)', color: (c.incroci.tot || c.pronox) ? '#7dd3fc' : '#64748b', border: `1px solid ${(c.incroci.tot || c.pronox) ? '#0ea5e988' : '#334155'}`, borderRadius: 999, padding: '7px 13px', fontSize: 12, fontWeight: 900, cursor: (c.incroci.tot || c.pronox) ? 'pointer' : 'default' }}>
              ⚽ bet da piazzare: incroci {c.incroci.fatte}/{c.incroci.tot}{c.pronox ? ` · Masaniello ${c.pronox}` : ''}
            </button>
          </div>)
      })()}
      <Mantenimento10
        piano={pianoMant10()}
        pronto={lucySync?.stato === 'ok' && movimentiEsterni !== null}
        errore={lucySync?.stato === 'errore' ? lucySync.msg : ''}
        registrazione={b => lucyConfermate.find(x => String(x?.bookId) === String(b.id) && x.data === lucyOggi() && x.partita === 'Slot di mantenimento')}
        onAnnulla={annullaRegistrazioneManuale}
        importo={b => stakeMantenimentoProtocolloLucy(b)}
        onFatta={b => registraProfilazioneManuale({ book: b, data: lucyOggi(), tipoOp: 'Slot', importo: String(stakeMantenimentoProtocolloLucy(b)), descrizione: 'Slot di mantenimento', copreGiorno: false, cosa: 'mantenimento', senzaConferma: true })}
        standby={profStandby}
        onStandby={cambiaStandby}
        sitoBook={sitoBook}
        onApri={b => apriSuTelefoni(b.nome, sitoBook(b), [b.intestatario])}
        onApriTutti={conti => apriContiSuTelefoni(conti, 'le slot di oggi')}
      />
      {conSezione({ nascosta: true, id: 'avvisi', titolo: '⚠️ Avvisi · chat · giocate a mano', badge: contaOggiProfilazione().avvisiTesto, colore: '#fbbf24', aperta: true }, (
        <AvvisiContiPanel
          books={books}
          setBooks={setBooks}
          avvisi={avvisiVisibili()}
          setAvvisi={setAvvisiConti}
          lucyColloca={lucyCollocaConto}
          recuperi={recuperiConti}
          setRecuperi={setRecuperiConti}
          getRecuperoProtocollo={getRecuperoProtocollo}
          onMessage={setMessage}
          onError={setErrorMessage}
        />
      ))}
      {!profStandby && conSezione({ nascosta: true, id: 'profiliamo-oggi', titolo: '📣 Profiliamo oggi · cosa dice e per quali clienti', colore: '#a78bfa', aperta: true }, (
        <ProfiliamoOggi books={books} agendaOggi={agendaOggi} voci={profiliamoVoci} />
      ))}
      {conSezione({ nascosta: true, id: 'agenda', titolo: '📋 Agenda di oggi · mantenimento e profilazione', badge: agendaOggi.length ? `${agendaOggi.length} conti` : '', colore: '#60a5fa', aperta: true }, (
        <div style={{ display: 'grid', gridTemplateColumns: lucyVista === 'completa' ? '1fr 1fr' : '1fr', gap: 16, marginBottom: 16 }}>

          {/* AGENDA rimpicciolita */}
          <div style={{ background: 'rgba(29,78,216,0.10)', border: '1px solid rgba(29,78,216,0.30)', borderRadius: 16, padding: '14px 16px' }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#93c5fd', marginBottom: 10 }}>📋 {giornoLabel} — {agendaOggi.length} account da movimentare oggi <span style={{ fontSize: 11, fontWeight: 400, color: '#64748b' }}>({agendaOggi.filter(x => x.agenda.tipo === 'attivo').length} attivi · {agendaOggi.filter(x => x.agenda.tipo !== 'attivo' && x.agenda.tipo !== 'recupero').length} mantenimento{agendaOggi.some(x => x.agenda.tipo === 'recupero') ? ` · ${agendaOggi.filter(x => x.agenda.tipo === 'recupero').length} recupero` : ''})</span></div>
            {lucyVista === 'completa' && (() => { const r = riepilogoMantenimento60Lucy(); return (
              <div style={{ fontSize: 11, marginBottom: 8, padding: '6px 9px', borderRadius: 8, background: r.scaduti > 0 ? 'rgba(239,68,68,.10)' : 'rgba(34,197,94,.08)', border: r.scaduti > 0 ? '1px solid rgba(239,68,68,.35)' : '1px solid rgba(34,197,94,.30)', color: r.scaduti > 0 ? '#fca5a5' : '#86efac' }}>
                🛡️ Rete {regolaMant(null).ogni_giorni} giorni · {r.totale} conti in mantenimento: {r.ok} in regola · {r.daFare} da movimentare (≥{regolaMant(null).ogni_giorni - regolaMant(null).anticipo_giorni} gg) · <b>{r.scaduti} scaduti (≥{regolaMant(null).ogni_giorni} gg)</b> · {r.inAttesa} senza storico, prima scadenza da protocollo
              </div>) })()}
            {lucyVista === 'completa' && (() => { const r = riepilogoPostCicloLucy(); return (r.inCiclo + r.fineCiclo + r.daRiavviare) > 0 ? (
              <div style={{ fontSize: 11, marginBottom: 8, padding: '6px 9px', borderRadius: 8, background: r.daRiavviare > 0 ? 'rgba(249,115,22,.10)' : 'rgba(168,85,247,.08)', border: r.daRiavviare > 0 ? '1px solid rgba(249,115,22,.35)' : '1px solid rgba(168,85,247,.30)', color: r.daRiavviare > 0 ? '#fdba74' : '#d8b4fe' }}>
                🟣 Cicli di profilazione · {r.inCiclo} in corso · {r.fineCiclo} a fine ciclo (controlla le riservate) · <b>{r.daRiavviare} da riavviare</b>
              </div>) : null })()}
            {agendaOggi.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: 13 }}>Nessuna azione per oggi</div>
            ) : (() => {
              const gruppi = {}
              agendaOggi.forEach(({ book, agenda }) => {
                agenda.azioni.forEach(az => {
                  if (!gruppi[az]) gruppi[az] = []
                  gruppi[az].push({ book, badge: agenda.badge, mant: agenda.tipo === 'mantenimento', scaduto: !!agenda.scaduto, ritardo: !!agenda.ritardo, postCiclo: !!agenda.postCiclo })
                })
              })
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {Object.entries(gruppi).map(([azione, items]) => {
                    const perBook = {}
                    items.forEach(({ book, mant, scaduto, ritardo, postCiclo }) => {
                      if (!perBook[book.nome]) perBook[book.nome] = []
                      perBook[book.nome].push({ book, nome: book.intestatario, mant, scaduto, ritardo, postCiclo })
                    })
                    const isOpen = agendaAperto === azione
                    return (
                      <div key={azione} style={{ background: 'rgba(11,18,32,0.7)', borderRadius: 10, border: `1px solid ${isOpen ? 'rgba(56,189,248,0.4)' : 'rgba(51,65,85,0.6)'}`, overflow: 'hidden' }}>
                        <div onClick={() => setAgendaAperto(agendaAperto === azione ? null : azione)}
                          style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', userSelect: 'none' }}>
                          <span style={{ color: '#38bdf8', fontSize: 11, display: 'inline-block', transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}>▶</span>
                          <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: 12 }}>{azione}{parlaDiSlot(azione) && <PulsanteSlot onClick={() => setSlotPopup(azione)} />}</span>
                          <span style={{ marginLeft: 'auto', fontSize: 11, background: 'rgba(56,189,248,0.12)', color: '#38bdf8', padding: '2px 7px', borderRadius: 6, fontWeight: 700 }}>{items.length}</span>
                        </div>
                        {isOpen && (
                          <div style={{ padding: '3px 12px 10px', borderTop: '1px solid rgba(51,65,85,0.4)', display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {Object.entries(perBook).map(([bookNome, intestatari]) => (
                              <div key={bookNome} style={{ fontSize: 11, color: '#cbd5e1', padding: '2px 0' }}>
                                <span style={{ color: '#38bdf8', fontWeight: 700 }}>{bookNome}</span>
                                <span style={{ color: '#64748b' }}> — </span>
                                <span style={{ color: '#94a3b8' }}>{intestatari.map((it, ix) => (
                                  <span key={ix}>{ix > 0 ? ', ' : ''}{it.nome}
                                    {it.scaduto && <b style={{ color: '#f87171' }}> ⚠ SCADUTO</b>}
                                    {it.ritardo && <b style={{ color: '#fb923c' }}> in ritardo</b>}
                                    {it.postCiclo && <>
                                      <button onClick={() => segnaRiservataRicevuta(it.book)} title="È arrivata una riservata: i 30 giorni ripartono da oggi"
                                        style={{ marginLeft: 5, background: 'rgba(168,85,247,0.15)', border: '1px solid rgba(168,85,247,0.5)', color: '#d8b4fe', borderRadius: 6, fontSize: 10, padding: '0 6px', cursor: 'pointer' }}>📩 riservata ricevuta</button>
                                      <button onClick={() => riavviaCicloProfilo(it.book)} title="Riavvia da oggi il ciclo di profilazione di questo conto"
                                        style={{ marginLeft: 4, background: 'rgba(249,115,22,0.15)', border: '1px solid rgba(249,115,22,0.5)', color: '#fdba74', borderRadius: 6, fontSize: 10, padding: '0 6px', cursor: 'pointer' }}>↻ riavvia ciclo</button>
                                    </>}
                                    {it.mant && <button onClick={() => segnaMovimentatoLucy(it.book)} title="Segna il conto come movimentato oggi (bet fatta fuori da Lucy)"
                                      style={{ marginLeft: 5, background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.5)', color: '#86efac', borderRadius: 6, fontSize: 10, padding: '0 6px', cursor: 'pointer' }}>✓ fatto</button>}
                                  </span>))}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })()}
          </div>

          {/* MANTENIMENTO V2 */}
          {lucyVista === 'completa' && (
  <RegoleMantenimento regole={regoleMant} setRegole={setRegoleMant} books={books} onMessage={setMessage} onError={setErrorMessage} />
  )}

        </div>
      ))}
      {conSezione({ nascosta: true, id: 'pronox', titolo: '🎯 Recuperi con PronoX · Masaniello pilota', badge: pronoxDaFare ? `${pronoxDaFare} bet da fare` : '', colore: '#34d399', aperta: false }, (
        <>
        {/* 01/10/2026 — Recuperi con PronoX: Masaniello pilota (RecuperiPronox.jsx) */}
        <RecuperiPronoxPanel
          books={books}
          recuperi={recuperiConti}
          getRecuperoProtocollo={getRecuperoProtocollo}
          sitoBook={sitoBook}
          apriSuTelefoni={apriSuTelefoni}
          onMessage={setMessage}
          onError={setErrorMessage}
        incorporato={lucyVista === 'operativa'}
        onDaFare={setPronoxDaFare}
        apriContiSuTelefoni={apriContiSuTelefoni}
        />
        </>
      ))}
      {/* 23/10/2026 — Masaniello Hunterbet Pre-live (RecuperiHunterbet.jsx): nasce SPENTO, lo accende Sergio dal pannello */}
      {conSezione({ nascosta: true, id: 'hunterbet-masaniello', titolo: '🎯 Masaniello Hunterbet Pre-live', badge: '', colore: '#38bdf8', aperta: false }, (
        <RecuperiHunterbetPanel
          books={books}
          recuperi={recuperiConti}
          getRecuperoProtocollo={getRecuperoProtocollo}
          sitoBook={sitoBook}
          apriSuTelefoni={apriSuTelefoni}
          onMessage={setMessage}
          onError={setErrorMessage}
          apriContiSuTelefoni={apriContiSuTelefoni}
        />
      ))}
      {/* 01/10/2026 — SESSIONI LIVE LIBERE (dal file Randomizzatori) */}
      {conSezione({ nascosta: true, id: 'live', titolo: '🎰 Sessioni live · copertura roulette a scelta', badge: '', colore: '#a78bfa', aperta: false }, (
        <SessioneLivePanel
          books={books}
          contoUsabile={(b) => b.profilo_livello !== 'dormiente' && !lucyMaiProfilazione(b)}
          apriContiSuTelefoni={apriContiSuTelefoni}
          onMessage={setMessage}
          onError={setErrorMessage}
        />
      ))}
      {conSezione({ id: 'coda', titolo: '🔧 Recuperi', badge: '', colore: '#f87171', aperta: false }, (
        <RecuperoContiPanel
          books={books}
          recuperi={recuperiConti}
          setRecuperi={setRecuperiConti}
          setBooks={setBooks}
          setAvvisi={setAvvisiConti}
          avvisi={avvisiConti}
          getClasseBook={getClasseBook}
          ultimoMovimento={id => { const r = mappaRecupero.get(String(id)); return r ? (r.oggi ? lucyOggi() : r.prima) : '' }}
          getRecuperoProtocollo={getRecuperoProtocollo}
          onMessage={setMessage}
          onError={setErrorMessage}
        />
      ))}
      {conSezione({ id: 'mirate', titolo: '🎯 Profilazioni mirate', badge: '', colore: '#c084fc', aperta: false }, (
        <ProfilazioniMiratePanel
          books={books}
          terminato={clienteTerminato}
          gruppi={gruppiMirati}
          setGruppi={setGruppiMirati}
          fatte={fatteMirate}
          setFatte={setFatteMirate}
          giorniPausa={giorniPausaTotale}
          standby={profStandby}
          onUscita={async ids => {
            // 27/12/2026: chi esce da una mirata torna in mantenimento (i dormienti restano tali)
            const uscenti = books.filter(b => ids.includes(String(b.id)) && b.profilo_livello !== 'dormiente' && b.profilo_livello !== 'mantenimento')
            for (const b of uscenti) await updateProfiloLivello(b.id, 'mantenimento')
            if (uscenti.length) setMessage(`🟡 ${uscenti.length} ${uscenti.length === 1 ? 'conto torna' : 'conti tornano'} in mantenimento`)
          }}
          onProfilazione={id => updateProfiloLivello(Number(id), 'attivo')}
          onProfilazioneTutti={async ids => {
            // in blocco: per i book con più profilazioni tengo quella già scelta, altrimenti la prima (niente finestra per ogni conto)
            for (const id of ids) {
              const b = books.find(x => String(x.id) === String(id)); if (!b) continue
              const v = getVariantiProfilazione(b.nome)
              await updateProfiloLivello(b.id, 'attivo', v ? (b.profilo_variante || v[0].key) : null)
            }
            setMessage(`🟢 ${ids.length} conti messi in profilazione`)
          }}
          onApri={(nomeBook, conti) => apriSuTelefoni(nomeBook, sitoBook(conti[0]), conti.map(b => b.intestatario))}
          onVersa={b => { openQuickBookTx(b, 'versa'); try { window.focus() } catch (e) {} }}   // 02/11/2026: Versa dalla profilazione mirata (stesso versamento rapido dei Books)
          sitoBook={sitoBook}
          onMessage={setMessage}
          onError={setErrorMessage}
        />
      ))}
      {/* 01/10/2026 — PAGELLA PRONOX: i pronostici fotografati confrontati con gli esiti */}
      {conSezione({ nascosta: true, id: 'pagella', titolo: '📊 Pagella PronoX · i pronostici funzionano?', badge: '', colore: '#818cf8', aperta: false }, (
        <PagellaPronox onError={(e) => console.warn('[Pagella PronoX]', e)} />
      ))}
      {/* 02/10/2026 — ARCHIVIO OPERAZIONI: tutto quello che hai fatto (o deciso di non fare) */}
      {conSezione({ id: 'archivio', titolo: '📚 Archivio operazioni · cosa ho fatto', badge: '', colore: '#94a3b8', aperta: false }, (
        <ArchivioLucy books={books} />
      ))}

      {/* LUCY SPORT — proposta incroci dai dati PronoX */}
      {lucyVista === 'completa' && (
<div style={{ background: 'rgba(8,47,73,0.32)', border: '1px solid rgba(56,189,248,0.35)', borderRadius: 16, padding: '14px 16px', marginBottom: 16 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap', marginBottom:10 }}>
          <div>
            <div style={{ fontSize:14, fontWeight:900, color:'#e0f2fe' }}>🤖 Lucy Sport — Incroci automatici</div>
            <div style={{ fontSize:11, color:'#94a3b8', marginTop:2 }}>Prende le lavorazioni Sport di oggi e cerca coperture complete usando le quote medie TheRundown. Regole: stesso conto mai due esiti; stesso bookmaker + stessa partita = un solo esito anche con intestatari diversi.</div>
          </div>
          
            <div style={{display:'flex',alignItems:'center',gap:6,background:'rgba(15,23,42,.75)',border:'1px solid #334155',borderRadius:9,padding:'5px 8px'}}>
              <span style={{fontSize:10,color:'#94a3b8',fontWeight:800}}>💰 COSTO MAX OGGI</span>
              <input type="number" min="0" step="5" value={lucyCostoMax}
                onChange={e=>{const v=Math.max(0,Number(e.target.value)||0);setLucyCostoMax(v);try{localStorage.setItem('profittracker_lucy_costo_max',String(v))}catch{}}}
                style={{width:70,background:'#020617',color:'#f8fafc',border:'1px solid #475569',borderRadius:6,padding:'5px 6px',fontWeight:900,textAlign:'right'}} />
              <span style={{fontSize:11,color:'#cbd5e1'}}>€</span>
            </div>
            <div title="Se attivo, per le bet di profilazione Lucy usa n. di bet, importo e quota minima scritti da Profiliamo (quando sono chiari); altrimenti segue il protocollo. Dopo averlo cambiato premi di nuovo «Prepara bet»."
              style={{display:'flex',alignItems:'center',gap:6,background:'rgba(15,23,42,.75)',border:'1px solid #334155',borderRadius:9,padding:'5px 8px'}}>
              <span style={{fontSize:10,color:'#94a3b8',fontWeight:800}}>📣 SEGUI PROFILIAMO</span>
              <input type="checkbox" checked={seguiProfiliamo} onChange={e=>{setSeguiProfiliamo(e.target.checked);try{localStorage.setItem('profittracker_segui_profiliamo',e.target.checked?'1':'0')}catch{}}} />
            </div>
            <div title="Se attivo, Lucy ti dice solo i conti da incrociare (massimo 5 incroci al giorno in tutto) e la partita la scegli tu. Se spento, Lucy cerca anche le partite e le quote."
              style={{display:'flex',alignItems:'center',gap:6,background:'rgba(15,23,42,.75)',border:'1px solid #334155',borderRadius:9,padding:'5px 8px'}}>
              <label style={{display:'flex',alignItems:'center',gap:6,fontSize:10,color:'#94a3b8',fontWeight:800,cursor:'pointer'}}>
                <input type="checkbox" checked={lucySoloConti} onChange={e=>{setLucySoloConti(e.target.checked);try{localStorage.setItem('profittracker_lucy_solo_conti',e.target.checked?'1':'0')}catch{}}} />
                🔎 SOLO CONTI (max 5 incroci/giorno)
              </label>
            </div>
            <div title="Quanti incroci al giorno Lucy costruisce con i conti in Mantenimento (prima quelli fermi da più tempo)."
              style={{display:'flex',alignItems:'center',gap:6,background:'rgba(15,23,42,.75)',border:'1px solid #334155',borderRadius:9,padding:'5px 8px'}}>
              <span style={{fontSize:10,color:'#94a3b8',fontWeight:800}}>🔁 INCROCI MANT./GIORNO</span>
              <input type="number" min="0" max="5" step="1" value={lucyIncrociMantMax}
                onChange={e=>{const v=Math.min(5,Math.max(0,Math.floor(Number(e.target.value)||0)));setLucyIncrociMantMax(v);try{localStorage.setItem('profittracker_lucy_incroci_mant_max',String(v))}catch{}}}
                style={{width:50,background:'#020617',color:'#f8fafc',border:'1px solid #475569',borderRadius:6,padding:'5px 6px',fontWeight:900,textAlign:'right'}} />
            </div>
            <div title="Livello minimo di copertura quando PronoX è molto sicuro (probabilità ≥ 85%). 100 = copertura sempre completa, PronoX non riduce nulla."
              style={{display:'flex',alignItems:'center',gap:6,background:'rgba(15,23,42,.75)',border:'1px solid #334155',borderRadius:9,padding:'5px 8px'}}>
              <span style={{fontSize:10,color:'#94a3b8',fontWeight:800}}>🛡️ COPERTURA MIN</span>
              <input type="number" min="50" max="100" step="5" value={lucyCopMin}
                onChange={e=>{const v=Math.min(100,Math.max(50,Number(e.target.value)||100));setLucyCopMin(v);try{localStorage.setItem('profittracker_lucy_cop_min',String(v))}catch{}}}
                style={{width:60,background:'#020617',color:'#f8fafc',border:'1px solid #475569',borderRadius:6,padding:'5px 6px',fontWeight:900,textAlign:'right'}} />
              <span style={{fontSize:11,color:'#cbd5e1'}}>%</span>
            </div>
{confermateOggiLucy().length>0 && (
              <button onClick={azzeraConfermeOggiLucy}
                style={{background:'#7f1d1d',color:'#fecaca',border:'1px solid #991b1b',borderRadius:8,padding:'7px 9px',fontSize:9,fontWeight:900,cursor:'pointer'}}
                title="Cancella solo la memoria operativa delle bet confermate oggi">
                ↺ AZZERA CONFERME OGGI
              </button>
            )}
            <button onClick={()=>setLucyTabellaAperta(true)} disabled={!lucySportProposte.length}
              style={{background:lucySportProposte.length?'#0f766e':'#334155',color:'white',border:0,borderRadius:9,padding:'8px 11px',fontSize:10,fontWeight:900,cursor:lucySportProposte.length?'pointer':'default'}}>
              📋 TABELLA BET
            </button>
        </div>
        {lucySportAggiornato && <div style={{fontSize:10,color:'#64748b',marginBottom:4}}>Ultimo calcolo: {lucySportAggiornato.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}</div>}
        <div style={{display:'flex',gap:10,flexWrap:'wrap',fontSize:10,color:'#94a3b8',marginBottom:8}}>
          <span>🧊 Cache quote: 15 min</span>
          <span style={{color:'#7dd3fc'}}>🧠 PronoX: feed server-side Supabase · automatico</span>
          <span title={lucySync.msg||''} style={{color:lucySync.stato==='errore'?'#fca5a5':lucySync.stato==='ok'?'#86efac':'#94a3b8',fontWeight:800}}>
            {lucySync.stato==='ok' ? `☁️ Storico Lucy su Supabase · ${lucyConfermate.length} bet` : lucySync.stato==='errore' ? `⚠️ Storico NON sincronizzato (solo su questo browser): ${lucySync.msg}` : '☁️ Sincronizzo lo storico…'}
            <button onClick={()=>caricaLucyDaSupabase()} style={{marginLeft:6,background:'transparent',border:'1px solid #475569',color:'#cbd5e1',borderRadius:6,fontSize:10,padding:'1px 6px',cursor:'pointer'}}>↻</button>
          </span>
          {lucyOddsCacheInfo && <span>{lucyOddsCacheInfo.status==='HIT' ? `✓ cache usata (${Math.floor((lucyOddsCacheInfo.age||0)/60)} min)` : lucyOddsCacheInfo.status==='REFRESH' ? '↻ aggiornamento manuale' : '↻ quote appena scaricate'}</span>}
          {lucyOddsCrediti?.remaining!=null && <span style={{color:Number(lucyOddsCrediti.remaining)<100?'#fca5a5':'#86efac',fontWeight:800}}>TheRundown: {lucyOddsCrediti.remaining} datapoint rimasti</span>}
          {lucyOddsCrediti?.last!=null && <span>ultima chiamata: {lucyOddsCrediti.last} datapoint</span>}
        </div>
        {lucyRecuperi.length>0 && (
          <div style={{fontSize:10,marginBottom:8,padding:'7px 9px',borderRadius:8,background:'rgba(249,115,22,.10)',border:'1px solid rgba(249,115,22,.40)',color:'#fdba74'}}>
            ↩️ {lucyRecuperi.length} bet arretrate riproposte (max {LUCY_RECUPERO_MAX_GG} giorni): {lucyRecuperi.map(r=>`${r.book} · ${r.intestatario} (dal ${String(r.dataOrigine).slice(5).split('-').reverse().join('/')}, ~${Math.round(r.stake)}€)`).join(' — ')}
          </div>
        )}
        {lucyPronoxDiag && (
          <div style={{fontSize:10,marginBottom:8,padding:'7px 9px',borderRadius:8,
            background:lucyPronoxDiag.matchMercati>0?'rgba(16,185,129,.10)':'rgba(245,158,11,.10)',
            border:lucyPronoxDiag.matchMercati>0?'1px solid rgba(16,185,129,.35)':'1px solid rgba(245,158,11,.35)',
            color:lucyPronoxDiag.matchMercati>0?'#86efac':'#fbbf24'}}>
            {lucyPronoxDiag.erroriQuote?.length>0 && <div style={{color:'#fdba74',marginBottom:4}}>⚠️ Quote non disponibili per: {lucyPronoxDiag.erroriQuote.join(' · ')}</div>}
            <div style={{color:'#93c5fd',marginBottom:4}}>🎾 Tennis (ATP/WTA): {lucyPronoxDiag.tennisRd??0} partite con quote · 🏟️ Altri sport TheRundown (MLB, NFL, NHL, MLS, Liga MX, J-League, Europa League): {lucyPronoxDiag.altriSport??0} partite con quote — oggi e domani.</div>
            🧠 PronoX server: {lucyPronoxDiag.feedCalcio} pronostici calcio oggi · {lucyPronoxDiag.matchMercati} mercati abbinati alle partite con quote.
            {lucyPronoxDiag.feedErrore ? ` Tabella segnali non leggibile (${lucyPronoxDiag.feedErrore}): Lucy resta neutra, coperture al 100%.` : lucyPronoxDiag.feedCalcio===0 ? ' Nessun segnale PronoX per oggi e domani: la cron li scrive ogni giorno verso le 16:00 per il giorno dopo, quindi per i giorni non ancora elaborati è normale. Lucy resta neutra, coperture al 100%, e gli incroci si fanno lo stesso.' : lucyPronoxDiag.matchMercati===0 ? ' Nessun segnale PronoX è utilizzabile nelle partite/mercati con quote: Lucy resta neutra al 100%.' : ''}
          </div>
        )}
        {lucySportError && <div style={{ color:'#fbbf24', fontSize:12, padding:'8px 10px', background:'rgba(251,191,36,0.08)', borderRadius:9 }}>{lucySportError}</div>}
        {lucySportProposte.length > 0 && (
          <div style={{marginTop:9,display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,flexWrap:'wrap',
            background:'rgba(22,163,74,.10)',border:'1px solid rgba(34,197,94,.35)',borderRadius:10,padding:'10px 12px'}}>
            <div>
              <div style={{fontSize:13,fontWeight:900,color:'#86efac'}}>✓ INCROCI PRONTI</div>
              <div style={{fontSize:10,color:'#94a3b8',marginTop:2}}>
                {lucySportProposte.length} incroci preparati · costo teorico {Math.abs(costoTeoricoSportOggi()).toFixed(2)}€ / max {Number(lucyCostoMax).toFixed(2)}€
              </div>
            </div>
            <button onClick={()=>setLucyTabellaAperta(true)}
              style={{background:'#2563eb',color:'white',border:0,borderRadius:8,padding:'8px 12px',fontSize:10,fontWeight:900,cursor:'pointer'}}>
              📋 APRI TABELLA BET
            </button>
          </div>
        )}
      </div>
)}


      
      {lucySportNonCollocate.length > 0 && (
        <div style={{fontSize:10,color:'#fca5a5',margin:'7px 0 10px'}}>
          🔴 {lucySportNonCollocate.length} bet da completare/rinviate — dettagli nella Tabella Bet.
        </div>
      )}

      {lucyRinviate.length>0 && (
        <div style={{background:'rgba(120,53,15,.14)',border:'1px solid rgba(251,191,36,.35)',borderRadius:10,padding:'9px 10px',marginBottom:10}}>
          <div style={{fontSize:11,fontWeight:900,color:'#fbbf24'}}>🕒 RINVIATE PER BUDGET COSTO — {lucyRinviate.length} incroci</div>
          <div style={{fontSize:10,color:'#94a3b8',marginTop:3}}>Non vengono forzati oggi. Lucy li riprenderà nei successivi calcoli insieme ai target ancora incompleti.</div>
        </div>
      )}

      {/* ARCHIVIO LUCY SPORT */}
      {lucyVista === 'completa' && (
<div style={{background:'#071525',border:'1px solid #1e3a5f',borderRadius:12,padding:12,marginBottom:12}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}}>
          <div>
            <div style={{fontSize:13,fontWeight:900,color:'#e2e8f0'}}>📚 Storico Lucy — puntato giornaliero</div>
            <div style={{fontSize:10,color:'#64748b',marginTop:2}}>Archivia solo quando confermi che le giocate proposte sono state effettivamente piazzate.</div>
          </div>
          <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
            <button onClick={confermaGiocateLucy} disabled={!lucySportProposte.length}
              style={{background:lucySportProposte.length?'#16a34a':'#334155',color:'white',border:0,borderRadius:8,padding:'7px 10px',fontSize:10,fontWeight:900,cursor:lucySportProposte.length?'pointer':'default'}}>
              ✓ CONFERMA GIOCATE E ARCHIVIA
            </button>
            {lucyStorico.length>0 && <button onClick={cancellaTuttoStoricoLucy}
              style={{background:'#7f1d1d',color:'#fecaca',border:'1px solid #991b1b',borderRadius:8,padding:'7px 10px',fontSize:10,fontWeight:900,cursor:'pointer'}}>
              CANCELLA TUTTO
            </button>}
          </div>
        </div>

        {lucyStorico.length===0 ? (
          <div style={{fontSize:10,color:'#475569',marginTop:9}}>Nessuna giornata archiviata.</div>
        ) : (
          <div style={{display:'grid',gap:8,marginTop:10}}>
            {lucyStorico.map(g=>(
              <details key={g.id} style={{background:'#0b1728',border:'1px solid #1e293b',borderRadius:9,padding:'8px 9px'}}>
                <summary style={{cursor:'pointer',color:'#f8fafc',fontSize:11,fontWeight:900}}>
                  {new Date(g.data+'T12:00:00').toLocaleDateString('it-IT')} · totale giornata {Number(g.totale).toFixed(2)}€ · {g.righe.length} conti
                </summary>
                <div style={{display:'grid',gap:5,marginTop:8}}>
                  {g.righe.map((r,i)=>(
                    <details key={`${r.bookId}-${i}`} style={{background:'#07111f',borderRadius:7,padding:'6px 8px'}}>
                      <summary style={{cursor:'pointer',fontSize:10,color:'#cbd5e1'}}>
                        <b style={{color:'#f8fafc'}}>{r.book} · {r.intestatario}</b> → <b style={{color:'#86efac'}}>{Number(r.totale).toFixed(2)}€</b>
                        <span style={{color:'#64748b'}}> · prof {Number(r.profilazione).toFixed(0)}€ · extra {Number(r.extraProfilazione).toFixed(0)}€ · mant {Number(r.mantenimento).toFixed(0)}€</span>
                      </summary>
                      <div style={{marginTop:5,display:'grid',gap:3}}>
                        {r.dettagli.map((d,j)=>(
                          <div key={j} style={{fontSize:9,color:'#94a3b8'}}>
                            {d.incrocio} · {d.esito} · {Number(d.stake).toFixed(2)}€ @ {Number(d.quota||0).toFixed(2)} · {d.tipo}
                          </div>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
                <button onClick={()=>cancellaGiornataLucy(g.id)}
                  style={{marginTop:8,background:'transparent',color:'#fca5a5',border:'1px solid #7f1d1d',borderRadius:6,padding:'5px 8px',fontSize:9,fontWeight:800,cursor:'pointer'}}>
                  Cancella giornata
                </button>
              </details>
            ))}
          </div>
        )}
      </div>
)}

      
      {lucyTabellaAperta && (
        <div onClick={()=>setLucyTabellaAperta(false)}
          style={{position:'fixed',inset:0,zIndex:9999,background:'rgba(2,6,23,.82)',display:'flex',alignItems:'center',justifyContent:'center',padding:18}}>
          <div onClick={e=>e.stopPropagation()}
            style={{width:'min(1150px,96vw)',maxHeight:'92vh',overflowY:'auto',overflowX:'hidden',background:'#f8fafc',borderRadius:12,boxShadow:'0 24px 70px rgba(0,0,0,.55)',color:'#111827'}}>
            {(() => {
              const tutti=lucySportProposte.map((p,pi)=>({p,pi}))
              const etichetteSport=[...new Set(tutti.map(({p})=>sportLabelLucy(p)))]
              const conteggi=tutti.reduce((s,{p,pi})=>{ const {dettagli}=righeIncrocioLucy(p,pi); return {tot:s.tot+dettagli.length,fatte:s.fatte+dettagli.filter(d=>d.ok).length} },{tot:0,fatte:0})
              const visibili=tutti.filter(({p,pi})=>{
                if(lucyTabSport!=='tutti' && sportLabelLucy(p)!==lucyTabSport) return false
                if(lucyTabFiltro==='dafare' && righeIncrocioLucy(p,pi).dettagli.every(d=>d.ok)) return false
                return true
              })
              const chip=(attivo)=>({background:attivo?'#1e293b':'#fff',color:attivo?'#fff':'#334155',border:'1px solid #94a3b8',borderRadius:14,padding:'3px 10px',fontSize:10,fontWeight:800,cursor:'pointer'})
              let numero=0
              return (<>
                <div style={{position:'sticky',top:0,zIndex:2,background:'#e2e8f0',borderBottom:'1px solid #94a3b8',padding:'10px 12px'}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10}}>
                    <div>
                      <div style={{fontSize:15,fontWeight:900}}>📋 Lucy — Tutte le bet da piazzare</div>
                      <div style={{fontSize:10,color:'#475569'}}>Un riquadro per incrocio: conti, cosa giocare, quanto e a che quota. Ogni esito ha il suo colore, il verde chiaro indica le bet già fatte.</div>
                    </div>
                    <button onClick={()=>setLucyTabellaAperta(false)}
                      style={{background:'#dc2626',color:'white',border:0,borderRadius:7,padding:'7px 11px',fontWeight:900,cursor:'pointer'}}>✕ CHIUDI</button>
                  </div>
                  <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',marginTop:8}}>
                    <button onClick={()=>setLucyTabFiltro('tutte')} style={chip(lucyTabFiltro==='tutte')}>Tutte</button>
                    <button onClick={()=>setLucyTabFiltro('dafare')} style={chip(lucyTabFiltro==='dafare')}>Solo da fare</button>
                    <span style={{width:1,height:16,background:'#94a3b8',margin:'0 4px'}} />
                    <button onClick={()=>setLucyTabSport('tutti')} style={chip(lucyTabSport==='tutti')}>Tutti gli sport</button>
                    {etichetteSport.map(s=><button key={s} onClick={()=>setLucyTabSport(s)} style={chip(lucyTabSport===s)}>{s}</button>)}
                    <span style={{marginLeft:'auto',fontSize:11,fontWeight:900,color:conteggi.fatte===conteggi.tot&&conteggi.tot>0?'#166534':'#334155'}}>Bet fatte: {conteggi.fatte}/{conteggi.tot}</span>
                  </div>
                </div>
                <div style={{padding:'12px'}}>
                  {visibili.length===0 && <div style={{padding:16,textAlign:'center',color:'#64748b',fontWeight:700}}>Nessun incrocio con questo filtro.</div>}
                  {/* 10/10/2026 (Sergio): anche le bet piazzate in anticipo per domani restano divise: incroci di MANTENIMENTO da una parte, PROFILAZIONE a parte */}
                  {[['oggi','mant','🔁 OGGI — INCROCI DI MANTENIMENTO'],['oggi','rec','🔧 OGGI — RECUPERO CONTI (bet sport previste oggi)'],['oggi','prof','🧾 OGGI — PROFILAZIONE (bet sport previste oggi)'],['domani','mant','📆 DOMANI — INCROCI DI MANTENIMENTO (piazzati in anticipo)'],['domani','rec','📆 DOMANI — RECUPERO CONTI (piazzate in anticipo)'],['domani','prof','📆 DOMANI — PROFILAZIONE (piazzate in anticipo)']].map(([g,sez,titolo])=>{
                    // 29/10/2026 (Sergio): i conti in recupero non sono profilazione: titolo a parte; "PROFILAZIONE" solo se c'è davvero un conto in profilazione
                    const tipoSez=p=>p.sezione==='mant'?'mant':((p.assegnazioni||[]).some(a=>a.tipoConto==='profilazione')?'prof':'rec')
                    const dellGiorno=visibili.filter(({p})=>(p.giorno||'oggi')===g && tipoSez(p)===sez)
                    if(!dellGiorno.length) return null
                    return (
                      <div key={g+sez}>
                        <div style={{background:sez==='prof'?(g==='oggi'?'#7c3aed':'#8b5cf6'):sez==='rec'?(g==='oggi'?'#b91c1c':'#dc2626'):(g==='oggi'?'#1e293b':'#475569'),color:'#fff',borderRadius:8,padding:'5px 12px',fontWeight:900,fontSize:12,margin:'2px 0 10px'}}>{titolo} · {dellGiorno.length} {dellGiorno.length===1?'incrocio':'incroci'}</div>
                        {dellGiorno.map(({p,pi})=>{ numero+=1; return bloccoIncrocioLucy(p,pi,numero) })}
                      </div>
                    )
                  })}
                </div>
              </>)
            })()}

            {/* 02/10/2026 — MASANIELLO PILOTA nella stessa tabella: bet SCOPERTE (copertura 0) */}
            <div style={{margin:'0 12px 12px',background:'#0f172a',borderRadius:10,padding:'10px 12px'}}>
              <RecuperiPronoxPanel
                modo="tabella"
                books={books}
                recuperi={recuperiConti}
                getRecuperoProtocollo={getRecuperoProtocollo}
                sitoBook={sitoBook}
                apriSuTelefoni={apriSuTelefoni}
                onMessage={setMessage}
                onError={setErrorMessage}
                onDaFare={setPronoxDaFare}
                apriContiSuTelefoni={apriContiSuTelefoni}
              />
            </div>

            <div style={{padding:'10px 12px',background:'#e2e8f0',borderTop:'2px solid #64748b',display:'flex',gap:18,flexWrap:'wrap',fontSize:11}}>
              <b>Puntato confermato oggi: {confermateOggiLucy().reduce((s,x)=>s+Number(x.stake||0),0).toFixed(2)} €</b>
              <b style={{color:costoTeoricoSportOggi()<0?'#b91c1c':'#166534'}}>P/L teorico piano corrente: {costoTeoricoSportOggi().toFixed(2)} €</b>
              <b style={{color:'#1d4ed8'}}>Costo massimo impostato: {Number(lucyCostoMax).toFixed(2)} €</b>
              <b style={{color:'#166534'}}>Margine costo residuo: {Math.max(0,Number(lucyCostoMax)+costoTeoricoSportOggi()).toFixed(2)} €</b>
              <span style={{color:'#475569'}}>Lucy rinvia gli incroci che farebbero superare il tetto di costo.</span>
            </div>

            {lucySportNonCollocate.length>0 && (
              <div style={{padding:12,background:'#fee2e2',borderTop:'2px solid #ef4444'}}>
                <div style={{fontWeight:900,color:'#991b1b',marginBottom:6}}>🔴 DA COMPLETARE</div>
                {lucySportNonCollocate.map((s,i)=>(
                  <div key={i} style={{fontSize:11,color:'#7f1d1d',margin:'3px 0'}}>
                    <b>{s.book.nome} · {s.book.intestatario}</b> <span style={{background:'#fecaca',borderRadius:4,padding:'0 5px',fontWeight:800}}>{s.tipoConto||'profilazione'}{s.spot?' · spot':''}</span> — Bet {s.betNumero}/{s.betRichieste} — circa {Number(s.stake).toFixed(0)} € — {s.motivo==='rinviata per budget costo' ? 'rinviata: supererebbe il costo massimo di oggi' : 'nessuna partita compatibile oggi (una partita = un incrocio; stesso bookmaker = stesso esito)'}.
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* LUCY LIVE — usa anche gli altri conti in Profilazione come copertura/amici */}
      {lucyVista === 'completa' && (
<div style={{ background:'rgba(76,29,149,0.16)', border:'1px solid rgba(167,139,250,0.35)', borderRadius:16, padding:'14px 16px', marginBottom:16 }}>
        <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
          <div style={{fontSize:14,fontWeight:900,color:'#ede9fe'}}>🎰 Lucy Live — Incroci Casinò</div>
          <button onClick={()=>setLucyLiveTabellaAperta(true)} disabled={!lucyLiveProposte.length}
            style={{marginLeft:'auto',background:lucyLiveProposte.length?'#7c3aed':'#334155',color:'white',border:0,borderRadius:8,padding:'7px 10px',fontSize:10,fontWeight:900,cursor:lucyLiveProposte.length?'pointer':'default'}}>
            📋 TABELLA LIVE
          </button>
        </div>
        <div style={{fontSize:11,color:'#94a3b8',marginTop:2,marginBottom:10}}>
          Se oggi un conto deve fare Casinò Live, Lucy cerca 5 amici fra gli altri conti in Profilazione, anche se oggi non avevano una lavorazione propria.
        </div>
        {lucyLiveProposte.length === 0 ? (
          <div>Preparazione sospesa. Consulta Oggi da fare per le scadenze.</div>
        ) : (
          <div style={{display:'flex',flexDirection:'column',gap:9}}>
            {lucyLiveProposte.map((p,idx)=>(
              <div key={`${p.target.id}-${idx}`} style={{background:'rgba(11,18,32,.82)',border:'1px solid rgba(71,85,105,.8)',borderRadius:12,padding:'10px 12px'}}>
                <div style={{fontWeight:900,color:'#f8fafc',marginBottom:6}}>
                  Incrocio Live #{idx+1} — {p.target.nome} · {p.target.intestatario}
                </div>
                <div style={{fontSize:10,color:'#a78bfa',marginBottom:8}}>{p.azione}</div>
                {p.insufficiente ? (
                  <div style={{fontSize:11,color:'#fbbf24'}}>⚠️ Trovati solo {p.amici.length} amici disponibili: ne servono {p.amiciRichiesti || 5}{p.amiciRichiesti === 2 ? ' (StarCasinò: tra Sisal, Lottomatica, PokerStars, Snai, Goldbet, StarCasinò, Planetwin365 in Profilazione)' : ' per formare un incrocio da 6 conti'}.</div>
                ) : (
                  <>
                    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:6}}>
                      {p.gruppo.map((g,i)=>(
                        <div key={`${g.book.id}-${i}`} style={{background:'rgba(15,23,42,.78)',borderRadius:8,padding:'7px 8px',fontSize:11,color:'#cbd5e1'}}>
                          <div><b style={{color:i===0?'#4ade80':'#e2e8f0'}}>{g.ruolo}</b> — {g.book.nome} · {g.book.intestatario}</div>
                          <div style={{marginTop:4,color:'#93c5fd'}}>{g.tipo==='Sestina'?'Sestina':'Numeri'}: {g.numeri.join(', ')}</div>
                          <div style={{marginTop:3,color:'#64748b'}}>{g.tipo==='Sestina' ? `Sestina ${g.budget}€ a giro` : `${g.stakeNumeroIndicativo}€ a numero = ${g.budget}€ a giro`} · ripeti almeno {g.ripetizioni}× = {g.budgetTotale}€</div>
                        </div>
                      ))}
                    </div>
                    {(() => { const perGiro=p.gruppo.reduce((z,g)=>z+Number(g.budget||0),0); const rientro=36*(Number(p.gruppo[0]?.stakeNumeroIndicativo)||LUCY_LIVE_EURO_NUMERO); return (
                      <div style={{fontSize:10,color:'#a78bfa',marginTop:7}}>Per ogni giro: puntata totale {perGiro}€ · rientro {rientro}€ qualunque numero esca · costo teorico {Math.max(0,perGiro-rientro)}€ a giro, {Math.max(0,perGiro-rientro)*LUCY_LIVE_RIPETIZIONI}€ con {LUCY_LIVE_RIPETIZIONI} giri.</div>) })()}
                    <div style={{fontSize:10,color:'#64748b',marginTop:4}}>{p.starcasino ? 'StarCasinò: Roulette Live Standard condivisa (almeno 100 persone), stesso giro per tutti · StarCasinò 20 numeri, amici sui numeri restanti, 25€ a numero (sestina Lottomatica/GoldBet = 150€) · 2 giri.' : 'Copertura 0–36: Lottomatica/GoldBet su sestine (60€ a sestina); gli altri book sui numeri residui randomizzati (10€ a numero).'} Prima di giocare puoi adattare numeri e puntate ai limiti reali del tavolo.</div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
)}


      {lucyLiveTabellaAperta && (
        <div onClick={()=>setLucyLiveTabellaAperta(false)}
          style={{position:'fixed',inset:0,zIndex:9999,background:'rgba(2,6,23,.82)',display:'flex',alignItems:'center',justifyContent:'center',padding:18}}>
          <div onClick={e=>e.stopPropagation()} style={{width:'min(1350px,96vw)',maxHeight:'90vh',overflow:'auto',background:'#f8fafc',borderRadius:12,color:'#111827'}}>
            <div style={{position:'sticky',top:0,zIndex:2,background:'#ede9fe',borderBottom:'1px solid #a78bfa',padding:'10px 12px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <div><b>🎰 Lucy Live — Tabella operativa</b><div style={{fontSize:10,color:'#6b7280'}}>Una riga per conto · 10€ a numero, 60€ a sestina · ripeti almeno 3 volte nel giorno del live</div></div>
              <button onClick={()=>setLucyLiveTabellaAperta(false)} style={{background:'#dc2626',color:'white',border:0,borderRadius:7,padding:'7px 11px',fontWeight:900}}>✕ CHIUDI</button>
            </div>
            <table style={{width:'100%',borderCollapse:'collapse',fontSize:11}}>
              <thead style={{background:'#ddd6fe'}}>
                <tr>{['#','BOOK','INTESTATARIO','RUOLO','TIPO','NUMERI / SESTINA','A GIRO','× RIPETIZIONI','TOTALE','📱'].map(h=><th key={h} style={{border:'1px solid #a78bfa',padding:7,textAlign:'left'}}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {lucyLiveProposte.flatMap((p,pi)=>(p.gruppo||[]).map((g,gi)=>(
                  <tr key={`${pi}-${g.book.id}-${gi}`} style={{background:gi%2?'#f5f3ff':'white'}}>
                    <td style={{border:'1px solid #ddd6fe',padding:6}}>{pi+1}</td>
                    <td style={{border:'1px solid #ddd6fe',padding:6,fontWeight:800}}>{g.book.nome}</td>
                    <td style={{border:'1px solid #ddd6fe',padding:6}}>{g.book.intestatario}</td>
                    <td style={{border:'1px solid #ddd6fe',padding:6}}>{g.ruolo}</td>
                    <td style={{border:'1px solid #ddd6fe',padding:6,fontWeight:800}}>{g.tipo}</td>
                    <td style={{border:'1px solid #ddd6fe',padding:6}}>{(g.numeri||[]).join(', ')}</td>
                    <td style={{border:'1px solid #ddd6fe',padding:6,textAlign:'right'}}>{Number(g.budget||0).toFixed(2)} €{g.tipo==='Sestina'?'':` (${g.stakeNumeroIndicativo}€/numero)`}</td>
                    <td style={{border:'1px solid #ddd6fe',padding:6,textAlign:'center'}}>{g.ripetizioni||1}×</td>
                    <td style={{border:'1px solid #ddd6fe',padding:6,textAlign:'right',fontWeight:800}}>{Number(g.budgetTotale||g.budget||0).toFixed(2)} €</td>
                    <td style={{border:'1px solid #ddd6fe',padding:6,textAlign:'center',whiteSpace:'nowrap'}}>
                      {gi===0 && <button title="Registra il gruppo come giocato (finisce nell'archivio)" onClick={()=>giocataLiveLucy(p,pi)} style={{background:'#16a34a',color:'white',border:0,borderRadius:6,padding:'3px 7px',fontWeight:900,fontSize:10,cursor:'pointer',marginRight:4}}>✓ Giocata</button>}
                      {gi===0 && <button title="Rimanda questo gruppo: torna nella lista Oggi da fare nel giorno che scegli" onClick={()=>rimandaLiveLucy(p,pi)} style={{background:'#fef3c7',color:'#92400e',border:'1px solid #fcd34d',borderRadius:6,padding:'3px 7px',fontWeight:900,fontSize:10,cursor:'pointer',marginRight:4}}>🔁 Rimanda</button>}
                      {gi===0 && liveEsiti[`${p.target.id}`] && <span style={{fontSize:10,fontWeight:900,color:liveEsiti[`${p.target.id}`]==='giocata'?'#166534':'#92400e',marginRight:4}}>{liveEsiti[`${p.target.id}`]==='giocata'?'✅ giocata':'🔁 '+liveEsiti[`${p.target.id}`]}</span>}
                      {gi===0 && <button title="Apre tutti i book del gruppo sui telefoni giusti" onClick={()=>apriContiSuTelefoni((p.gruppo||[]).map(x=>x.book), `il gruppo live ${pi+1}`)} style={{background:'#0ea5e9',color:'white',border:0,borderRadius:6,padding:'3px 7px',fontWeight:900,fontSize:10,cursor:'pointer',marginRight:4}}>📱 gruppo</button>}
                      <button title="Apri solo questo book" onClick={()=>apriContiSuTelefoni([g.book], `${g.book.nome} di ${g.book.intestatario}`)} style={{background:'#e0f2fe',color:'#0369a1',border:'1px solid #7dd3fc',borderRadius:6,padding:'3px 6px',fontSize:10,cursor:'pointer'}}>📱</button>
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
            <div style={{padding:'11px 12px',background:'#ede9fe',borderTop:'2px solid #8b5cf6',fontSize:11}}>
              {lucyLiveProposte.filter(p=>p.insufficiente).map((p,i)=>(
                <div key={`ins-${i}`} style={{marginBottom:6,color:'#92400e',background:'#fef3c7',border:'1px solid #fcd34d',borderRadius:6,padding:'4px 8px',fontWeight:800}}>⚠️ {p.target.nome} · {p.target.intestatario}: Live NON in tabella, trovati solo {p.amici.length} amici liberi su {p.amiciRichiesti||5} (servono conti in Profilazione non già usati oggi).</div>))}
              {(() => { const incompleti=lucyLiveProposte.map((p,pi)=>({pi,m:p.insufficiente||p.starcasino?[]:numeriScopertiLive(p)})).filter(x=>x.m.length); return incompleti.length ? (
                <div style={{marginBottom:6,color:'#991b1b',background:'#fee2e2',border:'1px solid #fca5a5',borderRadius:6,padding:'4px 8px',fontWeight:800}}>⚠️ {incompleti.map(x=>`Gruppo ${x.pi+1}: numeri scoperti ${x.m.join(', ')}`).join(' · ')} — il tavolo non è coperto del tutto, il costo qui sotto non vale. Ripreparare gli incroci.</div>) : null })()}
              <b>Costo teorico Live: {costoZeroLiveOggi().toFixed(2)} €</b>
              <span style={{marginLeft:12,color:'#6b7280'}}>10€ a numero e 60€ a sestina coprono tutto il tavolo: puntati 370€, rientro 360€ qualunque numero esca (costo teorico 10€ a giro), da ripetere almeno {LUCY_LIVE_RIPETIZIONI} volte.</span>
            </div>
          </div>
        </div>
      )}

      {lucyVista === 'operativa' && (
        <div onClick={() => setGestioneContiAperta(v => !v)}
          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', borderRadius: 12, border: '1px solid rgba(51,65,85,0.85)', background: 'rgba(11,18,32,0.7)', color: '#e2e8f0', fontSize: 13, fontWeight: 700, marginBottom: 12, userSelect: 'none' }}>
          🔎 Gestione conti
          <span style={{ color: '#94a3b8', fontWeight: 600, fontSize: 12 }}>· {totAttivi} profilazione · {totMantenimento} mantenimento · {totDormienti} dormienti · {totRecupero} in recupero · {totNessuno} non impostati</span>
          <span style={{ marginLeft: 'auto', color: '#38bdf8' }}>{gestioneContiAperta ? '▲ chiudi' : '▼ apri'}</span>
        </div>
      )}

{(lucyVista === 'completa' || gestioneContiAperta) && (<>
<div style={statsGridCompact}>
        <div style={{ background: 'rgba(34,197,94,0.10)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: 16, padding: '14px 18px' }}>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Profilazione</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#22c55e' }}>{totAttivi}</div>
        </div>
        <div style={{ background: 'rgba(251,191,36,0.10)', border: '1px solid rgba(251,191,36,0.25)', borderRadius: 16, padding: '14px 18px' }}>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Mantenimento</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#fbbf24' }}>{totMantenimento}</div>
        </div>
        <div style={{ background: 'rgba(100,116,139,0.10)', border: '1px solid rgba(100,116,139,0.25)', borderRadius: 16, padding: '14px 18px' }}>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Dormienti</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#94a3b8' }}>{totDormienti}</div>
        </div>
        <div style={{ background: 'rgba(11,18,32,0.8)', border: '1px solid rgba(51,65,85,0.85)', borderRadius: 16, padding: '14px 18px' }}>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Non impostati</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#f8fafc' }}>{totNessuno}</div>
        </div>
        <div style={{ background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 16, padding: '14px 18px' }}>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Limitati · in recupero</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#f87171' }}>{totRecupero}</div>
        </div>
        <div style={{ background: 'rgba(56,189,248,0.10)', border: '1px solid rgba(56,189,248,0.25)', borderRadius: 16, padding: '14px 18px' }}>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Capitale stimato attivi</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#38bdf8' }}>{formatCurrency(capitaleStimato)}</div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <input style={filterInput} placeholder="Cerca book o intestatario..." value={profilazioneSearch} onChange={e => setProfilazioneSearch(e.target.value)} />
        <select style={filterInput} value={profilazioneFilter.livello} onChange={e => setProfilazioneFilter(p => ({ ...p, livello: e.target.value }))}>
          <option value="">Tutti i livelli</option>
          <option value="attivo">🟢 Profilazione</option>
          <option value="mantenimento">🟡 Mantenimento</option>
          <option value="dormiente">⚫ Dormienti</option>
          <option value="recupero">🔧 Limitati · in recupero</option>
          <option value="nessuno">⚪ Non impostati</option>
        </select>
        <select style={filterInput} value={profilazioneFilter.intestatario} onChange={e => setProfilazioneFilter(p => ({ ...p, intestatario: e.target.value }))}>
          <option value="">Tutti gli intestatari</option>
          {intestatari.map(i => <option key={i} value={i}>{i}</option>)}
        </select>
        <button style={tinyBlueButton} onClick={() => { setProfilazioneFilter({ intestatario: '', book: '', livello: '' }); setProfilazioneSearch('') }}>Pulisci</button>
      </div>

      <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 10 }}>{filteredProf.length} account visualizzati</div>

      <div style={tableWrap}>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>Book</th>
              <th style={th}>Intestatario</th>
              <th style={th}>Livello</th>
              <th style={th}>Protocollo</th>
              <th style={th}>Capitale min</th>
              <th style={th}>Inizio ciclo</th>
              <th style={thActions}>Azioni</th>
            </tr>
          </thead>
          <tbody>
            {filteredProf.map(book => {
              const protoNuovo = book.profilo_livello === 'attivo' ? getRiassuntoProtocolloAttivo(book.nome, book.profilo_variante) : null
              const variantiBook = getVariantiProfilazione(book.nome)
              const proto = protoNuovo || getProtocollo(book.nome)
              const limitato = bookInRecuperoLimitato(book)           // 06/10/2026
              const tipiLimitato = limitazioniDaNota(book.note)
              const limitatoSport = limitato && (tipiLimitato.includes('sport') || contoSportLimitato(book))
              const etichettaRecupero = limitatoSport ? 'in recupero per sport' : 'in recupero'
              const badge = limitato ? { bg: 'rgba(239,68,68,0.18)', color: '#f87171', label: `🔧 Limitato · ${etichettaRecupero}` } : getLivelloBadge(book.profilo_livello)
              const limitatoProf = limitato && book.profilo_livello === 'attivo'      // 28/10/2026: limitato messo in profilazione
              return (
                <tr key={book.id} style={tr}>
                  <td style={tdStrong}>{book.nome}</td>
                  <td style={td}>{book.intestatario || '-'}</td>
                  <td style={td}>
                    <span style={{ background: badge.bg, color: badge.color, padding: '4px 10px', borderRadius: 8, fontSize: 12, fontWeight: 700 }}>{badge.label}</span>
                    {limitatoProf && <span style={{ display: 'inline-block', marginTop: 4, background: 'rgba(34,197,94,0.18)', color: '#22c55e', padding: '4px 10px', borderRadius: 8, fontSize: 12, fontWeight: 700 }}>🟢 Profilazione</span>}
                  </td>
                  <td style={{ ...td, maxWidth: 280 }}>
                    {limitato ? (
                      <div style={{ fontSize: 12, color: '#fca5a5' }}>
                        🔧 Conto limitato {tipiLimitato.join(' + ')}: lo segue il pannello <b>Recupero conti limitati</b>. Quando torna libero togli "limitato…" dalla nota e riprende il suo livello.
                        {limitatoProf && (() => {
                          const az = getAzioniOggi(book)?.azioni || []
                          return (
                            <div style={{ marginTop: 6, color: '#86efac' }}>
                              <b>🟢 In profilazione{limitatoSport ? ' (solo casinò: conto limitato sport)' : ''}</b>
                              {az.length ? az.map((a, i) => <div key={i} style={{ marginBottom: 2 }}>• {a}</div>) : <div>Nessuna azione per oggi.</div>}
                            </div>
                          )
                        })()}
                        {proto.recupero && (
                          <details style={{ marginTop: 4 }}>
                            <summary style={{ cursor: 'pointer', color: '#f87171', fontWeight: 700, fontSize: 11 }}>🔧 Recupero conto</summary>
                            {proto.recupero.map((a, i) => <div key={i} style={{ marginBottom: 2, color: '#fca5a5' }}>• {a}</div>)}
                          </details>
                        )}
                      </div>
                    ) : (
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>
                      <div style={{ color: '#38bdf8', fontWeight: 700, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {proto.durata}
                        {book.profilo_livello === 'attivo' && variantiBook && (
                          <button onClick={() => setSceltaVarianteBook(book)}
                            style={{ fontSize: 10, padding: '1px 7px', borderRadius: 6, border: '1px solid rgba(56,189,248,0.5)', background: 'rgba(56,189,248,0.1)', color: '#38bdf8', cursor: 'pointer', fontWeight: 700 }}>
                            cambia
                          </button>
                        )}
                      </div>
                      {proto.azioni.map((a, i) => <div key={i} style={{ marginBottom: 2 }}>• {a}</div>)}
                      {(proto.sezioni || []).map((sz, si) => (
                        <details key={si} style={{ marginTop: 4 }}>
                          <summary style={{ cursor: 'pointer', color: '#fbbf24', fontWeight: 700, fontSize: 11 }}>{sz.titolo}</summary>
                          {sz.righe.map((a, i) => <div key={i} style={{ marginBottom: 2, color: '#fde68a' }}>• {a}</div>)}
                        </details>
                      ))}
                      {proto.recupero && (
                        <details style={{ marginTop: 4 }}>
                          <summary style={{ cursor: 'pointer', color: '#f87171', fontWeight: 700, fontSize: 11 }}>🔧 Recupero conto</summary>
                          {proto.recupero.map((a, i) => <div key={i} style={{ marginBottom: 2, color: '#fca5a5' }}>• {a}</div>)}
                        </details>
                      )}
                    </div>
                    )}
                  </td>
                  <td style={td}>{limitato && !limitatoProf ? '—' : formatCurrency(proto.capitale_min)}</td>
                  <td style={{ ...td, fontSize: 12 }}>{limitato && !limitatoProf ? '—' : (book.profilo_ciclo_inizio || '—')}</td>
                  <td style={tdActions}>
                    {limitato && (
                      <span title={`Nota del book: limitato ${tipiLimitato.join(' + ')}`} style={{ display: 'inline-block', marginBottom: 6, background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(248,113,113,0.5)', color: '#f87171', padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 800 }}>
                        🔧 Book limitato - {etichettaRecupero}
                      </span>
                    )}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button style={{ ...tinyGreenButton, opacity: book.profilo_livello === 'attivo' ? 0.4 : 1, fontSize: 11 }}
                        disabled={savingProfilo[book.id] || book.profilo_livello === 'attivo'}
                        onClick={() => updateProfiloLivello(book.id, 'attivo')}>Profilazione</button>
                      <button style={{ ...tinyOrangeButton, opacity: book.profilo_livello === 'mantenimento' ? 0.4 : 1, fontSize: 11 }}
                        disabled={savingProfilo[book.id] || book.profilo_livello === 'mantenimento'}
                        onClick={() => updateProfiloLivello(book.id, 'mantenimento')}>Mantenimento</button>
                      <button style={{ ...tinyRedButton, background: book.profilo_livello === 'dormiente' ? '#334155' : undefined, opacity: book.profilo_livello === 'dormiente' ? 0.4 : 1, fontSize: 11 }}
                        disabled={savingProfilo[book.id] || book.profilo_livello === 'dormiente'}
                        onClick={() => updateProfiloLivello(book.id, 'dormiente')}>Dorm.</button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {sceltaVarianteBook && (() => {
          const varianti = getVariantiProfilazione(sceltaVarianteBook.nome) || []
          const attuale = sceltaVarianteBook.profilo_livello === 'attivo' ? sceltaVarianteBook.profilo_variante : null
          return (
            <div onClick={() => setSceltaVarianteBook(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.75)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <div onClick={e => e.stopPropagation()} style={{ background: '#0f172a', border: '1px solid rgba(51,65,85,0.9)', borderRadius: 14, padding: 20, width: '100%', maxWidth: 480 }}>
                <div style={{ fontSize: 17, fontWeight: 900, color: '#f8fafc' }}>Cosa vuoi profilare?</div>
                <div style={{ fontSize: 12, color: '#94a3b8', margin: '4px 0 14px' }}>{sceltaVarianteBook.nome} · {sceltaVarianteBook.intestatario || '—'}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {varianti.map(v => (
                    <button key={v.key}
                      onClick={() => { const b = sceltaVarianteBook; setSceltaVarianteBook(null); updateProfiloLivello(b.id, 'attivo', v.key) }}
                      style={{ textAlign: 'left', padding: '12px 14px', borderRadius: 10, cursor: 'pointer', border: `1px solid ${attuale === v.key ? '#22c55e' : 'rgba(56,189,248,0.45)'}`, background: attuale === v.key ? 'rgba(34,197,94,0.1)' : 'rgba(56,189,248,0.07)', color: '#f8fafc' }}>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>{v.label}{attuale === v.key ? ' · attuale' : ''}</div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>{v.desc}</div>
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 12 }}>Cambiare profilazione fa ripartire il ciclo da oggi.</div>
                <div style={{ textAlign: 'right', marginTop: 10 }}>
                  <button onClick={() => setSceltaVarianteBook(null)} style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid rgba(148,163,184,0.4)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontWeight: 700 }}>Annulla</button>
                </div>
              </div>
            </div>
          )
        })()}
      </div>
</>)}
    </div>
  )
})()}
       {activeTab === 'clienti' && (
  <div style={tabContent}>
    <div style={sectionTopBar}>
      <div>
        <h2 style={sectionTitle}>Clienti</h2>
        <p style={sectionDescription}>Gestione clienti, SIM, royalty e scadenze</p>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button style={primaryButtonGreen} onClick={() => { setEditingCliente(null); setClienteForm({ nome: '', email: '', telefono: '', sim_operatore: '', sim_importo: '', sim_giorno_scadenza: '', note: '' }); setShowClienteModal(true) }}>+ Nuovo Cliente</button>
      </div>
    </div>
    <RoyaltyRiepilogo
      calc={royaltyCalc}
      clienti={clienti}
      onPaga={pagaRoyaltyMensile}
      giornoGenerale={royaltyGiornoMensile}
      onCambiaGiorno={cambiaGiornoRoyalty}
      accordi={royaltyAccordi}
    />
    {/* ── FILTRO CLIENTI ── */}
    {(() => {
      const f = clientiFiltro
      const setF = (v) => setClientiFiltro(prev => ({ ...prev, ...v }))
      const sel = { background: '#0b1220', color: '#e2e8f0', border: '1px solid rgba(51,65,85,0.9)', borderRadius: 10, padding: '8px 10px', fontSize: 13 }
      const attivo = f.testo || f.stato !== 'tutti' || f.royalty !== 'tutti'
      return (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 16, position: 'sticky', top: 0, zIndex: 5, background: 'rgba(2,6,23,0.92)', padding: '8px 0' }}>
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <input
              value={f.testo}
              onChange={e => setF({ testo: e.target.value })}
              onKeyDown={e => { if (e.key === 'Escape') setF({ testo: '' }) }}
              placeholder="🔍 Cerca per nome, telefono, email, SIM o note…"
              style={{ ...sel, width: '100%', boxSizing: 'border-box', paddingRight: 30, fontSize: 14 }}
              autoComplete="off"
            />
            {f.testo && <button onClick={() => setF({ testo: '' })} style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 15 }}>✕</button>}
          </div>
          <select value={f.stato} onChange={e => setF({ stato: e.target.value })} style={sel}>
            <option value="tutti">Tutti</option>
            <option value="attivi">Solo attivi</option>
            <option value="terminati">Solo terminati</option>
          </select>
          <select value={f.royalty} onChange={e => setF({ royalty: e.target.value })} style={sel}>
            <option value="tutti">Royalty: tutte</option>
            <option value="mensile">Royalty mensile</option>
            <option value="annuale">Royalty annuale</option>
            <option value="benvenuto">Benvenuto da pagare</option>
            <option value="nessuna">Senza royalty</option>
          </select>
          <select value={f.ordine} onChange={e => setF({ ordine: e.target.value })} style={sel}>
            <option value="sim">Ordina: scadenza SIM</option>
            <option value="nome">Ordina: nome A-Z</option>
          </select>
          {attivo && <button onClick={() => setClientiFiltro({ testo: '', stato: 'tutti', royalty: 'tutti', ordine: f.ordine })} style={{ ...sel, cursor: 'pointer', color: '#fbbf24' }}>Azzera</button>}
        </div>
      )
    })()}
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
      {clienti.length === 0 && <p style={{ color: '#94a3b8' }}>Nessun cliente ancora. Clicca "+ Nuovo Cliente" per iniziare.</p>}
      {(() => {
        // filtro: testo su nome, telefono, email (scheda + email etichettate), SIM e note
        const f = clientiFiltro
        const q = f.testo.trim().toLowerCase()
        const qNum = q.replace(/\D/g, '')
        const benvIds = new Set(royaltyCalc.benvenutiDaPagare.map(b => String(b.cliente_id)))
        const lista = clienti.filter(c => {
          if (f.stato === 'attivi' && c.terminato) return false
          if (f.stato === 'terminati' && !c.terminato) return false
          if (f.royalty !== 'tutti') {
            const att = royaltyCalc.perCliente[c.id]?.attivo
            const freq = att && att.frequenza !== 'nessuna' ? att.frequenza : null
            if (f.royalty === 'mensile' && freq !== 'mensile') return false
            if (f.royalty === 'annuale' && freq !== 'annuale') return false
            if (f.royalty === 'benvenuto' && !benvIds.has(String(c.id))) return false
            if (f.royalty === 'nessuna' && (freq || benvIds.has(String(c.id)))) return false
          }
          if (!q) return true
          const emails = clientiEmail.filter(e => e.cliente_id === c.id).map(e => e.email || '').join(' ')
          const testo = [c.nome, c.email, emails, c.note, c.sim_operatore, c.telefono].join(' ').toLowerCase()
          if (testo.includes(q)) return true
          return qNum.length >= 3 && String(c.telefono || '').replace(/\D/g, '').includes(qNum)
        })
        if (clienti.length > 0 && lista.length === 0) return <p style={{ color: '#94a3b8' }}>Nessun cliente corrisponde al filtro.</p>
        const conteggio = <div key="conteggio" style={{ fontSize: 12, color: '#64748b' }}>{lista.length === clienti.length ? `${clienti.length} clienti` : `${lista.length} di ${clienti.length} clienti`}</div>
        return [conteggio, ...lista.sort((a, b) => {
        if (!!a.terminato !== !!b.terminato) return a.terminato ? 1 : -1
        if (f.ordine === 'nome') return (a.nome || '').localeCompare(b.nome || '', 'it', { sensitivity: 'base' })
        const ga = a.sim_giorno_scadenza ? Number(a.sim_giorno_scadenza) : 9999
        const gb = b.sim_giorno_scadenza ? Number(b.sim_giorno_scadenza) : 9999
        return ga - gb
      }).map(c => {
        const oggi = new Date()
        const meseKey = `${oggi.getFullYear()}-${String(oggi.getMonth() + 1).padStart(2, '0')}`
        const rinnovato = c.sim_rinnovato && c.sim_rinnovato_mese === meseKey
        const terminato = !!c.terminato
        return (
          <div key={c.id} style={{
            background: terminato ? 'rgba(11,18,32,0.5)' : 'rgba(11,18,32,0.85)',
            border: terminato ? '1px solid rgba(239,68,68,0.35)' : '1px solid rgba(51,65,85,0.8)',
            borderLeft: terminato ? '4px solid #ef4444' : '1px solid rgba(51,65,85,0.8)',
            borderRadius: 14, padding: '14px 18px',
            opacity: terminato ? 0.6 : 1,
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 900, fontSize: 15, color: terminato ? '#94a3b8' : '#f8fafc' }}>{c.nome}</span>
                  {terminato && (
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, background: '#ef4444', color: '#fff', fontWeight: 800, letterSpacing: 0.3 }}>
                      ❌ TERMINATO
                    </span>
                  )}
                  {c.sim_operatore && (
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, background: rinnovato ? 'rgba(34,197,94,0.15)' : 'rgba(251,191,36,0.12)', color: rinnovato ? '#22c55e' : '#fbbf24', fontWeight: 700 }}>
                      📱 {c.sim_operatore} {c.sim_importo ? `· ${Number(c.sim_importo).toFixed(2)}€` : ''} {c.sim_giorno_scadenza ? `· scad. g.${c.sim_giorno_scadenza}` : ''}
                    </span>
                  )}
                  <RoyaltyBadge info={royaltyCalc.perCliente[c.id]} />
                </div>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, color: '#94a3b8' }}>
                  {c.telefono && <span>📞 {c.telefono}</span>}
                  {c.note && <span style={{ color: '#64748b' }}>📝 {c.note}</span>}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                  {/* Email: quelle della tabella clienti_email + quella inserita nel form cliente (clienti.email) se non è già tra queste */}
                  {[
                    ...clientiEmail.filter(e => e.cliente_id === c.id),
                    ...(c.email && c.email.trim() && !clientiEmail.some(e => e.cliente_id === c.id && String(e.email || '').trim().toLowerCase() === c.email.trim().toLowerCase())
                      ? [{ id: 'form-' + c.id, email: c.email.trim(), label: '' }]
                      : [])
                  ].map(em => (
                    <div key={em.id} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 12, color: '#94a3b8' }}>✉️ {em.email}</span>
                      {em.label && <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 4, background: 'rgba(51,65,85,0.6)', color: '#64748b' }}>{em.label}</span>}
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  onClick={() => setRoyaltyModalCliente(c)}
                  style={{ padding: '6px 12px', borderRadius: 10, border: '1px solid rgba(34,197,94,0.5)', background: 'rgba(34,197,94,0.1)', color: '#22c55e', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                >💶 Royalty</button>
                {terminato ? (
                  <button
                    onClick={() => toggleClienteTerminato(c)}
                    style={{ padding: '6px 12px', borderRadius: 10, border: '1px solid rgba(34,197,94,0.5)', background: 'rgba(34,197,94,0.1)', color: '#22c55e', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                  >♻️ Riattiva cliente</button>
                ) : (
                  <>
                    {c.sim_operatore && (
                      <button
                        onClick={() => toggleSimRinnovato(c)}
                        style={{ padding: '6px 12px', borderRadius: 10, border: `1px solid ${rinnovato ? 'rgba(34,197,94,0.5)' : 'rgba(251,191,36,0.4)'}`, background: rinnovato ? 'rgba(34,197,94,0.1)' : 'rgba(251,191,36,0.08)', color: rinnovato ? '#22c55e' : '#fbbf24', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                      >{rinnovato ? '✅ Rinnovato' : '🔄 Segna rinnovato'}</button>
                    )}
                    <button onClick={() => { setEditingCliente(c); setClienteForm({ nome: c.nome, email: c.email || '', telefono: c.telefono || '', sim_operatore: c.sim_operatore || '', sim_importo: c.sim_importo || '', sim_giorno_scadenza: c.sim_giorno_scadenza || '', note: c.note || '' }); setShowClienteModal(true) }} style={{ padding: '6px 12px', borderRadius: 10, border: '1px solid rgba(56,189,248,0.4)', background: 'rgba(56,189,248,0.08)', color: '#38bdf8', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>✏️ Modifica</button>
                    <button onClick={async () => { setDocCliente(c); setDocFiles([]); setDocLoading(true); setDocUploading(false); const r = await fetch(`/api/documenti?cliente=${encodeURIComponent(c.id)}`); const d = await r.json(); setDocFiles(d.files || []); setDocLoading(false) }} style={{ padding: '6px 12px', borderRadius: 10, border: '1px solid rgba(251,191,36,0.4)', background: 'rgba(251,191,36,0.08)', color: '#fbbf24', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>📁 Documenti</button>
                    <button onClick={() => toggleClienteTerminato(c)} style={{ padding: '6px 12px', borderRadius: 10, border: '1px solid rgba(239,68,68,0.4)', background: 'transparent', color: '#f87171', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>🚫 Termina</button>
                    <button onClick={() => deleteCliente(c.id)} style={{ padding: '6px 12px', borderRadius: 10, border: '1px solid rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.08)', color: '#f87171', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>🗑️</button>
                  </>
                )}
              </div>
            </div>
          </div>
        )
      })]
      })()}
    </div>
    {royaltyModalCliente && (
      <RoyaltyModal
        cliente={royaltyModalCliente}
        accordi={royaltyAccordi}
        pagamenti={royaltyPagamenti}
        calc={royaltyCalc}
        setAccordi={setRoyaltyAccordi}
        setPagamenti={setRoyaltyPagamenti}
        onClose={() => setRoyaltyModalCliente(null)}
        onMessage={setMessage}
        onError={setErrorMessage}
      />
    )}
  </div>
)}

  {activeTab === 'credenziali' && (
  <div style={tabContent}>
    <div style={sectionTopBar}>
      <div>
        <h2 style={sectionTitle}>🔑 Credenziali</h2>
        <p style={sectionDescription}>Password e dati di accesso agli account, cifrati nel database</p>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button style={tinyBlueButton} onClick={() => { setImportTesto(''); setImportReport(null); setShowImportModal(true) }}>📋 Importa da Excel</button>
        <button style={primaryButtonGreen} onClick={() => { setEditingCredenziale(null); setCredenzialeForm({ book_id: '', bookmaker_manuale: '', intestatario_manuale: '', username: '', password: '', data_iscrizione: '', risposta_segreta: '', limite_settimanale: '', invio_documenti: false, note: '' }); setShowCredenzialeModal(true) }}>+ Nuova Credenziale</button>
      </div>
    </div>

    <div style={{ position: 'relative', maxWidth: 480 }}>
      <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', fontSize: 15, color: '#64748b', pointerEvents: 'none' }}>🔍</span>
      <input
        value={credenzialiFiltro}
        onChange={(e) => setCredenzialiFiltro(e.target.value)}
        placeholder='Cerca per bookmaker, intestatario, username o note...'
        style={{
          width: '100%',
          boxSizing: 'border-box',
          background: '#0b1220',
          color: '#f8fafc',
          border: credenzialiFiltro ? '1px solid rgba(56,189,248,0.6)' : '1px solid rgba(51,65,85,0.95)',
          borderRadius: 14,
          padding: '12px 40px 12px 42px',
          fontSize: 14,
          outline: 'none',
          transition: 'border-color 0.15s ease'
        }}
      />
      {credenzialiFiltro && (
        <button
          onClick={() => setCredenzialiFiltro('')}
          style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'rgba(51,65,85,0.6)', border: 'none', color: '#cbd5e1', borderRadius: '50%', width: 22, height: 22, cursor: 'pointer', fontSize: 12, lineHeight: '22px', padding: 0 }}
        >✕</button>
      )}
    </div>

    {!credenzialiLoading && credenzialiFiltro && (
      <p style={{ color: '#64748b', fontSize: 12, margin: '-6px 0 0' }}>
        {credenziali.filter(c => credenzialeCorrisponde(c, credenzialiFiltro)).length} risultati trovati
      </p>
    )}

    {credenzialiLoading ? (
      <p style={{ color: '#94a3b8' }}>Caricamento...</p>
    ) : (
      <div style={{ overflowX: 'auto' }}>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>Intestatario</th>
              <th style={th}>Data iscrizione</th>
              <th style={th}>Bookmaker</th>
              <th style={th}>Username</th>
              <th style={th}>Password</th>
              <th style={th}>Risposta segreta</th>
              <th style={th}>Limite sett.</th>
              <th style={th}>Invio doc.</th>
              <th style={th}>Note</th>
              <th style={th}></th>
            </tr>
          </thead>
          <tbody>
            {credenziali
              .filter(c => credenzialeCorrisponde(c, credenzialiFiltro))
              .map(c => (
                <tr key={c.id} style={tr}>
                  <td style={tdStrong}>{c.intestatario || '-'}{c.manuale && <span style={{ marginLeft: 6, fontSize: 10, color: '#fbbf24', fontWeight: 700 }}>✏️ manuale</span>}</td>
                  <td style={td}>{c.data_iscrizione || '-'}</td>
                  <td style={td}>{c.bookmaker || '-'}</td>
                  <td style={td}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>{c.username}</span>
                      <button
                        onClick={() => copiaTesto(c.username, `user-${c.id}`)}
                        title='Copia username'
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 13, padding: 2, color: testoCopiatoId === `user-${c.id}` ? '#4ade80' : '#64748b' }}
                      >{testoCopiatoId === `user-${c.id}` ? '✅' : '📋'}</button>
                    </div>
                  </td>
                  <td style={td}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {credenzialeRivelata && credenzialeRivelata.id === c.id
                        ? <span style={{ color: '#4ade80', fontFamily: 'monospace' }}>{credenzialeRivelata.password}</span>
                        : <button style={tinyBlueButton} onClick={() => rivelaCredenziale(c.id)} disabled={credenzialeRivelataLoading === c.id}>{credenzialeRivelataLoading === c.id ? '...' : '👁️ Mostra'}</button>}
                      <button
                        onClick={() => copiaPassword(c)}
                        disabled={credenzialeRivelataLoading === c.id}
                        title='Copia password'
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 13, padding: 2, color: testoCopiatoId === `pw-${c.id}` ? '#4ade80' : '#64748b' }}
                      >{testoCopiatoId === `pw-${c.id}` ? '✅' : '📋'}</button>
                    </div>
                  </td>
                  <td style={td}>
                    {credenzialeRivelata && credenzialeRivelata.id === c.id
                      ? (credenzialeRivelata.risposta_segreta || '-')
                      : '••••'}
                  </td>
                  <td style={td}>{c.limite_settimanale != null ? `${c.limite_settimanale} €` : '-'}</td>
                  <td style={td}>{c.invio_documenti ? '✅' : '❌'}</td>
                  <td style={tdNote}>{c.note || '-'}</td>
                  <td style={tdActions}>
                    <button style={tinyOrangeButton} onClick={() => apriModificaCredenziale(c)}>Modifica</button>
                    <button style={tinyRedButton} onClick={() => eliminaCredenziale(c.id)}>Elimina</button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    )}
  </div>
)}

{showCredenzialeModal && (
  <div style={modalOverlay} onClick={() => setShowCredenzialeModal(false)}>
    <div style={modalCard} onClick={(e) => e.stopPropagation()}>
      <div style={modalHeader}>
        <div>
          <h3 style={modalTitle}>{editingCredenziale ? 'Modifica Credenziale' : 'Nuova Credenziale'}</h3>
          <p style={modalSubtitle}>Dati di accesso account (verranno cifrati)</p>
        </div>
        <button style={modalClose} onClick={() => setShowCredenzialeModal(false)}>✕</button>
      </div>
      <form onSubmit={salvaCredenziale}>
        {!editingCredenziale && (
          <div style={{ padding: 14, marginBottom: 14, border: '1px solid rgba(74,222,128,.35)', borderRadius: 12, background: 'rgba(34,197,94,.06)' }}>
            <div style={{ color: '#4ade80', fontWeight: 800, marginBottom: 10 }}>⚡ Generatore login e password</div>
            <select
              value={generatoreCliente}
              onChange={(e) => {
                const cliente = e.target.value
                setGeneratoreCliente(cliente)
                setLoginProposti([])
                setCredenzialeForm(prev => ({ ...prev, book_id: '', bookmaker_manuale: '', intestatario_manuale: cliente, username: '' }))
              }}
              style={input}
            >
              <option value=''>— Seleziona cliente —</option>
              {/* 11/10/2026 (Sergio): mancavano i clienti senza ancora conti o wallet. Ora l'elenco unisce tabella Clienti, conti, wallet e matrice. */}
              {[...new Set([...clienti.map(c => c.nome), ...books.map(b => b.intestatario), ...wallets.map(w => w.intestatario), ...matrice.map(r => r.cliente)].filter(Boolean))].sort((a,b) => a.localeCompare(b, 'it')).map(nome => <option key={nome} value={nome}>{nome}</option>)}
            </select>
            <select
              value={credenzialeForm.book_id || (credenzialeForm.bookmaker_manuale ? `manuale:${credenzialeForm.bookmaker_manuale}` : '')}
              onChange={(e) => {
                const valore = e.target.value
                if (valore.startsWith('manuale:')) {
                  setCredenzialeForm(prev => ({ ...prev, book_id: '', bookmaker_manuale: valore.slice(8), intestatario_manuale: generatoreCliente }))
                } else {
                  setCredenzialeForm(prev => ({ ...prev, book_id: valore, bookmaker_manuale: '', intestatario_manuale: '' }))
                }
              }}
              style={input}
              disabled={!generatoreCliente}
            >
              <option value=''>— Seleziona bookmaker o wallet —</option>
              {[...new Set(matrice.map(r => r.bookmaker).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'it', { sensitivity: 'base' })).map(nome => {
                const conto = books.find(b => String(b.nome || '').localeCompare(nome, 'it', { sensitivity: 'base' }) === 0 && b.intestatario === generatoreCliente)
                return <option key={nome} value={conto ? String(conto.id) : `manuale:${nome}`}>{nome}</option>
              })}
              <optgroup label="💳 Wallet esistenti">
                {[...new Set(wallets.filter(w => w.intestatario === generatoreCliente).map(w => w.nome).filter(Boolean))]
                  .sort((a,b) => a.localeCompare(b, 'it', { sensitivity: 'base' }))
                  .map(nome => (
                    <option key={`wallet:${nome}`} value={`manuale:Wallet: ${nome}`}>
                      💳 {nome}
                    </option>
                  ))}
              </optgroup>
              <option value="manuale:Wallet: ">➕ Nuovo wallet (inserisci nome sotto)</option>
            </select>
            {!credenzialeForm.book_id && credenzialeForm.bookmaker_manuale.startsWith('Wallet: ') && (
              <div style={{ marginTop: 10 }}>
                <label style={{ color: '#cbd5e1', fontSize: 12, display: 'block', marginBottom: 5 }}>Nome del wallet *</label>
                <input
                  style={input}
                  placeholder="Es. Skrill, PayPal, Revolut..."
                  value={credenzialeForm.bookmaker_manuale.slice(8)}
                  onChange={(e) => setCredenzialeForm(prev => ({ ...prev, bookmaker_manuale: `Wallet: ${e.target.value}` }))}
                  required
                  minLength={1}
                />
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0' }}>
              <button type='button' style={secondaryButton} onClick={generaLoginCredenziale}>↻ Genera 5 login</button>
              {loginProposti.map(login => (
                <button key={login} type='button' onClick={() => setCredenzialeForm(prev => ({ ...prev, username: login }))} style={{ ...secondaryButton, borderColor: credenzialeForm.username === login ? '#4ade80' : undefined, color: credenzialeForm.username === login ? '#4ade80' : undefined }}>{login}</button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
              <span style={{ color: '#cbd5e1', fontSize: 13 }}>Password: <b>{passwordLength}</b> caratteri</span>
              <input type='range' min='6' max='18' value={passwordLength} onChange={(e) => setPasswordLength(Number(e.target.value))} />
              <label style={{ color: '#cbd5e1', fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}>
                <input type='checkbox' checked={passwordConSimboli} onChange={(e) => setPasswordConSimboli(e.target.checked)} /> simboli
              </label>
              <button type='button' style={secondaryButton} onClick={generaPasswordCredenziale}>↻ Genera / rigenera password</button>
            </div>
          </div>
        )}
        {editingCredenziale && (
          <select
            value={credenzialeForm.book_id}
            onChange={(e) => setCredenzialeForm({ ...credenzialeForm, book_id: e.target.value })}
            style={input}
          >
            <option value=''>— Nessun book collegato (inserisci a mano sotto) —</option>
            {books.map(b => <option key={b.id} value={b.id}>{b.nome} — {b.intestatario}</option>)}
          </select>
        )}
        {!credenzialeForm.book_id && (
          <div style={{ display: editingCredenziale ? 'flex' : 'none', gap: 8 }}>
            <input value={credenzialeForm.bookmaker_manuale} onChange={(e) => setCredenzialeForm({ ...credenzialeForm, bookmaker_manuale: e.target.value })} placeholder='Bookmaker (a mano) *' style={{ ...input, flex: 1 }} required={editingCredenziale && !credenzialeForm.book_id} />
            <input value={credenzialeForm.intestatario_manuale} onChange={(e) => setCredenzialeForm({ ...credenzialeForm, intestatario_manuale: e.target.value })} placeholder='Intestatario (a mano) *' style={{ ...input, flex: 1 }} required={editingCredenziale && !credenzialeForm.book_id} />
          </div>
        )}
        <input value={credenzialeForm.username} onChange={(e) => setCredenzialeForm({ ...credenzialeForm, username: e.target.value })} placeholder='Username *' style={input} required />
        <div style={{ display: 'flex', gap: 8 }}>
          <input type='text' value={credenzialeForm.password} onChange={(e) => setCredenzialeForm({ ...credenzialeForm, password: e.target.value })} placeholder='Password *' style={{ ...input, flex: 1 }} required />
          {!editingCredenziale && <button type='button' style={secondaryButton} onClick={generaPasswordCredenziale}>↻</button>}
        </div>
        <input type='date' value={credenzialeForm.data_iscrizione} onChange={(e) => setCredenzialeForm({ ...credenzialeForm, data_iscrizione: e.target.value })} style={input} />
        <input value={credenzialeForm.risposta_segreta} onChange={(e) => setCredenzialeForm({ ...credenzialeForm, risposta_segreta: e.target.value })} placeholder='Risposta segreta' style={input} />
        <input type='number' value={credenzialeForm.limite_settimanale} onChange={(e) => setCredenzialeForm({ ...credenzialeForm, limite_settimanale: e.target.value })} placeholder='Limite settimanale €' style={input} />
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e2e8f0', margin: '8px 0' }}>
          <input type='checkbox' checked={credenzialeForm.invio_documenti} onChange={(e) => setCredenzialeForm({ ...credenzialeForm, invio_documenti: e.target.checked })} />
          Invio documenti effettuato
        </label>
        <textarea value={credenzialeForm.note} onChange={(e) => setCredenzialeForm({ ...credenzialeForm, note: e.target.value })} placeholder='Note' style={textarea} />
        <div style={modalActions}>
          <button type='button' style={secondaryButton} onClick={() => setShowCredenzialeModal(false)}>Annulla</button>
          <button type='submit' style={primaryButtonGreen}>{editingCredenziale ? 'Salva Modifiche' : 'Salva Credenziale'}</button>
        </div>
      </form>
    </div>
  </div>
)}

{showImportModal && (
  <div style={modalOverlay} onClick={() => { if (!importInCorso) setShowImportModal(false) }}>
    <div style={{ ...modalCard, width: 640, maxWidth: '92vw' }} onClick={(e) => e.stopPropagation()}>
      <div style={modalHeader}>
        <div>
          <h3 style={modalTitle}>📋 Importa da Excel</h3>
          <p style={modalSubtitle}>Incolla le righe copiate da Excel (colonne: Nome, Cognome, Data iscrizione, Bookmaker, Username, Password, Risposta segreta, Limite settimanale, Invio documenti, Note)</p>
        </div>
        <button style={modalClose} onClick={() => { if (!importInCorso) setShowImportModal(false) }}>✕</button>
      </div>

      <textarea
        value={importTesto}
        onChange={(e) => setImportTesto(e.target.value)}
        placeholder='Seleziona le celle in Excel (da Nome a Note), copia con Ctrl+C, e incolla qui con Ctrl+V...'
        style={{ ...textarea, minHeight: 220, fontFamily: 'monospace', fontSize: 12 }}
        disabled={importInCorso}
      />

      <p style={{ color: '#94a3b8', fontSize: 12, margin: '4px 0 12px' }}>
        Il sistema abbina automaticamente Nome+Cognome e Bookmaker ai book già presenti nel Profit Tracker. Se non trova una corrispondenza esatta, salva comunque la credenziale con bookmaker/intestatario scritti a mano (etichetta "✏️ manuale" nella tabella).
      </p>

      {importReport && (
        <div style={{ background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.3)', borderRadius: 12, padding: 14, marginBottom: 12 }}>
          <p style={{ margin: 0, color: '#4ade80', fontWeight: 800 }}>✅ {importReport.importate} / {importReport.totali} credenziali importate</p>
          {importReport.saltate > 0 && (
            <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: 12 }}>ℹ️ {importReport.saltate} già presenti, saltate automaticamente (nessun doppione creato)</p>
          )}
          {importReport.errori && importReport.errori.length > 0 && (
            <div style={{ marginTop: 8, maxHeight: 160, overflowY: 'auto' }}>
              <p style={{ margin: '0 0 4px', color: '#f87171', fontWeight: 700, fontSize: 12 }}>⚠️ {importReport.errori.length} righe con errore:</p>
              {importReport.errori.slice(0, 50).map((e, i) => (
                <div key={i} style={{ fontSize: 11, color: '#fca5a5', fontFamily: 'monospace', marginBottom: 2 }}>
                  Riga {e.indice + 1} ({e.riga?.username || '?'}): {e.errore}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div style={modalActions}>
        <button type='button' style={secondaryButton} onClick={() => { if (!importInCorso) setShowImportModal(false) }}>Chiudi</button>
        <button type='button' style={primaryButtonGreen} onClick={eseguiImportazione} disabled={importInCorso || !importTesto.trim()}>
          {importInCorso ? '⏳ Importazione in corso...' : '📤 Importa'}
        </button>
      </div>
    </div>
  </div>
)}

      {activeTab === 'promo' && (
        <PromoBonusPanel books={books} prefill={promoPrefill} onPrefillUsato={() => setPromoPrefill(null)} cercaIniziale={promoCerca} onCercaUsata={() => setPromoCerca('')} onMessage={setMessage} onError={setErrorMessage} />
      )}

      {activeTab === 'matrice' && (() => {
  // 08/12/2026 (Sergio): i clienti terminati restano nella tab Clienti ma non compaiono in Matrice
  const matriceAttiva = matrice.filter(r => !clienteTerminato(r.cliente))
  return (
  <div style={tabContent}>
    <div style={sectionTopBar}>
      <div>
        <h2 style={sectionTitle}>📊 Matrice Bookmakers</h2>
        <p style={sectionDescription}>Stato apertura book per ogni cliente</p>
      </div>
    </div>

    {!matriceCaricata && (
      <p style={{ color: '#94a3b8', marginBottom: 12 }}>⏳ Caricamento matrice in corso...</p>
    )}

    {/* Statistiche */}
    <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
      {[
        { label: 'Totale DA APRIRE', value: matriceAttiva.filter(r => r.stato === 'DA APRIRE').length, color: '#f87171' },
        { label: 'Totale APERTI', value: matriceAttiva.filter(r => r.stato === 'APERTO').length, color: '#22c55e' },
        { label: 'Bookmaker', value: [...new Set(matriceAttiva.map(r => r.bookmaker))].length, color: '#38bdf8' },
        { label: 'Clienti', value: [...new Set(matriceAttiva.map(r => r.cliente))].length, color: '#a78bfa' },
      ].map(s => (
        <div key={s.label} style={{ background: 'rgba(15,23,42,0.8)', border: `1px solid ${s.color}33`, borderRadius: 12, padding: '10px 18px', minWidth: 140 }}>
          <div style={{ color: s.color, fontWeight: 800, fontSize: 20 }}>{s.value}</div>
          <div style={{ color: '#64748b', fontSize: 11 }}>{s.label}</div>
        </div>
      ))}
    </div>
{/* Calendario aperture bookmaker */}
<div style={{ marginBottom: 20 }}>
  <CalendarioAperture
  supabase={supabase}
  matrice={matriceAttiva}
  onSegnaAperto={async (r) => {
    if (!window.confirm(
      `Segnare ${r.bookmaker} — ${r.cliente} come APERTO e creare il Book?`
    )) return false

    const { error: matriceError } = await supabase
      .from('matrice_bookmakers')
      .update({
        stato: 'APERTO',
        updated_at: new Date().toISOString()
      })
      .eq('id', r.id)

    if (matriceError) {
      window.alert(`Errore aggiornamento Matrice: ${matriceError.message}`)
      return false
    }

    const { error: bookError } = await supabase
      .from('books')
      .insert([{
        nome: r.bookmaker,
        intestatario: r.cliente,
        saldo: 0,
        note: ''
      }])

    if (bookError) {
      window.alert(`Matrice aggiornata, ma errore creazione Book: ${bookError.message}`)
      return false
    }

    setMatrice(prev =>
      prev.map(m =>
        m.id === r.id ? { ...m, stato: 'APERTO' } : m
      )
    )

    setMessage(`✅ ${r.bookmaker} aperto per ${r.cliente}!`)
    setTimeout(() => setMessage(''), 3000)

    return true
  }}
/>
</div>
    {/* Filtri */}
    <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
      <select value={matriceFiltroVista} onChange={e => setMatriceFiltroVista(e.target.value)}
        style={{ background: 'rgba(15,23,42,0.9)', border: '1px solid rgba(56,189,248,0.3)', color: '#f8fafc', borderRadius: 8, padding: '6px 10px', fontSize: 12 }}>
        <option value="cliente">Vista per Cliente</option>
        <option value="bookmaker">Vista per Bookmaker</option>
      </select>
      <select value={matriceFiltroStato} onChange={e => setMatriceFiltroStato(e.target.value)}
        style={{ background: 'rgba(15,23,42,0.9)', border: '1px solid rgba(56,189,248,0.3)', color: '#f8fafc', borderRadius: 8, padding: '6px 10px', fontSize: 12 }}>
        <option value="">Tutti</option>
        <option value="DA APRIRE">Solo DA APRIRE</option>
        <option value="APERTO">Solo APERTI</option>
      </select>
      {matriceFiltroVista === 'cliente' ? (
        <input value={matriceFiltroCliente} onChange={e => setMatriceFiltroCliente(e.target.value)}
          placeholder="Cerca cliente..." style={{ background: 'rgba(15,23,42,0.9)', border: '1px solid rgba(56,189,248,0.3)', color: '#f8fafc', borderRadius: 8, padding: '6px 10px', fontSize: 12, width: 160 }} />
      ) : (
        <input value={matriceFiltroBook} onChange={e => setMatriceFiltroBook(e.target.value)}
          placeholder="Cerca bookmaker..." style={{ background: 'rgba(15,23,42,0.9)', border: '1px solid rgba(56,189,248,0.3)', color: '#f8fafc', borderRadius: 8, padding: '6px 10px', fontSize: 12, width: 160 }} />
      )}
      {(matriceFiltroCliente || matriceFiltroBook) && (
        <button onClick={() => { setMatriceFiltroCliente(''); setMatriceFiltroBook('') }}
          style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.08)', color: '#f87171', fontSize: 11, cursor: 'pointer' }}>✕ Pulisci</button>
      )}
    </div>

    {/* Lista accordion */}
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(() => {
        const gruppi = matriceFiltroVista === 'cliente'
          ? [...new Set(matriceAttiva.map(r => r.cliente))].filter(c => !matriceFiltroCliente || c.toLowerCase().includes(matriceFiltroCliente.toLowerCase())).sort()
          : [...new Set(matriceAttiva.map(r => r.bookmaker))].filter(b => !matriceFiltroBook || b.toLowerCase().includes(matriceFiltroBook.toLowerCase())).sort()

        return gruppi.map(gruppo => {
          const righe = matriceAttiva.filter(r =>
            (matriceFiltroVista === 'cliente' ? r.cliente === gruppo : r.bookmaker === gruppo) &&
            (!matriceFiltroStato || r.stato === matriceFiltroStato)
          )
          if (righe.length === 0) return null
          const daAprire = righe.filter(r => r.stato === 'DA APRIRE').length
          const expanded = matriceAperto === gruppo

          return (
            <div key={gruppo} style={{ background: 'rgba(11,18,32,0.85)', border: '1px solid rgba(56,189,248,0.2)', borderRadius: 14 }}>
              <div onClick={() => setMatriceAperto(expanded ? null : gruppo)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', cursor: 'pointer' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontWeight: 800, color: '#f8fafc', fontSize: 14 }}>{gruppo}</span>
                  {daAprire > 0 && <span style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '2px 8px', fontSize: 11, fontWeight: 700 }}>{daAprire} da aprire</span>}
                  <span style={{ color: '#64748b', fontSize: 11 }}>{righe.length} totali</span>
                </div>
                <span style={{ color: '#64748b' }}>{expanded ? '▲' : '▼'}</span>
              </div>
              {expanded && (
                <div style={{ borderTop: '1px solid rgba(56,189,248,0.1)', padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {righe.map(r => (
                    <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', borderRadius: 8, background: r.stato === 'APERTO' ? 'rgba(34,197,94,0.05)' : 'rgba(239,68,68,0.05)', border: `1px solid ${r.stato === 'APERTO' ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}` }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: r.stato === 'APERTO' ? '#22c55e' : '#f87171' }}>{r.stato === 'APERTO' ? '✅' : '🔴'} {r.stato}</span>
                        <span style={{ color: '#e2e8f0', fontSize: 13 }}>{matriceFiltroVista === 'cliente' ? r.bookmaker : r.cliente}</span>
                      </div>
                      {r.stato === 'DA APRIRE' && (
                        <button onClick={async () => {
                          if (!window.confirm(`Segnare ${r.bookmaker} — ${r.cliente} come APERTO e creare il Book?`)) return
                          // 05/10/2026: prima crea il book (controllando l'errore), poi segna APERTO, e lo mostra subito in Books
                          const { data: esistente } = await supabase.from('books').select('id').eq('nome', r.bookmaker).eq('intestatario', r.cliente).maybeSingle()
                          if (!esistente) {
                            const { data: nuovoBook, error: errBook } = await supabase.from('books').insert([{ nome: r.bookmaker, intestatario: r.cliente, saldo: 0, note: '' }]).select().single()   // 26/09/2026: niente più nota "Aperto da Matrice"
                            if (errBook) { setErrorMessage(`Book non creato: ${errBook.message}`); return }
                            if (nuovoBook) setBooks(prev => [...prev, nuovoBook])
                          }
                          await supabase.from('matrice_bookmakers').update({ stato: 'APERTO', updated_at: new Date().toISOString() }).eq('id', r.id)
                          setMatrice(prev => prev.map(m => m.id === r.id ? { ...m, stato: 'APERTO' } : m))
                          setMessage(`✅ ${r.bookmaker} aperto per ${r.cliente}!`)
                          setTimeout(() => setMessage(''), 3000)
                        }}
                          style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(34,197,94,0.4)', background: 'rgba(34,197,94,0.1)', color: '#22c55e', fontSize: 11, cursor: 'pointer', fontWeight: 700 }}>
                          ✅ Segna aperto
                        </button>
                      )}
                      {r.stato === 'APERTO' && (
                        <button onClick={async () => {
                          // Cerca il book corrispondente
                          const { data: bookTrovato } = await supabase.from('books').select('id').eq('nome', r.bookmaker).eq('intestatario', r.cliente).maybeSingle()
                          if (bookTrovato) {
                            // Controlla se ha transazioni
                            const { data: txBook } = await supabase.from('transactions').select('id').eq('book_id', bookTrovato.id).limit(1)
                            if (txBook && txBook.length > 0) {
                              window.alert(`⚠️ Il book ${r.bookmaker} — ${r.cliente} ha transazioni collegate e non può essere eliminato automaticamente. Eliminalo manualmente dalla sezione Books.`)
                              return
                            }
                          }
                          if (!window.confirm(`Chiudere ${r.bookmaker} — ${r.cliente}? Il book verrà eliminato.`)) return
                          await supabase.from('matrice_bookmakers').update({ stato: 'DA APRIRE', updated_at: new Date().toISOString() }).eq('id', r.id)
                          if (bookTrovato) await supabase.from('books').delete().eq('id', bookTrovato.id)
                          setMatrice(prev => prev.map(m => m.id === r.id ? { ...m, stato: 'DA APRIRE' } : m))
                          setMessage(`🔴 ${r.bookmaker} chiuso per ${r.cliente}`)
                          setTimeout(() => setMessage(''), 3000)
                        }}
                          style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.08)', color: '#f87171', fontSize: 11, cursor: 'pointer', fontWeight: 700 }}>
                          🔴 Chiudi
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })
      })()}
    </div>
  </div>
  )
})()}     
      {activeTab === 'punti-monete' && (() => {
  const ORDINE_CLIENTI = ['Ivan','Evaristo','Jonathan','Elia','Gabriela','Tatiana','Laura','Annarosa','Letizia','Nicola','Renato','Libero','Luisa','Samuele','Antonello','Paolo','Sergio','Italo','Ugo','Massi','Federico','Alfonso','Michela']

  const clientiOrdinati = [
    ...ORDINE_CLIENTI.map(nome => clienti.find(c => c.nome === nome || c.nome?.toLowerCase() === nome.toLowerCase())).filter(Boolean),
    ...clienti.filter(c => !ORDINE_CLIENTI.some(n => n.toLowerCase() === c.nome?.toLowerCase()))
  ]



  const getCellKey = (bookId, clienteNome) => `${bookId}__${clienteNome}`
  // 08/12/2026 (Sergio): i terminati senza punti non si mostrano; se hanno ancora punti restano, perche' contano nei totali
  const clientiVisibili = clientiOrdinati.filter(c => !c.terminato || pmBooks.some(b => Number(pmSaldi[getCellKey(b.id, c.nome)] || 0) !== 0))

  const calcolaTotaleBook = (book, applicaSconto = true) => {
    const totale = clientiOrdinati.reduce((sum, c) => {
      return sum + pmValoreCella(book, pmSaldi[getCellKey(book.id, c.nome)] || 0)
    }, 0)
    const sconto = applicaSconto ? (SCONTO_BOOK?.[book.id] || 0) : 0
    return totale * (1 - sconto)
  }

  const SCONTO_BOOK = PM_SCONTO_BOOK // 10% sul totale (Sisal e Snai)

  // 21/10/2026: il book PUNTI E MONETE (id 2) vale la somma di TUTTE le colonne (Sisal + Snai) che puntano a lui
  const aggiornaSaldoBookInBooks = async (book, booksArr, saldi) => {
    const bookId = pmTargetBook(book)
    if (!bookId) return
    const nuovoSaldo = pmSaldoCollegato(bookId, booksArr, saldi, clientiOrdinati.map(c => c.nome))
    await supabase.from('books').update({ saldo: nuovoSaldo }).eq('id', bookId)
    setBooks(prev => prev.map(b => b.id === Number(bookId) ? { ...b, saldo: nuovoSaldo } : b))
  }

  const handlePuntiChange = async (book, clienteNome, valore) => {
    const nuoviPunti = valore === '' ? 0 : Number(valore)
    // Aggiorna stato locale subito
    setPmSaldi(prev => ({ ...prev, [getCellKey(book.id, clienteNome)]: nuoviPunti }))
    // Upsert su Supabase
    await supabase.from('punti_monete').upsert([{
      book_nome: book.nome,
      book_id: book.bookId ? Number(book.bookId) : null,
      valore_punto: Number(book.valorePunto),
      cliente_nome: clienteNome,
      punti: nuoviPunti,
      updated_at: new Date().toISOString()
    }], { onConflict: 'book_nome,cliente_nome' })
    // Aggiorna saldo book collegato (somma di tutte le colonne)
    aggiornaSaldoBookInBooks(book, pmBooks, { ...pmSaldi, [getCellKey(book.id, clienteNome)]: nuoviPunti })
  }

  const handleValorePuntoChange = async (bookId, nuovoValore) => {
    const nuoviBooks = pmBooks.map(b => b.id === bookId ? { ...b, valorePunto: nuovoValore } : b)
    setPmBooks(nuoviBooks)
    const book = nuoviBooks.find(b => b.id === bookId)
    if (!book) return
    // Aggiorna valore_punto su tutte le righe del book
    await supabase.from('punti_monete').update({ valore_punto: Number(nuovoValore) }).eq('book_nome', book.nome)
    if (book.bookId) aggiornaSaldoBookInBooks(book, nuoviBooks, pmSaldi)
  }

  const handleAggiungiBook = async () => {
    if (!pmNuovoBook.nome.trim()) return
    const nuovoId = pmNuovoBook.nome.toLowerCase().replace(/\s+/g, '_')
    // Inserisci una riga per ogni cliente con 0 punti
    const righe = clientiOrdinati.map(c => ({
      book_nome: pmNuovoBook.nome.trim(),
      book_id: pmNuovoBook.bookId ? Number(pmNuovoBook.bookId) : null,
      valore_punto: Number(pmNuovoBook.valorePunto),
      cliente_nome: c.nome,
      punti: 0
    }))
    await supabase.from('punti_monete').insert(righe)
    setPmBooks(prev => [...prev, { id: nuovoId, nome: pmNuovoBook.nome.trim(), valorePunto: Number(pmNuovoBook.valorePunto), bookId: pmNuovoBook.bookId }])
    const nuoviSaldi = { ...pmSaldi }
    clientiOrdinati.forEach(c => { nuoviSaldi[`${nuovoId}__${c.nome}`] = 0 })
    setPmSaldi(nuoviSaldi)
    setPmNuovoBook({ nome: '', valorePunto: 0.001818, bookId: '' })
    setPmShowAggiungi(false)
  }

  const handleEliminaBook = async (book) => {
    if (!window.confirm(`Eliminare il book "${book.nome}" e tutti i punti associati?`)) return
    await supabase.from('punti_monete').delete().eq('book_nome', book.nome)
    setPmBooks(prev => prev.filter(b => b.id !== book.id))
    const nuoviSaldi = { ...pmSaldi }
    Object.keys(nuoviSaldi).forEach(k => { if (k.startsWith(book.id + '__')) delete nuoviSaldi[k] })
    setPmSaldi(nuoviSaldi)
  }

  if (pmLoading) return <div style={tabContent}><div style={{ color: '#94a3b8', marginTop: 40, textAlign: 'center' }}>⏳ Caricamento punti...</div></div>
  if (!pmLoading && pmBooks.length === 0) return (
    <div style={tabContent}>
      <div style={{ color: '#94a3b8', marginTop: 40, textAlign: 'center' }}>
        <p>Nessun dato trovato nella tabella <code>punti_monete</code>.</p>
        <p style={{ fontSize: 12, marginTop: 8 }}>Verifica che la tabella esista su Supabase e che le RLS permettano la lettura.</p>
        <button style={primaryButtonBlue} onClick={() => setPmLoading(true) || loadData()}>🔄 Ricarica</button>
      </div>
    </div>
  )

  return (
    <div style={tabContent}>
      <div style={sectionTopBar}>
        <div>
          <h2 style={sectionTitle}>🏆 Punti & Monete</h2>
          <p style={sectionDescription}>Saldo punti per cliente × bookmaker · il totale (Sisal + monete Snai, meno il 10%) aggiorna automaticamente il saldo del book PUNTI E MONETE</p>
        </div>
        <button style={primaryButtonBlue} onClick={() => setPmShowAggiungi(true)}>+ Aggiungi Book</button>
      </div>

      <div style={{ overflowX: 'auto', marginTop: 16, borderRadius: 16, border: '1px solid rgba(51,65,85,0.7)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: Math.max(400, 180 + pmBooks.length * 160) }}>
          <thead>
            <tr>
              <th style={{ ...th, position: 'sticky', left: 0, zIndex: 4, background: '#0b1220', minWidth: 150, borderRight: '1px solid rgba(51,65,85,0.7)' }}>Cliente</th>
              {pmBooks.map(book => (
                <th key={book.id} style={{ ...th, textAlign: 'center', minWidth: 150, padding: '10px 12px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ color: '#38bdf8', fontWeight: 900, fontSize: 13, textTransform: 'capitalize' }}>{book.nome}</span>
                      <button onClick={() => handleEliminaBook(book)} style={{ border: 'none', background: 'transparent', color: '#475569', cursor: 'pointer', fontSize: 13, padding: '0 2px' }}>×</button>
                    </div>
                    {book.id === 'snai'
                      ? <div style={{ fontSize: 10, color: '#64748b', textAlign: 'center', lineHeight: 1.3 }}>monete → bonus<br />1500 = 2€ · 3000 = 5€ · 5500 = 10€</div>
                      : <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ fontSize: 10, color: '#64748b' }}>€/punto:</span>
                      <input type="number" step="0.000001" min="0" value={book.valorePunto} onChange={e => handleValorePuntoChange(book.id, e.target.value)}
                        style={{ width: 72, background: '#0b1220', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.3)', borderRadius: 6, padding: '2px 6px', fontSize: 11, fontWeight: 800, textAlign: 'center', outline: 'none' }} />
                    </div>}
                    <div style={{ fontSize: 11, color: '#4ade80', fontWeight: 700 }}>
                      Tot: {calcolaTotaleBook(book).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                      {SCONTO_BOOK[book.id] && <span style={{ fontSize: 10, color: '#f87171', marginLeft: 4 }}>(-{SCONTO_BOOK[book.id]*100}%)</span>}
                    </div>
                    {book.bookId && <div style={{ fontSize: 10, color: '#64748b' }}>→ {books.find(b => b.id === Number(book.bookId))?.nome || ''}</div>}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {clientiVisibili.map((c, idx) => (
              <tr key={c.id} style={{ ...tr, background: idx % 2 === 0 ? 'transparent' : 'rgba(11,18,32,0.4)' }}>
                <td style={{ ...tdStrong, position: 'sticky', left: 0, background: idx % 2 === 0 ? '#020617' : '#0b1220', zIndex: 2, borderRight: '1px solid rgba(51,65,85,0.7)', fontSize: 13 }}>{c.nome}</td>
                {pmBooks.map(book => {
                  const punti = pmSaldi[getCellKey(book.id, c.nome)] || 0
                  const valore = pmValoreCella(book, punti)
                  return (
                    <td key={book.id} style={{ ...td, textAlign: 'center', padding: '8px 10px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                        <input type="number" min="0" step="1"
                          value={punti || ''}
                          onChange={e => handlePuntiChange(book, c.nome, e.target.value)}
                          placeholder="0"
                          style={{ width: 90, background: '#0b1220', color: '#f8fafc', border: '1px solid rgba(51,65,85,0.6)', borderRadius: 8, padding: '5px 8px', fontSize: 13, fontWeight: 700, textAlign: 'center', outline: 'none' }}
                        />
                        {punti > 0 && <span style={{ fontSize: 10, color: valore > 0 ? '#4ade80' : '#64748b', fontWeight: 700 }}>{valore.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</span>}
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: '2px solid rgba(56,189,248,0.3)' }}>
              <td style={{ ...tdStrong, position: 'sticky', left: 0, background: '#0b1220', zIndex: 2, borderRight: '1px solid rgba(51,65,85,0.7)', color: '#38bdf8', fontSize: 13 }}>TOTALE</td>
              {pmBooks.map(book => (
                <td key={book.id} style={{ ...td, textAlign: 'center', fontWeight: 900, color: '#4ade80', fontSize: 14 }}>
                  {calcolaTotaleBook(book).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      {pmShowAggiungi && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2500, padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 440, background: 'linear-gradient(180deg,rgba(15,23,42,0.99),rgba(2,6,23,1))', border: '2px solid rgba(56,189,248,0.4)', borderRadius: 22, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, color: '#f8fafc' }}>+ Nuovo Book Punti</h3>
              <button style={{ border: '1px solid rgba(71,85,105,0.95)', background: 'rgba(15,23,42,0.82)', color: '#e2e8f0', width: 38, height: 38, borderRadius: 12, cursor: 'pointer', fontSize: 18 }} onClick={() => setPmShowAggiungi(false)}>×</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4, display: 'block' }}>Nome bookmaker</label>
                <input value={pmNuovoBook.nome} onChange={e => setPmNuovoBook(p => ({ ...p, nome: e.target.value }))} placeholder="es. Goldbet" style={input} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4, display: 'block' }}>Valore punto (€)</label>
                <input type="number" step="0.000001" min="0" value={pmNuovoBook.valorePunto} onChange={e => setPmNuovoBook(p => ({ ...p, valorePunto: e.target.value }))} placeholder="es. 0.001818" style={input} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4, display: 'block' }}>Book collegato (per aggiornare saldo automaticamente)</label>
                <select value={pmNuovoBook.bookId} onChange={e => setPmNuovoBook(p => ({ ...p, bookId: e.target.value }))} style={{ ...input, marginBottom: 0 }}>
                  <option value="">— Nessuno —</option>
                  {books.map(b => <option key={b.id} value={b.id}>{b.nome} {b.intestatario ? `(${b.intestatario})` : ''}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
              <button style={secondaryButton} onClick={() => setPmShowAggiungi(false)}>Annulla</button>
              <button style={primaryButtonBlue} onClick={handleAggiungiBook}>Aggiungi</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
})()}

      {activeTab === 'stime-cassa' && canViewStimeCassa && (
  <div style={tabContent}>
    <div style={sectionTopBar}>
      <div>
        <h2 style={sectionTitle}>Contabilità</h2>
        <p style={sectionDescription}>Vista annuale a riquadri: almeno 4 mesi visibili, ogni mese modificabile</p>
      </div>
      {pendingRefresh && (
        <button
          onClick={() => loadData({ preserveMessages: true }).then(() => setPendingRefresh(false))}
          style={{
            background: 'linear-gradient(135deg, #f59e0b, #d97706)',
            color: '#0f172a',
            border: 'none',
            borderRadius: 12,
            padding: '10px 20px',
            fontWeight: 800,
            fontSize: 14,
            cursor: 'pointer',
            boxShadow: '0 0 16px rgba(245,158,11,0.45)',
            animation: 'blinkPrevisto 1.8s ease-in-out infinite'
          }}
        >
          🔄 Aggiorna dati
        </button>
      )}
    </div>

    <div style={statsGridCompact}>
      <StatCard
        label='Mesi presenti'
        value={String(stimeCassaByMonth.filter(g => g.anno === annoStime).length)}
        sub={`Riquadri mese del ${annoStime}`}
        accent='#f59e0b'
      />
      <StatCard
        label='Spese mese corrente'
        value={formatCurrency(totaleSpeseMeseCorrente)}
        sub={`Valore da usare in dashboard per ${currentMonthLabel()}`}
        accent='#38bdf8'
      />
    </div>

    {(() => {
      const annoOra = new Date().getFullYear()
      const presenti = [...new Set(stimeCassa.map(r => Number(r.anno)))]
      const anni = [...new Set([annoOra, ...presenti])].sort((a, b) => b - a)
      const daPreparare = [annoOra, annoOra + 1].find(a => !presenti.includes(a) && presenti.includes(a - 1))
      const stile = { padding: '7px 14px', borderRadius: 10, border: '1px solid rgba(56,189,248,0.5)', background: 'rgba(56,189,248,0.12)', color: '#7dd3fc', fontWeight: 800, fontSize: 13, cursor: 'pointer' }
      return (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '4px 0 14px' }}>
          {anni.map(a => (
            <button key={a} type='button' onClick={() => setAnnoStime(a)} style={{ ...stile, ...(a === annoStime ? { background: 'rgba(56,189,248,0.35)', color: '#f8fafc' } : {}) }}>{a}</button>
          ))}
          {daPreparare && (
            <button type='button' onClick={() => setPreparaAnno(daPreparare)} style={{ ...stile, borderColor: 'rgba(34,197,94,0.6)', background: 'rgba(34,197,94,0.16)', color: '#86efac' }}>
              ➕ Prepara {daPreparare}
            </button>
          )}
        </div>
      )
    })()}
    {preparaAnno && (
      <PreparaAnno annoNuovo={preparaAnno} stimeCassa={stimeCassa} onChiudi={() => setPreparaAnno(null)}
        onCreato={(nuove) => { setStimeCassa(prev => [...prev, ...nuove]); setAnnoStime(preparaAnno); setPreparaAnno(null); setMessage(`Contabilità ${preparaAnno} creata: ${nuove.length} righe`) }} />
    )}

    <div style={stimeMonthsGrid}>
      {stimeCassaByMonth.filter(g => g.anno === annoStime).map((monthGroup) => {
        const meseLabel = new Date(monthGroup.anno, monthGroup.mese - 1, 1).toLocaleDateString('it-IT', {
          month: 'short',
          year: '2-digit'
        })

        const isCurrentMonth = monthGroup.key === meseCorrenteKey

        return (
          <div
            key={monthGroup.key}
            ref={isCurrentMonth ? currentMonthRef : null}
            style={{
              ...stimeMonthCard,
              border: isCurrentMonth
                ? '2px solid rgba(56,189,248,0.90)'
                : '1px solid rgba(51,65,85,0.95)',
              boxShadow: isCurrentMonth
                ? '0 0 18px rgba(56,189,248,0.25)'
                : undefined
            }}
          >
            <div style={stimeMonthHeader}>
              <div style={stimeMonthTitle}>{meseLabel}</div>
              <div style={stimeMonthTotal}>
                {formatCurrency(monthGroup.totale)}
              </div>
            </div>

            <div style={stimeMonthBody}>
              {monthGroup.rows.map((row) => (
               <div key={row.id} style={{
  ...stimeRow,
  ...(row.stato === 'previsto' ? {
    background: 'rgba(59,130,246,0.10)',
    border: '1px solid rgba(59,130,246,0.40)',
    borderRadius: 10,
    animation: 'blinkPrevisto 1.8s ease-in-out infinite'
  } : {})
}}>
                  <div style={stimeDoneCol}>
  <div style={stimeStatusButtons}>
    <button
      type='button'
      onClick={() => updateStatoStima(row, 'previsto')}
      style={{
        ...stimeStatusButton,
        ...(row.stato === 'previsto' ? stimeStatusButtonPrevisto : {})
      }}
    >
      Prev.
    </button>

    <button
      type='button'
      onClick={() => updateStatoStima(row, 'fatto')}
      style={{
        ...stimeStatusButton,
        ...(row.stato === 'fatto' ? stimeStatusButtonFatto : {})
      }}
    >
      Fatto
    </button>

    <button
      type='button'
      onClick={() => updateStatoStima(row, 'annullato')}
      style={{
        ...stimeStatusButton,
        ...(row.stato === 'annullato' ? stimeStatusButtonAnnullato : {})
      }}
    >
      Ann.
    </button>
  </div>
</div>

                  <div style={stimeImportoCol}>
                   <input
  defaultValue={row.importo ?? 0}
  onBlur={(e) => updateStimaCassa(row.id, 'importo', Number(e.target.value))}
  onKeyDown={(e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      updateStimaCassa(row.id, 'importo', Number(e.target.value))
      e.target.blur()
    }
    if (e.key === 'Escape') {
      e.target.value = row.importo ?? 0
      e.target.blur()
    }
  }}
  style={{
  ...stimeMiniInput,
  color: Number(row.importo || 0) < 0 ? '#f87171' : '#e2e8f0',
  fontWeight: row.stato === 'previsto' ? 900 : 700,
  textShadow: row.stato === 'previsto' ? '0 0 8px rgba(59,130,246,0.8)' : 'none',
  border: row.stato === 'previsto' ? '1px solid rgba(59,130,246,0.6)' : undefined
}}
/>
                  </div>

                  <div style={{ ...stimeVoceCol, display: 'flex', gap: 4, alignItems: 'center', minWidth: 0 }}>
                    <input
  defaultValue={row.voce || ''}
  onBlur={(e) => updateStimaCassa(row.id, 'voce', e.target.value)}
  onKeyDown={(e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      updateStimaCassa(row.id, 'voce', e.target.value)
      e.target.blur()
    }
    if (e.key === 'Escape') {
      e.target.value = row.voce || ''
      e.target.blur()
    }
  }}
  style={stimeMiniInput}
/>
                    <button type='button' onClick={() => eliminaRigaStima(row)} title='Elimina questa riga' aria-label='Elimina riga'
                      style={{ flexShrink: 0, background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: 13, padding: '0 2px' }}>✕</button>
                  </div>
                  {row.stato === 'previsto' && monthGroup.key === meseCorrenteKey && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 4 }}>
                      <input
                        type='number'
                        min='1'
                        max='31'
                        placeholder='gg'
                        defaultValue={(() => {
                          const m = String(row.note || '').match(/\[g:(\d+)\]/)
                          return m ? m[1] : ''
                        })()}
                        onBlur={(e) => {
                          const val = e.target.value.trim()
                          const noteBase = String(row.note || '').replace(/\[g:\d+\]/, '').trim()
                          const nuovaNota = val ? `${noteBase ? noteBase + ' ' : ''}[g:${val}]` : noteBase
                          updateStimaCassa(row.id, 'note', nuovaNota)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { e.preventDefault(); e.target.blur() }
                          if (e.key === 'Escape') { e.target.blur() }
                        }}
                        style={{
                          ...stimeMiniInput,
                          width: 44,
                          textAlign: 'center',
                          color: '#fbbf24',
                          fontWeight: 800,
                          border: '1px solid rgba(251,191,36,0.5)',
                          background: 'rgba(251,191,36,0.08)',
                          padding: '2px 4px'
                        }}
                      />
                      <span style={{ color: '#64748b', fontSize: 11 }}>gg</span>
                    </div>
                  )}
                </div>
              ))}
              <button type='button' onClick={() => aggiungiRigaStima(monthGroup.anno, monthGroup.mese, monthGroup.rows)}
                style={{ alignSelf: 'flex-start', marginTop: 4, padding: '5px 12px', borderRadius: 10, border: '1px dashed rgba(56,189,248,0.5)', background: 'transparent', color: '#7dd3fc', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
                ＋ Aggiungi riga
              </button>
            </div>
          </div>
        )
      })}
    </div>
  </div>
)}
        {activeTab === 'books' && (() => {
          const lista = saldiDaAggiornare()
          if (!lista.length) return null
          const d = x => x.split('-').reverse().slice(0, 2).join('/')
          const inp = { background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 8, padding: '5px 8px', width: 90, textAlign: 'right' }
          // raggruppo per book: la riga mostra solo i nomi dei book, il clic apre i nominativi
          const gruppi = new Map()
          for (const x of lista) { const k = normalizzaBookKey(x.book.nome) || x.book.nome; if (!gruppi.has(k)) gruppi.set(k, { nome: x.book.nome, voci: [] }); gruppi.get(k).voci.push(x) }
          const elenco = [...gruppi.values()].sort((a, c) => String(a.nome).localeCompare(String(c.nome)))
          const aperto = elenco.find(g => g.nome === saldiDaAggAperto)
          return (
            <div style={{ marginBottom: 14, padding: '10px 14px', borderRadius: 14, border: '1px solid rgba(34,197,94,0.35)', background: 'rgba(34,197,94,0.05)' }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontWeight: 900, color: '#4ade80', fontSize: 13, marginRight: 4 }}>💰 Saldi da aggiornare · {lista.length}</span>
                <button title="Il controllo l'ha già fatto qualcuno a mano" onClick={async () => { if (!window.confirm(`Segno come verificati TUTTI i ${lista.length} saldi della lista?\n(usalo se il controllo è già stato fatto a mano; se un conto viene riusato più tardi, ricompare)`)) return; await segnaSaldoVerificato(lista.map(v => v.book.id)); setMessage(`✓ ${lista.length} saldi segnati come verificati`) }} style={{ padding: '2px 8px', borderRadius: 999, fontSize: 11, cursor: 'pointer', border: '1px solid #475569', background: 'transparent', color: '#94a3b8', marginRight: 4 }}>✓ tutti verificati</button>
                <button disabled={!!seq || !!lettureInCorso} title="Apre i book uno alla volta sui telefoni, legge i saldi e prosegue solo quando confermi tu (il login lo fai a mano)" onClick={() => setSeq({ fase: 'scelta', i: 0, nota: '', riepilogo: [], elenco: elenco.map(g => ({ nome: g.nome, nomi: [...new Set(g.voci.map(v => v.book.intestatario).filter(Boolean))], sito: sitoBook(g.voci[0].book), modo: 'apri', on: true })) })} style={{ padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 800, cursor: (seq || lettureInCorso) ? 'default' : 'pointer', border: 0, background: (seq || lettureInCorso) ? '#334155' : '#a21caf', color: 'white', marginRight: 4 }}>▶ Lettura saldi in sequenza</button>
                {elenco.map(g => (
                  <button key={g.nome} onClick={() => setSaldiDaAggAperto(saldiDaAggAperto === g.nome ? null : g.nome)} style={{ padding: '3px 9px', borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: `1px solid ${saldiDaAggAperto === g.nome ? '#4ade80' : 'rgba(74,222,128,0.35)'}`, background: saldiDaAggAperto === g.nome ? 'rgba(74,222,128,0.2)' : 'transparent', color: '#bbf7d0' }}>{g.nome} {g.voci.length}</button>
                ))}
              </div>
              {aperto && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <b style={{ color: '#f8fafc', fontSize: 13 }}>{aperto.nome}</b>
                    <button disabled={!!lettureInCorso} title="Legge i saldi di questo book aperto sui telefoni di questi clienti" onClick={() => leggiSaldiAperti(aperto.nome, aperto.nome, aperto.voci.map(v => v.book.intestatario))} style={{ background: lettureInCorso ? '#334155' : '#a21caf', color: 'white', border: 0, borderRadius: 8, padding: '5px 10px', fontWeight: 800, fontSize: 12, cursor: lettureInCorso ? 'default' : 'pointer' }}>{lettureInCorso === aperto.nome ? '📸 Lettura in corso…' : '📸 Leggi saldi'}</button>
                    <button onClick={() => apriSuTelefoni(aperto.nome, sitoBook(aperto.voci[0].book), aperto.voci.map(v => v.book.intestatario))} style={{ background: '#0ea5e9', color: 'white', border: 0, borderRadius: 8, padding: '5px 10px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>📱 Apri sui {aperto.voci.length} telefoni</button>
                    <button onClick={async () => { if (!window.confirm(`${aperto.nome}: segno come verificati (invariati) tutti i ${aperto.voci.length} saldi?\nSe li riusi più tardi, ricompaiono.`)) return; await segnaSaldoVerificato(aperto.voci.map(v => v.book.id)); setMessage(`✓ ${aperto.nome}: ${aperto.voci.length} saldi segnati come verificati`) }} style={{ background: '#334155', color: 'white', border: 0, borderRadius: 8, padding: '5px 10px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>✓ Tutti invariati</button>
                    <span style={{ fontSize: 11, color: '#64748b' }}>📱 telefono · 🎯 Lucy · ✍️ registro manuale</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {aperto.voci.map(({ book, giorni }) => (
                      <div key={book.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12, padding: '5px 8px', borderRadius: 8, background: 'rgba(11,18,32,0.75)', border: '1px solid rgba(51,65,85,0.6)' }}>
                        <span style={{ color: '#e2e8f0', minWidth: 150, fontWeight: 700 }}>{book.intestatario || '—'}</span>
                        <span style={{ color: '#94a3b8', flex: 1, minWidth: 120 }}>{giorni.map(([g, f]) => `${d(g)} ${[...f].join('')}`).join(' · ')}</span>
                        <span style={{ color: '#94a3b8' }}>ora {formatCurrency(Number(book.saldo || 0))}</span>
                        <input inputMode="decimal" placeholder="nuovo" value={saldoRapido[book.id] ?? ''} onChange={e => setSaldoRapido(prev => ({ ...prev, [book.id]: e.target.value }))} onKeyDown={e => { if (e.key === 'Enter') salvaSaldoRapido(book, false) }} style={inp} />
                        <button onClick={() => salvaSaldoRapido(book, false)} style={{ background: '#16a34a', color: 'white', border: 0, borderRadius: 8, padding: '5px 10px', fontWeight: 800, cursor: 'pointer' }}>💾</button>
                        <button onClick={() => salvaSaldoRapido(book, true)} title="Il saldo è ancora quello" style={{ background: '#334155', color: 'white', border: 0, borderRadius: 8, padding: '5px 10px', fontWeight: 800, cursor: 'pointer' }}>✓ Invariato</button>
                        <button onClick={() => apriSuTelefoni(book.nome, sitoBook(book), [book.intestatario])} title="Apri sul suo telefono" style={{ background: 'transparent', color: '#7dd3fc', border: '1px solid rgba(125,211,252,0.4)', borderRadius: 8, padding: '4px 8px', cursor: 'pointer' }}>📱</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        })()}
        {activeTab === 'books' && (
          <div style={tabContent}>
            <div style={sectionTopBar}><div><h2 style={sectionTitle}>Books</h2><p style={sectionDescription}>Archivio bookmaker con filtri, note e azioni rapide</p></div><div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>{Object.keys(pendingBookSaldi).some(id => { const b = books.find(b => b.id === Number(id)); return b && Number(String(pendingBookSaldi[id]).replace(',','.')) !== Number(b.saldo || 0) }) && (<button style={{ ...primaryButtonGreen, background: 'linear-gradient(135deg, #d97706, #f59e0b)', boxShadow: '0 0 14px rgba(245,158,11,0.4)', animation: 'blinkPrevisto 1.8s ease-in-out infinite' }} onClick={handleSalvaBookSaldi}>💾 Salva saldi ({Object.keys(pendingBookSaldi).filter(id => { const b = books.find(b => b.id === Number(id)); return b && Number(String(pendingBookSaldi[id]).replace(',','.')) !== Number(b.saldo || 0) }).length})</button>)}<button style={primaryButtonGreen} onClick={() => setShowBookModal(true)}>+ Nuovo Book</button><button style={{ ...secondaryButton, borderColor: 'rgba(56,189,248,0.6)', color: '#7dd3fc' }} onClick={() => setContattiBook({ bookNome: '' })}>📇 Contatti book</button><button style={{ ...secondaryButton, borderColor: 'rgba(167,139,250,0.6)', color: '#c4b5fd' }} onClick={() => setPuliziaSel({ cerca: '', esclusi: new Set() })}>🧹 Pulisci telefoni</button><button style={{ ...secondaryButton, borderColor: 'rgba(148,163,184,0.6)', color: '#e2e8f0' }} onClick={() => setScatto({ cerca: '', inCorso: '', risultato: null })}>📷 Screenshot</button><button style={{ ...secondaryButton, borderColor: 'rgba(34,197,94,0.6)', color: '#86efac' }} onClick={() => caricaRendimento('mese')}>📈 Rendimento</button><button disabled={!!lettureInCorso} style={{ ...secondaryButton, borderColor: 'rgba(217,70,239,0.6)', color: '#f0abfc' }} title="Legge il saldo di qualsiasi book aperto su tutti i telefoni" onClick={() => { const q = window.prompt('📸 Quale book vuoi leggere?\n(es. bet365, snai — lascia vuoto per leggere qualsiasi book aperto)', ''); if (q === null) return; const k = normalizzaBookKey(q); const nome = k ? (books.find(b => normalizzaBookKey(b.nome) === k)?.nome || books.find(b => normalizzaBookKey(b.nome).includes(k))?.nome) : ''; if (k && !nome) { setErrorMessage(`Nessun book "${q}" nel Profit Tracker`); return } leggiSaldiAperti('tutti', nome || '', []) }}>{lettureInCorso === 'tutti' ? '📸 Lettura…' : '📸 Leggi saldi aperti'}</button><button style={{ ...secondaryButton, borderColor: 'rgba(14,165,233,0.6)', color: '#7dd3fc' }} onClick={() => setApriTel({ cerca: '', key: '', url: '', esclusi: new Set(), filtri: { chiusi: true, limBonus: false, limSport: false, soloProf: false, soloSaldo: false } })}>📱 Apri su telefoni</button></div></div>
            <div style={statsGridCompact}><StatCard label='Totale books' value={formatCurrency(totaleBooks)} sub={`${books.length} records`} accent='#22c55e' /><StatCard label='Totale filtrato' value={formatCurrency(totaleBooksFiltrati)} sub={`${filteredBooks.length} risultati visibili`} accent='#38bdf8' />{/* 21/10/2026: contatore grande dei book mostrati con i filtri (es. filtro "dazn" → quanti DaznBet) */}<StatCard label='Book mostrati' value={filteredBooks.length} sub={`su ${books.length} · ${new Set(filteredBooks.map(b => String(b.intestatario || '').trim().toLowerCase()).filter(Boolean)).size} clienti`} accent='#f59e0b' /></div>
            <div style={panel}>
              <div style={filterRow}>
                <input value={bookFilters.nome} onChange={(e) => setBookFilters({ ...bookFilters, nome: e.target.value })} placeholder='Cerca per nome book...' style={filterInput} />
                <input value={bookFilters.intestatario} onChange={(e) => setBookFilters({ ...bookFilters, intestatario: e.target.value })} placeholder='Filtra per intestatario...' style={filterInput} />
                <input value={bookFilters.saldoMin} onChange={(e) => setBookFilters({ ...bookFilters, saldoMin: e.target.value })} placeholder='Saldo min' style={filterInput} />
                <input value={bookFilters.saldoMax} onChange={(e) => setBookFilters({ ...bookFilters, saldoMax: e.target.value })} placeholder='Saldo max' style={filterInput} />
                <input value={bookFilters.nota} onChange={(e) => setBookFilters({ ...bookFilters, nota: e.target.value })} placeholder='Filtra per nota...' disabled={bookFilters.soloConNota} style={{ ...filterInput, opacity: bookFilters.soloConNota ? 0.5 : 1 }} />
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8', fontSize: 13, whiteSpace: 'nowrap' }}>
                  <input type='checkbox' checked={bookFilters.soloConNota} onChange={(e) => setBookFilters({ ...bookFilters, soloConNota: e.target.checked })} />
                  Solo con nota
                </label>
                <button type='button' style={secondaryButton} onClick={clearBookFilters}>Pulisci</button>
              </div>
              {/* 28/09/2026: tolte le etichette 🔄 del vecchio lettore saldi (ora 📸 Leggi saldi aperti) */}
              <div style={tableWrap}>
                <table style={tableLarge}><thead><tr><th style={th}>ID</th><th style={th}>Nome</th><th style={th}>Intestatario</th><th style={th}>Saldo</th><th style={th}>Note</th><th style={th}>Azioni</th></tr></thead><tbody>
                  {filteredBooks.map((book) => {
  const livBadge = bookInRecuperoLimitato(book) ? { bg: 'rgba(239,68,68,0.18)', color: '#f87171', label: '🔧' } : book.profilo_livello === 'attivo' ? { bg: 'rgba(34,197,94,0.18)', color: '#22c55e', label: '🟢' } : (book.profilo_livello && book.profilo_livello.startsWith('mantenimento')) ? { bg: 'rgba(251,191,36,0.18)', color: '#fbbf24', label: '🟡' } : book.profilo_livello === 'dormiente' ? { bg: 'rgba(100,116,139,0.18)', color: '#94a3b8', label: '⚫' } : null

  const gruppoMirato = MIRATE_IDS.has(String(book.id)) ? (gruppiMirati || []).find(g => tipoMirata(g) === 'casino live' && (g.conti || []).map(String).includes(String(book.id))) : null   // 28/09/2026: pallino blu
  const pendingVal = pendingBookSaldi[book.id]
  const displaySaldo = pendingVal !== undefined ? pendingVal : String(book.saldo ?? 0)
  const hasPending = pendingVal !== undefined && Number(String(pendingVal).replace(',','.')) !== Number(book.saldo || 0)
  const bookIndex = filteredBooks.indexOf(book)
  const isPuntiMoneteBook = puntiMoneteBooks.some(pb => pb.bookId && String(pb.bookId) === String(book.id)) || String(book.id) === '2'
  const clienteTerminato = clienti.find(c => {
    if (!c.terminato) return false
    const a = (c.nome || '').trim().toLowerCase()
    const b = (book.intestatario || '').trim().toLowerCase()
    if (!a || !b) return false
    return a === b || b.includes(a) || a.includes(b)
  })
  return <tr key={book.id} style={clienteTerminato ? { ...tr, background: 'rgba(239,68,68,0.07)', borderLeft: '3px solid #ef4444' } : tr}><td style={td}>{book.id}</td><td style={tdStrong}><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{livBadge && <span title={book.profilo_livello} style={{ background: livBadge.bg, color: livBadge.color, padding: '2px 7px', borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: 'pointer' }} onClick={() => setActiveTab('profilazione')}>{livBadge.label}</span>}{gruppoMirato && <span title={`Profilazione mirata: ${gruppoMirato.nome}`} style={{ background: 'rgba(59,130,246,0.18)', color: '#60a5fa', padding: '2px 7px', borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: 'pointer' }} onClick={() => setActiveTab('profilazione')}>🔵</span>}{book.nome}<span title={`Contatti di ${book.nome}`} style={{ cursor: 'pointer', fontSize: 13 }} onClick={() => setContattiBook({ bookNome: book.nome })}>📇</span></div></td><td style={td}><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={clienteTerminato ? { color: '#94a3b8' } : undefined}>{book.intestatario || '-'}</span>{clienteTerminato && <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 6, background: '#ef4444', color: '#fff', fontWeight: 800 }}>❌ TERMINATO</span>}</div></td><td style={td}>{isPuntiMoneteBook ? <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ fontSize: 14, fontWeight: 700, color: '#4ade80' }}>{Number(book.saldo || 0).toFixed(2)} €</span><span style={{ fontSize: 10, color: '#38bdf8', background: 'rgba(56,189,248,0.1)', padding: '2px 6px', borderRadius: 6, fontWeight: 700 }}>🏆 auto</span></div> : <input ref={el => { bookSaldoRefs.current[book.id] = el }} type="number" step="0.01" min="0" value={displaySaldo} onChange={e => setPendingBookSaldi(prev => ({ ...prev, [book.id]: e.target.value }))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); const nextBook = filteredBooks[bookIndex + 1]; if (nextBook && bookSaldoRefs.current[nextBook.id]) { bookSaldoRefs.current[nextBook.id].focus(); bookSaldoRefs.current[nextBook.id].select() } } if (e.key === 'Escape') setPendingBookSaldi(prev => { const n = { ...prev }; delete n[book.id]; return n }) }} style={{ width: 110, background: hasPending ? 'rgba(251,191,36,0.08)' : '#0b1220', color: hasPending ? '#fbbf24' : '#e2e8f0', border: hasPending ? '1px solid rgba(251,191,36,0.7)' : '1px solid rgba(51,65,85,0.6)', borderRadius: 8, padding: '4px 8px', fontSize: 14, fontWeight: hasPending ? 800 : 600, outline: 'none' }} />}</td><td style={tdNote}><textarea defaultValue={book.note || ''} onBlur={(e) => updateNote('books', book.id, e.target.value)} style={{ ...noteTextarea, color: getNoteColor(book.note) }} /></td><td style={tdActions}><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button style={tinyGreenButton} onClick={() => openQuickBookTx(book, 'versa')}>Versa</button><button style={tinyBlueButton} onClick={() => openQuickBookTx(book, 'preleva')}>Preleva</button><button style={tinyOrangeButton} onClick={() => { setSelectedBook(book); resetAdjustSaldoForm(book); setShowAdjustSaldoModal(true) }}>Correggi saldo</button><button style={tinyRedButton} onClick={() => handleDeleteBook(book)}>Elimina</button></div></td></tr>
})}
                </tbody></table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'wallets' && (
          <div style={tabContent}>
            <div style={sectionTopBar}><div><h2 style={sectionTitle}>Wallets</h2><p style={sectionDescription}>Carte, conti e metodi di pagamento con filtri e note</p></div><button style={primaryButtonBlue} onClick={() => setShowWalletModal(true)}>+ Nuovo Wallet</button></div>
            <div style={statsGridCompact}><StatCard label='Totale wallets' value={formatCurrency(totaleWallets)} sub={`${wallets.length} records`} accent='#38bdf8' /><StatCard label='Totale filtrato' value={formatCurrency(totaleWalletsFiltrati)} sub={`${filteredWallets.length} risultati visibili`} accent='#22c55e' /></div>
            <div style={panel}>
              <div style={filterRow}>
                <input value={walletFilters.nome} onChange={(e) => setWalletFilters({ ...walletFilters, nome: e.target.value })} placeholder='Cerca per nome wallet...' style={filterInput} />
                <input value={walletFilters.intestatario} onChange={(e) => setWalletFilters({ ...walletFilters, intestatario: e.target.value })} placeholder='Filtra per intestatario...' style={filterInput} />
                <input value={walletFilters.saldoMin} onChange={(e) => setWalletFilters({ ...walletFilters, saldoMin: e.target.value })} placeholder='Saldo min' style={filterInput} />
                <input value={walletFilters.saldoMax} onChange={(e) => setWalletFilters({ ...walletFilters, saldoMax: e.target.value })} placeholder='Saldo max' style={filterInput} />
                <input value={walletFilters.nota} onChange={(e) => setWalletFilters({ ...walletFilters, nota: e.target.value })} placeholder='Filtra per nota...' disabled={walletFilters.soloConNota} style={{ ...filterInput, opacity: walletFilters.soloConNota ? 0.5 : 1 }} />
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8', fontSize: 13, whiteSpace: 'nowrap' }}>
                  <input type='checkbox' checked={walletFilters.soloConNota} onChange={(e) => setWalletFilters({ ...walletFilters, soloConNota: e.target.checked })} />
                  Solo con nota
                </label>
                <button type='button' style={secondaryButton} onClick={clearWalletFilters}>Pulisci</button>
              </div>
              <div style={tableWrap}>
                <table style={table}><thead><tr><th style={th}>ID</th><th style={th}>Nome</th><th style={th}>Intestatario</th><th style={th}>Saldo</th><th style={th}>Note</th><th style={th}>Azioni</th></tr></thead><tbody>
                  {filteredWallets.map((wallet) => (
  <tr key={wallet.id} style={tr}>
    <td style={td}>{wallet.id}</td>
    <td style={tdStrong}>{wallet.nome}</td>
    <td style={td}>{wallet.intestatario || '-'}</td>
    <td style={td}>{formatCurrency(wallet.saldo)}</td>
    <td style={tdNote}>
      <textarea
        defaultValue={wallet.note || ''}
        onBlur={(e) => updateNote('wallets', wallet.id, e.target.value)}
        style={noteTextarea}
      />
    </td>
    <td style={tdActions}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          style={tinyOrangeButton}
         onClick={() => handleAdjustWalletSaldoPrompt(wallet)}          
         >
          Correggi saldo
        </button>
        <button
          style={tinyRedButton}
          onClick={() => handleDeleteWallet(wallet)}
        >
          Elimina
        </button>
      </div>
    </td>
  </tr>
))}
                </tbody></table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'transactions' && (
          <div style={tabContent}>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ ...panelForm, overflow: 'visible' }}>
                <div style={panelHeader}><div><h2 style={panelTitle}>Nuova transazione</h2><p style={panelSubtitle}>Versa, preleva esterno e trasferisci tra wallet</p></div></div>
                <form onSubmit={handleTransaction}>
                  <select name='tipo' value={txForm.tipo} onChange={handleTransactionChange} style={input}><option value=''>Tipo transazione</option><option value='versa'>Versa</option><option value='preleva'>Preleva</option><option value='trasferisci'>Trasferisci</option></select>
                  {txForm.tipo === 'preleva' && <select name='da_tipo' value={txForm.da_tipo} onChange={handleTransactionChange} style={input}><option value=''>Origine prelievo</option><option value='book'>Da Book verso Wallet</option><option value='wallet'>Da Wallet verso Esterno</option></select>}
                  <input name='importo' value={txForm.importo} onChange={handleTransactionChange} placeholder='Importo' style={input} />
                  {renderOrigineSelect()}
                  {renderDestinazioneSelect()}
                  <textarea name='note' value={txForm.note} onChange={handleTransactionChange} placeholder='Nota opzionale' style={textarea} />
                  <button style={primaryButtonGreen} type='submit'>Esegui transazione</button>
                </form>
                <RicaricheSim wallets={walletsOrdinati} etichetta={getEntityLabel} onRegistra={registraRicaricheSim} stimeCassa={stimeCassa} meseCorrente={meseCorrenteKey} />
                <div style={hintBox}>Guadagno dell'anno = cassa attuale + prelievi esterni dell'anno − cassa di apertura dell'anno</div>
              </div>

              <div style={panel}>
                {(() => {
                  const EMOJI = { 'Casa': '🏠', 'Auto': '🚗', 'Alimentari': '🛒', 'Ristoranti/Svago': '🍽️', 'Ristoranti/Svago/Viaggi': '✈️', 'Abbigliamento': '👕', 'Salute/Farmacia': '💊', 'Tecnologia/Abbonamenti': '📱', 'Famiglia': '👨‍👩‍👦', 'Attività Lavorativa': '💼', 'Altro': '📦', 'Spese Personali Sergio': '🚬' }
                  const COLORI = ['#38bdf8','#4ade80','#f87171','#fbbf24','#a78bfa','#fb923c','#34d399','#e879f9','#60a5fa','#94a3b8']
                  const meseCorrente = new Date().toISOString().slice(0, 7)
                  const isMeseCorrente = speseMeseSelezionato === meseCorrente

                  // Naviga al mese precedente/successivo
                  const navigaMese = async (delta) => {
                    const [y, m] = speseMeseSelezionato.split('-').map(Number)
                    const d = new Date(y, m - 1 + delta, 1)
                    const nuovoMese = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
                    setSpeseMeseSelezionato(nuovoMese)
                    if (!speseStorico[nuovoMese] && nuovoMese !== meseCorrente) {
                      const inizioMese = nuovoMese + '-01'
                      const fineMese = new Date(d.getFullYear(), d.getMonth() + 1, 1).toISOString()
                      const { data } = await supabase.from('transactions').select('id,note,importo,categoria_spesa,data,azione').eq('azione', 'wallet_to_external').gte('data', inizioMese).lt('data', fineMese)
                      if (data) setSpeseStorico(prev => ({ ...prev, [nuovoMese]: data }))
                    }
                  }

                  const txMese = isMeseCorrente ? speseCategoriaMese : (speseStorico[speseMeseSelezionato] || [])
                  // "Casa" e "Famiglia" sono state unificate: le transazioni storiche salvate come "Casa" confluiscono in "Famiglia"
                  const normalizzaCategoria = (cat) => cat === 'Casa' ? 'Famiglia' : cat
                  const speseCategoria = txMese.filter(tx => tx.categoria_spesa).reduce((acc, tx) => { const cat = normalizzaCategoria(tx.categoria_spesa); acc[cat] = (acc[cat] || 0) + Number(tx.importo || 0); return acc }, {})
                  const totaleCategorie = Object.values(speseCategoria).reduce((a, b) => a + b, 0)
                  const voci = Object.entries(speseCategoria).sort((a, b) => b[1] - a[1])
                  const sforati = voci.filter(([cat, imp]) => soglieBudget[cat] && imp > Number(soglieBudget[cat]))

                  return <>
                    <div style={panelHeader}>
                      <div><h2 style={panelTitle}>📊 Spese per Categoria</h2><p style={panelSubtitle}>Solo wallet → esterno categorizzate</p></div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <button style={{ ...secondaryButton, padding: '4px 10px', fontSize: 16 }} onClick={() => navigaMese(-1)}>‹</button>
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#38bdf8', minWidth: 80, textAlign: 'center' }}>{speseMeseSelezionato}</span>
                        <button style={{ ...secondaryButton, padding: '4px 10px', fontSize: 16, opacity: isMeseCorrente ? 0.3 : 1 }} onClick={() => !isMeseCorrente && navigaMese(1)} disabled={isMeseCorrente}>›</button>
                        <button style={{ ...secondaryButton, fontSize: 11, padding: '4px 8px' }} onClick={() => setShowSoglieEditor(true)}>⚙️ Budget</button>
                      </div>
                    </div>

                    {sforati.length > 0 && (
                      <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 10, padding: '8px 12px', marginBottom: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: '#f87171', marginBottom: 4 }}>⚠️ Budget sforato!</div>
                        {sforati.map(([cat, imp]) => (
                          <div key={cat} style={{ fontSize: 11, color: '#fca5a5' }}>
                            {EMOJI[cat] || '📦'} {cat}: {imp.toLocaleString('it-IT', {minimumFractionDigits:2})} € / budget {Number(soglieBudget[cat]).toLocaleString('it-IT', {minimumFractionDigits:2})} € (+{(imp - Number(soglieBudget[cat])).toLocaleString('it-IT', {minimumFractionDigits:2})} €)
                          </div>
                        ))}
                      </div>
                    )}

                    {voci.length === 0
                      ? <div style={{ color: '#64748b', textAlign: 'center', padding: '24px 0', fontSize: 13 }}>Nessuna spesa categorizzata.<br/><span style={{ fontSize: 11 }}>Seleziona una categoria nei prelievi verso esterno.</span></div>
                      : <div style={{ padding: '0 4px 8px' }}>
                          {voci.map(([cat, importo], idx) => {
                            const perc = totaleCategorie > 0 ? (importo / totaleCategorie) * 100 : 0
                            const soglia = soglieBudget[cat] ? Number(soglieBudget[cat]) : null
                            const sforato = soglia && importo > soglia
                            const percSoglia = soglia ? Math.min((importo / soglia) * 100, 100) : null
                            return <div key={cat} style={{ marginBottom: 12 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span style={{ fontSize: 13, fontWeight: 700, color: sforato ? '#f87171' : '#e2e8f0' }}>{EMOJI[cat] || '📦'} {cat}</span>
                                  {sforato && <span style={{ fontSize: 10, fontWeight: 800, color: '#ef4444', background: 'rgba(239,68,68,0.15)', padding: '1px 5px', borderRadius: 4 }}>⚠️ SFORATO</span>}
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                  <span style={{ fontSize: 13, fontWeight: 900, color: sforato ? '#f87171' : COLORI[idx % COLORI.length] }}>{importo.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</span>
                                  {soglia && <span style={{ fontSize: 10, color: '#64748b', marginLeft: 4 }}>/ {soglia.toLocaleString('it-IT')} €</span>}
                                </div>
                              </div>
                              <div style={{ background: 'rgba(51,65,85,0.4)', borderRadius: 6, height: 8, overflow: 'hidden' }}>
                                <div style={{ width: `${perc}%`, height: '100%', background: sforato ? '#ef4444' : COLORI[idx % COLORI.length], borderRadius: 6, transition: 'width 0.5s ease' }} />
                              </div>
                              {soglia && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                                  <span style={{ fontSize: 10, color: '#64748b' }}>{perc.toFixed(1)}% del totale</span>
                                  <span style={{ fontSize: 10, color: sforato ? '#f87171' : '#64748b' }}>{percSoglia?.toFixed(0)}% del budget</span>
                                </div>
                              )}
                              {!soglia && <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>{perc.toFixed(1)}% del totale</div>}
                            </div>
                          })}
                          <div style={{ borderTop: '1px solid rgba(51,65,85,0.6)', paddingTop: 10, marginTop: 6, display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: '#94a3b8' }}>TOTALE CATEGORIZZATO</span>
                            <span style={{ fontSize: 14, fontWeight: 900, color: '#f87171' }}>{totaleCategorie.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</span>
                          </div>
                        </div>
                    }

                    {showSoglieEditor && (
                      <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2500, padding: 16 }}>
                        <div style={{ width: '100%', maxWidth: 460, background: 'linear-gradient(180deg,rgba(15,23,42,0.99),rgba(2,6,23,1))', border: '2px solid rgba(56,189,248,0.4)', borderRadius: 22, padding: 24, maxHeight: '85vh', overflowY: 'auto' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <h3 style={{ margin: 0, color: '#f8fafc' }}>⚙️ Budget per Categoria</h3>
                            <button style={{ border: '1px solid rgba(71,85,105,0.95)', background: 'rgba(15,23,42,0.82)', color: '#e2e8f0', width: 38, height: 38, borderRadius: 12, cursor: 'pointer', fontSize: 18 }} onClick={() => setShowSoglieEditor(false)}>×</button>
                          </div>
                          <p style={{ fontSize: 12, color: '#64748b', marginBottom: 16 }}>Imposta un budget mensile per categoria. Se superi la soglia la barra diventa rossa.</p>
                          {['Auto','Alimentari','Ristoranti/Svago/Viaggi','Abbigliamento','Salute/Farmacia','Tecnologia/Abbonamenti','Famiglia','Attività Lavorativa','Spese Personali Sergio','Altro'].map(cat => (
                            <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                              <span style={{ fontSize: 13, flex: 1, color: '#e2e8f0' }}>{EMOJI[cat] || '📦'} {cat}</span>
                              <input
                                type="number" min="0" step="10"
                                value={soglieBudget[cat] || ''}
                                placeholder="Nessun limite"
                                onChange={e => {
                                  const nuove = { ...soglieBudget, [cat]: e.target.value }
                                  if (!e.target.value) delete nuove[cat]
                                  setSoglieBudget(nuove)
                                  supabase.from('dashboard_settings').update({ soglie_budget: nuove }).eq('id', 1)
                                }}
                                style={{ width: 110, background: '#0b1220', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.3)', borderRadius: 8, padding: '5px 8px', fontSize: 13, textAlign: 'right', outline: 'none' }}
                              />
                              <span style={{ fontSize: 12, color: '#64748b' }}>€</span>
                            </div>
                          ))}
                          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                            <button style={primaryButtonBlue} onClick={() => setShowSoglieEditor(false)}>Salva e chiudi</button>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                })()}
              </div>
            </div>

            <div style={{ ...panel, marginTop: 16 }}>
                <div style={panelHeader}>
                  <div><h2 style={panelTitle}>Storico movimenti</h2><p style={panelSubtitle}>{txLoadAll ? 'Tutti i movimenti' : 'Ultimi 3 mesi'} · {filteredTransactions.length} righe</p></div>
                  {!txLoadAll && <button style={secondaryButton} onClick={async () => {
                    let all = []
                    let from = 0
                    const pageSize = 1000
                    while (true) {
                      const { data } = await supabase.from('transactions').select('*').order('data', { ascending: false }).range(from, from + pageSize - 1)
                      if (!data || data.length === 0) break
                      all = [...all, ...data]
                      if (data.length < pageSize) break
                      from += pageSize
                    }
                    if (all.length > 0) { setTransactions(all); setTxLoadAll(true) }
                  }}>📂 Carica tutto</button>}
                </div>
                <div style={filterRow}>
                  <select value={txFilters.tipo} onChange={(e) => setTxFilters({ ...txFilters, tipo: e.target.value })} style={filterInput}><option value=''>Tutti i tipi</option><option value='versa'>Versa</option><option value='preleva'>Preleva</option><option value='trasferisci'>Trasferisci</option><option value='correzione'>Correzione</option><option value='correzione automatica'>Correzione automatica</option></select>
                  <select value={txFilters.azione} onChange={(e) => setTxFilters({ ...txFilters, azione: e.target.value })} style={filterInput}><option value=''>Tutte le azioni</option><option value='wallet_to_book'>wallet_to_book</option><option value='book_to_wallet'>book_to_wallet</option><option value='wallet_to_wallet'>wallet_to_wallet</option><option value='wallet_to_external'>wallet_to_external</option><option value='manual_balance_adjustment'>manual_balance_adjustment</option></select>
                  <select value={txFilters.categoria} onChange={(e) => setTxFilters({ ...txFilters, categoria: e.target.value })} style={filterInput}><option value=''>Tutte le categorie</option>{['Auto','Alimentari','Ristoranti/Svago/Viaggi','Abbigliamento','Salute/Farmacia','Tecnologia/Abbonamenti','Famiglia','Attività Lavorativa','Spese Personali Sergio','Altro'].map(cat => <option key={cat} value={cat}>{cat}</option>)}</select>
                  <input value={txFilters.importoMin} onChange={(e) => setTxFilters({ ...txFilters, importoMin: e.target.value })} placeholder='Importo min' style={filterInput} />
                  <input value={txFilters.importoMax} onChange={(e) => setTxFilters({ ...txFilters, importoMax: e.target.value })} placeholder='Importo max' style={filterInput} />
                  <input value={txFilters.testo} onChange={(e) => setTxFilters({ ...txFilters, testo: e.target.value })} placeholder='Cerca in riferimento, note, azione...' style={filterInputWide} />
                  <input type='date' value={txFilters.dataFrom} onChange={(e) => setTxFilters({ ...txFilters, dataFrom: e.target.value })} style={filterInput} title='Data dal' />
<input type='date' value={txFilters.dataTo} onChange={(e) => setTxFilters({ ...txFilters, dataTo: e.target.value })} style={filterInput} title='Data al' />
                  <button type='button' style={secondaryButton} onClick={clearTxFilters}>Pulisci</button>
                </div>
                <div style={tableWrap}>
                  <table style={tableLarge}><thead><tr><th style={th}>Data</th><th style={th}>Tipo</th><th style={th}>Importo</th><th style={th}>Riferimento</th><th style={th}>Azione</th><th style={th}>Note</th><th style={th}>Categoria</th><th style={thActions}>Azioni</th></tr></thead><tbody>
                    {filteredTransactions.map((tx) => <tr key={tx.id} style={tr}><td style={td}>{formatDate(tx.data)}</td><td style={td}><span style={badge(tx.tipo)}>{tx.tipo || '-'}</span></td><td style={td}>{formatCurrency(tx.importo)}</td><td style={td}>{tx.riferimento || '-'}</td><td style={td}>{tx.azione || '-'}</td><td style={tdNoteText}>{tx.note || '-'}</td><td style={td}>{tx.categoria_spesa ? <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 6, background: 'rgba(56,189,248,0.12)', color: '#38bdf8' }}>{tx.categoria_spesa}</span> : <span style={{ color: '#334155' }}>-</span>}</td><td style={tdActions}>{tx.azione !== 'manual_balance_adjustment' && tx.azione !== 'auto_balance_adjustment' ? <button style={tinyRedButton} onClick={() => handleDeleteTransaction(tx)}>Elimina</button> : <span style={{ color: '#94a3b8', fontSize: 12 }}>Protetta</span>}</td></tr>)}
                  </tbody></table>
                </div>
            </div>
          </div>
        )}
                {activeTab === 'memo' && (
                  <MemoTab
                    formatCurrency={formatCurrency}
                    memoForm={memoForm}
                    setMemoForm={setMemoForm}
                    addMemoFutureNote={addMemoFutureNote}
                    memoFutureNotes={memoFutureNotes}
                    updateMemoFutureNote={updateMemoFutureNote}
                    deleteMemoFutureNote={deleteMemoFutureNote}
                  />
                )}

        {activeTab === 'post-it' && (
          <PostItTab
            postItNotes={postItNotes}
            nuovoPostIt={nuovoPostIt}
            setNuovoPostIt={setNuovoPostIt}
            postItEditingId={postItEditingId}
            postItEditText={postItEditText}
            setPostItEditText={setPostItEditText}
            addPostIt={addPostIt}
            togglePostIt={togglePostIt}
            deletePostIt={deletePostIt}
            startEditPostIt={startEditPostIt}
            cancelEditPostIt={cancelEditPostIt}
            saveEditPostIt={saveEditPostIt}
          />
        )}
        {/* POPUP FILE MANAGER DOCUMENTI */}
        {docCliente && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000, padding: 16 }}>
            <div style={{ width: '100%', maxWidth: 680, background: 'linear-gradient(180deg,rgba(15,23,42,0.99),rgba(2,6,23,1))', border: '2px solid rgba(251,191,36,0.4)', borderRadius: 22, padding: 24, maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
              
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <h3 style={{ margin: 0, color: '#f8fafc', fontSize: 18 }}>📁 Documenti — {docCliente.nome}</h3>
                  <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: 13 }}>Carica, scarica o elimina i documenti del cliente</p>
                </div>
                <button onClick={() => { setDocCliente(null); setDocFiles([]); setDocLoading(false); setDocUploading(false) }}
                  style={{ border: '1px solid rgba(71,85,105,0.95)', background: 'rgba(15,23,42,0.82)', color: '#e2e8f0', width: 38, height: 38, borderRadius: 12, cursor: 'pointer', fontSize: 18 }}>×</button>
              </div>

              {/* File manager */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1, overflow: 'hidden' }}>
                  
                  {/* Upload */}
                  <div style={{ border: '2px dashed rgba(251,191,36,0.3)', borderRadius: 12, padding: '14px 16px', textAlign: 'center', cursor: 'pointer', background: 'rgba(251,191,36,0.04)' }}
                    onDragOver={e => e.preventDefault()}
                    onDrop={async e => {
                      e.preventDefault()
                      const files = Array.from(e.dataTransfer.files)
                      for (const file of files) {
                        setDocUploading(true)
                        const formData = new FormData()
                        formData.append('file', file)
                        formData.append('cliente', docCliente.id)
                        await fetch('/api/documenti', { method: 'POST', body: formData })
                        setDocUploading(false)
                      }
                      const r = await fetch(`/api/documenti?cliente=${encodeURIComponent(docCliente.id)}`)
                      const d = await r.json()
                      setDocFiles(d.files || [])
                    }}
                    onClick={() => document.getElementById('docUploadInput').click()}
                  >
                    <input id="docUploadInput" type="file" multiple style={{ display: 'none' }} onChange={async e => {
                      const files = Array.from(e.target.files)
                      for (const file of files) {
                        setDocUploading(true)
                        const formData = new FormData()
                        formData.append('file', file)
                        formData.append('cliente', docCliente.id)
                        await fetch('/api/documenti', { method: 'POST', body: formData })
                        setDocUploading(false)
                      }
                      const r = await fetch(`/api/documenti?cliente=${encodeURIComponent(docCliente.id)}`)
                      const d = await r.json()
                      setDocFiles(d.files || [])
                      e.target.value = ''
                    }} />
                    {docUploading
                      ? <span style={{ color: '#fbbf24', fontSize: 13 }}>⏳ Caricamento...</span>
                      : <span style={{ color: '#94a3b8', fontSize: 13 }}>📤 Clicca o trascina qui per caricare file</span>
                    }
                  </div>

                  {/* Lista file */}
                  <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {docLoading ? (
                      <div style={{ textAlign: 'center', color: '#94a3b8', padding: 24 }}>Carico...</div>
                    ) : docFiles.length === 0 ? (
                      <div style={{ textAlign: 'center', color: '#94a3b8', padding: 24 }}>Nessun documento ancora</div>
                    ) : (
                      docFiles.map((f, idx) => (
                        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(11,18,32,0.85)', border: '1px solid rgba(51,65,85,0.8)', borderRadius: 10, padding: '10px 14px' }}>
                          {f.name.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                            <img src={f.url} alt={f.name}
                              style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6, border: '1px solid rgba(51,65,85,0.8)', flexShrink: 0 }} />
                          ) : (
                            <span style={{ fontSize: 20, width: 40, textAlign: 'center', flexShrink: 0 }}>{f.name.endsWith('.pdf') ? '📄' : f.name.match(/\.(doc|docx)$/i) ? '📝' : f.name.match(/\.(xls|xlsx)$/i) ? '📊' : '📎'}</span>
                          )}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ color: '#f8fafc', fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</div>
                            <div style={{ color: '#64748b', fontSize: 11 }}>{f.size ? (f.size / 1024).toFixed(1) + ' KB' : ''} {f.created_at ? '· ' + new Date(f.created_at).toLocaleDateString('it-IT') : ''}</div>
                          </div>
                          <a href={f.url} target="_blank" rel="noreferrer"
                            style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid rgba(34,197,94,0.4)', background: 'rgba(34,197,94,0.08)', color: '#22c55e', fontSize: 12, fontWeight: 700, textDecoration: 'none', cursor: 'pointer' }}>
                            👁️
                          </a>
                          <button onClick={async () => {
                            try {
                              const res = await fetch(f.url)
                              const blob = await res.blob()
                              const blobUrl = URL.createObjectURL(blob)
                              const a = document.createElement('a')
                              a.href = blobUrl
                              a.download = f.name
                              document.body.appendChild(a)
                              a.click()
                              a.remove()
                              URL.revokeObjectURL(blobUrl)
                            } catch (err) {
                              alert('Errore durante il download: ' + err.message)
                            }
                          }}
                            style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid rgba(56,189,248,0.4)', background: 'rgba(56,189,248,0.08)', color: '#38bdf8', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                            ⬇️
                          </button>
                          <button onClick={async () => {
                            if (!confirm('Eliminare ' + f.name + '?')) return
                            await fetch(`/api/documenti?cliente=${encodeURIComponent(docCliente.id)}&file=${encodeURIComponent(f.name)}`, { method: 'DELETE' })
                            const r = await fetch(`/api/documenti?cliente=${encodeURIComponent(docCliente.id)}`)
                            const d = await r.json()
                            setDocFiles(d.files || [])
                          }} style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.08)', color: '#f87171', fontSize: 12, cursor: 'pointer' }}>
                            🗑️
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
            </div>
          </div>
        )}

        {showClienteModal && (
  <div style={modalOverlay} onClick={() => setShowClienteModal(false)}>
    <div style={modalCard} onClick={(e) => e.stopPropagation()}>
      <div style={modalHeader}>
        <div>
          <h3 style={modalTitle}>{editingCliente ? 'Modifica Cliente' : 'Nuovo Cliente'}</h3>
          <p style={modalSubtitle}>Dati cliente e SIM</p>
        </div>
        <button style={modalClose} onClick={() => setShowClienteModal(false)}>✕</button>
      </div>
      <form onSubmit={saveCliente}>
        <input value={clienteForm.nome} onChange={(e) => setClienteForm({ ...clienteForm, nome: e.target.value })} placeholder='Nome *' style={input} required />
        <input value={clienteForm.email} onChange={(e) => setClienteForm({ ...clienteForm, email: e.target.value })} placeholder='Email' style={input} />
        <input value={clienteForm.telefono} onChange={(e) => setClienteForm({ ...clienteForm, telefono: e.target.value })} placeholder='Telefono' style={input} />
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={clienteForm.sim_operatore} onChange={(e) => setClienteForm({ ...clienteForm, sim_operatore: e.target.value })} placeholder='Operatore SIM' style={{ ...input, flex: 2 }} />
          <input type='number' value={clienteForm.sim_importo} onChange={(e) => setClienteForm({ ...clienteForm, sim_importo: e.target.value })} placeholder='Importo €' style={{ ...input, flex: 1 }} />
          <input type='number' min='1' max='31' value={clienteForm.sim_giorno_scadenza} onChange={(e) => setClienteForm({ ...clienteForm, sim_giorno_scadenza: e.target.value })} placeholder='Giorno' style={{ ...input, flex: 1 }} />
        </div>
        <textarea value={clienteForm.note} onChange={(e) => setClienteForm({ ...clienteForm, note: e.target.value })} placeholder='Note' style={textarea} />
        <div style={modalActions}>
          <button type='button' style={secondaryButton} onClick={() => setShowClienteModal(false)}>Annulla</button>
          <button type='submit' style={primaryButtonGreen}>{editingCliente ? 'Salva Modifiche' : 'Crea Cliente'}</button>
        </div>
      </form>
    </div>
  </div>
)}

{showBookModal && (
  <div style={modalOverlay} onClick={() => setShowBookModal(false)}>
    <div style={modalCard} onClick={(e) => e.stopPropagation()}>
      <div style={modalHeader}>
        <div>
          <h3 style={modalTitle}>Nuovo Book</h3>
          <p style={modalSubtitle}>Inserisci un nuovo bookmaker</p>
        </div>
        <button style={modalClose} onClick={() => setShowBookModal(false)}>✕</button>
      </div>
      <form onSubmit={addBook}>
        <input
          value={bookForm.nome}
          onChange={(e) => setBookForm({ ...bookForm, nome: e.target.value })}
          placeholder='Nome book'
          style={input}
        />
        <select
          value={clienti.find(c => c.nome === bookForm.intestatario) ? bookForm.intestatario : ''}
          onChange={(e) => { if (e.target.value) setBookForm({ ...bookForm, intestatario: e.target.value }) }}
          style={{ ...input, marginBottom: 4 }}
        >
          <option value=''>— Seleziona da clienti —</option>
          {clienti.map(c => <option key={c.id} value={c.nome}>{c.nome}</option>)}
        </select>
        <input
          value={bookForm.intestatario}
          onChange={(e) => setBookForm({ ...bookForm, intestatario: e.target.value })}
          placeholder='O scrivi intestatario'
          style={input}
        />
        <input
          value={bookForm.saldo}
          onChange={(e) => setBookForm({ ...bookForm, saldo: e.target.value })}
          placeholder='Saldo iniziale'
          style={input}
        />
        <textarea
          value={bookForm.note}
          onChange={(e) => setBookForm({ ...bookForm, note: e.target.value })}
          placeholder='Note'
          style={textarea}
        />
        <div style={modalActions}>
          <button type='button' style={secondaryButton} onClick={() => setShowBookModal(false)}>
            Annulla
          </button>
          <button type='submit' style={primaryButtonGreen}>
            Salva Book
          </button>
        </div>
      </form>
    </div>
  </div>
)}

{showWalletModal && (
  <div style={modalOverlay} onClick={() => setShowWalletModal(false)}>
    <div style={modalCard} onClick={(e) => e.stopPropagation()}>
      <div style={modalHeader}>
        <div>
          <h3 style={modalTitle}>Nuovo Wallet</h3>
          <p style={modalSubtitle}>Inserisci un nuovo wallet</p>
        </div>
        <button style={modalClose} onClick={() => setShowWalletModal(false)}>✕</button>
      </div>
      <form onSubmit={addWallet}>
        <input
          value={walletForm.nome}
          onChange={(e) => setWalletForm({ ...walletForm, nome: e.target.value })}
          placeholder='Nome wallet'
          style={input}
        />
        <select
          value={clienti.find(c => c.nome === walletForm.intestatario) ? walletForm.intestatario : ''}
          onChange={(e) => { if (e.target.value) setWalletForm({ ...walletForm, intestatario: e.target.value }) }}
          style={{ ...input, marginBottom: 4 }}
        >
          <option value=''>— Seleziona da clienti —</option>
          {clienti.map(c => <option key={c.id} value={c.nome}>{c.nome}</option>)}
        </select>
        <input
          value={walletForm.intestatario}
          onChange={(e) => setWalletForm({ ...walletForm, intestatario: e.target.value })}
          placeholder='O scrivi intestatario'
          style={input}
        />
        <input
          value={walletForm.saldo}
          onChange={(e) => setWalletForm({ ...walletForm, saldo: e.target.value })}
          placeholder='Saldo iniziale'
          style={input}
        />
        <textarea
          value={walletForm.note}
          onChange={(e) => setWalletForm({ ...walletForm, note: e.target.value })}
          placeholder='Note'
          style={textarea}
        />
        <div style={modalActions}>
          <button type='button' style={secondaryButton} onClick={() => setShowWalletModal(false)}>
            Annulla
          </button>
          <button type='submit' style={primaryButtonBlue}>
            Salva Wallet
          </button>
        </div>
      </form>
    </div>
  </div>
)}

{showAdjustSaldoModal && selectedBook && (
  <div style={modalOverlay} onClick={() => setShowAdjustSaldoModal(false)}>
    <div style={modalCard} onClick={(e) => e.stopPropagation()}>
      <div style={modalHeader}>
        <div>
          <h3 style={modalTitle}>Correzione saldo book</h3>
          <p style={modalSubtitle}>
            Book: <strong>{selectedBook.nome}</strong> · saldo attuale <strong>{formatCurrency(selectedBook.saldo)}</strong>
          </p>
        </div>
        <button style={modalClose} onClick={() => setShowAdjustSaldoModal(false)}>✕</button>
      </div>
      <form onSubmit={handleAdjustSaldo}>
        <input
          value={adjustSaldoForm.nuovo_saldo}
          onChange={(e) => setAdjustSaldoForm({ ...adjustSaldoForm, nuovo_saldo: e.target.value })}
          placeholder='Nuovo saldo'
          style={input}
        />
        <textarea
          value={adjustSaldoForm.note}
          onChange={(e) => setAdjustSaldoForm({ ...adjustSaldoForm, note: e.target.value })}
          placeholder='Motivo correzione saldo'
          style={textarea}
        />
        <div style={modalActions}>
          <button type='button' style={secondaryButton} onClick={() => setShowAdjustSaldoModal(false)}>
            Annulla
          </button>
          <button type='submit' style={tinyOrangeButtonLarge}>
            Salva correzione
          </button>
        </div>
      </form>
    </div>
  </div>
)}
{showQuickBookTxModal && selectedBook && (
  <div style={{ ...modalOverlay, zIndex: 1100 }} onClick={() => setShowQuickBookTxModal(false)}>   {/* 1100: sopra la finestra della profilazione mirata (1000) */}
    <div style={modalCard} onClick={(e) => e.stopPropagation()}>
      <div style={modalHeader}>
        <div>
          <h3 style={modalTitle}>{quickBookTxForm.tipo === 'versa' ? 'Versa su book' : 'Preleva da book'}</h3>
          <p style={modalSubtitle}>
            Book selezionato: <strong>{selectedBook.nome}</strong> · intestatario <strong>{selectedBook.intestatario}</strong>
          </p>
        </div>
        <button style={modalClose} onClick={() => setShowQuickBookTxModal(false)}>✕</button>
      </div>
      <form onSubmit={handleQuickBookTransaction}>
        <SelectCercabile
          value={quickBookTxForm.wallet_id}
          onChange={(e) => setQuickBookTxForm({ ...quickBookTxForm, wallet_id: e.target.value })}
          style={input}
          placeholder='Seleziona wallet compatibile'
          options={walletsCompatibiliQuick.map((wallet) => ({ value: wallet.id, label: getEntityLabel(wallet) }))}
        />
        <input
          value={quickBookTxForm.importo}
          onChange={(e) => setQuickBookTxForm({ ...quickBookTxForm, importo: e.target.value })}
          placeholder='Importo'
          style={input}
        />
        <textarea
          value={quickBookTxForm.note}
          onChange={(e) => setQuickBookTxForm({ ...quickBookTxForm, note: e.target.value })}
          placeholder='Nota opzionale'
          style={textarea}
        />
        <div style={modalActions}>
          <button type='button' style={secondaryButton} onClick={() => setShowQuickBookTxModal(false)}>
            Annulla
          </button>
          <button
            type='submit'
            style={quickBookTxForm.tipo === 'versa' ? primaryButtonGreen : primaryButtonBlue}
          >
            {quickBookTxForm.tipo === 'versa' ? 'Conferma versa' : 'Conferma preleva'}
          </button>
        </div>
      </form>
    </div>
  </div>    
)}
        {/* POPUP SMS ogni 4 ore */}
        {showSmsPopup && smsNuovi.length > 0 && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2200, padding: 16 }}>
            <div style={{ width: '100%', maxWidth: 560, background: 'linear-gradient(180deg,rgba(15,23,42,0.99),rgba(2,6,23,1))', border: '2px solid rgba(56,189,248,0.5)', borderRadius: 22, padding: 24, maxHeight: '80vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <h2 style={{ margin: 0, color: '#f8fafc', fontSize: 18 }}>📱 Nuovi SMS ricevuti</h2>
                  <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: 13 }}>{smsNuovi.length} messaggi dall'ultima visita</p>
                </div>
                <button style={{ border: '1px solid rgba(71,85,105,0.95)', background: 'rgba(15,23,42,0.82)', color: '#e2e8f0', width: 38, height: 38, borderRadius: 12, cursor: 'pointer', fontSize: 18 }}
                  onClick={() => { setShowSmsPopup(false); localStorage.setItem('smsUltimaVista', String(Date.now())) }}>×</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {smsNuovi.map((sms) => (
                  <div key={sms.id} style={{ background: 'rgba(11,18,32,0.85)', border: '1px solid rgba(56,189,248,0.2)', borderRadius: 12, padding: '10px 14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 7px', borderRadius: 6, background: sms.tipo === 'OTP' ? 'rgba(239,68,68,0.15)' : 'rgba(56,189,248,0.12)', color: sms.tipo === 'OTP' ? '#f87171' : '#38bdf8' }}>{sms.tipo}</span>
                      <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: 13 }}>{sms.cliente}</span>
                      <span style={{ marginLeft: 'auto', fontSize: 11, color: '#64748b' }}>{sms.data_ricezione ? new Date(sms.data_ricezione).toLocaleString('it-IT') : ''}</span>
                    </div>
                    <div style={{ color: '#94a3b8', fontSize: 12, marginBottom: 2 }}>Da: {sms.mittente}</div>
                    <div style={{ color: '#e2e8f0', fontSize: 13 }}>{sms.testo}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
                <button style={{ padding: '10px 18px', borderRadius: 12, border: 'none', background: '#1D4ED8', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}
                  onClick={() => { setShowSmsPopup(false); localStorage.setItem('smsUltimaVista', String(Date.now())); setLucyMailDeep({ vista: '', sezione: '', canale: 'SMS' }); handleTabChange('lucy-mail') }}>Vai agli SMS →</button>
                <button style={{ padding: '10px 18px', borderRadius: 12, border: '1px solid rgba(51,65,85,0.95)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: 13 }}
                  onClick={() => { setShowSmsPopup(false); localStorage.setItem('smsUltimaVista', String(Date.now())) }}>Chiudi</button>
              </div>
            </div>
          </div>
        )}

        <SmsTab
            isActive={activeTab === 'sms'}
            smsCaricato={smsCaricato}
            smsClienti={smsClienti}
            setSmsClienti={setSmsClienti}
            smsFiltroCliente={smsFiltroCliente}
            setSmsFiltroCliente={setSmsFiltroCliente}
            smsFiltroDa={smsFiltroDa}
            setSmsFiltroDa={setSmsFiltroDa}
            smsFiltroDal={smsFiltroDal}
            setSmsFiltroDal={setSmsFiltroDal}
            smsFiltroAl={smsFiltroAl}
            setSmsFiltroAl={setSmsFiltroAl}
            setSmsNuovi={setSmsNuovi}
            setShowSmsPopup={setShowSmsPopup}
            smsSelezionato={smsSelezionato}
            setSmsSelezionato={setSmsSelezionato}
          />

{/* MICROFONO VOCALE - fisso in basso a destra */}
<div style={{ position: 'fixed', bottom: 28, right: 28, zIndex: 2000, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
  {(voiceTranscript || voiceStatus || listBuffer) && (
    <div style={{ background: 'rgba(15,23,42,0.97)', border: '1px solid rgba(56,189,248,0.35)', borderRadius: 16, padding: '12px 16px', maxWidth: 340, boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
      {listBuffer && <div style={{ fontSize: 12, color: '#fde68a', marginBottom: 6, lineHeight: 1.4 }}>📋 {listBuffer}</div>}
      {voiceTranscript && <div style={{ fontSize: 13, color: '#7dd3fc', marginBottom: 4 }}>"{voiceTranscript}"</div>}
      {voiceStatus && <div style={{ fontSize: 13, color: '#e2e8f0', fontWeight: 700 }}>{voiceStatus}</div>}
    </div>
  )}
  <div style={{ display: 'flex', gap: 10 }}>
    {isListeningContinuous ? (
      <button
        onClick={stopContinuousListening}
        style={{
          width: 60, height: 60, borderRadius: 999, border: 'none', cursor: 'pointer',
          background: 'linear-gradient(135deg, #dc2626, #ef4444)',
          boxShadow: '0 0 0 6px rgba(239,68,68,0.3)',
          fontSize: 22, display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'all 0.2s'
        }}
        title='Ferma modalità lista'
      >
        ⏹️
      </button>
    ) : (
      <button
        onClick={startContinuousListening}
        style={{
          width: 60, height: 60, borderRadius: 999, border: 'none', cursor: 'pointer',
          background: 'linear-gradient(135deg, #7c3aed, #a855f7)',
          boxShadow: '0 8px 24px rgba(124,58,237,0.4)',
          fontSize: 22, display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'all 0.2s'
        }}
        title='Modalità lista (continua fino a "fatto")'
      >
        📋
      </button>
    )}
    <button
      onClick={startListening}
      style={{
        width: 60, height: 60, borderRadius: 999, border: 'none', cursor: 'pointer',
        background: isListening
          ? 'linear-gradient(135deg, #dc2626, #ef4444)'
          : 'linear-gradient(135deg, #2563eb, #38bdf8)',
        boxShadow: isListening ? '0 0 0 6px rgba(239,68,68,0.3)' : '0 8px 24px rgba(37,99,235,0.4)',
        fontSize: 26, display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.2s'
      }}
      title='Comando singolo'
    >
      🎤
    </button>
  </div>
</div>
    </div>
<button
  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
  style={{
    position: 'fixed',
    bottom: 100,
    right: 28,
    zIndex: 2000,
    width: 44,
    height: 44,
    borderRadius: 999,
    border: 'none',
    cursor: 'pointer',
    background: 'linear-gradient(135deg, #16a34a, #22c55e)',
    color: '#fff',
    fontSize: 20,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 8px 24px rgba(34,197,94,0.4)',
  }}
  title='Torna su'
>
  ↑
</button>

{/* WIDGET FLOTTANTE POST-IT — visibile su tutte le tab, trascinabile */}
<PostItFloatingWidget
  postItFloatPos={postItFloatPos}
  postItMinimized={postItMinimized}
  postItDragging={postItDragging}
  postItNotes={postItNotes}
  nuovoPostIt={nuovoPostIt}
  setNuovoPostIt={setNuovoPostIt}
  postItEditingId={postItEditingId}
  postItEditText={postItEditText}
  setPostItEditText={setPostItEditText}
  addPostIt={addPostIt}
  togglePostIt={togglePostIt}
  deletePostIt={deletePostIt}
  startEditPostIt={startEditPostIt}
  cancelEditPostIt={cancelEditPostIt}
  saveEditPostIt={saveEditPostIt}
  startPostItDrag={startPostItDrag}
  togglePostItMinimized={togglePostItMinimized}
/>

        {activeTab === 'team' && (
          <div style={tabContent}>
            <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
              {[
                { key: 'promo', label: '🖼️ Promo' },
                { key: 'conti', label: '🔄 Conti' },
                { key: 'risultati', label: '📊 Risultati' },
                { key: 'gestione', label: '👤 Gestione collaboratori' },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setTeamSubTab(key)}
                  style={{
                    background: teamSubTab === key ? 'rgba(232,162,61,0.15)' : 'transparent',
                    border: teamSubTab === key ? '1px solid #E8A23D' : '1px solid rgba(51,65,85,0.6)',
                    color: teamSubTab === key ? '#E8A23D' : '#B0B4BA',
                    borderRadius: 8, padding: '7px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div style={panel}>
              {teamSubTab === 'promo' && <PromoScreenshotsPanel />}
              {teamSubTab === 'conti' && <ClientiMovimentazionePanel />}
              {teamSubTab === 'risultati' && <RisultatiPanel />}
              {teamSubTab === 'gestione' && <CollaboratoriManager />}
            </div>
          </div>
        )}

 
  </div>
    )
}

