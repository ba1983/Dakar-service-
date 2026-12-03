import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'
import { bindings } from '../bindings.server'
import { enforceRateLimit } from './rate-limit.server'

const merchantApplicationSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  ownerName: z.string().trim().min(2).max(100),
  businessType: z.enum(['restaurant', 'dibiterie', 'fast_food', 'other']),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{8,20}$/),
  email: z.string().trim().max(160).email().or(z.literal('')),
  area: z.string().trim().min(2).max(120),
  acceptsDelivery: z.boolean(),
  openingHours: z.string().trim().max(120),
  description: z.string().trim().max(500),
  paymentMethods: z.array(z.enum(['wave', 'orange_money'])).min(1).max(2),
  waveMerchantCode: z.string().trim().max(80).optional().default(''),
  orangeMoneyMerchantCode: z.string().trim().max(80).optional().default(''),
  privacyConsent: z.literal(true),
  website: z.string().max(0).optional(),
})

export const submitFoodMerchantApplication = createServerFn({ method: 'POST' })
  .validator(merchantApplicationSchema)
  .handler(async ({ data }) => {
    if (data.website) return { ok: true }
    const { DB } = bindings()
    if (!DB) throw new Error('Les inscriptions sont momentanément indisponibles. Réessayez plus tard.')
    await enforceRateLimit(DB, 'merchant-application', 5, 3600, getRequest())

    const id = crypto.randomUUID()
    const batch = [
      DB.prepare(`INSERT INTO food_merchants
        (id, business_name, phone, area, owner_name, email, business_type, accepts_delivery, opening_hours, description, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`)
        .bind(id, data.businessName, data.phone, data.area, data.ownerName, data.email, data.businessType, data.acceptsDelivery ? 1 : 0, data.openingHours, data.description),
      ...data.paymentMethods.map((provider) => DB.prepare(`INSERT INTO food_merchant_payment_profiles
        (id, merchant_id, provider, merchant_reference, onboarding_status, direct_settlement_confirmed)
        VALUES (?, ?, ?, ?, 'pending', 0)`)
        .bind(crypto.randomUUID(), id, provider, provider === 'wave' ? data.waveMerchantCode : data.orangeMoneyMerchantCode)),
    ]
    await DB.batch(batch)
    return { ok: true, reference: id.replace(/-/g, '').slice(0, 12).toUpperCase() }
  })
