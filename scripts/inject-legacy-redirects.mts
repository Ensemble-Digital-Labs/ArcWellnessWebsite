/**
 * Writes the legacy redirects (data/legacy-redirects.json) into an exported .htaccess,
 * just before the trailing-slash rules. Called by build-godaddy-static.mjs.
 *
 *   tsx scripts/inject-legacy-redirects.mts out/.htaccess
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  HTACCESS_LEGACY_HEADER,
  buildLegacyHtaccessBlock,
  readLegacyRedirects,
} from "../src/lib/legacyRedirects";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = process.argv[2];
if (!target) throw new Error("Usage: tsx scripts/inject-legacy-redirects.mts <.htaccess>");

const marker = "  # ——— Trailing slash for exported folders";
let htaccess = readFileSync(target, "utf8");
if (!htaccess.includes(marker)) {
  throw new Error("Could not find htaccess insertion point for legacy redirects");
}
if (htaccess.includes(HTACCESS_LEGACY_HEADER)) {
  throw new Error("Legacy redirects are already in this .htaccess");
}
const redirects = readLegacyRedirects(root);
htaccess = htaccess.replace(marker, `${buildLegacyHtaccessBlock(redirects)}${marker}`);
writeFileSync(target, htaccess);
console.log(`Injected ${redirects.length} legacy redirects into .htaccess`);
