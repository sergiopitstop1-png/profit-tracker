'use client'

import {useState,useEffect,useTransition} from 'react'
import {useRouter} from 'next/navigation'
import {openPhones} from '../admin-review/openPhones'

import {supabase} from '../supabaseClient'
import {destination} from '../admin-review/schedule.mjs'

const date = d => d?.split('-').reverse().join('/')
const button = {border:'1px solid #41718b',padding:'8px 12px',borderRadius:8,cursor:'pointer',color:'white',background:'#16344d'}
const flex = {display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}

function phoneBatch(rows) {
  const phones = new Set()
  const batch = []
  for (const row of rows) {
    const phone = row.intestatario.trim().toLowerCase()
    if (phones.has(phone)) continue
    phones.add(phone)
    batch.push(row)
    if (batch.length === 30) break
  }
  return batch
}

export default function Daily({data}) {
  const router = useRouter()
  const [group,change] = useState('due')
  const [query,search] = useState('')
  const [mode,setMode] = useState('auto')
  const [ids,setIds] = useState([])
  const [message,setMessage] = useState('')
  const [busy,start] = useTransition()
  const [limit,more] = useState(60)
  useEffect(()=>{
    function refresh(){ if (!document.hidden) router.refresh() }
    const timer = setInterval(refresh,60000)
    window.addEventListener('focus',refresh)
    return ()=>{clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[router])
  if (!data) return <p role="alert">Scadenze non disponibili. <button onClick={()=>router.refresh()}>Riprova</button></p>
  const visible = data[group].filter(r=>[r.nome,r.intestatario].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const shown = visible.slice(0,limit)
  const picked = new Set(ids)
  const eligible = visible.filter(r=>r.nome?.trim() && r.intestatario?.trim())
  const selected = eligible.filter(r=>picked.has(r.id))
  const allSelected = selected.length > 0 && selected.length === eligible.length
  const batch = phoneBatch(selected)
  const key = r=>r.intestatario?.trim().toLowerCase()
  const label = row => destination(row.nome,mode)?.azione==='apri' ? 'Chrome' : 'App'
  function send(rows) {
    if (rows.some(r=>!destination(r.nome,mode))) {
      setMessage('Indirizzo Chrome non configurato per: '+rows.filter(r=>!destination(r.nome,mode)).map(r=>r.nome).join(', ')+'. Usa App.')
      return
    }
    if (busy || !rows.length || !window.confirm('Aprire sui telefoni indicati?\n'+rows.map(r=>label(r)+' · '+r.nome+' · '+r.intestatario).join('\n'))) return
    setMessage('Invio…')
    start(async()=>{
      try {
        const sent = new Set(rows.map(r=>r.id))
        const jobs = await openPhones([...sent],group,mode)
        if (!Array.isArray(jobs)) { setMessage(jobs); return }
        const accepted = new Set()
        setMessage('Comando inviato. Attendo la risposta del PC…')
        for (let attempt=0;attempt<40;attempt++) {
          await new Promise(resolve=>setTimeout(resolve,3000))
          const {data:states,error} = await supabase.from('comandi_telefoni')
            .select('id,stato,esito').in('id',jobs.map(j=>j.id))
          if (error || !states?.length) {setMessage('Comando inviato. Esito non leggibile, controlla i telefoni.');break}
          let waiting = false
          const report = rows.map(row=>{
            const job = jobs.find(j=>j.intestatari.includes(row.intestatario))
            const state = states.find(s=>s.id===job?.id)
            let result = state?.esito?.[row.intestatario]
            if (state?.stato!=='fatto') {
              waiting = true
              result = attempt===39?'Nessuna risposta entro 2 minuti, controlla il PC':state?.stato==='in_corso'?'In corso':'In attesa del PC'
            }
            if (result==='aperto') accepted.add(row.id)
            return row.nome+' · '+row.intestatario+' ('+label(row)+') — '+(result || 'Esito mancante')
          })
          setMessage(report.join('\n'))
          if (!waiting) break
        }
        setIds(old=>old.filter(id=>!accepted.has(id)))
      }
      catch {setMessage('Esito incerto. Controlla i telefoni prima di riprovare.')}
      router.refresh()
    })
  }
  return <section style={{background:'#0f1e32',border:'1px solid #28485f',borderRadius:14,padding:16,marginBottom:20}}>
    <div style={{...flex,justifyContent:'space-between'}}>
      <h2 style={{fontWeight:800,fontSize:20}}>Mantenimento · {data.due.length} in scadenza o scaduti</h2>
      <a style={{...button,background:'#126555'}} href="/profit-tracker/lucy-chat" target="_blank" rel="noopener">Apri chat Lucy ↗</a>
    </div>
    <p style={{color:'#b7ccdf',fontSize:14,margin:'10px 0'}}>Scadenza a 30 giorni più eventuali pause. Dopo lo screenshot conferma in chat e lascia aperto Profit Tracker per elaborare la coda. La lista si aggiorna al ritorno e ogni minuto.</p>
    <p style={{color:'#a5e5ff',fontSize:14,marginBottom:12}}>{data.workedToday
      ? 'Oggi risulta almeno una registrazione valida. Domani il calendario avanza normalmente.'
      : data.due.length ? 'Se oggi non registri operazioni valide, a mezzanotte tutte le scadenze slittano di un giorno.' : 'Nessuna scadenza oggi. Il calendario avanza normalmente.'}</p>
    <div style={flex}>
      {Object.entries({due:'Oggi e arretrati',next:'Prossime',unknown:'Prime verifiche'}).map(([k,label])=>
        <button key={k} style={{...button,background:k===group?'#036699':'#16344d'}} aria-pressed={group===k}
          onClick={()=>{if(busy)return;change(k);setIds([]);search('');more(60);setMessage('')}}>{label} · {data[k].length}</button>)}
      <a href="/profit-tracker/admin-review" style={{color:'#7dd3fc'}}>Registro completo</a>
    </div>
    <div style={{...flex,margin:'12px 0'}}>
      <input type="search" disabled={busy} aria-label="Filtra scadenze" style={{...button,cursor:'text',flex:'1 1 190px'}} placeholder="Book o intestatario" value={query} onChange={e=>{search(e.target.value);setIds([]);more(60);setMessage('')}}/>
      <button style={button} onClick={()=>router.refresh()}>Aggiorna scadenze</button>
      {group!=='next' && <>
        <select aria-label="Modalità apertura" style={button} disabled={busy} value={mode} onChange={e=>{setMode(e.target.value);setMessage('')}}>
          <option value="auto">Auto · QuiGioco in Chrome</option>
          <option value="chrome">Chrome</option>
          <option value="app">App</option>
        </select>
        <button type="button" disabled={busy||!eligible.length} style={button}
          onClick={()=>{setIds(allSelected?[]:eligible.map(r=>r.id));setMessage('')}}>
          {allSelected?'Deseleziona tutti':'Seleziona tutti'} · {eligible.length}
        </button>
        <button type="button" disabled={busy||!batch.length} style={{...button,opacity:batch.length?1:.55}}
          onClick={()=>send(batch)}>{batch.length===selected.length?'Apri selezionati':'Apri primo gruppo'} · {batch.length}</button>
      </>}
    </div>
    {group==='unknown' && <p>I conti senza storico hanno una prima verifica distribuita su 30 giorni, tenendo conto delle pause. Sono già inclusi nelle altre due liste.</p>}
    {group!=='next' && <small>{selected.length} selezionati. Massimo 30 per invio, uno per intestatario. {selected.length>batch.length && 'Gli altri restano selezionati per il prossimo invio.'}</small>}
    <div role="status" style={{color:'#fde68a',whiteSpace:'pre-line'}}>{message}</div>
    <div style={{maxHeight:420,overflowY:'auto',marginTop:8}}>
      {!shown.length && <p>{query?'Nessuna corrispondenza.':'Nessun conto in questa fascia.'}</p>}
      {shown.map(r=>{
        const checked = picked.has(r.id)
        const disabled = !key(r)||!r.nome||busy
        return <div key={r.id} style={{...flex,borderTop:'1px solid #2a435a',padding:'10px 4px'}}>
          <label style={{flex:'1 1 230px'}}>{group!=='next' && <input type="checkbox" checked={checked}
            disabled={disabled}
            onChange={()=>setIds(checked?ids.filter(id=>id!==r.id):[...ids,r.id])}/>} <strong>{r.nome}</strong> · {r.intestatario}</label>
          <div style={{flex:'1 1 190px',fontSize:13}}>{r.last ? <>Ultima {date(r.last)} · {r.days} gg<br/><strong style={{color:group==='due'?'#fbbf24':'#86efac'}}>Scadenza {date(r.deadline)}</strong></>:<><span>Senza storico</span><br/><strong style={{color:'#7dd3fc'}}>Prima verifica {date(r.deadline)}</strong></>}</div>
          {group!=='next' && <button style={button} disabled={disabled} onClick={()=>send([r])}>Apri {label(r)}</button>}
        </div>
      })}
      {visible.length>limit && <button style={button} onClick={()=>more(limit+60)}>Mostra altri</button>}
    </div>
  </section>
}
