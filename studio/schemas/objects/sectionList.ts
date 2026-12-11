import { defineArrayMember, defineField, defineType } from "sanity";
import { limitedBlockContent } from "./limitedBlockContent";

export const cardItem = defineType({
  name: "cardItem",
  title: "Card",
  type: "object",
  fields: [
    defineField({
      name: "label",
      title: "Label",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "bodyKind",
      title: "Body type",
      type: "string",
      options: {
        list: [
          { title: "Prose", value: "prose" },
          { title: "Bullet lines", value: "bullets" },
        ],
        layout: "radio",
      },
      initialValue: "prose",
      validation: (rule) => rule.required(),
    }),
    defineField({
      ...limitedBlockContent,
      name: "prose",
      title: "Prose",
      hidden: ({ parent }) => parent?.bodyKind !== "prose",
    }),
    defineField({
      name: "bullets",
      title: "Bullet lines",
      type: "array",
      of: [{ type: "string" }],
      hidden: ({ parent }) => parent?.bodyKind !== "bullets",
    }),
  ],
  preview: {
    select: { title: "label", subtitle: "bodyKind" },
  },
});

export const compareRow = defineType({
  name: "compareRow",
  title: "Compare row",
  type: "object",
  fields: [
    defineField({
      name: "label",
      title: "Row label",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "left",
      title: "Left value",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "right",
      title: "Right value",
      type: "string",
      validation: (rule) => rule.required(),
    }),
  ],
});

export const bulletList = defineType({
  name: "bulletList",
  title: "Bullet list",
  type: "object",
  fields: [
    defineField({
      name: "items",
      title: "Items",
      type: "array",
      of: [{ type: "string" }],
      validation: (rule) => rule.required().min(1),
    }),
  ],
});

export const cardList = defineType({
  name: "cardList",
  title: "Card list",
  type: "object",
  fields: [
    defineField({
      name: "items",
      title: "Cards",
      type: "array",
      of: [defineArrayMember({ type: "cardItem" })],
      validation: (rule) => rule.required().min(1),
    }),
  ],
});

export const compareList = defineType({
  name: "compareList",
  title: "Compare list",
  type: "object",
  fields: [
    defineField({
      name: "leftTitle",
      title: "Left column title",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "rightTitle",
      title: "Right column title",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "rows",
      title: "Rows",
      type: "array",
      of: [defineArrayMember({ type: "compareRow" })],
      validation: (rule) => rule.required().min(1),
    }),
  ],
});

export const sectionList = defineField({
  name: "list",
  title: "List",
  type: "array",
  description: "Optional. One list: bullets, cards, or compare.",
  of: [
    defineArrayMember({ type: "bulletList" }),
    defineArrayMember({ type: "cardList" }),
    defineArrayMember({ type: "compareList" }),
  ],
  validation: (rule) => rule.max(1),
});
