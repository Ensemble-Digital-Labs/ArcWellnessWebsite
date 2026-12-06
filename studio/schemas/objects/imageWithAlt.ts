import { defineField } from "sanity";

export const imageWithAltFields = [
  defineField({
    name: "alt",
    title: "Alt text",
    type: "string",
    description: "Describe the image for screen readers and SEO.",
    validation: (rule) => rule.required().error("Alt text is required."),
  }),
];
