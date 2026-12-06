import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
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

const sanityProjectId = process.env.SANITY_PROJECT_ID?.trim();

const sharedImages = {
  localPatterns: [{ pathname: "/assets/**" }],
  remotePatterns: [
    {
      protocol: "https" as const,
      hostname: "images.unsplash.com",
      pathname: "/**",
    },
    ...(sanityProjectId
      ? [
          {
            protocol: "https" as const,
            hostname: "cdn.sanity.io" as const,
            pathname: `/images/${sanityProjectId}/**`,
          },
        ]
      : []),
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
   * - redirects live in deploy/godaddy/.htaccess (unsupported with `output: "export"`)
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
    {
      source: "/book",
      destination: "https://booking.mangomint.com/892312",
      permanent: true,
    },
    {
      source: "/treatments/nutrient-therapy",
      destination: "/treatments/infusion-therapy",
      permanent: true,
    },
    {
      source: "/treatments/daxxify",
      destination: "/treatments/neuromodulators",
      permanent: true,
    },
    {
      source: "/treatments/rha",
      destination: "/treatments/dermal-fillers",
      permanent: true,
    },
    {
      source: "/case-studies",
      destination: "/library/education",
      permanent: true,
    },
    {
      source: "/case-studies/:slug",
      destination: "/blogs/:slug",
      permanent: true,
    },
    {
      source: "/blog/insulin-resistance-signs-symptoms",
      destination: "/blogs/insulin-resistance-signs-symptoms",
      permanent: true,
    },
    {
      source: "/blogs/could-it-be-insulin-resistance",
      destination: "/blogs/insulin-resistance-signs-symptoms",
      permanent: true,
    },
    {
      source: "/case-studies/could-it-be-insulin-resistance",
      destination: "/blogs/insulin-resistance-signs-symptoms",
      permanent: true,
    },
    {
      source: "/blogs/hormones-through-the-decades",
      destination: "/blogs/hormones-through-the-decades-st-louis-mo",
      permanent: true,
    },
    {
      source: "/blog/hormones-through-the-decades",
      destination: "/blogs/hormones-through-the-decades-st-louis-mo",
      permanent: true,
    },
    {
      source: "/case-studies/hormones-through-the-decades",
      destination: "/blogs/hormones-through-the-decades-st-louis-mo",
      permanent: true,
    },
    {
      source: "/blogs/how-hormones-change-with-age",
      destination: "/blogs/hormones-through-the-decades-st-louis-mo",
      permanent: true,
    },
    {
      source: "/blog/how-hormones-change-with-age",
      destination: "/blogs/hormones-through-the-decades-st-louis-mo",
      permanent: true,
    },
    {
      source: "/blogs/inflammation-your-bodys-built-in-alarm-system",
      destination: "/blogs/understanding-chronic-inflammation",
      permanent: true,
    },
    {
      source: "/blog/hair-loss-on-a-glp-1-explained",
      destination: "/blogs/hair-loss-on-a-glp-1-explained",
      permanent: true,
    },
    {
      source: "/blog/nervous-system-dysregulation-symptoms-causes-healing",
      destination: "/blogs/nervous-system-dysregulation-symptoms-causes-healing",
      permanent: true,
    },
    {
      source: "/blog/the-skinny-on-fiber",
      destination: "/blogs/the-skinny-on-fiber",
      permanent: true,
    },
    {
      source: "/library/table/the-skinny-on-fiber",
      destination: "/blogs/the-skinny-on-fiber",
      permanent: true,
    },
    {
      source: "/blog/all-calories-arent-created-equal",
      destination: "/blogs/all-calories-arent-created-equal",
      permanent: true,
    },
    {
      source: "/blog/not-all-preservatives-are-created-equal",
      destination: "/blogs/not-all-preservatives-are-created-equal",
      permanent: true,
    },
    {
      source: "/blog/winter-blues-seasonal-mood-changes",
      destination: "/blogs/winter-blues-seasonal-mood-changes",
      permanent: true,
    },
    {
      source: "/blog/why-sleep-matters-for-your-health",
      destination: "/blogs/why-sleep-matters-for-your-health",
      permanent: true,
    },
    {
      source: "/blog/your-skin-is-talking",
      destination: "/blogs/your-skin-is-talking",
      permanent: true,
    },
    {
      source: "/blog/what-is-functional-health",
      destination: "/blogs/what-is-functional-health",
      permanent: true,
    },
  ];
}

export default nextConfig;
