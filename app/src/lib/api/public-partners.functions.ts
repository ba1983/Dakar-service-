import { createServerFn } from '@tanstack/react-start'
import { bindings } from '../bindings.server'

export const getPublicPartnerListings = createServerFn({ method: 'GET' }).handler(async () => {
  const { DB } = bindings()
  if (!DB) return []
  const rows = await DB.prepare("SELECT l.id,l.title,l.description,l.price_xof,l.area,a.business_name,a.category,a.phone,(SELECT object_key FROM partner_listing_images i WHERE i.listing_id=l.id ORDER BY i.created_at DESC, i.rowid DESC LIMIT 1) AS image_key FROM partner_listings l INNER JOIN partner_accounts a ON a.id=l.partner_id WHERE l.status='approved' AND a.status='approved' ORDER BY l.created_at DESC LIMIT 200").all<any>()
  return rows.results.map((r: any) => ({ ...r, image_url: r.image_key ? `/api/partner-images?key=${encodeURIComponent(r.image_key)}` : null, price_xof: r.price_xof == null ? null : Number(r.price_xof) }))
})
