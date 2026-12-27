import React from 'react'
import {
  tabContent, panel, panelHeader, panelTitle, panelSubtitle, input,
} from './styles'

const grid2 = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
  gap: 16,
}

function BigValue({ children }) {
  return <div style={{ fontSize: 26, fontWeight: 800, color: '#f8fafc' }}>{children}</div>
}

function SubNote({ children }) {
  return <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 6 }}>{children}</div>
}

// Riga di avviso "da pagare" con pulsante per segnare fatto, usata da Figlio/Paolo/Michela.
function AvvisiRate({ label, rate, onPagato }) {
  if (!rate || rate.length === 0) return null
  return (
    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
      {rate.map((rata) => (
        <div key={rata.id} style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.35)',
          borderRadius: 8, padding: '6px 10px',
        }}>
          <span style={{ fontSize: 12, color: '#fca5a5', fontWeight: 700 }}>
            ⚠️ PAGARE {label.toUpperCase()} · {formatCurrencyFallback(rata.amount)} ({rata.label})
          </span>
          {rata.pagabile && <button
            onClick={() => onPagato(rata.key)}
            style={{
              fontSize: 11, fontWeight: 700, color: '#4ade80', background: 'rgba(34,197,94,0.12)',
              border: '1px solid rgba(74,222,128,0.4)', borderRadius: 6, padding: '3px 8px', cursor: 'pointer',
            }}
          >
            ✓ Pagato
          </button>}
        </div>
      ))}
    </div>
  )
}

// Fallback minimale usato solo dentro AvvisiRate se per qualche motivo formatCurrency non arriva come prop.
function formatCurrencyFallback(n) {
  return Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
}

// Riga compatta di importi modificabili (es. "g.1: [325] €  g.9: [325] €  ...").
function RateEditor({ rate, updateDashboardSetting }) {
  return (
    <div style={{ fontSize: 11, color: '#4b5568', marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
      {rate.map((r) => (
        <div key={r.key} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span>{r.label}:</span>
          <input
            defaultValue={Number(r.value || 0)}
            onBlur={(e) => {
              const num = Number(String(e.target.value).replace(',', '.'))
              if (!Number.isNaN(num) && num >= 0) {
                updateDashboardSetting(r.settingKey, String(num))
              } else {
                e.target.value = Number(r.value || 0)
              }
            }}
            onKeyDown={(ev) => { if (ev.key === 'Enter') ev.target.blur() }}
            style={{
              width: 50, background: 'transparent', border: 'none', borderBottom: '1px dashed #334155',
              color: '#6b7490', fontSize: 11, padding: '0 2px', outline: 'none',
            }}
          />
          <span>€</span>
        </div>
      ))}
    </div>
  )
}

export default function AccantonamentiTab({
  formatCurrency,
  updateDashboardSetting,
  toggleAccantonamentoPagato,
  togglePaoloAttivo,
  meseCorrenteNum,

  accantonamentoRoyalty,
  mediaMensileRoyalty,
  royaltyTotale2026,   // maturato totale ad oggi (nome storico)
  royaltyPagato2026,   // royalty + anticipi pagati (nome storico)
  royaltyMensiliDaPagare = [],
  royaltyBenvenutiDaPagare = [],
  onPagaRoyalty,
  goToClienti,
  risparmiSlot,   // card Risparmi Samu e Massi (RisparmiPanel.jsx), passata già pronta dal client

  accantonamentoClub,
  mediaMensileClub,
  meseCicloClub,
  rinnovoClubAnnuo,

  accantonamentoFiglio,
  totaleMensileFiglio,
  residuoMensileFiglio,
  giornoFiglio,
  figlioG13,
  rateFiglioDaPagare,

  paoloAttivo,
  accantonamentoPaolo,
  residuoPaolo,
  totaleMensilePaolo,
  paoloR15, paoloR30,
  ratePaoloDaPagare,

  accantonamentoMichela,
  totaleMensileMichela,
  residuoMensileMichela,
  michelaSettimanale,
  lunediMichela = [],
  rateMichelaDaPagare,

  accantonamentoServizi,
  totaleMensileServizi,
  serviziSchedule = [],
  rateServiziDaPagare,
  serviziSospesi = [],
  onSospendiServizio,

  accantonamentoAntonello,
  meseCicloAntonello,
  antonelloImporto,
  antonelloDaPagare,
  antonelloTrimestrePagato,

  accantonamentoRateizzazione,
  rateizzazioneMese,
  rateizzazioneDaPagare,

  accantonamentiTotale,
}) {
  const fmt = formatCurrency || formatCurrencyFallback

  return (
    <div style={tabContent}>
      <div style={{ marginBottom: 18 }}>
        <h1 style={{ color: '#f8fafc', fontSize: 22, fontWeight: 900, marginBottom: 4 }}>Accantonamenti</h1>
        <p style={{ color: '#94a3b8', fontSize: 13 }}>
          Royalty, rinnovo club, Massimiliano Università, Paolo, Michela, servizi software, rateizzazione e risparmi di Samu e Massi — {fmt(accantonamentiTotale)} accantonati/da accantonare in totale.
        </p>
      </div>

      <div style={grid2}>

        {/* ROYALTY — dati dalla tab Clienti (royalty_accordi / royalty_pagamenti) */}
        <div style={panel}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Royalty</h2>
              <p style={panelSubtitle}>
                Somma dei saldi dei clienti · accordi e pagamenti nella{' '}
                {goToClienti
                  ? <span onClick={goToClienti} style={{ color: '#38bdf8', cursor: 'pointer', fontWeight: 700 }}>tab Clienti →</span>
                  : 'tab Clienti'}
              </p>
            </div>
          </div>
          <BigValue>{fmt(accantonamentoRoyalty)}</BigValue>
          <SubNote>
            matura {fmt(mediaMensileRoyalty)} al mese · maturato {fmt(royaltyTotale2026)} · pagato {fmt(royaltyPagato2026)}
          </SubNote>
          {[...royaltyMensiliDaPagare.map(m => ({ ...m, etichetta: m.etichetta || m.periodo })), ...royaltyBenvenutiDaPagare.map(b => ({ ...b, etichetta: 'benvenuto' }))].length > 0 && (
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[...royaltyMensiliDaPagare.map(m => ({ ...m, etichetta: m.etichetta || m.periodo })), ...royaltyBenvenutiDaPagare.map(b => ({ ...b, etichetta: 'benvenuto' }))].map((m) => (
                <div key={m.cliente_id + '-' + m.periodo} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                  background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.35)',
                  borderRadius: 8, padding: '6px 10px',
                }}>
                  <span style={{ fontSize: 12, color: '#fca5a5', fontWeight: 700 }}>
                    ⚠️ PAGARE {(m.nome || '').toUpperCase()} · {fmt(m.importo)} ({m.etichetta}){m.inRitardo ? ' · IN RITARDO' : m.giorniRitardo < 0 ? ` · tra ${-m.giorniRitardo} gg` : ''}
                  </span>
                  {onPagaRoyalty && (
                    <button
                      onClick={() => onPagaRoyalty(m)}
                      style={{
                        fontSize: 11, fontWeight: 700, color: '#4ade80', background: 'rgba(34,197,94,0.12)',
                        border: '1px solid rgba(74,222,128,0.4)', borderRadius: 6, padding: '3px 8px', cursor: 'pointer',
                      }}
                    >
                      ✓ Pagato
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* CLUB */}
        <div style={panel}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Rinnovo club</h2>
              <p style={panelSubtitle}>Scade 30/9 · ciclo ottobre → settembre</p>
            </div>
          </div>
          <BigValue>{fmt(accantonamentoClub)}</BigValue>
          <SubNote>
            {fmt(mediaMensileClub)} × {meseCicloClub} mesi
          </SubNote>
          <div style={{ fontSize: 11, color: '#4b5568', marginTop: 10, display: 'flex', alignItems: 'center', gap: 4 }}>
            <span>Costo rinnovo annuo:</span>
            <input
              defaultValue={Number(rinnovoClubAnnuo || 3500)}
              onBlur={(e) => {
                const num = Number(String(e.target.value).replace(',', '.'))
                if (!Number.isNaN(num) && num > 0) {
                  updateDashboardSetting('rinnovo_club_annuo', String(num))
                } else {
                  e.target.value = Number(rinnovoClubAnnuo || 3500)
                }
              }}
              onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur() }}
              style={{
                width: 60, background: 'transparent', border: 'none', borderBottom: '1px dashed #334155',
                color: '#6b7490', fontSize: 11, padding: '0 2px', outline: 'none',
              }}
            />
            <span>€/anno</span>
          </div>
        </div>

        {/* FIGLIO */}
        <div style={panel}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Massimiliano Università</h2>
              <p style={panelSubtitle}>500 € al mese · scadenza giorno 13</p>
            </div>
          </div>
          <BigValue>{fmt(residuoMensileFiglio)}</BigValue>
          <SubNote>rata mensile {fmt(figlioG13)} · avviso dal giorno 13 finché non viene segnata pagata</SubNote>
          <AvvisiRate label="Massimiliano Università" rate={rateFiglioDaPagare} onPagato={toggleAccantonamentoPagato} />
        </div>

        {/* PAOLO */}
        <div style={{ ...panel, opacity: paoloAttivo ? 1 : 0.6 }}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Paolo (collaboratore)</h2>
              <p style={panelSubtitle}>Bisettimanale · giorni 15 e 30</p>
            </div>
            <button
              onClick={togglePaoloAttivo}
              style={{
                fontSize: 11, fontWeight: 800, borderRadius: 999, padding: '4px 10px', cursor: 'pointer',
                color: paoloAttivo ? '#4ade80' : '#94a3b8',
                background: paoloAttivo ? 'rgba(34,197,94,0.12)' : 'rgba(148,163,184,0.12)',
                border: `1px solid ${paoloAttivo ? 'rgba(74,222,128,0.4)' : 'rgba(148,163,184,0.35)'}`,
              }}
            >
              {paoloAttivo ? '● ATTIVO' : '○ NON ATTIVO'}
            </button>
          </div>
          {paoloAttivo ? (
            <>
              <BigValue>{fmt(residuoPaolo)}</BigValue>
              <SubNote>ancora da pagare questo mese (su {fmt(totaleMensilePaolo)})</SubNote>
              <AvvisiRate label="Paolo" rate={ratePaoloDaPagare} onPagato={toggleAccantonamentoPagato} />
            </>
          ) : (
            <SubNote>Non ancora operativo — attivalo quando inizia a lavorare, l'accantonamento partirà da quel momento.</SubNote>
          )}
          <RateEditor
            updateDashboardSetting={updateDashboardSetting}
            rate={[
              { key: 'p15', settingKey: 'paolo_r15', label: 'g.15', value: paoloR15 },
              { key: 'p30', settingKey: 'paolo_r30', label: 'g.30', value: paoloR30 },
            ]}
          />
        </div>

        {/* MICHELA */}
        <div style={panel}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Michela (spese di casa)</h2>
              <p style={panelSubtitle}>260 € ogni lunedì · calcolo automatico sul calendario del mese</p>
            </div>
          </div>
          <BigValue>{fmt(residuoMensileMichela)}</BigValue>
          <SubNote>
            {lunediMichela.length} lunedì questo mese ({lunediMichela.map(g => `g. ${g}`).join(' · ')}) × {fmt(michelaSettimanale)}
          </SubNote>
          <AvvisiRate label="Michela" rate={rateMichelaDaPagare} onPagato={toggleAccantonamentoPagato} />
        </div>

        {/* SERVIZI SOFTWARE */}
        <div style={panel}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Servizi software</h2>
              <p style={panelSubtitle}>{serviziSchedule.some(s => s.amount !== 22) ? `22 € al mese ciascuno (${serviziSchedule.filter(s => s.amount !== 22).map(s => `${s.nome} ${fmt(s.amount)}`).join(', ')})` : '22 € al mese ciascuno'} · scadenze automatiche · spunta = sospeso</p>
            </div>
          </div>
          <BigValue>{fmt(accantonamentoServizi)}</BigValue>
          <SubNote>ancora accantonati questo mese (su {fmt(totaleMensileServizi)})</SubNote>
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 5 }}>
            {serviziSchedule.map(s => (
              <div key={s.key} style={{ fontSize: 12, color: '#94a3b8', display: 'flex', justifyContent: 'space-between', gap: 12, opacity: serviziSospesi.includes(s.key) ? 0.5 : 1 }}>
                <label style={{ display: 'flex', gap: 6, alignItems: 'flex-start', cursor: 'pointer' }} title="Spunta per sospendere il servizio">
                  <input type="checkbox" checked={serviziSospesi.includes(s.key)} onChange={() => onSospendiServizio(s)} />
                  <span>{s.nome}{s.nota ? <span style={{ color: '#64748b' }}> · {s.nota}</span> : null}</span>
                </label>
                <span style={{ whiteSpace: 'nowrap' }}>{serviziSospesi.includes(s.key) ? '⏸ sospeso' : `${fmt(s.amount)} · g. ${s.day}`}</span>
              </div>
            ))}
          </div>
          {rateServiziDaPagare.map(r => {
            const servizio = serviziSchedule.find(s => s.key === r.key)
            return <AvvisiRate key={r.id} label={servizio ? `${servizio.nome}${servizio.nota ? ` (${servizio.nota})` : ''}` : 'Servizio'} rate={[r]} onPagato={toggleAccantonamentoPagato} />
          })}
        </div>

        {/* ANTONELLO */}
        <div style={{ ...panel, opacity: meseCicloAntonello > 0 || antonelloDaPagare.length ? 1 : 0.6 }}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Antonello</h2>
              <p style={panelSubtitle}>1.050€ ogni 3 mesi (ott→dic, gen→mar, apr→giu) · finisce dopo giu 2027</p>
            </div>
          </div>
          {meseCicloAntonello > 0 ? (
            <>
              <BigValue>{fmt(accantonamentoAntonello)}</BigValue>
              <SubNote>
                {antonelloTrimestrePagato
                  ? '✅ Rata di questo trimestre pagata: niente da accantonare fino al prossimo trimestre'
                  : <>{fmt(antonelloImporto / 3)} × {meseCicloAntonello} mesi del ciclo trimestrale in corso</>}
              </SubNote>
            </>
          ) : (
            <>
              {accantonamentoAntonello > 0 && <BigValue>{fmt(accantonamentoAntonello)}</BigValue>}
              <SubNote>Ciclo non attivo (fuori dal periodo ott 2026 → giu 2027, oppure contratto concluso).</SubNote>
            </>
          )}
          <AvvisiRate label="Antonello" rate={antonelloDaPagare} onPagato={toggleAccantonamentoPagato} />
          <div style={{ fontSize: 11, color: '#4b5568', marginTop: 10, display: 'flex', alignItems: 'center', gap: 4 }}>
            <span>Importo trimestrale:</span>
            <input
              defaultValue={Number(antonelloImporto || 1050)}
              onBlur={(e) => {
                const num = Number(String(e.target.value).replace(',', '.'))
                if (!Number.isNaN(num) && num > 0) {
                  updateDashboardSetting('antonello_importo_trimestrale', String(num))
                } else {
                  e.target.value = Number(antonelloImporto || 1050)
                }
              }}
              onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur() }}
              style={{
                width: 60, background: 'transparent', border: 'none', borderBottom: '1px dashed #334155',
                color: '#6b7490', fontSize: 11, padding: '0 2px', outline: 'none'
              }}
            />
            <span>€/trimestre</span>
          </div>
        </div>

        {/* RATEIZZAZIONE */}
        <div style={panel}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Rateizzazione</h2>
              <p style={panelSubtitle}>84 rate · scadenza giorno 15 · da gennaio 2027</p>
            </div>
          </div>
          <BigValue>{fmt(accantonamentoRateizzazione)}</BigValue>
          <SubNote>
            {rateizzazioneMese
              ? <>questo mese: {rateizzazioneMese.label} · {fmt(rateizzazioneMese.amount)}</>
              : 'Parte a gennaio: il 15/1 il 2° acconto della rata 1 (500 €), il 15/2 saldo rata 1 + rata 2 (605,32 €).'}
          </SubNote>
          <AvvisiRate label="Rateizzazione" rate={rateizzazioneDaPagare} onPagato={toggleAccantonamentoPagato} />
        </div>

        {/* RISPARMI SAMU E MASSI — in fondo, occupa tutta la larghezza */}
        {risparmiSlot}

      </div>
    </div>
  )
}
