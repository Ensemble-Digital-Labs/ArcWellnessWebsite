import { BoltIcon, EarthGlobeIcon } from "@sanity/icons";
import { visionTool } from "@sanity/vision";
import {
  defineConfig,
  type DocumentActionComponent,
  type DocumentActionsResolver,
} from "sanity";
import { structureTool } from "sanity/structure";
import {
  warnOnDeleteAction,
  warnOnUnpublishAction,
} from "./actions/requireRedirectWarning";
import { schemaTypes } from "./schemas";

const projectId = process.env.SANITY_STUDIO_PROJECT_ID || "yourProjectId";

const postDocumentActions: DocumentActionsResolver = (prev, context) => {
  if (context.schemaType !== "post") return prev;
  const without = prev.filter((action: DocumentActionComponent) => {
    const name = (action as DocumentActionComponent & { action?: string })
      .action;
    return name !== "unpublish" && name !== "delete";
  });
  return [...without, warnOnUnpublishAction, warnOnDeleteAction];
};

function workspaceConfig(options: {
  name: string;
  title: string;
  subtitle: string;
  dataset: string;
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
      actions: postDocumentActions,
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
