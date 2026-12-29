import type { Rule } from "eslint";
import type { JSXOpeningElement } from "estree-jsx";
import { contractData } from "../contract-data.js";
import { attribute, hasSpread, kitComponent, writtenValues } from "../jsx.js";

/*
 * A PROJECT'S OWN NORMS. The contract says what a component can do; a project may want less of it. The
 * rule has no opinion, so no preset turns it on.
 *
 * A setting that names nothing real stops the run instead of doing nothing: a norm with a typo in it
 * would pass every file, which looks the same as every file following it.
 */

type Value = string | boolean | number;
type Restriction = readonly Value[] | { readonly allow: readonly Value[]; readonly message?: string };
type Settings = Readonly<Record<string, Readonly<Record<string, Restriction>>>>;

const allowedBy = (restriction: Restriction): readonly Value[] => ("allow" in restriction ? restriction.allow : restriction);
const quoted = (values: readonly unknown[]) => values.map((value) => JSON.stringify(value)).join(", ");

function checkSettings(settings: Settings): void {
  const fail = (message: string): never => {
    throw new Error(`skryensya/restrict-options: ${message}`);
  };
  for (const [component, props] of Object.entries(settings)) {
    const options = Object.hasOwn(contractData.options, component) ? contractData.options[component]! : fail(`the kit has no component "${component}".`);
    for (const [prop, restriction] of Object.entries(props)) {
      const facts = Object.hasOwn(options, prop) ? options[prop]! : fail(`"${prop}" is not an option of ${component}. It has: ${Object.keys(options).join(", ")}.`);
      const unknown = allowedBy(restriction).filter((value) => facts.values && !facts.values.includes(String(value)));
      if (unknown.length > 0) fail(`${component} ${prop} never takes ${quoted(unknown)}. It takes: ${quoted(facts.values!)}.`);
    }
  }
}

const values = { type: "array", items: { type: ["string", "boolean", "number"] }, minItems: 1, uniqueItems: true } as const;

export const restrictOptions: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Allow only the option values this project has chosen" },
    messages: {
      written: "This project does not use <{{component}} {{prop}}={{value}}>. Allowed: {{allowed}}.{{message}}",
      byDefault: "<{{component}}> without {{prop}} is {{value}}, which this project does not use. Allowed: {{allowed}}.{{message}}",
    },
    schema: [
      {
        type: "object",
        additionalProperties: {
          type: "object",
          additionalProperties: {
            anyOf: [
              values,
              { type: "object", properties: { allow: values, message: { type: "string" } }, required: ["allow"], additionalProperties: false },
            ],
          },
        },
      },
    ],
  },
  create(context) {
    const settings = (context.options[0] ?? {}) as Settings;
    checkSettings(settings);

    return {
      JSXOpeningElement(raw: unknown) {
        const element = raw as JSXOpeningElement;
        const component = kitComponent(context, element);
        if (!component || !Object.hasOwn(settings, component)) return;

        for (const [prop, restriction] of Object.entries(settings[component]!)) {
          const allowed = allowedBy(restriction);
          const report = (node: unknown, messageId: string, value: unknown) =>
            context.report({
              node: node as never,
              messageId,
              data: {
                component,
                prop,
                value: JSON.stringify(value),
                allowed: quoted(allowed),
                message: "message" in restriction && restriction.message ? ` ${restriction.message}` : "",
              },
            });

          const fallback = contractData.options[component]![prop]!.default;
          const defaultIsOut = fallback !== undefined && !allowed.includes(fallback);
          const written = attribute(element, prop);
          if (!written) {
            if (defaultIsOut && !hasSpread(element)) report(element.name, "byDefault", fallback);
            continue;
          }
          for (const value of new Set(writtenValues(written))) {
            if (value === undefined) {
              if (defaultIsOut) report(written, "byDefault", fallback);
            } else if (!allowed.includes(value as Value)) report(written, "written", value);
          }
        }
      },
    };
  },
};
