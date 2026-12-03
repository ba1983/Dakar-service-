import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'
import { bindings } from '../bindings.server'
import { enforceRateLimit } from './rate-limit.server'

export const getFoodOrderCatalog = createServerFn({ method: 'GET' }).handler(async () => {
  const { DB } = bindings()
  if (!DB) throw new Error('Le catalogue est momentanément indisponible.')
  const result = await DB.prepare(`SELECT m.id, m.business_name, m.area, m.phone, m.accepts_delivery, m.opening_hours, m.business_type,
    i.id AS item_id, i.name AS item_name, i.description AS item_description, i.price_xof, i.category AS item_category, i.unit AS item_unit
    FROM food_merchants m LEFT JOIN food_menu_items i ON i.merchant_id=m.id AND i.is_available=1
    WHERE m.status='approved' ORDER BY m.business_name, i.name`).all<any>()
  const merchants = new Map<string, any>()
  for (const row of result.results) {
    if (!merchants.has(row.id)) merchants.set(row.id, { id:String(row.id), name:String(row.business_name), area:String(row.area), phone:String(row.phone), acceptsDelivery:Number(row.accepts_delivery)===1, hours:String(row.opening_hours||''), type:String(row.business_type), paymentCodes:{}, menu:[] })
    if (row.item_id) merchants.get(row.id).menu.push({ id:String(row.item_id), name:String(row.item_name), description:String(row.item_description||''), price:Number(row.price_xof), category:String(row.item_category || 'meal'), unit:String(row.item_unit || 'piece') })
  }
  const paymentProfiles = await DB.prepare("SELECT merchant_id, provider, merchant_reference FROM food_merchant_payment_profiles WHERE onboarding_status = 'verified' AND direct_settlement_confirmed = 1 AND merchant_reference IS NOT NULL AND merchant_reference != ''").all<any>()
  for (const profile of paymentProfiles.results) { const merchant = merchants.get(String(profile.merchant_id)); if (merchant && profile.merchant_reference) merchant.paymentCodes[String(profile.provider)] = String(profile.merchant_reference) }
  return { merchants:Array.from(merchants.values()) }
})

const orderSchema = z.object({
  merchantId:z.string().uuid(), customerName:z.string().trim().min(2).max(100), customerPhone:z.string().trim().regex(/^\+?[0-9 ()-]{8,20}$/),
  address:z.string().trim().min(4).max(240), delivery:z.boolean(), deliveryLatitude:z.number().min(-90).max(90).nullable(), deliveryLongitude:z.number().min(-180).max(180).nullable(), spice:z.enum(['none','mild','medium','hot']),
  meat:z.enum(['not_applicable','meat','chicken','liver']), dibiChoice:z.enum(['not_applicable','viande','chicken','liver','lakass']), notes:z.string().trim().max(500),
  items:z.array(z.object({ menuItemId:z.string().uuid(), quantity:z.number().int().min(1).max(20) })).min(1).max(20),
  website:z.string().max(0).optional(),
})
export const submitFoodCustomerOrder = createServerFn({ method: 'POST' }).validator(orderSchema).handler(async ({data}) => {
  if (data.website) return { ok:true }
  const { DB }=bindings(); if(!DB) throw new Error('Les commandes sont momentanément indisponibles.')
  await enforceRateLimit(DB, 'customer-food-order', 10, 3600, getRequest())
  const merchant=await DB.prepare("SELECT id, accepts_delivery FROM food_merchants WHERE id=? AND status='approved'").bind(data.merchantId).first<any>()
  if(!merchant) throw new Error('Cet établissement ne prend pas encore de commandes.')
  if(data.delivery && Number(merchant.accepts_delivery)!==1) throw new Error('Cet établissement ne propose pas la livraison.')
  if(data.delivery && (data.deliveryLatitude===null || data.deliveryLongitude===null)) throw new Error('Autorisez le GPS et confirmez votre position de livraison.')
  const ids=data.items.map(x=>x.menuItemId)
  const rows=await DB.prepare(`SELECT id,name,price_xof,unit FROM food_menu_items WHERE merchant_id=? AND is_available=1 AND id IN (${ids.map(()=>'?').join(',')})`).bind(data.merchantId,...ids).all<any>()
  const byId=new Map(rows.results.map((r:any)=>[String(r.id),r]))
  if(byId.size!==new Set(ids).size) throw new Error('Un plat sélectionné n’est plus disponible. Actualisez le menu.')
  const items=data.items.map(item=>{const row=byId.get(item.menuItemId)!;return {id:crypto.randomUUID(),menuItemId:item.menuItemId,name:String(row.name),unit:String(row.unit || 'piece'),price:Number(row.price_xof),quantity:item.quantity,line:Number(row.price_xof)*item.quantity}})
  const subtotal=items.reduce((sum,item)=>sum+item.line,0)
  const orderId=crypto.randomUUID()
  const batch=[DB.prepare(`INSERT INTO food_orders (id,merchant_id,customer_name,customer_phone,delivery_address,delivery_fee_xof,subtotal_xof,total_xof,status,spice_level,meat_choice,customer_notes,dibi_choice,delivery_latitude,delivery_longitude) VALUES (?,?,?,?,?,0,?,?, 'awaiting_payment',?,?,?,?,?,?)`).bind(orderId,data.merchantId,data.customerName,data.customerPhone,data.address,subtotal,subtotal,data.spice,data.meat,data.notes,data.dibiChoice,data.delivery ? data.deliveryLatitude : null,data.delivery ? data.deliveryLongitude : null),...items.map(item=>DB.prepare(`INSERT INTO food_order_items (id,order_id,menu_item_id,item_name,unit_price_xof,quantity,line_total_xof,unit) VALUES (?,?,?,?,?,?,?,?)`).bind(item.id,orderId,item.menuItemId,item.name,item.price,item.quantity,item.line,item.unit))]
  await DB.batch(batch)
  return {ok:true,reference:orderId.replace(/-/g,'').slice(0,10).toUpperCase(),subtotal}
})
