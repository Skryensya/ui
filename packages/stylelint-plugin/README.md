# @skryensya/stylelint-plugin

Stylelint rules for the stylesheets of an app that uses the kit, with either binding. CSS does not report a
custom property nobody reads, so a misspelled styling hook looks like an override that did not work.

Install it from the release, as the [root README](../../README.md#linting) shows. It needs Stylelint 16 or later.

```js
export default { extends: ["@skryensya/stylelint-plugin/recommended"] };
```

## Rules

Both are on in `recommended`. They look only at names that start with `--sk-`.

| Rule | Reports |
|---|---|
| `skryensya/known-styling-hooks` | A hook that does not exist, set or read with `var()`: a misspelled one, or any unknown name under a component's own (`--sk-button-…`). It names the one you probably meant |
| `skryensya/no-output-hook-override` | A value given to a hook the kit writes while the component runs, like `--sk-resizable-size` |

The names are the contracts' plus every one the kit's stylesheets mention, read when the plugin is built.
A name Sass builds (`--sk-#{$part}-bg`) cannot be read from the source, so it is not reported.

A property of your own under `--sk-` is left alone when no component claims it, but another prefix is safer:
the next release could take the name.
