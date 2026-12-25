import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { badRequest, readJsonObject } from '@/lib/http'
import { LIMITS, clearAttempts, clientIp, ipKey, isRateLimited, recordFailedAttempt } from '@/lib/rateLimit'
import { anonymousAuditContext, recordAudit } from '@/modules/audit'
import { CLAIM_FAILED, claimWithCode } from '@/modules/auth/activation'
import { MEMBER_PASSWORD_MIN_LENGTH } from '@/modules/auth/memberLogins'

// A member sets their own portal password with the code an officer gave them.
// No session yet: the code is the proof. Wrong guesses are limited per member and
// per address, and every failure gets the same answer.
const PER_MEMBER = { max: 5, windowMs: 15 * 60 * 1000 }

export async function POST(req: NextRequest) {
  const body = await readJsonObject(req)
  if (!body) return badRequest('Invalid request body.')
  const memberId = typeof body.memberId === 'string' ? body.memberId.trim().toUpperCase() : ''
  const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : ''
  const code = typeof body.code === 'string' ? body.code : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (!memberId || !lastName || !code || memberId.length > 40 || lastName.length > 100 || code.length > 40) return badRequest('Enter your Member ID, last name and activation code.')
  // Checked first, so a short password never shows whether the code was right.
  if (password.length < MEMBER_PASSWORD_MIN_LENGTH || password.length > 200) {
    return badRequest(`Choose a password of at least ${MEMBER_PASSWORD_MIN_LENGTH} characters.`)
  }

  const ip = clientIp((n) => req.headers.get(n))
  const memberKey = `claim:${memberId.toLowerCase()}`
  if (await isRateLimited(memberKey, PER_MEMBER) || await isRateLimited(ipKey(ip) ?? 'ip:unknown', LIMITS.ip)) {
    return NextResponse.json({ error: 'Too many attempts. Wait 15 minutes, or ask an officer for help.' }, { status: 429 })
  }

  const ctx = anonymousAuditContext(memberId, req)
  const ok = await prisma.$transaction((tx) => claimWithCode(tx, { memberId, lastName, code, password }, ctx))
  if (!ok) {
    await recordFailedAttempt(memberKey, ipKey(ip))
    await recordAudit(prisma, ctx, { action: 'member.activation.failure', entityType: 'member', entityId: memberId.slice(0, 200) })
    return NextResponse.json({ error: CLAIM_FAILED }, { status: 400 })
  }
  await clearAttempts(memberKey)
  return NextResponse.json({ ok: true })
}
