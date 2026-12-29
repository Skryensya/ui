import type { ESLint, Linter } from "eslint";
import { iconOnlyNeedsName } from "./rules/icon-only-needs-name.js";
import { noHandrolledWidget } from "./rules/no-handrolled-widget.js";
import { noHandwrittenAnatomy } from "./rules/no-handwritten-anatomy.js";
import { restrictOptions } from "./rules/restrict-options.js";

const rules = {
  "icon-only-needs-name": iconOnlyNeedsName,
  "no-handrolled-widget": noHandrolledWidget,
  "no-handwritten-anatomy": noHandwrittenAnatomy,
  "restrict-options": restrictOptions,
};

/** `restrict-options` holds a project's own norms, so no preset can turn it on. */
type Severities = Record<Exclude<keyof typeof rules, "restrict-options">, Linter.StringSeverity>;

const base: ESLint.Plugin = { meta: { name: "@skryensya/eslint-plugin" }, rules };

/* No `files`: a preset must not make ESLint pick up files the project was not linting, nor choose its parser. */
const preset = (name: string, severities: Severities): Linter.Config[] => [
  {
    name: `skryensya/${name}`,
    plugins: { skryensya: base },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: Object.fromEntries(Object.entries(severities).map(([rule, severity]) => [`skryensya/${rule}`, severity])),
  },
];

const plugin: ESLint.Plugin & { configs: { recommended: Linter.Config[]; strict: Linter.Config[] } } = Object.assign(base, {
  configs: {
    /** What is broken for somebody is an error; what will drift is a warning. */
    recommended: preset("recommended", {
      "icon-only-needs-name": "error",
      "no-handrolled-widget": "error",
      "no-handwritten-anatomy": "warn",
    }),
    /** Every rule the kit has an opinion on is an error. */
    strict: preset("strict", {
      "icon-only-needs-name": "error",
      "no-handrolled-widget": "error",
      "no-handwritten-anatomy": "error",
    }),
  },
});

export default plugin;
