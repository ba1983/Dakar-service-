import { useEffect, useRef, useState } from 'react'
import { createFileRoute, useParams } from '@tanstack/react-router'

export const Route = createFileRoute('/chauffeur/$token')({
  head: () => ({ meta: [{ title: 'Espace chauffeur | DAKAR SERVICES' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: DriverTripPage,
})

function DriverTripPage() {
  const { token } = useParams({ strict: false }) as { token: string }
  const [status, setStatus] = useState<'assigned'|'active'|'completed'|'error'>('assigned')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [details, setDetails] = useState<{pickup:string;destination:string;driverName:string}|null>(null)
  const watchId = useRef<number | null>(null)
  const lastSent = useRef(0)

  async function send(action: string, extra: Record<string, number | null> = {}) {
    const response = await fetch('/api/mobility-tracking', { method:'POST', headers:{'Content-Type':'application/json'}, credentials:'same-origin', body:JSON.stringify({ driverToken:token, action, ...extra }) })
    const data = await response.json().catch(()=>({})) as {error?:string;status?:'active'|'completed'}
    if (!response.ok) throw new Error(data.error || 'Une erreur est survenue.')
    return data
  }
  function beginWatching() {
    if (!navigator.geolocation || watchId.current !== null) return
    watchId.current = navigator.geolocation.watchPosition(async position => {
      if (Date.now() - lastSent.current < 7000) return
      lastSent.current = Date.now()
      try { await send('location', { latitude:position.coords.latitude, longitude:position.coords.longitude, accuracy:position.coords.accuracy, heading:position.coords.heading, speed:position.coords.speed }) }
      catch (e) { setMessage(e instanceof Error ? e.message : 'Mise à jour GPS impossible.') }
    }, error => setMessage(error.code === 1 ? 'Autorisez la localisation dans les réglages du navigateur.' : 'Position GPS indisponible. Vérifiez le GPS et réessayez.'), { enableHighAccuracy:true, maximumAge:5000, timeout:20000 })
  }
  useEffect(() => {
    let alive = true
    async function refreshTrip() {
      try {
        const response = await fetch(`/api/mobility-tracking?driver=${encodeURIComponent(token)}`, {cache:'no-store'})
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Lien chauffeur invalide.')
        if (!alive) return
        setDetails(data.trip)
        if (data.trip.status === 'active') {
          setStatus('active')
          if (watchId.current === null) { beginWatching(); setMessage('Course en cours. Le partage GPS est actif sur cet appareil.') }
        } else {
          if (watchId.current !== null && 'geolocation' in navigator) navigator.geolocation.clearWatch(watchId.current)
          watchId.current = null
          setStatus(data.trip.status === 'assigned' ? 'assigned' : 'completed')
          if (data.trip.status === 'cancelled') setMessage('La course a été arrêtée par l’administrateur. Le GPS est désactivé.')
        }
      } catch(e) { if (alive) { setStatus('error'); setMessage(e instanceof Error ? e.message : 'Lien chauffeur invalide.') } }
    }
    void refreshTrip()
    const timer = window.setInterval(() => { if (alive) void refreshTrip() }, 10000)
    return () => { alive=false; window.clearInterval(timer); if (watchId.current !== null && 'geolocation' in navigator) navigator.geolocation.clearWatch(watchId.current); watchId.current=null }
  }, [token])
  async function start() {
    if (!navigator.geolocation) { setMessage('La géolocalisation n’est pas disponible sur cet appareil.'); return }
    setBusy(true); setMessage('')
    try {
      const firstPosition = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy:true, maximumAge:0, timeout:20000 }))
      const data = await send('start')
      setStatus(data.status || 'active')
      await send('location', { latitude:firstPosition.coords.latitude, longitude:firstPosition.coords.longitude, accuracy:firstPosition.coords.accuracy, heading:firstPosition.coords.heading, speed:firstPosition.coords.speed })
      beginWatching()
      setMessage('Partage GPS activé. Gardez cette page ouverte pendant la course.')
    } catch (e) {
      const geoError = e as GeolocationPositionError
      setMessage(geoError?.code === 1 ? 'Autorisez la localisation dans les réglages du navigateur, puis réessayez.' : e instanceof Error ? e.message : 'Impossible de démarrer la course.')
    }
    finally { setBusy(false) }
  }
  async function finish() {
    setBusy(true)
    try { await send('finish'); if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current); watchId.current=null; setStatus('completed'); setMessage('Course terminée. Le partage GPS est arrêté.') }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Impossible de terminer la course.') }
    finally { setBusy(false) }
  }
  return <main className="tracking-page"><header><img src="/dakar-services-logo.svg" alt="DAKAR SERVICES"/><span>ESPACE CHAUFFEUR</span></header><section className="tracking-panel"><span className="tracking-kicker">COURSE DAKAR SERVICES</span><h1>Bonjour, chauffeur.</h1><p className="tracking-lead">Activez votre GPS au départ de la course. Votre position sera partagée uniquement avec le client pendant le trajet.</p><div className="tracking-route"><div><small>DÉPART</small><strong>{details?.pickup || 'Course attribuée'}</strong></div><div><small>DESTINATION</small><strong>{details?.destination || 'Consultez les informations reçues'}</strong></div></div>{status==='assigned' ? <button disabled={busy} onClick={start}>{busy?'Activation…':'Démarrer la course et partager ma position'}</button> : status==='active' ? <><p className="tracking-active"><i/> Partage GPS en cours</p><button className="tracking-finish" disabled={busy} onClick={finish}>{busy?'Arrêt…':'Terminer la course et arrêter le GPS'}</button></> : status==='completed' || status==='error' ? <p className="tracking-done">{status==='completed'?'Cette course est terminée. Le partage GPS est désactivé.':'Ce lien chauffeur est invalide ou indisponible.'}</p> : null}{message && <p className="tracking-message" role="status">{message}</p>}<p className="tracking-privacy">Ne fermez pas cette page pendant le trajet. Le navigateur doit rester autorisé à accéder à votre position. L’accès GPS utilise le lien privé qui vous a été remis.</p></section></main>
}
