import { BoltIcon, EarthGlobeIcon } from "@sanity/icons";
import { visionTool } from "@sanity/vision";
import {
  defineConfig,
  type DocumentActionComponent,
  type DocumentActionsResolver,
} from "sanity";
import { structureTool } from "sanity/structure";
import { createOpenPreviewAction } from "./actions/openPreview";
import {
  warnOnDeleteAction,
  warnOnUnpublishAction,
} from "./actions/requireRedirectWarning";
import { schemaTypes } from "./schemas";

const projectId = process.env.SANITY_STUDIO_PROJECT_ID || "yourProjectId";

function postDocumentActions(
  dataset: "staging" | "production",
): DocumentActionsResolver {
  const openPreview = createOpenPreviewAction(dataset);
  return (prev, context) => {
    if (context.schemaType !== "post") return prev;
    const without = prev.filter((action: DocumentActionComponent) => {
      const name = (action as DocumentActionComponent & { action?: string })
        .action;
      return name !== "unpublish" && name !== "delete";
    });
    return [
      ...without,
      openPreview,
      warnOnUnpublishAction,
      warnOnDeleteAction,
    ];
  };
}

function workspaceConfig(options: {
  name: string;
  title: string;
  subtitle: string;
  dataset: "staging" | "production";
  basePath: string;
  icon: typeof EarthGlobeIcon;
}) {
  return {
    name: options.name,
    title: options.title,
    subtitle: options.subtitle,
    projectId,
    dataset: options.dataset,
    basePath: options.basePath,
    icon: options.icon,
    plugins: [structureTool(), visionTool()],
    schema: {
      types: schemaTypes,
    },
    document: {
      actions: postDocumentActions(options.dataset),
    },
  };
}

export default defineConfig([
  workspaceConfig({
    name: "production",
    title: "Production",
    subtitle: "Live SEO content — edit carefully",
    dataset: "production",
    basePath: "/production",
    icon: EarthGlobeIcon,
  }),
  workspaceConfig({
    name: "staging",
    title: "Staging",
    subtitle: "Developer testing only",
    dataset: "staging",
    basePath: "/staging",
    icon: BoltIcon,
  }),
]);
