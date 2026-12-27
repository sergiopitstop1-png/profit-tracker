// 28/11/2026 · PIANI DELLE RATE degli accantonamenti (li usano avvisi, "Pagato", "Oggi da fare" e l'archivio dell'anno). Logica pura.

import { dataScadenza } from './rateAccantonamenti'

export const MICHELA_SETTIMANALE = 260
// Le prime 4 chiavi sono quelle storiche di Michela. La quinta usa una chiave legacy di
// Massimiliano ora libera, così non serve alcuna migrazione di dashboard_settings.
export const MICHELA_PAGATO_KEYS = [
  'michela_r1_pagato_mese',
  'michela_r9_pagato_mese',
  'michela_r17_pagato_mese',
  'michela_r24_pagato_mese',
  'figlio_g27_pagato_mese',
]
export function lunediDelMese(periodo) {
  const [anno, mese] = periodo.split('-').map(Number)
  const giorni = []
  for (let d = 1; d <= new Date(anno, mese, 0).getDate(); d += 1) {
    if (new Date(anno, mese - 1, d).getDay() === 1) giorni.push(d)
  }
  return giorni
}
// 'dal' = primo mese in cui il servizio compare: per un servizio nuovo va SEMPRE scritto, altrimenti risultano arretrati
export const SERVIZI_TUTTI = [
  { day: 9, amount: 22, key: 'anthropic_claude_pagato_mese', label: 'giorno 9', nome: 'Anthropic / Claude' },
  { day: 9, amount: 9.99, key: 'sbostats_pagato_mese', label: 'giorno 9', nome: 'Sbostats', nota: 'abbonamento con Google Play su sergio1971able', dal: '2026-12' },
  { day: 11, amount: 22, key: 'chatgpt_openai_pagato_mese', label: 'giorno 11', nome: 'ChatGPT / OpenAI' },
  { day: 17, amount: 22, key: 'supabase_database_pagato_mese', label: 'giorno 17', nome: 'Supabase Database' },
  { day: 23, amount: 19, key: 'api_football_pagato_mese', label: 'giorno 23', nome: 'API-Football', dal: '2026-11' },
  { day: 30, amount: 22, key: 'vercel_deployment_pagato_mese', label: 'giorno 30', nome: 'Vercel Deployment' },
]

// 27/12/2026 (Sergio) — SERVIZI SOSPESI: { chiave: [{ dal: 'YYYY-MM-DD', al: 'YYYY-MM-DD' | null }] }.
// Finché un servizio è sospeso non compare (niente rate né accantonamento, neanche per quelle già scadute).
// Riattivandolo tornano solo le rate scadute PRIMA della sospensione; quelle del periodo sospeso non sono dovute.
let SOSPENSIONI = {}
export function impostaSospensioni(s) { SOSPENSIONI = s || {} }
export const servizioSospeso = (sospensioni, key) => (sospensioni?.[key] || []).some(i => !i.al)
const nonDovuta = (r, periodo) => {
  if (servizioSospeso(SOSPENSIONI, r.key)) return true
  const scadenza = dataScadenza(periodo, r.day)
  return (SOSPENSIONI[r.key] || []).some(i => scadenza >= i.dal && scadenza < i.al)
}
export const pianoServizi = (periodo) => SERVIZI_TUTTI.filter(r => !nonDovuta(r, periodo))

// Massimiliano Università: 500 € al mese il giorno 13 dal 2026-12 (09/12/2026, prima 250 €).
// I mesi precedenti restano a 250 € così le rate eventualmente non segnate "Pagato" non cambiano importo.
export const FIGLIO_G13 = 500
export const FIGLIO_G13_PRIMA = 250
export const FIGLIO_DAL = '2026-12'
export const FIGLIO_SCHEDULE = [
  { day: 13, amount: FIGLIO_G13, key: 'figlio_g13_pagato_mese', label: 'giorno 13' },
]
export const pianoFiglio = (periodo) => periodo < FIGLIO_DAL
  ? FIGLIO_SCHEDULE.map(r => ({ ...r, amount: FIGLIO_G13_PRIMA }))
  : FIGLIO_SCHEDULE

export const rateMichelaDelMese = (periodo) => lunediDelMese(periodo).map((day, i) => ({
  day,
  amount: MICHELA_SETTIMANALE,
  key: MICHELA_PAGATO_KEYS[i],
  label: `lunedì ${day}`,
}))

export const pianoPaolo = (settings) => [
  { day: 15, amount: Number(settings?.paolo_r15 ?? 1000), key: 'paolo_r15_pagato_mese', label: 'giorno 15' },
  { day: 30, amount: Number(settings?.paolo_r30 ?? 1000), key: 'paolo_r30_pagato_mese', label: 'giorno 30' },
]

// Antonello: rate trimestrali del contratto, il giorno 15
export const ANTONELLO_PERIODI = ['2026-12', '2027-03', '2027-06']
export const pianoAntonello = (settings) => (periodo) => ANTONELLO_PERIODI.includes(periodo)
  ? [{ day: 15, amount: Number(settings?.antonello_importo_trimestrale ?? 1050), key: 'antonello_pagato_trimestre', label: 'rata trimestrale' }]
  : []

// 22/12/2026 · Rateizzazione a 84 rate. Sergio paga con un mese di ritardo (rata n nel mese dopo la sua scadenza).
// Rata 1 (1.105,96 €): 500 € pagati il 22/12/2026, secondo acconto a gennaio, saldo a febbraio insieme alla rata 2.
export const RATEIZZAZIONE_KEY = 'rateizzazione_pagato_mese'
export const RATEIZZAZIONE_DAL = '2027-01'
export const RATEIZZAZIONE_TOTALE_RATE = 84
export const RATEIZZAZIONE_ACCONTO_2 = 500
const RATA_1 = 1105.96
const ACCONTO_1 = 500
// importi dal piano per le rate 2-20; dalla 21 sono fissati a 510 € (confermato da Sergio)
const IMPORTI_2_20 = [499.36, 525.79, 510.00, 510.01, 510.01, 510.01, 510.00, 510.00, 510.02, 510.04, 510.09, 510.13, 510.14, 510.17, 510.20, 510.24, 510.25, 510.25, 510.28]
export const importoRata = (n) => IMPORTI_2_20[n - 2] ?? 510
const cent = (n) => Math.round(n * 100) / 100

export function pianoRateizzazione(periodo) {
  const [y, m] = periodo.split('-').map(Number)
  const i = (y - 2027) * 12 + (m - 1)   // 0 = gennaio 2027
  // febbraio 2027 = rata 2, marzo = rata 3, ... l'ultima (84) a dicembre 2033
  const n = i + 1
  if (i < 0 || n > RATEIZZAZIONE_TOTALE_RATE) return []
  const voce = (amount, label) => [{ day: 15, amount, key: RATEIZZAZIONE_KEY, label }]
  if (i === 0) return voce(RATEIZZAZIONE_ACCONTO_2, '2° acconto rata 1')
  if (i === 1) return voce(cent(RATA_1 - ACCONTO_1 - RATEIZZAZIONE_ACCONTO_2 + importoRata(2)), 'saldo rata 1 + rata 2 di 84')
  return voce(importoRata(n), `rata ${n} di ${RATEIZZAZIONE_TOTALE_RATE}`)
}

export const inizioRata = (key) => key === 'antonello_pagato_trimestre' ? ANTONELLO_PERIODI[0]
  : key === RATEIZZAZIONE_KEY ? RATEIZZAZIONE_DAL : undefined

export function pianoRata(key, settings, { paoloSchedule } = {}) {
  if (MICHELA_PAGATO_KEYS.includes(key)) return rateMichelaDelMese
  if (key === 'antonello_pagato_trimestre') return pianoAntonello(settings)
  if (key === RATEIZZAZIONE_KEY) return pianoRateizzazione
  if (key.startsWith('figlio_')) return pianoFiglio
  if (key.startsWith('paolo_')) return paoloSchedule || pianoPaolo(settings)
  return pianoServizi
}
