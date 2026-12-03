import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { submitFoodMerchantApplication } from '../lib/api/food-merchant-applications.functions'
import { getFoodOrderCatalog, submitFoodCustomerOrder } from '../lib/api/food-customer-orders.functions'

export const Route = createFileRoute('/commandes')({
  head: () => ({
    links: [{ rel: 'canonical', href: 'https://dakar-services.higgsfield.app/commandes' }],
    meta: [
      { title: 'Commandes de repas & dibiteries | DAKAR SERVICES' },
      { name: 'description', content: 'Inscrivez votre restaurant ou dibiterie sur DAKAR SERVICES pour préparer la réception de commandes et les paiements marchands Wave ou Orange Money.' },
    ],
  }),
  component: FoodOrdersPage,
})

function FoodOrdersPage() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle')
  const [notice, setNotice] = useState('')
  const [catalog, setCatalog] = useState<{merchants:{id:string;name:string;area:string;phone:string;acceptsDelivery:boolean;hours:string;type:string;paymentCodes:Record<string,string>;menu:{id:string;name:string;description:string;price:number;category:string;unit:string}[]}[]} | null>(null)
  const [selectedMerchant, setSelectedMerchant] = useState('')
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [orderStatus, setOrderStatus] = useState<'idle'|'sending'|'success'|'error'>('idle')
  const [orderMessage, setOrderMessage] = useState('')
  const [orderReference, setOrderReference] = useState('')
  useEffect(() => { getFoodOrderCatalog().then(data => { setCatalog(data); if (data.merchants.length) setSelectedMerchant(data.merchants[0].id) }).catch(() => setCatalog({merchants:[]})) }, [])
  const currentMerchant = catalog?.merchants.find(m => m.id === selectedMerchant)
  const selectedCount = Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0)
  const selectedTotal = currentMerchant?.menu.reduce((sum, item) => sum + item.price * (quantities[item.id] || 0), 0) || 0
  const mealItems = currentMerchant?.menu.filter(item => item.category !== 'drink') || []
  const drinkItems = currentMerchant?.menu.filter(item => item.category === 'drink') || []

  async function submitCustomerOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const items = Object.entries(quantities).filter(([, quantity]) => quantity > 0).map(([menuItemId, quantity]) => ({ menuItemId, quantity }))
    const firstName = String(form.get('firstName') || '').trim()
    const lastName = String(form.get('lastName') || '').trim()
    if (!items.length) { setOrderMessage('Choisissez au moins un plat ou une boisson et indiquez la quantité.'); setOrderStatus('error'); return }
    setOrderStatus('sending'); setOrderMessage('')
    try {
      let deliveryLatitude: number | null = null
      let deliveryLongitude: number | null = null
      if (form.get('delivery') === 'yes') {
        if (!navigator.geolocation) throw new Error('Le GPS n’est pas disponible sur cet appareil.')
        const position = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error('Autorisez la position GPS pour permettre au livreur de vous trouver.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }))
        deliveryLatitude = position.coords.latitude
        deliveryLongitude = position.coords.longitude
      }
      const result = await submitFoodCustomerOrder({ data: { merchantId: selectedMerchant, customerName: `${firstName} ${lastName}`.trim(), customerPhone: String(form.get('customerPhone')||''), address: String(form.get('address')||''), delivery: form.get('delivery') === 'yes', deliveryLatitude, deliveryLongitude, spice: String(form.get('spice')||'none') as 'none'|'mild'|'medium'|'hot', meat: String(form.get('dibiChoice')||'not_applicable') === 'chicken' ? 'chicken' : String(form.get('dibiChoice')||'not_applicable') === 'liver' ? 'liver' : String(form.get('dibiChoice')||'not_applicable') === 'viande' ? 'meat' : 'not_applicable', dibiChoice: String(form.get('dibiChoice')||'not_applicable') as 'not_applicable'|'viande'|'chicken'|'liver'|'lakass', notes: String(form.get('orderNotes')||''), items, website: String(form.get('orderWebsite')||'') } })
      setOrderReference(result.reference || ''); setOrderMessage(`Votre demande est enregistrée. Référence : ${result.reference}. Le restaurant doit confirmer la disponibilité et les frais de livraison. Si vous avez choisi la livraison, votre position GPS est jointe pour permettre le suivi du livreur après son départ.`); setOrderStatus('success'); setQuantities({}); formElement.reset()
    } catch (err) { setOrderMessage(err instanceof Error ? err.message : 'Impossible d’enregistrer la commande.'); setOrderStatus('error') }
  }

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    setStatus('sending')
    try {
      const result = await submitFoodMerchantApplication({ data: {
        businessName: String(form.get('businessName') || ''),
        ownerName: String(form.get('ownerName') || ''),
        businessType: String(form.get('businessType') || 'restaurant') as 'restaurant' | 'dibiterie' | 'fast_food' | 'other',
        phone: String(form.get('phone') || ''),
        email: String(form.get('email') || ''),
        area: String(form.get('area') || ''),
        acceptsDelivery: form.get('delivery') === 'yes',
        openingHours: String(form.get('hours') || ''),
        description: String(form.get('description') || ''),
        paymentMethods: form.getAll('payment').map(String) as ('wave' | 'orange_money')[],
        waveMerchantCode: String(form.get('waveMerchantCode') || ''),
        orangeMoneyMerchantCode: String(form.get('orangeMoneyMerchantCode') || ''),
        privacyConsent: form.get('consent') === 'on' ? true : (false as true),
        website: String(form.get('website') || ''),
      } })
      setNotice(result.reference ? `Votre inscription est enregistrée. Référence : ${result.reference}. Conservez-la pour accéder à votre espace professionnel après validation. Notre équipe vérifiera vos informations avant activation.` : 'Votre demande a été reçue.')
      setStatus('success')
      formElement.reset()
    } catch {
      setStatus('error')
    }
  }

  return (
    <main className="food-order-page">
      <header className="food-order-header"><Link to="/"><img src="/dakar-services-logo.svg" alt="DAKAR SERVICES" /></Link><a href="/professionnel">Espace professionnel ↗</a></header>
      <section className="food-order-hero">
        <div><span className="food-order-kicker">DAKAR SERVICES · RESTAURANTS & DIBITERIES</span><h1>Vos plats.<br /><em>Plus de clients.</em></h1><p>Inscrivez votre restaurant ou votre dibiterie. Préparez-vous à recevoir des commandes en ligne et des paiements directement sur votre compte marchand, sous réserve de validation par Wave ou Orange Money.</p><a href="#inscription">Inscrire mon établissement <span>↓</span></a></div>
        <div className="food-order-visual"><div className="food-order-plate">🍲</div><div className="food-order-float"><b>PARTENAIRES RESTAURANTS</b><strong>Wave · Orange Money</strong><small>Activation après vérification</small></div></div>
      </section>
      <section className="food-customer-order" id="commander"><div className="food-customer-intro"><span className="food-order-kicker">COMMANDE CLIENT</span><h2>Choisissez votre plat.<br/><em>On s’occupe du reste.</em></h2><p>Choisissez un restaurant ou une dibiterie, cochez les articles souhaités et précisez les quantités. Pour le dibi : viande, poulet, foie ou lakass.</p><div className="food-order-promises"><span>01 · Choisissez l’établissement</span><span>02 · Cochez les plats, boissons et quantités souhaités</span><span>03 · Précisez piment et accompagnement</span><span>04 · Envoyez votre demande</span></div></div>
        <form className="food-customer-form" onSubmit={submitCustomerOrder}>
          <label>Restaurant ou dibiterie<select required value={selectedMerchant} onChange={e=>{setSelectedMerchant(e.target.value);setQuantities({})}}><option value="">Choisir un établissement</option>{catalog?.merchants.map(m=><option key={m.id} value={m.id}>{m.name} · {m.area}</option>)}</select></label>
          {!catalog ? <p>Chargement des établissements…</p> : catalog.merchants.length===0 ? <p className="food-catalog-empty">Aucun restaurant n’a encore été validé pour les commandes en ligne. Revenez bientôt : les établissements apparaîtront ici après validation de leur menu.</p> : currentMerchant && <>
            <div className="food-customer-merchant-note"><b>{currentMerchant.name}</b><span>{currentMerchant.area} · {currentMerchant.acceptsDelivery?'Livraison proposée':'Commande à récupérer sur place'}</span>{currentMerchant.hours && <small>{currentMerchant.hours}</small>}{(currentMerchant.paymentCodes.wave || currentMerchant.paymentCodes.orange_money) && <div className="food-merchant-payment-codes"><b>Codes marchands pour le paiement</b>{currentMerchant.paymentCodes.wave && <span>Wave : <strong>{currentMerchant.paymentCodes.wave}</strong></span>}{currentMerchant.paymentCodes.orange_money && <span>Orange Money : <strong>{currentMerchant.paymentCodes.orange_money}</strong></span>}<small>Vérifiez le nom du bénéficiaire avant tout paiement. Ne communiquez jamais votre code secret ou OTP.</small></div>}</div>
            <div className="food-menu-select"><div className="food-menu-select-head"><b>🍽️ Plats & repas</b><small>Choisissez un ou plusieurs plats et la quantité.</small></div>{mealItems.length===0?<p>Aucun plat n’est encore disponible.</p>:mealItems.map(item=><div className="food-menu-choice" key={item.id}><label className="food-item-check"><input type="checkbox" checked={(quantities[item.id]||0)>0} onChange={e=>setQuantities(old=>({...old,[item.id]:e.target.checked?1:0}))}/><span><b>{item.name}</b><small>{item.description}</small><strong>{item.price.toLocaleString('fr-FR')} FCFA{item.unit==='kg'?' / kg':''}</strong></span></label>{(quantities[item.id]||0)>0&&<label>{item.unit==='kg'?'Nombre de kilos':'Quantité'}<input aria-label={`${item.unit==='kg'?'Nombre de kilos':'Quantité'} ${item.name}`} type="number" min="1" max="20" step="1" value={quantities[item.id]} onChange={e=>setQuantities(old=>({...old,[item.id]:Math.max(1,Math.min(20,Number(e.target.value)||1))}))}/></label>}</div>)}</div><div className="food-menu-select"><div className="food-menu-select-head"><b>🥤 Jus, eau & boissons</b><small>Ajoutez vos boissons à la commande, si vous le souhaitez.</small></div>{drinkItems.length===0?<p>Les jus et bouteilles d’eau seront affichés ici dès que le restaurant les aura ajoutés à son menu.</p>:drinkItems.map(item=><div className="food-menu-choice" key={item.id}><label className="food-item-check"><input type="checkbox" checked={(quantities[item.id]||0)>0} onChange={e=>setQuantities(old=>({...old,[item.id]:e.target.checked?1:0}))}/><span><b>{item.name}</b><small>{item.description}</small><strong>{item.price.toLocaleString('fr-FR')} FCFA{item.unit==='kg'?' / kg':''}</strong></span></label>{(quantities[item.id]||0)>0&&<label>{item.unit==='kg'?'Nombre de kilos':'Quantité'}<input aria-label={`${item.unit==='kg'?'Nombre de kilos':'Quantité'} ${item.name}`} type="number" min="1" max="20" step="1" value={quantities[item.id]} onChange={e=>setQuantities(old=>({...old,[item.id]:Math.max(1,Math.min(20,Number(e.target.value)||1))}))}/></label>}</div>)}</div>
            <div className="food-order-preferences"><h3>Vos préférences</h3><label>Vous aimez le piment ?<select name="spice" defaultValue="none"><option value="none">Sans piment</option><option value="mild">Un peu de piment</option><option value="medium">Piment moyen</option><option value="hot">Bien pimenté</option></select></label>{currentMerchant.type==='dibiterie'&&<fieldset className="food-dibi-choice"><legend>Quel dibi voulez-vous ?</legend><label><input type="radio" name="dibiChoice" value="viande" defaultChecked/> Viande</label><label><input type="radio" name="dibiChoice" value="chicken"/> Poulet</label><label><input type="radio" name="dibiChoice" value="liver"/> Foie</label><label><input type="radio" name="dibiChoice" value="lakass"/> Lakass</label></fieldset>}<label>Autres précisions (facultatif)<textarea name="orderNotes" rows={2} maxLength={500} placeholder="Ex. : bien cuit, oignons à part, accompagnement…"/></label></div>
            <div className="food-order-customer-details"><h3>Vos coordonnées</h3><label>Prénom<input name="firstName" required minLength={2} maxLength={50} placeholder="Votre prénom"/></label><label>Nom de famille<input name="lastName" required minLength={2} maxLength={50} placeholder="Votre nom"/></label><label>Téléphone<input name="customerPhone" required type="tel" maxLength={20} placeholder="77 000 00 00"/></label><label>Adresse de livraison ou lieu de récupération<input name="address" required minLength={4} maxLength={240} placeholder="Quartier, rue, repère…"/></label><small className="food-order-payment-note">Pour une livraison, autorisez le GPS au moment de la commande. Votre position sera utilisée uniquement pour cette livraison.</small><label>Souhaitez-vous être livré ?<select name="delivery" defaultValue={currentMerchant.acceptsDelivery?'yes':'no'}><option value="yes" disabled={!currentMerchant.acceptsDelivery}>Oui, livraison</option><option value="no">Non, je récupère sur place</option></select></label></div>
            <div className="food-order-total"><span>{selectedCount} unité(s) sélectionnée(s), kilos compris</span><strong>{selectedTotal.toLocaleString('fr-FR')} FCFA</strong><small>Montant des plats et boissons. Les frais de livraison et le total final seront confirmés par l’établissement.</small></div>
            <label className="food-order-honeypot">Site web<input name="orderWebsite" tabIndex={-1} autoComplete="off"/></label><button type="submit" disabled={orderStatus==='sending'||!currentMerchant.menu.length}>{orderStatus==='sending'?'Envoi de la commande…':'Envoyer ma commande ↗'}</button>
            {orderStatus==='success'&&<p className="food-form-success" role="status">{orderMessage}<br/>Gardez votre référence : {orderReference}</p>}{orderStatus==='error'&&<p className="food-form-error" role="alert">{orderMessage}</p>}
            <small className="food-order-payment-note">Cochez chaque article souhaité, puis indiquez sa quantité. Pour le dibi vendu au kilo, choisissez 1, 2, 3 kilos ou davantage (jusqu’à 20 kg par article). Cette étape enregistre une demande de commande. Le restaurant doit la confirmer. Le paiement en ligne Wave / Orange Money sera activé séparément après validation des comptes marchands.</small>
          </>}
        </form>
      </section>

      <section className="food-merchant-register" id="inscription"><div className="food-register-intro"><span className="food-order-kicker">FORMULAIRE PARTENAIRE</span><h2>Inscrivez votre restaurant.</h2><p>Remplissez les informations ci-dessous. Votre demande sera enregistrée et examinée par notre équipe. L'inscription ne rend pas encore votre établissement visible au public.</p><div className="food-register-points"><span>✓ Inscription gratuite au lancement</span><span>✓ Choix des moyens de paiement souhaités</span><span>✓ Validation avant publication</span></div><p className="food-register-login">Déjà partenaire ? <a href="/professionnel">Accéder à votre espace professionnel ↗</a></p></div>
        <form className="food-merchant-form" onSubmit={submitApplication}>
          <div className="food-form-grid"><label>Nom du restaurant / dibiterie<input name="businessName" required minLength={2} maxLength={120} placeholder="Ex. : Dibiterie Chez Ali" /></label><label>Nom du responsable<input name="ownerName" required minLength={2} maxLength={100} placeholder="Votre nom complet" /></label><label>Type d'établissement<select name="businessType" defaultValue="restaurant"><option value="restaurant">Restaurant</option><option value="dibiterie">Dibiterie</option><option value="fast_food">Fast-food</option><option value="other">Autre</option></select></label><label>Téléphone de contact<input name="phone" type="tel" required maxLength={20} placeholder="77 000 00 00" /></label><label>E-mail (facultatif)<input name="email" type="email" maxLength={160} placeholder="exemple@email.com" /></label><label>Quartier / commune<input name="area" required maxLength={120} placeholder="Ex. : Pikine, Almadies, Liberté 6" /></label><label>Horaires d'ouverture<input name="hours" maxLength={120} placeholder="Ex. : 11 h – 23 h" /></label><label>Livraison proposée ?<select name="delivery" defaultValue="yes"><option value="yes">Oui</option><option value="no">Non, sur place uniquement</option></select></label></div>
          <label className="food-form-full">Présentez vos plats et spécialités (facultatif)<textarea name="description" maxLength={500} rows={3} placeholder="Ex. : Thiéboudienne, poulet braisé, dibi, grillades…" /></label>
          <fieldset className="food-payment-options"><legend>Quels paiements souhaitez-vous recevoir ?</legend><label><input type="checkbox" name="payment" value="wave" defaultChecked /> Wave</label><label><input type="checkbox" name="payment" value="orange_money" defaultChecked /> Orange Money</label><small>Les comptes marchands et la réception directe des fonds seront vérifiés avant activation.</small><label>Code marchand Wave (facultatif)<input name="waveMerchantCode" maxLength={80} placeholder="Votre identifiant marchand Wave" /></label><label>Code marchand Orange Money (facultatif)<input name="orangeMoneyMerchantCode" maxLength={80} placeholder="Votre identifiant marchand Orange Money" /></label><small>Indiquez uniquement votre identifiant public de paiement, jamais votre code PIN, mot de passe ou code OTP.</small></fieldset>
          <label className="food-form-consent"><input type="checkbox" name="consent" required /> J'accepte que DAKAR SERVICES utilise ces informations pour étudier mon inscription et me contacter.</label>
          <label className="food-form-honeypot" aria-hidden="true">Ne pas remplir<input name="website" tabIndex={-1} autoComplete="off" /></label>
          <button type="submit" disabled={status === 'sending'}>{status === 'sending' ? 'Enregistrement…' : 'Envoyer mon inscription'} <span>↗</span></button>
          {status === 'success' && <p className="food-form-success" role="status">{notice}</p>}
          {status === 'error' && <p className="food-form-error" role="alert">L'inscription n'a pas pu être enregistrée. Vérifiez votre connexion et réessayez. Si le problème continue, contactez notre équipe.</p>}
          <small className="food-form-privacy">Vos coordonnées ne sont pas affichées publiquement. Votre établissement reste en attente de validation.</small>
        </form>
      </section>
      <section className="food-order-steps"><span className="food-order-kicker">APRÈS VOTRE INSCRIPTION</span><h2>Les prochaines étapes.</h2><div className="food-order-step-grid"><article><b>01</b><h3>Étude du dossier</h3><p>Notre équipe vérifie les informations et contacte le responsable si nécessaire.</p></article><article><b>02</b><h3>Compte marchand</h3><p>Nous vérifions les comptes Wave ou Orange Money et les possibilités de règlement direct.</p></article><article><b>03</b><h3>Création du menu</h3><p>Les plats, prix, photos et disponibilités seront ajoutés à votre espace partenaire.</p></article><article><b>04</b><h3>Activation</h3><p>Votre établissement sera publié après validation et tests des commandes.</p></article></div></section>
      <p className="food-order-disclaimer">Important : les commandes permettent actuellement d'envoyer une demande au restaurant. Elles ne sont pas confirmées automatiquement. Le restaurant doit vérifier la disponibilité et les frais de livraison. Les paiements en ligne Wave et Orange Money ne sont pas encore activés : aucun paiement ne vous sera demandé sur cette page.</p>
      <footer className="food-order-footer"><Link to="/">← Retour à DAKAR SERVICES</Link><span>© {new Date().getFullYear()} DAKAR SERVICES · Dakar, Sénégal</span></footer>
    </main>
  )
}
