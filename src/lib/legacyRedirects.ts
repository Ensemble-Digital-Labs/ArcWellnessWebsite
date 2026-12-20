/**
 * Old URLs that must keep working (old Squarespace pages, renamed posts, /blog → /blogs).
 * The list lives in `data/legacy-redirects.json`; this file turns it into rules for
 * both hosts so they can't drift apart:
 * - Netlify: Next.js `redirects()` in next.config.ts
 * - GoDaddy: RewriteRules written into the exported `.htaccess`
 *   (scripts/inject-legacy-redirects.mts, called by build-godaddy-static.mjs)
 */
import { readFileSync } from "node:fs";
import path from "node:path";

export type LegacyRedirect = { from: string; to: string };

const SOURCE = /^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*(?:\/:slug)?$/;
const LOCAL_DEST = /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*(?:\/:slug)?)?$/;
const EXTERNAL_DEST = /^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9/_-]*$/;

export const HTACCESS_LEGACY_HEADER =
  "  # ——— Legacy redirects (generated from data/legacy-redirects.json; edit that file) ———";

const isPattern = (from: string) => from.endsWith("/:slug");

/** Check every rule, refuse duplicates and chains, and put exact paths before patterns. */
export function orderLegacyRedirects(
  records: readonly LegacyRedirect[],
): LegacyRedirect[] {
  const seen = new Set<string>();
  for (const { from, to } of records) {
    if (!SOURCE.test(from)) throw new Error(`Bad legacy redirect source: ${from}`);
    if (!LOCAL_DEST.test(to) && !EXTERNAL_DEST.test(to)) {
      throw new Error(`Bad legacy redirect destination: ${from} → ${to}`);
    }
    if (to.includes(":slug") !== isPattern(from)) {
      throw new Error(`:slug must be on both sides: ${from} → ${to}`);
    }
    if (seen.has(from)) throw new Error(`Duplicate legacy redirect: ${from}`);
    seen.add(from);
  }
  for (const { from, to } of records) {
    if (!isPattern(from) && seen.has(to)) {
      throw new Error(`Redirect chain: ${from} → ${to} is itself redirected`);
    }
  }
  return [
    ...records.filter((r) => !isPattern(r.from)),
    ...records.filter((r) => isPattern(r.from)),
  ];
}

export function readLegacyRedirects(root: string): LegacyRedirect[] {
  const file = path.join(root, "data", "legacy-redirects.json");
  const parsed = JSON.parse(readFileSync(file, "utf8")) as {
    redirects?: LegacyRedirect[];
  };
  if (!Array.isArray(parsed.redirects)) {
    throw new Error(`${file} has no "redirects" list`);
  }
  return orderLegacyRedirects(parsed.redirects);
}

export function buildLegacyNextRedirects(
  records: readonly LegacyRedirect[],
): { source: string; destination: string; permanent: true }[] {
  return orderLegacyRedirects(records).map(({ from, to }) => ({
    source: from,
    destination: to,
    permanent: true,
  }));
}

/** Apache rules for the static export (`trailingSlash: true`, so local targets end in `/`). */
export function buildLegacyHtaccessBlock(
  records: readonly LegacyRedirect[],
): string {
  const lines = [HTACCESS_LEGACY_HEADER];
  for (const { from, to } of orderLegacyRedirects(records)) {
    const source = from.slice(1).replace(/\/:slug$/, "/([^/]+)");
    let dest = to;
    if (!EXTERNAL_DEST.test(to)) {
      dest = to === "/" ? "/" : `${to.replace(/\/:slug$/, "/$1")}/`;
    }
    lines.push(`  RewriteRule ^${source}/?$ ${dest} [L,R=301]`);
  }
  lines.push("");
  return lines.join("\n");
}
