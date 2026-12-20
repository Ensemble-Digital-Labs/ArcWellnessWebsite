#!/usr/bin/env node
/**
 * Build a static Apache-ready export for GoDaddy cPanel.
 *
 * Output:
 *   out/                                      — static site
 *   deploy/godaddy/arcwellness-net-cpanel.zip — extract into public_html/arcwellness.net
 *
 * Admin UI + API routes require a Node runtime (Netlify). They are temporarily
 * moved out of src/app during this build so `output: "export"` can succeed.
 *
 * GTM: Next.js cannot place the noscript iframe immediately after <body>
 * (Search Console requirement). We inject official snippets into every HTML
 * file after the Next export, matching the Netlify edge-function approach.
 */

import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const excludeRoot = path.join(root, ".godaddy-exclude");
const moved = [];

const GTM_ID = (process.env.NEXT_PUBLIC_GTM_ID || "GTM-P5JNDDHR").trim();

/*
 * The snippets carry no HTML comments and no whitespace around them. React
 * hydrates <head> and <body> directly: an extra element is skipped, but the
 * comment and newline text nodes around Google's copy-paste snippet made every
 * exported page fail hydration (React error #418) and re-render on the client.
 * The React layout renders no GTM in this build (NEXT_PUBLIC_STATIC_EXPORT=1).
 */
function gtmHeadSnippet(gtmId) {
  return `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${gtmId}');</script>`;
}

function gtmBodyNoscriptSnippet(gtmId) {
  return `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${gtmId}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`;
}

/** Strip any prior GTM so we can place a single official copy in the right spots. */
function stripExistingGtm(html) {
  return html
    .replace(/<!-- Google Tag Manager -->[\s\S]*?<!-- End Google Tag Manager -->/g, "")
    .replace(
      /<!-- Google Tag Manager \(noscript\) -->[\s\S]*?<!-- End Google Tag Manager \(noscript\) -->/g,
      "",
    )
    .replace(/<script[^>]*id=["']google-tag-manager["'][^>]*>[\s\S]*?<\/script>/gi, "")
    // React layout GTM (no HTML comments / no script id)
    .replace(
      /<script[^>]*>\s*\(function\(w,d,s,l,i\)\{w\[l\]=w\[l\]\|\|\[\];w\[l\]\.push\(\{'gtm\.start':[\s\S]*?googletagmanager\.com\/gtm\.js[\s\S]*?<\/script>/gi,
      "",
    )
    .replace(
      /<noscript>\s*<iframe[^>]*googletagmanager\.com\/ns\.html[^>]*>\s*<\/iframe>\s*<\/noscript>/gi,
      "",
    );
}

/** Rendered by src/app/layout.tsx (CONSENT_DEFAULT_SCRIPT_ID in src/lib/consent.ts). */
const CONSENT_DEFAULT_SCRIPT_RE = /<script id="arc-consent-default">[\s\S]*?<\/script>/;

/**
 * Search Console GTM verification needs:
 * - head snippet as early as possible in <head>
 * - noscript immediately after <body>
 */
function injectOfficialGtm(html, gtmId) {
  if (!gtmId) return html;
  let next = stripExistingGtm(html);
  const { head, body } = {
    head: gtmHeadSnippet(gtmId),
    body: gtmBodyNoscriptSnippet(gtmId),
  };

  // Consent Mode default (src/lib/consent.ts) must run before GTM: put GTM right after it.
  const consentDefault = CONSENT_DEFAULT_SCRIPT_RE.exec(next);
  const withHead = consentDefault
    ? next.slice(0, consentDefault.index + consentDefault[0].length) +
      head +
      next.slice(consentDefault.index + consentDefault[0].length)
    : next.replace(/<head([^>]*)>/i, `<head$1>${head}`);
  if (withHead === next) {
    throw new Error("Could not find <head> to inject GTM");
  }
  next = withHead;

  const withBody = next.replace(/<body([^>]*)>/i, `<body$1>${body}`);
  if (withBody === next) {
    throw new Error("Could not find <body> to inject GTM noscript");
  }
  return withBody;
}

function walkHtmlFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkHtmlFiles(full, out);
    else if (name.endsWith(".html")) out.push(full);
  }
  return out;
}

function injectGtmIntoOutDir(outDir, gtmId) {
  const files = walkHtmlFiles(outDir);
  let count = 0;
  for (const file of files) {
    const raw = readFileSync(file, "utf8");
    if (!raw.includes("<body")) continue;
    const updated = injectOfficialGtm(raw, gtmId);
    writeFileSync(file, updated);
    count += 1;
  }
  console.log(`Injected official GTM (${gtmId}) into ${count} HTML files`);

  const home = path.join(outDir, "index.html");
  if (existsSync(home)) {
    const html = readFileSync(home, "utf8");
    // GTM sits right after the Consent Mode default, inside <head>.
    const headEnd = html.indexOf("</head>");
    const consentAt = html.search(CONSENT_DEFAULT_SCRIPT_RE);
    const okHead =
      consentAt !== -1 &&
      consentAt < headEnd &&
      /<script id="arc-consent-default">[\s\S]*?<\/script><script>\(function\(w,d,s,l,i\)\{w\[l\]=w\[l\]\|\|\[\];w\[l\]\.push\(\{'gtm\.start'/.test(
        html,
      );
    const okBody =
      /<body[^>]*><noscript><iframe src="https:\/\/www\.googletagmanager\.com\/ns\.html\?id=GTM-/.test(
        html,
      );
    const gtmCount = (html.match(/googletagmanager\.com\/gtm\.js/g) || []).length;
    if (gtmCount !== 1) {
      throw new Error(`Expected exactly one GTM bootstrap on the homepage, found ${gtmCount}`);
    }
    if (!okHead || !okBody) {
      throw new Error(
        `GTM Search Console placement check failed (head=${okHead}, body=${okBody})`,
      );
    }
    console.log("Verified homepage GTM placement for Search Console");
  }
}

function moveAside(relPath) {
  const from = path.join(root, relPath);
  if (!existsSync(from)) return;
  const to = path.join(excludeRoot, path.basename(relPath));
  mkdirSync(excludeRoot, { recursive: true });
  if (existsSync(to)) rmSync(to, { recursive: true, force: true });
  renameSync(from, to);
  moved.push({ from, to });
  console.log(`Moved aside for static export: ${relPath}`);
}

function restoreMoved() {
  for (const { from, to } of moved.reverse()) {
    if (!existsSync(to)) continue;
    if (existsSync(from)) rmSync(from, { recursive: true, force: true });
    mkdirSync(path.dirname(from), { recursive: true });
    renameSync(to, from);
    console.log(`Restored: ${path.relative(root, from)}`);
  }
  if (existsSync(excludeRoot)) {
    try {
      rmSync(excludeRoot, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
}

function run(cmd, args, env = {}) {
  const result = spawnSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...env },
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")} failed with code ${result.status}`);
  }
}

function requireExplicitContentSource() {
  const source = (process.env.CONTENT_SOURCE || "").trim().toLowerCase();
  if (source !== "json" && source !== "sanity") {
    throw new Error(
      'CONTENT_SOURCE must be set explicitly to "json" or "sanity" for GoDaddy builds.',
    );
  }
  return source;
}

function injectCmsRedirectsIntoHtaccess(htaccessPath) {
  const redirectsFile = path.join(root, "data/cms-snapshot/redirects.json");
  if (!existsSync(redirectsFile)) return;
  const redirects = JSON.parse(readFileSync(redirectsFile, "utf8"));
  if (!Array.isArray(redirects) || redirects.length === 0) return;

  const lines = [
    "  # ——— CMS blog redirects (generated; do not edit by hand) ———",
  ];
  for (const redirect of redirects) {
    const fromSlug = String(redirect.fromSlug || "");
    const toPath = String(redirect.toPath || "");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fromSlug)) {
      throw new Error(`Unsafe CMS redirect fromSlug: ${fromSlug}`);
    }
    const dest = toPath.endsWith("/") ? toPath : `${toPath}/`;
    if (!/^\/[A-Za-z0-9/_-]*$/.test(dest)) {
      throw new Error(`Unsafe CMS redirect destination: ${dest}`);
    }
    lines.push(`  RewriteRule ^blogs/${fromSlug}/?$ ${dest} [L,R=301]`);
  }
  lines.push("");

  let htaccess = readFileSync(htaccessPath, "utf8");
  const marker = "  # ——— Trailing slash for exported folders";
  if (!htaccess.includes(marker)) {
    throw new Error("Could not find htaccess insertion point for CMS redirects");
  }
  if (htaccess.includes("CMS blog redirects (generated")) {
    return;
  }
  htaccess = htaccess.replace(marker, `${lines.join("\n")}${marker}`);
  writeFileSync(htaccessPath, htaccess);
  console.log(`Injected ${redirects.length} CMS redirects into .htaccess`);
}

try {
  console.log("=== GoDaddy static export ===");
  requireExplicitContentSource();
  run("npm", ["run", "content:sync"], {
    REQUIRE_EXPLICIT_CONTENT_SOURCE: "1",
  });

  moveAside("src/app/admin");
  moveAside("src/app/api");
  moveAside("src/app/preview");

  const outDir = path.join(root, "out");
  if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });

  // Use webpack: Next 16 defaults to Turbopack, which breaks next/font/google in CI.
  // Skip package.json `build` (already synced above) — call next directly.
  run("npx", ["next", "build", "--webpack"], {
    GODADDY_STATIC: "1",
    NEXT_PUBLIC_STATIC_EXPORT: "1",
    NEXT_PUBLIC_SITE_URL: "https://arcwellness.net",
    NEXT_PUBLIC_GTM_ID: GTM_ID,
    NODE_ENV: "production",
    REQUIRE_EXPLICIT_CONTENT_SOURCE: "1",
  });

  injectGtmIntoOutDir(outDir, GTM_ID);

  const htaccessSrc = path.join(root, "deploy/godaddy/.htaccess");
  const htaccessDest = path.join(outDir, ".htaccess");
  if (!existsSync(htaccessSrc)) {
    throw new Error("Missing deploy/godaddy/.htaccess");
  }
  copyFileSync(htaccessSrc, htaccessDest);
  run("npx", ["tsx", "scripts/inject-legacy-redirects.mts", htaccessDest]);
  injectCmsRedirectsIntoHtaccess(htaccessDest);

  writeFileSync(
    path.join(outDir, "DEPLOY.txt"),
    [
      "Arc Wellness — GoDaddy cPanel deploy",
      "====================================",
      "",
      "1. In cPanel File Manager, open: public_html/arcwellness.net",
      "2. Upload this zip (or extract locally and upload all files).",
      "3. Extract so that index.html and .htaccess sit DIRECTLY in",
      "   public_html/arcwellness.net/  (not inside a nested out/ folder).",
      "4. Confirm DNS: arcwellness.net (and www) point at this hosting.",
      "5. In cPanel → Domains / Addon Domains, document root should be",
      "   public_html/arcwellness.net",
      "6. Enable SSL (AutoSSL / Let's Encrypt) for arcwellness.net + www.",
      "",
      "Canonical URL: https://arcwellness.net",
      "  (.htaccess redirects http + www → https://arcwellness.net)",
      "",
      `GTM: official snippets for ${GTM_ID} are injected first-in-<head>`,
      "  and immediately after <body> (Search Console verification).",
      "  Verifying account must have Publish/Admin on that GTM container.",
      "",
      "NOTE: /admin, /api/admin, and /preview are NOT included. Those need",
      "Node hosting (e.g. the existing Netlify deploy). Blog content in this",
      "build is frozen from CONTENT_SOURCE at build time (json or sanity snapshot).",
      "",
    ].join("\n"),
  );

  // Free disk before zipping — `.next` is large and not needed in the artifact.
  const nextDir = path.join(root, ".next");
  if (existsSync(nextDir)) {
    console.log("Removing .next to free disk space before zip…");
    rmSync(nextDir, { recursive: true, force: true });
  }

  const zipPath = path.join(root, "deploy/godaddy/arcwellness-net-cpanel.zip");
  console.log("Creating zip…");
  rmSync(zipPath, { force: true });
  const zipCreate = spawnSync(
    "zip",
    ["-r", "-9", "-q", zipPath, ".", "-x", "*.DS_Store"],
    { cwd: outDir, stdio: "inherit" },
  );
  if (zipCreate.status !== 0) {
    throw new Error("zip failed — is the zip CLI installed?");
  }

  console.log("");
  console.log("Done.");
  console.log(`  Static files: ${outDir}`);
  console.log(`  Upload zip:   ${zipPath}`);
  console.log("  Extract into: public_html/arcwellness.net");
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  restoreMoved();
}
