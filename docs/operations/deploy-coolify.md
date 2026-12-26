# MC Finance on Coolify

[Coolify](https://coolify.io) is a self-hosted control panel that deploys Docker apps from GitHub, runs the HTTPS proxy and shows logs, with buttons for restart and rollback. MC Finance can run on it, on the Contabo server or any other. This page covers what differs from the plain Docker Compose setup in [deploy-hetzner-postgres.md](deploy-hetzner-postgres.md) (the stack is the same: app, PostgreSQL, public site). Use `docker-compose.coolify.yml`; it has no Caddy, because Coolify's proxy already owns ports 80 and 443.

> **Two proxies cannot share ports 80/443.** If the old stack (`docker-compose.hetzner.yml` with its own Caddy) is still running on this server, Coolify's proxy cannot start. Do the move below in order; do not run both at once.

## What changes, and what does not

| | Plain Compose (current) | Coolify |
|---|---|---|
| HTTPS and routing | Caddy, `Caddyfile` | Coolify proxy; you enter the addresses per service |
| Settings | `.env` and `.env.production` on the server | The application's *Environment Variables* in Coolify (no files) |
| Updates | `git pull` + `docker compose up -d --build` | *Deploy* (or automatic on a push to a chosen branch) |
| Migrations | by hand | the app runs `prisma migrate deploy` before it starts |
| Daily jobs | crontab | Coolify *Scheduled Tasks* |
| Backups | cron + `scripts/ops/backup-postgres.sh` | the same script, with `BACKUP_PG_CONTAINER` |
| Database data | Docker volume `postgres_data` | the same, as a named volume Coolify manages |

## 1. Before you start

- [ ] An encrypted backup of the production database from the current setup, **and one restore test** ([backup-and-restore.md](backup-and-restore.md)). Do not skip: the move is a database move.
- [ ] A copy of the current `.env` and `.env.production`, kept privately (a password manager). They hold the values you will type into Coolify, especially `NEXTAUTH_SECRET` and `MFA_ENCRYPTION_KEY` (**losing `MFA_ENCRYPTION_KEY` means every staff member sets up two-factor again**) and the database password.
- [ ] The Zelle QR image and any Apple Wallet signing files from the server's `club/` folder.
- [ ] DNS control of `mcfinance.us` (lower the TTL a day before).
- [ ] A quiet window (a weekend morning), and the officers told that sign-in will be down briefly. Members and staff sign in again afterwards only if the addresses changed.

## 2. Install Coolify (only if it is not installed yet)

On a **fresh** server (or after the old stack is stopped), follow Coolify's own installer instructions at coolify.io/docs, and open its dashboard on `http://SERVER_IP:8000` for the first sign-in, then put the dashboard behind its own address and turn on two-factor for the Coolify account. The Coolify dashboard can deploy to and read the secrets of everything on the server: protect it like the Contabo panel (two-factor, two officers with access, a strong password). In the Contabo/ufw firewall allow TCP 22, 80, 443 (and 8000 only until the dashboard has its own HTTPS address, then close it). PostgreSQL's port must stay closed.

## 3. Create the application

1. *Projects → New → Application → Public/Private Repository (GitHub)*, choose `mangpijasuan/mcfinancial` (a deploy key or GitHub app, read-only), branch `main`.
2. *Build Pack:* **Docker Compose**. *Docker Compose Location:* `/docker-compose.coolify.yml`. *Base Directory:* `/`.
3. *Environment Variables:* enter these (the compose file refuses to start without the first five):

| Variable | Value |
|---|---|
| `POSTGRES_PASSWORD` | letters and digits only (`openssl rand -hex 24`): it is part of a URL. When moving data, the old password is not needed: you restore the dump into the new database |
| `DOMAIN` | `admin.mcfinance.us` |
| `APP_DOMAIN` | `app.mcfinance.us` |
| `NEXTAUTH_URL` | `https://admin.mcfinance.us` |
| `NEXTAUTH_SECRET`, `MFA_ENCRYPTION_KEY` | **the same values as the current server** (or new ones if starting fresh) |
| everything else | as in `.env.production.example`: alert e-mails, `MAKER_CHECKER_ENFORCED`, `CLUB_TIME_ZONE`, Stripe, QuickBooks, Zelle, Wallet, and the rewards flags (`MC_*`, leave `false`) |

4. *Domains.* In the application's settings, give each service its address (Coolify obtains the certificates):
   - **app** → `https://admin.mcfinance.us,https://app.mcfinance.us`, port **3000**
   - **www** → `https://mcfinance.us,https://www.mcfinance.us`, port **80**; leave it empty until the public pages are approved (#52 / the owner)
   - **postgres** → no domain. It must never be exposed.
5. Do **not** enable "Connect to predefined network" tricks or publish port 5432.

## 4. Move the data

Do this in the quiet window, with the old app stopped so nothing is written during the copy.

1. On the old server: `docker compose -f docker-compose.hetzner.yml stop app`, then `./scripts/ops/backup-postgres.sh` (the final backup).
2. In Coolify, **deploy once** so the database exists. The app starts and applies the migrations to the empty database; that is expected.
3. **Empty the database again, restore, then restart.** The restore script refuses a database that already has tables, so first remove the empty schema, then restore from an officer's computer (the age private key never goes on the server):
   ```bash
   # On the Coolify server. Find the database container and its address (only on this server's private network):
   PG=$(docker ps --format '{{.Names}}' | grep -i postgres)         # check it is the MC Finance one
   docker stop $(docker ps --format '{{.Names}}' | grep -E '^app-')   # stop the app so nothing touches the database
   docker exec -i "$PG" psql -U mcfinancial -d mcfinancial -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
   docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' "$PG"
   ```
   ```bash
   # On the officer's computer: a tunnel to that address, then the restore (see the header of the script)
   ssh -N -L 5440:<database container address>:5432 root@SERVER_IP &
   scripts/ops/restore-postgres.sh restore <backup> 'postgresql://mcfinancial:POSTGRES_PASSWORD@127.0.0.1:5440/mcfinancial'
   kill %1
   ```
   Then in Coolify *Restart* the application: it runs `prisma migrate deploy` and applies anything newer than the backup. **Only do the `DROP SCHEMA` on a database that holds nothing but the migrations just applied.**
4. Copy the club files into the volume (the app mounts it read-only; use a throwaway container; the volume name contains `club_files`):
   ```bash
   docker volume ls | grep club_files
   docker run --rm -v <that volume name>:/club -v "$PWD":/in alpine sh -c 'cp /in/zelle-qr.png /club/ && ls -l /club'
   ```
5. Check the database by fingerprint if both servers are reachable: `scripts/ops/verify-migration.sh` (PR #55) on each, and `diff`.
6. Point DNS at the Coolify server. Open `https://admin.mcfinance.us` and `https://app.mcfinance.us`: padlock, staff sign-in with two-factor, a member sign-in, a Zelle claim, the monthly report totals.
7. Update provider addresses: Stripe webhook (`https://app.mcfinance.us/api/webhooks/stripe`), QuickBooks redirect, the Apple Pay domain, e-mail sending-domain DNS.

**Rollback** (until the old server is switched off): point DNS back and `docker compose -f docker-compose.hetzner.yml up -d app` there. Anything entered on the new side since the cutover must be re-entered.

## 5. Daily jobs

Coolify *Scheduled Tasks* on the **app** service (container `app`, timezone as set on the server):

| Name | Command | Frequency |
|---|---|---|
| Dues service | `npm run dues:service` | daily (see the schedule in [deploy-hetzner-postgres.md §10](deploy-hetzner-postgres.md#10-schedule-the-daily-jobs)) |
| Loans service | `npm run loans:service` | daily, same section |

Run each once by hand (the task's *Execute now*) and read the log. Run `dues:service` once right after the move.

## 6. Backups on Coolify

The nightly encrypted backup and the weekly restore check are unchanged ([backup-and-restore.md](backup-and-restore.md)); they run on the host from a clone of the repository (`~/mcfinancial`), with the postgres container named in `.env.backup`:

```bash
docker ps --format '{{.Names}}' | grep postgres      # e.g. postgres-abc123…
echo 'BACKUP_PG_CONTAINER=<that name>' >> ~/mcfinancial/.env.backup
./scripts/ops/backup-postgres.sh                      # run once by hand, then keep the cron line
```

The container name changes if Coolify recreates the database service: re-check it after changing the compose file, and note it in the checklist. Coolify's own *S3 backups* for databases are a convenience, not a replacement: keep the encrypted, write-only, object-locked copy.

## 7. Updating, and getting back

- **Update:** *Deploy* in Coolify. Take a backup first when the change notes mention a migration. The app applies migrations as it starts.
- **Rollback of code:** Coolify keeps earlier deployments: redeploy the previous commit. A migration that already ran is not undone: restore from backup if one must be reversed.
- **Never** delete the application's *volumes* (`postgres_data`, `club_files`) or choose "delete with volumes".
- Turn on Coolify's notifications to an officer's e-mail for failed deployments and when the server runs low on disk.

## 8. Checklist after the move

- [ ] Both addresses open with a padlock; staff sign-in with two-factor works; a member signs in
- [ ] Row counts and the latest monthly report match the old server
- [ ] `app` healthy; `postgres` has no public port
- [ ] Scheduled tasks created and each ran once
- [ ] Backup ran from the host and is in the bucket; healthchecks.io is green; one restore drill on the new database
- [ ] Coolify dashboard behind HTTPS with two-factor, two officers with access
- [ ] Stripe, QuickBooks, Apple Pay and e-mail addresses updated
- [ ] Old stack stopped and removed after a week; secrets that lived only there rotated
