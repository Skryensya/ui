# @skryensya/vanilla

Behaviour for HTML you write yourself. You author the markup and import the CSS; this package finds each
component's root (`data-sk-*`) and adds the keyboard, focus, ARIA and state it needs. It never writes your
classes. A component that only needs CSS works without it.

Install it from the release, as the [root README](../../README.md) shows under Consuming. The markup of every
component is on its page at [ui.skryensya.dev](https://ui.skryensya.dev), and as Markdown in
[`packages/core/docs/components`](../core/docs/components).

## Mount

```ts
import "@skryensya/core/skryensya.css";
import { mountComponentsWithIcons } from "@skryensya/vanilla/auto";
import { icons } from "./icons"; // written by `skryensya icons lucide`
import "./icons.css";

await mountComponentsWithIcons(document, icons);
```

Only the components present on the page are downloaded. From `@skryensya/vanilla/auto`:

| Function | What it does |
|---|---|
| `mountComponentsWithIcons(root, icons)` | Mounts everything under `root` and draws its icons |
| `initComponents(root?)` | Mounts everything under `root` (the document by default) and resolves with how many it mounted |
| `destroyComponents(root?)` | Unmounts everything under `root` and returns how many it unmounted |
| `countMountedComponents(root?)` | How many are mounted under `root`, for tests |

Mounting twice is safe: a mounted root is skipped. After you insert new markup, call `initComponents` again
with the new container.

To mount one component and skip the scan, import it by its subpath:

```ts
import { mountSelect } from "@skryensya/vanilla/select";

mountSelect(document.querySelector("#plan"));
```

## Listen

A component reports its state with a DOM event, dispatched on its root, with the new state in `detail`:

```ts
plan.addEventListener("sk:selectvaluechange", (event) => {
  console.log(event.detail.value);
});
```

- The events of each component are in the **Events** table of its Markdown page, and under `events` in the
  Reference tab of the site.
- Listen on the root. Most events bubble, but not all of them.
- Some events are commands you send: `sk:carouselgoto`, `sk:resizablecommand`, `sk:tilesetvalue`. The table
  marks them.
- **Table sorting, Pagination and Tag** have no enhancer. Their contract names an event that only React
  dispatches: here, listen for the native `click` on their buttons.

## Unmount

A component whose markup leaves the page is unmounted on its own a frame later. To do it at once, before
replacing a view:

```ts
destroyComponents(view);
view.innerHTML = nextView;
await initComponents(view);
```

## How it is built

The state machines are the ones React uses, from `@skryensya/core/machines`. Svelte runs them internally and
is never part of the API ([ADR-0010](../../docs/decisions/0010-the-vanilla-layer-uses-svelte-and-the-machines-live-in-core.md)).

To add an enhancer:

1. Write it in `src/components/<name>.ts`, with `createConnectMount` (plain DOM) or `createSvelteMount` (a machine).
2. Register it in `src/runtime/registry.ts`, and publish its subpath in `package.json`, `src/index.ts` and
   `src/public-exports.test.ts`.
3. Declare its events in the Core contract (`events` and `eventDetails`), and dispatch them through that constant.
4. Test it in `src/components/<name>.test.ts`.

## What the tests hold

| Check | Where | Fails when |
|---|---|---|
| Behaviour | `src/components/*.test.ts` | A component does the wrong thing |
| Coverage | `src/coverage.test.ts` | An enhancer has no test, an event has no test, or an event is missing from its contract |
| Public API | `src/public-exports.test.ts` | A registered enhancer has no subpath |
| Conformance | `packages/ai-gates/src/vanilla-conformance.test.ts` | Any root in any canonical example is not mounted |
| Lifecycle | `packages/ai-gates/src/vanilla-lifecycle.test.ts` | A component stays mounted after its markup is gone, or cannot mount again |
| Symmetry | `packages/ai-gates/src/symmetry.spec.ts` (browser) | The DOM differs from React's |

All but the last run in `pnpm check`, so in `pre-push` and CI. Run the browser gates yourself with
`pnpm check:gates`.

```bash
pnpm --filter @skryensya/vanilla exec vitest run                       # this package
pnpm --filter @skryensya/vanilla exec vitest run src/components/select.test.ts
```
