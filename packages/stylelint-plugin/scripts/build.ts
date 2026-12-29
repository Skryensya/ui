/*
 * The plugin and its preset, with the hook names inlined as data: what ships needs nothing but Stylelint.
 *
 * Two passes, as in `eslint-plugin`. The first bundles `hook-data.ts` and runs it against the real
 * contracts and stylesheets, from a file inside the package so it can resolve Core; the second bundles
 * the plugin with that module replaced by what it computed.
 */
import { build } from "esbuild";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = join(import.meta.dirname, "..");
const dist = join(root, "dist");
rmSync(dist, { recursive: true, force: true });

const derived = join(dist, "derive.mjs");
await build({ entryPoints: [join(root, "src/hook-data.ts")], outfile: derived, bundle: true, platform: "node", format: "esm" });
const { hookData } = (await import(pathToFileURL(derived).href)) as { hookData: unknown };
rmSync(derived);

await build({
  entryPoints: [join(root, "src/index.ts"), join(root, "src/recommended.ts")],
  outdir: dist,
  bundle: true,
  /* The preset imports the plugin's own file instead of carrying a second copy of the names. */
  splitting: true,
  platform: "node",
  format: "esm",
  target: "node20",
  legalComments: "none",
  external: ["stylelint"],
  plugins: [
    {
      name: "inline-hook-data",
      setup(context) {
        context.onLoad({ filter: /hook-data\.ts$/ }, () => ({ contents: `export const hookData = ${JSON.stringify(hookData)};`, loader: "js" }));
      },
    },
  ],
});
console.log("✓ dist/index.js, dist/recommended.js");
