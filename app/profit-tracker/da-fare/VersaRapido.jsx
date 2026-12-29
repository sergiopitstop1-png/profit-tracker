"use client";
// 29/12/2026: 💶 Versa dalle slot di mantenimento. Stessa operazione del "Versa" dei Books (handleQuickBookTransaction):
// solo wallet dello stesso intestatario, saldo wallet sufficiente, movimento atomico con cambia_saldo e riga in transactions.
import React, { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

const stessoIntestatario = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()
export const euro = n => (Number(n) || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
const campo = { background: '#020617', color: '#f8fafc', border: '1px solid #475569', borderRadius: 8, padding: '7px 9px', fontSize: 13, fontWeight: 700 }
const bottone = { border: '1px solid rgba(148,163,184,0.5)', background: 'transparent', color: '#cbd5e1', borderRadius: 9, padding: '7px 13px', fontWeight: 900, fontSize: 13, cursor: 'pointer' }

async function muoviSaldo(tabella, id, delta) {
  const { data, error } = await supabase.rpc('cambia_saldo', { p_tabella: tabella, p_id: id, p_importo: delta })
  if (error) throw new Error(error.message)
  return Number(data)
}

export default function VersaRapido({ bookId, importoProposto, onFatto, onChiudi }) {
  const [book, setBook] = useState(null)
  const [wallets, setWallets] = useState([])
  const [walletId, setWalletId] = useState('')
  const [importo, setImporto] = useState(importoProposto ? String(importoProposto) : '')
  const [errore, setErrore] = useState('')
  const [invio, setInvio] = useState(false)

  useEffect(() => {
    let vivo = true
    ;(async () => {
      const [b, w] = await Promise.all([
        supabase.from('books').select('id,nome,intestatario,saldo').eq('id', bookId).single(),
        supabase.from('wallets').select('id,nome,intestatario,saldo').order('id', { ascending: true }),
      ])
      if (!vivo) return
      if (b.error || w.error) { setErrore('Saldi non letti: ' + (b.error || w.error).message); return }
      const compatibili = (w.data || []).filter(x => stessoIntestatario(x.intestatario, b.data.intestatario))
      setBook(b.data)
      setWallets(compatibili)
      if (compatibili.length === 1) setWalletId(String(compatibili[0].id))
    })()
    return () => { vivo = false }
  }, [bookId])

  const cifra = Number(String(importo).replace(',', '.'))

  async function versa(e) {
    e.preventDefault()
    if (invio) return
    const scelto = wallets.find(w => String(w.id) === walletId)
    if (!scelto) return setErrore('Scegli il wallet')
    if (!(cifra > 0)) return setErrore('Inserisci un importo valido')
    setInvio(true)
    setErrore('')
    try {
      const { data: wallet, error: ew } = await supabase.from('wallets').select('id,nome,intestatario,saldo').eq('id', scelto.id).single()
      if (ew) throw new Error(ew.message)
      if (Number(wallet.saldo || 0) < cifra) throw new Error(`Saldo wallet insufficiente (${euro(wallet.saldo)})`)
      await muoviSaldo('wallets', wallet.id, -cifra)
      let nuovoSaldo
      try { nuovoSaldo = await muoviSaldo('books', book.id, cifra) }
      catch (err) {
        try { await muoviSaldo('wallets', wallet.id, cifra) }
        catch { throw new Error(`${err.message} (ATTENZIONE: il saldo del wallet non è stato ripristinato, controllalo)`) }
        throw err
      }
      const { error } = await supabase.from('transactions').insert([{
        tipo: 'versa',
        importo: cifra,
        riferimento: `wallet:${wallet.id}:${wallet.nome}:${wallet.intestatario} -> book:${book.id}:${book.nome}:${book.intestatario}`,
        note: `Versa rapido da wallet ${wallet.nome} a book ${book.nome}`,
        data: new Date().toISOString(),
        azione: 'wallet_to_book',
      }])
      // i saldi sono già cambiati: non si ripete il versamento, si avvisa soltanto
      onFatto(nuovoSaldo, error ? `Versati ${euro(cifra)} e saldi aggiornati, ma la riga in Transactions NON è stata salvata: ${error.message}` : `✅ Versati ${euro(cifra)} da ${wallet.nome} a ${book.nome} · ${book.intestatario}`)
    } catch (err) { setErrore('Non versato: ' + err.message) }
    setInvio(false)
  }

  return (
    <form onSubmit={versa} style={{ margin: '0 14px 10px', padding: '10px 12px', borderRadius: 10, background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.4)', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      {!book ? <span style={{ fontSize: 12.5, color: '#94a3b8' }}>{errore || 'Carico i wallet…'}</span> : <>
        {wallets.length ? (
          <select value={walletId} onChange={e => setWalletId(e.target.value)} style={campo}>
            <option value="">Scegli wallet</option>
            {wallets.map(w => <option key={w.id} value={String(w.id)}>{w.nome} ({euro(w.saldo)})</option>)}
          </select>
        ) : <span style={{ fontSize: 12.5, color: '#fca5a5' }}>Nessun wallet intestato a {book.intestatario}</span>}
        <input inputMode="decimal" value={importo} onChange={e => setImporto(e.target.value)} placeholder="Importo" style={{ ...campo, width: 90 }} />
        <button type="submit" disabled={invio || !walletId || !(cifra > 0)} style={{ ...bottone, background: '#16a34a', borderColor: 'transparent', color: 'white', opacity: invio || !walletId || !(cifra > 0) ? 0.5 : 1 }}>
          {invio ? 'Verso…' : `Versa ${cifra > 0 ? euro(cifra) : ''}`}
        </button>
        {errore && <span style={{ fontSize: 12.5, color: '#fca5a5', fontWeight: 700 }}>{errore}</span>}
      </>}
      <button type="button" onClick={onChiudi} style={bottone}>Annulla</button>
    </form>
  )
}
