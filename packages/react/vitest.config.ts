import { configDefaults, defineConfig } from "vitest/config";

const exclude = [...configDefaults.exclude, "dist/**"];
/** Hides `window` to render as a server does, which a VM context does not allow. */
const ownProcess = ["src/portal.test.tsx"];

export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
    /*
     * 15s, against Vitest's 5s default, because that default is meant for a unit test that runs in
     * milliseconds and here almost none of them are: they mount a component in jsdom and drive a Zag
     * machine, whose listeners attach behind `raf` + `raf` + `setTimeout(0)` chains, so every `waitFor`
     * waits several real event-loop turns.
     *
     * MEASURED, not eyeballed. With the machine quiet, this package's slowest test takes 2575ms:
     * already 51% of the 5s budget, a 2x margin. With something else using the CPU (a Playwright run
     * alongside, a build) the same tests go from 13 to 249 above 500ms, with peaks of 35s. That is when
     * six different tests started failing on timeout on every run, never the same ones, in unrelated
     * components: accordion, calendar, select, sidebar, storage, and on the next one color-picker,
     * date-picker, tooltip. That is not a bug, it is contention, and a suite that goes red depending on
     * what is running alongside teaches people to ignore red.
     *
     * IT DOES NOT HIDE A HANG: a genuinely hung test never finishes, so 15s instead of 5s only changes
     * how long we wait before saying so, not whether we say it. What it does buy is that the result
     * stops depending on the machine's load.
     */
    testTimeout: 15_000,
    /*
     * `vmForks`: every file still gets a clean jsdom, but the process that loaded jsdom is reused, instead of
     * loading it again for each file. MEASURED on React's 115 files with two workers: 331s of CPU before,
     * between 117s and 182s after in three runs, same tests. `isolate: false` is far cheaper still and
     * is NOT an option: run in random order, files broke each other (14 failures in React, a different one per
     * order in Vanilla).
     */
    projects: [
      { extends: true, test: { name: "dom", pool: "vmForks", exclude: [...exclude, ...ownProcess] } },
      { extends: true, test: { name: "own-process", include: ownProcess, exclude } },
    ],
  },
});
