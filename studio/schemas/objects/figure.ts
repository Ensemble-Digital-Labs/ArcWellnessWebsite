import { defineField } from "sanity";
import { imageWithAltFields } from "./imageWithAlt";

export const figure = defineField({
  name: "figure",
  title: "Image",
  type: "image",
  options: { hotspot: true },
  fields: imageWithAltFields,
});
