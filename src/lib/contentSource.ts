export type ContentSource = "json" | "sanity";

/**
 * Where public blog pages load entries from.
 * Local + PR CI may omit the env and default to `json`.
 * Deploy / GoDaddy builds must set it explicitly (`REQUIRE_EXPLICIT_CONTENT_SOURCE=1`).
 */
export function getContentSource(options?: {
  requireExplicit?: boolean;
}): ContentSource {
  const requireExplicit =
    options?.requireExplicit === true ||
    process.env.REQUIRE_EXPLICIT_CONTENT_SOURCE === "1";
  const raw = process.env.CONTENT_SOURCE?.trim().toLowerCase();

  if (raw === "json" || raw === "sanity") {
    return raw;
  }

  if (requireExplicit) {
    throw new Error(
      'CONTENT_SOURCE must be set explicitly to "json" or "sanity" for this build.',
    );
  }

  if (raw && raw.length > 0) {
    throw new Error(
      `Invalid CONTENT_SOURCE="${raw}". Use "json" or "sanity".`,
    );
  }

  return "json";
}

export function isSanityContentSource(): boolean {
  return getContentSource() === "sanity";
}
