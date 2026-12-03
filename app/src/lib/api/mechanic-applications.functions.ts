import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'
import { bindings } from '../bindings.server'
import { enforceRateLimit } from './rate-limit.server'

const mechanicApplicationSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{8,20}$/),
  serviceArea: z.string().trim().min(2).max(100),
  specialties: z.string().trim().min(3).max(240),
  availability: z.string().trim().max(400),
  privacyConsent: z.literal(true),
  website: z.string().max(0).optional(),
})

export const submitMechanicApplication = createServerFn({ method: 'POST' })
  .validator(mechanicApplicationSchema)
  .handler(async ({ data }) => {
    if (data.website) return { ok: true }
    const { DB } = bindings()
    if (!DB) throw new Error('Les inscriptions de mécaniciens sont momentanément indisponibles.')
    await enforceRateLimit(DB, 'mechanic-application', 5, 3600, getRequest())
    const id = crypto.randomUUID()
    await DB.prepare(`INSERT INTO mechanic_applications (id, full_name, phone, service_area, specialties, availability, privacy_consent) VALUES (?, ?, ?, ?, ?, ?, 1)`)
      .bind(id, data.fullName, data.phone, data.serviceArea, data.specialties, data.availability).run()
    return { ok: true, reference: id.replace(/-/g, '').slice(0, 10).toUpperCase() }
  })
