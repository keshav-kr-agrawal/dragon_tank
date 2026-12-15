import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const backendBase =
    process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

  try {
    const res = await fetch(new URL('/api/health', backendBase), {
      cache: 'no-store'
    })
    const data = await res.json()
    return NextResponse.json(data, { status: res.status })
  } catch (error) {
    return NextResponse.json(
      {
        status: 'unreachable',
        error: error instanceof Error ? error.message : 'Failed to reach backend service'
      },
      { status: 502 }
    )
  }
}
