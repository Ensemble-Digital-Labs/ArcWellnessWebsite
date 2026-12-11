import { defineField, defineType } from "sanity";

export const schemaAboutItem = defineType({
  name: "schemaAboutItem",
  title: "About entity",
  type: "object",
  fields: [
    defineField({
      name: "type",
      title: "Schema.org type",
      type: "string",
      description: "Optional. Example: MedicalCondition, Thing.",
    }),
    defineField({
      name: "name",
      title: "Name",
      type: "string",
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { title: "name", subtitle: "type" },
  },
});
