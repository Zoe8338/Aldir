// Remove stale products: rows that have not been seen in any crawl for N days
// (ALDI rotates seasonal items out of the catalog). Products still tracked by
// a user are never deleted. Dry run by default; add --apply to delete.
//
//   npm run prune                  preview what would be deleted
//   npm run prune -- --days=60     change the staleness window
//   npm run prune -- --apply       delete for real
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const APPLY = process.argv.includes("--apply");
const daysIdx = process.argv.findIndex((a) => a.startsWith("--days="));
const DAYS = daysIdx >= 0 ? Number(process.argv[daysIdx].split("=")[1]) || 90 : 90;
const cutoff = new Date(Date.now() - DAYS * 86400000);

const stale = await prisma.product.findMany({
  where: { lastSeen: { lt: cutoff }, trackings: { none: {} } },
  select: { erpNumber: true, brandName: true, lastSeen: true },
  orderBy: { lastSeen: "asc" },
});

const byBrand = {};
for (const p of stale) {
  const k = p.brandName || "(no brand)";
  byBrand[k] = (byBrand[k] ?? 0) + 1;
}

console.log(`stale (not seen since ${cutoff.toISOString().slice(0, 10)}): ${stale.length}`);
console.log(Object.entries(byBrand).map(([b, c]) => `${b}=${c}`).join(", ") || "(nothing stale)");

if (!APPLY) {
  console.log("dry run — re-run with --apply to delete.");
} else if (stale.length) {
  let deleted = 0;
  for (let i = 0; i < stale.length; i += 500) {
    const chunk = stale.slice(i, i + 500);
    const erps = chunk.map((p) => p.erpNumber);
    await prisma.snapshot.deleteMany({ where: { listing: { erpNumber: { in: erps } } } });
    await prisma.listing.deleteMany({ where: { erpNumber: { in: erps } } });
    await prisma.tracking.deleteMany({ where: { erpNumber: { in: erps } } });
    await prisma.notification.deleteMany({ where: { erpNumber: { in: erps } } });
    await prisma.leafletOffer.updateMany({ where: { erpNumber: { in: erps } }, data: { erpNumber: null } });
    const r = await prisma.product.deleteMany({ where: { erpNumber: { in: erps } } });
    deleted += r.count;
  }
  console.log(`deleted: ${deleted}`);
}

await prisma.$disconnect();
process.exit(0);
