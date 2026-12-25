import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { badRequest, readJsonObject } from '@/lib/http'
import { auditContext } from '@/modules/audit'
import { requirePermission } from '@/modules/auth'
import { issueActivationCodes, unclaimedMemberIds } from '@/modules/auth/activation'
import { portalAccessFor } from '@/modules/auth/memberLogins'
import { activationSheetPdf } from '@/modules/auth/activationSheet'

const MAX_MEMBERS = 500
const MAX_ON_SCREEN = 10

/** How many active members cannot sign in yet. */
export async function GET() {
  const auth = await requirePermission('members.portal_access')
  if (auth.error) return auth.error
  return NextResponse.json({ unclaimed: (await unclaimedMemberIds(prisma)).length })
}

// New one-time codes, as a printable sheet of slips (?format=pdf, the default),
// or on screen for a few members (?format=json, at most 10). Body: { all: true }
// for every active member who cannot sign in yet, or { memberIds: ["MC-…"] }
// (a lost password: a new code replaces the old one). With "unclaimedOnly": true
// (a batch of first invitations) members who can already sign in are left
// alone and reported as skipped. The codes are shown once and never stored;
// only a hash is kept.
export async function POST(req: NextRequest) {
  const auth = await requirePermission('members.portal_access')
  if (auth.error) return auth.error
  const body = await readJsonObject(req)
  if (!body) return badRequest('Invalid request body.')
  const format = req.nextUrl.searchParams.get('format') ?? 'pdf'
  if (format !== 'pdf' && format !== 'json') return badRequest('format must be pdf or json.')

  let ids: string[]
  if (body.all === true) ids = await unclaimedMemberIds(prisma)
  else if (Array.isArray(body.memberIds) && body.memberIds.every((x: unknown) => typeof x === 'string' && x.trim())) {
    ids = body.memberIds.map((x: string) => x.trim().toUpperCase())
  } else return badRequest('Send { "all": true } or { "memberIds": [...] }.')
  if (ids.length > MAX_MEMBERS) return badRequest(`At most ${MAX_MEMBERS} members at a time.`)
  if (format === 'json' && ids.length > MAX_ON_SCREEN) return badRequest(`Codes are shown on screen for at most ${MAX_ON_SCREEN} members; download the sheet instead.`)

  let alreadyActive: { memberId: string; reason: string }[] = []
  if (body.unclaimedOnly === true) {
    const active = await portalAccessFor(prisma, ids)
    alreadyActive = ids.filter((id) => active.has(id)).map((memberId) => ({ memberId, reason: 'already has portal access' }))
    ids = ids.filter((id) => !active.has(id))
  }
  const issued = await prisma.$transaction((tx) => issueActivationCodes(tx, ids, auth.principal.id, auditContext(req, auth.principal)))
  const result = { issued: issued.issued, skipped: [...alreadyActive, ...issued.skipped] }
  const headers = { 'Cache-Control': 'no-store' }
  if (format === 'json') {
    return NextResponse.json({
      codes: result.issued.map((i) => ({ memberId: i.memberId, name: i.legalName, code: i.code, expiresAt: i.expiresAt })),
      skipped: result.skipped,
    }, { headers })
  }
  const host = process.env.APP_HOST?.trim() || new URL(process.env.NEXTAUTH_URL || req.url).host
  const pdf = await activationSheetPdf(result.issued, `${host}/portal/claim`)
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      ...headers, 'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="MC-Finance-activation-codes.pdf"',
      'X-Codes-Issued': String(result.issued.length), 'X-Codes-Skipped': String(result.skipped.length),
      // Who was left out and why (the first 60), for the screen to show.
      'X-Codes-Skipped-List': encodeURIComponent(JSON.stringify(result.skipped.slice(0, 60))),
    },
  })
}
