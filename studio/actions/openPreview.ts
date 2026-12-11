import { LaunchIcon } from "@sanity/icons";
import type { DocumentActionComponent } from "sanity";

function previewBaseUrl(): string {
  return (
    process.env.SANITY_STUDIO_PREVIEW_URL?.replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

function datasetFromLocation(): "staging" | "production" {
  if (typeof window !== "undefined") {
    const path = window.location.pathname;
    if (path.includes("/staging")) return "staging";
  }
  return "production";
}

export function createOpenPreviewAction(
  datasetHint?: "staging" | "production",
): DocumentActionComponent {
  const OpenPreview: DocumentActionComponent = (props) => {
    if (props.type !== "post") return null;

    const dataset = datasetHint ?? datasetFromLocation();
    const id = props.id.replace(/^drafts\./, "");
    const url = `${previewBaseUrl()}/preview?id=${encodeURIComponent(id)}&dataset=${encodeURIComponent(dataset)}`;

    return {
      label: "Open preview",
      icon: LaunchIcon,
      onHandle: () => {
        window.open(url, "_blank", "noopener,noreferrer");
        props.onComplete();
      },
    };
  };

  return OpenPreview;
}
