import React, { useState, useRef, useEffect } from 'react'
import TradingViewChart from './TradingViewChart'
import { ListaCompatta, OggiCard } from './AspettoDashboard'   // 12/10/2026: interruttori d'aspetto
import MarketOverviewWidget from './MarketOverviewWidget'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import {
  tabContent, primaryButtonBlue, heroGrid, heroCard, heroLabel, heroValue, heroSub,
  heroMiniRow, heroMiniBox, heroMiniLabel, heroMiniValue, panel, panelHeader,
  panelTitle, panelSubtitle, input, heroSideGrid, dashboardGrid, stackList,
  rankRow, rankBadge, rankMain, miniRowTitle, miniRowSub, rankValue, tableWrap,
  table, th, tr, td, statCard, statLabel, statValue, statSub,
} from './styles'

const DASH_CHART_ASSETS = [
  { symbol: 'XAUUSD', label: 'Oro (XAU/USD)' },
  { symbol: 'BTCUSD', label: 'Bitcoin' },
  { symbol: 'ETHUSD', label: 'Ethereum' },
  { symbol: 'EURUSD', label: 'EUR/USD' },
  { symbol: 'GBPUSD', label: 'GBP/USD' },
  { symbol: 'USDJPY', label: 'USD/JPY' },
  { symbol: 'XAGUSD', label: 'Argento (XAG/USD)' },
]

// Componenti locali (autonomi, nessuna dipendenza dallo stato del padre)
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

function MarketOverviewFill({ minHeight = 360 }) {
  const boxRef = useRef(null)
  const [h, setH] = useState(minHeight)

  useEffect(() => {
    const el = boxRef.current
    if (!el || typeof ResizeObserver === 'undefined') return

    const ro = new ResizeObserver(([entry]) => {
      const nuova = Math.max(minHeight, Math.floor(entry.contentRect.height))
      setH(prev => (Math.abs(prev - nuova) > 8 ? nuova : prev))
    })

    ro.observe(el)
    return () => ro.disconnect()
  }, [minHeight])

  return (
    <div ref={boxRef} style={{
      position: 'relative',
      flex: 1,
      minHeight,
      border: '1px solid #1e293b',
      borderRadius: 12,
      overflow: 'hidden',
      background: '#020617'
    }}>
      <div style={{ position: 'absolute', inset: 0 }}>
        <MarketOverviewWidget key={h} height={h} />
      </div>
    </div>
  )
}

export default function DashboardTab({
  memoFutureNotes,
  stimeCassa,
  clienti,
  guadagnoCorrente,
  basePeriodo,
  totaleUsciteEsterne,
  guadagnoAnnuo,
  cashFlowAnnuo,
  accantonamentiTotale,
  accantonamentiAvvisiCount,
  goToAccantonamenti,
  updateDashboardSetting,
  parseEuroInput,
  meseCorrenteNum,
  risparmiSamuMassi,
  setDashboardSettings,
  totaleCassa,
  totaleBooks,
  totaleWallets,
  prelievoDelMese,
  currentMonthLabel,
  totaleSpeseProgrammateAnno,
  mediaMensileResidua,
  obiettivoMensileSpese,
  accantonamentiMensiliObiettivo,
  cassaDisponibile,
  weeklyChartData,
  weeklyProfitColor,
  topBooks,
  topWallets,
  ultimeTransazioni,
  formatDate,
  formatCurrency,
  saveWeeklySnapshot,
  royaltyAvvisi = [],
  accantonamentiScadenze = [],   // 13/11/2026: rate degli accantonamenti scadute / di oggi / entro 3 giorni, non ancora segnate Pagato
  onPagaAccantonamento = null,
  promemoriaNuoviBook = null,
  onPromemoriaNuoviBookFatto,
  onPagaRoyaltyMensile,
  chatDaSentire = [],
  recuperiOggi = [],     // 28/12/2026: tutte le operazioni di recupero di oggi
  azioniRosse = [],      // 28/10/2026: azione di Profiliamo e profilazioni mirate, con Apri / Salta
  onApriChat,
  onEliminaMemo = null,  // 09/11/2026: tastino per cancellare dal pannello rosso le memo che arrivano dalla pagina Memo
  aspetto = {},          // 12/10/2026: vedi AspettoDashboard.jsx (tutto spento = com'era)
  striscePrima = null,   // strisce urgenti: avviso mail, diretta
  strisceOggi = null,    // strisce della scheda "Oggi": quote, Lucy Trading, promo, mirate
  onPreparaOggi = null,  // 14/10/2026: il tastino "Oggi da fare" fa partire "Prepara bet" se non è già stato fatto oggi
}) {
  const [dashChartSymbol, setDashChartSymbol] = useState('XAUUSD')

  return (
    <div style={tabContent}>

      {/* 07/10/2026: la card Lucy è stata tolta; l'avviso è la striscia in cima (LucyAvvisoMail) */}
      {/* 12/10/2026: in alto SEMPRE diretta/avviso mail e avvisi scadenze · poi numeri e scheda Oggi (numeriSu); com'era = scheda Oggi (strisce) prima di tutto */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ order: 1 }}>{striscePrima}</div>
      {/* 13/10/2026: con "scheda Oggi" acceso, le strisce stanno nel popup aperto dal bottone accanto a Salva Periodo */}
      {!aspetto.oggiUnico && <div style={{ order: aspetto.numeriSu ? 4 : 0 }}>{strisceOggi}</div>}
      <div style={{ order: 2 }}>
      {(() => {
        const oggi = new Date()
        const annoCorrente = oggi.getFullYear()
        const meseCorrente = oggi.getMonth() + 1

        const scadenzeMemo = memoFutureNotes
          .filter(row => {
            if (!row.data_reale) return false
            const diff = Math.ceil((new Date(row.data_reale + 'T00:00:00') - oggi) / (1000 * 60 * 60 * 24))
            return diff <= 7
          })
          .map(row => {
            const diff = Math.ceil((new Date(row.data_reale + 'T00:00:00') - oggi) / (1000 * 60 * 60 * 24))
            return { descrizione: row.descrizione, diff, tipo: 'memo', memoId: row.id }
          })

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
            const dataReale = `${annoCorrente}-${String(meseCorrente).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`
            const diff = Math.ceil((new Date(dataReale + 'T00:00:00') - oggi) / (1000 * 60 * 60 * 24))
            return { descrizione: row.voce || 'Spesa contabilità', diff, tipo: 'contabilita' }
          })
          .filter(r => r.diff <= 7)

        const scadenzeSim = clienti
          .filter(c => c.sim_giorno_scadenza)
          .map(c => {
            const oggiNorm = new Date(oggi)
            oggiNorm.setHours(0, 0, 0, 0)

            let dataScad = new Date(
              oggiNorm.getFullYear(),
              oggiNorm.getMonth(),
              c.sim_giorno_scadenza
            )

            if (dataScad < oggiNorm) {
              dataScad = new Date(
                oggiNorm.getFullYear(),
                oggiNorm.getMonth() + 1,
                c.sim_giorno_scadenza
              )
            }

            const diff = Math.round(
              (dataScad - oggiNorm) /
              (1000 * 60 * 60 * 24)
            )

            const meseScadKey =
              `${dataScad.getFullYear()}-${String(dataScad.getMonth() + 1).padStart(2, '0')}`

            const rinnovato =
              c.sim_rinnovato &&
              c.sim_rinnovato_mese === meseScadKey

            return {
              descrizione: `SIM ${c.nome} (${c.sim_operatore || ''})`,
              diff,
              tipo: 'sim',
              rinnovato
            }
          })
          .filter(r => r.diff <= 2 && !r.rinnovato)

        const tutte = [
          ...scadenzeMemo,
          ...scadenzeContabilita,
          ...scadenzeSim
        ].sort((a, b) => a.diff - b.diff)

        const royaltyMensili = royaltyAvvisi || []

        if (
          tutte.length === 0 &&
          royaltyMensili.length === 0 &&
          !promemoriaNuoviBook &&
          !(chatDaSentire || []).length &&
          !(recuperiOggi || []).length &&
          !(azioniRosse || []).length &&
          !(accantonamentiScadenze || []).length
        ) return null

        const righe = tutte.map(item => {
          const tag =
            item.tipo === 'contabilita'
              ? '[CTB] '
              : item.tipo === 'sim'
              ? '[SIM] '
              : ''

          if (item.diff < 0) {
            return {
              testo: `⛔ ${tag}${item.descrizione.toUpperCase()} — SCADUTO, PROVVEDERE`,
              scaduta: true,
              memoId: item.memoId
            }
          }

          if (item.diff === 0) {
            return {
              testo: `🔴 ${tag}${item.descrizione.toUpperCase()} — SCADE OGGI`,
              scaduta: false,
              memoId: item.memoId
            }
          }

          return {
            testo: `⚠️ ${tag}${item.descrizione.toUpperCase()} — mancano ${item.diff} giorni`,
            scaduta: false,
            memoId: item.memoId
          }
        })

        return (
          <div style={{
            background: '#1e0a0a',
            border: '2px solid #ef4444',
            borderRadius: 12,
            padding: aspetto.rossoCompatto ? '8px 16px' : '14px 20px',
            marginBottom: aspetto.rossoCompatto ? 10 : 16,
            animation: 'blinkBorder 1s step-start infinite',
            fontWeight: 700,
            fontSize: aspetto.rossoCompatto ? 13 : 14,
            lineHeight: aspetto.rossoCompatto ? 1.65 : 2
          }}>

            <div style={{
              color: '#fca5a5',
              marginBottom: 4
            }}>
              🔔 AVVISI SCADENZE
            </div>

            <ListaCompatta max={aspetto.rossoCompatto ? 3 : 0}>

            {righe.map((r, i) => (
              <div
                key={i}
                style={{
                  color: r.scaduta
                    ? '#ff4444'
                    : '#fca5a5',
                  ...(r.memoId != null && onEliminaMemo
                    ? { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }
                    : {})
                }}
              >
                {r.memoId != null && onEliminaMemo ? <span>{r.testo}</span> : r.testo}
                {/* 09/11/2026: solo le memo della pagina Memo (non contabilità né SIM); la conferma la chiede onEliminaMemo */}
                {r.memoId != null && onEliminaMemo && (
                  <button
                    onClick={() => onEliminaMemo(r.memoId)}
                    title="Elimina questa memo"
                    style={{
                      padding: '2px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(239,68,68,0.6)',
                      background: 'rgba(239,68,68,0.15)',
                      color: '#fca5a5',
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: 'pointer',
                      lineHeight: 1.6
                    }}
                  >
                    🗑 Elimina
                  </button>
                )}
              </div>
            ))}

            {/* 01/10/2026 — CHAT DA SENTIRE (assistenza e recupero conti): restano qui finché non annoti l'esito
                03/10/2026 — e le cose con SCADENZA nella nota a 3 giorni o meno (⏰ [SCADENZA]) */}
            {(chatDaSentire || []).map(ch => (
              <div
                key={'chat-' + ch.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                  color: ch.ritardo > 0 ? '#ff4444' : '#f9a8d4'
                }}
              >
                <span>
                  {ch.etichetta || '📞 [CHAT]'} {(ch.chi || '').toUpperCase()} — {ch.titolo}
                  {ch.testoData ? ` — ${ch.testoData}` : ch.ritardo > 0 ? ` — IN RITARDO DI ${ch.ritardo} GIORN${ch.ritardo === 1 ? 'O' : 'I'}` : ' — DA FARE OGGI'}
                </span>
                {onApriChat && (
                  <button
                    onClick={onApriChat}
                    style={{
                      padding: '2px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(244,114,182,0.6)',
                      background: 'rgba(244,114,182,0.15)',
                      color: '#f9a8d4',
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: 'pointer',
                      lineHeight: 1.6
                    }}
                  >
                    {String(ch.id).startsWith('sc-') ? '👉 Vai all\'avviso' : '📝 Annota esito'}
                  </button>
                )}
              </div>
            ))}

            {/* 02/01/2027 (Sergio): recuperi in GIALLO pieno, perché quelli dell'1/1 sono passati inosservati */}
            {(recuperiOggi || []).map(r => (
              <div key={'rec-' + r.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', background: '#facc15', color: '#111827', fontWeight: 900, borderRadius: 8, borderLeft: `8px solid ${r.ritardo > 0 ? '#dc2626' : '#ea580c'}`, padding: '3px 10px', margin: '4px 0' }}>
                <span>🔧 [RECUPERO] {r.chi.toUpperCase()} — {r.titolo}{r.ritardo > 0 ? <span style={{ background: '#dc2626', color: '#fff', borderRadius: 6, padding: '1px 8px', marginLeft: 8 }}>IN RITARDO DI {r.ritardo} GIORN{r.ritardo === 1 ? 'O' : 'I'}</span> : ' — DA FARE OGGI'}</span>
                <button onClick={r.fatto || r.apri} style={{ padding: '2px 10px', borderRadius: 8, border: '1px solid #111827', background: r.fatto ? '#15803d' : '#111827', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer', lineHeight: 1.6 }}>
                  {r.fatto ? '✅ Fatto' : r.etichettaApri}
                </button>
              </div>
            ))}

            {(azioniRosse || []).map(az => (
              <div key={az.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', color: az.colore || '#c4b5fd' }}>
                <span>{az.testo}</span>
                <button onClick={az.apri} style={{ padding: '2px 10px', borderRadius: 8, border: '1px solid rgba(196,181,253,0.6)', background: 'rgba(196,181,253,0.15)', color: '#ddd6fe', fontWeight: 800, fontSize: 12, cursor: 'pointer', lineHeight: 1.6 }}>👉 Apri</button>
                {az.salta && <button onClick={az.salta} title="Oggi non lo faccio: non me lo riproporre" style={{ padding: '2px 10px', borderRadius: 8, border: '1px solid rgba(148,163,184,0.5)', background: 'transparent', color: '#cbd5e1', fontWeight: 800, fontSize: 12, cursor: 'pointer', lineHeight: 1.6 }}>⏭ Salta</button>}
              </div>
            ))}

            {promemoriaNuoviBook && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
                color: '#38bdf8'
              }}>
                <span>
                  🧭 [PROFILAZIONE] Sono passati {promemoriaNuoviBook.giorni} giorni:
                  vuoi inserire altri book in profilazione? (le schede Profiliamo ci sono)
                </span>

                {onPromemoriaNuoviBookFatto && (
                  <button
                    onClick={onPromemoriaNuoviBookFatto}
                    style={{
                      padding: '2px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(56,189,248,0.6)',
                      background: 'rgba(56,189,248,0.15)',
                      color: '#38bdf8',
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: 'pointer',
                      lineHeight: 1.6
                    }}
                  >
                    ✓ Visto · ricordamelo tra 60 giorni
                  </button>
                )}
              </div>
            )}

            {royaltyMensili.map(m => (
              <div
                key={'roy-' + m.cliente_id + '-' + m.periodo}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                  color:
                    m.inRitardo
                      ? '#ff4444'
                      : m.giorniRitardo < 0
                      ? '#fca5a5'
                      : '#fbbf24'
                }}
              >
                <span>
                  {m.inRitardo
                    ? '⛔'
                    : m.giorniRitardo < 0
                    ? '⚠️'
                    : '💶'}{' '}
                  [ROYALTY] {(m.nome || '').toUpperCase()} — {formatCurrency(m.importo)} ({m.etichetta || m.periodo})
                  {m.inRitardo
                    ? ` — IN RITARDO DI ${m.giorniRitardo} GIORNI`
                    : m.giorniRitardo < 0
                    ? ` — mancano ${-m.giorniRitardo} giorn${m.giorniRitardo === -1 ? 'o' : 'i'}`
                    : m.giorniRitardo === 0
                    ? ' — DA PAGARE OGGI'
                    : ` — da pagare da ${m.giorniRitardo} giorn${m.giorniRitardo === 1 ? 'o' : 'i'}`}
                </span>

                {onPagaRoyaltyMensile && (
                  <button
                    onClick={() => onPagaRoyaltyMensile(m)}
                    style={{
                      padding: '2px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(34,197,94,0.6)',
                      background: 'rgba(34,197,94,0.15)',
                      color: '#22c55e',
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: 'pointer',
                      lineHeight: 1.6
                    }}
                  >
                    ✅ Pagato
                  </button>
                )}
              </div>
            ))}

            {/* 13/11/2026 — ACCANTONAMENTI in scadenza (Massimiliano, Michela, Paolo, servizi, Antonello): restano qui finché non li segni Pagato */}
            {(accantonamentiScadenze || []).map(a => {
              const pag = (n) => `${n} giorn${n === 1 ? 'o' : 'i'}`
              return (
                <div
                  key={'acc-' + a.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                    color: a.diff < 0 ? '#ff4444' : a.diff === 0 ? '#fbbf24' : '#fca5a5'
                  }}
                >
                  <span>
                    {a.diff < 0 ? '⛔' : a.diff === 0 ? '🔴' : '⚠️'} [ACCANTONAMENTO] {String(a.chi || '').toUpperCase()} — {formatCurrency(a.importo)} ({a.etichetta})
                    {a.diff < 0
                      ? ` — IN RITARDO DI ${pag(-a.diff).toUpperCase()}`
                      : a.diff === 0
                      ? ' — DA PAGARE OGGI'
                      : ` — mancano ${pag(a.diff)}`}
                  </span>

                  {onPagaAccantonamento && a.pagabile && (
                    <button
                      onClick={() => {
                        if (window.confirm(`Segno come pagato: ${a.chi} — ${formatCurrency(a.importo)} (${a.etichetta})?`)) onPagaAccantonamento(a.key)
                      }}
                      style={{
                        padding: '2px 10px',
                        borderRadius: 8,
                        border: '1px solid rgba(34,197,94,0.6)',
                        background: 'rgba(34,197,94,0.15)',
                        color: '#22c55e',
                        fontWeight: 800,
                        fontSize: 12,
                        cursor: 'pointer',
                        lineHeight: 1.6
                      }}
                    >
                      ✅ Pagato
                    </button>
                  )}

                  {goToAccantonamenti && (
                    <button
                      onClick={goToAccantonamenti}
                      style={{
                        padding: '2px 10px',
                        borderRadius: 8,
                        border: '1px solid rgba(252,165,165,0.6)',
                        background: 'rgba(252,165,165,0.12)',
                        color: '#fca5a5',
                        fontWeight: 800,
                        fontSize: 12,
                        cursor: 'pointer',
                        lineHeight: 1.6
                      }}
                    >
                      👉 Accantonamenti
                    </button>
                  )}
                </div>
              )
            })}
            </ListaCompatta>
          </div>
        )
      })()}
      </div>

      <div style={{ order: 3 }}>
      <div style={{ marginBottom: '15px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <button
          style={primaryButtonBlue}
          onClick={saveWeeklySnapshot}
        >
          Salva Periodo
        </button>
        <OggiCard attiva={!!aspetto.oggiUnico} onApri={onPreparaOggi}>{strisceOggi}</OggiCard>
      </div>

      <div style={heroGrid}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 16
        }}>

          <div style={heroCard}>
            <div style={heroLabel}>
              Panoramica mese
            </div>

            <div style={heroValue}>
              {formatCurrency(guadagnoCorrente)}
            </div>

            <div style={{
              ...heroSub,
              fontSize: 26,
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}>
              <span style={{ fontSize: 30 }}>💰</span>
              <span>PROFITTO</span>
            </div>

            <div style={heroMiniRow}>
              <div style={heroMiniBox}>
                <div style={heroMiniLabel}>
                  Cassa di partenza
                </div>
                <div style={heroMiniValue}>
                  {formatCurrency(basePeriodo)}
                </div>
              </div>

              <div style={heroMiniBox}>
                <div style={heroMiniLabel}>
                  Spese
                </div>
                <div style={heroMiniValue}>
                  {formatCurrency(totaleUsciteEsterne)}
                </div>
              </div>
            </div>
          </div>

          <div style={{
            background:
              'linear-gradient(135deg, rgba(56,189,248,0.07), rgba(34,197,94,0.06), rgba(15,23,42,0.96))',
            border:
              '1px solid rgba(56,189,248,0.18)',
            borderRadius: 22,
            padding: '20px 24px',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 16
          }}>

            <div>
              <div style={{
                fontSize: 11,
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: 1,
                color: '#7dd3fc',
                marginBottom: 8
              }}>
                Guadagno Anno {new Date().getFullYear()}
              </div>

              <div style={{
                fontSize: 28,
                fontWeight: 900,
                color: '#f8fafc',
                lineHeight: 1
              }}>
                {formatCurrency(guadagnoAnnuo)}
              </div>

              <div style={{
                fontSize: 12,
                color: '#94a3b8',
                marginTop: 6
              }}>
                Somma profitti periodi chiusi
              </div>
            </div>

            <div>
              <div style={{
                fontSize: 11,
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: 1,
                color:
                  cashFlowAnnuo >= 0
                    ? '#4ade80'
                    : '#f87171',
                marginBottom: 8
              }}>
                Cash Flow Anno {new Date().getFullYear()}
              </div>

              <div style={{
                fontSize: 28,
                fontWeight: 900,
                color:
                  cashFlowAnnuo >= 0
                    ? '#4ade80'
                    : '#f87171',
                lineHeight: 1
              }}>
                {formatCurrency(cashFlowAnnuo)}
              </div>

              <div style={{
                fontSize: 12,
                color: '#94a3b8',
                marginTop: 6
              }}>
                Variazione netta cassa
              </div>
            </div>
          </div>

          <div style={{ marginTop: 20 }}>
            <div style={{
              fontSize: 14,
              color: '#94a3b8',
              marginBottom: 10,
              letterSpacing: '1px'
            }}>
              ACCESSO RAPIDO
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 12
            }}>
              {[
                { name: 'A.d.P.', url: 'https://accademiadelprofitto.com/matcher/#/matcher' },
                { name: 'Bet365', url: 'https://bet365.it/#/HO/' },
                { name: 'Sisal', url: 'https://www.sisal.it' },
                { name: 'Eurobet', url: 'https://www.eurobet.it/it/' },
                { name: 'Snai', url: 'https://www.snai.it/home' },
                { name: 'Lottomatica', url: 'https://www.lottomatica.it' },
                { name: 'Planetwin365', url: 'https://www.planetwin365.it/scommesse/sport/' },
                { name: 'PokerStars', url: 'https://www.pokerstars.it' },
                { name: 'DaznBet', url: 'https://www.daznbet.it' },
                { name: 'Eplay24', url: 'https://www.eplay24.it' },
                { name: 'NetBet', url: 'https://www.netbet.it' },
                { name: 'QuiGioco', url: 'https://www.quigioco.it' },
                { name: 'Tradingview', url: 'https://it.tradingview.com/chart/QfJdmqCy/?symbol=OANDA%3AXAUUSD' },
                { name: 'Broker Ultima', url: 'https://myaccount.ultimamarkets.com/login' },
                { name: 'Dutching', url: 'https://www.giochinazionali.com/scommesse-online/scommesse-sicure-calcolatore/' }
              ].map((item, i) => (
                <div
                  key={i}
                  onClick={() =>
                    window.open(item.url, '_blank')
                  }
                  style={{
                    background: '#020617',
                    border: '1px solid #1e293b',
                    borderRadius: 12,
                    padding: '12px 10px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: '0.2s',
                    fontWeight: 600,
                    color: '#e2e8f0'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.border =
                      '1px solid #38bdf8'
                    e.currentTarget.style.transform =
                      'translateY(-2px)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.border =
                      '1px solid #1e293b'
                    e.currentTarget.style.transform =
                      'translateY(0px)'
                  }}
                >
                  {item.name}
                </div>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 20 }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
              flexWrap: 'wrap',
              gap: 8
            }}>
              <div style={{
                fontSize: 14,
                color: '#94a3b8',
                letterSpacing: '1px'
              }}>
                GRAFICO MERCATI
              </div>

              <select
                value={dashChartSymbol}
                onChange={(e) =>
                  setDashChartSymbol(e.target.value)
                }
                style={{
                  background: '#020617',
                  border: '1px solid #1e293b',
                  borderRadius: 8,
                  color: '#e2e8f0',
                  fontSize: 12,
                  padding: '6px 8px'
                }}
              >
                {DASH_CHART_ASSETS.map(a => (
                  <option
                    key={a.symbol}
                    value={a.symbol}
                  >
                    {a.label}
                  </option>
                ))}
              </select>
            </div>

            <div style={{
              border: '1px solid #1e293b',
              borderRadius: 12,
              overflow: 'hidden',
              background: '#020617'
            }}>
              <TradingViewChart
                symbol={dashChartSymbol}
                height={560}
                showEma={false}
              />
            </div>
          </div>
        </div>

        <div style={{
          ...heroSideGrid,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          alignSelf: 'stretch'
        }}>

          <StatCard
            label='Cassa disponibile'
            value={formatCurrency(cassaDisponibile)}
            sub='Cassa attuale - prelievo - accantonamenti (royalty, risparmi Samu e Massi, ecc.)'
            accent='#22c55e'
          />

          <StatCard
            label='Cassa attuale'
            value={formatCurrency(totaleCassa)}
            sub={`Books ${formatCurrency(totaleBooks)} · Wallets ${formatCurrency(totaleWallets)}`}
            accent='#f59e0b'
          />

          <div
            style={{
              ...panel,
              ...(accantonamentiAvvisiCount > 0
                ? {
                    border:
                      '1px solid rgba(239,68,68,0.4)'
                  }
                : {}),
              cursor: 'pointer'
            }}
            onClick={goToAccantonamenti}
          >
            <div style={panelHeader}>
              <div>
                <h2 style={panelTitle}>
                  Accantonamenti
                </h2>

                <p style={panelSubtitle}>
                  Royalty, risparmi Samu e Massi, club,
                  stipendi, Michela — clicca per il dettaglio
                </p>
              </div>

              {accantonamentiAvvisiCount > 0 && (
                <div style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: '#fca5a5',
                  background:
                    'rgba(239,68,68,0.15)',
                  border:
                    '1px solid rgba(239,68,68,0.4)',
                  borderRadius: 999,
                  padding: '3px 9px'
                }}>
                  {accantonamentiAvvisiCount} da pagare
                </div>
              )}
            </div>

            <div style={{
              fontSize: 26,
              fontWeight: 800,
              color: '#f8fafc'
            }}>
              {formatCurrency(accantonamentiTotale)}
            </div>

            <div style={{
              fontSize: 12,
              color: '#94a3b8',
              marginTop: 6
            }}>
              totale accantonato/da accantonare questo mese
            </div>
          </div>

          <StatCard
            label='Prelievo del mese'
            value={formatCurrency(prelievoDelMese)}
            sub={`Letto da Stime di Cassa · ${currentMonthLabel()}`}
            accent='#ef4444'
          />

          <StatCard
            label='Spese programmate anno'
            value={formatCurrency(totaleSpeseProgrammateAnno)}
            sub={`Tutte le voci "previsto" del ${new Date().getFullYear()}`}
            accent='#f97316'
          />

          <StatCard
            label='Obiettivo mensile (spese + accantonamenti)'
            value={formatCurrency(obiettivoMensileSpese ?? mediaMensileResidua)}
            sub={`Spese programmate ${formatCurrency(mediaMensileResidua)} (su ${12 - meseCorrenteNum + 1} mesi rimanenti) + accantonamenti mensili ${formatCurrency(accantonamentiMensiliObiettivo || 0)} · obiettivo minimo`}
            accent='#a855f7'
          />

          <div style={{
            ...panel,
            flex: 1,
            display: 'flex',
            flexDirection: 'column'
          }}>
            <div style={panelHeader}>
              <div>
                <h2 style={panelTitle}>
                  Indici di borsa
                </h2>

                <p style={panelSubtitle}>
                  Aggiornamento in tempo reale
                </p>
              </div>
            </div>

            <MarketOverviewFill minHeight={360} />
          </div>
        </div>
      </div>
      </div>
      </div>

      <div style={dashboardGrid}>

        <div style={panel}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>
                Andamento Profitti - Cassa
              </h2>

              <p style={panelSubtitle}>
                Profitto nel tempo
              </p>
            </div>
          </div>

          <div style={{
            width: '100%',
            height: 260,
            marginTop: '10px'
          }}>
            <ResponsiveContainer>
              <LineChart data={weeklyChartData}>
                <XAxis
                  dataKey="name"
                  stroke="#94a3b8"
                />

                <YAxis stroke="#94a3b8" />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#020617',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    color: '#e2e8f0'
                  }}
                />

                <Line
                  type="monotone"
                  dataKey="profit"
                  stroke={weeklyProfitColor}
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />

                <Line
                  type="monotone"
                  dataKey="totalCash"
                  stroke="#38bdf8"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div style={panel}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>
                Top books
              </h2>
              <p style={panelSubtitle}>
                I book più carichi adesso
              </p>
            </div>
          </div>

          <div style={stackList}>
            {topBooks.map((book, index) => (
              <div key={book.id} style={rankRow}>
                <div style={rankBadge}>
                  {index + 1}
                </div>

                <div style={rankMain}>
                  <div style={miniRowTitle}>
                    {book.nome}
                  </div>
                  <div style={miniRowSub}>
                    {book.intestatario || '-'}
                  </div>
                </div>

                <div style={rankValue}>
                  {formatCurrency(book.saldo)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={panel}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>
                Top wallets
              </h2>

              <p style={panelSubtitle}>
                I wallet più carichi adesso
              </p>
            </div>
          </div>

          <div style={stackList}>
            {topWallets.map((wallet, index) => (
              <div key={wallet.id} style={rankRow}>
                <div style={rankBadge}>
                  {index + 1}
                </div>

                <div style={rankMain}>
                  <div style={miniRowTitle}>
                    {wallet.nome}
                  </div>

                  <div style={miniRowSub}>
                    {wallet.intestatario || '-'}
                  </div>
                </div>

                <div style={rankValue}>
                  {formatCurrency(wallet.saldo)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={panel}>
        <div style={panelHeader}>
          <div>
            <h2 style={panelTitle}>
              Ultime transazioni
            </h2>

            <p style={panelSubtitle}>
              La dashboard adesso ha un po' più di anima
            </p>
          </div>
        </div>

        <div style={tableWrap}>
          <table style={table}>
            <thead>
              <tr>
                <th style={th}>Data</th>
                <th style={th}>Tipo</th>
                <th style={th}>Importo</th>
                <th style={th}>Riferimento</th>
              </tr>
            </thead>

            <tbody>
              {ultimeTransazioni.map((tx) => (
                <tr key={tx.id} style={tr}>
                  <td style={td}>
                    {formatDate(tx.data)}
                  </td>

                  <td style={td}>
                    <span style={badge(tx.tipo)}>
                      {tx.tipo || '-'}
                    </span>
                  </td>

                  <td style={td}>
                    {formatCurrency(tx.importo)}
                  </td>

                  <td style={td}>
                    {tx.riferimento || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  )
}
