import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  buildLegacyNextRedirects,
  readLegacyRedirects,
} from "./src/lib/legacyRedirects";
import { buildNextRedirects } from "./src/lib/sanity/redirects";
import type { CmsRedirectRecord } from "./src/lib/sanity/snapshotPaths";

/** Pin Turbopack to this app (not `C:\Users\...\package-lock.json` one level up). */
const appRoot = path.resolve(__dirname);

/** iPhone / LAN dev — Next.js blocks `/_next/*` unless the host IP is allowlisted. */
function getDevLanOrigins(): string[] {
  const hosts = new Set<string>(["localhost", "127.0.0.1"]);
  try {
    for (const ifaces of Object.values(os.networkInterfaces())) {
      if (!ifaces) continue;
      for (const iface of ifaces) {
        if (iface.family === "IPv4" && !iface.internal) {
          hosts.add(iface.address);
        }
      }
    }
  } catch {
    // Some sandboxes / CI runners block os.networkInterfaces(); localhost is enough for builds.
  }
  return [...hosts];
}

/** GoDaddy/cPanel shared hosting — static HTML export (no Node runtime). */
const isGodaddyStatic = process.env.GODADDY_STATIC === "1";

const sharedImages = {
  localPatterns: [{ pathname: "/assets/**" }],
  remotePatterns: [
    {
      protocol: "https" as const,
      hostname: "images.unsplash.com",
      pathname: "/**",
    },
    // Draft preview loads images from Sanity CDN (always allow; project id is in the path).
    {
      protocol: "https" as const,
      hostname: "cdn.sanity.io" as const,
      pathname: "/images/**",
    },
  ],
};

function loadCmsRedirects(): CmsRedirectRecord[] {
  const file = path.join(appRoot, "data", "cms-snapshot", "redirects.json");
  if (!existsSync(file)) return [];
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as CmsRedirectRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  allowedDevOrigins: getDevLanOrigins(),
  turbopack: {
    root: appRoot,
  },
  /** Keep heavy native / 3D deps out of the Netlify server handler zip. */
  serverExternalPackages: ["three", "gsap", "sharp", "exceljs", "pdfjs-dist"],
  /**
   * Admin API routes read `data/*.json` and write uploads under `public/assets/insights/uploads`.
   * Without excludes, `fs` + `path.join(process.cwd(), "public", ...)` traces all of `public/assets`
   * (~hundreds of MB) into `___netlify-server-handler` and deploy fails.
   */
  outputFileTracingExcludes: {
    "/*": [
      "public/assets/**",
      "public/assets/videos/**",
      "scripts/**",
      "documents/**",
      "design/**",
      ".cursor/**",
      "extraction tool/**",
      "learning/**",
      "local-envdev/**",
      "*.xlsx",
      "*.xls",
    ],
    "/api/admin/**": ["scripts/**", "*.xlsx", "*.xls"],
  },
  outputFileTracingIncludes: {
    "/api/admin/**": ["data/**"],
    "/admin/**": ["data/**"],
    "/blogs/**": ["data/**", "data/cms-snapshot/**"],
    "/library/**": ["data/**", "data/cms-snapshot/**"],
    "/preview": ["data/cms-snapshot/**"],
  },
  /**
   * Static export for Apache/cPanel:
   * - `trailingSlash` so /about/ maps to about/index.html (GoDaddy-friendly)
   * - `images.unoptimized` — no `/_next/image` optimizer on shared hosting
   * - redirects are written into the exported .htaccess (unsupported with `output: "export"`)
   */
  ...(isGodaddyStatic
    ? {
        output: "export" as const,
        trailingSlash: true,
        images: {
          unoptimized: true,
          ...sharedImages,
        },
      }
    : {
        images: {
          formats: ["image/webp" as const],
          /**
           * Next 16 defaults to `qualities: [75]` only — any other `quality={…}` on
           * `<Image>` is clamped to 75. Allow sharper encodes for heroes / full-bleed.
           * AVIF omitted: at equivalent quality it often looks softer/painterly on photos.
           */
          qualities: [60, 72, 75, 82, 88, 92, 95, 100],
          /** Cache optimized variants at the CDN (Netlify image transform). */
          minimumCacheTTL: 60 * 60 * 24 * 365,
          ...sharedImages,
        },
      }),
};

if (!isGodaddyStatic) {
  nextConfig.headers = async () => [
    {
      source: "/assets/:path*",
      headers: [{ key: "Accept-Ranges", value: "bytes" }],
    },
  ];
  nextConfig.redirects = async () => [
    ...buildNextRedirects(loadCmsRedirects()),
    // Old URLs: one list for both hosts (data/legacy-redirects.json).
    ...buildLegacyNextRedirects(readLegacyRedirects(appRoot)),
  ];
}

export default nextConfig;
