import { createFileRoute } from '@tanstack/react-router'
import { timingSafeEqual } from 'node:crypto'
import { bindings } from '../lib/bindings.server'
import { enforceRateLimit } from '../lib/api/rate-limit.server'

const SESSION_SECONDS = 8 * 60 * 60
const COOKIE = '__Host-dakar_admin'

type AdminEnv = ReturnType<typeof bindings>
function randomToken() { const bytes = new Uint8Array(32); crypto.getRandomValues(bytes); return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('') }

function json(data: unknown, status = 200, headers?: HeadersInit) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...Object.fromEntries(new Headers(headers)) } })
}
function hex(bytes: Uint8Array) { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('') }
async function hash(value: string) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))) }
async function safeEqual(a: string, b: string) {
  const encoder = new TextEncoder(); const aa = encoder.encode(a); const bb = encoder.encode(b)
  if (aa.length !== bb.length) return false
  return timingSafeEqual(aa, bb)
}
function originAllowed(request: Request) {
  const origin = request.headers.get('origin')
  return !!origin && origin === new URL(request.url).origin
}
function cookieValue(request: Request) {
  const cookies = request.headers.get('cookie') || ''
  return cookies.split(';').map(v => v.trim()).find(v => v.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) || ''
}
async function sessionHash(token: string, secret: string) { return hash(`${secret}:${token}`) }
async function authenticated(request: Request, env: AdminEnv) {
  if (!env.DB) return false
  const token = cookieValue(request)
  if (!/^[a-f0-9]{64}$/.test(token)) return false
  if (!env.DAKAR_ADMIN_SESSION_SECRET) return false
  const tokenHash = await sessionHash(token, env.DAKAR_ADMIN_SESSION_SECRET)
  const row = await env.DB.prepare('SELECT token_hash FROM admin_sessions WHERE token_hash = ? AND expires_at > unixepoch()').bind(tokenHash).first()
  return !!row
}
function clearCookie() { return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` }

export const Route = createFileRoute('/api/admin')({
  server: { handlers: {
    GET: async ({ request }) => {
      const env = bindings()
      if (!env.DB || !env.DAKAR_ADMIN_PASSWORD || !env.DAKAR_ADMIN_SESSION_SECRET) return json({ error: 'Configuration administrateur incomplète.' }, 503)
      if (!(await authenticated(request, env))) return json({ error: 'Connexion requise.' }, 401)
      try { await enforceRateLimit(env.DB, 'admin-read', 30, 60, request) } catch { return json({ error: 'Trop de consultations administrateur. Réessayez dans un instant.' }, 429, { 'Retry-After': '60' }) }
      await env.DB.prepare("UPDATE car_rental_tracking_sessions SET status='expired',latitude=NULL,longitude=NULL,accuracy=NULL,location_updated_at=NULL,finished_at=COALESCE(finished_at,datetime('now')) WHERE status IN ('pending','active') AND ends_at<=datetime('now')").run()
      const [merchants, drivers, mechanics, carRentals, orders, liveTrips, onlineDrivers, dispatchJobs, rentalTracking, unifiedPartners, unifiedListings, rentalBookings] = await Promise.all([
        env.DB.prepare(`SELECT m.id, m.business_name, m.owner_name, m.phone, m.email, m.area, m.business_type, m.status, m.created_at,
          (SELECT group_concat(provider || ':' || onboarding_status, ', ') FROM food_merchant_payment_profiles p WHERE p.merchant_id=m.id) AS payments
          FROM food_merchants m ORDER BY CASE m.status WHEN 'pending' THEN 0 ELSE 1 END, m.created_at DESC LIMIT 100`).all(),
        env.DB.prepare('SELECT id, full_name, phone, email, service_area, vehicle_description, service_type, status, created_at FROM driver_applications ORDER BY created_at DESC LIMIT 100').all(),
        env.DB.prepare(`SELECT id, full_name, phone, service_area, specialties, availability, status, created_at FROM mechanic_applications ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 100`).all(),
        env.DB.prepare(`SELECT id, owner_name, phone, service_area, vehicle_description, pricing_availability, status, created_at FROM car_rental_applications ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 100`).all(),
        env.DB.prepare(`SELECT o.id, o.customer_name, o.customer_phone, o.delivery_address, o.total_xof, o.status, o.created_at, m.business_name, m.area AS merchant_area, (SELECT group_concat(i.item_name || ' × ' || i.quantity, ', ') FROM food_order_items i WHERE i.order_id=o.id) AS items FROM food_orders o JOIN food_merchants m ON m.id=o.merchant_id ORDER BY o.created_at DESC LIMIT 150`).all(),
        env.DB.prepare('SELECT id, driver_name, driver_phone, pickup, destination, status, created_at, started_at, finished_at FROM mobility_live_trips ORDER BY created_at DESC LIMIT 100').all(),
        env.DB.prepare(`SELECT d.id,d.service_type,d.latitude,d.longitude,d.location_updated_at,a.full_name,a.phone,a.service_area FROM mobility_drivers d JOIN driver_applications a ON a.id=d.application_id WHERE d.is_online=1 AND d.location_updated_at>=datetime('now','-90 seconds') ORDER BY a.full_name`).all(),
        env.DB.prepare(`SELECT j.id,j.customer_name,j.customer_phone,j.pickup,j.destination,j.service_type,j.status,j.created_at,a.full_name AS driver_name,(SELECT COUNT(*) FROM mobility_dispatch_offers o WHERE o.job_id=j.id) AS attempts FROM mobility_dispatch_jobs j LEFT JOIN mobility_drivers d ON d.id=j.assigned_driver_id LEFT JOIN driver_applications a ON a.id=d.application_id ORDER BY j.created_at DESC LIMIT 100`).all(),
        env.DB.prepare(`SELECT id,owner_name,vehicle_description,customer_name,customer_phone,ends_at,status,created_at FROM car_rental_tracking_sessions ORDER BY created_at DESC LIMIT 100`).all(),
        env.DB.prepare("SELECT id,reference,owner_name,business_name,category,phone,email,area,description,status,created_at FROM partner_accounts ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,created_at DESC LIMIT 200").all(),
        env.DB.prepare("SELECT l.id,l.title,l.description,l.price_xof,l.area,l.status,l.created_at,a.business_name,a.category,a.phone,(SELECT object_key FROM partner_listing_images i WHERE i.listing_id=l.id ORDER BY i.created_at DESC, i.rowid DESC LIMIT 1) AS image_key FROM partner_listings l JOIN partner_accounts a ON a.id=l.partner_id ORDER BY CASE l.status WHEN 'pending' THEN 0 ELSE 1 END,l.created_at DESC LIMIT 300").all(),
        env.DB.prepare("SELECT id,customer_name,customer_phone,vehicle_request,pickup_area,start_at,end_at,with_driver,notes,status,created_at FROM car_rental_bookings ORDER BY CASE status WHEN 'requested' THEN 0 WHEN 'contacted' THEN 1 ELSE 2 END,created_at DESC LIMIT 100").all(),
      ])
      return json({ merchants: merchants.results, drivers: drivers.results, mechanics: mechanics.results, carRentals: carRentals.results, orders: orders.results, liveTrips: liveTrips.results, onlineDrivers: onlineDrivers.results, dispatchJobs: dispatchJobs.results, rentalTracking: rentalTracking.results, unifiedPartners: unifiedPartners.results, unifiedListings: unifiedListings.results, rentalBookings: rentalBookings.results })
    },
    POST: async ({ request }) => {
      const env = bindings()
      if (!env.DB) return json({ error: 'Base de données indisponible.' }, 503)
      if (!originAllowed(request)) return json({ error: 'Origine non autorisée.' }, 403)
      const contentLength = Number(request.headers.get('content-length') || 0)
      if (contentLength > 16_384) return json({ error: 'Demande trop volumineuse.' }, 413)
      const contentType = request.headers.get('content-type') || ''
      if (!contentType.toLowerCase().includes('application/json')) return json({ error: 'Type de contenu non accepté.' }, 415)
      const body = await request.json().catch(() => null) as null | { action?: string; password?: string; id?: string; status?: string; driverName?: string; driverPhone?: string; pickup?: string; destination?: string; customerName?: string; customerPhone?: string; serviceType?: string; latitude?: number; longitude?: number; rentalId?: string; vehicle?: string; endsAt?: string }
      if (!body || typeof body !== 'object') return json({ error: 'Requête invalide.' }, 400)

      if (body.action === 'login') {
        if (!env.DAKAR_ADMIN_PASSWORD || !env.DAKAR_ADMIN_SESSION_SECRET) return json({ error: 'L’administrateur doit encore être configuré dans les paramètres du site.' }, 503)
        try { await enforceRateLimit(env.DB, 'admin-login', 5, 900, request) }
        catch { return json({ error: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.' }, 429, { 'Retry-After': '900' }) }
        if (typeof body.password !== 'string' || body.password.length > 256 || !(await safeEqual(body.password, env.DAKAR_ADMIN_PASSWORD))) return json({ error: 'Mot de passe incorrect.' }, 401)
        const tokenBytes = new Uint8Array(32); crypto.getRandomValues(tokenBytes)
        const token = hex(tokenBytes); const tokenHash = await sessionHash(token, env.DAKAR_ADMIN_SESSION_SECRET); const now = Math.floor(Date.now() / 1000)
        await env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(now).run()
        await env.DB.prepare('INSERT INTO admin_sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)').bind(tokenHash, now, now + SESSION_SECONDS).run()
        return json({ ok: true }, 200, { 'Set-Cookie': `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}` })
      }

      if (!(await authenticated(request, env))) return json({ error: 'Connexion requise.' }, 401)
      try { await enforceRateLimit(env.DB, 'admin-actions', 120, 60, request) } catch { return json({ error: 'Trop d’actions administrateur. Réessayez dans un instant.' }, 429, { 'Retry-After': '60' }) }
      if (body.action === 'create-live-trip') {
        const fields = [body.driverName, body.driverPhone, body.pickup, body.destination]
        if (fields.some(v => typeof v !== 'string' || !v.trim() || v.length > 180)) return json({ error: 'Renseignez le chauffeur, son téléphone, le départ et la destination (180 caractères maximum).' }, 400)
        const driverToken = randomToken(); const shareToken = randomToken(); const id = crypto.randomUUID()
        await env.DB.prepare('INSERT INTO mobility_live_trips (id, driver_name, driver_phone, pickup, destination, driver_token_hash, share_token_hash) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(id, body.driverName!.trim(), body.driverPhone!.trim(), body.pickup!.trim(), body.destination!.trim(), await hash(driverToken), await hash(shareToken)).run()
        const base = new URL(request.url).origin
        return json({ ok: true, driverUrl: `${base}/chauffeur/${driverToken}`, customerUrl: `${base}/suivi/${shareToken}` })
      }
      if (body.action === 'create-dispatch-job') {
        const strings=[body.customerName,body.customerPhone,body.pickup,body.destination]
        const latitude=Number(body.latitude),longitude=Number(body.longitude);if(strings.some(v=>typeof v!=='string'||!v.trim()||v.length>180)||!['taxi','delivery','chauffeur'].includes(body.serviceType||'')||!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude < -90||latitude>90||longitude < -180||longitude>180)return json({error:'Informations de course ou coordonnées GPS invalides.'},400)
        const id=crypto.randomUUID(),shareToken=randomToken();await env.DB.prepare("INSERT INTO mobility_dispatch_jobs (id,customer_name,customer_phone,pickup,destination,pickup_latitude,pickup_longitude,service_type,share_token_hash) VALUES (?,?,?,?,?,?,?,?,?)").bind(id,body.customerName!.trim(),body.customerPhone!.trim(),body.pickup!.trim(),body.destination!.trim(),latitude,longitude,body.serviceType!,await hash(shareToken)).run()
        return json({ok:true,jobId:id,customerUrl:`${new URL(request.url).origin}/suivi-course/${shareToken}`})
      }
      if (body.action === 'confirm-rental-booking' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && typeof body.rentalId === 'string' && /^[0-9a-f-]{36}$/i.test(body.rentalId)) {
        const booking = await env.DB.prepare("SELECT * FROM car_rental_bookings WHERE id=? AND status='contacted'").bind(body.id).first() as any
        const owner = await env.DB.prepare("SELECT id,owner_name,phone,vehicle_description FROM car_rental_applications WHERE id=? AND status='approved'").bind(body.rentalId).first() as any
        if (!booking || !owner || booking.end_at <= new Date().toISOString().slice(0,19).replace('T',' ')) return json({error:'La demande doit être encore valide et la disponibilité confirmée par le propriétaire. Vérifiez aussi que le propriétaire est validé.'},409)
        const clientToken=randomToken(), ownerToken=randomToken(), sessionId=crypto.randomUUID()
        await env.DB.prepare('INSERT INTO car_rental_tracking_sessions (id,owner_name,owner_phone,vehicle_description,customer_name,customer_phone,ends_at,client_token_hash,owner_token_hash) VALUES (?,?,?,?,?,?,?,?,?)').bind(sessionId,owner.owner_name,owner.phone,owner.vehicle_description,booking.customer_name,booking.customer_phone,booking.end_at,await hash(clientToken),await hash(ownerToken)).run()
        await env.DB.prepare("UPDATE car_rental_bookings SET status='confirmed',rental_id=?,tracking_session_id=?,updated_at=datetime('now') WHERE id=?").bind(owner.id,sessionId,booking.id).run()
        const base=new URL(request.url).origin
        return json({ok:true,clientUrl:`${base}/location-voiture/${clientToken}`,ownerUrl:`${base}/suivi-voiture/${ownerToken}`})
      }
      if (body.action === 'rental-booking-status' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && ['contacted','rejected'].includes(body.status || '')) {
        await env.DB.prepare("UPDATE car_rental_bookings SET status=?,updated_at=datetime('now') WHERE id=? AND status IN ('requested','contacted')").bind(body.status,body.id).run(); return json({ok:true})
      }
      if (body.action === 'create-rental-tracking') {
        const fields = [body.rentalId, body.customerName, body.customerPhone, body.vehicle, body.endsAt]
        if (fields.some(v => typeof v !== 'string' || !v.trim() || v.length > 180) || !/^[0-9a-f-]{36}$/i.test(body.rentalId!)) return json({ error: 'Renseignez le propriétaire, le véhicule, le locataire et la fin de location.' }, 400)
        const endDate = new Date(body.endsAt!)
        if (!Number.isFinite(endDate.getTime()) || endDate.getTime() <= Date.now() || endDate.getTime() > Date.now() + 45 * 24 * 60 * 60 * 1000) return json({ error: 'La fin de location doit être une date future, dans les 45 prochains jours.' }, 400)
        const owner = await env.DB.prepare("SELECT id,owner_name,phone,vehicle_description FROM car_rental_applications WHERE id=? AND status='approved'").bind(body.rentalId).first() as any
        if (!owner) return json({ error: 'Ce propriétaire doit être validé avant de créer un suivi GPS.' }, 403)
        const id = crypto.randomUUID(); const clientToken = randomToken(); const ownerToken = randomToken()
        await env.DB.prepare('INSERT INTO car_rental_tracking_sessions (id,owner_name,owner_phone,vehicle_description,customer_name,customer_phone,ends_at,client_token_hash,owner_token_hash) VALUES (?,?,?,?,?,?,?,?,?)')
          .bind(id, owner.owner_name, owner.phone, body.vehicle!.trim(), body.customerName!.trim(), body.customerPhone!.trim(), endDate.toISOString().slice(0,19).replace('T',' '), await hash(clientToken), await hash(ownerToken)).run()
        const base = new URL(request.url).origin
        return json({ ok: true, clientUrl: `${base}/location-voiture/${clientToken}`, ownerUrl: `${base}/suivi-voiture/${ownerToken}` })
      }
      if (body.action === 'rental-tracking-status' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && body.status === 'cancelled') {
        await env.DB.prepare("UPDATE car_rental_tracking_sessions SET status='cancelled',latitude=NULL,longitude=NULL,accuracy=NULL,location_updated_at=NULL,finished_at=datetime('now') WHERE id=? AND status IN ('pending','active')").bind(body.id).run()
        return json({ ok: true })
      }
      if (body.action === 'live-trip-status' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && ['cancelled'].includes(body.status || '')) {
        await env.DB.prepare("UPDATE mobility_live_trips SET status='cancelled', latitude=NULL, longitude=NULL, accuracy=NULL, heading=NULL, speed=NULL, location_updated_at=NULL, finished_at=datetime('now') WHERE id=? AND status IN ('assigned','active')").bind(body.id).run()
        return json({ ok: true })
      }

      if (body.action === 'logout') {
        const token = cookieValue(request)
        await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(await sessionHash(token, env.DAKAR_ADMIN_SESSION_SECRET!)).run()
        return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() })
      }

      if (body.action === 'unified-listing-status' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && ['approved','rejected','pending','suspended'].includes(body.status || '')) {
        await env.DB.prepare("UPDATE partner_listings SET status=?,updated_at=datetime('now') WHERE id=?").bind(body.status,body.id).run()
        return json({ok:true})
      }
      if (body.action === 'unified-partner-status' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && ['approved','rejected','pending','suspended'].includes(body.status || '')) {
        await env.DB.prepare("UPDATE partner_accounts SET status=?,updated_at=datetime('now') WHERE id=?").bind(body.status,body.id).run()
        return json({ok:true})
      }
      if (body.action === 'merchant-status' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && ['approved', 'rejected', 'pending'].includes(body.status || '')) {
        await env.DB.prepare('UPDATE food_merchants SET status = ? WHERE id = ?').bind(body.status, body.id).run()
        return json({ ok: true })
      }
      if (body.action === 'driver-status' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && ['approved', 'rejected', 'pending'].includes(body.status || '')) {
        await env.DB.prepare('UPDATE driver_applications SET status = ? WHERE id = ?').bind(body.status, body.id).run()
        if(body.status==='approved'){const app=await env.DB.prepare('SELECT service_type FROM driver_applications WHERE id=?').bind(body.id).first<any>();await env.DB.prepare("INSERT INTO mobility_drivers (id,application_id,status,service_type) VALUES (?,?, 'active', ?) ON CONFLICT(application_id) DO UPDATE SET status='active',service_type=excluded.service_type,updated_at=datetime('now')").bind(crypto.randomUUID(),body.id,app?.service_type||'taxi').run()} else {await env.DB.prepare("UPDATE mobility_drivers SET status='suspended',is_online=0,latitude=NULL,longitude=NULL,location_updated_at=NULL,updated_at=datetime('now') WHERE application_id=?").bind(body.id).run()}
        return json({ ok: true })
      }
      if (body.action === 'car-rental-status' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && ['approved', 'rejected', 'pending', 'suspended'].includes(body.status || '')) {
        await env.DB.prepare(`UPDATE car_rental_applications SET status = ?, updated_at = datetime('now') WHERE id = ?`).bind(body.status, body.id).run()
        return json({ ok: true })
      }
      if (body.action === 'mechanic-status' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && ['approved', 'rejected', 'pending', 'suspended'].includes(body.status || '')) {
        await env.DB.prepare(`UPDATE mechanic_applications SET status = ?, updated_at = datetime('now') WHERE id = ?`).bind(body.status, body.id).run()
        return json({ ok: true })
      }
      if (body.action === 'order-status' && typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) && ['accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'].includes(body.status || '')) {
        const current = await env.DB.prepare('SELECT status FROM food_orders WHERE id = ?').bind(body.id).first<{ status: string }>()
        const allowedFrom: Record<string, string[]> = { accepted: ['awaiting_payment', 'paid'], preparing: ['accepted'], ready: ['preparing'], out_for_delivery: ['ready'], delivered: ['out_for_delivery'], cancelled: ['awaiting_payment', 'paid', 'accepted', 'preparing', 'ready'] }
        if (!current || !allowedFrom[body.status!]?.includes(current.status)) return json({ error: 'Cette commande ne peut pas passer à ce statut.' }, 409)
        await env.DB.prepare(`UPDATE food_orders SET status = ?, updated_at = datetime('now') WHERE id = ?`).bind(body.status, body.id).run()
        return json({ ok: true })
      }
      return json({ error: 'Action non autorisée.' }, 400)
    },
  } },
})
