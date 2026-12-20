import type { MetadataRoute } from "next";
import { LIBRARY_BOOKLETS, libraryBookletHref } from "@/content/library/desk";
import {
  LIBRARY_TABLE_BOOKLETS,
  libraryTableBookletHref,
} from "@/content/library/table";
import { getAllConditionSlugs } from "@/content/pages/conditions/registry";
import { insightHref } from "@/content/pages/insights";
import { getAllTreatmentSlugs } from "@/content/pages/treatments";
import { getInsightEntries } from "@/lib/insightsStore";
import { isPublishedBlog } from "@/lib/publishedBlogSlugs";
import { displayDateToIso } from "@/lib/sanity/dates";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  "https://arcwellness.net";

/**
 * The GoDaddy export uses `trailingSlash: true`, so `/about` answers with a 301 to
 * `/about/`. List the final URL so search engines don't crawl a redirect for every page.
 */
const TRAILING_SLASH = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";

/** Required for `output: "export"` (GoDaddy static build). */
export const dynamic = "force-static";

function pageUrl(pathname: string): string {
  if (pathname === "/") return `${SITE_URL}/`;
  return `${SITE_URL}${pathname}${TRAILING_SLASH ? "/" : ""}`;
}

/** A post's publish date. Other pages leave lastmod out rather than claim "changed today" on every build. */
function publishedDate(display: string): string | undefined {
  try {
    return displayDateToIso(display);
  } catch {
    return undefined;
  }
}

/**
 * Public marketing routes for search engines. Leaves out admin, dev demos and the
 * noindex pages (privacy, terms): a sitemap should only list pages meant for the index.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: pageUrl("/"), changeFrequency: "weekly", priority: 1 },
    { url: pageUrl("/about"), changeFrequency: "monthly", priority: 0.8 },
    { url: pageUrl("/treatments"), changeFrequency: "weekly", priority: 0.9 },
    { url: pageUrl("/aesthetics"), changeFrequency: "monthly", priority: 0.8 },
    { url: pageUrl("/programs"), changeFrequency: "monthly", priority: 0.8 },
    { url: pageUrl("/financing"), changeFrequency: "monthly", priority: 0.7 },
    { url: pageUrl("/contact"), changeFrequency: "monthly", priority: 0.8 },
    { url: pageUrl("/blogs"), changeFrequency: "weekly", priority: 0.7 },
    { url: pageUrl("/library"), changeFrequency: "monthly", priority: 0.7 },
    { url: pageUrl("/library/desk"), changeFrequency: "monthly", priority: 0.75 },
    { url: pageUrl("/library/education"), changeFrequency: "weekly", priority: 0.7 },
    { url: pageUrl("/library/table"), changeFrequency: "monthly", priority: 0.75 },
  ];

  const treatmentRoutes: MetadataRoute.Sitemap = getAllTreatmentSlugs().map(
    (slug) => ({
      url: pageUrl(`/treatments/${slug}`),
      changeFrequency: "monthly" as const,
      priority: slug === "overview" ? 0.85 : 0.75,
    }),
  );

  const conditionRoutes: MetadataRoute.Sitemap = getAllConditionSlugs().map(
    (slug) => ({
      url: pageUrl(`/conditions/${slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }),
  );

  const insightRoutes: MetadataRoute.Sitemap = getInsightEntries()
    .filter((entry) => entry.kind !== "blog" || isPublishedBlog(entry.slug))
    .map((entry) => ({
      url: pageUrl(insightHref(entry)),
      changeFrequency: "monthly" as const,
      priority: 0.6,
      lastModified: publishedDate(entry.publishedAt),
    }));

  const libraryRoutes: MetadataRoute.Sitemap = [
    ...LIBRARY_BOOKLETS.map((booklet) => ({
      url: pageUrl(libraryBookletHref(booklet.slug)),
      changeFrequency: "monthly" as const,
      priority: 0.62,
    })),
    ...LIBRARY_TABLE_BOOKLETS.map((booklet) => ({
      url: pageUrl(libraryTableBookletHref(booklet.slug)),
      changeFrequency: "monthly" as const,
      priority: 0.62,
    })),
  ];

  return [
    ...staticRoutes,
    ...libraryRoutes,
    ...treatmentRoutes,
    ...conditionRoutes,
    ...insightRoutes,
  ];
}
