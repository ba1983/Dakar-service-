import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'
import { bindings } from '../bindings.server'
import { enforceRateLimit } from './rate-limit.server'

function randomToken() { const bytes = new Uint8Array(32); crypto.getRandomValues(bytes); return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('') }
async function tokenHash(value: string) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), b => b.toString(16).padStart(2, '0')).join('') }

const credentials = z.object({ reference: z.string().trim().toUpperCase().regex(/^[A-F0-9]{12}$/), phone: z.string().trim().min(8).max(20) })
async function authorizedMerchant(reference: string, phone: string) {
  const { DB } = bindings()
  if (!DB) throw new Error('Espace professionnel indisponible.')
  const result = await DB.prepare(`SELECT id, business_name, phone, area, status, opening_hours, accepts_delivery, description FROM food_merchants WHERE upper(substr(replace(id,'-',''),1,12)) = ? AND replace(replace(replace(replace(replace(phone,' ',''),'-',''),'(',''),')',''),'+','') = replace(replace(replace(replace(replace(?,' ',''),'-',''),'(',''),')',''),'+','') LIMIT 1`).bind(reference, phone).first<any>()
  if (!result || result.status !== 'approved') throw new Error('Accès impossible. Vérifiez vos informations ou attendez la validation de votre établissement.')
  return { DB, merchant: result }
}

export const getFoodMerchantPortal = createServerFn({ method: 'POST' }).validator(credentials).handler(async ({ data }) => {
  const { DB } = bindings()
  if (!DB) throw new Error('Espace professionnel indisponible.')
  await enforceRateLimit(DB, 'merchant-portal-read', 90, 60, getRequest())
  const { merchant } = await authorizedMerchant(data.reference, data.phone)
  const [menu, orders, payments] = await Promise.all([
    DB.prepare('SELECT id, name, description, price_xof, is_available, category, unit FROM food_menu_items WHERE merchant_id = ? ORDER BY created_at DESC LIMIT 100').bind(merchant.id).all(),
    DB.prepare(`SELECT o.id, o.customer_name, o.customer_phone, o.delivery_address, o.total_xof, o.status, o.created_at, o.dispatch_job_id, j.status AS delivery_status, j.latitude AS delivery_latitude, j.longitude AS delivery_longitude, j.accuracy AS delivery_accuracy, j.location_updated_at AS delivery_location_updated_at, a.full_name AS driver_name, a.phone AS driver_phone FROM food_orders o LEFT JOIN mobility_dispatch_jobs j ON j.id=o.dispatch_job_id LEFT JOIN mobility_drivers d ON d.id=j.assigned_driver_id LEFT JOIN driver_applications a ON a.id=d.application_id WHERE o.merchant_id = ? ORDER BY o.created_at DESC LIMIT 100`).bind(merchant.id).all(),
    DB.prepare('SELECT provider, onboarding_status, direct_settlement_confirmed FROM food_merchant_payment_profiles WHERE merchant_id = ?').bind(merchant.id).all(),
  ])
  return { merchant: { id: String(merchant.id), business_name: String(merchant.business_name), phone: String(merchant.phone), area: String(merchant.area), status: String(merchant.status), opening_hours: String(merchant.opening_hours || ''), description: String(merchant.description || ''), accepts_delivery: Number(merchant.accepts_delivery) }, menu: menu.results.map((r: any) => ({ id: String(r.id), name: String(r.name), description: String(r.description || ''), price_xof: Number(r.price_xof), is_available: Number(r.is_available), category: String(r.category || 'meal'), unit: String(r.unit || 'piece') })), orders: orders.results.map((r: any) => ({ id: String(r.id), customer_name: String(r.customer_name), customer_phone: String(r.customer_phone), delivery_address: String(r.delivery_address), total_xof: Number(r.total_xof), status: String(r.status), created_at: String(r.created_at), dispatch_job_id: r.dispatch_job_id ? String(r.dispatch_job_id) : null, delivery_status: r.delivery_status ? String(r.delivery_status) : null, delivery_latitude: r.delivery_latitude == null ? null : Number(r.delivery_latitude), delivery_longitude: r.delivery_longitude == null ? null : Number(r.delivery_longitude), delivery_accuracy: r.delivery_accuracy == null ? null : Number(r.delivery_accuracy), delivery_location_updated_at: r.delivery_location_updated_at ? String(r.delivery_location_updated_at) : null, driver_name: r.driver_name ? String(r.driver_name) : null, driver_phone: r.driver_phone ? String(r.driver_phone) : null })), payments: payments.results.map((r: any) => ({ provider: String(r.provider), onboarding_status: String(r.onboarding_status), direct_settlement_confirmed: Number(r.direct_settlement_confirmed) })) }
})

const menuAction = credentials.extend({ action: z.enum(['add','toggle','delete']), itemId: z.string().uuid().optional(), name: z.string().trim().min(2).max(100).optional(), description: z.string().trim().max(240).optional(), price: z.number().int().min(50).max(2000000).optional(), category: z.enum(['meal','drink']).optional(), unit: z.enum(['piece','kg']).optional(), available: z.boolean().optional() })
export const updateFoodMerchantMenu = createServerFn({ method: 'POST' }).validator(menuAction).handler(async ({ data }) => {
  const { DB } = bindings()
  if (!DB) throw new Error('Espace professionnel indisponible.')
  await enforceRateLimit(DB, 'merchant-portal-change', 30, 60, getRequest())
  const { merchant } = await authorizedMerchant(data.reference, data.phone)
  if (data.action === 'add') {
    if (!data.name || !data.price) throw new Error('Nom et prix obligatoires.')
    await DB.prepare('INSERT INTO food_menu_items (id, merchant_id, name, description, price_xof, is_available, category, unit) VALUES (?, ?, ?, ?, ?, 1, ?, ?)').bind(crypto.randomUUID(), merchant.id, data.name, data.description || '', data.price, data.category || 'meal', data.unit || 'piece').run()
  } else if (data.action === 'toggle' && data.itemId) {
    await DB.prepare('UPDATE food_menu_items SET is_available = CASE WHEN is_available = 1 THEN 0 ELSE 1 END, updated_at = datetime(\'now\') WHERE id = ? AND merchant_id = ?').bind(data.itemId, merchant.id).run()
  } else if (data.action === 'delete' && data.itemId) {
    await DB.prepare('DELETE FROM food_menu_items WHERE id = ? AND merchant_id = ?').bind(data.itemId, merchant.id).run()
  } else throw new Error('Action invalide.')
  return { ok: true }
})

const orderAction = credentials.extend({ orderId: z.string().uuid(), status: z.enum(['accepted','preparing','ready','out_for_delivery','delivered','cancelled']), pickupLatitude: z.number().min(-90).max(90).nullable().optional(), pickupLongitude: z.number().min(-180).max(180).nullable().optional() })
export const updateFoodOrderStatus = createServerFn({ method: 'POST' }).validator(orderAction).handler(async ({ data }) => {
  const { DB } = bindings()
  if (!DB) throw new Error('Espace professionnel indisponible.')
  await enforceRateLimit(DB, 'merchant-order-change', 30, 60, getRequest())
  const { merchant } = await authorizedMerchant(data.reference, data.phone)
  const order = await DB.prepare('SELECT id, customer_name, customer_phone, delivery_address, delivery_latitude, delivery_longitude, dispatch_job_id, status FROM food_orders WHERE id = ? AND merchant_id = ? AND status IN (\'awaiting_payment\',\'paid\',\'accepted\',\'preparing\',\'ready\',\'out_for_delivery\')').bind(data.orderId, merchant.id).first<any>()
  if (!order) throw new Error('Commande introuvable ou non modifiable.')
  if (data.status === 'out_for_delivery' && !order.dispatch_job_id) {
    if (Number(merchant.accepts_delivery) !== 1) throw new Error('La livraison n’est pas activée pour cet établissement.')
    if (order.delivery_latitude == null || order.delivery_longitude == null) throw new Error('Le client n’a pas partagé sa position GPS. Contactez-le avant de lancer la livraison.')
    if (data.pickupLatitude == null || data.pickupLongitude == null) throw new Error('Autorisez le GPS du téléphone du restaurant pour enregistrer le point de départ.')
    const jobId = crypto.randomUUID()
    const shareToken = randomToken()
    const hash = await tokenHash(shareToken)
    await DB.batch([
      DB.prepare("INSERT INTO mobility_dispatch_jobs (id,customer_name,customer_phone,pickup,destination,pickup_latitude,pickup_longitude,service_type,share_token_hash) VALUES (?,?,?,?,?,?,?,'delivery',?)").bind(jobId, order.customer_name, order.customer_phone, String(merchant.business_name) + ' · ' + String(merchant.area), String(order.delivery_address), data.pickupLatitude, data.pickupLongitude, hash),
      DB.prepare("UPDATE food_orders SET status=?,dispatch_job_id=?,updated_at=datetime('now') WHERE id=? AND merchant_id=? AND dispatch_job_id IS NULL").bind(data.status, jobId, data.orderId, merchant.id)
    ])
    return { ok: true, trackingUrl: `${new URL(getRequest().url).origin}/suivi-course/${shareToken}` }
  }
  await DB.prepare("UPDATE food_orders SET status = ?, updated_at = datetime('now') WHERE id = ? AND merchant_id = ?").bind(data.status, data.orderId, merchant.id).run()
  return { ok: true, trackingUrl: null }
})

const merchantProfileSchema = credentials.extend({
  area: z.string().trim().min(2).max(120),
  openingHours: z.string().trim().max(120),
  description: z.string().trim().max(500),
  acceptsDelivery: z.boolean(),
})

export const updateFoodMerchantProfile = createServerFn({ method: 'POST' }).validator(merchantProfileSchema).handler(async ({ data }) => {
  const { DB } = bindings()
  if (!DB) throw new Error('Espace professionnel indisponible.')
  await enforceRateLimit(DB, 'merchant-profile-change', 10, 300, getRequest())
  const { merchant } = await authorizedMerchant(data.reference, data.phone)
  await DB.prepare(`UPDATE food_merchants SET area=?, opening_hours=?, description=?, accepts_delivery=?, updated_at=datetime('now') WHERE id=? AND status='approved'`)
    .bind(data.area, data.openingHours, data.description, data.acceptsDelivery ? 1 : 0, merchant.id).run()
  return { ok: true }
})
