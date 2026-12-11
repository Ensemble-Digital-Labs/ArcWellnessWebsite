import { defineArrayMember, defineField } from "sanity";
import { isAllowedLinkHref } from "../lib/linkValidation";

/** Paragraphs with bold + links only — no headings, lists, or embeds. */
export const limitedBlockContent = defineField({
  name: "limitedBlockContent",
  title: "Text",
  type: "array",
  of: [
    defineArrayMember({
      type: "block",
      styles: [{ title: "Normal", value: "normal" }],
      lists: [],
      marks: {
        decorators: [{ title: "Bold", value: "strong" }],
        annotations: [
          {
            name: "link",
            type: "object",
            title: "Link",
            fields: [
              defineField({
                name: "href",
                title: "URL",
                type: "string",
                description:
                  "Site path (/blogs/...), https://, mailto:, or tel: only.",
                validation: (rule) =>
                  rule.required().custom((value) => {
                    if (typeof value !== "string" || !isAllowedLinkHref(value)) {
                      return "Use a site path, https:// URL, mailto:, or tel: link.";
                    }
                    return true;
                  }),
              }),
            ],
          },
        ],
      },
    }),
  ],
});
