/*
 * One file, `dist/index.js`, with the contract facts inlined as data: linting an app must not load every
 * contract and state machine in Core, and the published plugin then needs nothing but ESLint.
 *
 * Two passes. The first bundles `contract-data.ts` and runs it, here, against the real contracts; the
 * second bundles the plugin with that module replaced by what it computed.
 */
import { build } from "esbuild";
import { rmSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const source = join(root, "src/contract-data.ts");
rmSync(join(root, "dist"), { recursive: true, force: true });

const derived = await build({ entryPoints: [source], bundle: true, write: false, platform: "node", format: "esm" });
const code = Buffer.from(derived.outputFiles[0]!.contents).toString("base64");
const { contractData } = (await import(`data:text/javascript;base64,${code}`)) as { contractData: unknown };

await build({
  entryPoints: [join(root, "src/index.ts")],
  outfile: join(root, "dist/index.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  legalComments: "none",
  plugins: [
    {
      name: "inline-contract-data",
      setup(context) {
        context.onLoad({ filter: /contract-data\.ts$/ }, () => ({
          contents: `export const contractData = ${JSON.stringify(contractData)};`,
          loader: "js",
        }));
      },
    },
  ],
});
console.log("✓ dist/index.js");
