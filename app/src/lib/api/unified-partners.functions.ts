import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'
import { bindings } from '../bindings.server'
import { enforceRateLimit } from './rate-limit.server'

const categories = ['restaurant','taxi','chauffeur','delivery','car_rental','mechanic','artisan','shop','real_estate','other'] as const
const phoneSchema = z.string().trim().regex(/^\+?[0-9 ()-]{8,20}$/)
const registration = z.object({ ownerName:z.string().trim().min(2).max(100),businessName:z.string().trim().min(2).max(120),category:z.enum(categories),phone:phoneSchema,email:z.string().trim().max(160).email().or(z.literal('')),area:z.string().trim().min(2).max(120),description:z.string().trim().max(600),privacyConsent:z.literal(true),website:z.string().max(0).optional() })
export const registerUnifiedPartner = createServerFn({method:'POST'}).validator(registration).handler(async({data})=>{
  if(data.website)return {ok:true}
  const {DB}=bindings();if(!DB)throw new Error('Les inscriptions sont momentanément indisponibles.')
  await enforceRateLimit(DB,'unified-partner-register',5,3600,getRequest())
  const id=crypto.randomUUID();let reference=''
  for(let i=0;i<5;i++){const bytes=new Uint8Array(6);crypto.getRandomValues(bytes);reference=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();const exists=await DB.prepare('SELECT id FROM partner_accounts WHERE reference=?').bind(reference).first();if(!exists)break;reference=''}
  if(!reference)throw new Error('Impossible de créer votre référence. Réessayez.')
  await DB.prepare('INSERT INTO partner_accounts(id,reference,owner_name,business_name,category,phone,email,area,description) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,reference,data.ownerName,data.businessName,data.category,data.phone,data.email,data.area,data.description).run()
  return {ok:true,reference}
})
const credentials=z.object({reference:z.string().trim().toUpperCase().regex(/^[A-F0-9]{12}$/),phone:phoneSchema})
export const getUnifiedPartnerSpace=createServerFn({method:'POST'}).validator(credentials).handler(async({data})=>{
 const {DB}=bindings();if(!DB)throw new Error('Espace partenaire indisponible.')
 await enforceRateLimit(DB,'unified-partner-login',8,900,getRequest())
 const partner=await DB.prepare("SELECT id,reference,owner_name,business_name,category,phone,email,area,description,status FROM partner_accounts WHERE reference=? AND replace(replace(replace(replace(replace(phone,' ',''),'-',''),'(',''),')',''),'+','')=replace(replace(replace(replace(replace(?,' ',''),'-',''),'(',''),')',''),'+','')").bind(data.reference,data.phone).first<any>()
 if(!partner)throw new Error('Référence ou téléphone incorrect.')
 const rows=await DB.prepare('SELECT id,title,description,price_xof,area,status,created_at FROM partner_listings WHERE partner_id=? ORDER BY created_at DESC LIMIT 100').bind(partner.id).all<any>()
 return {partner:{...partner},listings:rows.results.map((r:any)=>({...r,price_xof:r.price_xof==null?null:Number(r.price_xof)}))}
})
const listingSchema=credentials.extend({action:z.enum(['add','edit','delete']),listingId:z.string().uuid().optional(),title:z.string().trim().min(2).max(120).optional(),description:z.string().trim().max(800).optional(),priceXof:z.number().int().min(0).max(1000000000).nullable().optional(),area:z.string().trim().min(2).max(120).optional()})
export const manageUnifiedPartnerListing=createServerFn({method:'POST'}).validator(listingSchema).handler(async({data})=>{
 const {DB}=bindings();if(!DB)throw new Error('Espace partenaire indisponible.')
 await enforceRateLimit(DB,'unified-partner-listing',30,300,getRequest())
 const partner=await DB.prepare("SELECT id,status FROM partner_accounts WHERE reference=? AND replace(replace(replace(replace(replace(phone,' ',''),'-',''),'(',''),')',''),'+','')=replace(replace(replace(replace(replace(?,' ',''),'-',''),'(',''),')',''),'+','')").bind(data.reference,data.phone).first<any>()
 if(!partner||partner.status!=='approved')throw new Error('Votre compte doit être validé avant de gérer vos annonces.')
 if(data.action==='add'){
  if(!data.title||!data.area)throw new Error('Titre et quartier obligatoires.')
  const listingId=crypto.randomUUID()
  await DB.prepare('INSERT INTO partner_listings(id,partner_id,title,description,price_xof,area,status) VALUES(?,?,?,?,?,?,\'pending\')').bind(listingId,partner.id,data.title,data.description||'',data.priceXof??null,data.area).run()
  return {ok:true,listingId}
 }else if(data.action==='edit'&&data.listingId){if(!data.title||!data.area)throw new Error('Titre et quartier obligatoires.');const result=await DB.prepare("UPDATE partner_listings SET title=?,description=?,price_xof=?,area=?,status='pending',updated_at=datetime('now') WHERE id=? AND partner_id=?").bind(data.title,data.description||'',data.priceXof??null,data.area,data.listingId,partner.id).run();if(!result.meta.changes)throw new Error('Annonce introuvable ou non modifiable.');return {ok:true}}else if(data.listingId){await DB.prepare("DELETE FROM partner_listings WHERE id=? AND partner_id=? AND status!='approved'").bind(data.listingId,partner.id).run()}else throw new Error('Annonce introuvable.')
 return {ok:true}
})
