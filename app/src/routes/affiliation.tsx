import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/affiliation')({
  head: () => ({ meta: [{ title: 'Bons plans & offres partenaires | Dakar Services' }, { name: 'description', content: 'Découvrez des offres et services partenaires sélectionnés par Dakar Services.' }] }),
  component: AffiliationPage,
})

const categories = [
  { icon: '✈️', title: 'Voyages & séjours', text: 'Comparez les offres pour organiser vos voyages.', programs: [{name:'Booking.com',url:'https://www.booking.com/'},{name:'Trip.com',url:'https://www.trip.com/'},{name:'DiscoverCars',url:'https://www.discovercars.com/'}] },
  { icon: '🛍️', title: 'Shopping & équipements', text: 'Explorez des produits et accessoires pour vos achats.', programs: [{name:'AliExpress',url:'https://www.aliexpress.com/'}] },
  { icon: '💻', title: 'Services numériques', text: 'Outils numériques, création, hébergement et services.', programs: [{name:'Fiverr',url:'https://www.fiverr.com/'},{name:'NordVPN',url:'https://nordvpn.com/'}] },
  { icon: '🚘', title: 'Auto & mobilité', text: 'Services et équipements pour vos déplacements.', programs: [{name:'DiscoverCars',url:'https://www.discovercars.com/'}] },
  { icon: '🎓', title: 'Formation & carrière', text: 'Apprenez de nouvelles compétences et progressez.', programs: [{name:'Udemy',url:'https://www.udemy.com/'}] },
  { icon: '🏪', title: 'Offres locales', text: 'Découvrez les promotions des commerces et services locaux.', programs: [{name:'Proposer une offre',url:'/devenir-partenaire'}] },
]
function AffiliationPage() {
  return <main className="affiliate-page">
    <header className="affiliate-header"><a href="/"><img src="/dakar-services-logo.svg" alt="Dakar Services" /></a><a href="/">← Retour au site</a></header>
    <section className="affiliate-hero"><span>DAKAR SERVICES · BONS PLANS</span><h1>Les bonnes offres,<br/><em>au bon endroit.</em></h1><p>Découvrez des services et offres utiles au Sénégal et à l'international. Explorez des services utiles au Sénégal et à l’international. Les programmes affiliés seront activés après validation des inscriptions et des liens de suivi.</p><small>Certains liens pourront être affiliés : Dakar Services peut recevoir une commission, sans coût supplémentaire pour vous.</small></section>
    <section className="affiliate-grid">{categories.map((o) => <article className="affiliate-card" key={o.title}><span className="affiliate-icon">{o.icon}</span><h2>{o.title}</h2><p>{o.text}</p><div className="affiliate-programs"><strong>Explorer les services</strong>{o.programs.map(p => <a key={p.name} href={p.url} target={p.url.startsWith('http') ? '_blank' : undefined} rel={p.url.startsWith('http') ? 'noopener noreferrer' : undefined}>{p.name} ↗</a>)}</div><small>Liens directs — affiliation à activer et confirmer avant toute commission</small></article>)}</section>
    <section className="affiliate-bottom"><div><h2>Vous êtes une entreprise ?</h2><p>Proposez une offre, un partenariat ou une promotion à la communauté Dakar Services.</p></div><a href="/devenir-partenaire">Proposer un partenariat ↗</a></section>
    <footer className="affiliate-footer"><a href="/">Dakar Services</a><span>Transparence · Sélection · Utilité</span><a href="/devenir-partenaire">Contact partenaires</a></footer>
  </main>
}
