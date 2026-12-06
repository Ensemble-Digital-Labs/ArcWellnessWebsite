import type {
  InsightArticleSection,
  InsightEntry,
  InsightSectionList,
} from "@/content/pages/insights";
import { displayDateToIso } from "./dates";
import {
  resetPortableTextKeys,
  stringToPortableText,
  stringsToPortableText,
  type SanityBlock,
} from "./portableText";
import type {
  SanityArticleSection,
  SanityCardItem,
  SanityFigure,
  SanityPostDoc,
  SanitySectionList,
} from "./types";

function figureFromSrc(src: string, alt: string): SanityFigure {
  return {
    _type: "image",
    alt,
    localSrc: src,
  };
}

function optionalRichText(value: string | undefined): SanityBlock[] | undefined {
  if (!value) return undefined;
  return stringToPortableText(value);
}

function listToSanity(list: InsightSectionList): SanitySectionList {
  if (list.style === "bullets") {
    return {
      _type: "bulletList",
      items: [...list.items],
    };
  }

  if (list.style === "cards") {
    const items: SanityCardItem[] = list.items.map((item, index) => {
      if (Array.isArray(item.body)) {
        return {
          _type: "cardItem",
          _key: `card${index}`,
          label: item.label,
          bodyKind: "bullets" as const,
          bullets: [...item.body],
        };
      }
      const proseBody = typeof item.body === "string" ? item.body : "";
      return {
        _type: "cardItem",
        _key: `card${index}`,
        label: item.label,
        bodyKind: "prose" as const,
        prose: stringToPortableText(proseBody),
      };
    });
    return {
      _type: "cardList",
      items,
    };
  }

  return {
    _type: "compareList",
    leftTitle: list.leftTitle,
    rightTitle: list.rightTitle,
    rows: list.rows.map((row, index) => ({
      _type: "compareRow" as const,
      _key: `row${index}`,
      label: row.label,
      left: row.left,
      right: row.right,
    })),
  };
}

function sectionToSanity(
  section: InsightArticleSection,
  index: number,
): SanityArticleSection {
  return {
    _type: "articleSection",
    _key: `section${index}`,
    title: section.title,
    body: stringsToPortableText(section.body),
    callout: optionalRichText(section.callout),
    list: section.list ? [listToSanity(section.list)] : undefined,
    image: section.image
      ? figureFromSrc(section.image.src, section.image.alt)
      : undefined,
    images: section.images?.map((image) =>
      figureFromSrc(image.src, image.alt),
    ),
    closing: section.closing?.length
      ? stringsToPortableText(section.closing)
      : undefined,
  };
}

/**
 * Convert a site insight entry into the Sanity post document shape.
 * Does not upload assets — `localSrc` holds the site path for import/round-trip.
 */
export function insightEntryToSanityPost(
  entry: InsightEntry,
  options?: { resetKeys?: boolean },
): SanityPostDoc {
  if (options?.resetKeys !== false) {
    resetPortableTextKeys();
  }

  if (!entry.article) {
    throw new Error(`Entry ${entry.id} has no article; cannot import to Sanity.`);
  }

  const article = entry.article;
  const documentId = entry.id.includes(".")
    ? entry.id.replace(/\./g, "-")
    : entry.id;

  const doc: SanityPostDoc = {
    _id: documentId,
    _type: "post",
    kind: entry.kind,
    title: entry.title,
    titleLines: entry.titleLines ? [...entry.titleLines] : undefined,
    slug: { _type: "slug", current: entry.slug },
    excerpt: entry.excerpt,
    publishedAt: displayDateToIso(entry.publishedAt),
    mainImage: figureFromSrc(entry.imageSrc, entry.imageAlt),
    closingLine: article.closingLine,
    authorCredit: article.authorCredit,
    overview: stringsToPortableText(article.overview),
    overviewImage: article.overviewImage
      ? figureFromSrc(article.overviewImage.src, article.overviewImage.alt)
      : undefined,
    overviewCallout: optionalRichText(article.overviewCallout),
    sections: article.sections.map(sectionToSanity),
    perspectiveTitle: article.perspective.title,
    perspectiveBody: stringsToPortableText(article.perspective.body),
    perspectiveCta: article.perspective.cta
      ? {
          lead: stringToPortableText(article.perspective.cta.lead),
          body: optionalRichText(article.perspective.cta.body),
          label: article.perspective.cta.label,
        }
      : undefined,
    faqTitle: article.faq?.title,
    faqItems: article.faq?.items.map((item, index) => ({
      _type: "faqItem" as const,
      _key: `faq${index}`,
      question: item.question,
      answer: stringToPortableText(item.answer),
    })),
    disclaimer: optionalRichText(article.disclaimer),
    primaryCtaLabel: article.primaryCtaLabel,
    seoTitle: entry.seo?.title,
    seoDescription: entry.seo?.description,
    schemaHeadline: entry.seo?.schemaHeadline,
    schemaDescription: entry.seo?.schemaDescription,
    schemaImage: entry.seo?.schemaImage
      ? figureFromSrc(entry.seo.schemaImage, entry.imageAlt)
      : undefined,
    focusKeyword: entry.seo?.focusKeyword,
    secondaryKeywords: entry.seo?.secondaryKeywords
      ? [...entry.seo.secondaryKeywords]
      : undefined,
    medicalSpecialty: entry.seo?.medicalSpecialty,
    medicalCondition: entry.seo?.medicalCondition,
    schemaAbout: entry.seo?.schemaAbout?.map((item, index) => ({
      _type: "schemaAboutItem" as const,
      _key: `about${index}`,
      type: item.type,
      name: item.name,
    })),
    authorName: entry.seo?.authorName,
    authorUrl: entry.seo?.authorUrl,
  };

  return doc;
}
