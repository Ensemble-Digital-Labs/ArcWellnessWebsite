#!/usr/bin/env node
/**
 * Validate live deploy-info.json and emit GitHub Actions outputs.
 *
 * Usage: node scripts/read-deploy-info.mjs <path>
 * Env: GITHUB_OUTPUT (optional)
 */
import { readFileSync, appendFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/read-deploy-info.mjs <path>");
  process.exit(1);
}

let raw;
try {
  raw = readFileSync(file, "utf8");
} catch {
  console.error(
    `Missing or unreadable ${file}. Run an approved Deploy production first so deploy-info.json exists on the server.`,
  );
  process.exit(1);
}

let info;
try {
  info = JSON.parse(raw);
} catch {
  console.error("deploy-info.json is not valid JSON");
  process.exit(1);
}

const commitSha = String(info.commitSha || "")
  .trim()
  .toLowerCase();
const contentHash = String(info.contentHash || "").trim();
const postCount = Number(info.postCount);

if (!/^[0-9a-f]{40}$/.test(commitSha)) {
  console.error(
    "deploy-info.json commitSha must be a 40-char hex SHA from an approved production deploy",
  );
  process.exit(1);
}
if (!/^[0-9a-f]{64}$/.test(contentHash)) {
  console.error("deploy-info.json contentHash must be a sha256 hex digest");
  process.exit(1);
}

function setOutput(name, value) {
  if (!process.env.GITHUB_OUTPUT) return;
  appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

setOutput("commit_sha", commitSha);
setOutput("content_hash", contentHash);
setOutput("post_count", Number.isFinite(postCount) ? String(postCount) : "0");

console.log(
  `Live deploy-info: commit=${commitSha} posts=${postCount} hash=${contentHash.slice(0, 12)}…`,
);
