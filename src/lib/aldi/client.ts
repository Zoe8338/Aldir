// unified item model + per-country catalog fetching
import { COUNTRIES, slugifyBrand, type CountryConfig } from "./catalog.ts";
import { nordCatalog, nordOffers, type NordHit } from "./nord.ts";
import { berlinDay, suedCatalog, suedImageUrl, suedPromotions, type SuedProduct } from "./sued.ts";

export type AldiItem = {
  erpNumber: string;
  ians?: string[];
  title: string;
  brandName?: string;
  brandSlug?: string;
  category?: string;
  description?: string;
  imageUrl?: string;
  images?: string[];
  url?: string;
  currency?: string;
  price?: number;
  oldPrice?: number;
  online?: boolean;
  stockText?: string;
  stockOk: boolean;
  promo?: string;
};

export function countryByCode(code: string): CountryConfig {
  const c = COUNTRIES.find((c) => c.code === code.toUpperCase());
  if (!c) throw new Error(`Unknown country ${code}`);
  return c;
}

function cleanBrand(raw?: string): string | undefined {
  const s = raw?.replace(/[®™]/g, "").trim();
  return s || undefined;
}

function nordCategory(hit: NordHit): string | undefined {
  return hit.hierarchicalCategories?.lvl0?.[0] ?? hit.mainCategoryID ?? undefined;
}

function nordImages(hit: NordHit): string[] | undefined {
  const urls = (hit.assets ?? []).filter((a) => a.type !== "certificate" && a.url).map((a) => a.url!);
  return urls.length ? urls.slice(0, 4) : undefined;
}

function nordPromo(hit: NordHit): string | undefined {
  const now = Date.now() / 1000;
  const cur = hit.currentPrice;
  const window = (hit.promotionPrices ?? []).find((p) => (p.validFrom ?? 0) <= now && (p.validUntil ?? Infinity) >= now);
  if (cur?.validUntil || window) return "Offer";
  return undefined;
}

export function nordItem(hit: NordHit, cc: CountryConfig): AldiItem | null {
  if (!hit.objectID || !hit.name) return null;
  const brandName = cleanBrand(hit.brandName);
  const images = nordImages(hit);
  const description = [hit.shortDescription, hit.longDescription].filter(Boolean).join("\n") || undefined;
  const kv = hit.productReferences?.find((r) => r.type === "KVArticleNumber")?.value;
  return {
    erpNumber: hit.objectID,
    ians: kv ? [kv] : undefined,
    title: hit.name,
    brandName,
    brandSlug: slugifyBrand(brandName),
    category: nordCategory(hit),
    description,
    imageUrl: images?.[0],
    images,
    url: hit.productSlug ? `${cc.productPath}${hit.productSlug}${cc.productExt}` : undefined,
    currency: cc.currency,
    price: hit.currentPrice?.priceValue,
    online: true,
    stockOk: hit.isAvailable !== false,
    promo: nordPromo(hit),
  };
}

function parsePriceDisplay(s: string | null | undefined): number | undefined {
  if (!s) return undefined;
  const m = s.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", ".");
  const n = Number.parseFloat(m);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function suedCategory(prod: SuedProduct): string | undefined {
  const cats = prod.categories ?? [];
  return cats.length ? cats[cats.length - 1]?.name : undefined;
}

function suedImages(prod: SuedProduct): string[] | undefined {
  const urls = (prod.assets ?? []).map((a) => a.url).filter(Boolean) as string[];
  return urls.length ? urls.slice(0, 4).map((u, i) => (i === 0 ? suedImageUrl(prod) ?? u : u)) : undefined;
}

export function suedItem(prod: SuedProduct, cc: CountryConfig): AldiItem | null {
  if (!prod.sku || !prod.name) return null;
  const brandName = cleanBrand(prod.brandName);
  const images = suedImages(prod);
  const was = parsePriceDisplay(prod.price?.wasPriceDisplay);
  const price = prod.price?.amountRelevant != null ? prod.price.amountRelevant / 100 : undefined;
  const promo = (prod.badges ?? []).map((b) => b.displayText).filter(Boolean).join(" | ") || undefined;
  return {
    erpNumber: prod.sku,
    title: prod.name,
    brandName,
    brandSlug: slugifyBrand(brandName),
    category: suedCategory(prod),
    imageUrl: images?.[0],
    images,
    url: prod.urlSlugText ? `${cc.productPath}${prod.urlSlugText}-${prod.sku}` : undefined,
    currency: prod.price?.currencyCode ?? cc.currency,
    price,
    oldPrice: was && price && was > price ? was : undefined,
    online: !prod.notForSale,
    stockOk: !prod.discontinued,
    promo,
  };
}

// crawl of one shop. Süd merges the standing catalog with this week's
// promotion feed (keyed by Berlin-local date) because middle-aisle weekly
// items are often absent from the standing catalog.
export async function crawlCountry(cc: CountryConfig, signal?: AbortSignal): Promise<AldiItem[]> {
  if (cc.source === "sued") {
    const [catalog, promo] = await Promise.all([suedCatalog(signal), suedPromotions(berlinDay(), signal).catch(() => [])]);
    const bySku = new Map<string, SuedProduct>();
    for (const p of [...promo, ...catalog]) {
      if (p?.sku) bySku.set(p.sku, p);
    }
    return [...bySku.values()].map((p) => suedItem(p, cc)).filter((x): x is AldiItem => !!x);
  }
  const [catalog, offers] = await Promise.all([
    nordCatalog(cc, signal),
    nordOffers(cc, "current", signal).catch(() => null),
  ]);
  // merge this week's offer hits so middle-aisle items that only exist as
  // weekly offers (ferrex, easyhome…) are tracked before the catalog lists them
  const byId = new Map<string, NordHit>();
  for (const h of [...Object.values(offers?.algoliaDataMap ?? {}), ...catalog]) {
    if (h?.objectID) byId.set(h.objectID, h);
  }
  return [...byId.values()].map((h) => nordItem(h, cc)).filter((x): x is AldiItem => !!x);
}

export { nordOffers, suedPromotions };
