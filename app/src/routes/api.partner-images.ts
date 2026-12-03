import { createFileRoute } from '@tanstack/react-router'
import { bindings } from '../lib/bindings.server'
import { enforceRateLimit } from '../lib/api/rate-limit.server'
async function hash(value: string) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), b => b.toString(16).padStart(2, '0')).join('') }
function cookieValue(request: Request) { return (request.headers.get('cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith('__Host-dakar_admin='))?.slice('__Host-dakar_admin='.length) || '' }

function json(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }) }
function sameOrigin(request: Request) { return request.headers.get('origin') === new URL(request.url).origin }
export const Route = createFileRoute('/api/partner-images')({ server: { handlers: {
  GET: async ({ request }) => {
    const { STORAGE, DB } = bindings(); if (!STORAGE || !DB) return json({ error: 'Photos indisponibles.' }, 503)
    const key = new URL(request.url).searchParams.get('key') || ''
    if (!/^partners\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(key)) return json({ error: 'Photo introuvable.' }, 404)
    const publicExists = await DB.prepare("SELECT i.id FROM partner_listing_images i JOIN partner_listings l ON l.id=i.listing_id JOIN partner_accounts a ON a.id=l.partner_id WHERE i.object_key=? AND l.status='approved' AND a.status='approved'").bind(key).first()
    if (!publicExists) {
      const token = cookieValue(request), secret = bindings().DAKAR_ADMIN_SESSION_SECRET
      if (!secret || !/^[a-f0-9]{64}$/.test(token)) return json({ error: 'Photo introuvable.' }, 404)
      const tokenHash = await hash(`${secret}:${token}`)
      const session = await DB.prepare('SELECT token_hash FROM admin_sessions WHERE token_hash=? AND expires_at>unixepoch()').bind(tokenHash).first()
      const pendingImage = await DB.prepare('SELECT id FROM partner_listing_images WHERE object_key=?').bind(key).first()
      if (!session || !pendingImage) return json({ error: 'Photo introuvable.' }, 404)
    }
    const object = await STORAGE.get(key); if (!object) return json({ error: 'Photo introuvable.' }, 404)
    return new Response(await object.arrayBuffer(), { headers: { 'Content-Type': object.httpMetadata?.contentType || 'image/jpeg', 'Cache-Control': publicExists ? 'public, max-age=3600' : 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
  },
  POST: async ({ request }) => {
    const { DB, STORAGE } = bindings(); if (!DB || !STORAGE) return json({ error: 'Le stockage des photos n’est pas encore disponible.' }, 503)
    if (!sameOrigin(request)) return json({ error: 'Origine non autorisée.' }, 403)
    const contentLength = Number(request.headers.get('content-length') || 0)
    if (contentLength > 6 * 1024 * 1024) return json({ error: 'Le fichier dépasse la limite autorisée de 5 Mo.' }, 413)
    try { await enforceRateLimit(DB, 'partner-image-upload', 12, 3600, request) }
    catch { return new Response(JSON.stringify({ error: 'Trop de téléversements. Réessayez plus tard.' }), { status: 429, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '3600' } }) }
    const form = await request.formData().catch(() => null); if (!form) return json({ error: 'Formulaire invalide.' }, 400)
    const reference = String(form.get('reference') || '').trim().toUpperCase(), phone = String(form.get('phone') || '').replace(/[^0-9]/g, ''), listingId = String(form.get('listingId') || '')
    const file = form.get('image')
    if (!/^[A-F0-9]{12}$/.test(reference) || phone.length < 8 || phone.length > 15 || !/^[a-f0-9-]{36}$/.test(listingId) || !(file instanceof File)) return json({ error: 'Informations ou photo invalides.' }, 400)
    if (file.size < 1 || file.size > 5 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) return json({ error: 'Choisissez une image JPG, PNG ou WebP de 5 Mo maximum.' }, 400)
    const imageBytes = new Uint8Array(await file.arrayBuffer())
    const isJpeg = file.type === 'image/jpeg' && imageBytes[0] === 0xff && imageBytes[1] === 0xd8 && imageBytes[2] === 0xff
    const isPng = file.type === 'image/png' && imageBytes.length >= 8 && imageBytes.slice(0, 8).every((byte, index) => byte === [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][index])
    const isWebp = file.type === 'image/webp' && imageBytes.length >= 12 && String.fromCharCode(...imageBytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...imageBytes.slice(8, 12)) === 'WEBP'
    if (!isJpeg && !isPng && !isWebp) return json({ error: 'Le contenu du fichier ne correspond pas à une image JPG, PNG ou WebP valide.' }, 400)
    const partner = await DB.prepare("SELECT a.id FROM partner_accounts a JOIN partner_listings l ON l.partner_id=a.id WHERE a.reference=? AND replace(replace(replace(replace(replace(a.phone,' ',''),'-',''),'(',''),')',''),'+','') = ? AND a.status='approved' AND l.id=? AND l.status!='rejected'").bind(reference, phone, listingId).first<any>()
    if (!partner) return json({ error: 'Annonce ou compte professionnel introuvable.' }, 403)
    const id = crypto.randomUUID(), ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg', key = `partners/${partner.id}/${id}.${ext}`
    await STORAGE.put(key, imageBytes, { httpMetadata: { contentType: file.type } })
    try { await DB.prepare('INSERT INTO partner_listing_images(id,listing_id,object_key,content_type) VALUES(?,?,?,?)').bind(id, listingId, key, file.type).run() } catch (error) { await STORAGE.delete(key); throw error }
    return json({ ok: true })
  }
} } })
