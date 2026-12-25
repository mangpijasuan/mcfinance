# Publishing the public site on Cloudflare Pages

The public site (`apps/web/public`: Home, About, Membership, Contact) is plain HTML and CSS. It is published on **Cloudflare Pages**, which is free, serves it over HTTPS from Cloudflare's network, and keeps public traffic off the app server. The member app and the staff console stay on Contabo (`app.` and `admin.mcfinance.us`).

Two small files in `apps/web/public` configure it, and Cloudflare reads them without serving them to visitors:

- `_headers`: the same security headers as the Caddy setup (HTTPS only, no scripts, no frames).
- `_redirects`: sends **Member sign in** (`/sign-in`) to `https://app.mcfinance.us/portal/login`.

Merging a change to `apps/web` into `main` publishes it once the project is connected, so nothing goes live by accident while the pages are still drafts: **do not connect the domain until the checklist below is done.**

## Before connecting the domain

- [ ] Every yellow **Draft** box on About, Membership and Contact has been replaced with approved text, and the `[CONFIRM: …]` notes are resolved (the proposed wording is in those boxes; remove the `class="draft"` from a paragraph once its text is approved).
- [ ] Counsel has read **Membership** (how to join, members' rights, leaving the club) and the **rewards roadmap** block on the home page. Nothing may promise returns or offer a token; if in doubt, remove the block.
- [ ] The wording says **MC Finance** where the brand is meant (PR #52, the rebrand, or an equivalent change, is merged).
- [ ] `contact@mcfinance.us` exists (below).

## 1. A contact address that is not a staff login (Cloudflare Email Routing)

The domain already has Cloudflare's email routing records. In the Cloudflare dashboard for `mcfinance.us`: **Email → Email Routing → Routing rules → Create address**: `contact` → forward to the club's shared inbox (confirm the verification email it sends). Never publish the staff sign-in address on the site.

## 2. Create the Pages project

1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → GitHub → allow the Cloudflare Pages app for **this one repository** only.
2. Project name `mcfinance-web`, production branch `main`.
3. Build settings: **Framework preset: None**, **Build command: (empty)**, **Build output directory: `apps/web/public`**, root directory `/`. No environment variables.
4. In the project's **Settings → Builds**, if offered, set **Build watch paths** to `apps/web/*` so changes to the app do not rebuild the site.
5. Press **Save and Deploy**. You get an address like `mcfinance-web.pages.dev`.

## 3. Check it on the preview address

```bash
curl -sSI https://mcfinance-web.pages.dev | grep -iE "^HTTP|strict-transport|content-security|x-content-type"
curl -sSI https://mcfinance-web.pages.dev/sign-in | grep -iE "^HTTP|^location"
curl -sSI https://mcfinance-web.pages.dev/about | head -1
curl -sSI https://mcfinance-web.pages.dev/no-such-page | head -1
```
Expect the security headers on the first, a `302` to `https://app.mcfinance.us/portal/login` on the second, `200` on `/about`, and `404` for the last. Open each page on a phone and on a computer.

## 4. Connect the domain (only when the checklist above is complete)

Project → **Custom domains → Set up a custom domain**: add `mcfinance.us` and `www.mcfinance.us`. Because the domain's DNS is in the same Cloudflare account, Cloudflare creates the records itself. Then check `https://mcfinance.us` and `https://www.mcfinance.us` show the padlock. To send `www` to the bare domain, add a Redirect Rule (Rules → Redirect Rules) from `www.mcfinance.us/*` to `https://mcfinance.us/${1}`.

`admin.` and `app.` are separate records pointing at the server and are not affected. Leave them as they are: **DNS only** (grey cloud).

## Later changes

Edit the HTML in `apps/web/public`, open a pull request (the tests in `tests/public-site.test.ts` check links, headers and forbidden wording), and merge it: Cloudflare publishes the new version in about a minute, and keeps earlier versions, so **Deployments → Rollback** undoes a mistake.

The Caddy-based `www` setup in the Compose files still works for anyone who wants to host the site on their own server instead.
