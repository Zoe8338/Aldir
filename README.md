# Aldir — ALDI EU middle aisle price tracker

A ParkPrice-style tracker for **ALDI's middle aisle** across Europe — the
non-food own brands: **Ambiano, Gardenline, Workzone, Ferrex, Crofton,
Topcraft, Easyhome, Lacura, Toylino, Activ Energy, Adventuridge, Home
Creation, All Seasons, Power Force, Maginon, Casalux, Silverstone…  and dozens
more (see `BRANDS` in `src/lib/aldi/catalog.ts`).

It crawls the public online shops of **ALDI SÜD Germany** and **ALDI Nord**
(Germany, Spain, France, Netherlands, Belgium, Portugal, Poland, Luxembourg),
records prices over time, shows weekly offers and newly launched items, compares
prices between countries in EUR, and sends notifications (email or WhatsApp)
when a tracked product drops in price, comes back in stock, or goes on sale.

Not affiliated with ALDI. Data comes from ALDI's own public storefronts; respect
their terms, keep the built-in politeness delay in place, and don't hammer the
shops.

## Stack

- Next.js 15 (App Router) + TypeScript, React 19
- Prisma + SQLite (single-file DB, swap to Postgres by changing `prisma/schema.prisma` datasource)
- Two data sources, both public storefront APIs:
  - **ALDI Nord** — each country runs the same Next.js storefront backed by an
    Algolia product index; Aldir pages through the index's search endpoint
    (`hitsPerPage=1000`, so a whole catalog is 1–4 requests) and reads weekly
    offers from the shops' own `/api/offer/<locale>/current|next` endpoints
  - **ALDI SÜD** — the public `api.aldi-sued.de` product-search API
    (plain client User-Agent; browser UAs are rejected); weekly offers come
    from the same API via `promotionKey=<date>`
- Built-in scheduler (in-process): **daily crawl per country at that shop's
  local 02:00** (staggered, no cron dependency), plus a full pass and offers
  refresh at container start; notification evaluation + delivery after every
  crawl, offer notifications after every offers fetch

## Middle-aisle scope

Like Lidlr (which tracks Lidl's Parkside/Esmara/Crivit), Aldir indexes **only
ALDI's own non-food brands** — the middle aisle: tools, kitchenware, garden,
appliances, electronics, clothing, sports, toys. The tracked brand set lives in
`BRANDS` (`src/lib/aldi/catalog.ts`); every crawl filters fetched catalog items
against it, so food own brands (Choceur, Milsani, …) and national brands are
never stored. Pass `--all` to a crawl to index the full assortment instead, or
`--brands=workzone,gardenline` to narrow to specific families.

Weekly middle-aisle items are often **not** in a shop's standing catalog, so
each crawl also merges the week's offer feed into the product set: ALDI Nord's
`/api/offer/<locale>/current` hits and ALDI SÜD's `promotionKey=<date>` feed
(Berlin-local date). A middle-aisle product enters the index when its week
starts; next-week items appear via the offers/leaflets pass. Cross-country
identity comes from ALDI Nord's shared objectIDs/KV article numbers, so the
same product can be compared between the seven Nord countries; ALDI SÜD has
its own 18-digit SKU space.

Coverage is **9 EU shops**: ALDI SÜD Germany and ALDI Nord in DE (north), ES,
FR, NL, BE, PT, PL, LU. Other ALDI SÜD markets (AT, CH, IT, SI, CZ, HU) and
UK/IE/DK were verified to expose no public product API and are not crawled.

## Currency comparison

ALDI prices are EUR everywhere except Poland (PLN). Using the free ECB
reference-rate API (frankfurter.dev, no key), **EUR is always the primary
price**: product cards and the per-country price table show the EUR equivalent
first, with the local shop currency underneath (formatted the local way, e.g.
«2 999,00 zł»).

## One-command on-prem deploy (Docker)

```bash
docker compose up -d --build
```

That's it: builds the image, syncs the SQLite schema, starts the app on
http://localhost:3001 with the built-in scheduler running (boot crawl pass,
then daily 02:00-local crawls per country), and keeps the database in the
`aldir-data` volume (survives rebuilds and restarts).

Seed some data from the container:

```bash
docker compose exec aldir npm run crawl -- --countries=DE,DE-N,ES
```

## Server-side updates, one command

```bash
./update.sh
```

Pulls the newest commit from this repo, rebuilds the image, restarts the
container and prunes the old image. The database and session secret live in the
`aldir-data` volume, so nothing is lost on update.

## Command reference

All maintenance commands run inside the container (prefix with
`docker compose exec aldir`) unless noted. `.env` flags: `AUTO_TRANSLATE=1`
(default on in docker-compose) enables translations, `SCHEDULER_DISABLED=1`
stops the built-in scheduler.

| Command | What it does |
| --- | --- |
| `npm run crawl -- --countries=DE,DE-N,ES` | Crawl named countries, upsert products/prices. **Default scope: middle aisle only** (the `BRANDS` set). `--brands=workzone,gardenline` narrows to families, `--all` indexes the full assortment, `--notify` also evaluates + sends notifications, `--leaflets` includes the weekly-offers pass, `--no-images` skips image archiving. |
| `npm run refresh -- --countries=DE,DE-N,ES --leaflets` | One command: crawl + offers + notifications. Flags go to the crawl. |
| `npm run repair` | **Check every product and fix what's missing:** reports stale rows, then backfills missing English titles and missing image archives in one pass. `-- --limit=500` caps per-phase count, `-- --prune` additionally **deletes** stale products (dry report by default); repeat runs drain the rest — everything is idempotent. |
| `npm run translate -- --limit=200` | Backfill English titles only (`-- --dry-run` previews). Also used by `refresh`/`repair`. |
| `npm run reconcile -- --limit=400` | **Translation double-check** (also runs automatically every 24 h): re-translates a rotating batch through the provider chain and fixes stored titles/descriptions that are empty, untranslated, or stale. `-- --dry-run` previews, `-- --limit` caps the batch. |
| `npm run prune` | List products **outside the tracked middle-aisle brand set** (stale food/national-brand rows after a scope change). `-- --apply` deletes them **and** their listings/snapshots/trackings. Products still tracked by a user are never deleted. Dry run by default. |
| `npm run images -- --max=400` | Image-archive pass only: copies product images into `data/images/` (sha256-deduped) and switches the app to serve them from `/api/images/...`. Runs automatically after crawls; `-- --max` caps products per run. |
| `npm run leaflets -- --countries=ES,DE` | Fetch the current + next weekly offers per country (no PDFs — ALDI doesn't publish a flyer API). |
| `npm run icons` | Regenerate the PWA icons (`public/icon-*.png`). |
| `npm run db:push` | Sync `prisma/schema.prisma` to the database (the Docker entrypoint already does this at start). |
| `npm run dev` / `build` / `start` | Develop / production build / serve (all standard Next.js). |

Quick database stats from the host:

```bash
docker compose exec aldir node -e "const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();(async()=>{console.log('products:',await p.product.count());console.log('listings:',await p.listing.count());console.log('snapshots:',await p.snapshot.count());process.exit(0)})()"
```

## Automated crawl schedule

The in-app scheduler (disable with `SCHEDULER_DISABLED=1`) runs inside the web
process — no external cron needed:

- **Boot pass** — ~60 s after the container starts: full crawl of every enabled
  shop, then tracking evaluation → notification delivery → offers fetch →
  offer evaluation → delivery → title translation → image archiving.
- **Every 10 minutes** it checks each enabled shop's **local time**; once a
  shop's local clock has passed 02:00 (`CRAWL_HOUR`, default 2) and it wasn't
  crawled in the last 22 h, that shop is crawled — shops stay due until they've
  actually been crawled, so a heavy night (all shops share CET/UTC±1) drains
  over successive ticks (max 4 per tick) instead of being skipped. After each
  crawl: tracking evaluation + notification delivery.
- **Weekly offers** are refreshed per shop **right after that shop's crawl**
  (at most every 12 h, `LEAFLET_INTERVAL_MS`); a global fallback refresh runs
  every 12 h too. Offer notifications are re-evaluated right after every fetch.

Stagger detail: at most 4 shops are crawled per 10-minute tick.

## Product details (description & specs)

ALDI Nord ships `shortDescription`/`longDescription` right in the Algolia index,
so descriptions are captured at crawl time at zero extra cost. Descriptions are
stored in `Product.description` (original language), with `descriptionEn` /
`specsEn` filled by the translation pass.

## Passwordless accounts & tracking

- Users sign in at `/login` with just their **email**: they receive a one-time
  6-digit code (valid 15 minutes, delivered via your own SMTP or Resend). **No
  credentials are stored server-side** — login codes are kept only as an HMAC
  hash and are deleted after use, and sessions are HMAC-signed httpOnly cookies
  (30 days).
- Signed-in users **track products** from any product page with one click.
  Tracking is ParkPrice-style: it watches for **price drops**, **restocks**
  (availability going back to true) and **new promotions**, and creates a
  notification when a crawl detects a change.
- Notifications are delivered by **email** (your own SMTP server via
  `SMTP_HOST`, or Resend with `RESEND_API_KEY` as fallback) and/or **WhatsApp**
  via the free
  [CallMeBot](https://www.callmebot.com/blog/free-api-for-whatsapp-messages/)
  gateway (user pastes their number + personal key on the Tracking page).
- ParkPrice-style **target price per product**: optional, means "notify only if
  price < target" (ParkPrice's filter semantics). Empty = notify on any drop.
  Delivery is deduplicated (same message per product within 7 days is skipped).
- Everything is managed on `/alerts`: tracked products, the notification feed
  with delivery status, notification settings, and a self-serve
  "Delete account & all my data" button.
- Without `AUTH_SECRET`, a random secret is generated and persisted in
  `data/auth-secret`. Set `AUTH_SECRET` in the compose env if you run multiple
  replicas.

## Theme & cookies

- Light/dark theme selector in the header; the choice is saved in the
  `aldir_theme` cookie (1 year) and applied server-side via `data-theme` on
  `<html>` so there's no flash of the wrong theme.
- First visit shows a **cookie consent banner** — Aldir sets only strictly
  necessary cookies (session, theme, consent, and a transient dev-only login
  code when no email provider is configured). No analytics or ad cookies, ever.
- Legal pages: `/privacy`, `/cookies`, `/terms` — they document collected data,
  third parties, cookies and GDPR-style self-serve deletion.

## Auto-translated names

Set `AUTO_TRANSLATE=1` (default in docker-compose) and every newly crawled
product title is translated to `TRANSLATE_TARGET` (default `en`) through a
two-provider chain:

1. **Mistral AI first** (when `MISTRAL_API_KEY` is set in `.env`) — best
   quality, EU-hosted, very cheap in batches; model via `MISTRAL_MODEL`
   (default `mistral-small-latest`).
2. **Bundled LibreTranslate sidecar finishes it all** — when Mistral refuses
   (429/timeout/error), the local sidecar completes the request; no rate
   limits. With no Mistral key, everything runs locally.

A **24-hour double-check** runs automatically: a scheduled pass re-translates a
rotating batch (`RECONCILE_LIMIT`, default 400) of already-translated products
through the same chain and fixes whatever is wrong.

Translations are:

- stored in `Product.titleEn` and cached in-process per title,
- shown on product cards (original underneath) and product pages,
- backfilled on the next crawl for products already in the DB (one-time),
- backfillable without a full crawl:
  `docker compose exec aldir npm run translate` (or `-- --limit=200`).

Failures degrade silently — the original name is kept and retried next run.

### Bundled LibreTranslate

docker-compose ships a `libretranslate` service (`libretranslate/libretranslate:latest`,
web UI disabled). On **first start it downloads the language models
(~5 minutes, ~2 GB disk)** — until it's ready, translations simply fail and
keep the original text; they're retried automatically by later passes, so
nothing breaks. Models persist in the `lt-models` volume.

- Opt out: set `LIBRETRANSLATE_URL=` (empty) in `.env` and remove the service
  with `docker compose up -d --build --remove-orphans` (translation then runs
  on Mistral alone; disable that too for no translation).
- External instance: `LIBRETRANSLATE_URL=https://my-lt.example.com` (+
  `LIBRETRANSLATE_API_KEY` if it needs one).
- Trim RAM: `LIBRETRANSLATE_LANGS=en,de,fr,nl,es,pt,pl` in `.env` limits loaded
  models.

## Setup

```bash
npm install
npm run db:push      # create dev.db from the Prisma schema
npm run dev          # http://localhost:3001
```

Seed the database:

```bash
npm run crawl -- --countries=DE,ES          # middle aisle only (default)
npm run crawl -- --all                       # full assortment incl. food
npm run crawl -- --countries=DE --brands=workzone,ferrex   # one family, one shop
npm run leaflets -- --countries=ES          # current + next weekly offers
```

Trigger programmatically:

```bash
curl -X POST http://localhost:3001/api/crawl \
  -H 'content-type: application/json' \
  -H 'x-crawl-secret: YOUR_SECRET' \
  -d '{"countries":["ES"],"leaflets":true}'
```

(Protect with `CRAWL_SECRET` in `.env`; without it, the endpoint is open.)

## Pages

| Route | What it shows |
|---|---|
| `/` | Overview: tracked counts, own-brand families, latest deals, new arrivals |
| `/products` | ParkPrice-style catalog: **cards grid by default** (table view via the view toggle), **Filter modal** (code, name, brand, sub-line, price with `<`/`>` operators, offer yes/no, online yes/no, country), **Sort modal** (column + asc/desc), page size 24/50/100/200/All, numbered pagination. Multi-word search across EN/DE/FR/ES/IT/PT/NL/PL synonyms |
| `/products/[erp]` | Product detail: gallery, per-country price table (EUR primary, local secondary), cheapest-country highlight, multi-country price-history chart (EUR/local toggle), tracking popup (editable), description |
| `/deals` | Sales page with **This Week / Next Week / All current** toggle: this week's offers and price drops; Next Week shows announced offers scanned from next week's feeds; Filter/Sort modals, page size, view toggle |
| `/new` | Items first seen within the last 7/14/30/90 days |
| `/archive` | Weekly offers archive per country: validity dates and offer lists (no PDFs — ALDI publishes no flyer API) |
| `/alerts` | Passwordless sign-in flow, tracked products, notification feed, email/WhatsApp settings |
| `/privacy`, `/cookies`, `/terms` | Legal pages: privacy policy, cookie policy, terms of use |

## Admin dashboard

Set `ADMIN_EMAILS="you@example.com"` (comma-separated for more than one) in
`.env` and rebuild (`docker compose up -d --build`). After signing in with a
login code sent to one of those addresses your **email chip in the header
becomes the entry point**: click your own email to open the dashboard at
`/admin`. It has these tabs:

- **Overview** — catalog stats (products, missing translations, leaflets,
  users, trackings) and per-shop crawler state (last crawl / last offers
  fetch), plus the status of the last background job.
- **Jobs** — start crawls (all shops or one country), offers fetches, and
  maintenance passes: missing-title translation, image archiving, translation
  double-check (reconcile), offer re-evaluation. Jobs run in the background
  and keep running after you close the page.
- **Leaflets** — per-country offers leaflets with every field editable
  (name, flyer ID, country, validity dates, URLs). You can also add a
  brand-new leaflet or delete one.
- **Products** — search by article number/title/brand, edit any product field
  (titles, brand, description — original and English), mark a product as
  removed, force an immediate re-translation, clear stored translations so the
  backfill pass retries them, or delete the product entirely (FK-safe, like
  `npm run prune`). Each product also has an **info-table editor**, and the tab
  has **merge duplicates**: suggested pairs (same KV article number or same
  title words) are shown side by side with listings/snapshot counts and a
  one-click merge; you can also merge any two article numbers manually.
- **Media** — browse every stored file on the server: product images and
  leaflet PDFs, 50 per page, each showing which product/leaflet uses it.

Security notes: admin status is evaluated server-side on every request from
the `ADMIN_EMAILS` allowlist — nothing is stored in the database or in the
cookie. With the allowlist empty (default) `/admin` returns 404 to everyone.
Sign-in itself stays passwordless: a 6-digit code is emailed to the address,
so possessing the mailbox is what proves identity.

Without Docker Compose (e.g. on a NAS or single Docker host):

```bash
docker build -t aldir .
docker run -d --name aldir -p 3001:3001 -v aldir-data:/app/data --restart unless-stopped aldir
```

## Tracking & notifications

Trackings support per-track filters set in the tracking popup: **country**
(any or one), **price ≤ target**, **offer only / no offers**, **online only**.
Every crawl compares each tracked listing's two newest snapshots and emits:

- **price drop** — current snapshot cheaper than the previous one,
- **restock** — availability false → true,
- **new promo** — a promo label appeared or changed,
- **target reached** — price fell to/below the target (beats the other signals).

Notifications are queued in the DB and delivered by email/WhatsApp with
7-day dedupe per message and a 200/run cap.

## Crawler mechanics (`src/lib/aldi/`)

- `catalog.ts` — the nine shops (ALDI SÜD Germany + eight ALDI Nord country
  storefronts), their Algolia credentials/indexes and URL patterns, plus the
  own-brand taxonomy (`BRANDS`, `slugifyBrand`, `inFamily`, `SUB_LINES`).
- `nord.ts` — Algolia `/query` pagination (1,000 hits per page, retries with
  backoff — some indices intermittently drop requests) and the
  `/api/offer/<locale>/current|next` offers feeds.
- `sued.ts` — `api.aldi-sued.de` product-search pagination (`limit` must be one
  of the storefront's allowed page sizes, max 60; plain User-Agent, browser
  UAs get 403 from Akamai) and the `promotionKey` offers feed.
- `client.ts` — both mappers unified into one `AldiItem` model
  (article number = Nord `objectID` / Süd zero-padded SKU).
- `crawler.ts` — full-catalog crawl per shop, product/listing upsert +
  snapshot with ECB fx rate, ParkPrice-style tracking evaluation.

The scheduler lives in `src/lib/scheduler.ts`; `src/lib/leaflets.ts` turns the
offers feeds into the same `Leaflet`/`LeafletOffer` rows the UI renders
(pdfStored stays false — there is no flyer PDF API).
