/** Facts about this installation, set through environment variables */
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : 'http://localhost:3000')
/** What the backend can do right now, or null if it cannot be reached */
export async function serverStatus(): Promise<{ supabase_ready: boolean; classes_ready: boolean; voice_ready?: boolean } | null> {
  const base = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
  try {
    const response = await fetch(new URL('/api/health', base), { cache: 'no-store', signal: AbortSignal.timeout(3000) })
    return await response.json()
  } catch {
    return null
  }
}

export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || ''
