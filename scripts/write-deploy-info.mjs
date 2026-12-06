#!/usr/bin/env node
/**
 * Write deploy-info.json for the live GoDaddy site root.
 *
 * Prefer data/cms-snapshot/meta.json (Sanity builds). Fall back to hashing
 * data/insights-entries.json for CONTENT_SOURCE=json.
 *
 * Env:
 *   GITHUB_SHA (required) — approved code commit being deployed
 *   DEPLOY_INFO_OUT (optional) — default ./deploy-info.json
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const sha = (process.env.GITHUB_SHA || "").trim().toLowerCase();
if (!/^[0-9a-f]{40}$/.test(sha)) {
  console.error("GITHUB_SHA must be a 40-char lowercase hex commit SHA");
  process.exit(1);
}

const outPath = path.resolve(
  process.env.DEPLOY_INFO_OUT || path.join(process.cwd(), "deploy-info.json"),
);
const metaPath = path.join(process.cwd(), "data", "cms-snapshot", "meta.json");
const jsonEntriesPath = path.join(
  process.cwd(),
  "data",
  "insights-entries.json",
);

let contentHash;
let postCount;

if (existsSync(metaPath)) {
  const meta = JSON.parse(readFileSync(metaPath, "utf8"));
  if (!meta.contentHash || typeof meta.contentHash !== "string") {
    console.error("data/cms-snapshot/meta.json is missing contentHash");
    process.exit(1);
  }
  contentHash = meta.contentHash;
  postCount = Number(meta.postCount) || 0;
} else if (existsSync(jsonEntriesPath)) {
  const raw = readFileSync(jsonEntriesPath, "utf8");
  contentHash = createHash("sha256").update(raw).digest("hex");
  const parsed = JSON.parse(raw);
  postCount = Array.isArray(parsed) ? parsed.length : 0;
} else {
  console.error(
    "No cms-snapshot meta.json or data/insights-entries.json to hash",
  );
  process.exit(1);
}

const info = {
  commitSha: sha,
  contentHash,
  postCount,
  deployedAt: new Date().toISOString(),
};

writeFileSync(outPath, `${JSON.stringify(info, null, 2)}\n`, "utf8");
console.log(
  `Wrote ${outPath} commitSha=${sha} postCount=${postCount} contentHash=${contentHash.slice(0, 12)}…`,
);
