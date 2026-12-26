import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkProductionConfig } from './check-production-config.mjs'

test('flags absent or placeholder configuration', () => {
  assert.ok(checkProductionConfig({}).every(check => !check.pass))
  assert.ok(!checkProductionConfig({ NEXTAUTH_SECRET: 'replace-with-a-long-random-secret' })[1].pass)
  assert.ok(!checkProductionConfig({ MFA_ENCRYPTION_KEY: 'x'.repeat(44) })[2].pass)
})

test('accepts valid-looking configuration without exposing values', () => {
  const env = { MAKER_CHECKER_ENFORCED: 'true', NEXTAUTH_SECRET: 'x'.repeat(32), MFA_ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'), SECURITY_ALERT_EMAIL: 'test@example.test', RESEND_API_KEY: 're_test' }
  const checks = checkProductionConfig(env)
  assert.ok(checks.every(check => check.pass))
  for (const value of [env.NEXTAUTH_SECRET, env.MFA_ENCRYPTION_KEY, env.SECURITY_ALERT_EMAIL, env.RESEND_API_KEY]) assert.ok(!JSON.stringify(checks).includes(value))
})
