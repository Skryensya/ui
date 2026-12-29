import type { ESLint, Linter } from "eslint";
import { iconOnlyNeedsName } from "./rules/icon-only-needs-name.js";
import { noHandrolledWidget } from "./rules/no-handrolled-widget.js";
import { noHandwrittenAnatomy } from "./rules/no-handwritten-anatomy.js";

const rules = {
  "icon-only-needs-name": iconOnlyNeedsName,
  "no-handrolled-widget": noHandrolledWidget,
  "no-handwritten-anatomy": noHandwrittenAnatomy,
};

type Severities = Record<keyof typeof rules, Linter.StringSeverity>;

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
    /** Every rule is an error. */
    strict: preset("strict", {
      "icon-only-needs-name": "error",
      "no-handrolled-widget": "error",
      "no-handwritten-anatomy": "error",
    }),
  },
});

export default plugin;
