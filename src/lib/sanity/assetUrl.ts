/** Parse Sanity image asset ids like `image-abc…-1200x800-jpg`. */
export function parseSanityImageAssetId(assetId: string): {
  id: string;
  width: number;
  height: number;
  format: string;
} {
  const match = /^image-([a-f0-9]+)-(\d+)x(\d+)-([a-z0-9]+)$/i.exec(assetId);
  if (!match) {
    throw new Error(`Unrecognized Sanity image asset id: ${assetId}`);
  }
  return {
    id: match[1],
    width: Number(match[2]),
    height: Number(match[3]),
    format: match[4],
  };
}

export function buildSanityImageCdnUrl(options: {
  projectId: string;
  dataset: string;
  assetId: string;
  maxWidth?: number;
}): string {
  const { projectId, dataset, assetId, maxWidth = 1600 } = options;
  const parsed = parseSanityImageAssetId(assetId);
  const width = Math.min(maxWidth, parsed.width);
  return `https://cdn.sanity.io/images/${projectId}/${dataset}/${parsed.id}-${parsed.width}x${parsed.height}.${parsed.format}?w=${width}&fm=webp&q=80`;
}

/** Local public path for a downloaded CMS image (hash + size, year-long cache). */
export function cmsImagePublicPath(assetId: string, width: number): string {
  const parsed = parseSanityImageAssetId(assetId);
  return `/assets/insights/cms/${parsed.id}-w${width}.webp`;
}
