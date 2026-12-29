# skryensya/ui

**One contract, two runtimes, zero drift.** A framework-agnostic design system where the component
contract is the source of truth, and every binding is derived from it rather than written twice.

**[ui.skryensya.dev](https://ui.skryensya.dev)**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D24-brightgreen.svg)](package.json)
[![pnpm](https://img.shields.io/badge/pnpm-10.18.2-orange.svg)](package.json)
[![Contracts](https://img.shields.io/badge/contracts-99-8957e5.svg)](contracts/semantic)

## The problem

A design system with more than one runtime usually ships the same component twice: once in React,
once in HTML plus a sprinkle of JavaScript. The two start identical and drift immediately. A prop is
renamed on one side, an `aria-*` attribute is fixed on the other, and six months later "the same
component" means two components that merely look alike.

## The approach

`@skryensya/core` publishes the contract: the parts, the option types, the attributes each option
writes, and the accessibility rules that must hold. No framework, and no DOM of its own. The stateful
components share their Zag state machines from here too, so both bindings drive identical behavior
rather than two lookalike implementations ([decision 10](docs/decisions/0010-the-vanilla-layer-uses-svelte-and-the-machines-live-in-core.md)).

Both bindings **read** that contract instead of restating it.

- `@skryensya/vanilla` progressively enhances authored HTML.
- `@skryensya/react` renders the same markup as React components.

Rename an option in Core and both sides change at once, because neither one hard-codes it. And the
claim is not taken on trust: `@skryensya/ai-gates` renders every canonical usage tree in **both**
bindings in a real browser and asserts they land on the same DOM, expose the same accessibility
tree, and paint the same pixels.

## Quick start

Requires **Node >= 24** and **pnpm 10.18.2** (via `corepack enable`).

```bash
pnpm install                            # link the workspace
pnpm dev:docs                          # docs site at http://localhost:4173

# The everyday gate: typecheck, lint and tests across every package.
pnpm check
```

That is what `pre-push` AND CI run, and it skips the browser gates. `pnpm check:gates` runs those
alone (about 19 minutes, worth it for anything visual) and `pnpm check:all` runs both.

<!-- x-release-please-start-version -->
## Consuming 0.0.5

`0.0.5` is cut as a GitHub Release, not published to npm yet. The release assets are npm-compatible
tarballs, so install the Skryensya packages you need from the release URL.
<!-- x-release-please-end -->

npm publication starts with v0.1.0. Until then, list every Skryensya package you use by its release
URL: a tarball names its Skryensya dependencies by version, and npm cannot resolve those.

### One command

The CLI belongs to the release. In a Vite, Astro, Next, React Router or TanStack Start app it installs the
binding and core, writes the stylesheet for the components you name, installs an Iconify set and writes
only the icons the components use:

<!-- x-release-please-start-version -->
```bash
SKRYENSYA_VERSION=0.0.5
npx https://github.com/Skryensya/ui/releases/download/v${SKRYENSYA_VERSION}/skryensya-cli-${SKRYENSYA_VERSION}.tgz add button select --icons lucide
```
<!-- x-release-please-end -->

It ends by printing the few lines your entry module needs (the stylesheet, and binding the icon set or
mounting), and stops printing them once they are there. Run it again to add more components.

### By hand

For React:

<!-- x-release-please-start-version -->
```bash
SKRYENSYA_VERSION=0.0.5
pnpm add react react-dom \
  https://github.com/Skryensya/ui/releases/download/v${SKRYENSYA_VERSION}/skryensya-core-${SKRYENSYA_VERSION}.tgz \
  https://github.com/Skryensya/ui/releases/download/v${SKRYENSYA_VERSION}/skryensya-react-${SKRYENSYA_VERSION}.tgz
```
<!-- x-release-please-end -->

```tsx
import "@skryensya/core/skryensya.css";
import { Button } from "@skryensya/react";

export function SaveButton() {
  return <Button variant="solid">Save</Button>;
}
```

The kit ships no icons and has no default set. Pick one from [Iconify](https://iconify.design) as a dev
dependency and let the CLI write the roles the components ask for into your project (Lucide, Phosphor in
every weight, Material Symbols in every style, Tabler, Heroicons, Remix, MingCute, Hugeicons, Fluent, Carbon,
Iconoir, Bootstrap Icons and Material Design Icons are mapped; any other set works with your own map). Only those roles reach your
bundle:

<!-- x-release-please-start-version -->
```bash
SKRYENSYA_VERSION=0.0.5
pnpm add -D @iconify-json/lucide
npx https://github.com/Skryensya/ui/releases/download/v${SKRYENSYA_VERSION}/skryensya-cli-${SKRYENSYA_VERSION}.tgz icons lucide
```
<!-- x-release-please-end -->

```tsx
import { IconSetProvider } from "@skryensya/react/icon";
import { icons } from "./icons"; // written by the command above
import "./icons.css"; // the native select and carousel icons

<IconSetProvider set={icons}><App /></IconSetProvider>;
```

For authored HTML plus progressive enhancement:

<!-- x-release-please-start-version -->
```bash
SKRYENSYA_VERSION=0.0.5
pnpm add \
  https://github.com/Skryensya/ui/releases/download/v${SKRYENSYA_VERSION}/skryensya-core-${SKRYENSYA_VERSION}.tgz \
  https://github.com/Skryensya/ui/releases/download/v${SKRYENSYA_VERSION}/skryensya-vanilla-${SKRYENSYA_VERSION}.tgz
```
<!-- x-release-please-end -->

```ts
import "@skryensya/core/skryensya.css";
import { mountComponentsWithIcons } from "@skryensya/vanilla/auto";
import { icons } from "./icons"; // skryensya icons lucide, as above
import "./icons.css";

mountComponentsWithIcons(document, icons);
```

No bundler setting is needed: the release compiles the Svelte layer it runs on. Mounting, events and
unmounting are in [the package's README](packages/vanilla/README.md).

### Linting

`@skryensya/eslint-plugin` checks how a React app uses the kit, with rules read from the contracts:

<!-- x-release-please-start-version -->
```bash
SKRYENSYA_VERSION=0.0.5
pnpm add -D eslint typescript-eslint \
  https://github.com/Skryensya/ui/releases/download/v${SKRYENSYA_VERSION}/skryensya-eslint-plugin-${SKRYENSYA_VERSION}.tgz
```
<!-- x-release-please-end -->

```js
// eslint.config.js
import skryensya from "@skryensya/eslint-plugin";
import tseslint from "typescript-eslint";

export default [
  { files: ["**/*.{ts,tsx}"], languageOptions: { parser: tseslint.parser } },
  ...skryensya.configs.recommended, // or .strict
];
```

The rules, the presets and how to add your own norms are in [its README](packages/eslint-plugin/README.md).

`@skryensya/stylelint-plugin` checks the stylesheets: an override of a styling hook that does not exist does
nothing and says nothing.

<!-- x-release-please-start-version -->
```bash
SKRYENSYA_VERSION=0.0.5
pnpm add -D stylelint \
  https://github.com/Skryensya/ui/releases/download/v${SKRYENSYA_VERSION}/skryensya-stylelint-plugin-${SKRYENSYA_VERSION}.tgz
```
<!-- x-release-please-end -->

```js
// stylelint.config.js
export default { extends: ["@skryensya/stylelint-plugin/recommended"] };
```

Optional packages use the same release URL pattern: `skryensya-phone-<version>.tgz` and
`skryensya-devtools-<version>.tgz`.

[**ui.skryensya.dev**](https://ui.skryensya.dev) is the primary reference: every contract has a page
with live previews in both bindings, its options, its accessibility notes, and a real pass/fail test
report. The command above serves the same site locally.

## Packages

### Published surface

| Package | What it is |
|---|---|
| [`@skryensya/core`](packages/core) | The contract itself: design tokens, component parts, shared option types, the shared state machines, and the token validator. |
| [`@skryensya/vanilla`](packages/vanilla) | Progressive enhancers for authored HTML. Zag state machines behind a Svelte-rendered internal layer. |
| [`@skryensya/react`](packages/react) | React components rendering the same markup contract. |
| [`@skryensya/editor`](packages/editor) | The ProseMirror engine behind the Editor contract: schema, commands, keymap, serialization. |
| [`@skryensya/devtools`](packages/devtools) | Optional runtime debug overlay: hit-area visualization and inspection aids. |
| [`@skryensya/eslint-plugin`](packages/eslint-plugin) | ESLint rules and presets for apps that use the React binding, read from the contracts ([ADR-0041](docs/decisions/0041-the-linter-reads-the-contract-and-reports-only-what-it-can-see.md)). |
| [`@skryensya/stylelint-plugin`](packages/stylelint-plugin) | Stylelint rules for the styling hooks an app overrides ([ADR-0042](docs/decisions/0042-a-name-that-means-nothing-is-an-error.md)). |
| [`@skryensya/phone`](packages/phone) | The numbering plans behind Input's phone format: `libphonenumber-js` wrapped as a registrable plan. Optional; installs from the release like the rest. |

### Tooling

| Package | What it is |
|---|---|
| [`@skryensya/ai-compiler`](packages/ai-compiler) | Reconciles the declared contracts with the semantic overlay and emits `artifacts/ai-manifest.json`. |
| [`@skryensya/mcp`](packages/mcp) | MCP server over that manifest (stdio and stateless HTTP), so an agent can discover candidate components, read their contracts and validate a composition before writing code. |
| [`@skryensya/ai-gates`](packages/ai-gates) | Playwright gates: cross-binding symmetry, accessibility, focus-ring modality, and visual baselines. |
| [`@skryensya/maker-model`](packages/maker-model) | The Maker's model: a page as a tree of signatures, changed only by operations that take a parent and an index, never a position ([ADR-0031](docs/decisions/0031-the-maker-speaks-only-the-contract-and-changes-only-through-operations.md)). |
| [`@skryensya/maker-agent`](packages/maker-agent) | A provider-independent, proposal-first tool loop for the Maker: schemas, provider translation and orchestration over the same operations the MCP uses. |
| [`@skryensya/maker-server`](packages/maker-server) | The Maker's projects: a PostgreSQL store (memory for tests) and the HTTP API over it ([ADR-0032](docs/decisions/0032-maker-projects-live-in-postgresql-behind-the-makers-own-api.md)). |
| [`@skryensya/reference-model`](packages/reference-model) | Shared reference evidence, classification provenance, lifecycle and runtime schemas. |
| [`@skryensya/reference-server`](packages/reference-server) | Independent PostgreSQL working store, asset storage and revision-aware HTTP/SSE APIs. |
| [`@skryensya/reference-classifier`](packages/reference-classifier) | Bounded Jev proposals over the existing example taxonomy; human corrections win. |
| [`@skryensya/reference-publisher`](packages/reference-publisher) | Curated example generation, existing compiler validation and GitHub branch/PR publication. |
| [`@skryensya/figma`](packages/figma) | Compiles the Button contract and the tokens it reaches into a Figma manifest, and a local check ([ADR-0034](docs/decisions/0034-figma-is-a-compile-target-fed-by-a-derived-manifest.md)). |
| [`@skryensya/storybook-kit`](packages/storybook-kit) | What the React and Vanilla Storybooks share: the stories generator over the docs demos. |

### Content and apps

| Package | What it is |
|---|---|
| [`@skryensya/examples`](contracts/examples) | The published pattern/use/fixed catalogue and intent taxonomy, shared by MCP, docs and Maker. |
| [`@skryensya/docs`](apps/docs) | The documentation site at [ui.skryensya.dev](https://ui.skryensya.dev) (Astro), and the system's own biggest consumer. |
| [`@skryensya/eval-viewer`](apps/eval-viewer) | Local-only viewer for agent eval runs. |
| [`@skryensya/storybook-react`](apps/storybook-react) · [`-vanilla`](apps/storybook-vanilla) | The React and Vanilla Storybooks: every docs demo tree drawn in each binding. `pnpm storybook:react`, `pnpm storybook:vanilla`. |
| [`@skryensya/maker`](apps/maker) | Local-only visual page builder. The browser does the layout: pages compose Stack, Inline, Grid, Box and Wrapper, and export as React or HTML. `pnpm --filter @skryensya/maker dev`. |
| [`@skryensya/reference-studio`](apps/reference-studio) | Internal reference triage, classification, review, comparison and publication workbench. |
| [`@skryensya/reference-clipper`](apps/reference-clipper) | Thin Chrome MV3 page/region/element evidence collector. |

### Reference ingestion

Capture is not a catalogue entry: evidence → ingest → classification → review → acceptance →
validated publication preview → GitHub PR → merged catalogue content. Working records live in
PostgreSQL; screenshots and raw DOM evidence live in asset storage. `contracts/examples` remains
Git-authoritative and is the only library exposed by `get_examples`.

See [setup, workflow, API and tests](docs/reference-ingestion.md) and
[ADR 37](docs/decisions/0037-references-are-evidence-until-published-through-git.md).

## Repository layout

```
.
├── packages/          the system: core, both bindings, tooling
├── apps/docs/         the documentation site, and the system's own biggest consumer
├── apps/reference-studio/   the internal reference workbench
├── apps/reference-clipper/  the Chrome evidence collector
├── contracts/
│   ├── semantic/      one YAML per contract, the human-readable overlay (99 of them)
│   ├── changelog/     one YAML per contract, its published history
│   └── examples/      Git-authoritative patterns, uses and fixed UsageTrees
├── artifacts/         compiled output: ai-manifest.json, ai-index.json, test-results.json
├── docs/
│   ├── decisions/     architectural decision records
│   └── ...            audits, writing guide, pending work
├── evals/             agent evaluation corpus and runner
└── CONTEXT.md         the glossary: what the words mean, and which words not to use
```

## Why a monorepo

`@skryensya/core` must stay independently publishable and free of the build tooling around it, while
the docs site must consume it **as a package**, through the `exports` map, not through relative
paths. That way the site takes the path it teaches: break the `exports` map and the site stops
building. Turbo, pnpm and Astro live at the root and in `apps/docs`, never inside `packages/core`.

See [decision 6](docs/decisions/0006-the-monorepo-and-the-site.md), and
[decision 13](docs/decisions/0013-the-contract-lives-in-core-and-frameworks-are-bindings.md) for why the
contract lives in Core and the frameworks are bindings.

## Commands

| Command | What it does |
|---|---|
| `pnpm check` | Typecheck and test every package, browser gates excepted. The everyday loop, and what both `pre-push` and CI run. Cached by Turbo: unchanged packages do not re-run. |
| `pnpm check:gates` | The browser gates alone (Playwright, ~19 min). Their dependencies build first, from cache if nothing moved. Sensitive to machine load: run them with the machine otherwise idle, or use `--workers=1` to judge a failure. |
| `pnpm check:all` | Both. The fullest local gate; CI runs `pnpm check` alone, because the browser half is too load-sensitive to be evidence on a shared runner. |
| `pnpm build` | Build every package. The docs site's static output lands in `apps/docs/dist`. |
| `pnpm dev` | Every package's dev task. Use `pnpm dev:docs` or `pnpm dev:maker` for one app. |
| `pnpm dev:docs` | Docs site on port 4173. |
| `pnpm dev:maker` | The Maker, the local visual page builder. |
| `pnpm storybook:react` · `pnpm storybook:vanilla` | The two Storybooks. |
| `pnpm figma:build` · `pnpm figma:check` | Compile the Figma manifest, and check it is current. |
| `pnpm audit:gate` | The dependency audit that `pre-push` runs. |

Turbo caches aggressively, so an unchanged run replays in milliseconds.

## Contributing

Contributions are welcome. [`CONTRIBUTING.md`](CONTRIBUTING.md) is the full guide: setup, the
contract-first checklist for a new component, how translations and the Tests tab are wired, and how
to read a failing browser gate. The essentials are below, because a few things about this repo are
unusual and knowing them up front saves a rejected commit.

### Sending a change

Fork, branch from `main`, and open a pull request. The template asks what changed and why.

### The gates are local first

Most checks run on your machine, in Git hooks, because failing in two seconds beats failing in three
minutes on a runner:

| Hook | What it enforces |
|---|---|
| `commit-msg` | Conventional Commits shape, a 100-character subject, a 300-character body, no trailers. |
| `pre-commit` | Author and committer identity, secret scanning (gitleaks, which warns and continues if it is not installed), and icon-vocabulary completeness when a commit touches the icon vocabulary or the icon packages. |
| `pre-push` | Author and committer identity of every commit being published, the dependency audit (fails on high or critical), then the full check across every package except the browser gates. |

If a hook blocks you, read what it printed: each one names the fix. Reach for `--no-verify` only when
you are pushing work in progress to a branch of your own.

A pull request from a fork never runs those hooks, so
[CI](.github/workflows/check.yml) applies the same gates on every PR: the full check, plus each
commit message validated by running `.husky/commit-msg` itself rather than a second copy of its
rules.

### Commit messages

```
type(optional scope): description

Optional body, after a blank line. At most 300 characters.
```

Types: `feat fix docs style refactor perf test build ci chore revert`. The scope is optional and the
description is free text. The subject is capped at 100 characters and the body at 300; anything that
needs more room is an ADR or a code comment. No `Co-authored-by:` or `Signed-off-by:`
trailers, ever.

`.husky/commit-msg` enforces this, so a non-conforming message is rejected at commit time. See
[`CONTRIBUTING.md`](CONTRIBUTING.md#commit-messages) for the reasoning behind the cap.

### Adding or changing a component

The contract comes first, and both bindings follow it:

1. Declare or amend the contract in `packages/core`, with its pure behavior and its tests.
2. Add the semantic overlay in `contracts/semantic/<name>.yaml` and seed `contracts/changelog/`.
3. Implement **both** bindings, each with its own tests. One binding alone is a drift you have shipped.
4. Write the CSS in `packages/core/css/components/`.
5. Document it in `apps/docs`, in both locales.
6. Run the check, then the browser gates for anything visual.

### House conventions

- **No em dashes.** A repo-wide test enforces this. Use a comma, a colon, or a spaced hyphen.
- **Comments explain why, not what.** This codebase leans hard on that; match the surrounding density.
- **Dependencies wait 30 days** before they can be installed (`minimumReleaseAge` in
  `pnpm-workspace.yaml`). A genuine security fix can skip the queue per package, and that exception
  gets written down.
- **Translations live in `apps/docs/src/i18n/messages/`**, in a tree that mirrors the site's routes.
  Every key exists in both locales, and a test proves it.

### Before you propose something large

Read [`CONTEXT.md`](CONTEXT.md) for the vocabulary and [`docs/decisions/`](docs/decisions) for the
decisions already made and the alternatives already rejected. Many "why isn't this X?" questions have
a numbered answer there.

## License

[MIT](LICENSE) © Allison Peña
