import { defineConfig } from "vitest/config";

/* The variable beats `maxWorkers` below, and `pnpm check` sets it (scripts/heavy.ts): these files must stay alone. */
delete process.env.VITEST_MAX_WORKERS;

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // Manifest builds are CPU-heavy; concurrent files contend and exceed the setup timeout.
    maxWorkers: 1,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
