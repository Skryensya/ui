import type { Rule } from "eslint";
import type { JSXElement, JSXOpeningElement } from "estree-jsx";
import { contractData, type IconOnlyRule } from "../contract-data.js";
import { attribute, hasSpread, kitComponent, mayHaveText, staticValue } from "../jsx.js";

/** Given and not provably empty: `aria-label=""` names nothing. */
const names = (element: JSXOpeningElement, prop: string): boolean => {
  const value = staticValue(attribute(element, prop));
  return value !== undefined && value !== null && value !== "" && value !== false;
};

function isNamed(node: JSXElement, rule: IconOnlyRule): boolean {
  const element = node.openingElement;
  if (hasSpread(element) || rule.names.some((prop) => names(element, prop))) return true;
  if (rule.content.some((slot) => (slot === "children" ? node.children.some(mayHaveText) : mayHaveText(attribute(element, slot)?.value)))) return true;
  if (!attribute(element, "asChild")) return false;
  /* The child is the control under `asChild`, so its own props name it. */
  return node.children.some(
    (child) => child.type === "JSXElement" && (hasSpread(child.openingElement) || rule.names.some((prop) => names(child.openingElement, prop))),
  );
}

export const iconOnlyNeedsName: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: { description: "Require an accessible name on a control that shows only an icon" },
    messages: {
      missing: "<{{component}} {{option}}> has no accessible name: it shows no text, so a screen reader announces an unnamed button. Give it {{names}}.",
    },
    schema: [],
  },
  create(context) {
    return {
      JSXElement(raw: unknown) {
        const node = raw as JSXElement;
        const component = kitComponent(context, node.openingElement);
        if (!component || !Object.hasOwn(contractData.iconOnly, component)) return;
        for (const rule of contractData.iconOnly[component]!) {
          if (staticValue(attribute(node.openingElement, rule.option)) !== true || isNamed(node, rule)) continue;
          context.report({
            node: node.openingElement as never,
            messageId: "missing",
            data: { component, option: rule.option, names: rule.names.join(" or ") },
          });
        }
      },
    };
  },
};
