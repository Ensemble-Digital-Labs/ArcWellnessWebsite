import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { InsightEntry } from "../src/content/pages/insights";
import { roundTripInsightEntry } from "../src/lib/sanity/roundTrip";

const dataPath = resolve(process.cwd(), "data/insights-entries.json");
const entries = JSON.parse(readFileSync(dataPath, "utf8")) as InsightEntry[];

if (entries.length !== 22) {
  console.error(`Expected 22 entries, found ${entries.length}`);
  process.exit(1);
}

let failed = 0;
for (const entry of entries) {
  const result = roundTripInsightEntry(entry);
  if (!result.ok) {
    failed += 1;
    console.error(`FAIL ${entry.slug}`);
    for (const diff of result.diffs.slice(0, 8)) {
      console.error(
        `  ${diff.path}\n    expected: ${JSON.stringify(diff.expected)?.slice(0, 160)}\n    actual:   ${JSON.stringify(diff.actual)?.slice(0, 160)}`,
      );
    }
  } else {
    console.log(`ok ${entry.slug}`);
  }
}

console.log("");
console.log(
  "Known unavoidable difference vs committed JSON: `body` is always re-derived with flattenInsightArticle(article). Legacy body text may omit markers or lag the typed article.",
);
console.log("Image URLs are ignored in this comparison (asset CDN vs local paths).");

if (failed > 0) {
  console.error(`\nRound-trip failed for ${failed} / ${entries.length} entries`);
  process.exit(1);
}

console.log(`\nRound-trip passed for all ${entries.length} entries`);
