import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: "tests/start-mongo.ts",
    // The first run downloads MongoDB, and password hashing is slow on purpose.
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
