import { LinkIcon } from "@sanity/icons";
import { defineField, defineType } from "sanity";
import { isAllowedLinkHref, isValidBlogSlug } from "../lib/linkValidation";

export const redirect = defineType({
  name: "redirect",
  title: "Redirect",
  type: "document",
  icon: LinkIcon,
  fields: [
    defineField({
      name: "fromSlug",
      title: "Old blog slug",
      type: "string",
      description:
        "Plain slug only (always under /blogs/). Example: old-post-name — not a full path or pattern.",
      validation: (rule) =>
        rule.required().custom(async (value, context) => {
          if (!value) return "Old slug is required.";
          if (value.includes("/") || value.includes("*")) {
            return "Enter a plain slug, not a path or pattern.";
          }
          if (!isValidBlogSlug(value)) {
            return "Use lowercase letters, numbers, and hyphens only.";
          }
          const client = context.getClient({ apiVersion: "2025-01-01" });
          const id = context.document?._id?.replace(/^drafts\./, "");
          const existing = await client.fetch(
            `count(*[_type == "redirect" && fromSlug == $fromSlug && !(_id in [$id, "drafts." + $id])])`,
            { fromSlug: value, id },
          );
          if (existing > 0) return "Another redirect already uses this old slug.";
          return true;
        }),
    }),
    defineField({
      name: "destinationType",
      title: "Destination type",
      type: "string",
      options: {
        list: [
          { title: "Another post", value: "post" },
          { title: "Site path", value: "path" },
        ],
        layout: "radio",
      },
      initialValue: "post",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "toPost",
      title: "Destination post",
      type: "reference",
      to: [{ type: "post" }],
      hidden: ({ parent }) => parent?.destinationType !== "post",
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as { destinationType?: string; fromSlug?: string };
          if (parent?.destinationType !== "post") return true;
          if (!value) return "Pick a destination post.";
          return true;
        }),
    }),
    defineField({
      name: "toPath",
      title: "Destination path",
      type: "string",
      description: "Site path such as /blogs/new-slug or /programs.",
      hidden: ({ parent }) => parent?.destinationType !== "path",
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as {
            destinationType?: string;
            fromSlug?: string;
          };
          if (parent?.destinationType !== "path") return true;
          if (!value || typeof value !== "string") {
            return "Enter a destination path.";
          }
          if (!isAllowedLinkHref(value) || !value.startsWith("/")) {
            return "Use a site path starting with /.";
          }
          if (value === `/blogs/${parent.fromSlug}`) {
            return "A redirect cannot point to itself.";
          }
          return true;
        }),
    }),
  ],
  preview: {
    select: {
      fromSlug: "fromSlug",
      destinationType: "destinationType",
      toPath: "toPath",
      toPostTitle: "toPost.title",
    },
    prepare({ fromSlug, destinationType, toPath, toPostTitle }) {
      const dest =
        destinationType === "path"
          ? toPath
          : toPostTitle
            ? `post: ${toPostTitle}`
            : "post";
      return {
        title: fromSlug ? `/blogs/${fromSlug}` : "Redirect",
        subtitle: `→ ${dest ?? "…"}`,
      };
    },
  },
});
