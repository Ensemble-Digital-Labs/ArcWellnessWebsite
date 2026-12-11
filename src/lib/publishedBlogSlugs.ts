import { isSanityContentSource } from "@/lib/contentSource";

/**
 * Blog slugs ready to show in JSON mode. Others stay off the feed, sitemap, and article route.
 * `null` = show every blog.
 * Sanity mode ignores this list — published + due (sync filter) is enough.
 */
export const PUBLISHED_BLOG_SLUGS: ReadonlySet<string> | null = new Set([
  "before-you-make-a-new-years-resolution",
  "healthy-aging-beyond-looking-younger",
  "winter-immune-system-what-actually-helps",
  "holiday-stress-is-still-stress",
  "muscle-is-more-than-strength",
  "gratitude-connection-and-longevity",
  "holiday-plate-healthy-holiday-eating",
  "blood-sugar-isnt-just-about-diabetes",
  "insulin-resistance-signs-symptoms",
  "hormones-through-the-decades-st-louis-mo",
  "understanding-chronic-inflammation",
  "is-your-gut-trying-to-tell-you-something",
  "why-youre-tired-even-when-your-labs-are-normal",
  "hair-loss-on-a-glp-1-explained",
  "nervous-system-dysregulation-symptoms-causes-healing",
  "the-skinny-on-fiber",
  "all-calories-arent-created-equal",
  "not-all-preservatives-are-created-equal",
  "winter-blues-seasonal-mood-changes",
  "why-sleep-matters-for-your-health",
  "your-skin-is-talking",
  "what-is-functional-health",
]);

export function isPublishedBlog(slug: string): boolean {
  if (isSanityContentSource()) return true;
  if (PUBLISHED_BLOG_SLUGS === null) return true;
  return PUBLISHED_BLOG_SLUGS.has(slug);
}
