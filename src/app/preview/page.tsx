import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@sanity/client";
import { ArcMarketingShell } from "@/components/arc/ArcMarketingShell";
import { InsightDetailContent } from "@/components/arc/pages/InsightDetailContent";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { buildSanityImageCdnUrl } from "@/lib/sanity/assetUrl";
import { sanityPostToInsightEntry } from "@/lib/sanity/postToInsightEntry";
import type { SanityFigure, SanityPostDoc } from "@/lib/sanity/types";
import { safeNextPath } from "@/lib/safeNextPath";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PageProps = {
  searchParams: Promise<{ id?: string; dataset?: string }>;
};

export const metadata: Metadata = {
  title: "Draft preview | Arc Wellness",
  robots: { index: false, follow: false },
};

const DOC_ID = /^[a-zA-Z0-9_-]+$/;

function normalizeFigure(figure: SanityFigure | undefined): SanityFigure | undefined {
  if (!figure) return undefined;
  const asset = figure.asset as { _ref?: string; _id?: string } | undefined;
  const id = asset?._ref || asset?._id;
  if (!id) return figure;
  return {
    _type: "image",
    alt: figure.alt,
    asset: { _type: "reference", _ref: id },
  };
}

export default async function PreviewPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const id = params.id?.trim() ?? "";
  const datasetRaw = params.dataset?.trim() || "production";
  const dataset =
    datasetRaw === "staging" || datasetRaw === "production"
      ? datasetRaw
      : null;

  const next = safeNextPath(
    `/preview?id=${encodeURIComponent(id)}&dataset=${encodeURIComponent(datasetRaw || "production")}`,
    "/admin/insights",
  );

  if (!(await isAdminAuthenticated())) {
    redirect(`/admin/login?next=${encodeURIComponent(next)}`);
  }

  if (!dataset) {
    return (
      <ArcMarketingShell>
        <PreviewBanner />
        <p className="mx-auto max-w-2xl px-6 py-16 text-sm text-arc-charcoal/80">
          Dataset must be <code>staging</code> or <code>production</code>.
        </p>
      </ArcMarketingShell>
    );
  }

  if (!DOC_ID.test(id)) {
    return (
      <ArcMarketingShell>
        <PreviewBanner />
        <p className="mx-auto max-w-2xl px-6 py-16 text-sm text-arc-charcoal/80">
          Invalid document id.
        </p>
      </ArcMarketingShell>
    );
  }

  const projectId = process.env.SANITY_PROJECT_ID?.trim();
  const token = process.env.SANITY_API_READ_TOKEN?.trim();
  if (!projectId || !token) {
    return (
      <ArcMarketingShell>
        <PreviewBanner />
        <p className="mx-auto max-w-2xl px-6 py-16 text-sm text-arc-charcoal/80">
          Preview is not configured. Set{" "}
          <code>SANITY_PROJECT_ID</code> and <code>SANITY_API_READ_TOKEN</code>{" "}
          on Netlify.
        </p>
      </ArcMarketingShell>
    );
  }

  const client = createClient({
    projectId,
    dataset,
    apiVersion: "2025-01-01",
    token,
    useCdn: false,
    perspective: "drafts",
    stega: false,
  });

  let post: SanityPostDoc | null = null;
  try {
    post = await client.fetch(
      `*[_id in [$id, "drafts." + $id]] | order(_updatedAt desc)[0]{
        ...,
        mainImage{ alt, asset->{ _id } },
        overviewImage{ alt, asset->{ _id } },
        schemaImage{ alt, asset->{ _id } },
        sections[]{
          ...,
          image{ alt, asset->{ _id } },
          images[]{ alt, asset->{ _id } }
        }
      }`,
      { id },
    );
  } catch (error) {
    return (
      <ArcMarketingShell>
        <PreviewBanner />
        <p className="mx-auto max-w-2xl px-6 py-16 text-sm text-arc-charcoal/80">
          Could not load draft:{" "}
          {error instanceof Error ? error.message : "unknown error"}
        </p>
      </ArcMarketingShell>
    );
  }

  if (!post) {
    return (
      <ArcMarketingShell>
        <PreviewBanner />
        <p className="mx-auto max-w-2xl px-6 py-16 text-sm text-arc-charcoal/80">
          No draft found for id <code>{id}</code> in <code>{dataset}</code>.
        </p>
      </ArcMarketingShell>
    );
  }

  const normalized: SanityPostDoc = {
    ...post,
    mainImage: normalizeFigure(post.mainImage) as SanityFigure,
    overviewImage: normalizeFigure(post.overviewImage),
    schemaImage: normalizeFigure(post.schemaImage),
    sections: (post.sections ?? []).map((section) => ({
      ...section,
      image: normalizeFigure(section.image),
      images: section.images?.map((image) => normalizeFigure(image)!),
    })),
  };

  try {
    const entry = sanityPostToInsightEntry(normalized, {
      resolveImageUrl: (figure) => {
        const assetId = figure.asset?._ref;
        if (!assetId) {
          throw new Error("Image asset missing");
        }
        return buildSanityImageCdnUrl({
          projectId,
          dataset,
          assetId,
          maxWidth: 1600,
        });
      },
    });

    return (
      <ArcMarketingShell>
        <PreviewBanner dataset={dataset} />
        <InsightDetailContent entry={entry} />
      </ArcMarketingShell>
    );
  } catch (error) {
    return (
      <ArcMarketingShell>
        <PreviewBanner dataset={dataset} />
        <p className="mx-auto max-w-2xl px-6 py-16 text-sm text-arc-charcoal/80">
          This draft is incomplete or invalid:{" "}
          {error instanceof Error ? error.message : "unknown error"}. Fill required
          fields in Sanity Studio, then open preview again.
        </p>
      </ArcMarketingShell>
    );
  }
}

function PreviewBanner({ dataset }: { dataset?: string }) {
  return (
    <div className="border-b border-amber-300/60 bg-amber-50 px-6 py-3 text-center text-sm font-medium text-amber-950">
      Draft preview{dataset ? ` · ${dataset}` : ""} — not indexed · requires admin
      login
    </div>
  );
}
