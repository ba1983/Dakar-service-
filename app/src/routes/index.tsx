import { useMemo, useState, type FormEvent } from 'react'
import { submitMechanicApplication } from '../lib/api/mechanic-applications.functions'
import { submitCarRentalApplication } from '../lib/api/car-rental-applications.functions'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  head: () => ({
    links: [{ rel: 'canonical', href: 'https://dakar-services.higgsfield.app/' }],
    meta: [
      { title: 'DAKAR SERVICES | Trouvez un professionnel à Dakar' },
      { name: 'description', content: 'Trouvez des services à Dakar : mobilité, livraison, restaurants, immobilier, voyages, commerces et professionnels de proximité. Une plateforme simple, pensée pour le Sénégal.' },
      { property: 'og:title', content: 'DAKAR SERVICES | Les bons services, près de vous' },
      { property: 'og:description', content: 'L’annuaire local pour trouver et faire connaître les services de proximité à Dakar.' },
      { property: 'og:url', content: 'https://dakar-services.higgsfield.app/' },
    ],
  }),
  component: HomePage,
})

const categories = [
  { id: 'telephone', icon: '▣', title: 'Téléphones', subtitle: 'Réparation, accessoires, dépannage', examples: 'Écran cassé · Batterie · Chargeur · Écouteurs', count: 'Réparation & accessoires' },
  { id: 'restaurant', icon: '♨', title: 'Restaurants', subtitle: 'Trouver un restaurant ou faire connaître son établissement', examples: 'Plats du jour · Menus · Commandes · Sur place', count: 'Restaurants & restauration' },
  { id: 'dibiterie', icon: '♨', title: 'Dibiteries', subtitle: 'Trouver une bonne dibiterie près de vous', examples: 'Dibi · Grillades · Brochettes · Livraison', count: 'Dibi & grillades' },
  { id: 'livraison', icon: '↗', title: 'Livreurs & courses', subtitle: 'Trouver un livreur ou proposer ses services', examples: 'Colis · Courses · Livraison express', count: 'Livraison & proximité' },
  { id: 'voiture', icon: '▰', title: 'Location de voitures', subtitle: 'Louer une voiture ou proposer son véhicule', examples: 'Voiture avec chauffeur · Sans chauffeur · Journée', count: 'Location & mobilité' },
  { id: 'vente-voitures', icon: '🚘', title: 'Vente de voitures', subtitle: 'Acheter ou vendre un véhicule à Dakar', examples: 'Voitures neuves · Occasions · Annonces', count: 'Vente automobile' },
  { id: 'immobilier', icon: '⌂', title: 'Immobilier', subtitle: 'Acheter, vendre ou louer un bien à Dakar', examples: 'Maisons à vendre · Terrains · Locations', count: 'Immobilier & logement' },
  { id: 'maisons-vente', icon: '🏠', title: 'Maisons à vendre', subtitle: 'Acheter ou proposer une maison à Dakar', examples: 'Maisons · Villas · Duplex · Photos et prix', count: 'Immobilier · Vente' },
  { id: 'terrains-vente', icon: '▧', title: 'Terrains à vendre', subtitle: 'Trouver ou proposer un terrain', examples: 'Surface en m² · Emplacement · Documents', count: 'Immobilier · Terrains' },
  { id: 'immobilier-location', icon: '⌂', title: 'Maisons & appartements à louer', subtitle: 'Louer ou proposer un logement', examples: 'Maisons · Appartements · Meublés · Mensuel', count: 'Immobilier · Location' },
  { id: 'maison', icon: '⌂', title: 'Maison & travaux', subtitle: 'Plombiers, électriciens et artisans', examples: 'Fuite d’eau · Installation · Dépannage', count: 'Maison & dépannage' },
  { id: 'transport', icon: '➜', title: 'Chauffeurs & transport', subtitle: 'Déplacements et transport de biens', examples: 'Chauffeur · Déménagement · Transport', count: 'Mobilité & transport' },
  { id: 'mecanicien', icon: '🔧', title: 'Mécaniciens & dépannage auto', subtitle: 'Un mécanicien se déplace en cas de panne, même la nuit', examples: 'Panne moteur · Batterie · Crevaison · Démarrage · Dépannage sur place', count: 'Dépannage automobile jour et nuit' },
  { id: 'beaute', icon: '✳', title: 'Beauté & coiffure', subtitle: 'Coiffure, soins et beauté', examples: 'Coiffeur · Maquillage · Soins', count: 'Beauté & bien-être' },
  { id: 'parfums', icon: '◈', title: 'Parfums & accessoires', subtitle: 'Parfums, mode et petits articles', examples: 'Parfums · Montres · Sacs · Cadeaux', count: 'Boutiques spécialisées' },
  { id: 'chambres', icon: '⌂', title: 'Chambres meublées', subtitle: 'Trouver ou proposer une chambre à Dakar', examples: 'Location · Courte durée · Longue durée', count: 'Logement & chambres meublées' },
  { id: 'commerce', icon: '▤', title: 'Boutiques & commerces', subtitle: 'Commerces et services du quartier', examples: 'Alimentation · Électronique · Divers', count: 'Commerces de quartier' },
  { id: 'autres', icon: '＋', title: 'Autres services', subtitle: 'Un besoin particulier à Dakar ?', examples: 'Services personnels · Aide · Autres métiers', count: 'Autres prestations' },
]

const REGISTRATION_WHATSAPP = '221762501482'

const steps = [
  { n: '01', title: 'Choisissez un service', text: 'Parcourez les catégories ou recherchez directement le professionnel dont vous avez besoin.' },
  { n: '02', title: 'Repérez un professionnel', text: 'Contactez directement le professionnel pour demander les informations utiles et confirmer sa disponibilité.' },
  { n: '03', title: 'Prenez contact', text: 'Échangez directement avec le prestataire pour confirmer le prix et la disponibilité.' },
]

function HomePage() {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [formMode, setFormMode] = useState<'provider' | 'room-search' | 'room-offer' | 'car-search' | 'car-offer' | 'delivery-search' | 'delivery-offer' | 'food-search' | 'food-offer' | 'car-sale-search' | 'car-sale-offer' | 'house-sale-search' | 'house-sale-offer' | 'land-sale-search' | 'land-sale-offer' | 'property-rent-search' | 'property-rent-offer' | 'mechanic-search' | 'mechanic-offer'>('provider')
  const [form, setForm] = useState({ name: '', service: '', area: '', phone: '', details: '' })
  const [notice, setNotice] = useState('')

  const selectedCategory = categories.find((item) => item.id === active)

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('fr')
    return categories.filter((item) => {
      const matchesQuery = !q || `${item.title} ${item.subtitle} ${item.examples} ${item.count}`.toLocaleLowerCase('fr').includes(q)
      return matchesQuery && (!active || item.id === active)
    })
  }, [query, active])

  function searchServices(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })
  }

  async function shareProvider(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (formMode === 'car-offer') {
      setNotice('Enregistrement de votre proposition de véhicule…')
      try {
        const result = await submitCarRentalApplication({ data: { ownerName: form.name, phone: form.phone, serviceArea: form.area, vehicleDescription: form.service, pricingAvailability: form.details, privacyConsent: true } })
        setNotice(`Votre proposition a bien été enregistrée. Référence : ${result.reference}. Notre équipe vérifiera les informations avant toute publication.`)
        return
      } catch (error) {
        setNotice(error instanceof Error ? error.message : 'Impossible d’enregistrer votre proposition. Réessayez.')
        return
      }
    }
    if (formMode === 'mechanic-offer') {
      setNotice('Envoi de votre candidature…')
      try {
        const result = await submitMechanicApplication({ data: { fullName: form.name, phone: form.phone, serviceArea: form.area, specialties: form.service, availability: form.details, privacyConsent: true } })
        setNotice(`Votre candidature a bien été enregistrée. Référence : ${result.reference}. Elle sera examinée par DAKAR SERVICES avant toute publication.`)
        return
      } catch (error) {
        setNotice(error instanceof Error ? error.message : 'Impossible d’enregistrer votre candidature. Réessayez.')
        return
      }
    }
    const mode = formMode as string
    const message = (() => {
      const common = [`Nom : ${form.name}`, `Quartier / zone : ${form.area}`, `Téléphone WhatsApp : ${form.phone}`]
      if (mode === 'mechanic-search') return ['Bonjour, j’ai besoin d’un mécanicien mobile via DAKAR SERVICES.', ...common, form.details ? `Panne et symptômes : ${form.details}` : '', 'Lieu exact ou position : à préciser par téléphone/WhatsApp. Merci de me mettre en contact avec un mécanicien disponible maintenant, y compris la nuit, et de m’indiquer le délai et le tarif de déplacement.'].filter(Boolean).join('\n')
      if (mode === 'mechanic-offer') return ['Bonjour, je souhaite proposer mes services de mécanicien mobile sur DAKAR SERVICES.', ...common, form.service ? `Spécialités et tarif de déplacement : ${form.service}` : '', form.details ? `Horaires, intervention de nuit, zones desservies et équipement : ${form.details}` : '', 'Merci de m’indiquer la procédure d’inscription et de vérification.'].filter(Boolean).join('\n')
      if (mode === 'house-sale-search') return ['Bonjour, je cherche une maison à acheter via DAKAR SERVICES.', ...common, form.details ? `Budget, nombre de chambres, surface et critères : ${form.details}` : '', 'Merci de me mettre en contact avec des vendeurs. Je vérifierai les documents et la propriété avant tout paiement.'].filter(Boolean).join('\n')
      if (mode === 'house-sale-offer') return ['Bonjour, je souhaite proposer une maison à vendre sur DAKAR SERVICES.', ...common, form.service ? `Prix demandé : ${form.service}` : '', form.details ? `Surface, chambres, état, titre foncier et description : ${form.details}` : '', 'Photos : à joindre dans WhatsApp après ouverture du message.'].filter(Boolean).join('\n')
      if (mode === 'land-sale-search') return ['Bonjour, je cherche un terrain à acheter via DAKAR SERVICES.', ...common, form.details ? `Budget, surface souhaitée et documents recherchés : ${form.details}` : '', 'Merci de me mettre en contact avec des vendeurs. Je ferai vérifier les documents avant tout paiement.'].filter(Boolean).join('\n')
      if (mode === 'land-sale-offer') return ['Bonjour, je souhaite proposer un terrain à vendre sur DAKAR SERVICES.', ...common, form.service ? `Prix demandé : ${form.service}` : '', form.details ? `Surface en m², type de document, titre foncier, bornage et description : ${form.details}` : '', 'Je peux envoyer les photos et documents sur WhatsApp.'].filter(Boolean).join('\n')
      if (mode === 'property-rent-search') return ['Bonjour, je cherche une maison ou un appartement à louer via DAKAR SERVICES.', ...common, form.details ? `Budget mensuel, nombre de chambres, meublé ou non et date d’entrée : ${form.details}` : '', 'Merci de me proposer des logements.'].filter(Boolean).join('\n')
      if (mode === 'property-rent-offer') return ['Bonjour, je souhaite proposer une maison ou un appartement à louer sur DAKAR SERVICES.', ...common, form.service ? `Loyer mensuel : ${form.service}` : '', form.details ? `Type, surface, chambres, meublé ou non, disponibilité et conditions : ${form.details}` : '', 'Je peux envoyer les photos sur WhatsApp.'].filter(Boolean).join('\n')
      if (mode === 'room-search') return ['Bonjour, je cherche une chambre meublée à Dakar via DAKAR SERVICES.', ...common, form.details ? `Budget, durée, date d’arrivée : ${form.details}` : '', 'Merci de me mettre en contact avec des propriétaires. Je vérifierai le logement avant tout paiement.'].filter(Boolean).join('\n')
      if (mode === 'room-offer') return ['Bonjour, je propose une chambre meublée sur DAKAR SERVICES.', ...common, form.service ? `Prix et type de location : ${form.service}` : '', form.details ? `Équipements, description et disponibilité : ${form.details}` : '', 'Je peux envoyer les photos sur WhatsApp.'].filter(Boolean).join('\n')
      if (mode === 'car-search') return ['Bonjour, je cherche une voiture à louer à Dakar via DAKAR SERVICES.', ...common, form.details ? `Modèle souhaité, dates, budget et chauffeur ou sans chauffeur : ${form.details}` : '', 'Merci de me proposer des véhicules disponibles.'].filter(Boolean).join('\n')
      if (mode === 'car-sale-search') return ['Bonjour, je cherche une voiture à acheter via DAKAR SERVICES.', ...common, form.details ? `Marque, modèle, année, budget et critères : ${form.details}` : '', 'Merci de me mettre en contact avec des vendeurs. Je vérifierai le véhicule et les documents avant paiement.'].filter(Boolean).join('\n')
      if (mode === 'car-sale-offer') return ['Bonjour, je souhaite publier une annonce de vente de voiture sur DAKAR SERVICES.', ...common, form.service ? `Marque, modèle et prix : ${form.service}` : '', form.details ? `Année, kilométrage, état et détails : ${form.details}` : '', 'Je peux envoyer les photos et les documents du véhicule sur WhatsApp.'].filter(Boolean).join('\n')
      if (mode === 'car-offer') return ['Bonjour, je propose une voiture à louer sur DAKAR SERVICES.', ...common, form.service ? `Véhicule et tarif : ${form.service}` : '', form.details ? `Année, carburant (essence/gasoil), boîte (automatique/manuelle), disponibilité et chauffeur : ${form.details}` : '', 'Photos du véhicule : à joindre dans WhatsApp.'].filter(Boolean).join('\n')
      if (mode === 'delivery-search') return ['Bonjour, je cherche un livreur à Dakar via DAKAR SERVICES.', ...common, form.details ? `Type de livraison, départ, destination et budget : ${form.details}` : '', 'Merci de me mettre en contact avec un livreur disponible.'].filter(Boolean).join('\n')
      if (mode === 'food-search') return [`Bonjour, je cherche un ${form.service || 'restaurant ou une dibiterie'} à Dakar via DAKAR SERVICES.`, ...common, form.details ? `Quartier, type de plat, budget et livraison ou sur place : ${form.details}` : '', 'Merci de me recommander des établissements.'].filter(Boolean).join('\n')
      if (mode === 'food-offer') return [`Bonjour, je souhaite inscrire mon ${form.service || 'restaurant ou ma dibiterie'} sur DAKAR SERVICES.`, ...common, form.service ? `Plats et prix : ${form.service}` : '', form.details ? `Adresse précise, horaires, livraison possible (oui/non), frais et zones desservies : ${form.details}` : '', 'Photos des plats et du menu : à joindre dans WhatsApp après ouverture du message.'].filter(Boolean).join('\n')
      if (mode === 'delivery-offer') return ['Bonjour, je propose des services de livraison sur DAKAR SERVICES.', ...common, form.service ? `Moyen de transport et tarif : ${form.service}` : '', form.details ? `Zones couvertes, horaires et types de colis : ${form.details}` : '', 'Merci de me contacter pour vérifier mon inscription.'].filter(Boolean).join('\n')
      return ['Bonjour, je souhaite proposer mon activité sur DAKAR SERVICES.', ...common, `Service : ${form.service}`, form.details ? `Description : ${form.details}` : '', 'Merci de me contacter pour la suite de mon inscription.'].filter(Boolean).join('\n')
    })()
    const url = `https://wa.me/${REGISTRATION_WHATSAPP}?text=${encodeURIComponent(message)}`
    window.open(url, '_blank', 'noopener,noreferrer')
    setNotice('WhatsApp va s’ouvrir sur le numéro officiel de DAKAR SERVICES (+221 76 250 14 82). Vérifiez votre message puis appuyez sur Envoyer.')
  }

  const mode = formMode as string
  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#accueil" aria-label="DAKAR SERVICES, accueil">
          <img className="brand-logo" src="/dakar-services-logo.svg" alt="DAKAR SERVICES" />
        </a>
        <nav className="desktop-nav" aria-label="Navigation principale">
          <a href="/annuaire">Annuaire</a>
          <a href="#services">Services</a>
          <a href="#modules-futurs">Nos univers</a>
          <a href="/mobilite">Mobilité</a>
          <a href="/affiliation">Bons plans</a>
          <a href="/partenaires">Espace partenaires</a>
        </nav>
        <a className="header-cta" href="/compte">Mon espace <span>↗</span></a>
      </header>

      <section className="hero" id="accueil">
        <div className="hero-copy">
          <div className="eyebrow"><span className="live-dot" /> LA PLATEFORME MULTISERVICES DE DAKAR</div>
          <h1>DAKAR <em>SERVICES</em><br />Tout en un endroit.</h1>
          <p className="hero-intro">Transport, livraison, services, commerces, annonces et opportunités : explorez Dakar depuis une seule plateforme, pensée pour votre téléphone.</p>
          <form className="search-panel" onSubmit={searchServices}>
            <label htmlFor="service-search">De quel service avez-vous besoin ?</label>
            <div className="search-row">
              <span className="search-icon" aria-hidden="true">⌕</span>
              <input id="service-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ex. taxi, livraison, commerce, service…" />
              <button type="submit">Rechercher <span>→</span></button>
            </div>
          </form>
          <div className="hero-foot"><span>Pour les habitants</span><i /> <span>Pour les professionnels</span><i /> <span>100 % local</span></div>
        </div>
        <div className="hero-art" aria-label="Illustration graphique aux couleurs de Dakar.">
          <img className="hero-art-base" src="/images/dakar-coast.jpg" alt="Vue de la côte et de la ville de Dakar" />
        </div>
        <div className="art-note hero-art-note"><span className="note-icon" aria-hidden="true" /><span><b>DAKAR, ENSEMBLE.</b><small>Vos services, en un seul endroit</small></span></div>
        <div className="hero-bottom"><span>01 / 03</span><span className="hero-line" /><span>PROXIMITÉ · CONFIANCE · SIMPLICITÉ</span></div>
      </section>

      <section className="trust-strip" aria-label="Les avantages de Dakar Services">
        <div><span className="strip-number">01</span><b>Simple à utiliser</b><small>Depuis votre téléphone</small></div>
        <div><span className="strip-number">02</span><b>Proche de vous</b><small>Les quartiers de Dakar</small></div>
        <div><span className="strip-number">03</span><b>Contact direct</b><small>Échangez avec le prestataire</small></div>
        <div><span className="strip-number">04</span><b>Ouvert à tous</b><small>Habitants et professionnels</small></div>
      </section>

      <section className="quick-access section-wrap" aria-label="Accès rapides aux services">
        <div className="quick-access-heading"><div><span className="eyebrow">DAKAR SERVICES · EN UN CLIC</span><h2>Que souhaitez-vous <em>faire aujourd’hui ?</em></h2></div><p>Accédez directement aux services les plus recherchés, depuis votre téléphone.</p></div>
        <div className="quick-access-grid visual-service-grid">
          <a className="quick-access-card visual-service-card" href="/commandes"><img className="quick-access-photo" src="/images/restaurant-thieb.jpg" alt="Plat de thiéboudienne sénégalais"/><span className="visual-service-copy"><b>Restaurants</b><small>Commandez vos plats à Dakar</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card" href="#services" onClick={() => { setQuery('livraison'); setActive(''); }}><img className="quick-access-photo" src="/images/delivery-moto.jpg" alt="Livreur à moto dans Dakar"/><span className="visual-service-copy"><b>Livraison</b><small>Repas, colis et courses</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card" href="/mobilite"><img className="quick-access-photo" src="/images/transport-taxi.jpg" alt="Taxi pour les déplacements à Dakar"/><span className="visual-service-copy"><b>Transport</b><small>Réservez un chauffeur</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card" href="#services" onClick={() => { setQuery('location de voitures'); setActive(''); }}><img className="quick-access-photo" src="/images/car-rental.jpg" alt="Voiture proposée à la location"/><span className="visual-service-copy"><b>Location de voiture</b><small>Louez facilement un véhicule</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card" href="#services" onClick={() => { setQuery('maison'); setActive(''); }}><img className="quick-access-photo" src="/images/house-real-estate.jpg" alt="Maison moderne à Dakar"/><span className="visual-service-copy"><b>Immobilier</b><small>Achat, vente et location</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card" href="#services" onClick={() => { setQuery('maison travaux'); setActive(''); }}><img className="quick-access-photo" src="/images/home-services.jpg" alt="Professionnel réalisant un service à domicile"/><span className="visual-service-copy"><b>Services à domicile</b><small>Plomberie, électricité, climatisation</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card" href="#mecaniciens"><img className="quick-access-photo" src="/images/mechanic-night.jpg" alt="Mécanicien intervenant sur une voiture en panne la nuit"/><span className="visual-service-copy"><b>Dépannage auto 24h/24</b><small>Mécanicien mobile, même la nuit</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card" href="#services" onClick={() => { setQuery('boutiques'); setActive(''); }}><img className="quick-access-photo" src="/images/shop-products.jpg" alt="Produits et accessoires en boutique"/><span className="visual-service-copy"><b>Boutiques</b><small>Téléphones, accessoires, parfums</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card" href="#services" onClick={() => { setQuery('livraison colis'); setActive(''); }}><img className="quick-access-photo" src="/images/parcel-delivery.jpg" alt="Colis prêts pour livraison"/><span className="visual-service-copy"><b>Colis & Express</b><small>Envoi et réception de colis</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card future-service-card" href="#modules-futurs"><span className="future-service-emoji">💼</span><span className="visual-service-copy"><b>Emploi</b><small>Offres et opportunités</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card future-service-card" href="#modules-futurs"><span className="future-service-emoji">📣</span><span className="visual-service-copy"><b>Petites annonces</b><small>Vendre, acheter, louer</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card future-service-card" href="#modules-futurs"><span className="future-service-emoji">🌴</span><span className="visual-service-copy"><b>Tourisme</b><small>Découvrir le Sénégal</small></span><i>›</i></a>
          <a className="quick-access-card visual-service-card future-service-card" href="#modules-futurs"><span className="future-service-emoji">🤖</span><span className="visual-service-copy"><b>Assistant IA</b><small>Votre guide intelligent</small></span><i>›</i></a>
        </div>
      </section>

      <section className="future-modules section-wrap" id="modules-futurs">
        <div className="future-modules-heading"><span className="eyebrow">UNE PLATEFORME QUI GRANDIT</span><h2>Plus de services.<br/><em>Un seul point de départ.</em></h2><p>Nous développons progressivement ces univers. Les modules emploi, annonces, tourisme et assistant intelligent seront activés au fur et à mesure de leur préparation.</p></div>
        <div className="future-modules-grid"><article><span>💼</span><b>Emploi</b><small>Offres et candidatures</small></article><article><span>📣</span><b>Annonces</b><small>Vente, achat et location</small></article><article><span>🌴</span><b>Tourisme</b><small>Voyages et activités</small></article><article><span>🤖</span><b>Assistant IA</b><small>Recherche et orientation</small></article></div>
      </section>

      <section className="services-section section-wrap" id="services">
        <div className="section-heading">
          <div><div className="eyebrow">L’OFFRE DE PROXIMITÉ</div><h2>Qu’est-ce qu’on<br /><em>peut faire pour vous ?</em></h2></div>
          <p>Des petits dépannages aux services du quotidien, explorez les activités disponibles près de chez vous.</p>
        </div>
        <div className="filter-row">
          <span>{filtered.length} catégories</span>
          <button className={!active ? 'filter-chip selected' : 'filter-chip'} onClick={() => setActive('')}>Tout voir</button>
          {active && <button className="filter-chip clear-chip" onClick={() => setActive('')}>Effacer le filtre ×</button>}
        </div>
        <div className="category-grid">
          {filtered.map((item, index) => (
            <button aria-pressed={active === item.id} className={`category-card card-${index % 4}${active === item.id ? ' selected' : ''}`} key={item.id} onClick={() => { setActive(item.id); setQuery(''); }}>
              <span className="category-top"><span className="category-icon" aria-hidden="true">{item.icon}</span><span className="card-arrow">↗</span></span>
              <span className="category-title">{item.title}</span>
              <span className="category-subtitle">{item.subtitle}</span>
              <span className="category-examples">{item.examples}</span>
            </button>
          ))}
        </div>
        {selectedCategory && <div className="selected-category"><div><span className="selected-kicker">CATÉGORIE SÉLECTIONNÉE</span><h3>{selectedCategory.title}</h3><p>{selectedCategory.examples}. Les profils des professionnels seront affichés ici au fur et à mesure de leur inscription.</p></div><button onClick={() => { setFormMode('provider'); setForm({ ...form, service: selectedCategory.title }); setShowForm(true); setNotice(''); }}>Proposer un professionnel <span>↗</span></button></div>}
        {filtered.length === 0 && <div className="empty-state"><b>Aucune catégorie trouvée.</b><span>Essayez un autre mot, par exemple « chauffeur » ou « coiffure ».</span><button onClick={() => { setQuery(''); setActive(''); }}>Voir toutes les catégories</button></div>}
        <div className="directory-note"><span className="note-star">✳</span><p><b>Vous ne trouvez pas encore votre prestataire ?</b><br />L’annuaire s’enrichit au fur et à mesure des inscriptions des professionnels de Dakar.</p><a href="#professionnels">Ajouter une activité <span>↗</span></a></div>
        <div className="room-request-panel"><div><span className="eyebrow">LOGEMENT À DAKAR</span><h3>Chambres meublées : cherchons ensemble.</h3><p>Vous cherchez un logement ou vous avez une chambre à louer ? Envoyez-nous directement votre demande ou votre offre sur WhatsApp.</p><div className="room-actions"><button className="join-button" onClick={() => { setFormMode('room-search'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je cherche une chambre <span>↗</span></button><button className="room-owner-button" onClick={() => { setFormMode('room-offer'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je propose une chambre <span>↗</span></button></div></div></div>
        <div className="room-request-panel property-platform-panel"><div><span className="eyebrow">IMMOBILIER À DAKAR · MAISONS À VENDRE</span><h3>Vous cherchez ou vendez une maison ?</h3><p>Présentez les maisons avec photos, prix, quartier, superficie et nombre de chambres. Les propriétaires et agences peuvent proposer leurs biens.</p><div className="room-actions"><button className="join-button" onClick={() => { setFormMode('house-sale-search'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je cherche une maison <span>↗</span></button><button className="room-owner-button" onClick={() => { setFormMode('house-sale-offer'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je vends une maison <span>↗</span></button></div></div></div>
        <div className="room-request-panel property-platform-panel"><div><span className="eyebrow">IMMOBILIER À DAKAR · TERRAINS À VENDRE</span><h3>Vous cherchez ou vendez un terrain ?</h3><p>Indiquez la superficie en m², le prix, la zone et les informations sur les documents disponibles. Les annonces devront être contrôlées avant toute transaction.</p><div className="room-actions"><button className="join-button" onClick={() => { setFormMode('land-sale-search'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je cherche un terrain <span>↗</span></button><button className="room-owner-button" onClick={() => { setFormMode('land-sale-offer'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je vends un terrain <span>↗</span></button></div></div></div>
        <div className="room-request-panel property-platform-panel"><div><span className="eyebrow">IMMOBILIER À DAKAR · LOCATIONS</span><h3>Vous cherchez ou proposez un logement ?</h3><p>Maisons et appartements à louer, meublés ou non. Précisez le loyer, le nombre de chambres, les équipements et la disponibilité.</p><div className="room-actions"><button className="join-button" onClick={() => { setFormMode('property-rent-search'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je cherche à louer <span>↗</span></button><button className="room-owner-button" onClick={() => { setFormMode('property-rent-offer'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je propose une location <span>↗</span></button></div></div></div>
        <div className="room-request-panel"><div><span className="eyebrow">VENTE DE VOITURES À DAKAR</span><h3>Vous cherchez ou vous vendez une voiture ?</h3><p>Consultez les annonces à venir ou proposez votre véhicule avec sa marque, son modèle, son année, son kilométrage, son prix et ses photos.</p><div className="room-actions"><button className="join-button" onClick={() => { setFormMode('car-sale-search'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je cherche à acheter <span>↗</span></button><button className="room-owner-button" onClick={() => { setFormMode('car-sale-offer'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je vends une voiture <span>↗</span></button></div></div></div>
        <div className="room-request-panel" id="location-voiture"><div><span className="eyebrow">LOCATION DE VOITURES À DAKAR</span><h3>Besoin d’une voiture ou vous en louez une ?</h3><p>Indiquez les dates, le budget et si vous souhaitez un chauffeur. Les propriétaires peuvent aussi proposer leur véhicule.</p><div className="room-actions"><a className="join-button" href="/reserver-voiture">Je cherche une voiture <span>↗</span></a><button className="room-owner-button" onClick={() => { setFormMode('car-offer'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je propose une voiture <span>↗</span></button></div></div></div>
        <div className="room-request-panel mechanic-emergency-panel" id="mecaniciens"><div><span className="eyebrow">DÉPANNAGE AUTO · JOUR & NUIT</span><h3>Une panne sur la route, même en pleine nuit ?</h3><p>Un mécanicien mobile pourra se déplacer jusqu’à vous à Dakar pour diagnostiquer la panne et, si possible, réparer sur place : batterie, démarrage, crevaison, problème électrique ou mécanique. Si le véhicule ne peut pas être réparé sur place, une orientation vers un remorquage pourra être proposée.</p><div className="mechanic-service-tags"><span>Batterie</span><span>Crevaison</span><span>Panne moteur</span><span>Démarrage</span><span>Électricité auto</span></div><div className="room-actions"><button className="join-button" onClick={() => { setFormMode('mechanic-search'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>J’ai une panne, trouver un mécanicien <span>↗</span></button><button className="room-owner-button" onClick={() => { setFormMode('mechanic-offer'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je suis mécanicien, proposer mes services <span>↗</span></button></div><small className="mechanic-note">Service en cours de mise en place : la disponibilité 24h/24 dépendra des mécaniciens inscrits et confirmés. Une demande envoyée ne garantit pas encore une intervention immédiate.</small></div></div>
        <div className="room-request-panel"><div><span className="eyebrow">RESTAURANTS & DIBITERIES À DAKAR</span><h3>Envie d’un bon repas ?</h3><p>Trouvez un restaurant ou une dibiterie, ou faites connaître votre établissement. Précisez votre quartier, les plats proposés et si vous faites la livraison.</p><div className="room-actions"><button className="join-button" onClick={() => { setFormMode('food-search'); setForm({ name: '', service: 'restaurant ou dibiterie', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je cherche où manger <span>↗</span></button><button className="room-owner-button" onClick={() => { setFormMode('food-offer'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Je propose mes plats <span>↗</span></button></div></div></div>

        <div className="room-request-panel delivery-platform-panel" id="inscription-livreur"><div><span className="eyebrow">LIVRAISON AVEC GÉOLOCALISATION</span><h3>Trouvez un livreur proche de vous.</h3><p>Pour une demande de livraison, le client peut partager sa position depuis l’espace Mobilité. La plateforme peut proposer la course aux livreurs validés, connectés et géolocalisés à proximité. Le suivi GPS fonctionne pendant une course active, sous réserve que le livreur garde la localisation et Internet activés.</p><div className="delivery-spaces"><div><b>ESPACE CLIENT</b><span>Demander une livraison avec GPS</span><a className="join-button" href="/mobilite">Demander un livreur <span>↗</span></a></div><div><b>ESPACE LIVREUR</b><span>Proposer ses services</span><button className="room-owner-button" onClick={() => { setFormMode('delivery-offer'); setForm({ name: '', service: '', area: '', phone: '', details: '' }); setShowForm(true); setNotice(''); }}>Devenir livreur <span>↗</span></button></div></div></div></div>
      </section>

      <section className="travel-section section-wrap" id="voyages">
        <div className="travel-heading">
          <span className="eyebrow">NOUVEAU SERVICE · VOYAGES</span>
          <h2>Préparez votre prochain voyage avec <em>DAKAR SERVICES.</em></h2>
          <p>Demandez un billet d’avion, comparez les propositions de nos agences partenaires et bénéficiez d’un accompagnement jusqu’à la confirmation.</p>
        </div>
        <div className="travel-grid">
          <article className="travel-card travel-main-card">
            <span className="travel-icon">✈</span>
            <span className="travel-kicker">POUR LES VOYAGEURS</span>
            <h3>Vous cherchez un billet d’avion ?</h3>
            <p>Indiquez votre destination, vos dates et le nombre de passagers. Nous transmettrons votre demande à un partenaire pour vérifier les tarifs et les disponibilités.</p>
            <a className="join-button" href={`https://wa.me/${REGISTRATION_WHATSAPP}?text=${encodeURIComponent('Bonjour DAKAR SERVICES, je souhaite demander un billet d’avion.\nDépart : Dakar\nDestination :\nDate aller :\nDate retour (si applicable) :\nNombre de passagers :\nClasse :\nNom et téléphone :\nMerci de me proposer les options disponibles et le prix total.')}`} target="_blank" rel="noreferrer">Demander un billet <span>↗</span></a>
            <small>La demande ne constitue pas une réservation. Le tarif et la disponibilité seront confirmés avant tout paiement.</small>
          </article>
          <article className="travel-card">
            <span className="travel-icon">◎</span>
            <span className="travel-kicker">POUR LES AGENCES</span>
            <h3>Vous êtes une agence de voyages ?</h3>
            <p>Devenez partenaire pour recevoir des demandes de voyageurs et convenir d’une commission ou d’un tarif de service avec DAKAR SERVICES.</p>
            <a className="room-owner-button" href={`https://wa.me/${REGISTRATION_WHATSAPP}?text=${encodeURIComponent('Bonjour DAKAR SERVICES, je représente une agence de voyages et je souhaite discuter d’un partenariat pour les billets d’avion.\nNom de l’agence :\nVille :\nContact :\nServices proposés :')}`} target="_blank" rel="noreferrer">Devenir partenaire <span>↗</span></a>
          </article>
        </div>
        <div className="travel-revenue">
          <div><b>01 · Billetterie</b><span>Commission ou marge convenue avec l’agence partenaire après vente confirmée.</span></div>
          <div><b>02 · Assistance</b><span>Frais de recherche ou d’accompagnement annoncés au client avant validation.</span></div>
          <div><b>03 · Partenariats</b><span>Commissions possibles sur hôtels, transferts aéroport et autres services réservés.</span></div>
        </div>
        <p className="travel-note">DAKAR SERVICES agit d’abord comme intermédiaire de mise en relation. Les billets sont émis par un fournisseur ou une agence habilitée. Aucun paiement ne doit être effectué avant confirmation écrite du prix, des conditions et de l’identité du vendeur.</p>
      </section>

      <section className="how-section" id="fonctionnement">
        <div className="how-inner section-wrap">
          <div className="how-title"><h2>Le service qu’il vous faut,<br /><em>sans perdre du temps.</em></h2><p>DAKAR SERVICES rapproche les habitants et les professionnels pour faciliter les échanges du quotidien.</p></div>
          <div className="steps-list">{steps.map((step) => <div className="step" key={step.n}><span className="step-number">{step.n}</span><div><h3>{step.title}</h3><p>{step.text}</p></div><span className="step-arrow">↗</span></div>)}</div>
        </div>
      </section>

      <section className="join-section section-wrap" id="professionnels">
        <div className="join-art"><img src="/assets/join-community.svg" alt="Illustration de professionnels qui développent leurs activités ensemble" /></div>
        <div className="join-copy"><h2>Faites connaître<br /><em>votre savoir-faire.</em></h2><p>Vous êtes réparateur, chauffeur, artisan, commerçant ou prestataire ? Préparez votre fiche et partagez-la sur WhatsApp pour rejoindre l’annuaire.</p><button className="join-button" onClick={() => { setFormMode('provider'); setShowForm(true); setNotice(''); }}>Présenter mon activité <span>↗</span></button><small>Inscription gratuite au lancement. Votre demande est transmise à DAKAR SERVICES ; elle ne publie pas automatiquement une annonce.</small></div>
      </section>

      <section className="closing-band"><div className="closing-inner"><span>DAKAR SERVICES</span><p>Les services de Dakar.<br /><b>Vos services, en un seul endroit.</b></p><a href="#services">Explorer l’annuaire ↗</a></div></section>

      <footer className="site-footer"><a className="brand footer-brand" href="#accueil"><img className="brand-logo" src="/dakar-services-logo.svg" alt="DAKAR SERVICES" /></a><span>Un annuaire local, pensé pour Dakar.</span><a href="/compte">Mon espace client et professionnel</a><a className="admin-footer-link" href="/admin">Espace administrateur ↗</a><span className="copyright">© {new Date().getFullYear()} DAKAR SERVICES</span></footer>

      {showForm && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}><section className="provider-modal" role="dialog" aria-modal="true" aria-labelledby="provider-title"><button className="modal-close" onClick={() => setShowForm(false)} aria-label="Fermer">×</button><div className="eyebrow">{mode.startsWith('room-') || mode.startsWith('house-') || mode.startsWith('land-') || mode.startsWith('property-') ? 'IMMOBILIER À DAKAR' : mode.startsWith('car-sale-') ? 'VENTE DE VOITURES' : mode.startsWith('car-') ? 'LOCATION DE VOITURES' : mode.startsWith('delivery-') ? 'LIVRAISON À DAKAR' : mode.startsWith('food-') ? 'RESTAURANTS & DIBITERIES' : mode.startsWith('mechanic-') ? 'DÉPANNAGE AUTO · JOUR & NUIT' : 'REJOINDRE L’ANNUAIRE'}</div><h2 id="provider-title">{mode === 'house-sale-search' ? 'Trouvez une maison à acheter.' : mode === 'house-sale-offer' ? 'Proposez une maison à vendre.' : mode === 'land-sale-search' ? 'Trouvez un terrain à acheter.' : mode === 'land-sale-offer' ? 'Proposez un terrain à vendre.' : mode === 'property-rent-search' ? 'Trouvez un logement à louer.' : mode === 'property-rent-offer' ? 'Proposez un logement à louer.' : mode === 'house-sale-search' ? 'Trouvez une maison à acheter.' : mode === 'house-sale-offer' ? 'Proposez une maison à vendre.' : mode === 'land-sale-search' ? 'Trouvez un terrain à acheter.' : mode === 'land-sale-offer' ? 'Proposez un terrain à vendre.' : mode === 'property-rent-search' ? 'Trouvez un logement à louer.' : mode === 'property-rent-offer' ? 'Proposez un logement à louer.' : mode === 'room-search' ? 'Trouvez une chambre meublée.' : mode === 'room-offer' ? 'Proposez votre chambre.' : mode === 'car-search' ? 'Trouvez une voiture à louer.' : mode === 'car-offer' ? 'Proposez votre voiture à louer.' : mode === 'car-sale-search' ? 'Trouvez une voiture à acheter.' : mode === 'car-sale-offer' ? 'Publiez votre annonce de vente.' : mode === 'delivery-search' ? 'Trouvez un livreur disponible.' : mode === 'delivery-offer' ? 'Proposez vos services de livraison.' : mode === 'food-search' ? 'Trouvez un restaurant ou une dibiterie.' : mode === 'food-offer' ? 'Faites connaître votre établissement.' : mode === 'mechanic-search' ? 'Trouvez un mécanicien mobile.' : mode === 'mechanic-offer' ? 'Proposez vos interventions sur place.' : 'Présentez votre activité.'}</h2><p className="modal-intro">{mode.startsWith('house-') || mode.startsWith('land-') || mode.startsWith('property-') ? 'Votre demande immobilière sera envoyée directement sur WhatsApp.' : mode.startsWith('room-') || mode.startsWith('house-') || mode.startsWith('land-') || mode.startsWith('property-rent-') ? 'Votre demande immobilière sera envoyée au WhatsApp officiel de DAKAR SERVICES.' : mode.startsWith('car-sale-') ? 'Votre demande de vente ou d’achat sera envoyée directement sur WhatsApp.' : mode.startsWith('car-') ? 'Votre demande de location de voiture sera envoyée directement sur WhatsApp.' : mode.startsWith('delivery-') ? 'Votre demande de livraison sera envoyée directement sur WhatsApp.' : mode.startsWith('food-') ? 'Votre demande concernant un restaurant ou une dibiterie sera envoyée directement sur WhatsApp.' : mode === 'car-offer' ? 'Votre proposition sera enregistrée et examinée par notre équipe avant toute publication.' : mode === 'mechanic-offer' ? 'Votre candidature sera enregistrée et examinée par notre équipe avant toute publication.' : mode === 'mechanic-search' ? 'Votre demande de dépannage mobile sera envoyée au WhatsApp officiel de DAKAR SERVICES. La disponibilité sera confirmée avant tout déplacement.' : 'Remplissez les informations ci-dessous. Votre demande sera envoyée directement au WhatsApp officiel de DAKAR SERVICES.'}</p><form onSubmit={shareProvider} className="provider-form"><label>{mode.endsWith('-offer') ? 'Votre nom ou nom de votre entreprise' : mode === 'provider' ? 'Votre nom ou nom commercial' : 'Votre nom'}<input required maxLength={90} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex. Atelier Mamadou" /></label>{!['room-search', 'house-sale-search', 'land-sale-search', 'land-sale-search', 'property-rent-search', 'car-search', 'car-sale-search', 'delivery-search', 'food-search', 'mechanic-search'].includes(mode) && <label>{mode === 'house-sale-offer' || mode === 'land-sale-offer' ? 'Prix de vente demandé (FCFA)' : mode === 'property-rent-offer' ? 'Loyer mensuel demandé (FCFA)' : mode === 'house-sale-offer' || mode === 'land-sale-offer' ? 'Prix demandé (FCFA)' : mode === 'property-rent-offer' ? 'Loyer mensuel (FCFA)' : mode === 'room-offer' ? 'Prix et type de location' : mode === 'car-offer' ? 'Modèle du véhicule et tarif de location' : mode === 'car-sale-offer' ? 'Marque, modèle et prix de vente (FCFA)' : mode === 'delivery-offer' ? 'Moyen de transport et tarif' : mode === 'food-offer' ? 'Nom de l’établissement et plats avec prix (FCFA)' : mode === 'mechanic-offer' ? 'Spécialités et tarif de déplacement (FCFA)' : mode.startsWith('food-') ? 'Type d’établissement' : 'Votre service'}<input required maxLength={90} value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })} placeholder={mode === 'room-offer' ? 'Ex. 120 000 FCFA / mois' : mode === 'car-offer' ? 'Ex. Toyota Yaris, 35 000 FCFA / jour' : mode === 'delivery-offer' ? 'Ex. Moto, tarif selon distance' : 'Ex. Réparation téléphone'} /></label>}<label>{mode === 'room-search' || mode === 'house-sale-search' || mode === 'land-sale-search' || mode === 'property-rent-search' || mode === 'car-search' || mode === 'car-sale-search' || mode === 'delivery-search' || mode === 'food-search' ? 'Dans quel quartier ou quelle zone ?' : mode.startsWith('house-') ? 'Dans quel quartier se trouve la maison ?' : mode.startsWith('land-') ? 'Où se trouve le terrain ?' : mode.startsWith('property-') ? 'Dans quel quartier se trouve le logement ?' : mode === 'house-sale-offer' || mode === 'land-sale-offer' || mode === 'property-rent-offer' ? 'Où se trouve le bien immobilier ?' : mode === 'room-offer' ? 'Dans quel quartier se trouve la chambre ?' : mode === 'car-offer' || mode === 'car-sale-offer' ? 'Où se trouve le véhicule ?' : mode === 'delivery-offer' ? 'Votre quartier de départ' : mode === 'food-offer' ? 'Adresse et quartier de votre établissement' : mode.startsWith('mechanic-') ? 'Votre quartier ou zone d’intervention à Dakar' : 'Votre quartier à Dakar'}<input required maxLength={80} value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="Ex. Parcelles Assainies" /></label><label>Votre numéro WhatsApp<input required type="tel" maxLength={25} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Ex. +221 77 000 00 00" /></label><label>{mode === 'house-sale-search' ? 'Budget, superficie et nombre de chambres' : mode === 'house-sale-offer' ? 'Superficie, chambres, état et documents disponibles (titre foncier, bail…)'  : mode === 'land-sale-search' ? 'Budget, superficie souhaitée et critères' : mode === 'land-sale-offer' ? 'Superficie en m², titre foncier/bail/délibération et description' : mode === 'property-rent-search' ? 'Budget, durée et nombre de chambres' : mode === 'property-rent-offer' ? 'Type, chambres, équipements et disponibilité' : mode === 'house-sale-search' ? 'Budget, surface et nombre de chambres souhaités' : mode === 'house-sale-offer' ? 'Surface, chambres, état et documents disponibles' : mode === 'land-sale-search' ? 'Budget, surface en m² et documents souhaités' : mode === 'land-sale-offer' ? 'Surface en m², titre foncier, délibération ou autres documents' : mode === 'property-rent-search' ? 'Budget mensuel, chambres, meublé ou non et date d’entrée' : mode === 'property-rent-offer' ? 'Surface, chambres, meublé ou non et disponibilité' : mode === 'room-search' ? 'Budget, durée et date d’arrivée' : mode === 'room-offer' ? 'Équipements et disponibilité' : mode === 'car-search' ? 'Dates, budget, modèle et chauffeur ou sans chauffeur' : mode === 'car-sale-search' ? 'Marque, modèle, budget et année souhaitée' : mode === 'car-sale-offer' ? 'Année, kilométrage, essence ou gasoil, boîte automatique ou manuelle, état' : mode === 'car-offer' ? 'Année, essence ou gasoil, automatique ou manuelle, tarif et chauffeur ou sans chauffeur' : mode === 'delivery-search' ? 'Départ, destination, colis et budget' : mode === 'delivery-offer' ? 'Zones couvertes, horaires et types de colis' : mode === 'food-offer' ? 'Adresse complète, horaires, livraison (oui/non), frais et zones desservies' : mode === 'mechanic-search' ? 'Décrivez la panne, la marque du véhicule et votre position exacte' : mode === 'mechanic-offer' ? 'Précisez vos horaires, si vous intervenez la nuit, vos zones de déplacement et vos équipements' : mode.startsWith('food-') ? 'Plats, prix, horaires et livraison ou sur place' : 'Décrivez brièvement votre activité'} <span>(facultatif)</span><textarea maxLength={400} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} placeholder={mode === 'house-sale-search' ? 'Ex. Budget 35 millions FCFA, 3 chambres minimum…' : mode === 'house-sale-offer' ? 'Ex. 150 m², 4 chambres, bon état, titre foncier… (photos à envoyer sur WhatsApp)' : mode === 'land-sale-search' ? 'Ex. 300 m², budget 12 millions FCFA…' : mode === 'land-sale-offer' ? 'Ex. 200 m², titre foncier, terrain borné… (photos à envoyer sur WhatsApp)' : mode === 'property-rent-search' ? 'Ex. 150 000 FCFA/mois, 2 chambres, longue durée…' : mode === 'property-rent-offer' ? 'Ex. Appartement meublé, 2 chambres, disponible… (photos à envoyer sur WhatsApp)' : mode === 'house-sale-search' ? 'Ex. Budget 35 millions FCFA, 3 chambres, maison avec titre foncier…' : mode === 'house-sale-offer' ? 'Ex. 150 m², 4 chambres, bon état, titre foncier disponible…' : mode === 'land-sale-search' ? 'Ex. 150 à 200 m², budget 10 millions FCFA, titre foncier…' : mode === 'land-sale-offer' ? 'Ex. 200 m², titre foncier, terrain borné…' : mode === 'property-rent-search' ? 'Ex. 150 000 FCFA/mois, 2 chambres, non meublé…' : mode === 'property-rent-offer' ? 'Ex. Appartement 3 pièces, 180 000 FCFA/mois, disponible…' : mode === 'room-search' ? 'Ex. 100 000 FCFA par mois, pour 6 mois…' : mode === 'room-offer' ? 'Ex. Meublée, climatisation, disponible immédiatement…' : mode === 'car-search' ? 'Ex. Du 10 au 15 décembre, budget 30 000 FCFA/jour, sans chauffeur…' : mode === 'car-sale-search' ? 'Ex. Toyota, année 2018 ou plus, budget 5 millions FCFA…' : mode === 'car-sale-offer' ? 'Ex. Toyota Yaris, 2019, 75 000 km, essence, boîte manuelle, bon état…' : mode === 'car-offer' ? 'Ex. 2020, gasoil, automatique, 35 000 FCFA/jour, avec chauffeur…' : mode === 'delivery-search' ? 'Ex. Colis de Liberté 6 à Almadies, aujourd’hui, budget 3 000 FCFA…' : mode === 'delivery-offer' ? 'Ex. Livraison à moto, Dakar centre et banlieue…' : mode === 'food-offer' ? 'Ex. Thiéboudienne 2 500 FCFA, poulet 3 500 FCFA, dibi 4 000 FCFA… Indiquez aussi si la livraison est possible.' : mode === 'mechanic-search' ? 'Ex. La voiture ne démarre plus, batterie faible, je suis aux Almadies…' : mode === 'mechanic-offer' ? 'Ex. Batterie, démarrage, crevaison, diagnostic ; disponible jusqu’à minuit, Dakar et banlieue…' : mode.startsWith('food-') ? 'Ex. Thiéboudienne 2 500 FCFA, poulet 3 500 FCFA, dibi 4 000 FCFA…' : 'Vos prestations, horaires ou zone de déplacement…'} /></label>{(mode === 'mechanic-offer' || mode === 'car-offer') && <label className="mechanic-consent"><input type="checkbox" required defaultChecked={false} /> J’accepte que DAKAR SERVICES utilise ces informations pour examiner ma candidature et me recontacter.</label>}<button className="join-button modal-submit" type="submit">{mode === 'mechanic-offer' || mode === 'car-offer' ? 'Envoyer ma proposition' : 'Préparer sur WhatsApp'} <span>↗</span></button></form>{notice && <p className="form-notice" role="status">{notice}</p>}<small className="privacy-note">Vos coordonnées ne sont pas publiées automatiquement. Les demandes ne constituent pas une réservation confirmée. Vérifiez l’identité du vendeur ou du bailleur, les titres et documents fonciers, le bien et les conditions avant tout paiement ou signature.</small></section></div>}
    </main>
  )
}
