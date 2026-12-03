import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'
import { bindings } from '../bindings.server'
import { enforceRateLimit } from './rate-limit.server'

const applicationSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{8,20}$/),
  email: z.string().trim().max(160).email().or(z.literal('')),
  serviceArea: z.string().trim().min(2).max(100),
  vehicleDescription: z.string().trim().min(3).max(160),
  serviceType: z.enum(['taxi','delivery','chauffeur']),
  privacyConsent: z.literal(true),
  website: z.string().max(0).optional(),
})

export const submitDriverApplication = createServerFn({ method: 'POST' })
  .validator(applicationSchema)
  .handler(async ({ data }) => {
    // Honeypot field: silently reject automated form submissions.
    if (data.website) return { ok: true }
    const { DB } = bindings()
    if (!DB) throw new Error('Le service d’inscription est momentanément indisponible.')
    await enforceRateLimit(DB, 'driver-application', 5, 3600, getRequest())

    const id = crypto.randomUUID()
    await DB.prepare(`
      INSERT INTO driver_applications
        (id, full_name, phone, email, service_area, vehicle_description, service_type, privacy_consent)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `).bind(
      id,
      data.fullName,
      data.phone,
      data.email,
      data.serviceArea,
      data.vehicleDescription,
      data.serviceType,
    ).run()

    return { ok: true, reference: id.slice(0, 8).toUpperCase() }
  })
