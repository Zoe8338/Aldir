// ALDI Nord storefronts: Algolia product index + weekly-offer API.
import type { CountryConfig } from "./catalog.ts";

const DELAY_MS = Number(process.env.CRAWL_DELAY_MS || 400);
const PAGE_SIZE = Math.min(Number(process.env.CRAWL_FETCHSIZE || 1000), 1000);
const RETRIES = 4;
const UA = "grocery-app/0.1";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type NordHit = {
  objectID: string;
  name?: string;
  brandName?: string;
  productSlug?: string;
  salesUnit?: string;
  shortDescription?: string;
  longDescription?: string;
  isAvailable?: boolean;
  isComingSoon?: boolean;
  isRecall?: boolean;
  hierarchicalCategories?: Record<string, string[]>;
  mainCategoryID?: string;
  productReferences?: { type?: string; value?: string }[];
  assets?: { type?: string; url?: string }[];
  currentPrice?: { priceValue?: number; validFrom?: number; validUntil?: number };
  promotionPrices?: { validFrom?: number; validUntil?: number; priceValue?: number; validFromLocalDate?: string; validUntilLocalDate?: string }[];
};

export type OfferFeed = {
  algoliaDataMap?: Record<string, NordHit>;
  categories?: { title?: string; shortTitle?: string; startDate?: string; endDate?: string; goLiveDate?: string; infoboxHeadline?: string }[];
  weekSwitchPer?: string;
};

function headers(cc: CountryConfig): Record<string, string> {
  return {
    "user-agent": UA,
    "content-type": "application/json",
    "x-algolia-application-id": cc.algolia!.appId,
    "x-algolia-api-key": cc.algolia!.keys[0],
  };
}

async function queryPage(cc: CountryConfig, page: number, signal?: AbortSignal): Promise<{ nbHits: number; hits: NordHit[] }> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    try {
      const r = await fetch(`https://${cc.algolia!.appId}-dsn.algolia.net/1/indexes/${cc.algolia!.index}/query`, {
        method: "POST",
        headers: headers(cc),
        body: JSON.stringify({ query: "", hitsPerPage: PAGE_SIZE, page }),
        signal,
      });
      if (r.status === 429 || r.status === 403) {
        await sleep(1500 * attempt);
        continue;
      }
      if (!r.ok) throw new Error(`Algolia HTTP ${r.status} for ${cc.code} page ${page}`);
      const j = (await r.json()) as { nbHits?: number; hits?: NordHit[] };
      return { nbHits: j.nbHits ?? 0, hits: j.hits ?? [] };
    } catch (e) {
      lastErr = e;
      // some indices intermittently drop requests — back off and retry
      await sleep(800 * attempt);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

// the Nord indices are small enough (600-3800 hits) that a browse by
// hitsPerPage=1000 covers a whole catalog in 1-4 requests
export async function nordCatalog(cc: CountryConfig, signal?: AbortSignal): Promise<NordHit[]> {
  const out: NordHit[] = [];
  const seen = new Set<string>();
  let page = 0;
  let nbHits = Infinity;
  while (out.length < Math.min(nbHits, 20000) && page < 30) {
    const { nbHits: found, hits } = await queryPage(cc, page, signal);
    nbHits = found;
    for (const h of hits) {
      if (!h?.objectID || seen.has(h.objectID)) continue;
      seen.add(h.objectID);
      out.push(h);
    }
    if (!hits.length) break;
    page++;
    if (out.length < nbHits) await sleep(DELAY_MS);
  }
  return out;
}

export async function nordOffers(cc: CountryConfig, which: "current" | "next", signal?: AbortSignal): Promise<OfferFeed | null> {
  const url = `https://${cc.host}/api/offer/${cc.offers?.locale ?? cc.locale}/${which}`;
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
      return (await r.json()) as OfferFeed;
    } catch (e) {
      if (attempt === RETRIES) {
        console.error(`[aldi-nord] offers fetch failed for ${cc.code}/${which}:`, e instanceof Error ? e.message : e);
        return null;
      }
      await sleep(800 * attempt);
    }
  }
  return null;
}
