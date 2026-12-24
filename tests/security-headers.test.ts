// The security headers the app sends itself, whichever proxy is in front of it.
import { createRequire } from 'node:module'
import { afterEach, expect, it, vi } from 'vitest'

const config = createRequire(import.meta.url)('../next.config.js')
afterEach(() => vi.unstubAllEnvs())

async function headers() {
  const [rule] = await config.headers()
  expect(rule.source).toBe('/:path*')
  return Object.fromEntries(rule.headers.map((h: { key: string; value: string }) => [h.key, h.value]))
}

it('tells browsers to use HTTPS only in production, and keeps the other headers', async () => {
  vi.stubEnv('NODE_ENV', 'production')
  expect(await headers()).toMatchObject({
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  })
  // Never "preload": that is a separate, deliberate decision.
  expect((await headers())['Strict-Transport-Security']).not.toMatch(/preload/)
})

it('does not send it in development or tests, where the site runs over plain http', async () => {
  vi.stubEnv('NODE_ENV', 'development')
  expect(await headers()).not.toHaveProperty('Strict-Transport-Security')
  expect(await headers()).toHaveProperty('X-Frame-Options', 'DENY')
})
