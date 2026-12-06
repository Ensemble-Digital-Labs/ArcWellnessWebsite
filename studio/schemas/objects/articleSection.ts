import { defineArrayMember, defineField, defineType } from "sanity";
import { figure } from "./figure";
import { imageWithAltFields } from "./imageWithAlt";
import { limitedBlockContent } from "./limitedBlockContent";
import { sectionList } from "./sectionList";

export const articleSection = defineType({
  name: "articleSection",
  title: "Section",
  type: "object",
  fields: [
    defineField({
      name: "title",
      title: "Section title",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      ...limitedBlockContent,
      name: "body",
      title: "Body",
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      ...limitedBlockContent,
      name: "callout",
      title: "Callout",
      description: "Optional emphasis under the gold rule.",
    }),
    sectionList,
    defineField({
      ...figure,
      name: "image",
      title: "Section image",
    }),
    defineField({
      name: "images",
      title: "Image gallery",
      type: "array",
      of: [
        defineArrayMember({
          type: "image",
          options: { hotspot: true },
          fields: imageWithAltFields,
        }),
      ],
    }),
    defineField({
      ...limitedBlockContent,
      name: "closing",
      title: "Closing paragraphs",
      description: "Optional wrap-up after a list.",
    }),
  ],
  preview: {
    select: { title: "title" },
  },
});
