import Link from "next/link";
import { prisma } from "@/lib/db";
import { BRANDS, COUNTRIES } from "@/lib/aldi/catalog";
import { ProductCard } from "@/components/ProductCard";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { productImageSrcs } from "@/lib/images";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [productCount, listingCount, lastRun, deals, fresh] = await Promise.all([
    prisma.product.count(),
    prisma.listing.count(),
    prisma.crawlRun.findFirst({ where: { finishedAt: null }, orderBy: { startedAt: "desc" } }),
    prisma.listing.findMany({
      where: { promo: { not: null }, currentPrice: { not: null }, stockOk: true },
      include: { product: true },
      orderBy: { priceUpdatedAt: "desc" },
      take: 8,
    }),
    prisma.product.findMany({ where: { removed: false }, orderBy: { firstSeen: "desc" }, take: 8, include: { listings: true } }),
  ]);

  const activeCountries = COUNTRIES.filter((c) => c.enabled).length;

  return (
    <div>
      <div className="hero">
        <h1>
          ALDI prices across Europe — <span style={{ color: "var(--yellow)" }}>tracked.</span>
        </h1>
        <p>
          Aldir tracks the <span style={{ color: "var(--yellow)" }}>middle aisle</span> of ALDI SÜD Germany and ALDI Nord (Spain, France, Netherlands,
          Belgium, Portugal, Poland, Luxembourg) — the non-food own brands: Ambiano, Gardenline, Workzone,
          Ferrex, Crofton, Topcraft, Lacura, Toylino and dozens more. Compare per-country prices, browse current
          weekly offers and new arrivals, and get notified when a tracked product gets cheaper, comes back in
          stock, or goes on sale.
        </p>
      </div>

      <div className="statrow">
        <div className="stat">
          <div className="num">{productCount}</div>
          <div className="lbl">products tracked</div>
        </div>
        <div className="stat">
          <div className="num">{listingCount}</div>
          <div className="lbl">country listings</div>
        </div>
        <div className="stat">
          <div className="num">{activeCountries}</div>
          <div className="lbl">EU shops crawled</div>
        </div>
        <div className="stat">
          <div className="num">{BRANDS.length}</div>
          <div className="lbl">brands &amp; sub-brands</div>
        </div>
      </div>

      <h2 className="section">Brands</h2>
      <div className="grid">
        {[...new Map(BRANDS.map((b) => [b.family, b])).values()].map((b) => (
          <Link key={b.family} href={`/products?brand=${b.family}`} className="card">
            <div className="title" style={{ fontWeight: 700, textTransform: "capitalize" }}>
              {b.family}
            </div>
            <div className="meta">{BRANDS.filter((x) => x.family === b.family).length} sub-brands tracked</div>
          </Link>
        ))}
      </div>

      <h2 className="section">Latest deals</h2>
      {deals.length === 0 ? (
        <div className="empty">No deals captured yet — run the crawler.</div>
      ) : (
        <div className="grid">
          {deals.map((l) => (
            <ProductCard key={l.id} product={{ ...l.product, imageSrcs: productImageSrcs(l.product) }} listing={l} />
          ))}
        </div>
      )}

      <h2 className="section">Newly discovered</h2>
      {fresh.length === 0 ? (
        <div className="empty">Nothing crawled yet — start with POST /api/crawl or <code>npm run crawl</code>.</div>
      ) : (
        <div className="grid">
          {fresh.map((p) => {
            const l = p.listings.find((x) => x.currentPrice != null) ?? p.listings[0];
            return <ProductCard key={p.erpNumber} product={{ ...p, imageSrcs: productImageSrcs(p) }} listing={l} />;
          })}
        </div>
      )}

      <p className="notice" style={{ marginTop: 30 }}>
        {lastRun
          ? `Crawl in progress (${fmtDateTime(lastRun.startedAt)}).`
          : "Create a free account and track products — we'll email or WhatsApp you on price drops, restocks and sales."}
      </p>
    </div>
  );
}
