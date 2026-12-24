import { defineConfig } from "cypress";

const baseUrl = process.env.CYPRESS_BASE_URL ?? "http://localhost:8080";

export default defineConfig({
  e2e: {
    baseUrl,
    expose: {
      API_URL: process.env.CYPRESS_API_URL ?? `${baseUrl}/api`,
      shardIndex: process.env.CYPRESS_shardIndex ?? "1",
    },
    video: false,
    screenshotOnRunFailure: true,
    watchForFileChanges: true,
  },
});
