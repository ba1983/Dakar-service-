import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'
import { bindings } from '../bindings.server'
import { enforceRateLimit } from './rate-limit.server'

const schema = z.object({
  ownerName: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{8,20}$/),
  serviceArea: z.string().trim().min(2).max(100),
  vehicleDescription: z.string().trim().min(3).max(240),
  pricingAvailability: z.string().trim().max(400),
  privacyConsent: z.literal(true),
  website: z.string().max(0).optional(),
})

export const submitCarRentalApplication = createServerFn({ method: 'POST' })
  .validator(schema)
  .handler(async ({ data }) => {
    if (data.website) return { ok: true, reference: 'OK' }
    const { DB } = bindings()
    if (!DB) throw new Error('Les inscriptions de location sont momentanément indisponibles.')
    await enforceRateLimit(DB, 'car-rental-application', 5, 3600, getRequest())
    const id = crypto.randomUUID()
    await DB.prepare(`INSERT INTO car_rental_applications (id, owner_name, phone, service_area, vehicle_description, pricing_availability, privacy_consent) VALUES (?, ?, ?, ?, ?, ?, 1)`)
      .bind(id, data.ownerName, data.phone, data.serviceArea, data.vehicleDescription, data.pricingAvailability).run()
    return { ok: true, reference: id.replace(/-/g, '').slice(0, 10).toUpperCase() }
  })
