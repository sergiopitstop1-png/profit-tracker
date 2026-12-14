'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { band } from './activity.mjs'
import { submitReview } from './actions'

const format = date => date ? date.split('-').reverse().join('/') : '—'
const control = {padding:'7px 10px', border:'1px solid #64748b', borderRadius:7, background:'#fff', color:'#142438'}
const button = {...control, cursor:'pointer'}
const stamp = value => new Date(value).toLocaleString('it-IT', {timeZone:'Europe/Rome', dateStyle:'short', timeStyle:'short'})

export default function Dashboard({limited, unused, rows, today, historyOK, ready: reviewsOK}) {
  const router = useRouter()
  const ready = reviewsOK && historyOK
  const [query, search] = useState('')
  const [filter, select] = useState('Tutti')
  const [selected, open] = useState(null)
  const [message, report] = useState('')
  const [busy, start] = useTransition()
  const matches = rows.filter(r => [r.nome, r.intestatario].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const visible = matches.filter(r => filter === 'Tutti' || band(r.days) === filter)
  function send(row, action, form) {
    if (busy) return
    if (action === 'app' && !window.confirm('Aprire in Chrome ' + row.nome + ' sul telefono di ' + row.intestatario + '?')) return
    const values = form && new FormData(form)
    report('')
    start(async () => {
      try {
        const result = await submitReview(String(row.id), action, values?.get('date') || '', values?.get('note') || '')
        report(row.nome + ' · ' + row.intestatario + ' — ' + result)
        if (result === 'Verifica salvata.') { form.reset(); router.refresh() }
      } catch { report('Esito incerto. Aggiorna la pagina prima di riprovare.') }
    })
  }
  return <main style={{maxWidth:1150, margin:'24px auto', padding:20, color:'#142438', background:'#f5f8fc', borderRadius:14}}>
    <a href="/profit-tracker">← Profit Tracker</a>
    <h1 style={{fontSize:26,fontWeight:700}}>Controllo inattività</h1>
    <p><strong>{rows.length} conti operativi</strong> · Esclusi {limited} con chiave inglese e {unused} non utilizzati.</p>
    <p>Al {format(today)} · Contano Sport e Casinò / slot registrati da Lucy o a mano e le date extra bonus confermate. Le operazioni in coda compaiono dopo la registrazione.</p>
    {!ready && historyOK && <p role="alert">Registro verifiche non disponibile. Controlla la migrazione e i permessi. Conteggi sospesi.</p>}
    {!historyOK && <p role="alert">Storico Lucy non disponibile. Conteggi sospesi per evitare risultati incompleti.</p>}
    <div style={{display:'flex', gap:8, flexWrap:'wrap', margin:'18px 0'}}>
      <input style={control} type="search" aria-label="Cerca conto" placeholder="Book o intestatario" value={query} onChange={e=>search(e.target.value)}/>
      {(ready ? ['Tutti','0–19','20–24','25–29','30+','Senza data'] : ['Tutti']).map(k =>
        <button key={k} style={filter===k ? {...button,background:'#17456c',color:'white'} : button}
          aria-pressed={filter===k} onClick={()=>select(k)}>{k} · {matches.filter(r=>k==='Tutti'||band(r.days)===k).length}</button>)}
      <button style={button} onClick={()=>router.refresh()}>Aggiorna</button>
    </div>
    <p role="status" style={{position:'sticky',top:0,background:'#def3ee',zIndex:1}}>{busy ? 'Operazione in corso…' : message}</p>
    {!visible.length && <p>Nessun conto trovato.</p>}
    {visible.map(r => <section key={r.id} style={{padding:12,borderBottom:'1px solid #ccd7e4',background:'white'}}>
      <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
        <strong style={{flex:'1 1 200px'}}>{r.nome} · {r.intestatario}</strong>
        <span style={{color:r.days>=30?'#aa350e':'#17456c',minWidth:170}}>{!ready?'Dato indisponibile':r.days===null?'Senza data':format(r.last)+' · '+r.days+' gg'}</span>
        <span>Verifica {r.log.length ? stamp(r.log[0].created_at) : '—'}</span>
        <button style={button} disabled={busy} aria-expanded={selected===r.id} onClick={()=>open(selected===r.id?null:r.id)}>{selected===r.id?'Chiudi':'Registro'}</button>
        <button style={button} disabled={busy||!r.nome||!r.intestatario} onClick={()=>send(r,'app')}>Apri in Chrome</button>
      </div>
      {selected===r.id && <div style={{marginTop:16}}>
        {historyOK && <p>Ultima operazione Sport o Casinò / slot nel registro: {format(r.candidate)}</p>}
        {ready && <form onSubmit={e=>{e.preventDefault();send(r,'review',e.currentTarget)}} style={{display:'flex',gap:10,flexWrap:'wrap',margin:'12px 0'}}>
          <label>Data extra bonus confermata (facoltativa) <input style={control} name="date" type="date" max={today}/></label>
          <input style={control} name="note" maxLength={300} placeholder="Nota facoltativa" aria-label="Nota"/>
          <button style={button} disabled={busy}>Salva verifica</button>
        </form>}
        {r.log.map(v=><p key={v.id}>{stamp(v.created_at)} · {v.activity_date?'Extra bonus '+format(v.activity_date):'Solo verifica'} · {v.note}</p>)}
      </div>}
    </section>)}
  </main>
}
