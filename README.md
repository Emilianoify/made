# made

WhatsApp-based ordering for a single restaurant. Customers browse a public menu,
build a cart, and submit an order; the order is persisted to PostgreSQL and then
handed off to WhatsApp through a `wa.me` deep link. Staff manage the menu,
business hours, payment methods and incoming orders from an admin dashboard.

There is no payment gateway, and none is planned — money changes hands off-app.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16.2 (App Router), React 19.2 |
| Database | PostgreSQL via Prisma 7.7 (`@prisma/adapter-pg`) |
| Auth | argon2id password hashing, JWT in httpOnly cookies |
| Styling | Tailwind CSS 4, Base UI, `next-themes` |
| Validation | Zod 4 |
| Images | `sharp`, stored on the server's own filesystem |

It is a single Next.js application on purpose — no separate backend. Splitting
it would break the same-origin httpOnly cookie auth for no benefit at this size.

## Requirements

- Node.js 20+ (developed on 26.4)
- pnpm 11.22 (pinned via `packageManager`)
- PostgreSQL 14+

`argon2` and `sharp` are native modules. They ship prebuilt binaries for common
platforms, but a build toolchain may be needed on unusual ones.

## Getting started

```bash
pnpm install
cp .env.example .env      # then fill in real values — see below
pnpm db:migrate           # apply migrations to your database
pnpm db:seed              # create the admin, hours and payment methods
pnpm dev
```

The public menu is at `/`, the dashboard at `/dashboard`, and login at `/login`.

To develop against a populated menu, seed with demo data:

```bash
SEED_DEMO_DATA=true pnpm db:seed
```

That creates 5 categories and 14 products with generated placeholder images. It
is opt-in and never inferred from `NODE_ENV`, so a production seed cannot invent
products the kitchen does not sell.

## Environment

`.env.example` documents every variable with its constraints. In short:

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string. |
| `JWT_SECRET` | yes | Min 32 chars. App throws on startup if missing or short. |
| `JWT_REFRESH_SECRET` | yes | Min 32 chars, and must differ from `JWT_SECRET` — enforced. |
| `ADMIN_USER` | seed only | Email of the admin account. |
| `ADMIN_PASSWORD` | seed only | Min 12 chars. Never logged. |
| `UPLOAD_DIR` | production | Where uploaded images are written. See Deployment. |
| `TRUST_PROXY` | behind nginx | Only when a reverse proxy rewrites the forwarding headers. |
| `CSP_REPORT_ONLY` | no | Ship the CSP as report-only while validating it. |
| `SEED_DEMO_DATA` | no | Populate the demo menu. Development only. |

Re-running the seed re-hashes `ADMIN_PASSWORD` and bumps `tokenVersion`, which
signs out every active session. That is the intended way to rotate a
compromised admin credential.

## Scripts

| Script | Purpose |
|---|---|
| `pnpm dev` | Development server. |
| `pnpm build` / `pnpm start` | Production build and serve. |
| `pnpm lint` | ESLint. |
| `pnpm db:migrate` | `prisma migrate dev`. Development only — it can prompt and reset. |
| `pnpm db:deploy` | `prisma migrate deploy`. The production migration command. |
| `pnpm db:seed` | Provision admin, business hours, payment methods. |
| `pnpm db:reset` | Drop, re-migrate and re-seed. Destructive. |
| `pnpm db:studio` | Prisma Studio. |
| `pnpm smoke:storage` | Smoke test for the image upload path. |
| `pnpm smoke:auth` | Smoke test for the JWT secret guard and token separation. |
| `pnpm cleanup:orphans` | Report stored images no product references. Add `-- --apply` to delete. |

There is no test runner yet. `pnpm smoke:storage` covers the one path that turns
untrusted bytes into a file on disk — re-encoding, dimension caps, EXIF
stripping, non-image rejection, path traversal and delete semantics.

## How a few things work

### Authentication

Passwords are hashed with argon2id (64 MB memory cost, 3 iterations,
parallelism 4). Access tokens live 15 minutes, refresh tokens 7 days, both in
httpOnly cookies, both signed HS256 with the algorithm pinned on verify.

Transport is cookies only — there are no bearer tokens and no `Authorization`
header anywhere. The browser attaches the cookies itself (`withCredentials`),
which keeps the tokens out of reach of any script on the page. It works because
the app is a single same-origin deployment; a split frontend would have forced
the question.

The two signing secrets must differ, and the app refuses to start if they do
not. Same secret plus same algorithm leaves only a payload field separating the
two token types, so a stolen refresh token — good for seven days rather than
fifteen minutes — would authenticate requests directly. `pnpm smoke:auth`
asserts that separation holds.

Every access token carries a `tokenVersion` that is revalidated against the
database — along with the user's role — on each authenticated request. Refresh
rotates that version with a compare-and-swap, so a replayed refresh token is
detected and the session is killed. Bumping `tokenVersion` is what makes logout,
password change and re-seeding revoke sessions immediately rather than after the
access token expires.

Login compares against a dummy hash when the account does not exist, so response
time does not reveal which emails are registered.

### Order pricing

The client never sets prices. `POST /api/orders` refetches every product by id
and recomputes price, discount, final price, subtotal and total, rejecting any
mismatch with **409** rather than silently correcting it. The frontend is
editable by anyone who cares to, so the server has to be the authority. The same
path covers deliberate tampering and the honest race where an admin edits a
price while a customer's cart is open.

The WhatsApp message is built from the server-returned order, so the kitchen
ticket and the database can never disagree.

### Image storage

Uploads are written to `UPLOAD_DIR` (or `public/uploads` in development) and
served at `/uploads/<uuid>.webp`. The URL is identical in both environments, so
no application code branches on which one is running.

Every upload is re-encoded with `sharp`: EXIF orientation applied then stripped
(phone photos carry GPS coordinates), resized to a 1600 px longest edge, WebP at
quality 82. The re-encode is the real content check — a declared MIME type is
client-controlled, but a buffer `sharp` cannot decode is not an image. Files are
written to a temporary name and `rename()`d into place so a half-written file is
never served.

`next/image` optimization is disabled globally. In production nginx serves
`/uploads/` directly, so an optimized `<Image>` would ask Next to fetch that path
from itself, bypass nginx, miss the build output, and render a broken image —
while working fine in development. Uploads are already normalized, so the
optimizer bought little.

Nothing is deleted from storage until a form is actually saved. Picking a
replacement image uploads it but leaves the current one alone; saving then drops
whatever the record no longer uses, and abandoning the form drops only what that
form uploaded. Deleting on pick instead meant that choosing a new image and then
cancelling destroyed the record's picture while the record went on pointing at
it. The API is the authority for images a record owns — updating or deleting a
product removes the file it orphans — so a direct API call cannot leak either.

No client-side logic survives a closed tab or a crashed browser, though, so
`pnpm cleanup:orphans` is the backstop. It reports by default and only deletes
with `--apply`, never touches files younger than the grace period (24 h,
`--grace-hours`) because an admin may have an unsaved upload open right now, and
ignores anything in the directory it did not generate. It also reports the
opposite failure — a product pointing at a file that is gone — but never repairs
it, since that needs a human to re-upload the right picture.

### Rate limiting

In-memory, behind a narrow `RateLimitStore` interface so it can be swapped for
Redis once there is more than one app process. Per 15-minute window:

| Endpoint | Limit | Keyed by |
|---|---|---|
| Login | 5 (+100 global backstop) | address |
| Refresh | 30 | address |
| Create order | 20 | address |
| Upload | 20 | user |
| Change password | 10 | user |
| Other admin routes | 300 | user, address fallback |

Login matters most: argon2 deliberately burns 64 MB and real CPU per attempt, so
an unthrottled login is both a credential-stuffing target and a cheap way to
exhaust the box. The global backstop means that under a distributed attack the
public menu stays up even if admin login is briefly unreachable.

## Deployment

Built for a single VPS behind nginx.

1. Set `UPLOAD_DIR` to a path **outside** the project — `public/` is copied into
   the build output, so runtime writes there vanish on the next deploy. Mount it
   as a persistent volume.
2. Set `TRUST_PROXY=true` so rate limiting reads the address nginx vouches for.
   Without it every client collapses into the proxy's own address and shares one
   bucket.
3. Serve uploads from nginx rather than Node:

   ```nginx
   location /uploads/ {
       alias /var/www/made/uploads/;
       expires 30d;
       add_header Cache-Control "public, immutable";
       access_log off;
   }
   ```

   Filenames are content-addressed UUIDs that are never reused, so a long
   immutable cache is safe.
4. Run `pnpm db:deploy` and `pnpm db:seed` (without `SEED_DEMO_DATA`). Never use
   `pnpm db:migrate` in production — `migrate dev` is interactive and can reset
   the database.
5. Schedule the orphan sweep so abandoned uploads cannot accumulate on the
   volume:

   ```cron
   # Sunday 04:00 — delete stored images no product references
   0 4 * * 0 cd /srv/made && pnpm cleanup:orphans -- --apply >> /var/log/made-cleanup.log 2>&1
   ```

   Run it once without `--apply` first and read the report.

Security headers — CSP, HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`,
`Permissions-Policy` — are set in `next.config.ts`. HSTS is production-only.
Validate the CSP with `CSP_REPORT_ONLY=true` before enforcing it on a new
domain.
