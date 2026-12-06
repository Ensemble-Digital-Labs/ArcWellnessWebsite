import type { CmsRedirectRecord } from "./snapshotPaths";

export type RawCmsRedirect = {
  fromSlug: string;
  destinationType: "post" | "path";
  toPath?: string | null;
  toSlug?: string | null;
};

function normalizePath(pathValue: string): string {
  const trimmed = pathValue.trim();
  if (!trimmed.startsWith("/")) {
    throw new Error(`Redirect destination must be a site path: ${pathValue}`);
  }
  if (trimmed.includes("://") || trimmed.includes("\\") || trimmed.includes("\n")) {
    throw new Error(`Unsafe redirect destination: ${pathValue}`);
  }
  // Collapse duplicate slashes except leading
  return trimmed.replace(/\/{2,}/g, "/").replace(/\/$/, "") || "/";
}

function destinationFor(raw: RawCmsRedirect): string {
  if (raw.destinationType === "post") {
    const slug = raw.toSlug?.trim();
    if (!slug) {
      throw new Error(`Redirect ${raw.fromSlug} is missing destination post slug.`);
    }
    return `/blogs/${slug}`;
  }
  if (!raw.toPath) {
    throw new Error(`Redirect ${raw.fromSlug} is missing destination path.`);
  }
  return normalizePath(raw.toPath);
}

/**
 * Resolve CMS redirects for the snapshot:
 * - skip while fromSlug is still a live post
 * - skip missing destinations / loops (warn)
 * - collapse chains to the final destination
 */
export function resolveCmsRedirects(options: {
  redirects: RawCmsRedirect[];
  liveSlugs: ReadonlySet<string>;
  onWarning?: (message: string) => void;
}): CmsRedirectRecord[] {
  const warn = options.onWarning ?? ((message: string) => console.warn(message));
  const byFrom = new Map<string, string>();

  for (const raw of options.redirects) {
    const from = raw.fromSlug.trim();
    if (!from || from.includes("/") || from.includes("*")) {
      warn(`Skipping redirect with invalid fromSlug: ${raw.fromSlug}`);
      continue;
    }
    if (options.liveSlugs.has(from)) {
      // Editor can add redirect before unpublish.
      continue;
    }
    try {
      const to = destinationFor(raw);
      if (to === `/blogs/${from}`) {
        warn(`Skipping self-redirect for /blogs/${from}`);
        continue;
      }
      byFrom.set(from, to);
    } catch (error) {
      warn(
        `Skipping redirect ${from}: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  const resolved: CmsRedirectRecord[] = [];

  for (const [from, initialTo] of byFrom) {
    const seen = new Set<string>([from]);
    let current = initialTo;
    let guard = 0;
    while (guard < 20) {
      guard += 1;
      const match = /^\/blogs\/([^/]+)\/?$/.exec(current);
      if (!match) break;
      const slug = match[1];
      if (seen.has(slug)) {
        warn(`Skipping redirect loop involving /blogs/${from}`);
        current = "";
        break;
      }
      seen.add(slug);
      const next = byFrom.get(slug);
      if (!next) break;
      current = next;
    }
    if (!current) continue;

    const destSlugMatch = /^\/blogs\/([^/]+)\/?$/.exec(current);
    if (destSlugMatch && !options.liveSlugs.has(destSlugMatch[1])) {
      warn(
        `Skipping redirect /blogs/${from} → ${current} (destination post is not live)`,
      );
      continue;
    }
    if (current.startsWith("/blogs/")) {
      // ok
    } else if (!current.startsWith("/")) {
      warn(`Skipping redirect /blogs/${from} with unsafe destination ${current}`);
      continue;
    }

    resolved.push({ fromSlug: from, toPath: current });
  }

  return resolved;
}

/** Escape a path for use in Apache RewriteRule. */
export function escapeApacheRewritePath(value: string): string {
  return value.replace(/([\\^$.*+?()[\]{}|])/g, "\\$1");
}

export function buildHtaccessRedirectBlock(
  redirects: readonly CmsRedirectRecord[],
): string {
  if (redirects.length === 0) return "";
  const lines = [
    "  # ——— CMS blog redirects (generated; do not edit by hand) ———",
  ];
  for (const redirect of redirects) {
    const from = escapeApacheRewritePath(redirect.fromSlug);
    const to = redirect.toPath.endsWith("/")
      ? redirect.toPath
      : `${redirect.toPath}/`;
    // Validate again — only allow safe chars in destination
    if (!/^\/[A-Za-z0-9/_-]*$/.test(to)) {
      throw new Error(`Refusing unsafe htaccess destination: ${to}`);
    }
    lines.push(
      `  RewriteRule ^blogs/${from}/?$ ${to} [L,R=301]`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

export function buildNextRedirects(
  redirects: readonly CmsRedirectRecord[],
): { source: string; destination: string; permanent: true }[] {
  const rules: { source: string; destination: string; permanent: true }[] = [];
  for (const redirect of redirects) {
    const dest = redirect.toPath.endsWith("/")
      ? redirect.toPath
      : `${redirect.toPath}/`;
    if (!/^\/[A-Za-z0-9/_-]*$/.test(dest)) {
      throw new Error(`Refusing unsafe Next redirect destination: ${dest}`);
    }
    rules.push(
      {
        source: `/blogs/${redirect.fromSlug}`,
        destination: dest,
        permanent: true,
      },
      {
        source: `/blogs/${redirect.fromSlug}/`,
        destination: dest,
        permanent: true,
      },
    );
  }
  return rules;
}
