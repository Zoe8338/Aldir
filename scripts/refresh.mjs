// One command to refresh everything: full-catalog crawl + weekly offers.
//
//   npm run refresh -- --countries=DE,ES --leaflets --notify
//
// Flags are forwarded to the crawl (countries, brands, alerts, notify,
// leaflets, images, ...).
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const here = fileURLToPath(new URL("../", import.meta.url));

console.log("[refresh] crawl");
const crawl = spawnSync("node", ["scripts/crawl.mjs", ...args], { cwd: here, stdio: "inherit" });
if (crawl.status !== 0) console.error(`[refresh] crawl exited with ${crawl.status}`);
