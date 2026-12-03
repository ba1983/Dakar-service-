import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
export const Route = createFileRoute('/partenaires')({
  head: () => ({ meta: [{ title: 'DAKAR SERVICES PARTENAIRES' }, { name: 'description', content: 'L’application partenaire de Dakar Services : chauffeurs, restaurants, livreurs, boutiques et professionnels.' }] }),
  component: PartnersHome,
})

const spaces = [
  { icon: '🚕', title: 'Chauffeurs', description: 'Recevez les demandes de trajets, partagez votre position et gérez vos courses.', href: '/espace-chauffeur', action: 'Ouvrir mon espace chauffeur' },
  { icon: '🍽️', title: 'Restaurants', description: 'Recevez les commandes, gérez votre menu et informez les clients de leur préparation.', href: '/professionnel', action: 'Gérer mon restaurant' },
  { icon: '🛵', title: 'Livreurs', description: 'Accédez aux missions de livraison et suivez les étapes de chaque remise.', href: '/espace-chauffeur', action: 'Ouvrir mon espace livraison' },
  { icon: '🏪', title: 'Boutiques & commerces', description: 'Présentez vos produits et gérez vos annonces depuis votre espace professionnel.', href: '/espace-partenaire', action: 'Gérer ma boutique' },
  { icon: '🧰', title: 'Artisans & prestataires', description: 'Publiez vos services, vos tarifs et votre zone d’intervention.', href: '/espace-partenaire', action: 'Gérer mes prestations' },
  { icon: '🚘', title: 'Location & autres activités', description: 'Inscrivez votre activité et développez votre présence sur Dakar Services.', href: '/espace-partenaire', action: 'Inscrire mon activité' },
]

function PartnersHome() {
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null)
  const [installed, setInstalled] = useState(false)
  const [installHelp, setInstallHelp] = useState('')
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
    setInstalled(standalone)
    const capture = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPrompt) }
    const done = () => { setInstalled(true); setInstallPrompt(null); setInstallHelp('Application ajoutée à votre écran d’accueil.') }
    window.addEventListener('beforeinstallprompt', capture)
    window.addEventListener('appinstalled', done)
    return () => { window.removeEventListener('beforeinstallprompt', capture); window.removeEventListener('appinstalled', done) }
  }, [])
  async function install() {
    if (installPrompt) {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      if (choice.outcome === 'accepted') setInstallHelp('Installation acceptée. Retrouvez Dakar Services sur votre écran d’accueil.')
      setInstallPrompt(null)
      return
    }
    setInstallHelp(/iphone|ipad|ipod/i.test(navigator.userAgent) ? 'Sur iPhone : ouvrez cette page dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».' : 'Sur Android : ouvrez le menu ⋮ de Chrome, puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».')
  }
  return <main className="partner-app-home">
    <header><a href="/"><img src="/dakar-services-logo.svg" alt="DAKAR SERVICES" /></a><span>ESPACE PARTENAIRES</span></header>
    <section className="partner-app-hero"><span className="partner-app-kicker">UNE APPLICATION · TOUS LES MÉTIERS</span><h1>Votre activité.<br/><em>Vos demandes. Au même endroit.</em></h1><p>Chauffeur, restaurateur, livreur, commerçant ou professionnel : retrouvez votre espace de travail Dakar Services sur votre téléphone.</p><div className="partner-app-actions"><button onClick={() => void install()} disabled={installed}>{installed ? '✓ Application installée' : '＋ Installer sur mon téléphone'}</button><a href="/devenir-partenaire">Devenir partenaire ↗</a></div>{installHelp && <p className="partner-app-install-help" role="status">{installHelp}</p>}<small>Compatible Android et iPhone · Installation gratuite · Connexion Internet requise</small></section>
    <section className="partner-app-spaces"><div className="partner-app-section-title"><span>CHOISISSEZ VOTRE ACTIVITÉ</span><h2>Une seule application pour nos partenaires.</h2><p>Choisissez votre activité pour rejoindre son espace sécurisé. Chaque métier conserve ses règles de connexion et ses autorisations.</p></div><div className="partner-app-grid">{spaces.map((space) => <article key={space.title}><span className="partner-app-icon">{space.icon}</span><h3>{space.title}</h3><p>{space.description}</p><a href={space.href}>{space.action} ↗</a></article>)}</div></section>
    <section className="partner-app-notice"><strong>Comment ça marche ?</strong><p>Votre compte doit être créé et validé par Dakar Services. Les demandes seront ensuite accessibles dans l’espace correspondant à votre activité. Les alertes en arrière-plan seront activées au fur et à mesure de la mise en place du service de notifications.</p></section>
    <footer>© {new Date().getFullYear()} DAKAR SERVICES · <a href="/">Retour au site</a> · <a href="/compte">Aide & accès</a></footer>
  </main>
}
