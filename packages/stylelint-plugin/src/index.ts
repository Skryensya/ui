import stylelint, { type Rule } from "stylelint";
import { closest } from "./closest.js";
import { hookData } from "./hook-data.js";

/*
 * TWO WAYS AN OVERRIDE DOES NOTHING, and CSS reports neither: the hook does not exist, or the kit writes
 * it itself. Both rules look at `--sk-*` alone; every other custom property is the app's.
 *
 * An app may keep properties of its own under `--sk-`, and those work. So an unknown name is reported only
 * when it can be shown to be a mistake: it sits in a component's namespace, or it is a hook misspelled.
 */

const known = new Set(hookData.known);
const output = new Set(hookData.output);
const url = "https://github.com/Skryensya/ui/tree/main/packages/stylelint-plugin#rules";

/** A name Sass builds (`--sk-#{$x}`) cannot be read from here. */
const isHook = (name: string) => /^--sk-[\w-]+$/.test(name);

const knownName = "skryensya/known-styling-hooks";
const knownMessages = stylelint.utils.ruleMessages(knownName, {
  rejected: (name: string, meant: string) =>
    meant
      ? `"${name}" is not a styling hook, so nothing in the kit reads it. Did you mean "${meant}"?`
      : `"${name}" is not a styling hook, so nothing in the kit reads it. For a property of your own, use another prefix than "--sk-".`,
});

const knownStylingHooks: Rule = (primary) => (root, result) => {
  if (!stylelint.utils.validateOptions(result, knownName, { actual: primary, possible: [true] })) return;
  root.walkDecls((node) => {
    const used = [...node.value.matchAll(/var\(\s*(--sk-[\w-]+)(?=\s*[,)])/g)].map((match) => match[1]!);
    for (const name of new Set([node.prop, ...used])) {
      if (!isHook(name) || known.has(name)) continue;
      const meant = closest(name, hookData.known);
      if (!meant && !hookData.namespaces.some((namespace) => name.startsWith(namespace))) continue;
      stylelint.utils.report({
        ruleName: knownName,
        result,
        node,
        word: name,
        message: knownMessages.rejected(name, meant ?? ""),
      });
    }
  });
};
knownStylingHooks.ruleName = knownName;
knownStylingHooks.messages = knownMessages;
knownStylingHooks.meta = { url };

const outputName = "skryensya/no-output-hook-override";
const outputMessages = stylelint.utils.ruleMessages(outputName, {
  rejected: (name: string) => `The kit writes "${name}" while the component runs, so a value given here is written over. It is there to be read.`,
});

const noOutputHookOverride: Rule = (primary) => (root, result) => {
  if (!stylelint.utils.validateOptions(result, outputName, { actual: primary, possible: [true] })) return;
  root.walkDecls(/^--sk-/, (node) => {
    if (!output.has(node.prop)) return;
    stylelint.utils.report({ ruleName: outputName, result, node, word: node.prop, message: outputMessages.rejected(node.prop) });
  });
};
noOutputHookOverride.ruleName = outputName;
noOutputHookOverride.messages = outputMessages;
noOutputHookOverride.meta = { url };

const plugins: stylelint.Plugin[] = [
  stylelint.createPlugin(knownName, knownStylingHooks),
  stylelint.createPlugin(outputName, noOutputHookOverride),
];

export default plugins;
