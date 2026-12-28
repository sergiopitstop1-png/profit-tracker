// 14/10/2026 · pagina "Oggi da fare": si apre in una nuova scheda dal tastino 📋 Oggi della Dashboard.
// Sta sotto /profit-tracker, quindi il middleware la lascia vedere solo a vip e admin come le altre pagine del Profit Tracker.
// 27/12/2026: tolto il vecchio scadenzario a 30 giorni: il mantenimento sono le 10 slot al giorno.
import DaFareClient from './DaFareClient'

export const metadata = { title: 'Mantenimento di Oggi · Profit Tracker' }

export default function DaFarePage() {
  return <DaFareClient />
}
