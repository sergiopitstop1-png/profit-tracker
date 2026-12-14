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
test('separate accounts, no reset by review, promo or unverified history', () => {
  const events = ['Sport','Promo / VXT','Ricarica'].map((tipoOp,i)=>({
    data:'2026-12-1'+i,rec:{bookId:'2',manualeProf:true,tipoOp}
  }))
  const [a,b] = summarize([{id:1},{id:2}],events,
    ['2026-11-14',null,'2026-10-25'].map(activity_date=>({book_id:'1',activity_date})), '2026-12-14')
  assert.equal(a.days,30)
  assert.equal(a.log.length,3)
  assert.equal(b.candidate,'2026-12-10')
  assert.equal(b.days,null)
})
