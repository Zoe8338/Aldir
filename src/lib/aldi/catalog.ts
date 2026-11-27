// ALDI runs two independent companies in Europe:
//  - ALDI Nord (DE-N, ES, FR, NL, BE, PT, PL, LU): Next.js storefronts with an
//    Algolia product index; weekly offers via /api/offer/<locale>/current|next.
//  - ALDI SÜD (DE): public JSON API at api.aldi-sued.de.
// Germany therefore appears twice (DE = Süd, DE-N = Nord).

export type AlgoliaConfig = { appId: string; keys: string[]; index: string };

export type CountryConfig = {
  code: string;
  name: string;
  host: string;
  locale: string;
  currency: string;
  source: "nord" | "sued";
  enabled: boolean;
  algolia?: AlgoliaConfig;
  offers?: { locale: string };
  productPath: string;
  productExt: string;
};

export const COUNTRIES: CountryConfig[] = [
  {
    code: "DE", name: "Germany (ALDI Süd)", host: "www.aldi-sued.de", locale: "de",
    currency: "EUR", source: "sued", enabled: true, productPath: "/produkt/", productExt: "",
  },
  {
    code: "DE-N", name: "Germany (ALDI Nord)", host: "www.aldi-nord.de", locale: "de",
    currency: "EUR", source: "nord", enabled: true, productPath: "/produkt/", productExt: ".html",
    algolia: { appId: "R971XDJHE1", keys: ["46696836a59e8c3d7a732908a28abd98", "5dd814185d4248c788dae02f0fd40bc0"], index: "an_prd_de_de_products2" },
    offers: { locale: "de" },
  },
  {
    code: "ES", name: "Spain", host: "www.aldi.es", locale: "es",
    currency: "EUR", source: "nord", enabled: true, productPath: "/producto/", productExt: "",
    algolia: { appId: "L9KNU74IO7", keys: ["83df5acd172c42ab174afa4583232b5d", "ce57ef9c77d20011a2f2ac9e5ea19b39"], index: "an_prd_es_es_pen_products2" },
    offers: { locale: "es" },
  },
  {
    code: "FR", name: "France", host: "www.aldi.fr", locale: "fr",
    currency: "EUR", source: "nord", enabled: true, productPath: "/fiches-produits/", productExt: ".html",
    algolia: { appId: "ZYXWNAO5JW", keys: ["0be18c82cc8e81a4701d80b60c41ad2e", "a0ef6ed5790dfa2437845d923e1397fb"], index: "an_prd_fr_fr_products2" },
    offers: { locale: "fr" },
  },
  {
    code: "NL", name: "Netherlands", host: "www.aldi.nl", locale: "nl",
    currency: "EUR", source: "nord", enabled: true, productPath: "/product/", productExt: ".html",
    algolia: { appId: "2HU29PF6BH", keys: ["26a040646bf87aedcaf90543cd22557e", "922c10cc38158b45b1ce07739dcb2157"], index: "an_prd_nl_nl_products2" },
    offers: { locale: "nl" },
  },
  {
    code: "BE", name: "Belgium", host: "www.aldi.be", locale: "nl",
    currency: "EUR", source: "nord", enabled: true, productPath: "/product/", productExt: ".html",
    algolia: { appId: "W297XVTVRZ", keys: ["bd3be223d1d9322ee5b40d54f7ba0af2", "74cb164b016846f7a05c4915041d82b2"], index: "an_prd_be_nl_products2" },
    offers: { locale: "nl" },
  },
  {
    code: "PT", name: "Portugal", host: "www.aldi.pt", locale: "pt",
    currency: "EUR", source: "nord", enabled: true, productPath: "/produtos/", productExt: ".html",
    algolia: { appId: "EO5090GA91", keys: ["bd7d1f1e059c3d1a507f83fdf1df83cc", "2a471c92a397d1ebd939311b20e555e0"], index: "an_prd_pt_pt_products2" },
    offers: { locale: "pt" },
  },
  {
    code: "PL", name: "Poland", host: "www.aldi.pl", locale: "pl",
    currency: "PLN", source: "nord", enabled: true, productPath: "/produkt-szczegoly/", productExt: ".html",
    algolia: { appId: "VRCILVD0S9", keys: ["7f9c5b87e08cb1155562feed26ca4aa5", "d35b7bdcd301efcbdde4e3003714e5a3"], index: "an_prd_pl_pl_products2" },
    offers: { locale: "pl" },
  },
  {
    code: "LU", name: "Luxembourg", host: "www.aldi.lu", locale: "fr",
    currency: "EUR", source: "nord", enabled: true, productPath: "/product/", productExt: ".html",
    algolia: { appId: "W297XVTVRZ", keys: ["5bea183a6faafccdfbfa8bc0c6e3da78", "56d2ef8780c399e06d6c609306b5c5e0"], index: "an_prd_lu_fr_products2" },
    offers: { locale: "fr" },
  },
];

// Middle-aisle own brands (like Lidlr's Parkside/Esmara/Crivit... set):
// the tracked set is ALDI's non-food own brands — tools, kitchenware, garden,
// appliances, electronics, clothing, sports, toys — from both companies.
// family = grouping used by the UI; sub-brands of one family share it.
export const BRANDS: { slug: string; family: string; queries: string[] }[] = [
  { slug: "activ-energy", family: "activ-energy", queries: ["ACTIV ENERGY"] },
  { slug: "adventuridge", family: "adventuridge", queries: ["ADVENTURIDGE"] },
  { slug: "aldi-sports", family: "aldi-sports", queries: ["ALDI SPORTS"] },
  { slug: "all-seasons", family: "all-seasons", queries: ["ALL SEASONS"] },
  { slug: "ambiano", family: "ambiano", queries: ["AMBIANO"] },
  { slug: "ambiano-professional", family: "ambiano", queries: ["AMBIANO PROFESSIONAL"] },
  { slug: "blackstone", family: "blackstone", queries: ["BLACKSTONE", "BLACKSTONE (ALDI)"] },
  { slug: "carina", family: "carina", queries: ["CARINA"] },
  { slug: "casalux", family: "casalux", queries: ["CASALUX"] },
  { slug: "casa-morando", family: "casa-morando", queries: ["CASA MORANDO", "CASAMORANDO"] },
  { slug: "crane", family: "crane", queries: ["CRANE"] },
  { slug: "crofton", family: "crofton", queries: ["CROFTON"] },
  { slug: "dentitex", family: "dentitex", queries: ["DENTITEX"] },
  { slug: "easyhome", family: "easyhome", queries: ["EASYHOME", "EASY HOME"] },
  { slug: "ferrex", family: "ferrex", queries: ["FERREX"] },
  { slug: "gardenline", family: "gardenline", queries: ["GARDENLINE"] },
  { slug: "home-creation", family: "home-creation", queries: ["HOME CREATION"] },
  { slug: "imagiland", family: "imagiland", queries: ["IMAGILAND"] },
  { slug: "keeeper", family: "keeeper", queries: ["KEEEPER"] },
  { slug: "lacura", family: "lacura", queries: ["LACURA"] },
  { slug: "lacura-body", family: "lacura", queries: ["LACURA BODY"] },
  { slug: "lacura-hair", family: "lacura", queries: ["LACURA HAIR"] },
  { slug: "lacura-men", family: "lacura", queries: ["LACURA MEN"] },
  { slug: "lacura-nature", family: "lacura", queries: ["LACURA NATURE"] },
  { slug: "lacura-sun", family: "lacura", queries: ["LACURA SUN"] },
  { slug: "maginon", family: "maginon", queries: ["MAGINON"] },
  { slug: "my-vay", family: "my-vay", queries: ["MY VAY", "MYVAY"] },
  { slug: "nur-die", family: "nur-die", queries: ["NUR DIE"] },
  { slug: "ombra", family: "ombra", queries: ["OMBRA"] },
  { slug: "power-force", family: "power-force", queries: ["POWER FORCE"] },
  { slug: "river", family: "river", queries: ["RIVER"] },
  { slug: "silverstone", family: "silverstone", queries: ["SILVERSTONE"] },
  { slug: "smartwares", family: "smartwares", queries: ["SMARTWARES"] },
  { slug: "statesman", family: "statesman", queries: ["STATESMAN"] },
  { slug: "tandil", family: "tandil", queries: ["TANDIL"] },
  { slug: "topcraft", family: "topcraft", queries: ["TOPCRAFT", "TOP CRAFT"] },
  { slug: "toylino", family: "toylino", queries: ["TOYLINO"] },
  { slug: "up2fashion", family: "up2fashion", queries: ["UP2FASHION"] },
  { slug: "up2fashion-men", family: "up2fashion", queries: ["UP2FASHION MEN"] },
  { slug: "up2fashion-women", family: "up2fashion", queries: ["UP2FASHION WOMEN"] },
  { slug: "weco", family: "weco", queries: ["WECO"] },
  { slug: "workzone", family: "workzone", queries: ["WORKZONE"] },
  { slug: "zenker", family: "zenker", queries: ["ZENKER"] },
];

export function slugifyBrand(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined;
  const s = raw.replace(/[®™]/g, "").toLowerCase().trim().replace(/\s+/g, "-");
  for (const b of BRANDS) {
    if (b.slug === s) return b.slug;
    if (b.queries.some((q) => q.toLowerCase().replace(/\s+/g, "-") === s)) return b.slug;
  }
  if (/up2fashion.*men/.test(s)) return "up2fashion-men";
  if (/up2fashion.*(women|woman|dame|femme|mujer)/.test(s)) return "up2fashion-women";
  if (/up2fashion/.test(s)) return "up2fashion";
  return s;
}

// Sub-lines within a brand family (currently only UP2FASHION has real ones).
export const SUB_LINES: Record<string, string[]> = {
  up2fashion: ["UP2FASHION", "UP2FASHION Men", "UP2FASHION Women"],
};

// a crawled product belongs to a tracked family only when its brand name or
// title actually mentions the family
export function inFamily(family: string, brandName?: string | null, title?: string | null): boolean {
  const fam = (family || "").split("-")[0].toUpperCase();
  if (!fam) return true;
  const hay = `${brandName ?? ""} ${title ?? ""}`.replace(/[®™]/g, "").toUpperCase();
  return hay.includes(fam);
}

const SUB_LINE_PATTERNS: Record<string, RegExp> = {
  "UP2FASHION Men": /UP2FASHION[®\s-]*MEN/,
  "UP2FASHION Women": /UP2FASHION[®\s-]*(WOMEN|WOMAN|DAME|FEMME|MUJER)/,
};

export function matchesSubLine(
  title: string | null | undefined,
  brandName: string | null | undefined,
  label: string,
  family?: string,
): boolean {
  const hay = `${brandName ?? ""} ${title ?? ""}`.replace(/[®™]/g, "").toUpperCase();
  if (label !== family && SUB_LINE_PATTERNS[label]) return SUB_LINE_PATTERNS[label].test(hay);
  const familyRe = SUB_LINES[family ?? ""];
  const others = (familyRe ?? []).filter((l) => l !== (family ?? label));
  const hasOther = others.some((l) => SUB_LINE_PATTERNS[l]?.test(hay));
  return hay.includes(label.toUpperCase()) && !hasOther;
}
