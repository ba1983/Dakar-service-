import { createFileRoute } from '@tanstack/react-router'
import { bindings } from '../lib/bindings.server'
import { enforceRateLimit } from '../lib/api/rate-limit.server'

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store, private' } })
}
async function hash(value: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}
function validToken(value: string | null) { return !!value && /^[a-f0-9]{64}$/.test(value) }

export const Route = createFileRoute('/api/mobility-tracking')({
  server: { handlers: {
    GET: async ({ request }) => {
      const env = bindings()
      if (!env.DB) return json({ error: 'Service indisponible.' }, 503)
      try { await enforceRateLimit(env.DB, 'mobility-tracking-read', 180, 60, request) } catch { return json({ error: 'Trop de consultations. Réessayez dans un instant.' }, 429) }
      const url = new URL(request.url)
      const driverToken = url.searchParams.get('driver')
      if (validToken(driverToken)) {
        const driverTrip = await env.DB.prepare('SELECT driver_name, pickup, destination, status FROM mobility_live_trips WHERE driver_token_hash = ?').bind(await hash(driverToken!)).first<any>()
        if (!driverTrip) return json({ error: 'Lien chauffeur invalide.' }, 404)
        return json({ trip: { driverName: driverTrip.driver_name, pickup: driverTrip.pickup, destination: driverTrip.destination, status: driverTrip.status } })
      }
      const token = url.searchParams.get('share')
      if (!validToken(token)) return json({ error: 'Lien de suivi invalide.' }, 400)
      const trip = await env.DB.prepare(`SELECT pickup, destination, driver_name, status, latitude, longitude, accuracy, heading, speed, location_updated_at, started_at, finished_at FROM mobility_live_trips WHERE share_token_hash = ?`).bind(await hash(token!)).first<any>()
      if (!trip) return json({ error: 'Course introuvable.' }, 404)
      const active = trip.status === 'active'
      const freshLocation = active && trip.latitude != null && trip.longitude != null && trip.location_updated_at && Date.now() - new Date(trip.location_updated_at + 'Z').getTime() <= 90_000
      return json({ trip: { pickup: trip.pickup, destination: trip.destination, driverName: trip.driver_name, status: trip.status, location: freshLocation ? { latitude: trip.latitude, longitude: trip.longitude, accuracy: trip.accuracy, heading: trip.heading, speed: trip.speed, updatedAt: trip.location_updated_at } : null, startedAt: trip.started_at, finishedAt: trip.finished_at } })
    },
    POST: async ({ request }) => {
      const env = bindings()
      if (!env.DB) return json({ error: 'Service indisponible.' }, 503)
      if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'Origine non autorisée.' }, 403)
      const contentLength = Number(request.headers.get('content-length') || 0)
      if (contentLength > 8_192) return json({ error: 'Demande trop volumineuse.' }, 413)
      let body: any
      try { body = await request.json() } catch { return json({ error: 'Requête invalide.' }, 400) }
      if (!body || !validToken(body.driverToken)) return json({ error: 'Accès chauffeur invalide.' }, 401)
      try { await enforceRateLimit(env.DB, 'mobility-gps', 30, 60, request) } catch { return json({ error: 'Trop de mises à jour. Réessayez dans un instant.' }, 429) }
      const tokenHash = await hash(body.driverToken)
      const trip = await env.DB.prepare('SELECT id, status FROM mobility_live_trips WHERE driver_token_hash = ?').bind(tokenHash).first<{id:string;status:string}>()
      if (!trip) return json({ error: 'Accès chauffeur invalide.' }, 401)
      if (body.action === 'start') {
        if (trip.status !== 'assigned') return json({ error: 'Cette course ne peut plus être démarrée.' }, 409)
        await env.DB.prepare("UPDATE mobility_live_trips SET status='active', started_at=datetime('now') WHERE id=? AND status='assigned'").bind(trip.id).run()
        return json({ ok: true, status: 'active' })
      }
      if (body.action === 'location') {
        if (trip.status !== 'active') return json({ error: 'Le suivi GPS n’est pas actif.' }, 409)
        const { latitude, longitude, accuracy, heading, speed } = body
        if (![latitude, longitude].every((v:unknown) => typeof v === 'number' && Number.isFinite(v)) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return json({ error: 'Position GPS invalide.' }, 400)
        const safeAccuracy = typeof accuracy === 'number' && Number.isFinite(accuracy) ? Math.max(0, Math.min(10000, accuracy)) : null
        const safeHeading = typeof heading === 'number' && Number.isFinite(heading) ? ((heading % 360) + 360) % 360 : null
        const safeSpeed = typeof speed === 'number' && Number.isFinite(speed) ? Math.max(0, Math.min(150, speed)) : null
        await env.DB.prepare("UPDATE mobility_live_trips SET latitude=?,longitude=?,accuracy=?,heading=?,speed=?,location_updated_at=datetime('now') WHERE id=? AND status='active'").bind(latitude, longitude, safeAccuracy, safeHeading, safeSpeed, trip.id).run()
        return json({ ok: true })
      }
      if (body.action === 'finish') {
        if (trip.status !== 'active' && trip.status !== 'assigned') return json({ error: 'Cette course est déjà terminée.' }, 409)
        await env.DB.prepare("UPDATE mobility_live_trips SET status='completed',latitude=NULL,longitude=NULL,accuracy=NULL,heading=NULL,speed=NULL,location_updated_at=NULL,finished_at=datetime('now') WHERE id=? AND status IN ('active','assigned')").bind(trip.id).run()
        return json({ ok: true, status: 'completed' })
      }
      return json({ error: 'Action inconnue.' }, 400)
    },
  } },
})
