import { contractIds, getContract } from "@skryensya/core/registry";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * WHAT THIS BINDING OWES ITS OWN SUITE, checked against the two lists that already exist: the registry (which enhancers
 * ship) and the contracts (which events a page may listen for).
 *
 * Authored markup has no callback to pass, so an event is the only way a page hears about state, and it fails silently: a
 * renamed or undispatched event is a listener that never runs. Five enhancers and a dozen events had no test here before
 * this file, and nothing said so.
 *
 * IT READS SOURCE, so it proves a test NAMES an event, not that the assertion is a good one. That is enough for its job,
 * which is making a new enhancer or event with no test at all fail on the day it is added.
 */
const src = import.meta.dirname;
const coreSrc = join(src, "../../core/src");
const isTest = (file: string) => /\.test\.(ts|svelte)$/.test(file);
const readAll = (dir: string, keep: (file: string) => boolean) =>
  readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(ts|svelte)$/.test(file) && keep(file))
    .map((file) => readFileSync(join(dir, file), "utf8"))
    .join("\n");

const tests = readAll(src, (file) => isTest(file) && file !== "coverage.test.ts");
const vanilla = readAll(src, (file) => !isTest(file));
const core = readAll(coreSrc, (file) => !isTest(file));

/*
 * EVENTS THE CONTRACT DECLARES AND THIS BINDING DOES NOT DISPATCH, with what a page listens to instead. All three are a
 * plain `<button>` in the emitted markup and none has an enhancer, so its native `click` is the whole channel. Adding to
 * this list is a decision to give authored markup less than React has: say why.
 */
const NATIVE_CLICK_INSTEAD: Readonly<Record<string, string>> = {
  "pagination.pageChange": "click on the page control; which page comes next is the page's own state",
  "table.sortChange": "click on [data-sk-table-sort-button]; sorting the rows is the page's",
  "tag.remove": "click on .sk-tag__remove; removing the tag is the page's",
};

type Declared = { readonly id: string; readonly name: string; readonly spellings: readonly string[] };

/** Every way source can name an event: the literal, `fooEvents.key`, and a const that aliases either. */
function spellingsOf(name: string, key: string): string[] {
  const consts = [...core.matchAll(/export const (\w+(?:Events|Commands)) = \{([\s\S]*?)\n\} as const/g)]
    .filter(([, , body]) => body!.includes(`"${name}"`))
    .map(([, owner]) => `${owner}.${key}`);
  /* Tour writes its events inside the contract and publishes `tourEvents = tourContract.events`. */
  for (const [, alias, contract] of core.matchAll(/export const (\w+) = (\w+Contract)\.events;/g)) {
    const at = core.indexOf(`export const ${contract} = {`);
    const end = core.indexOf("satisfies ComponentContract", at);
    if (at >= 0 && core.slice(at, end).includes(`"${name}"`)) consts.push(`${alias}.${key}`);
  }
  const aliases = consts.flatMap((ref) =>
    [...vanilla.matchAll(/export const (\w+) = ([\w.]+);/g)].filter(([, , value]) => value === ref).map(([, alias]) => alias!),
  );
  return [`"${name}"`, ...consts, ...aliases];
}

const declared: readonly Declared[] = contractIds().flatMap((id) =>
  Object.entries(getContract(id)!.events ?? {}).map(([key, name]) => ({ id: `${id}.${key}`, name, spellings: spellingsOf(name, key) })),
);
const names = (source: string, event: Declared) => event.spellings.some((spelling) => source.includes(spelling));

describe("every enhancer the registry ships has a test", () => {
  it("imports each registered module from some test in this package", () => {
    const registry = readFileSync(join(src, "runtime/registry.ts"), "utf8");
    const modules = [...new Set([...registry.matchAll(/import\("\.\.\/components\/([\w-]+)\.js"\)/g)].map(([, name]) => name!))];
    expect(modules.length).toBeGreaterThan(60);
    /* `public-exports.test.ts` imports by package subpath, so it never counts here: importing a mount is not testing it. */
    expect(modules.filter((name) => !tests.includes(`"./${name}.js"`))).toEqual([]);
  });
});

describe("every event a contract declares is heard by a test", () => {
  it("found the contracts' events", () => {
    expect(declared.length).toBeGreaterThan(60);
  });

  it("names each one in a test, unless this binding leaves it to a native click", () => {
    const untested = declared.filter((event) => !(event.id in NATIVE_CLICK_INSTEAD) && !names(tests, event));
    expect(untested.map(({ id, name }) => `${id} (${name})`)).toEqual([]);
  });

  it("keeps the native-click list true: each entry is declared, and still not dispatched here", () => {
    const stale = Object.keys(NATIVE_CLICK_INSTEAD).filter((id) => {
      const event = declared.find((each) => each.id === id);
      return !event || names(vanilla, event);
    });
    expect(stale).toEqual([]);
  });
});

describe("the README", () => {
  it("documents every function the auto entry point is for", () => {
    const readme = readFileSync(join(src, "../README.md"), "utf8");
    const auto = readFileSync(join(src, "auto.ts"), "utf8");
    /* The three mount-authoring helpers are for writing an enhancer or tearing down one root, not for a page. */
    const authoring = new Set(["createConnectMount", "destroyEnhancer", "destroyMount"]);
    const mounting = auto.slice(0, auto.indexOf("export { createConnectMount"));
    const published = [
      ...[...mounting.matchAll(/export async function (\w+)/g)].map(([, name]) => name!),
      ...[...mounting.matchAll(/export \{([^}]+)\}/g)].flatMap(([, list]) => list!.split(",").map((name) => name.trim())),
    ].filter((name) => !authoring.has(name));
    expect(published.length).toBeGreaterThan(3);
    expect(published.filter((name) => !readme.includes(`\`${name}(`))).toEqual([]);
  });

  it("names the components that leave their event to a native click", () => {
    const readme = readFileSync(join(src, "../README.md"), "utf8");
    for (const id of Object.keys(NATIVE_CLICK_INSTEAD)) expect(readme.toLowerCase(), id).toContain(id.split(".")[0]);
  });
});

describe("every event this binding dispatches is in a contract", () => {
  /* Not a component's promise to a page: one keeps two copies of a list in step, the other is the storage helper's own. */
  const INTERNAL = new Set(["sk:navlistgroupchange", "sk:storagechange"]);

  it("spells no event a contract does not declare", () => {
    const published = new Set(declared.map(({ name }) => name));
    const literals = new Set([...vanilla.matchAll(/["'](sk:[a-z]+)["']/g)].map(([, name]) => name!));
    expect([...literals].filter((name) => !published.has(name) && !INTERNAL.has(name))).toEqual([]);
  });
});
