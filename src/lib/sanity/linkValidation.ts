const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Site paths, https, mailto, and tel only. */
export function isAllowedLinkHref(href: string): boolean {
  const value = href.trim();
  if (!value) return false;
  if (value.startsWith("/")) {
    if (value.startsWith("//")) return false;
    return true;
  }
  if (value.startsWith("mailto:") || value.startsWith("tel:")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export function isValidBlogSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug.trim());
}

export { SLUG_PATTERN };
