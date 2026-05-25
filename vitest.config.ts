import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    alias: {
      "@raycast/api": fileURLToPath(
        new URL("./src/test-support/raycast-api.ts", import.meta.url),
      ),
    },
  },
});
