import { pathToFileURL } from 'node:url'

// Checks configuration only. It does not connect to external services or
// verify that the running deployment uses these values.
export function checkProductionConfig(env) {
  const secret = env.NEXTAUTH_SECRET ?? ''
  const key = env.MFA_ENCRYPTION_KEY ?? ''
  const canonicalKey = /^[A-Za-z0-9+/]{43}=$/.test(key) && Buffer.from(key, 'base64').toString('base64') === key
  return [
    { name: 'Maker/checker enforcement', pass: env.MAKER_CHECKER_ENFORCED === 'true' },
    { name: 'Session secret present', pass: secret.length >= 32 && !/replace|change.me|your.secret/i.test(secret) },
    { name: 'MFA encryption key format', pass: canonicalKey },
    { name: 'Security alert recipient configured', pass: Boolean(env.SECURITY_ALERT_EMAIL?.trim()) },
    { name: 'Email provider configured', pass: Boolean(env.RESEND_API_KEY?.trim()) && !/your.key|replace|change.me/i.test(env.RESEND_API_KEY) },
  ]
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = checkProductionConfig(process.env)
  for (const result of results) console.log(`${result.pass ? 'PASS' : 'FAIL'} ${result.name}`)
  console.log('Configuration only: this does not prove controls, email delivery, or the active deployment.')
  if (results.some(result => !result.pass)) process.exitCode = 1
}
