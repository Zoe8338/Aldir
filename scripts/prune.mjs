// Remove untracked products: rows whose brand is not in the tracked middle-aisle
// set (BRANDS). Products still tracked by a user are never deleted. Dry run by
// default; add --apply to delete.
//
//   npm run prune                  preview what would be deleted
//   npm run prune -- --apply       delete for real
import { PrismaClient } from "@prisma/client";
import { BRANDS } from "../src/lib/aldi/catalog.ts";

const prisma = new PrismaClient();
const APPLY = process.argv.includes("--apply");
const tracked = new Set(BRANDS.map((b) => b.slug));

const untracked = await prisma.product.findMany({
  where: { OR: [{ brandSlug: null }, { brandSlug: { notIn: [...tracked] } }], trackings: { none: {} } },
  select: { erpNumber: true, brandSlug: true, brandName: true },
});

const byBrand = {};
for (const p of untracked) {
  const k = p.brandSlug || p.brandName || "(no brand)";
  byBrand[k] = (byBrand[k] ?? 0) + 1;
}

console.log(`untracked (outside ${tracked.size} middle-aisle brands): ${untracked.length}`);
console.log(
  Object.entries(byBrand)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([b, c]) => `${b}=${c}`)
    .join(", ") || "(nothing to delete)"
);

if (!APPLY) {
  console.log("dry run — re-run with --apply to delete.");
} else if (untracked.length) {
  let deleted = 0;
  for (let i = 0; i < untracked.length; i += 500) {
    const chunk = untracked.slice(i, i + 500);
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
