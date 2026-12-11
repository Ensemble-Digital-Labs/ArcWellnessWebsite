import {
  flattenInsightArticle,
  type InsightArticle,
  type InsightArticleSection,
  type InsightEntry,
  type InsightSectionImage,
  type InsightSectionList,
} from "@/content/pages/insights";
import { isoDateToDisplay } from "./dates";
import {
  portableTextToString,
  portableTextToStrings,
  type SanityBlock,
} from "./portableText";
import type {
  SanityArticleSection,
  SanityFigure,
  SanityPostDoc,
  SanitySectionList,
} from "./types";

export type ImageUrlResolver = (figure: SanityFigure) => string;

function defaultImageUrl(figure: SanityFigure): string {
  if (figure.localSrc) return figure.localSrc;
  if (figure.asset?._ref) {
    return `sanity://asset/${figure.asset._ref}`;
  }
  throw new Error("Sanity figure is missing localSrc and asset reference.");
}

function optionalStringFromBlocks(
  blocks: SanityBlock[] | undefined,
): string | undefined {
  if (!blocks?.length) return undefined;
  const value = portableTextToString(blocks);
  return value ? value : undefined;
}

function figureToImage(
  figure: SanityFigure | undefined,
  resolveUrl: ImageUrlResolver,
): InsightSectionImage | undefined {
  if (!figure) return undefined;
  return {
    src: resolveUrl(figure),
    alt: figure.alt,
  };
}

function listFromSanity(list: SanitySectionList): InsightSectionList {
  if (list._type === "bulletList") {
    return {
      style: "bullets",
      items: [...list.items],
    };
  }

  if (list._type === "cardList") {
    return {
      style: "cards",
      items: list.items.map((item) => {
        if (item.bodyKind === "bullets") {
          return {
            label: item.label,
            body: [...(item.bullets ?? [])],
          };
        }
        return {
          label: item.label,
          body: portableTextToString(item.prose),
        };
      }),
    };
  }

  return {
    style: "compare",
    leftTitle: list.leftTitle,
    rightTitle: list.rightTitle,
    rows: list.rows.map((row) => ({
      label: row.label,
      left: row.left,
      right: row.right,
    })),
  };
}

function sectionFromSanity(
  section: SanityArticleSection,
  resolveUrl: ImageUrlResolver,
): InsightArticleSection {
  const result: InsightArticleSection = {
    title: section.title,
    body: portableTextToStrings(section.body),
  };

  const callout = optionalStringFromBlocks(section.callout);
  if (callout) result.callout = callout;
  if (section.list?.[0]) result.list = listFromSanity(section.list[0]);

  const image = figureToImage(section.image, resolveUrl);
  if (image) result.image = image;

  if (section.images?.length) {
    result.images = section.images.map((item) => {
      const converted = figureToImage(item, resolveUrl);
      if (!converted) {
        throw new Error(`Section "${section.title}" has an empty gallery image.`);
      }
      return converted;
    });
  }

  if (section.closing?.length) {
    result.closing = portableTextToStrings(section.closing);
  }

  return result;
}

function articleFromPost(
  doc: SanityPostDoc,
  resolveUrl: ImageUrlResolver,
): InsightArticle {
  const article: InsightArticle = {
    overview: portableTextToStrings(doc.overview),
    sections: doc.sections.map((section) =>
      sectionFromSanity(section, resolveUrl),
    ),
    perspective: {
      title: doc.perspectiveTitle,
      body: portableTextToStrings(doc.perspectiveBody),
    },
  };

  if (doc.closingLine) article.closingLine = doc.closingLine;
  if (doc.authorCredit) article.authorCredit = doc.authorCredit;

  const overviewImage = figureToImage(doc.overviewImage, resolveUrl);
  if (overviewImage) article.overviewImage = overviewImage;

  const overviewCallout = optionalStringFromBlocks(doc.overviewCallout);
  if (overviewCallout) article.overviewCallout = overviewCallout;

  if (doc.perspectiveCta) {
    article.perspective.cta = {
      lead: portableTextToString(doc.perspectiveCta.lead),
    };
    const ctaBody = optionalStringFromBlocks(doc.perspectiveCta.body);
    if (ctaBody) article.perspective.cta.body = ctaBody;
    if (doc.perspectiveCta.label) {
      article.perspective.cta.label = doc.perspectiveCta.label;
    }
  }

  if (doc.faqTitle && doc.faqItems?.length) {
    article.faq = {
      title: doc.faqTitle,
      items: doc.faqItems.map((item) => ({
        question: item.question,
        answer: portableTextToString(item.answer),
      })),
    };
  }

  const disclaimer = optionalStringFromBlocks(doc.disclaimer);
  if (disclaimer) article.disclaimer = disclaimer;
  if (doc.primaryCtaLabel) article.primaryCtaLabel = doc.primaryCtaLabel;

  return article;
}

/**
 * Convert a Sanity post document into the site `InsightEntry` shape.
 * Derives legacy `body` with `flattenInsightArticle` (not edited in Studio).
 */
export function sanityPostToInsightEntry(
  doc: SanityPostDoc,
  options?: { resolveImageUrl?: ImageUrlResolver },
): InsightEntry {
  const resolveUrl = options?.resolveImageUrl ?? defaultImageUrl;
  const article = articleFromPost(doc, resolveUrl);
  const mainImage = figureToImage(doc.mainImage, resolveUrl);
  if (!mainImage) {
    throw new Error(`Post ${doc._id} is missing a main image.`);
  }

  const entry: InsightEntry = {
    id: doc._id,
    kind: doc.kind,
    slug: doc.slug.current,
    title: doc.title,
    excerpt: doc.excerpt,
    publishedAt: isoDateToDisplay(doc.publishedAt),
    imageSrc: mainImage.src,
    imageAlt: mainImage.alt,
    body: flattenInsightArticle(article),
    article,
  };

  if (doc.titleLines?.length) {
    entry.titleLines = [...doc.titleLines];
  }

  const seo: NonNullable<InsightEntry["seo"]> = {};
  if (doc.seoTitle) seo.title = doc.seoTitle;
  if (doc.seoDescription) seo.description = doc.seoDescription;
  if (doc.schemaHeadline) seo.schemaHeadline = doc.schemaHeadline;
  if (doc.schemaDescription) seo.schemaDescription = doc.schemaDescription;
  const schemaImage = figureToImage(doc.schemaImage, resolveUrl);
  if (schemaImage) seo.schemaImage = schemaImage.src;
  if (doc.focusKeyword) seo.focusKeyword = doc.focusKeyword;
  if (doc.secondaryKeywords?.length) {
    seo.secondaryKeywords = [...doc.secondaryKeywords];
  }
  if (doc.medicalSpecialty) seo.medicalSpecialty = doc.medicalSpecialty;
  if (doc.medicalCondition) seo.medicalCondition = doc.medicalCondition;
  if (doc.schemaAbout?.length) {
    seo.schemaAbout = doc.schemaAbout.map((item) => ({
      ...(item.type ? { type: item.type } : {}),
      name: item.name,
    }));
  }
  if (doc.authorName) seo.authorName = doc.authorName;
  if (doc.authorUrl) seo.authorUrl = doc.authorUrl;

  if (Object.keys(seo).length > 0) {
    entry.seo = seo;
  }

  return entry;
}
