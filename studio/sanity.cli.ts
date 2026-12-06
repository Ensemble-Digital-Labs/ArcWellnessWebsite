import { defineCliConfig } from "sanity/cli";

const projectId = process.env.SANITY_STUDIO_PROJECT_ID || "yourProjectId";

export default defineCliConfig({
  api: {
    projectId,
    dataset: "production",
  },
  studioHost: "arc-wellness",
  deployment: {
    autoUpdates: false,
    appId: "muvxv78gko191dexfiqcv1sd",
  },
});
