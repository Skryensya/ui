import type { Rule } from "eslint";
import type { JSXOpeningElement } from "estree-jsx";
import { contractData } from "../contract-data.js";
import { attribute, domTag, kitComponent, listed, staticValue } from "../jsx.js";

/**
 * Elements that bring the role's behaviour themselves, so the role on them is redundant or a refinement
 * the platform supports, not a promise nobody keeps.
 */
const NATIVE: Readonly<Record<string, readonly string[]>> = {
  dialog: ["dialog", "alertdialog"],
  fieldset: ["radiogroup"],
  hr: ["separator"],
  meter: ["meter"],
  option: ["option"],
  progress: ["progressbar"],
  select: ["listbox", "combobox"],
};
const NATIVE_INPUT: Readonly<Record<string, readonly string[]>> = {
  checkbox: ["checkbox", "switch"],
  radio: ["radio"],
  range: ["slider"],
};

function isNative(element: JSXOpeningElement, tag: string, role: string): boolean {
  if (tag !== "input") return Boolean(NATIVE[tag]?.includes(role));
  return Boolean(NATIVE_INPUT[String(staticValue(attribute(element, "type")))]?.includes(role));
}

export const noHandrolledWidget: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: { description: "Disallow writing by hand an ARIA role the kit ships a component for" },
    messages: {
      handrolled:
        'role="{{role}}" on <{{name}}> promises keyboard, focus and state behaviour nothing here provides. Use {{owners}}.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(raw: unknown) {
        const element = raw as JSXOpeningElement;
        const written = attribute(element, "role");
        const role = staticValue(written);
        if (typeof role !== "string" || !Object.hasOwn(contractData.roles, role)) return;
        const owners = contractData.roles[role]!;

        /* A separator that takes focus is a splitter, another pattern: Separator is only the line. */
        if (role === "separator" && attribute(element, "tabIndex")) return;

        const tag = domTag(element);
        const name = tag ?? kitComponent(context, element);
        /* Someone else's component: what it does with `role` is not visible from here. */
        if (!name) return;
        if (tag ? isNative(element, tag, role) : owners.some((owner) => name.startsWith(owner.name))) return;

        context.report({ node: written as never, messageId: "handrolled", data: { role, name, owners: listed(owners) } });
      },
    };
  },
};
