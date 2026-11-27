// ALDI SÜD Germany: public JSON API at api.aldi-sued.de.
// Akamai 403s browser-like User-Agents; a plain client UA works.
import type { CountryConfig } from "./catalog.ts";

const DELAY_MS = Number(process.env.CRAWL_DELAY_MS || 400);
// limit must be one of the storefront's allowed page sizes (max 60)
const PAGE_SIZE = Math.min(Number(process.env.CRAWL_FETCHSIZE || 60), 60);
const RETRIES = 4;
const UA = "grocery-app/0.1";
const API = "https://api.aldi-sued.de";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type SuedProduct = {
  sku?: string;
  name?: string;
  brandName?: string;
  urlSlugText?: string;
  discontinued?: boolean;
  notForSale?: boolean;
  sellingSize?: string | null;
  onSaleDate?: string | null;
  price?: {
    amount?: number;
    amountRelevant?: number;
    amountRelevantDisplay?: string;
    wasPriceDisplay?: string | null;
    savingsDisplay?: string | null;
    comparison?: string | null;
    comparisonDisplay?: string | null;
    currencyCode?: string;
    bottleDeposit?: number;
  };
  categories?: { id?: string; name?: string; urlSlugText?: string }[];
  assets?: { url?: string; maxWidth?: number; assetType?: string; alt?: string | null }[];
  badges?: { displayText?: string }[];
};

export type SuedPage = { totalCount: number; products: SuedProduct[] };

const H = { "user-agent": UA, accept: "application/json" };

export async function suedSearch(opts: {
  offset?: number;
  promotionKey?: string;
  categoryTree?: string;
  signal?: AbortSignal;
}): Promise<SuedPage> {
  const p = new URLSearchParams({
    offset: String(opts.offset ?? 0),
    limit: String(PAGE_SIZE),
    serviceType: "walk-in",
    servicePoint: process.env.ALDI_SUED_SERVICE_POINT || "B384",
  });
  if (opts.promotionKey) p.set("promotionKey", opts.promotionKey);
  if (opts.categoryTree) p.set("categoryTree", opts.categoryTree);
  const url = `${API}/v3/product-search?${p.toString()}`;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    try {
      const r = await fetch(url, { headers: H, signal: opts.signal });
      if (r.status === 429 || r.status === 403) {
        await sleep(1500 * attempt);
        continue;
      }
      if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
      const j = (await r.json()) as {
        data?: SuedProduct[];
        meta?: { pagination?: { totalCount?: number } };
      };
      return { totalCount: j.meta?.pagination?.totalCount ?? 0, products: j.data ?? [] };
    } catch (e) {
      lastErr = e;
      await sleep(800 * attempt);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

export async function suedCatalog(signal?: AbortSignal): Promise<SuedProduct[]> {
  const out: SuedProduct[] = [];
  const seen = new Set<string>();
  let offset = 0;
  let totalCount = Infinity;
  while (out.length < Math.min(totalCount, 20000) && offset < 20000) {
    const { totalCount: found, products } = await suedSearch({ offset, signal });
    totalCount = found || totalCount;
    for (const prod of products) {
      if (!prod?.sku || seen.has(prod.sku)) continue;
      seen.add(prod.sku);
      out.push(prod);
    }
    if (!products.length) break;
    offset += products.length;
    if (offset < totalCount) await sleep(DELAY_MS);
  }
  return out;
}

// Berlin-local YYYY-MM-DD — SÜD weekly offers are keyed by this day
export function berlinDay(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(d);
}

// current week's promotional products (SÜD weekly offers are per-day keyed)
export async function suedPromotions(day: string, signal?: AbortSignal): Promise<SuedProduct[]> {
  const { products } = await suedSearch({ offset: 0, promotionKey: day, signal });
  return products;
}

export function suedImageUrl(prod: SuedProduct, width = 800): string | undefined {
  const tpl = prod.assets?.[0]?.url;
  if (!tpl) return undefined;
  return tpl.replace("{width}", String(Math.min(width, prod.assets![0]?.maxWidth ?? width))).replace("{slug}", prod.urlSlugText ?? prod.sku ?? "");
}
