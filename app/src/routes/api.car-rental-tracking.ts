import { createFileRoute } from '@tanstack/react-router'
import { bindings } from '../lib/bindings.server'
import { enforceRateLimit } from '../lib/api/rate-limit.server'

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store, private' } })
}
function validToken(value: unknown): value is string { return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value) }
async function hash(value: string) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), byte => byte.toString(16).padStart(2, '0')).join('') }
function validCoords(latitude: unknown, longitude: unknown) { return typeof latitude === 'number' && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 && typeof longitude === 'number' && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180 }
export const Route = createFileRoute('/api/car-rental-tracking')({ server: { handlers: {
  GET: async ({ request }) => {
    const { DB } = bindings(); if (!DB) return json({ error: 'Service GPS indisponible.' }, 503)
    try { await enforceRateLimit(DB, 'car-rental-gps-read', 180, 60, request) }
    catch { return json({ error: 'Trop de consultations. Réessayez dans un instant.' }, 429) }
    const url = new URL(request.url); const client = url.searchParams.get('client'); const owner = url.searchParams.get('owner')
    if (!validToken(client) && !validToken(owner)) return json({ error: 'Lien de suivi invalide.' }, 400)
    const isOwner = validToken(owner); const token = isOwner ? owner : client!
    const field = isOwner ? 'owner_token_hash' : 'client_token_hash'
    const row = await DB.prepare(`SELECT owner_name, vehicle_description, customer_name, ends_at, status, latitude, longitude, accuracy, location_updated_at, started_at, finished_at FROM car_rental_tracking_sessions WHERE ${field}=?`).bind(await hash(token)).first() as any
    if (!row) return json({ error: 'Location introuvable.' }, 404)
    if (['pending', 'active'].includes(row.status) && row.ends_at <= new Date().toISOString().slice(0, 19).replace('T', ' ')) {
      await DB.prepare(`UPDATE car_rental_tracking_sessions SET status='expired', latitude=NULL, longitude=NULL, accuracy=NULL, location_updated_at=NULL, finished_at=datetime('now') WHERE ${field}=?`).bind(await hash(token)).run()
      row.status = 'expired'; row.latitude = null; row.longitude = null; row.location_updated_at = null
    }
    return json({ rental: { ownerName: row.owner_name, vehicle: row.vehicle_description, customerName: row.customer_name, endsAt: row.ends_at, status: row.status, location: row.status === 'active' && row.latitude != null && row.longitude != null ? { latitude: row.latitude, longitude: row.longitude, accuracy: row.accuracy, updatedAt: row.location_updated_at } : null, startedAt: row.started_at, finishedAt: row.finished_at } })
  },
  POST: async ({ request }) => {
    const { DB } = bindings(); if (!DB) return json({ error: 'Service GPS indisponible.' }, 503)
    if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'Origine non autorisée.' }, 403)
    const contentLength = Number(request.headers.get('content-length') || 0)
    if (contentLength > 8_192) return json({ error: 'Demande trop volumineuse.' }, 413)
    const body = await request.json().catch(() => null) as any
    if (!body || !validToken(body.clientToken)) return json({ error: 'Lien de partage invalide.' }, 400)
    try { await enforceRateLimit(DB, 'car-rental-gps', 90, 60, request) }
    catch { return json({ error: 'Trop de mises à jour GPS. Réessayez dans un instant.' }, 429) }
    const tokenHash = await hash(body.clientToken)
    const session = await DB.prepare('SELECT id, status, ends_at FROM car_rental_tracking_sessions WHERE client_token_hash=?').bind(tokenHash).first() as any
    if (!session) return json({ error: 'Cette location est introuvable.' }, 404)
    if (['completed', 'cancelled', 'expired'].includes(session.status) || session.ends_at <= new Date().toISOString().slice(0, 19).replace('T', ' ')) {
      await DB.prepare("UPDATE car_rental_tracking_sessions SET status='expired', latitude=NULL, longitude=NULL, accuracy=NULL, location_updated_at=NULL, finished_at=datetime('now') WHERE id=? AND status IN ('pending','active')").bind(session.id).run()
      return json({ error: 'La période de location est terminée. Le partage GPS est arrêté.' }, 409)
    }
    if (body.action === 'start') {
      const result = await DB.prepare("UPDATE car_rental_tracking_sessions SET status='active', started_at=COALESCE(started_at,datetime('now')) WHERE id=? AND status='pending'").bind(session.id).run()
      if (!result.meta?.changes && session.status !== 'active') return json({ error: 'Le partage GPS ne peut pas démarrer.' }, 409)
      return json({ ok: true, status: 'active' })
    }
    if (body.action === 'location') {
      if (session.status !== 'active') return json({ error: 'Démarrez le partage GPS avant d’envoyer votre position.' }, 409)
      if (!validCoords(body.latitude, body.longitude)) return json({ error: 'Coordonnées GPS invalides.' }, 400)
      const accuracy = typeof body.accuracy === 'number' && Number.isFinite(body.accuracy) ? Math.max(0, Math.min(10000, body.accuracy)) : null
      await DB.prepare("UPDATE car_rental_tracking_sessions SET latitude=?, longitude=?, accuracy=?, location_updated_at=datetime('now') WHERE id=? AND status='active'").bind(body.latitude, body.longitude, accuracy, session.id).run()
      return json({ ok: true })
    }
    if (body.action === 'finish') {
      await DB.prepare("UPDATE car_rental_tracking_sessions SET status='completed', latitude=NULL, longitude=NULL, accuracy=NULL, location_updated_at=NULL, finished_at=datetime('now') WHERE id=? AND status IN ('pending','active')").bind(session.id).run()
      return json({ ok: true, status: 'completed' })
    }
    return json({ error: 'Action non reconnue.' }, 400)
  },
} } })
