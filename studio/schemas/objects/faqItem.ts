import { defineField, defineType } from "sanity";
import { limitedBlockContent } from "./limitedBlockContent";

export const faqItem = defineType({
  name: "faqItem",
  title: "FAQ item",
  type: "object",
  fields: [
    defineField({
      name: "question",
      title: "Question",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      ...limitedBlockContent,
      name: "answer",
      title: "Answer",
      validation: (rule) => rule.required().min(1),
    }),
  ],
  preview: {
    select: { title: "question" },
  },
});
