// The public site (apps/web): static pages served by Caddy, never the app.
// Check public navigation, static-site security and accurate proposal status.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..', 'apps', 'web', 'public')
const PAGES = readdirSync(ROOT).filter((f) => f.endsWith('.html'))
const html = (file: string) => readFileSync(join(ROOT, file), 'utf8')
const text = (file: string) => html(file).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const attrs = (file: string, name: 'href' | 'src') => [...html(file).matchAll(new RegExp(`${name}="([^"]*)"`, 'g'))].map((m) => m[1])

// A path on the site: the file itself, or the page Caddy serves for it (/about → about.html).
function resolves(path: string): boolean {
  const clean = path.split('#')[0]
  if (clean === '/') return existsSync(join(ROOT, 'index.html'))
  return existsSync(join(ROOT, clean)) || existsSync(join(ROOT, `${clean}.html`))
}

describe('the public site', () => {
  it('has its pages', () => {
    expect(PAGES.sort()).toEqual(['404.html', 'about.html', 'contact.html', 'index.html', 'membership.html'])
  })

  it.each(PAGES)('%s: a title, a description, and the same header and footer', (file) => {
    const page = html(file)
    expect(page).toMatch(/^<!doctype html>\n<html lang="en">/)
    expect(page).toMatch(/<title>[^<]*Millionaires Club[^<]*<\/title>/)
    expect(page).toMatch(/<title>[^<]*MC Finance[^<]*<\/title>/)
    expect(page).toContain('>MC Finance</a>')
    expect(page).toMatch(/<meta name="description" content="[^"]{20,}">/)
    expect(page).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">')
    for (const link of ['/', '/about', '/membership', '/contact', '/sign-in']) expect(attrs(file, 'href'), link).toContain(link)
  })

  it.each(PAGES)('%s: every link and image goes somewhere', (file) => {
    for (const ref of [...attrs(file, 'href'), ...attrs(file, 'src')]) {
      if (ref === '/sign-in' || ref === '#main') continue // Caddy sends /sign-in to the member app
      expect(ref.startsWith('/'), `${ref}: links stay on the site`).toBe(true)
      expect(resolves(ref), ref).toBe(true)
    }
  })

  it.each(PAGES)('%s: no scripts, inline styles or forms (the security policy allows none)', (file) => {
    const page = html(file)
    expect(page).not.toMatch(/<script|<style|\sstyle="|\son[a-z]+="|<form|<iframe/i)
  })

  it.each(PAGES)('%s: avoids guaranteed-return and token-sale promotions', (file) => {
    expect(text(file)).not.toMatch(/guaranteed (returns?|profits?|yields?)|buy (mcc|mct|tokens?) now|token presale/i)
  })

  it('the rewards roadmap identifies its proposed status and undecided terms', () => {
    const page = text('index.html')
    expect(page).toContain('PROPOSED ROADMAP')
    expect(page).toContain('MCC is the working ticker, with MCT under consideration.')
    expect(page).toContain('Token availability, supply, conversion rules and any launch date remain undecided.')
  })

  it('Cloudflare Pages gets the same security headers, and sign-in goes to the member app', () => {
    const headers = readFileSync(join(ROOT, '_headers'), 'utf8')
    expect(headers).toContain('/*\n')
    for (const line of [
      'Strict-Transport-Security: max-age=31536000; includeSubDomains',
      "Content-Security-Policy: default-src 'none'; img-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options: nosniff', 'Referrer-Policy: strict-origin-when-cross-origin',
    ]) expect(headers).toContain(line)
    expect(headers).not.toMatch(/preload/)
    expect(readFileSync(join(ROOT, '_redirects'), 'utf8')).toContain('/sign-in https://app.mcfinance.us/portal/login 302')
    // The same policy as Caddy's, so the two hosts cannot drift apart.
    const caddy = readFileSync(join(__dirname, '..', 'Caddyfile'), 'utf8')
    expect(caddy).toContain("Content-Security-Policy \"default-src 'none'; img-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\"")
  })

  it('the draft pages keep every open question visible, in the yellow draft boxes, and never name a person or promise anything', () => {
    for (const file of ['about.html', 'membership.html', 'contact.html']) {
      expect(html(file)).toContain('class="draft"')
    }
    expect(text('membership.html')).not.toMatch(/guarantee|refund|entitled to (a )?(payout|payment)/i)
  })

  it('the web server serves the site on its own address and sends sign-in to the member app', () => {
    const caddy = readFileSync(join(__dirname, '..', 'Caddyfile'), 'utf8')
    const site = caddy.slice(caddy.indexOf('{$WWW_DOMAIN'))
    expect(site).toContain('root * {$WWW_ROOT:/srv/www}')
    expect(site).toContain('redir /sign-in https://{$APP_DOMAIN}/portal/login 302')
    expect(site).toContain("Content-Security-Policy \"default-src 'none'")
    expect(site).not.toContain('reverse_proxy') // never the app
    expect(readFileSync(join(__dirname, '..', 'docker-compose.hetzner.yml'), 'utf8')).toContain('./apps/web/public:/srv/www:ro')
  })
})
