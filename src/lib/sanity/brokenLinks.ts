import type { InsightEntry } from "@/content/pages/insights";
import type { CmsRedirectRecord } from "./snapshotPaths";

const BLOG_HREF = /\]\((\/blogs\/([^/?#)]+))\/?\)/g;

export type BrokenBlogLink = {
  fromSlug: string;
  fromTitle: string;
  href: string;
  targetSlug: string;
};

function collectStrings(entry: InsightEntry): string[] {
  const chunks: string[] = [
    entry.excerpt,
    ...entry.body,
    JSON.stringify(entry.article ?? {}),
  ];
  return chunks;
}

/**
 * Warn on internal /blogs/… links that point at missing posts
 * (unless covered by a working CMS redirect).
 */
export function findBrokenBlogLinks(options: {
  entries: readonly InsightEntry[];
  redirects: readonly CmsRedirectRecord[];
}): BrokenBlogLink[] {
  const live = new Set(options.entries.map((entry) => entry.slug));
  const redirectTargets = new Set(
    options.redirects.map((redirect) => redirect.fromSlug),
  );
  const broken: BrokenBlogLink[] = [];

  for (const entry of options.entries) {
    for (const text of collectStrings(entry)) {
      BLOG_HREF.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = BLOG_HREF.exec(text)) !== null) {
        const href = match[1];
        const targetSlug = match[2];
        if (live.has(targetSlug) || redirectTargets.has(targetSlug)) {
          continue;
        }
        broken.push({
          fromSlug: entry.slug,
          fromTitle: entry.title,
          href,
          targetSlug,
        });
      }
    }
  }

  return broken;
}
