import { useMemo, useState, type FormEvent } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { submitDriverApplication } from '../lib/api/driver-applications.functions'

const WHATSAPP = '221762501482'
const airportFare = 15000

export const Route = createFileRoute('/mobilite')({
  head: () => ({
    links: [{ rel: 'canonical', href: 'https://dakar-services.higgsfield.app/mobilite' }],
    meta: [
      { title: 'DAKAR SERVICES MOBILITY | Réservez votre trajet' },
      { name: 'description', content: 'Le projet de mobilité DAKAR SERVICES : courses à Dakar, transferts aéroport, chauffeurs partenaires et tarifs transparents.' },
    ],
  }),
  component: MobilityPage,
})

function MobilityPage() {
  const [pickup, setPickup] = useState('Dakar, Plateau')
  const [destination, setDestination] = useState('Aéroport Blaise-Diagne (Diass)')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [vehicle, setVehicle] = useState('Standard')
  const [passengers, setPassengers] = useState('1')
  const [customerName,setCustomerName]=useState('')
  const [customerPhone,setCustomerPhone]=useState('')
  const [serviceType,setServiceType]=useState<'taxi'|'chauffeur'|'delivery'>('taxi')
  const [pickupPosition,setPickupPosition]=useState<{latitude:number;longitude:number}|null>(null)
  const [trackingUrl,setTrackingUrl]=useState('')
  const [bookingState,setBookingState]=useState<'idle'|'sending'|'sent'|'error'>('idle')
  const [bookingNotice,setBookingNotice]=useState('')
  const [notice, setNotice] = useState('')
  const [applicationState, setApplicationState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  const isAirport = /aéroport|diass/i.test(destination)
  const fareLabel = useMemo(() => isAirport ? `${airportFare.toLocaleString('fr-FR')} FCFA*` : 'Prix confirmé avant réservation', [isAirport])

  async function capturePickupPosition(){setBookingNotice('Recherche de votre position GPS…');if(!navigator.geolocation){setBookingNotice('Le GPS n’est pas disponible sur cet appareil.');return}navigator.geolocation.getCurrentPosition(position=>{setPickupPosition({latitude:position.coords.latitude,longitude:position.coords.longitude});setBookingNotice('Position GPS du départ enregistrée.')},()=>setBookingNotice('Autorisez la localisation pour enregistrer le point de départ.'),{enableHighAccuracy:true,maximumAge:0,timeout:20000})}

  async function requestRide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();setBookingState('sending');setBookingNotice('');setTrackingUrl('')
    try{
      if(!pickupPosition)throw new Error('Enregistrez d’abord votre position GPS au lieu de départ.')
      const response=await fetch('/api/driver',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:'create-request',customerName,customerPhone,pickup,destination,serviceType,latitude:pickupPosition.latitude,longitude:pickupPosition.longitude,date,time,vehicle,passengers:Number(passengers)})})
      const data=await response.json() as {error?:string;trackingUrl?:string}
      if(!response.ok)throw new Error(data.error||'Impossible d’enregistrer votre demande.')
      setTrackingUrl(data.trackingUrl||'');setBookingState('sent');setBookingNotice(date&&time?'Votre réservation est enregistrée. La recherche du chauffeur le plus proche commencera à l’heure prévue.':'Votre demande est enregistrée. Le chauffeur disponible le plus proche va recevoir la proposition.')
    }catch(error){setBookingState('error');setBookingNotice(error instanceof Error?error.message:'Une erreur est survenue.')}
  }

  async function driverContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    setApplicationState('sending')
    try {
      const result = await submitDriverApplication({ data: {
        fullName: String(form.get('name') || ''),
        phone: String(form.get('phone') || ''),
        email: String(form.get('email') || ''),
        serviceArea: String(form.get('area') || ''),
        vehicleDescription: String(form.get('car') || ''),
        serviceType: String(form.get('serviceType') || 'taxi') as 'taxi'|'delivery'|'chauffeur',
        privacyConsent: form.get('consent') === 'on' ? true : (false as true),
        website: String(form.get('website') || ''),
      } })
      setNotice(result.reference ? `Votre demande a été enregistrée. Référence : ${result.reference}. Elle reste en attente de vérification.` : 'Votre demande a été reçue.')
      setApplicationState('sent')
      formElement.reset()
    } catch {
      setApplicationState('error')
    }
  }

  return (
    <main className="mobility-page">
      <header className="mobility-header">
        <Link to="/" className="mobility-brand"><img src="/dakar-services-logo.svg" alt="DAKAR SERVICES" /><span>MOBILITY</span></Link>
        <nav><a href="#reserver">Réserver</a><a href="#fonctionnement-mob">Fonctionnement</a><a href="#chauffeurs">Chauffeurs</a></nav>
        <a className="mobility-header-cta" href="#reserver">Commander une course</a>
      </header>

      <section className="mobility-hero">
        <div className="mobility-hero-copy">
          <span className="mobility-eyebrow">LA MOBILITÉ, À NOTRE FAÇON</span>
          <h1>Vos trajets.<br /><em>Vos règles.</em></h1>
          <p>Un service de transport pensé pour Dakar : des prix annoncés à l'avance, des chauffeurs partenaires et une assistance accessible.</p>
          <div className="mobility-hero-actions"><a href="#reserver">Réserver un trajet <span>↗</span></a><a href="#chauffeurs">Devenir chauffeur</a></div>
          <div className="mobility-trust"><span>● Tarifs annoncés avant confirmation</span><span>● Assistance locale</span></div>
        </div>
        <div className="mobility-hero-visual">
          <img src="https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1200&q=85" alt="Voiture prête pour un trajet urbain" />
          <div className="mobility-visual-tag"><b>DAKAR → DIASS</b><strong>15 000 FCFA</strong><small>Péage inclus · tarif de référence à confirmer</small></div>
        </div>
      </section>

      <section className="mobility-booking-wrap" id="reserver">
        <div className="mobility-section-intro"><span className="mobility-eyebrow">RÉSERVATION</span><h2>Où souhaitez-vous aller ?</h2><p>Indiquez votre trajet. Nous vous aiderons à confirmer la disponibilité et le prix final.</p></div>
        <form className="mobility-booking" onSubmit={requestRide}>
          <label>Votre nom<input required value={customerName} onChange={e=>setCustomerName(e.target.value)} maxLength={100} placeholder="Nom complet" /></label>
          <label>Votre téléphone<input required type="tel" value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)} maxLength={20} placeholder="77 000 00 00" /></label>
          <label>Type de service<select value={serviceType} onChange={e=>setServiceType(e.target.value as typeof serviceType)}><option value="taxi">Taxi</option><option value="chauffeur">Voiture avec chauffeur</option><option value="delivery">Livraison / thiak-thiak</option></select></label>
          <label>Lieu de départ<input required value={pickup} onChange={e => setPickup(e.target.value)} placeholder="Ex. : Liberté 6, Dakar" /></label>
          <button type="button" className="mobility-gps-button" onClick={()=>void capturePickupPosition()}>◎ {pickupPosition?"Position GPS enregistrée":"Utiliser ma position GPS pour le départ"}</button><small className="mobility-disclaimer">Enregistrez votre position lorsque vous êtes au lieu exact de départ afin que le chauffeur soit envoyé au bon endroit.</small>{pickupPosition&&<div className="mobility-gps-preview"><strong>✓ Point de départ GPS enregistré</strong><small>Latitude : {pickupPosition.latitude.toFixed(5)} · Longitude : {pickupPosition.longitude.toFixed(5)}</small><iframe title="Carte du point de départ" loading="lazy" referrerPolicy="no-referrer" src={`https://www.openstreetmap.org/export/embed.html?bbox=${pickupPosition.longitude-.008},${pickupPosition.latitude-.006},${pickupPosition.longitude+.008},${pickupPosition.latitude+.006}&layer=mapnik&marker=${pickupPosition.latitude},${pickupPosition.longitude}`}/><a href={`https://www.openstreetmap.org/?mlat=${pickupPosition.latitude}&mlon=${pickupPosition.longitude}#map=17/${pickupPosition.latitude}/${pickupPosition.longitude}`} target="_blank" rel="noreferrer">Vérifier le point sur la carte ↗</a><button type="button" onClick={()=>{setPickupPosition(null);setBookingNotice('Position effacée. Enregistrez le GPS à nouveau au départ.')}}>Effacer et enregistrer une nouvelle position</button></div>}
          <label>Destination<input required value={destination} onChange={e => setDestination(e.target.value)} placeholder="Ex. : Aéroport, Almadies..." /></label>
          <div className="mobility-form-row"><label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label><label>Heure<input type="time" value={time} onChange={e => setTime(e.target.value)} /></label></div>
          <div className="mobility-form-row"><label>Type de véhicule<select value={vehicle} onChange={e => setVehicle(e.target.value)}><option>Standard</option><option>Confort</option><option>Van</option></select></label><label>Passagers<select value={passengers} onChange={e => setPassengers(e.target.value)}>{['1','2','3','4','5','6','7'].map(n => <option key={n}>{n}</option>)}</select></label></div>
          <div className="mobility-fare"><span>Estimation indicative</span><strong>{fareLabel}</strong><small>{isAirport ? '* Prix de départ envisagé, péage inclus. Confirmation obligatoire.' : 'Le montant total sera communiqué avant toute confirmation.'}</small></div>
          <button type="submit" disabled={bookingState==='sending'}>{bookingState==='sending'?"Recherche…":"Demander cette course"} <span>↗</span></button>
          {bookingNotice&&<p className={bookingState==='error'?"mobility-form-error":"mobility-form-success"} role="status">{bookingNotice}</p>}
          {trackingUrl&&<p className="mobility-form-success"><a href={trackingUrl} target="_blank" rel="noreferrer">Ouvrir mon suivi GPS ↗</a> · <button type="button" onClick={()=>void navigator.clipboard.writeText(trackingUrl)}>Copier le lien</button></p>}
          <small className="mobility-disclaimer">Le GPS du départ est nécessaire pour trouver le chauffeur le plus proche. Une fois la course acceptée, le client suit son chauffeur sur une carte jusqu’à la fin du trajet.</small>
        </form>
      </section>

      <section className="mobility-services" id="fonctionnement-mob">
        <div className="mobility-section-intro"><span className="mobility-eyebrow">NOS SERVICES</span><h2>Un trajet pour chaque besoin.</h2></div>
        <div className="mobility-service-grid">
          <article><span>↗</span><h3>Courses en ville</h3><p>Dakar, Pikine, Guédiawaye et les quartiers environnants.</p></article>
          <article><span>✈</span><h3>Transfert aéroport</h3><p>Départs et arrivées à l'aéroport Blaise-Diagne, sur réservation.</p></article>
          <article><span>◷</span><h3>Réservation à l'avance</h3><p>Préparez vos déplacements professionnels ou personnels.</p></article>
          <article><span>▣</span><h3>Transport sur mesure</h3><p>Véhicules adaptés aux familles, groupes et besoins particuliers.</p></article>
        </div>
      </section>

      <section className="mobility-commission-policy">
        <div><span className="mobility-eyebrow">POUR NOS CHAUFFEURS PARTENAIRES</span><h2>Une commission simple et transparente.</h2><p>Au lancement, DAKAR SERVICES prévoit une commission de 3 % sur chaque course terminée. Aucun abonnement obligatoire n'est prévu.</p></div>
        <div className="mobility-commission-card"><strong>3 %</strong><span>Commission par course terminée</span><p>Le client peut payer en espèces, par Wave ou Orange Money. Pour les paiements en espèces, la commission est inscrite au relevé du chauffeur et doit être reversée.</p><p>Les commissions échues et non réglées pourront entraîner une suspension des nouvelles courses, après notification et possibilité de contestation. Le compte sera réactivé après confirmation du règlement.</p></div>
      </section>

      <section className="mobility-safety">
        <div><span className="mobility-eyebrow">LA CONFIANCE AVANT TOUT</span><h2>La sécurité n'est pas une option.</h2><p>Notre cahier des charges prévoit la vérification des chauffeurs et des véhicules, un code de démarrage de course, le partage du trajet et un canal d'assistance. Ces fonctions seront mises en service après développement et validation.</p></div>
        <div className="mobility-safety-list"><p><b>01</b> Vérification des documents</p><p><b>02</b> Prix connu avant le départ</p><p><b>03</b> Code de confirmation de course</p><p><b>04</b> Assistance et signalement</p></div>
      </section>

      <section className="mobility-driver" id="chauffeurs">
        <div><span className="mobility-eyebrow">ESPACE CHAUFFEURS</span><h2>Vous conduisez.<br /><em>Nous développons ensemble.</em></h2><p>Rejoignez le réseau de chauffeurs partenaires. Les candidatures seront étudiées avant toute activation.</p></div>
        <form onSubmit={driverContact} className="mobility-driver-form"><label>Nom complet<input name="name" required minLength={2} maxLength={100} placeholder="Votre nom" /></label><label>Téléphone<input name="phone" required type="tel" maxLength={20} placeholder="77 000 00 00" /></label><label>E-mail (facultatif)<input name="email" type="email" maxLength={160} placeholder="vous@exemple.com" /></label><label>Zone habituelle<input name="area" required maxLength={100} placeholder="Ex. : Pikine, Dakar..." /></label><label>Type de service<select name="serviceType" defaultValue="taxi"><option value="taxi">Taxi</option><option value="chauffeur">Voiture avec chauffeur</option><option value="delivery">Livraison / thiak-thiak</option></select></label><label>Véhicule<input name="car" required maxLength={160} placeholder="Marque, modèle et année" /></label><label className="mobility-honeypot" aria-hidden="true">Ne pas remplir<input name="website" tabIndex={-1} autoComplete="off" /></label><label className="mobility-consent"><input name="consent" type="checkbox" required /> J'accepte que DAKAR SERVICES utilise ces informations pour étudier ma candidature de chauffeur.</label><button type="submit" disabled={applicationState === 'sending'}>{applicationState === 'sending' ? 'Envoi en cours…' : 'Envoyer ma candidature'} <span>↗</span></button>{applicationState === 'sent' && <p className="mobility-form-success" role="status">{notice}</p>}{applicationState === 'error' && <p className="mobility-form-error" role="alert">Impossible d'enregistrer la demande pour le moment. Réessayez plus tard.</p>}<small>Cette première candidature ne demande pas encore de pièce d'identité. Les documents seront transmis plus tard via un espace sécurisé, après mise en place de la vérification.</small></form>
      </section>

      <section className="mobility-platform-note"><div><span className="mobility-eyebrow">UNE SEULE PLATEFORME</span><h2>Le site, Android et iPhone.</h2><p>Une même plateforme centrale pour les passagers, les chauffeurs et l'équipe DAKAR SERVICES. Les applications mobiles seront publiées après développement, tests et validation des comptes développeur.</p></div><div className="mobility-platform-badges"><span>◎ Site web</span><span>▶ Android</span><span>● iPhone</span></div></section>

      <footer className="mobility-footer"><Link to="/">← Retour à DAKAR SERVICES</Link><span>© {new Date().getFullYear()} DAKAR SERVICES MOBILITY · Dakar, Sénégal</span><a href={`https://wa.me/${WHATSAPP}`}>Contacter l'équipe ↗</a></footer>
    </main>
  )
}
