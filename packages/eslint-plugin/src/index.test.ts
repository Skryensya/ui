import { Linter } from "eslint";
import { describe, expect, it } from "vitest";
import raw from "@skryensya/core/install-manifest.json" with { type: "json" };
import { KIT_ROLES } from "@skryensya/core/kit-roles";
import { contractData } from "./contract-data.js";
import plugin from "./index.js";

const code = `import { Button } from "@skryensya/react";
export const view = <Button iconOnly><i className="sk-tabs__list" /></Button>;`;
const lint = (config: Linter.Config[]) => new Linter().verify(code, config, "view.jsx").map(({ ruleId, severity }) => [ruleId, severity]);

describe("the presets", () => {
  /* The preset picks no files, so the test names the one it lints. */
  const files: Linter.Config = { files: ["**/*.jsx"] };

  it("recommended separates what is broken from what will drift", () => {
    expect(lint([files, ...plugin.configs.recommended])).toEqual([
      ["skryensya/icon-only-needs-name", 2],
      ["skryensya/no-handwritten-anatomy", 1],
    ]);
  });

  it("strict makes every rule the kit has an opinion on an error", () => {
    expect(lint([files, ...plugin.configs.strict]).map(([, severity]) => severity)).toEqual([2, 2]);
    expect(Object.keys(plugin.configs.strict[0]!.rules!).sort()).toEqual(Object.keys(plugin.rules!).filter((rule) => rule !== "restrict-options").map((rule) => `skryensya/${rule}`).sort());
  });
});

describe("the facts read from the contracts", () => {
  it("covers every icon-only control, by the props the binding takes", () => {
    const covered = Object.entries(contractData.iconOnly).map(([name, rules]) => [name, ...rules.map(({ option }) => option)]);
    expect(covered.sort()).toEqual([
      ["Button", "iconOnly"],
      ["Menu", "triggerIconOnly"],
      ["Popover", "triggerIconOnly"],
      ["Vaul.Close", "iconOnly"],
      ["Vaul.Trigger", "iconOnly"],
      ["Window", "triggerIconOnly"],
    ]);
  });

  it("has a component to suggest for every role", () => {
    expect(Object.keys(contractData.roles).sort()).toEqual(Object.keys(KIT_ROLES).sort());
  });

  it("only ever suggests a component from the entry that exports it", () => {
    const manifest = Object.values(raw) as unknown as { react: { entry: string; names: string[] } | null }[];
    const exported = new Set(manifest.flatMap(({ react }) => (react ? react.names.map((name) => `${react.entry}#${name}`) : [])));
    const suggested = [...Object.values(contractData.roles), ...Object.values(contractData.parts)].flat();
    expect(suggested.map(({ name, entry }) => `${entry}#${name}`).filter((id) => !exported.has(id))).toEqual([]);
  });
});
