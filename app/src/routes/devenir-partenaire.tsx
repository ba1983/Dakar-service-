import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/devenir-partenaire')({
  head: () => ({ meta: [
    { title: 'Devenir partenaire | DAKAR SERVICES' },
    { name: 'description', content: 'Inscrivez votre activité sur DAKAR SERVICES : restaurants, chauffeurs, livreurs, mécaniciens et location de voitures.' },
  ] }),
  component: PartnerHub,
})

const offers = [
  { title: 'Restaurant & dibiterie', text: 'Présentez vos plats, vos menus, vos tarifs et vos horaires.', detail: 'Commandes et livraison · Compte professionnel', href: '/espace-partenaire', action: 'Créer mon compte' },
  { title: 'Taxi & chauffeur', text: 'Rejoignez le réseau et gérez votre activité depuis votre espace.', detail: 'Candidature et validation · GPS après activation', href: '/espace-partenaire', action: 'Créer mon compte' },
  { title: 'Livreur & thiak-thiak', text: 'Présentez vos zones de livraison et vos prestations.', detail: 'Candidature et validation · Suivi GPS en course', href: '/espace-partenaire', action: 'Créer mon compte' },
  { title: 'Mécanicien mobile', text: 'Présentez vos spécialités, vos tarifs et vos quartiers d’intervention.', detail: 'Batterie · Panne · Crevaison · Dépannage', href: '/espace-partenaire', action: 'Créer mon compte' },
  { title: 'Location de voitures', text: 'Présentez vos véhicules, leurs tarifs et leurs disponibilités.', detail: 'Véhicules avec ou sans chauffeur', href: '/espace-partenaire', action: 'Créer mon compte' },
  { title: 'Artisan, boutique & autre métier', text: 'Ajoutez vos prestations, produits et informations de contact.', detail: 'Plombier · Électricien · Coiffeur · Commerce · Immobilier', href: '/espace-partenaire', action: 'Créer mon compte' },
]

function PartnerHub() {
  return <main className="partner-hub">
    <header className="partner-hub-header"><a href="/"><img src="/dakar-services-logo.svg" alt="DAKAR SERVICES" /></a><a href="/annuaire">Voir l’annuaire</a><a href="/professionnel">Espace professionnel ↗</a></header>
    <section className="partner-hub-hero"><span>DAKAR SERVICES · ESPACE PARTENAIRES</span><h1>Faites grandir<br/><em>votre activité.</em></h1><p>Rejoignez notre annuaire local. Choisissez votre métier pour commencer votre candidature. Chaque demande est examinée avant la publication.</p></section>
    <section className="partner-hub-grid" aria-label="Choisir son activité">{offers.map((item, index) => <article className="partner-hub-card" key={item.title}><small>0{index + 1} · PARTENAIRE</small><h2>{item.title}</h2><p>{item.text}</p><span>{item.detail}</span><a href={item.href} target={item.href.startsWith("https:") ? "_blank" : undefined} rel={item.href.startsWith("https:") ? "noreferrer" : undefined}>{item.action} ↗</a></article>)}</section>
    <section className="partner-hub-bottom"><div><h2>Déjà inscrit ?</h2><p>Accédez à votre espace professionnel avec votre référence et le téléphone utilisé lors de l'inscription.</p></div><a href="/professionnel">Ouvrir mon espace ↗</a></section>
    <footer className="partner-hub-footer"><a href="/">← Retour à l'accueil</a><span>© {new Date().getFullYear()} DAKAR SERVICES · Tout près de vous.</span></footer>
  </main>
}
