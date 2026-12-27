"use client";
// Pannello del mantenimento: 10 slot al giorno (logica in lib/mantenimento10.js)
import React, { useState } from 'react'
import { GIORNI_FERMO, SLOT_AL_GIORNO } from '../../lib/mantenimento10'

const btn = (c) => ({ padding: '5px 10px', borderRadius: 8, border: `1px solid ${c}66`, background: `${c}1a`, color: c, fontWeight: 700, fontSize: 12, cursor: 'pointer' })
const quando = (v) => v.ultimo ? `ultimo ${v.ultimo.split('-').reverse().join('/')} (${v.fermoDa} gg)` : 'mai registrato'
const nome = (b) => `${b.nome} · ${b.intestatario || '—'}`

export default function Mantenimento10({ piano, pronto, errore, registrazione, onAnnulla, importo, onFatta, standby, onStandby, sitoBook, onApri, onApriTutti }) {
  const [elenco, setElenco] = useState('')
  const [occupato, setOccupato] = useState(false)
  const fatte = piano.oggi.filter(v => v.fattoOggi).length
  const daAprire = piano.oggi.filter(v => !v.fattoOggi && sitoBook(v.book)).map(v => v.book)
  const riga = (v) => (
    <div key={v.book.id} style={{ fontSize: 12, color: '#cbd5e1', padding: '2px 0' }}>{nome(v.book)} <span style={{ color: '#64748b' }}>— {quando(v)}</span></div>
  )
  const apribile = (nomeElenco, titolo, voci) => voci.length > 0 && (
    <div style={{ marginTop: 6 }}>
      <button style={btn('#94a3b8')} onClick={() => setElenco(elenco === nomeElenco ? '' : nomeElenco)}>{titolo} ({voci.length}) {elenco === nomeElenco ? '▾' : '▸'}</button>
      {elenco === nomeElenco && <div style={{ marginTop: 6, maxHeight: 220, overflowY: 'auto' }}>{voci.map(riga)}</div>}
    </div>
  )
  return (
    <div style={{ background: 'rgba(251,191,36,0.07)', border: '1px solid rgba(251,191,36,0.4)', borderRadius: 16, padding: '14px 16px', marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ fontSize: 14, fontWeight: 900, color: '#fbbf24' }}>🎰 Mantenimento di oggi · {fatte}/{piano.oggi.length} fatte</div>
        {pronto && onApriTutti && daAprire.length > 0 && <button style={{ ...btn('#38bdf8'), marginLeft: 'auto' }} onClick={() => onApriTutti(daAprire)}>📱 Apri tutti ({daAprire.length})</button>}
        <button style={btn(standby ? '#94a3b8' : '#22c55e')} onClick={onStandby}>{standby ? '⏸ Profilazione in standby · Riattiva' : '🟢 Profilazione attiva · Metti in standby'}</button>
      </div>
      <div style={{ fontSize: 12, color: '#94a3b8', margin: '4px 0 8px' }}>
        {SLOT_AL_GIORNO} slot al giorno, dal conto più fermo, un conto per cliente · {piano.totale} conti nel giro (un giro completo: {Math.ceil(piano.totale / SLOT_AL_GIORNO)} giorni) · {piano.fermi} senza movimenti registrati da oltre {GIORNI_FERMO} giorni
      </div>
      {!pronto ? <div style={{ fontSize: 12, color: errore ? '#f87171' : '#fbbf24' }}>{errore ? `Storico non letto, ricarica la pagina (${errore})` : 'Carico lo storico delle giocate…'}</div> : piano.oggi.map(v => (
        <div key={v.book.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '6px 0', borderTop: '1px solid rgba(51,65,85,0.5)', opacity: v.fattoOggi ? 0.55 : 1 }}>
          <span style={{ flex: 1, minWidth: 200, fontSize: 13, color: '#f8fafc', fontWeight: 700 }}>{v.fattoOggi ? '✅ ' : ''}{nome(v.book)}
            <span style={{ color: '#64748b', fontWeight: 400, fontSize: 12 }}> — {v.fattoOggi ? 'fatto oggi' : quando(v)}</span></span>
          {v.fattoOggi && registrazione(v.book) && <button style={btn('#94a3b8')} onClick={() => onAnnulla(registrazione(v.book))}>↶ Annulla</button>}
          {!v.fattoOggi && <>
            <span style={{ fontSize: 13, color: '#fbbf24', fontWeight: 800 }}>{importo(v.book)} €</span>
            {onApri && sitoBook(v.book) && <button style={btn('#38bdf8')} onClick={() => onApri(v.book)}>📱 Apri</button>}
            <button style={btn('#22c55e')} disabled={occupato} onClick={async () => { setOccupato(true); try { await onFatta(v.book) } finally { setOccupato(false) } }}>✓ Fatta</button>
          </>}
        </div>
      ))}
      {apribile('mirate', '🎯 Nelle mirate, fermi', piano.mirateFerme)}
    </div>
  )
}
