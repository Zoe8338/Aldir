import { PrismaClient } from "@prisma/client";
import { BRANDS, COUNTRIES, slugifyBrand, type CountryConfig } from "./catalog.ts";
import { crawlCountry, type AldiItem } from "./client.ts";
import { getFxRates, type FxRates } from "../fx.ts";

const prisma = new PrismaClient();

export type CrawlOptions = {
  countries?: string[];
  brands?: string[];
  source?: string;
  all?: boolean;
};

export type CrawlSummary = {
  runId: number;
  countries: number;
  newItems: number;
  priceChanges: number;
  errors: number;
  items: number;
};

const DELAY_MS = Number(process.env.CRAWL_DELAY_MS || 400);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let fxCache: FxRates | null = null;
// rate such that local = EUR x fxRate (ECB reference at crawl time; 1 for the euro area)
async function fxRateFor(currency?: string): Promise<number | null> {
  if (!currency) return null;
  if (currency === "EUR") return 1;
  if (!fxCache) fxCache = await getFxRates();
  return fxCache?.rates[currency] ?? null;
}

function promoLabel(item: AldiItem): string | undefined {
  return item.promo;
}

async function ensureCountries() {
  for (const c of COUNTRIES) {
    await prisma.country.upsert({
      where: { code: c.code },
      update: { host: c.host, locale: c.locale, assortment: c.source, currency: c.currency },
      create: { code: c.code, name: c.name, host: c.host, locale: c.locale, assortment: c.source, currency: c.currency, enabled: c.enabled },
    });
  }
}

async function upsertItem(item: AldiItem, cc: CountryConfig): Promise<{ isNew: boolean; priceChanged: boolean }> {
  const brandSlug = item.brandSlug ?? slugifyBrand(item.brandName);
  const now = new Date();

  const existingProduct = await prisma.product.findUnique({ where: { erpNumber: item.erpNumber }, select: { titleEn: true, descriptionEn: true, description: true } });
  const productData = {
    title: item.title,
    brandName: item.brandName,
    brandSlug,
    lastSeen: now,
    removed: false,
    ...(item.images?.length ? { images: JSON.stringify(item.images.slice(0, 4)) } : {}),
  };
  // translation is decoupled from crawling: originals are stored here fast,
  // the title-backfill pass translates them in its own scheduled pass
  const titleEn = existingProduct?.titleEn ?? null;
  // ALDI Nord ships descriptions in the index; SÜD products get theirs from
  // the storefront details pass — never overwrite an existing description
  const description = item.description ?? existingProduct?.description ?? null;

  await prisma.product.upsert({
    where: { erpNumber: item.erpNumber },
    update: {
      ...productData,
      ...(titleEn ? { titleEn } : {}),
      ...(description ? { description } : {}),
      ...(item.ians?.length ? { ians: JSON.stringify(item.ians) } : {}),
    },
    create: {
      erpNumber: item.erpNumber,
      ...productData,
      ...(item.ians?.length ? { ians: JSON.stringify(item.ians) } : {}),
      category: item.category,
      description,
      imageUrl: item.imageUrl,
      images: item.images?.length ? JSON.stringify(item.images.slice(0, 4)) : undefined,
      ...(titleEn ? { titleEn } : {}),
    },
  });

  const price = item.price ?? null;
  const existing = await prisma.listing.findUnique({
    where: { erpNumber_countryCode: { erpNumber: item.erpNumber, countryCode: cc.code } },
  });

  const data = {
    url: item.url ? `https://${cc.host}${item.url}` : item.url ?? null,
    currentPrice: price,
    oldPrice: item.oldPrice,
    currency: item.currency ?? cc.currency,
    online: item.online,
    stockText: item.stockText,
    stockOk: item.stockOk,
    promo: promoLabel(item),
    priceUpdatedAt: now,
  };

  const listing = await prisma.listing.upsert({
    where: { erpNumber_countryCode: { erpNumber: item.erpNumber, countryCode: cc.code } },
    update: data,
    create: { erpNumber: item.erpNumber, countryCode: cc.code, ...data },
  });

  await prisma.snapshot.create({
    data: {
      listingId: listing.id,
      erpNumber: item.erpNumber,
      countryCode: cc.code,
      price,
      oldPrice: item.oldPrice,
      available: item.stockOk,
      promo: promoLabel(item),
      fxRate: await fxRateFor(item.currency ?? cc.currency),
    },
  });

  return {
    isNew: !existing,
    priceChanged: !!existing && existing.currentPrice !== null && price !== null && existing.currentPrice !== price,
  };
}

export type TrackSignal = {
  erpNumber: string;
  title: string;
  kind: "price_drop" | "restock" | "on_sale" | "target";
  message: string;
};

const MAX_NOTIFS_PER_RUN = 200;

// ParkPrice-style evaluation: for every tracked product, compare the two
// newest snapshots of each country listing and emit signals on
// price drops, restocks and new promos, applying the per-track
// filters set in the tracking popup (country / price ≤ / offer / online).
export async function evaluateTrackings(): Promise<number> {
  const trackings = await prisma.tracking.findMany({ include: { product: { include: { listings: true } } } });
  if (!trackings.length) return 0;

  let created = 0;
  const seenSignals = new Set<string>();

  for (const t of trackings) {
    const p = t.product;
    for (const listing of p.listings) {
      if (t.countryCode && listing.countryCode !== t.countryCode) continue;
      if (t.onlineOnly != null && (listing.online ?? false) !== t.onlineOnly) continue;
      const snaps = await prisma.snapshot.findMany({
        where: { listingId: listing.id },
        orderBy: { takenAt: "desc" },
        take: 2,
      });
      if (snaps.length < 2) continue;
      const [nowSn, beforeSn] = snaps;

      const target = t.maxPrice;

      let signal: TrackSignal | null = null;
      if (
        target != null &&
        nowSn.price != null &&
        nowSn.price <= target &&
        (beforeSn.price == null || beforeSn.price > target)
      ) {
        signal = {
          erpNumber: p.erpNumber,
          title: p.titleEn || p.title,
          kind: "target",
          message: `Target price reached in ${listing.countryCode}: now ${nowSn.price.toFixed(2)} ${listing.currency ?? ""} (your target ≤ ${target})`,
        };
      } else if (target != null && nowSn.price != null && nowSn.price > target) {
        signal = null;
      } else if (nowSn.price != null && beforeSn.price != null && nowSn.price < beforeSn.price) {
        signal = {
          erpNumber: p.erpNumber,
          title: p.titleEn || p.title,
          kind: "price_drop",
          message: `Price drop in ${listing.countryCode}: ${beforeSn.price.toFixed(2)} → ${nowSn.price.toFixed(2)} ${listing.currency ?? ""}`,
        };
      } else if (beforeSn.available === false && nowSn.available === true) {
        signal = {
          erpNumber: p.erpNumber,
          title: p.titleEn || p.title,
          kind: "restock",
          message: `Back in stock in ${listing.countryCode}${nowSn.price != null ? ` at ${nowSn.price.toFixed(2)} ${listing.currency ?? ""}` : ""}`,
        };
      } else if (nowSn.promo && nowSn.promo !== beforeSn.promo) {
        signal = {
          erpNumber: p.erpNumber,
          title: p.titleEn || p.title,
          kind: "on_sale",
          message: `New promo in ${listing.countryCode}: ${nowSn.promo}`,
        };
      }
      if (!signal) continue;
      if (t.offerOnly === true && !nowSn.promo) continue;
      if (t.offerOnly === false && nowSn.promo) continue;

      const dupe = await prisma.notification.findFirst({
        where: {
          userId: t.userId,
          erpNumber: signal.erpNumber,
          message: signal.message,
          createdAt: { gt: new Date(Date.now() - 7 * 24 * 3600 * 1000) },
        },
      });
      if (dupe) continue;
      const sigKey = `${t.userId}:${signal.erpNumber}:${signal.kind}`;
      if (seenSignals.has(sigKey)) continue;

      await prisma.notification.create({
        data: {
          userId: t.userId,
          erpNumber: t.erpNumber,
          title: signal.title,
          message: signal.message,
          viaEmail: t.notifyEmail,
          viaWhatsapp: t.notifyWhatsapp,
        },
      });
      seenSignals.add(sigKey);
      created++;
      if (created >= MAX_NOTIFS_PER_RUN) return created;
    }
  }
  return created;
}

export async function runCrawl(opts: CrawlOptions = {}): Promise<CrawlSummary> {
  await ensureCountries();
  const run = await prisma.crawlRun.create({
    data: { source: opts.source ?? "manual", countries: 0 },
  });

  let countries = 0;
  let newItems = 0;
  let priceChanges = 0;
  let errors = 0;
  let items = 0;

  const countriesToCrawl = COUNTRIES.filter((c) => c.enabled && (!opts.countries || opts.countries.map((x) => x.toUpperCase()).includes(c.code)));
  // default scope: the middle aisle — only ALDI's own non-food brands
  // (BRANDS). opts.brands narrows it; opts.all opts out of the filter.
  const brandSlugs = opts.all
    ? null
    : opts.brands?.length
      ? new Set(BRANDS.filter((b) => opts.brands!.includes(b.family) || opts.brands!.includes(b.slug)).map((b) => b.slug))
      : new Set(BRANDS.map((b) => b.slug));

  for (const cc of countriesToCrawl) {
    try {
      let countryItems: AldiItem[] = await crawlCountry(cc);
      if (brandSlugs) countryItems = countryItems.filter((it) => it.brandSlug && brandSlugs.has(it.brandSlug));
      items += countryItems.length;
      for (const item of countryItems) {
        const r = await upsertItem(item, cc);
        if (r.isNew) newItems++;
        if (r.priceChanged) priceChanges++;
      }
      countries++;
    } catch (e) {
      errors++;
      console.error(`[crawl] ${cc.code} failed:`, e instanceof Error ? e.message : e);
    }
    await sleep(DELAY_MS);
  }

  await prisma.crawlRun.update({
    where: { id: run.id },
    data: {
      finishedAt: new Date(),
      countries,
      newItems,
      priceChanges,
      errors,
      notes: `${items} listings scraped`,
    },
  });

  return { runId: run.id, countries, newItems, priceChanges, errors, items };
}
