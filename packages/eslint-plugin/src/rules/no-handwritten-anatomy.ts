import type { Rule } from "eslint";
import type { JSXOpeningElement } from "estree-jsx";
import { contractData } from "../contract-data.js";
import { attribute, domTag, listed, writtenClasses } from "../jsx.js";

/*
 * NOT because part classes are private: they are public and permanent (decisions 2 and 7), and a
 * stylesheet may target them. In React the binding is what writes them, so the same anatomy typed by
 * hand is a copy that stops matching the day the component changes.
 */
export const noHandwrittenAnatomy: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow rebuilding a component's anatomy from its part classes in React" },
    messages: {
      handwritten: '"{{part}}" is a part of {{owners}}. Render the component instead of copying its markup.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(raw: unknown) {
        const element = raw as JSXOpeningElement;
        if (!domTag(element)) return;
        const written = attribute(element, "className");
        for (const part of new Set(writtenClasses(written))) {
          if (!Object.hasOwn(contractData.parts, part)) continue;
          context.report({ node: written as never, messageId: "handwritten", data: { part, owners: listed(contractData.parts[part]!) } });
        }
      },
    };
  },
};
