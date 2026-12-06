import { TrashIcon, UnpublishIcon } from "@sanity/icons";
import { useCallback, useEffect, useState } from "react";
import {
  type DocumentActionComponent,
  type DocumentActionDescription,
  useClient,
  useDocumentOperation,
} from "sanity";

type LinkingPost = {
  title: string;
  slug: string;
};

function useInboundLinks(slug: string | undefined, documentId: string | undefined) {
  const client = useClient({ apiVersion: "2025-01-01" });
  const [links, setLinks] = useState<LinkingPost[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!slug) {
        setLinks([]);
        return;
      }
      setLoading(true);
      try {
        const needle = `/blogs/${slug}`;
        const posts = await client.fetch<
          { title: string; slug: string; haystack: string }[]
        >(
          `*[
            _type == "post" &&
            !(_id in path("drafts.**")) &&
            defined(slug.current) &&
            slug.current != $slug
          ]{
            title,
            "slug": slug.current,
            "haystack": pt::text(overview) + " " +
              pt::text(overviewCallout) + " " +
              pt::text(sections[].body) + " " +
              pt::text(sections[].callout) + " " +
              pt::text(sections[].closing) + " " +
              pt::text(perspectiveBody) + " " +
              pt::text(perspectiveCta.lead) + " " +
              pt::text(perspectiveCta.body) + " " +
              pt::text(faqItems[].answer) + " " +
              pt::text(disclaimer)
          }`,
          { slug },
        );
        if (cancelled) return;
        setLinks(
          posts
            .filter((post) => post.haystack?.includes(needle))
            .map((post) => ({ title: post.title, slug: post.slug })),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [client, slug, documentId]);

  return { links, loading };
}

function buildDialogMessage(links: LinkingPost[], mode: "unpublish" | "delete") {
  const lines =
    links.length === 0
      ? ["No other published posts appear to link here."]
      : [
          "These published posts still link here:",
          ...links.map((post) => `• ${post.title} (/blogs/${post.slug})`),
          "",
          "Add a redirect for the old slug first when you can.",
        ];

  if (mode === "delete") {
    lines.push(
      "",
      "Prefer unpublish over delete so you can restore the post later.",
    );
  }

  lines.push("", "You can continue if this is urgent.");
  return lines.join("\n");
}

export const warnOnUnpublishAction: DocumentActionComponent = (props) => {
  const { id, type, published, onComplete } = props;
  const { unpublish } = useDocumentOperation(id, type);
  const slug = (props.draft || props.published)?.slug as
    | { current?: string }
    | undefined;
  const { links, loading } = useInboundLinks(slug?.current, id);
  const [dialogOpen, setDialogOpen] = useState(false);

  const onHandle = useCallback(() => {
    setDialogOpen(true);
  }, []);

  if (!published || unpublish.disabled) {
    return null;
  }

  const action: DocumentActionDescription = {
    label: "Unpublish…",
    icon: UnpublishIcon,
    tone: "critical",
    disabled: loading || Boolean(unpublish.disabled),
    title: loading ? "Checking inbound links…" : "Unpublish this post",
    onHandle,
    dialog: dialogOpen
      ? {
          type: "confirm",
          message: buildDialogMessage(links, "unpublish"),
          onConfirm: () => {
            unpublish.execute();
            setDialogOpen(false);
            onComplete();
          },
          onCancel: () => setDialogOpen(false),
        }
      : undefined,
  };

  return action;
};

export const warnOnDeleteAction: DocumentActionComponent = (props) => {
  const { id, type, onComplete } = props;
  const { delete: deleteOp } = useDocumentOperation(id, type);
  const slug = (props.draft || props.published)?.slug as
    | { current?: string }
    | undefined;
  const { links, loading } = useInboundLinks(slug?.current, id);
  const [dialogOpen, setDialogOpen] = useState(false);

  const onHandle = useCallback(() => {
    setDialogOpen(true);
  }, []);

  if (deleteOp.disabled) {
    return null;
  }

  const action: DocumentActionDescription = {
    label: "Delete…",
    icon: TrashIcon,
    tone: "critical",
    disabled: loading || Boolean(deleteOp.disabled),
    title: loading ? "Checking inbound links…" : "Delete this post",
    onHandle,
    dialog: dialogOpen
      ? {
          type: "confirm",
          message: buildDialogMessage(links, "delete"),
          onConfirm: () => {
            deleteOp.execute();
            setDialogOpen(false);
            onComplete();
          },
          onCancel: () => setDialogOpen(false),
        }
      : undefined,
  };

  return action;
};
