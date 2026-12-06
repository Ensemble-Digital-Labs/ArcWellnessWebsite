import { DocumentIcon } from "@sanity/icons";
import { defineArrayMember, defineField, defineType } from "sanity";
import { isValidBlogSlug } from "../lib/linkValidation";
import { figure } from "../objects/figure";
import { limitedBlockContent } from "../objects/limitedBlockContent";

export const post = defineType({
  name: "post",
  title: "Post",
  type: "document",
  icon: DocumentIcon,
  groups: [
    { name: "content", title: "Content", default: true },
    { name: "sections", title: "Sections" },
    { name: "faq", title: "FAQ" },
    { name: "seo", title: "SEO" },
    { name: "advanced", title: "Advanced" },
  ],
  fields: [
    defineField({
      name: "kind",
      title: "Kind",
      type: "string",
      group: "content",
      options: {
        list: [
          { title: "Blog", value: "blog" },
          { title: "Case study", value: "case-study" },
        ],
        layout: "radio",
      },
      initialValue: "blog",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "title",
      title: "Title",
      type: "string",
      group: "content",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "titleLines",
      title: "Title lines",
      type: "array",
      group: "content",
      of: [{ type: "string" }],
      description: "Optional hero line breaks. Leave empty to use the title as one block.",
    }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      group: "content",
      options: {
        source: "title",
        maxLength: 96,
        slugify: (input) =>
          input
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 80),
      },
      description:
        "URL under /blogs/. Changing a live slug needs a redirect for the old URL.",
      validation: (rule) =>
        rule.required().custom(async (value, context) => {
          const current = value?.current;
          if (!current) return "Slug is required.";
          if (!isValidBlogSlug(current)) {
            return "Use lowercase letters, numbers, and hyphens only.";
          }
          const client = context.getClient({ apiVersion: "2025-01-01" });
          const id = context.document?._id?.replace(/^drafts\./, "");
          const existing = await client.fetch(
            `count(*[_type == "post" && slug.current == $slug && !(_id in [$id, "drafts." + $id])])`,
            { slug: current, id },
          );
          if (existing > 0) return "Another post already uses this slug.";
          return true;
        }),
    }),
    defineField({
      name: "excerpt",
      title: "Excerpt",
      type: "text",
      rows: 3,
      group: "content",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "publishedAt",
      title: "Published date",
      type: "date",
      group: "content",
      description:
        "On the live site, a future date holds the post back until that day (America/Chicago). Staging can show future-dated posts.",
      validation: (rule) => rule.required(),
    }),
    defineField({
      ...figure,
      name: "mainImage",
      title: "Featured image",
      group: "content",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "closingLine",
      title: "Hero closing line",
      type: "string",
      group: "content",
      description: "Optional gold-pill line in the hero.",
    }),
    defineField({
      name: "authorCredit",
      title: "Author credit",
      type: "string",
      group: "content",
      description: "Optional byline under the excerpt.",
    }),
    defineField({
      ...limitedBlockContent,
      name: "overview",
      title: "Overview",
      group: "content",
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      ...figure,
      name: "overviewImage",
      title: "Overview image",
      group: "content",
    }),
    defineField({
      ...limitedBlockContent,
      name: "overviewCallout",
      title: "Overview callout",
      group: "content",
    }),
    defineField({
      name: "sections",
      title: "Sections",
      type: "array",
      group: "sections",
      of: [defineArrayMember({ type: "articleSection" })],
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: "perspectiveTitle",
      title: "Perspective title",
      type: "string",
      group: "sections",
      validation: (rule) => rule.required(),
    }),
    defineField({
      ...limitedBlockContent,
      name: "perspectiveBody",
      title: "Perspective body",
      group: "sections",
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: "perspectiveCta",
      title: "Perspective CTA",
      type: "object",
      group: "sections",
      fields: [
        defineField({
          ...limitedBlockContent,
          name: "lead",
          title: "Lead",
          validation: (rule) => rule.required().min(1),
        }),
        defineField({
          ...limitedBlockContent,
          name: "body",
          title: "Supporting text",
        }),
        defineField({
          name: "label",
          title: "Button label",
          type: "string",
        }),
      ],
    }),
    defineField({
      name: "primaryCtaLabel",
      title: "Primary CTA label",
      type: "string",
      group: "sections",
      description: "Overrides the first continue-path button label.",
    }),
    defineField({
      name: "faqTitle",
      title: "FAQ title",
      type: "string",
      group: "faq",
    }),
    defineField({
      name: "faqItems",
      title: "FAQ items",
      type: "array",
      group: "faq",
      of: [defineArrayMember({ type: "faqItem" })],
    }),
    defineField({
      ...limitedBlockContent,
      name: "disclaimer",
      title: "Disclaimer",
      group: "faq",
    }),
    defineField({
      name: "seoTitle",
      title: "SEO title",
      type: "string",
      group: "seo",
      validation: (rule) =>
        rule.max(60).warning(
          "SEO titles over 60 characters may truncate in search results.",
        ),
    }),
    defineField({
      name: "seoDescription",
      title: "SEO description",
      type: "text",
      rows: 3,
      group: "seo",
      validation: (rule) =>
        rule.max(160).warning(
          "SEO descriptions over 160 characters may truncate in search results.",
        ),
    }),
    defineField({
      name: "schemaHeadline",
      title: "Schema headline",
      type: "string",
      group: "seo",
      description: "JSON-LD Article headline when it should differ from the SEO title.",
    }),
    defineField({
      name: "schemaDescription",
      title: "Schema description",
      type: "text",
      rows: 3,
      group: "seo",
    }),
    defineField({
      ...figure,
      name: "schemaImage",
      title: "Schema / Open Graph image",
      group: "seo",
    }),
    defineField({
      name: "focusKeyword",
      title: "Focus keyword",
      type: "string",
      group: "seo",
    }),
    defineField({
      name: "secondaryKeywords",
      title: "Secondary keywords",
      type: "array",
      group: "seo",
      of: [{ type: "string" }],
    }),
    defineField({
      name: "medicalSpecialty",
      title: "Medical specialty",
      type: "string",
      group: "advanced",
      description: "When set, JSON-LD also emits MedicalWebPage fields.",
    }),
    defineField({
      name: "medicalCondition",
      title: "Medical condition",
      type: "string",
      group: "advanced",
    }),
    defineField({
      name: "schemaAbout",
      title: "Schema about entities",
      type: "array",
      group: "advanced",
      of: [defineArrayMember({ type: "schemaAboutItem" })],
    }),
    defineField({
      name: "authorName",
      title: "Schema author name",
      type: "string",
      group: "advanced",
    }),
    defineField({
      name: "authorUrl",
      title: "Schema author URL",
      type: "string",
      group: "advanced",
      description: "Absolute URL or site path for the author Person.",
    }),
  ],
  preview: {
    select: {
      title: "title",
      subtitle: "slug.current",
      media: "mainImage",
      date: "publishedAt",
    },
    prepare({ title, subtitle, media, date }) {
      return {
        title,
        subtitle: date ? `${subtitle} · ${date}` : subtitle,
        media,
      };
    },
  },
});
