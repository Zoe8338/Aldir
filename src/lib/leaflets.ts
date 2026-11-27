// ALDI has no downloadable flyer API like ALDI's — weekly offers come from the
// shops themselves:
//  - Nord: /api/offer/<locale>/current + /next (Algolia-shaped offer maps)
//  - Süd:  /v3/product-search?promotionKey=<YYYY-MM-DD> (per-day promo feed)
// Offers are stored in the same Leaflet/LeafletOffer tables the UI already
// renders; there is no PDF archiving (pdfStored stays false).
import { prisma } from "./db.ts";
import { COUNTRIES, type CountryConfig } from "./aldi/catalog.ts";
import { nordOffers } from "./aldi/nord.ts";
import { suedPromotions, suedImageUrl } from "./aldi/sued.ts";
import type { NordHit } from "./aldi/nord.ts";
import type { SuedProduct } from "./aldi/sued.ts";

const DELAY_MS = Number(process.env.CRAWL_DELAY_MS || 400);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type OfferRow = {
  offerKey: string;
  erpNumber: string | null;
  title: string;
  brand: string | null;
  price: number | null;
  currency: string | null;
  imageUrl: string | null;
  url: string | null;
};

function nordOfferRows(cc: CountryConfig, flyerId: string, map: Record<string, NordHit>): OfferRow[] {
  return Object.entries(map)
    .filter(([, h]) => h?.name)
    .map(([key, h]) => ({
      offerKey: `${flyerId}:${key}`,
      erpNumber: key ?? null,
      title: String(h.name).slice(0, 300),
      brand: h.brandName ? h.brandName.replace(/[®™]/g, "").trim().slice(0, 120) : null,
      price: h.currentPrice?.priceValue ?? null,
      currency: cc.currency,
      imageUrl: h.assets?.find((a) => a.type === "primary")?.url ?? h.assets?.[0]?.url ?? null,
      url: h.productSlug ? `https://${cc.host}${cc.productPath}${h.productSlug}${cc.productExt}` : null,
    }))
    .filter((r) => r.price == null || Number.isFinite(r.price));
}

function suedOfferRows(cc: CountryConfig, flyerId: string, products: SuedProduct[]): OfferRow[] {
  return products
    .filter((p) => p.sku && p.name)
    .map((p) => ({
      offerKey: `${flyerId}:${p.sku}`,
      erpNumber: p.sku ?? null,
      title: String(p.name).slice(0, 300),
      brand: p.brandName ? p.brandName.replace(/[®™]/g, "").trim().slice(0, 120) : null,
      price: p.price?.amountRelevant != null ? p.price.amountRelevant / 100 : null,
      currency: p.price?.currencyCode ?? cc.currency,
      imageUrl: suedImageUrl(p, 400) ?? null,
      url: p.urlSlugText ? `https://${cc.host}${cc.productPath}${p.urlSlugText}-${p.sku}` : null,
    }))
    .filter((r) => r.price == null || Number.isFinite(r.price));
}

async function storeOffers(leafletId: number, flyerId: string, rows: OfferRow[]): Promise<number> {
  await prisma.$transaction([
    prisma.leafletOffer.deleteMany({ where: { leaflet: { flyerId } } }),
    ...(rows.length ? [prisma.leafletOffer.createMany({ data: rows.map((r) => ({ ...r, leafletId })) })] : []),
  ]);
  return rows.length;
}

function berlinDate(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(d);
}

async function fetchNord(cc: CountryConfig): Promise<number> {
  let stored = 0;
  for (const which of ["current", "next"] as const) {
    const feed = await nordOffers(cc, which);
    await sleep(DELAY_MS);
    if (!feed?.algoliaDataMap) continue;
    const cats = (feed.categories ?? []).filter((c) => c.startDate || c.endDate);
    const dates = cats.flatMap((c) => [c.startDate, c.endDate]).filter(Boolean) as string[];
    const validFrom = dates.length ? new Date(dates.slice().sort()[0]) : null;
    const validUntil = dates.length ? new Date(dates.slice().sort().at(-1)!) : null;
    const label = which === "current" ? "Current offers" : "Upcoming offers";
    const name = cats[0]?.title ? String(cats[0].title).slice(0, 200) : `${cc.name} — ${label}`;
    const flyerId = `${cc.code}:${which}`;

    const leaflet = await prisma.leaflet.upsert({
      where: { flyerId },
      update: { name, validFrom, validUntil, fetchedAt: new Date() },
      create: { countryCode: cc.code, flyerId, name, validFrom, validUntil },
    });
    stored += await storeOffers(leaflet.id, flyerId, nordOfferRows(cc, flyerId, feed.algoliaDataMap));
  }
  return stored;
}

async function fetchSued(cc: CountryConfig): Promise<number> {
  const day = berlinDate();
  const flyerId = `${cc.code}:${day}`;
  const products = await suedPromotions(day);
  await sleep(DELAY_MS);
  const dayStart = new Date(`${day}T00:00:00Z`);
  const dayEnd = new Date(`${day}T23:59:59Z`);
  const leaflet = await prisma.leaflet.upsert({
    where: { flyerId },
    update: { name: `Wochenangebote ${day}`, validFrom: dayStart, validUntil: dayEnd, fetchedAt: new Date() },
    create: { countryCode: cc.code, flyerId, name: `Wochenangebote ${day}`, validFrom: dayStart, validUntil: dayEnd },
  });
  return storeOffers(leaflet.id, flyerId, suedOfferRows(cc, flyerId, products));
}

// Fire "in the leaflet" notifications for tracked products that appear in a
// current or upcoming offers leaflet (ParkPrice-style in-store sale alert).
export async function evaluateLeafletOffers(): Promise<number> {
  const upcoming = await prisma.leaflet.findMany({
    where: { OR: [{ validUntil: { gte: new Date() } }, { validUntil: null }], offers: { some: {} } },
  });
  if (!upcoming.length) return 0;
  const trackings = await prisma.tracking.findMany({ include: { product: true } });
  if (!trackings.length) return 0;
  const byErp = new Map<string, typeof trackings>();
  for (const t of trackings) {
    const list = byErp.get(t.erpNumber) ?? [];
    list.push(t);
    byErp.set(t.erpNumber, list);
  }

  let created = 0;
  for (const lf of upcoming) {
    const erps = [...byErp.keys()];
    if (!erps.length) return created;
    const offers = await prisma.leafletOffer.findMany({
      where: { leafletId: lf.id, erpNumber: { in: erps } },
    });
    for (const offer of offers) {
      for (const t of byErp.get(offer.erpNumber ?? "") ?? []) {
        if (t.countryCode && t.countryCode !== lf.countryCode) continue;
        const when = lf.validFrom ? new Date(lf.validFrom).toLocaleDateString() : "now";
        const priceTxt = offer.price != null ? ` at ${offer.price.toFixed(2)} ${offer.currency ?? ""}`.trimEnd() : "";
        const message = `In the offers "${lf.name}" (from ${when}) in ${lf.countryCode}: ${offer.title}${priceTxt}`;
        const dupe = await prisma.notification.findFirst({
          where: {
            userId: t.userId,
            erpNumber: offer.erpNumber,
            message,
            createdAt: { gt: new Date(Date.now() - 7 * 86400000) },
          },
          select: { id: true },
        });
        if (dupe) continue;
        await prisma.notification.create({
          data: {
            userId: t.userId,
            erpNumber: offer.erpNumber,
            title: offer.title.slice(0, 200),
            message,
            viaEmail: t.notifyEmail,
            viaWhatsapp: t.notifyWhatsapp,
          },
        });
        created++;
        if (created >= 200) return created;
      }
    }
  }
  return created;
}

export type LeafletSummary = {
  countries: number;
  found: number;
  offers: number;
  errors: number;
};

export async function fetchLeaflets(
  opts: { countries?: string[] } = {},
): Promise<LeafletSummary> {
  const wanted = opts.countries?.map((c) => c.toUpperCase());
  const countries = COUNTRIES.filter((c) => c.enabled && (!wanted || wanted.includes(c.code)));

  let found = 0;
  let offers = 0;
  let errors = 0;

  for (const cc of countries) {
    try {
      if (cc.source === "sued") {
        offers += await fetchSued(cc);
        found++;
      } else {
        offers += await fetchNord(cc);
        found++;
      }
    } catch (e) {
      errors++;
      console.error(`[leaflets] ${cc.code} failed:`, e instanceof Error ? e.message : e);
    }
    await sleep(DELAY_MS);
  }

  return { countries: countries.length, found, offers, errors };
}
