import type { D1Database } from '@cloudflare/workers-types'

/** Persistent, per-IP throttling for public server actions. Keys are hashed before storage. */
export async function enforceRateLimit(
  db: D1Database,
  scope: string,
  limit: number,
  windowSeconds: number,
  request: Request,
): Promise<void> {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown-client'
  const bytes = new TextEncoder().encode(`${scope}:${ip}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const key = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const row = await db.prepare(`
    INSERT INTO request_rate_limits (key_hash, window_started_at, attempts)
    VALUES (?, unixepoch(), 1)
    ON CONFLICT(key_hash) DO UPDATE SET
      attempts = CASE WHEN window_started_at <= unixepoch() - ? THEN 1 ELSE attempts + 1 END,
      window_started_at = CASE WHEN window_started_at <= unixepoch() - ? THEN unixepoch() ELSE window_started_at END
    RETURNING attempts
  `).bind(key, windowSeconds, windowSeconds).first<{ attempts: number }>()

  if (!row || row.attempts > limit) {
    throw new Error('Trop de tentatives. Veuillez patienter avant de réessayer.')
  }
}
