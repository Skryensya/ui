import type { ComponentContract } from "@skryensya/core/contract";
import { contracts } from "@skryensya/core/registry";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";

/*
 * EVERY `--sk-*` NAME THE KIT KNOWS, read from Core and never typed here. `scripts/build.ts` runs this
 * once and ships its result.
 *
 * The contracts are not enough: patterns (a scrollbar, a grip) have hooks and no contract, and a
 * binding writes a few names only its stylesheet reads. So a name is known when a contract declares it
 * OR a stylesheet of the kit mentions it.
 */

export type HookData = {
  readonly known: readonly string[];
  /** `--sk-button-`: the names a component or pattern of the kit claims, one per contract and stylesheet. */
  readonly namespaces: readonly string[];
  /** Written by a binding at runtime: readable, but a value given to one is written over. */
  readonly output: readonly string[];
};

const css = join(dirname(createRequire(import.meta.url).resolve("@skryensya/core/install-manifest.json")), "css");
const sheets = (readdirSync(css, { recursive: true }) as string[]).filter((file) => /\.s?css$/.test(file));

function inStylesheets(): string[] {
  return sheets.flatMap((file) => {
    const text = readFileSync(join(css, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    return [...text.matchAll(/(--sk-[\w-]*\w)\s*[:,)]/g)].map((match) => match[1]!);
  });
}

const all = Object.values(contracts) as readonly ComponentContract[];
const output = all.flatMap((contract) => contract.outputHooks ?? []);
const written = all.flatMap((contract) => Object.values(contract.options).flatMap((option) => option.styleProperty ?? []));

export const hookData: HookData = {
  known: [...new Set([...all.flatMap((contract) => contract.hooks ?? []), ...output, ...written, ...inStylesheets()])]
    .filter((name) => name.startsWith("--sk-"))
    .sort(),
  /* `components/button.frosted.css` is still Button's. */
  namespaces: [...new Set([...all.map(({ id }) => id), ...sheets.map((file) => basename(file).replace(/^_/, "").split(".")[0]!)])].map((name) => `--sk-${name}-`).sort(),
  output: [...new Set(output)].sort(),
};
