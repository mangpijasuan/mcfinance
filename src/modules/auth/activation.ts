// Member activation codes: an officer gives a member a one-time code, and the
// member uses it to set their own portal password (first time, or after
// forgetting it). The officer never sets or sees the password. Only a keyed
// hash of each code is stored, so a copy of the database holds no usable code.
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { type AuditContext, recordAudit } from '@/modules/audit'
import { setPortalAccess } from './memberLogins'

type Tx = Prisma.TransactionClient

export const ACTIVATION_CODE_DAYS = 14
/** No 0, O, 1, I or L: nothing to misread on a printed sheet. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 8
const DAY_MS = 86_400_000

export const CLAIM_FAILED = 'Those details do not match an unused activation code. Check them, or ask an officer for a new code.'

export function generateCode(): string {
  let code = ''
  for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)]
  return code
}

/** "K7P4X2NM" → "K7P4-X2NM". */
export const formatCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`

/** What a member typed, as stored: upper case, no spaces or hyphens. */
export const normalizeCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '')

function secret(): string {
  const key = process.env.NEXTAUTH_SECRET
  if (!key) throw new Error('NEXTAUTH_SECRET is not set.')
  return key
}

export const hashCode = (normalized: string) => createHmac('sha256', secret()).update(normalized).digest('hex')

/** Case-insensitive, ignoring punctuation: "jasuan" matches "Mangpi D. Jasuan". Only a typo check: the code is the proof. */
export function lastNameMatches(legalName: string, typed: string): boolean {
  const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean)
  const wanted = words(typed)
  if (wanted.length === 0) return false
  const have = words(legalName)
  return wanted.every((w) => have.includes(w))
}

export type IssuedCode = { memberId: string; legalName: string; code: string; expiresAt: Date }

/** Active members who cannot sign in yet: no login, or access switched off. */
export async function unclaimedMemberIds(tx: Tx): Promise<string[]> {
  const rows = await tx.member.findMany({
    where: { status: 'Active', NOT: { id: { in: (await tx.user.findMany({ where: { kind: 'member', disabledAt: null, memberId: { not: null } }, select: { memberId: true } })).map((u) => u.memberId!) } } },
    select: { id: true }, orderBy: { id: 'asc' },
  })
  return rows.map((r) => r.id)
}

/**
 * New codes for the given members (each replaces that member's unused code).
 * Members who are not active, or not found, are returned in `skipped`.
 * The plain codes are returned once, to be printed or read out, and never stored.
 */
export async function issueActivationCodes(tx: Tx, memberIds: string[], issuerId: string, ctx: AuditContext, now = new Date()) {
  const unique = Array.from(new Set(memberIds))
  const issued: IssuedCode[] = []
  const skipped: { memberId: string; reason: string }[] = []
  for (const memberId of unique) {
    const rows = await tx.$queryRaw<{ status: string; legalName: string }[]>`SELECT status, "legalName" FROM "Member" WHERE id = ${memberId} FOR UPDATE`
    if (!rows[0]) { skipped.push({ memberId, reason: 'not found' }); continue }
    if (rows[0].status !== 'Active') { skipped.push({ memberId, reason: 'not an active member' }); continue }
    await tx.memberActivationCode.updateMany({ where: { memberId, usedAt: null, revokedAt: null }, data: { revokedAt: now } })
    const code = generateCode()
    const expiresAt = new Date(now.getTime() + ACTIVATION_CODE_DAYS * DAY_MS)
    await tx.memberActivationCode.create({ data: { memberId, codeHash: hashCode(code), issuedBy: issuerId, expiresAt, createdAt: now } })
    issued.push({ memberId, legalName: rows[0].legalName, code: formatCode(code), expiresAt })
  }
  await recordAudit(tx, ctx, {
    action: 'member.activation_codes.issue', entityType: 'member', entityId: issued.length === 1 ? issued[0].memberId : 'batch',
    metadata: { count: issued.length, memberIds: issued.map((i) => i.memberId), skipped, expiresInDays: ACTIVATION_CODE_DAYS },
  })
  return { issued, skipped }
}

/**
 * Sets the member's own password when the details and the code match.
 * Every failure gives the same answer, so a guess reveals nothing. Returns
 * false on a mismatch (the caller records it against the rate limit).
 */
export async function claimWithCode(
  tx: Tx, input: { memberId: string; lastName: string; code: string; password: string }, ctx: AuditContext, now = new Date(),
): Promise<boolean> {
  const rows = await tx.$queryRaw<{ status: string; legalName: string }[]>`SELECT status, "legalName" FROM "Member" WHERE id = ${input.memberId} FOR UPDATE`
  const member = rows[0]
  const latest = member ? await tx.memberActivationCode.findFirst({ where: { memberId: input.memberId, usedAt: null, revokedAt: null, expiresAt: { gt: now } }, orderBy: { createdAt: 'desc' } }) : null
  // Always compute and compare a hash, so the time taken does not show which part was wrong.
  const given = Buffer.from(hashCode(normalizeCode(input.code)), 'hex')
  const stored = Buffer.from(latest?.codeHash ?? '0'.repeat(64), 'hex')
  const codeOk = timingSafeEqual(given, stored) && latest !== null
  if (!member || member.status !== 'Active' || !lastNameMatches(member.legalName, input.lastName) || !codeOk) return false

  // The password rules apply here as everywhere (OperationError 400 if too short).
  await setPortalAccess(tx, input.memberId, { password: input.password, enabled: true })
  await tx.memberActivationCode.update({ where: { id: latest!.id }, data: { usedAt: now } })
  await recordAudit(tx, ctx, { action: 'member.activation.claim', entityType: 'member', entityId: input.memberId, metadata: { codeId: latest!.id } })
  return true
}
