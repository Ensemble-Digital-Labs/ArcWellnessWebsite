import {
  flattenInsightArticle,
  type InsightEntry,
} from "@/content/pages/insights";
import { insightEntryToSanityPost } from "./insightToSanity";
import { sanityPostToInsightEntry } from "./postToInsightEntry";

const IMAGE_KEYS = new Set(["imageSrc", "src", "schemaImage"]);

function stripImageUrls(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripImageUrls);
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  const result: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    if (IMAGE_KEYS.has(key) && typeof nested === "string") {
      result[key] = "<image>";
      continue;
    }
    result[key] = stripImageUrls(nested);
  }
  return result;
}

/** Normalize an entry the way the Sanity converter will emit it. */
export function normalizeInsightEntryForSanityCompare(
  entry: InsightEntry,
): InsightEntry {
  if (!entry.article) {
    throw new Error(`Entry ${entry.id} has no article.`);
  }
  return {
    ...entry,
    body: flattenInsightArticle(entry.article),
  };
}

export type RoundTripDiff = {
  id: string;
  slug: string;
  path: string;
  expected: unknown;
  actual: unknown;
};

function diffPaths(
  expected: unknown,
  actual: unknown,
  path: string,
  out: { path: string; expected: unknown; actual: unknown }[],
): void {
  if (Object.is(expected, actual)) return;

  if (Array.isArray(expected) && Array.isArray(actual)) {
    if (expected.length !== actual.length) {
      out.push({ path, expected, actual });
      return;
    }
    for (let i = 0; i < expected.length; i += 1) {
      diffPaths(expected[i], actual[i], `${path}[${i}]`, out);
    }
    return;
  }

  if (
    expected &&
    actual &&
    typeof expected === "object" &&
    typeof actual === "object" &&
    !Array.isArray(expected) &&
    !Array.isArray(actual)
  ) {
    const expectedKeys = Object.keys(expected as object).sort();
    const actualKeys = Object.keys(actual as object).sort();
    if (JSON.stringify(expectedKeys) !== JSON.stringify(actualKeys)) {
      out.push({ path, expected, actual });
      return;
    }
    for (const key of expectedKeys) {
      diffPaths(
        (expected as Record<string, unknown>)[key],
        (actual as Record<string, unknown>)[key],
        path ? `${path}.${key}` : key,
        out,
      );
    }
    return;
  }

  out.push({ path, expected, actual });
}

/**
 * JSON → Sanity shape → InsightEntry. Compares all fields except image URLs.
 * `body` is compared against `flattenInsightArticle` (legacy bodies may differ).
 */
export function roundTripInsightEntry(entry: InsightEntry): {
  ok: boolean;
  actual: InsightEntry;
  diffs: RoundTripDiff[];
} {
  const expected = normalizeInsightEntryForSanityCompare(entry);
  const sanityDoc = insightEntryToSanityPost(entry);
  const actual = sanityPostToInsightEntry(sanityDoc);
  const rawDiffs: { path: string; expected: unknown; actual: unknown }[] = [];
  diffPaths(stripImageUrls(expected), stripImageUrls(actual), "", rawDiffs);
  const diffs = rawDiffs.map((diff) => ({
    id: entry.id,
    slug: entry.slug,
    ...diff,
  }));

  return { ok: diffs.length === 0, actual, diffs };
}
