import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' }
  try {
    await prisma.$queryRaw`SELECT 1`
    return NextResponse.json({ ok: true }, { headers })
  } catch {
    // Do not expose database details to an unauthenticated caller.
    return NextResponse.json({ ok: false }, { status: 503, headers })
  }
}
