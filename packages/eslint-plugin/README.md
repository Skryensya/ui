# @skryensya/eslint-plugin

ESLint rules for apps that use `@skryensya/react`. What they check is read from the kit's contracts when
the plugin is built, so a new part, role or icon-only option reaches the linter by being declared in Core.

Install it from the release, as the [root README](../../README.md#linting) shows. It needs ESLint 9 or later
with a flat config, and a parser that reads your files (`typescript-eslint` for `.tsx`).

```js
import skryensya from "@skryensya/eslint-plugin";

export default [
  ...skryensya.configs.recommended,
  // Change one rule for your project:
  { rules: { "skryensya/no-handwritten-anatomy": "off" } },
];
```

## Rules

| Rule | Reports | `recommended` | `strict` |
|---|---|---|---|
| `icon-only-needs-name` | An `iconOnly` Button (or `Vaul.Trigger`, `Vaul.Close`, and the `triggerIconOnly` of Menu, Popover and Window) with no accessible name | error | error |
| `no-handrolled-widget` | `role="dialog"`, `role="tablist"` and the other roles the kit ships a component for, written by hand | error | error |
| `no-handwritten-anatomy` | A component's part class (`sk-tabs__list`) typed on a DOM element instead of rendering the component | warn | error |

| `restrict-options` | An option value your project has decided not to use | off | off |

Which values exist is not checked: TypeScript already rejects `variant="loud"`.

## Your own norms

`restrict-options` narrows what a component may do in your project, or in one folder of it:

```js
export default [
  ...skryensya.configs.recommended,
  {
    files: ["src/checkout/**"],
    rules: {
      "skryensya/restrict-options": ["error", {
        Button: {
          appearance: ["plain", "tactile"],
          tone: { allow: ["neutral", "accent"], message: "Nothing is deleted in checkout." },
        },
      }],
    },
  },
];
```

Leaving a prop out counts as its default. A component, option or value that does not exist stops ESLint with
an error, so a typo cannot pass for a norm everyone follows.

## What it stays silent about

A value that is not written in the file is unknown, and unknown is never reported: a spread
(`{...props}`), a variable, the inside of another component. The binding's own warnings in development
cover those once they render.

It reads JSX only. Stylesheets have [their own plugin](../stylelint-plugin/README.md); the authored HTML of the Vanilla
binding is not checked, and there part classes are exactly what you are meant to write.
