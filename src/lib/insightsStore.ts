import fs from "node:fs";
import path from "node:path";
import type { InsightEntry } from "@/content/pages/insights";
import { getContentSource } from "@/lib/contentSource";
import { CMS_ENTRIES_FILE } from "@/lib/sanity/snapshotPaths";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "insights-entries.json");

function parseEntries(raw: string): InsightEntry[] {
  const parsed = JSON.parse(raw) as InsightEntry[];
  if (!Array.isArray(parsed)) {
    throw new Error("Insight entries file must contain an array");
  }
  return parsed;
}

function readEntriesFile(filePath: string, label: string): InsightEntry[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `Missing ${label}. For CONTENT_SOURCE=sanity run \`npm run content:sync\` first.`,
    );
  }
  return parseEntries(fs.readFileSync(filePath, "utf8"));
}

/**
 * Load blogs and case studies.
 * - `json`: committed `data/insights-entries.json`
 * - `sanity`: build-time snapshot from `npm run content:sync`
 */
export function getInsightEntries(): InsightEntry[] {
  if (getContentSource() === "sanity") {
    return readEntriesFile(CMS_ENTRIES_FILE, "data/cms-snapshot/entries.json");
  }
  return readEntriesFile(
    DATA_FILE,
    "data/insights-entries.json — restore from the repo or run the app once",
  );
}

/** Admin CMS always writes the committed JSON file (JSON workflow). */
export function saveInsightEntries(entries: InsightEntry[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, `${JSON.stringify(entries, null, 2)}\n`, "utf8");
}

export function getInsightEntryById(id: string): InsightEntry | undefined {
  return getInsightEntries().find((entry) => entry.id === id);
}
