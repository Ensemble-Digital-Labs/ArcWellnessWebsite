import { createHash } from "node:crypto";
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import path from "node:path";
import { createClient } from "@sanity/client";
import type { InsightEntry } from "../src/content/pages/insights";
import {
  buildSanityImageCdnUrl,
  cmsImagePublicPath,
  parseSanityImageAssetId,
} from "../src/lib/sanity/assetUrl";
import { findBrokenBlogLinks } from "../src/lib/sanity/brokenLinks";
import {
  isPublishedOnOrBeforeChicagoToday,
  shouldIncludeFuturePosts,
} from "../src/lib/sanity/chicagoDate";
import { getContentSource } from "../src/lib/contentSource";
import { sanityPostToInsightEntry } from "../src/lib/sanity/postToInsightEntry";
import {
  resolveCmsRedirects,
  type RawCmsRedirect,
} from "../src/lib/sanity/redirects";
import {
  CMS_ENTRIES_FILE,
  CMS_IMAGES_DIR,
  CMS_META_FILE,
  CMS_REDIRECTS_FILE,
  CMS_SNAPSHOT_DIR,
  type CmsSnapshotMeta,
} from "../src/lib/sanity/snapshotPaths";
import type { SanityFigure, SanityPostDoc } from "../src/lib/sanity/types";

const API_VERSION = "2025-01-01";
const MAX_IMAGE_WIDTH = 1600;

const POST_QUERY = `*[_type == "post" && !(_id in path("drafts.**"))] | order(publishedAt desc) {
  _id,
  _type,
  kind,
  title,
  titleLines,
  slug,
  excerpt,
  publishedAt,
  mainImage{ alt, asset->{ _id }, asset },
  closingLine,
  authorCredit,
  overview,
  overviewImage{ alt, asset->{ _id }, asset },
  overviewCallout,
  sections[]{
    ...,
    image{ alt, asset->{ _id }, asset },
    images[]{ alt, asset->{ _id }, asset }
  },
  perspectiveTitle,
  perspectiveBody,
  perspectiveCta,
  faqTitle,
  faqItems,
  disclaimer,
  primaryCtaLabel,
  seoTitle,
  seoDescription,
  schemaHeadline,
  schemaDescription,
  schemaImage{ alt, asset->{ _id }, asset },
  focusKeyword,
  secondaryKeywords,
  medicalSpecialty,
  medicalCondition,
  schemaAbout,
  authorName,
  authorUrl
}`;

const REDIRECT_QUERY = `*[_type == "redirect" && !(_id in path("drafts.**"))]{
  fromSlug,
  destinationType,
  toPath,
  "toSlug": toPost->slug.current
}`;

function loadDotEnv() {
  for (const file of [".env.local", ".env"]) {
    const full = path.join(process.cwd(), file);
    if (!existsSync(full)) continue;
    for (const line of readFileSync(full, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
  }
}

function requireConfig(): { projectId: string; dataset: string; minPosts: number } {
  const projectId = process.env.SANITY_PROJECT_ID?.trim();
  const dataset = process.env.SANITY_DATASET?.trim();
  if (!projectId) {
    throw new Error("Missing SANITY_PROJECT_ID for CONTENT_SOURCE=sanity");
  }
  if (!dataset) {
    throw new Error("Missing SANITY_DATASET for CONTENT_SOURCE=sanity");
  }
  const minRaw = process.env.CMS_MIN_POSTS?.trim() || "15";
  const minPosts = Number(minRaw);
  if (!Number.isFinite(minPosts) || minPosts < 1) {
    throw new Error(`Invalid CMS_MIN_POSTS="${minRaw}"`);
  }
  return { projectId, dataset, minPosts };
}

function assetIdFromFigure(figure: SanityFigure | undefined, context: string): string {
  if (!figure) {
    throw new Error(`${context}: image is required`);
  }
  const ref =
    figure.asset?._ref ||
    (figure as { asset?: { _id?: string } }).asset?._id ||
    (figure as { asset?: { _ref?: string } }).asset?._ref;
  // Expanded asset->{ _id }
  const expanded = (figure as { asset?: { _id?: string; _ref?: string } }).asset;
  const id = expanded?._ref || expanded?._id || ref;
  if (!id || typeof id !== "string") {
    throw new Error(`${context}: image asset is missing`);
  }
  if (!figure.alt?.trim()) {
    throw new Error(`${context}: image alt text is required`);
  }
  return id.startsWith("image-") ? id : id;
}

function normalizeFigureAsset(figure: SanityFigure): SanityFigure {
  const asset = figure.asset as { _ref?: string; _id?: string; _type?: string } | undefined;
  const id = asset?._ref || asset?._id;
  if (!id) return figure;
  return {
    ...figure,
    asset: { _type: "reference", _ref: id.startsWith("image-") ? id : id },
  };
}

function collectAssetIds(doc: SanityPostDoc): string[] {
  const ids: string[] = [];
  const visit = (figure: SanityFigure | undefined, context: string) => {
    if (!figure) return;
    ids.push(assetIdFromFigure(normalizeFigureAsset(figure), context));
  };
  visit(doc.mainImage, `${doc._id}.mainImage`);
  visit(doc.overviewImage, `${doc._id}.overviewImage`);
  visit(doc.schemaImage, `${doc._id}.schemaImage`);
  for (const [index, section] of doc.sections.entries()) {
    visit(section.image, `${doc._id}.sections[${index}].image`);
    for (const [imageIndex, image] of (section.images ?? []).entries()) {
      visit(image, `${doc._id}.sections[${index}].images[${imageIndex}]`);
    }
  }
  return ids;
}

async function downloadImage(
  url: string,
  destPath: string,
  context: string,
): Promise<void> {
  mkdirSync(path.dirname(destPath), { recursive: true });
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(
      `${context}: image download failed (${response.status}) ${url}`,
    );
  }
  await pipeline(
    Readable.fromWeb(response.body as import("stream/web").ReadableStream),
    createWriteStream(destPath),
  );
}

async function syncSanity() {
  const { projectId, dataset, minPosts } = requireConfig();
  const includeFuture = shouldIncludeFuturePosts();

  console.log(
    `content:sync sanity project=${projectId} dataset=${dataset} includeFuture=${includeFuture} minPosts=${minPosts}`,
  );

  const client = createClient({
    projectId,
    dataset,
    apiVersion: API_VERSION,
    useCdn: false,
    perspective: "published",
  });

  let posts: SanityPostDoc[];
  let rawRedirects: RawCmsRedirect[];
  try {
    [posts, rawRedirects] = await Promise.all([
      client.fetch<SanityPostDoc[]>(POST_QUERY),
      client.fetch<RawCmsRedirect[]>(REDIRECT_QUERY),
    ]);
  } catch (error) {
    throw new Error(
      `Sanity fetch failed: ${error instanceof Error ? error.message : error}`,
    );
  }

  if (!Array.isArray(posts)) {
    throw new Error("Sanity posts response was not an array");
  }

  // Normalize asset shapes from GROQ expansions
  posts = posts.map((post) => ({
    ...post,
    mainImage: post.mainImage ? normalizeFigureAsset(post.mainImage) : post.mainImage,
    overviewImage: post.overviewImage
      ? normalizeFigureAsset(post.overviewImage)
      : post.overviewImage,
    schemaImage: post.schemaImage
      ? normalizeFigureAsset(post.schemaImage)
      : post.schemaImage,
    sections: post.sections.map((section) => ({
      ...section,
      image: section.image ? normalizeFigureAsset(section.image) : section.image,
      images: section.images?.map((image) => normalizeFigureAsset(image)),
    })),
  }));

  const assetIds = [...new Set(posts.flatMap((post) => collectAssetIds(post)))];
  const assetLocalPath = new Map<string, string>();

  if (existsSync(CMS_IMAGES_DIR)) {
    rmSync(CMS_IMAGES_DIR, { recursive: true, force: true });
  }
  mkdirSync(CMS_IMAGES_DIR, { recursive: true });

  for (const assetId of assetIds) {
    const parsed = parseSanityImageAssetId(assetId);
    const width = Math.min(MAX_IMAGE_WIDTH, parsed.width);
    const publicPath = cmsImagePublicPath(assetId, width);
    const absolute = path.join(process.cwd(), "public", publicPath.replace(/^\//, ""));
    const url = buildSanityImageCdnUrl({
      projectId,
      dataset,
      assetId,
      maxWidth: MAX_IMAGE_WIDTH,
    });
    await downloadImage(url, absolute, assetId);
    assetLocalPath.set(assetId, publicPath);
    console.log(`  image ${publicPath}`);
  }

  const resolveImageUrl = (figure: SanityFigure) => {
    const id = assetIdFromFigure(figure, "image");
    const local = assetLocalPath.get(id);
    if (!local) {
      throw new Error(`No local image for asset ${id}`);
    }
    return local;
  };

  const entries: InsightEntry[] = [];
  for (const post of posts) {
    try {
      if (!post.slug?.current) {
        throw new Error("slug.current is required");
      }
      if (!post.kind || (post.kind !== "blog" && post.kind !== "case-study")) {
        throw new Error("kind must be blog or case-study");
      }
      const entry = sanityPostToInsightEntry(post, { resolveImageUrl });
      entries.push(entry);
    } catch (error) {
      throw new Error(
        `Invalid Sanity post ${post._id}: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  const filtered = includeFuture
    ? entries
    : entries.filter((entry) => {
        try {
          return isPublishedOnOrBeforeChicagoToday(entry.publishedAt);
        } catch (error) {
          throw new Error(
            `Post ${entry.id} publishedAt invalid: ${error instanceof Error ? error.message : error}`,
          );
        }
      });

  const slugs = filtered.map((entry) => entry.slug);
  const dupes = slugs.filter((slug, index) => slugs.indexOf(slug) !== index);
  if (dupes.length) {
    throw new Error(`Duplicate slugs in Sanity snapshot: ${[...new Set(dupes)].join(", ")}`);
  }

  if (filtered.length < minPosts) {
    throw new Error(
      `Sanity sync produced ${filtered.length} posts; CMS_MIN_POSTS=${minPosts}. Refusing to continue.`,
    );
  }

  const liveSlugs = new Set(filtered.map((entry) => entry.slug));
  const redirects = resolveCmsRedirects({
    redirects: rawRedirects ?? [],
    liveSlugs,
    onWarning: (message) => console.warn(`  warn: ${message}`),
  });

  const broken = findBrokenBlogLinks({ entries: filtered, redirects });
  for (const link of broken) {
    console.warn(
      `  warn: broken blog link in “${link.fromTitle}” (${link.fromSlug}): ${link.href}`,
    );
  }

  mkdirSync(CMS_SNAPSHOT_DIR, { recursive: true });
  const entriesJson = `${JSON.stringify(filtered, null, 2)}\n`;
  const redirectsJson = `${JSON.stringify(redirects, null, 2)}\n`;
  writeFileSync(CMS_ENTRIES_FILE, entriesJson, "utf8");
  writeFileSync(CMS_REDIRECTS_FILE, redirectsJson, "utf8");

  const contentHash = createHash("sha256")
    .update(entriesJson)
    .update(redirectsJson)
    .digest("hex");

  const meta: CmsSnapshotMeta = {
    source: "sanity",
    projectId,
    dataset,
    fetchedAt: new Date().toISOString(),
    postCount: filtered.length,
    redirectCount: redirects.length,
    contentHash,
  };
  writeFileSync(CMS_META_FILE, `${JSON.stringify(meta, null, 2)}\n`, "utf8");

  if (process.env.GITHUB_STEP_SUMMARY) {
    const lines = [
      "## Content sync",
      `- Source: sanity (${dataset})`,
      `- Posts: ${filtered.length}`,
      `- Redirects: ${redirects.length}`,
      `- Broken blog links: ${broken.length}`,
      "",
    ];
    for (const link of broken.slice(0, 50)) {
      lines.push(`- \`${link.fromSlug}\` → \`${link.href}\``);
    }
    writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`, {
      flag: "a",
    });
  }

  console.log(
    `content:sync wrote ${filtered.length} posts, ${redirects.length} redirects → data/cms-snapshot/`,
  );
}

function syncJson() {
  const committed = path.join(process.cwd(), "data", "insights-entries.json");
  if (!existsSync(committed)) {
    throw new Error("Missing data/insights-entries.json for CONTENT_SOURCE=json");
  }
  console.log("content:sync json — using committed data/insights-entries.json");
}

async function main() {
  loadDotEnv();
  const requireExplicit = process.env.REQUIRE_EXPLICIT_CONTENT_SOURCE === "1";
  const source = getContentSource({ requireExplicit });
  if (source === "json") {
    syncJson();
    return;
  }
  await syncSanity();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
