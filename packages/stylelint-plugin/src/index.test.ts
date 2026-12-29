import scss from "postcss-scss";
import stylelint from "stylelint";
import { describe, expect, it } from "vitest";
import { hookData } from "./hook-data.js";
import recommended from "./recommended.js";

const lint = async (code: string) => {
  const { results } = await stylelint.lint({ code, config: { ...recommended, customSyntax: scss as never } });
  return results[0]!.warnings.map(({ rule, text, line, column }) => ({ rule, text, at: `${line}:${column}` }));
};

describe("known-styling-hooks", () => {
  it("accepts the kit's hooks and every property that is not its", async () => {
    expect(await lint(`.a { --sk-button-bg: red; --sk-scrollbar-size: 4px; --mine: 1px; color: var(--sk-button-fg, var(--mine)); }`)).toEqual([]);
  });

  it("names the hook that was meant", async () => {
    expect(await lint(`.a {\n  --sk-button-raduis: 4px;\n}`)).toEqual([
      {
        rule: "skryensya/known-styling-hooks",
        text: '"--sk-button-raduis" is not a styling hook, so nothing in the kit reads it. Did you mean "--sk-button-radius"? (skryensya/known-styling-hooks)',
        at: "2:3",
      },
    ]);
  });

  it("leaves alone a property the app keeps under the kit's prefix", async () => {
    expect(await lint(`.a { --sk-checkout-summary-offset: 4px; top: var(--sk-checkout-summary-offset); }`)).toEqual([]);
  });

  it("catches a misspelled component", async () => {
    expect((await lint(`.a { --sk-buton-bg: red; }`))[0]!.text).toContain('"--sk-button-bg"');
  });

  it("suggests another prefix when the namespace is the kit's and nothing is close", async () => {
    expect((await lint(`.a { --sk-button-checkout-summary: 4px; }`))[0]!.text).toContain("use another prefix");
  });

  it("reads var() too, inside other functions and fallbacks", async () => {
    expect(await lint(`.a { width: calc(1px + var(--mine, var(--sk-button-heigth))); }`)).toHaveLength(1);
  });

  it("stays silent on a name Sass builds", async () => {
    expect(await lint(".a { --sk-#{$part}-bg: red; color: var(--sk-button-#{$part}); }")).toEqual([]);
  });
});

describe("no-output-hook-override", () => {
  it("reports giving one a value, not reading it", async () => {
    const found = await lint(`.a { --sk-resizable-size: 10px; width: var(--sk-resizable-size); }`);
    expect(found.map(({ rule }) => rule)).toEqual(["skryensya/no-output-hook-override"]);
  });
});

it("knows the hooks of contracts and of patterns that have none", () => {
  expect(hookData.known.length).toBeGreaterThan(1300);
  expect(hookData.known).toEqual(expect.arrayContaining(["--sk-button-bg", "--sk-grip-bg"]));
  expect(hookData.output.length).toBeGreaterThan(0);
});
