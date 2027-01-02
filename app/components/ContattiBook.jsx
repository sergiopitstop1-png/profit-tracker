'use client'
// 02/01/2027 — Contatti book: popup con i contatti dell'assistenza di un bookmaker (email, PEC, telefono, WhatsApp, chat, orari, note).
// Si apre dal link 📇 accanto al nome del book (bookNome = quel book) oppure dal tasto "Contatti book" (elenco di tutti i book).
// I contatti valgono per il book, non per il singolo conto. Tabella: supabase/book_contatti.sql.
import { useEffect, useMemo, useState } from 'react'

const chiaveDi = (nome) => String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '')

const CAMPI = [
  { k: 'email', etichetta: 'Email assistenza', ph: 'assistenza@book.it' },
  { k: 'pec', etichetta: 'PEC', ph: 'reclami@pec.book.it' },
  { k: 'telefono', etichetta: 'Telefono', ph: '+39 ...' },
  { k: 'whatsapp', etichetta: 'WhatsApp', ph: '+39 ...' },
  { k: 'chat_url', etichetta: 'Chat / pagina assistenza', ph: 'https://...' },
  { k: 'orari', etichetta: 'Orari', ph: 'es. 9-24 tutti i giorni' },
  { k: 'note', etichetta: 'Note', ph: 'Come farsi ascoltare, cosa chiedere...' },
]

const inp = { background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 8, padding: '7px 10px', fontSize: 13, width: '100%', boxSizing: 'border-box' }
const btn = { background: 'rgba(56,189,248,0.12)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.5)', borderRadius: 8, padding: '5px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }

function collegamento(k, v) {
  const s = String(v || '').trim()
  if (!s) return null
  if (k === 'email' || k === 'pec') return `mailto:${s}`
  if (k === 'telefono') return `tel:${s.replace(/[^\d+]/g, '')}`
  if (k === 'whatsapp') return `https://wa.me/${s.replace(/[^\d]/g, '')}`
  if (k === 'chat_url') return /^https?:\/\//i.test(s) ? s : `https://${s}`
  return null
}

export default function ContattiBook({ supabase, bookNome = '', nomiBook = [], onClose }) {
  const [righe, setRighe] = useState([])            // i contatti già salvati
  const [caricato, setCaricato] = useState(false)
  const [errore, setErrore] = useState('')
  const [scelto, setScelto] = useState(bookNome || '')
  const [modifica, setModifica] = useState(false)
  const [bozza, setBozza] = useState({})
  const [cerca, setCerca] = useState('')
  const [salvo, setSalvo] = useState(false)
  const [copiato, setCopiato] = useState('')

  useEffect(() => {
    let vivo = true
    supabase.from('book_contatti').select('*').order('book_nome', { ascending: true }).then(({ data, error }) => {
      if (!vivo) return
      if (error) setErrore(/book_contatti/.test(error.message || '') ? 'Manca la tabella dei contatti: esegui supabase/book_contatti.sql su Supabase.' : `Errore: ${error.message}`)
      else setRighe(data || [])
      setCaricato(true)
    })
    return () => { vivo = false }
  }, [supabase])

  const perChiave = useMemo(() => new Map(righe.map(r => [r.book_chiave, r])), [righe])
  const contatto = scelto ? perChiave.get(chiaveDi(scelto)) : null
  const haDati = (r) => !!r && CAMPI.some(c => String(r[c.k] || '').trim())

  // elenco: tutti i book del Profit Tracker (senza doppioni) + quelli che hanno contatti ma non sono più tra i conti
  const elenco = useMemo(() => {
    const m = new Map()
    for (const n of nomiBook) { const k = chiaveDi(n); if (k && !m.has(k)) m.set(k, n) }
    for (const r of righe) if (!m.has(r.book_chiave)) m.set(r.book_chiave, r.book_nome)
    return [...m.entries()].map(([k, nome]) => ({ k, nome })).sort((a, b) => a.nome.localeCompare(b.nome))
  }, [nomiBook, righe])
  const q = cerca.trim().toLowerCase()
  const visibili = q ? elenco.filter(e => e.nome.toLowerCase().includes(q)) : elenco

  function apri(nome) { setScelto(nome); setModifica(false); setErrore(''); setCopiato('') }
  function iniziaModifica() {
    const b = {}; for (const c of CAMPI) b[c.k] = (contatto && contatto[c.k]) || ''
    setBozza(b); setModifica(true)
  }

  async function salva() {
    setSalvo(true); setErrore('')
    const valori = {}; for (const c of CAMPI) valori[c.k] = String(bozza[c.k] || '').trim() || null
    const payload = { ...valori, book_nome: scelto, aggiornato: new Date().toISOString() }
    const { data, error } = contatto
      ? await supabase.from('book_contatti').update(payload).eq('id', contatto.id).select().single()
      : await supabase.from('book_contatti').insert({ ...payload, book_chiave: chiaveDi(scelto) }).select().single()
    setSalvo(false)
    if (error) { setErrore(`Non salvato: ${error.message}`); return }
    setRighe(prev => [...prev.filter(r => r.book_chiave !== data.book_chiave), data])
    setModifica(false)
  }

  async function copia(k, v) {
    try { await navigator.clipboard.writeText(String(v)); setCopiato(k); setTimeout(() => setCopiato(c => (c === k ? '' : c)), 1500) } catch { /* copia non disponibile */ }
  }

  const soloUno = !!bookNome   // aperto dal link sul book: niente elenco, solo quel book

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ background: '#0f172a', border: '1px solid rgba(56,189,248,0.5)', borderRadius: 16, padding: 18, width: 'min(640px, 100%)', maxHeight: '88vh', overflowY: 'auto', color: '#e2e8f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8 }}>
          <div style={{ fontSize: 17, fontWeight: 900, color: '#7dd3fc' }}>
            {scelto && !soloUno && <button style={{ ...btn, marginRight: 8 }} onClick={() => apri('')}>← Elenco</button>}
            📇 {scelto ? `Contatti ${scelto}` : 'Contatti book'}
          </div>
          <button style={btn} onClick={onClose}>Chiudi</button>
        </div>

        {errore && <div style={{ color: '#fca5a5', fontSize: 13, fontWeight: 700, marginBottom: 10 }}>{errore}</div>}
        {!caricato && <div style={{ fontSize: 13, color: '#94a3b8' }}>Carico i contatti…</div>}

        {caricato && !scelto && (
          <>
            <input style={{ ...inp, marginBottom: 10 }} placeholder="Cerca un book…" value={cerca} onChange={e => setCerca(e.target.value)} autoFocus />
            <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8 }}>{elenco.filter(e => haDati(perChiave.get(e.k))).length} book con contatti su {elenco.length}</div>
            <div style={{ display: 'grid', gap: 6 }}>
              {visibili.map(e => {
                const r = perChiave.get(e.k)
                const ok = haDati(r)
                return (
                  <button key={e.k} onClick={() => apri(e.nome)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', background: ok ? 'rgba(34,197,94,0.08)' : 'rgba(148,163,184,0.06)', border: `1px solid ${ok ? 'rgba(34,197,94,0.35)' : 'rgba(148,163,184,0.25)'}`, color: '#e2e8f0', borderRadius: 10, padding: '8px 12px', cursor: 'pointer', fontSize: 14, fontWeight: 700 }}>
                    <span>{e.nome}</span>
                    <span style={{ fontSize: 12, color: ok ? '#86efac' : '#64748b' }}>{ok ? (r.email || r.telefono || r.chat_url || r.pec || r.whatsapp || 'contatti salvati') : 'da compilare'}</span>
                  </button>
                )
              })}
              {visibili.length === 0 && <div style={{ fontSize: 13, color: '#94a3b8' }}>Nessun book trovato.</div>}
            </div>
          </>
        )}

        {caricato && scelto && !modifica && (
          <>
            {!haDati(contatto) && <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 10 }}>Nessun contatto salvato per questo book.</div>}
            <div style={{ display: 'grid', gap: 8 }}>
              {CAMPI.filter(c => String((contatto && contatto[c.k]) || '').trim()).map(c => {
                const v = contatto[c.k]
                const href = collegamento(c.k, v)
                return (
                  <div key={c.k} style={{ background: 'rgba(148,163,184,0.07)', border: '1px solid rgba(148,163,184,0.25)', borderRadius: 10, padding: '8px 12px' }}>
                    <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.4 }}>{c.etichetta}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 3 }}>
                      <div style={{ fontSize: 14, wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
                        {href ? <a href={href} target={c.k === 'chat_url' || c.k === 'whatsapp' ? '_blank' : undefined} rel="noreferrer" style={{ color: '#7dd3fc' }}>{v}</a> : v}
                      </div>
                      {href && <button style={btn} onClick={() => copia(c.k, v)}>{copiato === c.k ? 'Copiato ✓' : 'Copia'}</button>}
                    </div>
                  </div>
                )
              })}
            </div>
            <div style={{ marginTop: 12 }}><button style={btn} onClick={iniziaModifica}>{haDati(contatto) ? '✏️ Modifica' : '+ Aggiungi contatti'}</button></div>
          </>
        )}

        {caricato && scelto && modifica && (
          <>
            <div style={{ display: 'grid', gap: 9 }}>
              {CAMPI.map(c => (
                <label key={c.k} style={{ display: 'grid', gap: 3, fontSize: 12, color: '#94a3b8', fontWeight: 700 }}>
                  {c.etichetta}
                  {c.k === 'note'
                    ? <textarea style={{ ...inp, minHeight: 70 }} placeholder={c.ph} value={bozza[c.k] || ''} onChange={e => setBozza(b => ({ ...b, [c.k]: e.target.value }))} />
                    : <input style={inp} placeholder={c.ph} value={bozza[c.k] || ''} onChange={e => setBozza(b => ({ ...b, [c.k]: e.target.value }))} />}
                </label>
              ))}
            </div>
            <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
              <button style={{ ...btn, background: 'rgba(34,197,94,0.15)', color: '#86efac', borderColor: 'rgba(34,197,94,0.5)' }} disabled={salvo} onClick={salva}>{salvo ? 'Salvo…' : '💾 Salva'}</button>
              <button style={btn} onClick={() => setModifica(false)}>Annulla</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
