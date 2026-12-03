import { createFileRoute } from '@tanstack/react-router'
import { bindings } from '../lib/bindings.server'
import { enforceRateLimit } from '../lib/api/rate-limit.server'

function json(data: unknown, status = 200, extraHeaders?: HeadersInit) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...Object.fromEntries(new Headers(extraHeaders)) },
  })
}

export const Route = createFileRoute('/api/car-rental-bookings')({
  server: { handlers: {
    GET: async ({ request }) => {
      const { DB } = bindings()
      if (!DB) return json({ error: 'Service indisponible.' }, 503)
      try { await enforceRateLimit(DB, 'car-rental-list-read', 60, 60, request) }
      catch { return json({ error: 'Trop de consultations. Réessayez dans un instant.' }, 429, { 'Retry-After': '60' }) }
      const rows = await DB.prepare(
        "SELECT id,service_area,vehicle_description,pricing_availability FROM car_rental_applications WHERE status='approved' ORDER BY created_at DESC LIMIT 100",
      ).all()
      return json({ vehicles: rows.results })
    },
    POST: async ({ request }) => {
      const { DB } = bindings()
      if (!DB) return json({ error: 'Service indisponible.' }, 503)
      if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'Origine non autorisée.' }, 403)
      const contentLength = Number(request.headers.get('content-length') || 0)
      if (contentLength > 16_384) return json({ error: 'Demande trop volumineuse.' }, 413)
      try {
        await enforceRateLimit(DB, 'car-rental-booking-request', 4, 900, request)
      } catch {
        return json({ error: 'Trop de demandes. Réessayez dans 15 minutes.' }, 429, { 'Retry-After': '900' })
      }
      const body = await request.json().catch(() => null) as Record<string, unknown> | null
      const fields = ['customerName', 'customerPhone', 'vehicleRequest', 'pickupArea', 'startAt', 'endAt'] as const
      if (!body || fields.some((key) => typeof body[key] !== 'string' || !(body[key] as string).trim() || (body[key] as string).length > 180) || typeof body.withDriver !== 'boolean' || (body.notes !== undefined && (typeof body.notes !== 'string' || body.notes.length > 600))) {
        return json({ error: 'Vérifiez les informations obligatoires.' }, 400)
      }
      const start = new Date(body.startAt as string)
      const end = new Date(body.endAt as string)
      if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start <= new Date() || end <= start || end.getTime() - start.getTime() > 45 * 86_400_000) {
        return json({ error: 'Choisissez des dates futures valides (45 jours maximum).' }, 400)
      }
      if (!/^\+?[0-9 ()-]{8,20}$/.test(body.customerPhone as string)) return json({ error: 'Numéro de téléphone invalide.' }, 400)
      const id = crypto.randomUUID()
      await DB.prepare('INSERT INTO car_rental_bookings (id,customer_name,customer_phone,vehicle_request,pickup_area,start_at,end_at,with_driver,notes) VALUES (?,?,?,?,?,?,?,?,?)')
        .bind(id, (body.customerName as string).trim(), (body.customerPhone as string).trim(), (body.vehicleRequest as string).trim(), (body.pickupArea as string).trim(), start.toISOString().slice(0, 19).replace('T', ' '), end.toISOString().slice(0, 19).replace('T', ' '), body.withDriver ? 1 : 0, typeof body.notes === 'string' ? body.notes.trim() : '')
        .run()
      return json({ ok: true, reference: id.replace(/-/g, '').slice(0, 10).toUpperCase() })
    },
  } },
})
