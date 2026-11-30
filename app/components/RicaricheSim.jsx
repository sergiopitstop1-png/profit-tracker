'use client'
// 30/11/2026 — Ricariche SIM tutte insieme: per ogni riga si scelgono solo importo e wallet.
// Il resto è fisso (prelievo da wallet verso esterno, «Attività Lavorativa», nota «sim»).
// Si può scalare il totale dalla voce «Spese Sim» di Contabilità (righe in «Prev.», dal mese corrente in poi).
// Il salvataggio è nel genitore: onRegistra(righe, voceId) → { fatte: [id registrati], errore: testo | null, voce?: { ok, testo } }.
import React, { useRef, useState } from 'react'
import SelectCercabile from './SelectCercabile'
import { input, primaryButtonGreen, secondaryButton, tinyRedButton } from './styles'

const euro = (centesimi) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(centesimi / 100)

// «10», «10,50», «10.50» → centesimi; qualsiasi altra cosa → null
export function inCentesimi(testo) {
  const t = String(testo ?? '').trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const c = Math.round(Number(t) * 100)
  return c > 0 ? c : null
}

const chiaveMese = (v) => `${v.anno}-${String(v.mese).padStart(2, '0')}`
const nomeMese = (v) => new Date(Number(v.anno), Number(v.mese) - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })

export function vociSim(stimeCassa, meseCorrente) {
  return (stimeCassa || [])
    .filter((v) => String(v.voce || '').trim().toLowerCase().replace(/\s+/g, ' ') === 'spese sim' && v.stato === 'previsto' && Number(v.importo) < 0 && chiaveMese(v) >= meseCorrente)
    .sort((a, b) => chiaveMese(a).localeCompare(chiaveMese(b)))
}

export default function RicaricheSim({ wallets, etichetta, onRegistra, stimeCassa, meseCorrente }) {
  const prossimoId = useRef(2)
  const occupato = useRef(false)   // blocca il doppio clic
  const [aperto, setAperto] = useState(false)
  const [righe, setRighe] = useState([{ id: 1, importo: '', wallet_id: '' }])
  const [salvando, setSalvando] = useState(false)
  const [esito, setEsito] = useState(null)   // { ok, testo }

  const [sceltaVoce, setSceltaVoce] = useState(null)   // null = la prima disponibile · '' = non scalare
  const voci = vociSim(stimeCassa, meseCorrente)
  const voce = sceltaVoce === '' ? null : voci.find((v) => String(v.id) === sceltaVoce) || voci[0] || null

  const nuovaRiga = (importo = '') => ({ id: prossimoId.current++, importo, wallet_id: '' })
  const cambia = (id, campo, valore) => { setEsito(null); setRighe((p) => p.map((r) => (r.id === id ? { ...r, [campo]: valore } : r))) }
  const aggiungi = () => setRighe((p) => [...p, nuovaRiga(p.length ? p[p.length - 1].importo : '')])
  const togli = (id) => setRighe((p) => (p.length > 1 ? p.filter((r) => r.id !== id) : [nuovaRiga()]))

  // le righe senza wallet con l'importo solo ricopiato non bloccano: contano solo quelle toccate
  const usate = righe.filter((r) => r.wallet_id || String(r.importo).trim())
  const complete = usate.filter((r) => r.wallet_id && inCentesimi(r.importo))
  const incomplete = usate.length - complete.length
  const perWallet = new Map()
  complete.forEach((r) => perWallet.set(r.wallet_id, (perWallet.get(r.wallet_id) || 0) + inCentesimi(r.importo)))
  const totale = [...perWallet.values()].reduce((a, b) => a + b, 0)
  const riepilogo = [...perWallet].map(([id, uscita]) => {
    const w = wallets.find((x) => String(x.id) === String(id))
    const saldo = Math.round(Number(w?.saldo || 0) * 100)
    return { id, nome: w ? `${w.nome} — ${w.intestatario || 'Senza intestatario'}` : 'Wallet non trovato', uscita, resta: saldo - uscita, ok: !!w && saldo >= uscita }
  })
  const scoperti = riepilogo.filter((v) => !v.ok)
  const pronto = complete.length > 0 && incomplete === 0 && scoperti.length === 0 && !salvando

  async function registra() {
    if (!pronto || occupato.current) return
    const elenco = riepilogo.map((v) => `• ${v.nome}: ${euro(v.uscita)}`).join('\n')
    const daVoce = voce ? `Scalo dalla voce «Spese Sim» di ${nomeMese(voce)}.` : 'Nessuna voce «Spese Sim» da scalare.'
    if (!window.confirm(`Registro ${complete.length} ${complete.length === 1 ? 'ricarica' : 'ricariche'} SIM per ${euro(totale)}?\n\n${elenco}\n\n${daVoce}`)) return
    occupato.current = true
    setSalvando(true)
    setEsito(null)
    let ris
    try {
      ris = await onRegistra(complete.map((r) => ({ id: r.id, wallet_id: r.wallet_id, importo: inCentesimi(r.importo) / 100 })), voce ? voce.id : null)
    } catch (e) {
      ris = { fatte: [], errore: `${e.message}. Prima di riprovare controlla l'elenco transazioni e i saldi.` }
    }
    const fatte = new Set(ris.fatte)
    // le registrate spariscono dal modulo, così non si possono caricare due volte
    setRighe((p) => { const restano = p.filter((r) => !fatte.has(r.id)); return restano.length ? restano : [nuovaRiga()] })
    const base = ris.errore
      ? `Registrate ${fatte.size} di ${complete.length}. Mi sono fermato: ${ris.errore}`
      : `✅ Registrate ${fatte.size} ${fatte.size === 1 ? 'ricarica' : 'ricariche'} SIM per ${euro(totale)}`
    setEsito({ ok: !ris.errore && ris.voce?.ok !== false, testo: ris.voce ? `${base} · ${ris.voce.testo}` : base })
    setSceltaVoce(null)
    occupato.current = false
    setSalvando(false)
  }

  return (
    <div style={{ marginTop: 14, border: '1px solid rgba(56,189,248,0.35)', borderRadius: 16, padding: 12 }}>
      <button type="button" onClick={() => setAperto((a) => !a)} style={{ ...secondaryButton, width: '100%', textAlign: 'left' }}>
        📱 Ricariche SIM (tutte insieme) {aperto ? '▲' : '▼'}
      </button>
      {aperto && (
        <div style={{ marginTop: 12 }}>
          <p style={{ margin: '0 0 12px', color: '#94a3b8', fontSize: 13 }}>Da wallet verso esterno · 💼 Attività Lavorativa · nota «sim»</p>
          <fieldset disabled={salvando} style={{ border: 'none', padding: 0, margin: 0, minWidth: 0 }}>
            {righe.map((r) => (
              <div key={r.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <input value={r.importo} onChange={(e) => cambia(r.id, 'importo', e.target.value)} placeholder="Importo" inputMode="decimal" aria-label="Importo ricarica" style={{ ...input, width: 90, flex: '0 0 90px' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <SelectCercabile name="wallet_id" value={r.wallet_id} onChange={(e) => cambia(r.id, 'wallet_id', e.target.value)} style={input} placeholder="Seleziona wallet" options={wallets.map((w) => ({ value: w.id, label: etichetta(w) }))} />
                </div>
                <button type="button" onClick={() => togli(r.id)} title="Togli riga" aria-label="Togli riga" style={{ ...tinyRedButton, marginTop: 6 }}>✕</button>
              </div>
            ))}
            <button type="button" onClick={aggiungi} style={{ ...secondaryButton, marginBottom: 12 }}>+ Aggiungi riga</button>
          </fieldset>

          {riepilogo.map((v) => (
            <div key={v.id} style={{ fontSize: 13, marginBottom: 4, color: v.ok ? '#cbd5e1' : '#f87171' }}>
              {v.nome}: esce {euro(v.uscita)} · {v.ok ? `restano ${euro(v.resta)}` : 'saldo insufficiente'}
            </div>
          ))}
          {incomplete > 0 && <div style={{ fontSize: 13, color: '#fbbf24', marginBottom: 4 }}>⚠️ {incomplete === 1 ? 'Una riga è incompleta o ha' : `${incomplete} righe sono incomplete o hanno`} un importo non valido: completa o togli.</div>}
          <div style={{ fontWeight: 800, color: '#f8fafc', margin: '8px 0 10px' }}>Totale: {euro(totale)} · {complete.length} {complete.length === 1 ? 'ricarica' : 'ricariche'}</div>
          {voci.length > 0 ? (
            <label style={{ display: 'block', fontSize: 13, color: '#94a3b8' }}>
              Scala dalla voce «Spese Sim» di Contabilità
              <select value={voce ? String(voce.id) : ''} onChange={(e) => setSceltaVoce(e.target.value)} disabled={salvando} style={{ ...input, marginTop: 6 }}>
                {voci.map((v) => <option key={v.id} value={v.id}>{nomeMese(v)} · {euro(Math.round(Number(v.importo) * 100))}</option>)}
                <option value="">Non scalare</option>
              </select>
              {voce && totale > 0 && <span style={{ display: 'block', margin: '-4px 0 10px', color: '#cbd5e1' }}>Dopo: {euro(Math.min(0, Math.round(Number(voce.importo) * 100) + totale))}</span>}
            </label>
          ) : (
            <div style={{ fontSize: 13, color: '#fbbf24', marginBottom: 10 }}>⚠️ Nessuna voce «Spese Sim» in «Prev.» da questo mese in poi: registro senza scalare.</div>
          )}
          <button type="button" onClick={registra} disabled={!pronto} style={{ ...primaryButtonGreen, opacity: pronto ? 1 : 0.45, cursor: pronto ? 'pointer' : 'not-allowed' }}>
            {salvando ? 'Registro…' : 'Registra tutte'}
          </button>
          {esito && <div role="status" style={{ marginTop: 10, fontSize: 14, fontWeight: 700, color: esito.ok ? '#4ade80' : '#f87171' }}>{esito.testo}</div>}
        </div>
      )}
    </div>
  )
}
