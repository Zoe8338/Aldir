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

// ALDI own brands. The full catalog of every shop is crawled, so these are
// attributes used for filtering/showcase — not discovery queries.
// family = grouping used by the UI; sub-brands of one family share it.
export const BRANDS: { slug: string; family: string; queries: string[] }[] = [
  { slug: "activ-energy", family: "activ-energy", queries: ["ACTIV ENERGY"] },
  { slug: "adventuridge", family: "adventuridge", queries: ["ADVENTURIDGE"] },
  { slug: "all-seasons", family: "all-seasons", queries: ["ALL SEASONS"] },
  { slug: "almare", family: "almare", queries: ["ALMARE", "ALMARE SEAFOOD"] },
  { slug: "almondy", family: "almondy", queries: ["ALMONDY"] },
  { slug: "ambiano", family: "ambiano", queries: ["AMBIANO"] },
  { slug: "aperini", family: "aperini", queries: ["APERINI"] },
  { slug: "asia-green-garden", family: "asia-green-garden", queries: ["ASIA GREEN GARDEN"] },
  { slug: "back-family", family: "back-family", queries: ["BACK FAMILY"] },
  { slug: "barissimo", family: "barissimo", queries: ["BARISSIMO"] },
  { slug: "bellasan", family: "bellasan", queries: ["BELLASAN"] },
  { slug: "biscotto", family: "biscotto", queries: ["BISCOTTO"] },
  { slug: "bistrovite", family: "bistrovite", queries: ["BISTRO'VITE", "BISTRO VITE"] },
  { slug: "cachet", family: "cachet", queries: ["CACHET"] },
  { slug: "casa-morando", family: "casa-morando", queries: ["CASA MORANDO"] },
  { slug: "choceur", family: "choceur", queries: ["CHOCEUR"] },
  { slug: "crofton", family: "crofton", queries: ["CROFTON"] },
  { slug: "cucina", family: "cucina", queries: ["CUCINA"] },
  { slug: "daylicious", family: "daylicious", queries: ["DAYLICIOUS"] },
  { slug: "delipain", family: "delipain", queries: ["DÉLIPAIN", "DELIPAIN"] },
  { slug: "delifin", family: "delifin", queries: ["DÉLIFIN", "DELIFIN"] },
  { slug: "finest-bakery", family: "finest-bakery", queries: ["FINEST BAKERY"] },
  { slug: "gardenline", family: "gardenline", queries: ["GARDENLINE"] },
  { slug: "golden-bridge", family: "golden-bridge", queries: ["GOLDEN BRIDGE"] },
  { slug: "golden-seafood", family: "golden-seafood", queries: ["GOLDEN SEAFOOD"] },
  { slug: "goldahren", family: "goldahren", queries: ["GOLDÄHREN", "GOLDAHREN"] },
  { slug: "gourmet-finest-cuisine", family: "gourmet-finest-cuisine", queries: ["GOURMET FINEST CUISINE", "GOURMET"] },
  { slug: "grandessa", family: "grandessa", queries: ["GRANDESSA"] },
  { slug: "gut-drei-eichen", family: "gut-drei-eichen", queries: ["GUT DREI EICHEN"] },
  { slug: "home-creation", family: "home-creation", queries: ["HOME CREATION"] },
  { slug: "kaesetheke", family: "kaesetheke", queries: ["KÄSETHEKE", "KASETHEKE"] },
  { slug: "kuchenwelt", family: "kuchenwelt", queries: ["KUCHENWELT"] },
  { slug: "lacura", family: "lacura", queries: ["LACURA"] },
  { slug: "le-gusto", family: "le-gusto", queries: ["LE GUSTO"] },
  { slug: "lyttos", family: "lyttos", queries: ["LYTTOS"] },
  { slug: "meine-backwelt", family: "meine-backwelt", queries: ["MEINE BACKWELT"] },
  { slug: "metzgerei", family: "metzgerei", queries: ["METZGEREI"] },
  { slug: "milsani", family: "milsani", queries: ["MILSANI"] },
  { slug: "moser-roth", family: "moser-roth", queries: ["MOSER ROTH"] },
  { slug: "mucci", family: "mucci", queries: ["MUCCI"] },
  { slug: "my-vay", family: "my-vay", queries: ["MY VAY"] },
  { slug: "novitesse", family: "novitesse", queries: ["NOVITESSE"] },
  { slug: "nur-natur", family: "nur-natur", queries: ["NUR NATUR", "NUR NUR NATUR"] },
  { slug: "patisserie-gaulthier", family: "patisserie-gaulthier", queries: ["PÂTISSIER GAULTHIER", "PATISSIER GAULTHIER"] },
  { slug: "pleno-sabor", family: "pleno-sabor", queries: ["PLENO SABOR"] },
  { slug: "pizzah", family: "pizzah", queries: ["PIZZ'AH", "PIZZAH"] },
  { slug: "power-force", family: "power-force", queries: ["POWER FORCE"] },
  { slug: "quellbrunn", family: "quellbrunn", queries: ["QUELLBRUNN"] },
  { slug: "rio-doro", family: "rio-doro", queries: ["RIO D'ORO", "RIO DORO"] },
  { slug: "river", family: "river", queries: ["RIVER"] },
  { slug: "romeo", family: "romeo", queries: ["ROMEO"] },
  { slug: "speisezeit", family: "speisezeit", queries: ["SPEISEZEIT"] },
  { slug: "sublimo", family: "sublimo", queries: ["SUBLIMO"] },
  { slug: "sunsnacks", family: "sunsnacks", queries: ["SUNSNACKS"] },
  { slug: "sweetland", family: "sweetland", queries: ["SWEETLAND"] },
  { slug: "tandil", family: "tandil", queries: ["TANDIL"] },
  { slug: "toylino", family: "toylino", queries: ["TOYLINO"] },
  { slug: "trader-joes", family: "trader-joes", queries: ["TRADER JOE'S", "TRADER JOES"] },
  { slug: "up2fashion", family: "up2fashion", queries: ["UP2FASHION"] },
  { slug: "up2fashion-men", family: "up2fashion", queries: ["UP2FASHION MEN"] },
  { slug: "up2fashion-women", family: "up2fashion", queries: ["UP2FASHION WOMEN"] },
  { slug: "weco", family: "weco", queries: ["WECO"] },
  { slug: "wonnemeyer", family: "wonnemeyer", queries: ["WONNEMEYER"] },
  { slug: "workzone", family: "workzone", queries: ["WORKZONE"] },
  { slug: "wintertraum", family: "wintertraum", queries: ["WINTERTRAUM"] },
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
