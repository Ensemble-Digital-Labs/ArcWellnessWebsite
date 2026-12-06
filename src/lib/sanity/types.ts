import type { SanityBlock } from "./portableText";

/** Image as stored for import / round-trip before or after asset upload. */
export type SanityFigure = {
  _type: "image";
  alt: string;
  /** Local site path used by import + round-trip (`/assets/...`). */
  localSrc?: string;
  asset?: {
    _type: "reference";
    _ref: string;
  };
};

export type SanityCardItem = {
  _type: "cardItem";
  _key: string;
  label: string;
  bodyKind: "prose" | "bullets";
  prose?: SanityBlock[];
  bullets?: string[];
};

export type SanitySectionList =
  | {
      _type: "bulletList";
      items: string[];
    }
  | {
      _type: "cardList";
      items: SanityCardItem[];
    }
  | {
      _type: "compareList";
      leftTitle: string;
      rightTitle: string;
      rows: {
        _type: "compareRow";
        _key: string;
        label: string;
        left: string;
        right: string;
      }[];
    };

export type SanityArticleSection = {
  _type: "articleSection";
  _key: string;
  title: string;
  body: SanityBlock[];
  callout?: SanityBlock[];
  /** Zero or one list object (Sanity cannot nest bare arrays). */
  list?: SanitySectionList[];
  image?: SanityFigure;
  images?: SanityFigure[];
  closing?: SanityBlock[];
};

export type SanityPostDoc = {
  _id: string;
  _type: "post";
  kind: "blog" | "case-study";
  title: string;
  titleLines?: string[];
  slug: { _type: "slug"; current: string };
  excerpt: string;
  publishedAt: string;
  mainImage: SanityFigure;
  closingLine?: string;
  authorCredit?: string;
  overview: SanityBlock[];
  overviewImage?: SanityFigure;
  overviewCallout?: SanityBlock[];
  sections: SanityArticleSection[];
  perspectiveTitle: string;
  perspectiveBody: SanityBlock[];
  perspectiveCta?: {
    lead: SanityBlock[];
    body?: SanityBlock[];
    label?: string;
  };
  faqTitle?: string;
  faqItems?: {
    _type: "faqItem";
    _key: string;
    question: string;
    answer: SanityBlock[];
  }[];
  disclaimer?: SanityBlock[];
  primaryCtaLabel?: string;
  seoTitle?: string;
  seoDescription?: string;
  schemaHeadline?: string;
  schemaDescription?: string;
  schemaImage?: SanityFigure;
  focusKeyword?: string;
  secondaryKeywords?: string[];
  medicalSpecialty?: string;
  medicalCondition?: string;
  schemaAbout?: {
    _type: "schemaAboutItem";
    _key: string;
    type?: string;
    name: string;
  }[];
  authorName?: string;
  authorUrl?: string;
};

export type SanityRedirectDoc = {
  _id: string;
  _type: "redirect";
  fromSlug: string;
  destinationType: "post" | "path";
  toPost?: { _type: "reference"; _ref: string };
  toPath?: string;
};
