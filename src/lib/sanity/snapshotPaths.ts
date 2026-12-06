import path from "node:path";

export const CMS_SNAPSHOT_DIR = path.join(process.cwd(), "data", "cms-snapshot");
export const CMS_ENTRIES_FILE = path.join(CMS_SNAPSHOT_DIR, "entries.json");
export const CMS_REDIRECTS_FILE = path.join(CMS_SNAPSHOT_DIR, "redirects.json");
export const CMS_META_FILE = path.join(CMS_SNAPSHOT_DIR, "meta.json");
export const CMS_IMAGES_DIR = path.join(
  process.cwd(),
  "public",
  "assets",
  "insights",
  "cms",
);

export type CmsRedirectRecord = {
  fromSlug: string;
  toPath: string;
};

export type CmsSnapshotMeta = {
  source: "sanity";
  projectId: string;
  dataset: string;
  fetchedAt: string;
  postCount: number;
  redirectCount: number;
  contentHash: string;
};
