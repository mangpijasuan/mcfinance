// Activation codes: an officer prints a sheet of one-time codes and members set
// their own passwords with them (docs/operations/pilot-guide.md).
import bcrypt from 'bcryptjs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { auditEntriesSince, auditMarker, prisma, resetDatabase } from './helpers/db'
import { createBaseFixtures, createMember } from './helpers/factories'
import { TEST_IDS, signInAs } from './helpers/actors'
import { callRoute } from './helpers/routes'
import { CLAIM_FAILED, formatCode, generateCode, hashCode, lastNameMatches, normalizeCode } from '@/modules/auth/activation'

const issue = (body: Record<string, unknown>, format = 'json') => callRoute('members/activation-codes', 'POST', { body, query: `format=${format}` })
const claim = (body: Record<string, unknown>, headers: Record<string, string> = {}) => callRoute('portal/claim', 'POST', { body, headers })
const PASSWORD = 'a fresh password 42'

/** A code for one member, as an officer would read it out. */
async function codeFor(memberId: string): Promise<string> {
  signInAs('administrator')
  const res = await issue({ memberIds: [memberId] })
  expect(res.status).toBe(200)
  const code = res.json.codes[0].code as string
  signInAs('anonymous')
  return code
}

afterEach(() => vi.unstubAllEnvs())

beforeEach(async () => {
  await resetDatabase()
  await createBaseFixtures()
  await createMember('MC-NEW-1', { portal: false, legalName: 'Ada Lovelace-Example' })
  await createMember('MC-NEW-2', { portal: false, legalName: 'Grace B. Hopper' })
  await createMember('MC-OFF-1', { portalEnabled: false, legalName: 'Switched Off' })
  await createMember('MC-GONE-1', { portal: false, status: 'Inactive', legalName: 'Former Member' })
})

describe('the code and the name check', () => {
  it('makes readable codes, keyed hashes, and forgiving last-name checks', () => {
    const code = generateCode()
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{8}$/)
    expect(formatCode('K7P4X2NM')).toBe('K7P4-X2NM')
    expect(normalizeCode(' k7p4-x2nm ')).toBe('K7P4X2NM')
    expect(hashCode('K7P4X2NM')).toMatch(/^[0-9a-f]{64}$/)
    expect(hashCode('K7P4X2NM')).not.toBe(hashCode('K7P4X2NN'))
    expect(lastNameMatches('Mangpi D. Jasuan', 'jasuan')).toBe(true)
    expect(lastNameMatches('Ada Lovelace-Example', 'LOVELACE')).toBe(true)
    expect(lastNameMatches('José Núñez', 'nunez')).toBe(true)
    expect(lastNameMatches('Grace B. Hopper', 'Smith')).toBe(false)
    expect(lastNameMatches('Grace B. Hopper', '  ')).toBe(false)
    expect(lastNameMatches('Grace B. Hopper', '...')).toBe(false)
  })

  it('refuses to work without the server secret that keys the hashes', () => {
    vi.stubEnv('NEXTAUTH_SECRET', '')
    expect(() => hashCode('K7P4X2NM')).toThrow(/NEXTAUTH_SECRET/)
  })
})

describe('the officer: one click for everyone', () => {
  it('counts who cannot sign in, and prints a slip sheet for exactly them, storing only hashes', async () => {
    signInAs('administrator')
    // Active members with no working login: the two new ones and the one switched off. Not the inactive one, not those who can sign in.
    expect((await callRoute('members/activation-codes', 'GET')).json).toEqual({ unclaimed: 3 })
    const marker = await auditMarker()
    const sheet = await issue({ all: true }, 'pdf')
    expect(sheet.status).toBe(200)
    expect(sheet.headers.get('content-type')).toBe('application/pdf')
    expect(sheet.headers.get('cache-control')).toBe('no-store')
    expect(sheet.headers.get('x-codes-issued')).toBe('3')
    expect(sheet.text.startsWith('%PDF')).toBe(true)

    const rows = await prisma.memberActivationCode.findMany({ orderBy: { memberId: 'asc' } })
    expect(rows.map(r => r.memberId)).toEqual(['MC-NEW-1', 'MC-NEW-2', 'MC-OFF-1'])
    expect(rows.every(r => /^[0-9a-f]{64}$/.test(r.codeHash) && r.usedAt === null && r.revokedAt === null)).toBe(true)
    expect(rows[0].expiresAt.getTime() - rows[0].createdAt.getTime()).toBe(14 * 86_400_000)
    const entries = (await auditEntriesSince(marker)).filter(e => e.action === 'member.activation_codes.issue')
    expect(entries).toHaveLength(1)
    expect(JSON.stringify(entries[0])).not.toMatch(/"code"|codeHash/)
    expect(entries[0].metadata).toMatchObject({ count: 3, memberIds: ['MC-NEW-1', 'MC-NEW-2', 'MC-OFF-1'] })
  })

  it('makes a sheet even when nobody is waiting, and refuses bad requests', async () => {
    await prisma.member.updateMany({ where: { id: { in: ['MC-NEW-1', 'MC-NEW-2'] } }, data: { status: 'Inactive' } })
    await prisma.user.updateMany({ where: { memberId: 'MC-OFF-1' }, data: { disabledAt: null } })
    signInAs('administrator')
    const empty = await issue({ all: true }, 'pdf')
    expect(empty.status).toBe(200)
    expect(empty.headers.get('x-codes-issued')).toBe('0')
    expect(empty.text.startsWith('%PDF')).toBe(true)
    expect((await issue({}, 'pdf')).status).toBe(400)
    expect((await issue({ memberIds: [1] })).status).toBe(400)
    expect((await issue({ all: true }, 'csv')).status).toBe(400)
    expect((await callRoute('members/activation-codes', 'POST', { rawBody: 'nope' })).status).toBe(400)
    expect((await issue({ memberIds: Array.from({ length: 501 }, (_, i) => `MC-${i}`) }, 'pdf')).status).toBe(400)
    const many = Array.from({ length: 11 }, (_, i) => `MC-X${i}`)
    expect((await issue({ memberIds: many })).status).toBe(400) // on screen: at most 10
  })

  it('makes a sheet for a pasted batch, leaving out who can already sign in and saying why', async () => {
    signInAs('administrator')
    const res = await issue({ memberIds: ['mc-new-1', 'MC-NEW-2', TEST_IDS.member, 'MC-NOBODY', 'MC-GONE-1'], unclaimedOnly: true }, 'pdf')
    expect(res.status).toBe(200)
    expect(res.headers.get('x-codes-issued')).toBe('2')
    expect(res.headers.get('x-codes-skipped')).toBe('3')
    expect(JSON.parse(decodeURIComponent(res.headers.get('x-codes-skipped-list')!))).toEqual([
      { memberId: TEST_IDS.member, reason: 'already has portal access' },
      { memberId: 'MC-NOBODY', reason: 'not found' },
      { memberId: 'MC-GONE-1', reason: 'not an active member' },
    ])
    const rows = await prisma.memberActivationCode.findMany({ orderBy: { memberId: 'asc' } })
    expect(rows.map(r => r.memberId)).toEqual(['MC-NEW-1', 'MC-NEW-2'])
    // Asking again replaces the same two codes; the earlier ones stop working.
    await issue({ memberIds: ['MC-NEW-1', 'MC-NEW-2'], unclaimedOnly: true }, 'pdf')
    expect((await prisma.memberActivationCode.findMany({ where: { revokedAt: null } })).length).toBe(2)
    expect(await prisma.memberActivationCode.count()).toBe(4)
  })

  it('gives a lost password a new code, shows it on screen, and skips who cannot have one', async () => {
    signInAs('administrator')
    const res = await issue({ memberIds: ['mc-new-1', 'MC-GONE-1', 'MC-NOBODY'] })
    expect(res.json.codes).toHaveLength(1)
    expect(res.json.codes[0]).toMatchObject({ memberId: 'MC-NEW-1', name: 'Ada Lovelace-Example' })
    expect(res.json.codes[0].code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/)
    expect(res.json.skipped).toEqual([{ memberId: 'MC-GONE-1', reason: 'not an active member' }, { memberId: 'MC-NOBODY', reason: 'not found' }])
  })

  it('is for staff who may give portal access', async () => {
    for (const who of ['anonymous', 'member', 'board', 'auditor', 'finance'] as const) {
      signInAs(who)
      expect((await issue({ all: true })).status, who).toBeGreaterThanOrEqual(401)
    }
  })
})

describe('the member: first time, or a lost password', () => {
  it('sets their own password with the member ID, last name and code, once', async () => {
    const code = await codeFor('MC-NEW-1')
    const marker = await auditMarker()
    // Typed as people type it: lower case, no hyphen, spaces.
    const typed = code.replace('-', ' ').toLowerCase()
    const ok = await claim({ memberId: 'mc-new-1', lastName: ' lovelace ', code: typed, password: PASSWORD })
    expect(ok.status).toBe(200)
    const login = await prisma.user.findFirstOrThrow({ where: { kind: 'member', memberId: 'MC-NEW-1' } })
    expect(login.disabledAt).toBeNull()
    expect(await bcrypt.compare(PASSWORD, login.passwordHash)).toBe(true)
    expect((await prisma.memberActivationCode.findFirstOrThrow({ where: { memberId: 'MC-NEW-1' } })).usedAt).not.toBeNull()
    const entries = (await auditEntriesSince(marker)).filter(e => e.action === 'member.activation.claim')
    expect(entries).toHaveLength(1)
    expect(JSON.stringify(entries[0])).not.toContain(PASSWORD)
    // The code works once.
    const again = await claim({ memberId: 'MC-NEW-1', lastName: 'Lovelace', code, password: 'another password 99' })
    expect(again.status).toBe(400)
    expect(again.json.error).toBe(CLAIM_FAILED)
  })

  it('gives every failure the same answer: wrong code, wrong name, old, replaced, expired, inactive, unknown', async () => {
    const first = await codeFor('MC-NEW-1')
    const current = await codeFor('MC-NEW-1') // replaces the first
    const good = { memberId: 'MC-NEW-1', lastName: 'Lovelace', code: current, password: PASSWORD }
    const cases: Record<string, Record<string, unknown>> = {
      'wrong code': { ...good, code: 'AAAA-AAAA' },
      'replaced code': { ...good, code: first },
      'wrong last name': { ...good, lastName: 'Smith' },
      'unknown member': { ...good, memberId: 'MC-NOBODY' },
      'inactive member': { ...good, memberId: 'MC-GONE-1' },
      'member without a code': { ...good, memberId: 'MC-NEW-2' },
    }
    for (const [name, body] of Object.entries(cases)) {
      const res = await claim(body)
      expect(res.status, name).toBe(400)
      expect(res.json.error, name).toBe(CLAIM_FAILED)
    }
    await prisma.memberActivationCode.updateMany({ where: { memberId: 'MC-NEW-1', revokedAt: null }, data: { expiresAt: new Date(Date.now() - 1000), createdAt: new Date(Date.now() - 86_400_000) } })
    const expired = await claim(good)
    expect(expired.status).toBe(400)
    expect(expired.json.error).toBe(CLAIM_FAILED)
    expect(await prisma.user.count({ where: { memberId: 'MC-NEW-1' } })).toBe(0)
  })

  it('checks the password length first, so it never shows whether the code was right', async () => {
    const code = await codeFor('MC-NEW-1')
    const short = await claim({ memberId: 'MC-NEW-1', lastName: 'Lovelace', code, password: 'short' })
    expect(short.status).toBe(400)
    expect(short.json.error).toMatch(/at least 8/)
    // And the code was not used up.
    expect((await claim({ memberId: 'MC-NEW-1', lastName: 'Lovelace', code, password: PASSWORD })).status).toBe(200)
    for (const body of [{}, { memberId: 'MC-NEW-1' }, { memberId: 'x'.repeat(41), lastName: 'a', code: 'b', password: PASSWORD }]) {
      expect((await claim(body)).status).toBe(400)
    }
    expect((await callRoute('portal/claim', 'POST', { rawBody: '[]' })).status).toBe(400)
  })

  it('stops guessing: five wrong tries block that member for a while, even with the right code', async () => {
    const code = await codeFor('MC-NEW-1')
    for (let i = 0; i < 5; i++) {
      expect((await claim({ memberId: 'MC-NEW-1', lastName: 'Lovelace', code: `ZZZZ-ZZZ${i}`, password: PASSWORD })).status).toBe(400)
    }
    const blocked = await claim({ memberId: 'MC-NEW-1', lastName: 'Lovelace', code, password: PASSWORD })
    expect(blocked.status).toBe(429)
    expect(await prisma.user.count({ where: { memberId: 'MC-NEW-1' } })).toBe(0)
    // Other members are not affected.
    const other = await codeFor('MC-NEW-2')
    expect((await claim({ memberId: 'MC-NEW-2', lastName: 'Hopper', code: other, password: PASSWORD })).status).toBe(200)
  })

  it('blocks one address that guesses across many members', async () => {
    const headers = { 'x-forwarded-for': '203.0.113.9' }
    for (let i = 0; i < 30; i++) await claim({ memberId: `MC-GUESS-${i}`, lastName: 'x', code: 'AAAA-AAAA', password: PASSWORD }, headers)
    const code = await codeFor('MC-NEW-1')
    expect((await claim({ memberId: 'MC-NEW-1', lastName: 'Lovelace', code, password: PASSWORD }, headers)).status).toBe(429)
    expect((await claim({ memberId: 'MC-NEW-1', lastName: 'Lovelace', code, password: PASSWORD })).status).toBe(200)
  })

  it('replaces a forgotten password: a new code resets it and ends old sessions', async () => {
    const before = await prisma.user.findFirstOrThrow({ where: { kind: 'member', memberId: TEST_IDS.member } })
    const code = await codeFor(TEST_IDS.member)
    const res = await claim({ memberId: TEST_IDS.member, lastName: 'Member', code, password: PASSWORD })
    expect(res.status).toBe(200)
    const after = await prisma.user.findFirstOrThrow({ where: { kind: 'member', memberId: TEST_IDS.member } })
    expect(after.passwordHash).not.toBe(before.passwordHash)
    expect(await bcrypt.compare(PASSWORD, after.passwordHash)).toBe(true)
    expect(after.sessionsValidAfter).not.toBeNull()
  })
})
