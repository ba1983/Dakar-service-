import { useEffect, useState } from 'react'
import { createFileRoute, useParams } from '@tanstack/react-router'

type Trip = { pickup:string; destination:string; driverName:string; status:string; location:{latitude:number;longitude:number;accuracy:number|null;updatedAt:string}|null }
export const Route = createFileRoute('/suivi/$token')({
  head: () => ({ meta: [{ title: 'Suivi de course | DAKAR SERVICES' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: CustomerTrackingPage,
})
function CustomerTrackingPage() {
  const { token } = useParams({ strict: false }) as { token: string }
  const [trip,setTrip] = useState<Trip|null>(null)
  const [error,setError] = useState('')
  const [loading,setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    async function refresh() {
      try {
        const response = await fetch(`/api/mobility-tracking?share=${encodeURIComponent(token)}`, { cache:'no-store' })
        const data = await response.json().catch(()=>({})) as {trip?:Trip;error?:string}
        if (!response.ok) throw new Error(data.error || 'Lien de suivi invalide.')
        if (alive) { setTrip(data.trip || null); setError(''); setLoading(false) }
      } catch(e) { if (alive) { setError(e instanceof Error ? e.message : 'Suivi indisponible.'); setLoading(false) } }
    }
    void refresh()
    const timer = window.setInterval(() => { if (alive) void refresh() }, 8000)
    return () => { alive=false; window.clearInterval(timer) }
  },[token])
  const active = trip?.status === 'active'
  const mapUrl = trip?.location ? `https://www.openstreetmap.org/?mlat=${trip.location.latitude}&mlon=${trip.location.longitude}#map=16/${trip.location.latitude}/${trip.location.longitude}` : null
  const mapEmbed = trip?.location ? `https://www.openstreetmap.org/export/embed.html?bbox=${trip.location.longitude-0.012},${trip.location.latitude-0.008},${trip.location.longitude+0.012},${trip.location.latitude+0.008}&layer=mapnik&marker=${trip.location.latitude},${trip.location.longitude}` : null
  return <main className="tracking-page"><header><img src="/dakar-services-logo.svg" alt="DAKAR SERVICES"/><span>SUIVI CLIENT</span></header><section className="tracking-panel"><span className="tracking-kicker">SUIVI DE VOTRE TRAJET</span><h1>Votre course.</h1>{loading ? <p>Chargement du suivi…</p> : error ? <p className="tracking-message" role="alert">{error}</p> : trip ? <><div className="tracking-route"><div><small>DÉPART</small><strong>{trip.pickup}</strong></div><div><small>DESTINATION</small><strong>{trip.destination}</strong></div></div><p className={active?'tracking-active':'tracking-message'}>{active ? '● Votre chauffeur est en route' : trip.status==='assigned' ? 'Votre course est préparée. Le suivi GPS apparaîtra au démarrage.' : trip.status==='completed' ? 'La course est terminée. Le partage de position a été arrêté.' : 'Cette course n’est plus disponible.'}</p>{active && trip.location ? <><div className="tracking-position"><span>POSITION ACTUALISÉE</span><strong>{new Date(trip.location.updatedAt).toLocaleTimeString('fr-FR')}</strong><small>Précision GPS : {trip.location.accuracy ? `${Math.round(trip.location.accuracy)} m` : 'non communiquée'}</small></div><iframe className="tracking-map" title="Position actuelle du chauffeur" src={mapEmbed!} loading="lazy" referrerPolicy="no-referrer"/><a className="tracking-map-link" href={mapUrl!} target="_blank" rel="noreferrer">Ouvrir la carte en plein écran ↗</a></> : active ? <p>En attente de la première position GPS du chauffeur…</p> : null}<p className="tracking-privacy">La position n’est visible que pendant une course active. Cette page s’actualise automatiquement toutes les 8 secondes.</p></> : null}</section></main>
}
