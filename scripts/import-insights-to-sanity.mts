import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SanityClient } from "@sanity/client";
import type { InsightEntry } from "../src/content/pages/insights";
import { insightEntryToSanityPost } from "../src/lib/sanity/insightToSanity";
import type { SanityFigure, SanityPostDoc } from "../src/lib/sanity/types";

type Args = {
  dataset: string;
  apply: boolean;
  replace: boolean;
};

function parseArgs(argv: string[]): Args {
  let dataset = "";
  let apply = false;
  let replace = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dataset") {
      dataset = argv[i + 1] ?? "";
      i += 1;
      continue;
    }
    if (arg.startsWith("--dataset=")) {
      dataset = arg.slice("--dataset=".length);
      continue;
    }
    if (arg === "--apply") {
      apply = true;
      continue;
    }
    if (arg === "--replace") {
      replace = true;
      continue;
    }
    if (arg === "--help" || arg === "-h") {
      printUsage();
      process.exit(0);
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  if (!dataset) {
    throw new Error("Required: --dataset staging|production");
  }
  if (dataset !== "staging" && dataset !== "production") {
    throw new Error(`Unsupported dataset "${dataset}". Use staging or production.`);
  }

  return { dataset, apply, replace };
}

function printUsage() {
  console.log(`Usage:
  npm run content:import -- --dataset staging
  npm run content:import -- --dataset staging --apply
  npm run content:import -- --dataset staging --apply --replace

Defaults to dry run. --apply writes. --replace overwrites existing posts.
`);
}

function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) return;
  const text = readFileSync(filePath, "utf8");
  for (const line of text.split(/\r?\n/)) {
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
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function normalizeImagePath(src: string): string {
  const withoutQuery = src.split("?")[0] ?? src;
  return withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
}

function collectLocalSrcs(doc: SanityPostDoc): string[] {
  const paths: string[] = [];
  const visit = (figure: SanityFigure | undefined) => {
    if (figure?.localSrc) paths.push(normalizeImagePath(figure.localSrc));
  };
  visit(doc.mainImage);
  visit(doc.overviewImage);
  visit(doc.schemaImage);
  for (const section of doc.sections) {
    visit(section.image);
    for (const image of section.images ?? []) visit(image);
  }
  return paths;
}

function attachAssets(
  doc: SanityPostDoc,
  assetByPath: Map<string, string>,
): Record<string, unknown> {
  const mapFigure = (figure: SanityFigure | undefined) => {
    if (!figure?.localSrc) return figure;
    const path = normalizeImagePath(figure.localSrc);
    const assetId = assetByPath.get(path);
    if (!assetId) {
      throw new Error(`Missing uploaded asset for ${path}`);
    }
    return {
      _type: "image",
      alt: figure.alt,
      asset: { _type: "reference", _ref: assetId },
    };
  };

  const {
    mainImage,
    overviewImage,
    schemaImage,
    sections,
    ...rest
  } = doc;

  return {
    ...rest,
    mainImage: mapFigure(mainImage),
    overviewImage: mapFigure(overviewImage),
    schemaImage: mapFigure(schemaImage),
    sections: sections.map((section) => ({
      ...section,
      image: mapFigure(section.image),
      images: section.images?.map((image) => mapFigure(image)),
    })),
  };
}

async function uploadUniqueImages(
  client: SanityClient,
  paths: string[],
  apply: boolean,
): Promise<Map<string, string>> {
  const unique = [...new Set(paths)];
  const assetByPath = new Map<string, string>();

  for (const path of unique) {
    const absolute = resolve(process.cwd(), "public", path.replace(/^\//, ""));
    if (!existsSync(absolute)) {
      throw new Error(`Image file not found: ${absolute}`);
    }
    const buffer = readFileSync(absolute);
    const hash = createHash("sha1").update(buffer).digest("hex").slice(0, 12);
    const filename = path.split("/").pop() || "image";
    console.log(`  image ${path} (${hash})`);

    if (!apply) {
      assetByPath.set(path, `image-dryrun-${hash}`);
      continue;
    }

    const asset = await client.assets.upload("image", buffer, {
      filename: `${hash}-${filename}`,
    });
    assetByPath.set(path, asset._id);
  }

  return assetByPath;
}

async function main() {
  loadEnvFile(resolve(process.cwd(), ".env"));
  loadEnvFile(resolve(process.cwd(), ".env.local"));

  const args = parseArgs(process.argv.slice(2));
  const projectId = process.env.SANITY_PROJECT_ID;
  const token = process.env.SANITY_API_WRITE_TOKEN;

  if (!projectId) {
    throw new Error("Set SANITY_PROJECT_ID in .env");
  }
  if (args.apply && !token) {
    throw new Error("Set SANITY_API_WRITE_TOKEN (arc-import-write) for --apply");
  }

  const entries = JSON.parse(
    readFileSync(resolve(process.cwd(), "data/insights-entries.json"), "utf8"),
  ) as InsightEntry[];

  const client = createClient({
    projectId,
    dataset: args.dataset,
    apiVersion: "2025-01-01",
    token: token || undefined,
    useCdn: false,
  });

  console.log(
    `${args.apply ? "APPLY" : "DRY RUN"} import → dataset=${args.dataset} posts=${entries.length} replace=${args.replace}`,
  );

  const docs = entries.map((entry) => insightEntryToSanityPost(entry));
  const allPaths = docs.flatMap(collectLocalSrcs);
  console.log(`Unique images: ${new Set(allPaths).size}`);
  const assetByPath = await uploadUniqueImages(client, allPaths, args.apply);

  for (const doc of docs) {
    const existing = args.apply
      ? await client.getDocument(doc._id)
      : null;

    if (existing && !args.replace) {
      console.log(`  skip ${doc._id} (exists; pass --replace to overwrite)`);
      continue;
    }

    const payload = attachAssets(doc, assetByPath);
    console.log(`  ${existing ? "replace" : "create"} ${doc._id} (${doc.slug.current})`);

    if (!args.apply) continue;

    // createOrReplace on a non-drafts id writes a published document.
    await client.createOrReplace({
      ...payload,
      _id: doc._id,
      _type: "post",
    });
  }

  console.log(args.apply ? "Import finished." : "Dry run finished. Re-run with --apply to write.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
