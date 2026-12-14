import test from 'node:test'
import assert from 'node:assert/strict'
import {age, band, romeDay, summarize} from '../app/profit-tracker/admin-review/activity.mjs'

test('Rome midnight, DST and invalid dates', () => {
  assert.equal(romeDay(new Date('2026-03-29T22:15Z')), '2026-03-30')
  assert.equal(age('2026-03-28','2026-03-30'),2)
  for (const date of ['2026-02-30','2026-04-01',null,'']) assert.equal(age(date,'2026-03-30'),null)
})
test('rolling thresholds', () => {
  assert.deepEqual([null,0,19,20,24,25,29,30].map(band),
    ['Senza data','0–19','0–19','20–24','20–24','25–29','25–29','30+'])
})
test('separate accounts, no reset by review, promo or deposit', () => {
  const events = ['Sport','Promo / VXT','Ricarica'].map((tipoOp,i)=>({
    data:'2026-12-1'+i,rec:{bookId:'2',manualeProf:true,tipoOp}
  }))
  const [a,b] = summarize([{id:1},{id:2}],events,
    ['2026-11-14',null,'2026-10-25'].map(activity_date=>({book_id:'1',activity_date})), '2026-12-14')
  assert.equal(a.days,30)
  assert.equal(a.log.length,3)
  assert.equal(b.candidate,'2026-12-10')
  assert.equal(b.days,4)
})

test('processed Lucy slots count, later manual confirmation wins, non-books excluded', () => {
  const events = [{data:'2026-12-01',rec:{bookId:1,manualeProf:true,tipoOp:'Casinò / slot'}},
    {data:'2026-12-12',rec:{bookId:1,tipoOp:'Sport'}}]
  const books = [{id:1,nome:'Sisal'},{id:2,nome:' Prop '},{id:3,nome:'Punti e Monete'}]
  const rows = summarize(books,events,[], '2026-12-14')
  assert.equal(rows.length,1)
  assert.equal(rows[0].days,13)
  assert.equal(summarize(books,events,[{book_id:'1',activity_date:'2026-12-10'}],'2026-12-14')[0].days,4)
})

test('wrench rules, ordinary notes and unused accounts', () => {
  const books = ['Piwi','Punti e Monete','PROP','Ante-post','Tombola.it'].map((nome,id)=>({nome,id}))
  books.push({id:208,nome:'Planetwin365',note:'LIMITATO BONUS'},
    {id:221,nome:'Planetwin365',note:'nota libera'},
    {id:222,nome:'Sisal',note:'limitata sport'},
    {id:223,nome:'Sisal',note:'LIMITATO SPORT NON PUÒ SCOMMETTERE'},
    {id:224,nome:'Sisal',note:'limitato sport',sport_bloccato:true})
  const result = summarize(books,[],[],'2026-12-14')
  assert.deepEqual(result.map(r=>r.id),[221,223,224])
  assert.ok(result.every(r=>!('note' in r)))
})

import { schedule, commands } from '../app/profit-tracker/admin-review/schedule.mjs'
test('daily deadlines, missing history and automatic rescheduling',()=>{
  const books = [1,2,3].map(id=>({id,nome:'A',intestatario:'X'+id}))
  const history = ['2026-11-14','2026-11-15'].map((data,i)=>({data,rec:{bookId:i+1,manualeProf:true,tipoOp:'Sport'}}))
  const run = ()=>schedule(summarize(books,history,[],'2026-12-14'),'2026-12-14')
  assert.deepEqual(run().due.map(r=>r.id),['1'])
  assert.equal(run().unknown.length,1)
  assert.equal(run().next[0].deadline,'2026-12-15')
  history.push({data:'2026-12-14',rec:{bookId:1,manualeProf:true,tipoOp:'Casinò / slot'}})
  assert.equal(run().due.length,0)
  assert.equal(run().next.find(r=>r.id==='1').deadline,'2027-01-13')
})
test('ADB groups by app, rejects duplicate phones and stale ids',()=>{
  const rows = ['Anna','Sergio',' anna '].map((intestatario,i)=>({id:i,nome:'Sisal',intestatario}))
  assert.deepEqual(commands(['0','1'],rows),[{azione:'apri',url:'https://www.sisal.it/',intestatari:['Anna','Sergio']}])
  assert.equal(commands(['0','2'],rows),null)
  assert.equal(commands(['4'],rows),null)
})

test('stable first review, overdue until real operation, no invented history',()=>{
  const rows = Array.from({length:1052},(_,id)=>({id,last:null}))
  const initial = schedule(rows,'2026-12-14')
  assert.equal(initial.next.length,1052)
  assert.equal(new Set(initial.next.map(r=>r.deadline)).size,30)
  assert.ok(initial.next.every(r=>r.deadline>='2026-12-15' && r.deadline<='2027-01-13' && r.last===null && r.days===null))
  const sample = initial.next[300]
  const one = [rows[Number(sample.id)]]
  assert.equal(schedule(one,sample.deadline).due[0].deadline,sample.deadline)
  assert.equal(schedule(rows,'2027-01-14').due.length,initial.next.filter(r=>r.deadline==='2026-12-15').length)
  const updated = schedule([{...one[0],last:'2027-01-14'}],'2027-01-14')
  assert.equal(updated.unknown.length,0)
  assert.equal(updated.next[0].deadline,'2027-02-13')
})

test('two empty days postpone the whole calendar without changing activity dates',()=>{
  const rows=[{id:1,last:'2026-11-14'},{id:2,last:'2026-11-15'},{id:3,last:null}]
  const a=schedule(rows,'2026-12-14')
  const b=schedule(rows,'2026-12-16')
  assert.equal(b.pauses,2)
  assert.equal(b.due.length,1)
  assert.equal(b.due[0].deadline,'2026-12-16')
  assert.equal(b.due[0].days,32)
  assert.equal(b.next.find(r=>r.id==='2').deadline,'2026-12-17')
  assert.equal(age(a.unknown[0].deadline,b.unknown[0].deadline),2)
})
test('real operations resume the calendar and reset only their own deadline',()=>{
  const rows=[{id:1,last:'2026-12-17'},{id:2,last:'2026-11-15'}]
  const history=['2026-11-14','2026-12-16','2026-12-17'].map(data=>({data,rec:{bookId:1,manualeProf:true,tipoOp:'Sport'}}))
  const result=schedule(rows,'2026-12-18',history)
  assert.equal(result.pauses,2)
  assert.equal(result.due[0].deadline,'2026-12-17')
  assert.equal(result.next[0].deadline,'2027-01-16')
})
test('no work scheduled means no pause, notes and promos do not count',()=>{
  const rows=[{id:1,last:'2026-11-16'}]
  const result=schedule(rows,'2026-12-17',[{data:'2026-12-16',rec:{bookId:1,manualeProf:true,tipoOp:'Promo / VXT'}}],[{book_id:'1',activity_date:null}])
  assert.equal(result.pauses,1)
  assert.equal(result.due[0].deadline,'2026-12-17')
})

test('Chrome only, including mixed selections and legacy app requests',()=>{
  const rows=[{id:1,nome:'Quigioco',intestatario:'A'},{id:2,nome:'Sisal',intestatario:'B'}]
  assert.deepEqual(commands(['1','2'],rows),[{azione:'apri',url:'https://www.quigioco.it/',intestatari:['A']},{azione:'apri',url:'https://www.sisal.it/',intestatari:['B']}])
  assert.equal(commands(['1'],rows,'app')[0].azione,'apri')
  assert.equal(commands(['2'],rows,'chrome')[0].url,'https://www.sisal.it/')
  assert.equal(commands(['1'],[{...rows[0],nome:'unknown'}],'chrome'),null)
})

test('Chrome uses phone history only for valid hosts, never app commands',()=>{
  const send = host=>commands(['1'],[{id:1,nome:'Example',intestatario:'A',host}])
  assert.equal(send('www.example.it')[0].url,'https://www.example.it/')
  assert.equal(send("example.it/'"),null)
  assert.equal(send('https://example.it'),null)
  assert.equal(commands(['1'],[{id:1,nome:'Goldbet',intestatario:'A'}])[0].azione,'apri')
})
