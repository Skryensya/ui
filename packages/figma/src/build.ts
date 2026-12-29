/*
 * THE COMPILER: one Contract plus the stylesheets and tokens it reaches, to a Figma manifest.
 *
 * Reads Core, never Figma. Every axis, value and default comes from the contract; every paint and
 * dimension from the cascade over the contract's own stylesheets; every variable from the token
 * graph `parseTokens()` reads. The Figma realization adds only what those cannot say.
 */

import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { emitMarkup } from "@skryensya/ai-compiler/emit";
import { canonical } from "@skryensya/ai-compiler/manifest";
import { sheetsForTree } from "@skryensya/ai-compiler/sheets-for-tree";
import { surfaceHash } from "@skryensya/ai-compiler/surface";
import { allSheetsOf, type ComponentContract, type ContractOption } from "@skryensya/core/contract";
import { parseTokens } from "@skryensya/core/parse";
import { getContract } from "@skryensya/core/registry";
import type { ItemInput, UsageTree } from "@skryensya/core/usage-tree";
import { computeTree, elementFrom, markerOf, readRules, type Computed, type RuleSet } from "./cascade.js";
import { Unsupported } from "./evaluate.js";
import {
  SCHEMA_VERSION,
  type Cell,
  type ComponentProperty,
  type IconSet,
  type ComponentSet,
  type Diagnostic,
  type FigmaManifest,
  type Layer,
  type Box,
  type Bound,
  type Rgba,
  type Stage,
  type Styles,
} from "./manifest-types.js";
import type { Realization } from "./realization.js";
import { backgroundOf, edgeOf, frameOf, gridTracks, iconOf, overlayOf, ringOf, textOf } from "./realize.js";
import { evaluateAs, Registry, resolve, substituted, type CellProps, type Context } from "./resolve.js";

const hash = (value: unknown) => createHash("sha256").update(canonical(value)).digest("hex").slice(0, 16);

/*
 * ONE PAGE for everything. A Starter (free) Figma file holds a single page, and the icon set, the
 * component sets fit on one as stacked frames.
 */
const PAGE = { id: "skryensya", name: "Skryensya" };

/*
 * BOTH MODES per collection, the same variables in each: the dark value is evaluated from the same
 * light-dark() the CSS ships. A Starter file holds one mode, so there the plugin keeps `light` on the
 * real collections and draws dark from `-demo` ones instead (see the plugin's dark demo).
 */
const FILE_MODES = ["light", "dark"] as const;

/** The vocabulary's own name for a stand-in glyph: what an icon slot shows before anyone picks one. */
const DEFAULT_ICON = "placeholder";

/** What the evaluation assumed, beyond what the token graph itself declares. */
/** Media conditions the evaluation holds true: a desktop pointer, which is what hover needs. */
const MEDIA_HOLDS = ["(any-hover: hover)"];

const CONTEXT_OVERRIDES: Record<string, string> = {
  // The frosted material is on: backdrop-filter supported and no reduced-transparency preference.
  "--frost-on": "",
};

type Axis = { name: string; values: string[] };

/* ── options ─────────────────────────────────────────────────────────────────────────────────── */

/** How many distinct states an option can be in: an enum's values, a boolean's two or three. */
function stateCount(option: ContractOption): number {
  if (option.type === "enum") return option.values?.length ?? 1;
  if (option.type === "boolean") return option.default === undefined && "falseValue" in option ? 3 : 2;
  return 1;
}

function defaultsOf(contract: ComponentContract, names: readonly string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const name of names) {
    const option = contract.options[name];
    if (option.type === "enum" && option.default !== undefined) out[name] = String(option.default);
    if (option.type === "boolean" && option.default !== undefined) out[name] = Boolean(option.default);
  }
  return out;
}

/* ── the cell's markup, as the vanilla binding would author and mount it ───────────────────────── */

type CellInput = { options: Record<string, string | boolean>; icons: boolean; iconChildren: boolean };

function treeFor(realization: Realization, input: CellInput, iconName: string): UsageTree {
  const icon: UsageTree = { contract: "icon", signature: "Icon", options: { name: iconName } };
  const slots: Record<string, UsageTree | string> = {};
  const printed: Record<string, string> = {};
  for (const [slot, spec] of Object.entries(realization.slots)) {
    if (spec.holds === "icon") {
      if (input.icons) slots[slot] = icon;
    } else if (spec.item || spec.mountedIn || (spec.pseudo && !spec.option)) continue;
    else if (spec.option) printed[spec.option] = spec.sample;
    else slots[slot] = input.iconChildren ? icon : spec.sample;
  }
  const collections: Record<string, ItemInput[]> = {};
  for (const [name, collection] of Object.entries(realization.collections ?? {})) {
    collections[name] = collection.items.map((item) => ({
      options: { ...item.options },
      slots: { ...item.more, ...(item.text === undefined ? {} : { [collection.slot]: item.text }) },
    }));
  }
  return {
    contract: realization.contract,
    signature: realization.signature,
    options: { ...realization.given, ...printed, ...input.options },
    slots: { ...slots, ...collections, ...realization.content?.trees },
  };
}

/**
 * The emitted markup with each icon placeholder mounted: the vanilla layer swaps the placeholder
 * for an element carrying the icon contract's root part, and that element is what the sheet sizes.
 */
function mounted(markup: string, iconContract: ComponentContract): string {
  const attr = (iconContract.options.name as { attr: string }).attr;
  const root = iconContract.parts.root;
  // The placeholder's own size (`data-sk-icon-size`) becomes the mounted box's `data-size`, as the
  // vanilla mount writes it: a template's fixed icon (BackToTop's chevron) is sized that way.
  return markup.replace(new RegExp(`<span[^>]*\\b${attr}="[^"]*"[^>]*></span>`, "g"), (span) => {
    const size = /data-sk-icon-size="([^"]*)"/.exec(span)?.[1];
    // The glyph it names travels too, as `data-glyph`: a template's own arrow is drawn as that arrow.
    const glyph = new RegExp(`\\b${attr}="([^"]*)"`).exec(span)?.[1];
    // Every other attribute stays on the mounted icon, as the enhancer leaves it: a StateButton's
    // `data-face` and `data-active` are what its sheet shows one face by.
    const kept = [...span.matchAll(/\s([\w:-]+)(?:="([^"]*)")?/g)]
      .filter(([, name]) => name !== attr && name !== "data-sk-icon-size" && name !== "class")
      .map(([, name, value]) => (value === undefined ? ` ${name}` : ` ${name}="${value}"`))
      .join("");
    return `<svg class="${root}"${size ? ` data-size="${size}"` : ""}${glyph ? ` data-glyph="${glyph}"` : ""}${kept}></svg>`;
  });
}

/* ── the compiler ───────────────────────────────────────────────────────────────────────────── */

/** What every realization in one manifest shares: the token graph, its variables, the styles table. */
type Shared = {
  corpus: ReturnType<typeof parseTokens>;
  registry: Registry;
  styles: Styles;
  diagnostics: Diagnostic[];
  iconContract: ComponentContract;
};

/** One realization's component sets, and what the manifest's report says about them. */
type Compiled = {
  sets: ComponentSet[];
  /** The axes its component variables are named along, outermost first. */
  axisOrder: string[];
  options: { visual: string[]; nonVisual: string[]; excluded: string[] };
  naive: { allOptions: number; visualOptions: number };
};

/**
 * The manifest for every realization at once: one token graph and one set of variables they all
 * bind, one Icon set, and each contract's component sets after the last. Then every token of the
 * catalogue Figma can hold, whether a component reached it or not.
 */
export async function buildFigmaManifest(input: Realization | readonly Realization[]): Promise<FigmaManifest> {
  const realizations: readonly Realization[] = Array.isArray(input) ? input : [input as Realization];
  const [first] = realizations;
  if (!first) throw new Error("no realization to build");
  const iconContract = getContract("icon");
  if (!iconContract) throw new Error("unknown contract icon");

  const corpus = parseTokens();
  const root = new Map<string, string>();
  const tierOf = new Map<string, "primitive" | "semantic">();
  for (const token of corpus.tokens) {
    if (token.tier === "component") continue;
    root.set(token.name, token.value);
    tierOf.set(token.name, token.tier);
  }
  for (const [name, value] of Object.entries(CONTEXT_OVERRIDES)) root.set(name, value);

  const registry = new Registry(root, (name) => tierOf.get(name));
  const shared: Shared = { corpus, registry, styles: { boxes: {}, surfaces: {}, layers: {} }, diagnostics: [], iconContract };
  const stage = stageOf(first, registry);

  const compiled: Compiled[] = [];
  for (const realization of realizations) compiled.push(await compileRealization(realization, shared));
  const sets = compiled.flatMap((c) => c.sets);
  const icon = await iconSetOf(first, iconContract);

  // What the components reach, counted before the rest of the catalogue is added.
  const reached = new Set(registry.reached);
  const reachedVariables = new Set(registry.variables.keys());
  const catalogue = { added: 0, notAVariable: [] as string[] };
  for (const name of [...tierOf.keys()].sort()) {
    if (registry.variables.has(name)) continue;
    const kind = registry.kindOf(name);
    if (kind && registry.token(name, kind)) catalogue.added++;
    else catalogue.notAVariable.push(name);
  }
  if (catalogue.notAVariable.length) {
    shared.diagnostics.push({
      severity: "info",
      code: "TOKEN_NOT_A_VARIABLE",
      subject: `${catalogue.notAVariable.length} tokens`,
      message: `no Figma variable type holds them (shadows, easings, percentages, keywords): ${catalogue.notAVariable.join(", ")}`,
    });
  }

  // Component variables are named per contract; a contract drawn by several signatures names them
  // along all of its axes.
  const axisOrders: Record<string, string[]> = {};
  realizations.forEach((r, i) => {
    axisOrders[r.contract] = [...new Set([...(axisOrders[r.contract] ?? []), ...compiled[i].axisOrder])];
  });
  registry.finalize(axisOrders);
  // A field bound to a component variable that failed to evaluate would point at nothing.
  const dead = [...registry.diagnostics].filter((d) => d.code === "DERIVED_UNSUPPORTED");
  if (dead.length) throw new Error(`component variables failed to evaluate:\n${dead.map((d) => d.message).join("\n")}`);

  const variables = [...registry.variables.values()].sort((a, b) =>
    a.collection === b.collection ? a.name.localeCompare(b.name) : a.collection.localeCompare(b.collection),
  );
  const allDiagnostics = [...registry.diagnostics, ...shared.diagnostics].sort((a, b) =>
    a.code === b.code ? a.subject.localeCompare(b.subject) || a.message.localeCompare(b.message) : a.code.localeCompare(b.code),
  );

  const bySource = { alias: 0, literal: 0, evaluated: 0 };
  for (const v of variables) for (const s of Object.values(v.source)) bySource[s]++;
  // A realization's key in the report: its contract, or contract and signature when one contract has several.
  const keyOf = (r: Realization) => r.id ?? (realizations.filter((x) => x.contract === r.contract && !x.id).length > 1 ? `${r.contract}:${r.signature}` : r.contract);
  const report = {
    options: Object.fromEntries(realizations.map((r, i) => [keyOf(r), compiled[i].options])),
    variants: {
      naiveAllOptions: Object.fromEntries(realizations.map((r, i) => [keyOf(r), compiled[i].naive.allOptions])),
      naiveVisualOptions: Object.fromEntries(realizations.map((r, i) => [keyOf(r), compiled[i].naive.visualOptions])),
      componentSets: sets.length,
      variantsPerSet: sets.map((s) => ({ set: s.id, variants: s.cells.length })),
      variantsTotal: sets.reduce((n, s) => n + s.cells.length, 0),
      components: sets.length + 1,
    },
    tokens: {
      reached: reached.size,
      reachedAsVariables: [...reachedVariables].filter((id) => variables.some((v) => v.id === id && v.collection !== "component")).length,
      catalogueAdded: catalogue.added,
      variables: variables.filter((v) => v.collection !== "component").length,
      componentVariables: variables.filter((v) => v.collection === "component").length,
      unsupported: allDiagnostics.filter((d) => d.code === "TOKEN_UNSUPPORTED").length,
      modeValuesBySource: bySource,
      reachedButNotVariables: [...reached].filter((n) => !registry.variables.has(n)).sort(),
    },
  };

  const body = {
    schemaVersion: SCHEMA_VERSION,
    evaluationContext: {
      modes: "light-dark() first branch is `light`, second is `dark`",
      "--sk-density": root.get("--sk-density") ?? "",
      "--radius-multiplier": root.get("--radius-multiplier") ?? "",
      "--frost-on": "on (empty): backdrop-filter supported, no reduced-transparency preference",
      rootFontSize: "16px",
      state: "rest, plus the interaction states each realization draws (:hover, :focus-visible), simulated; :active never",
      direction: "ltr",
      conditions: "(any-hover: hover) holds; no other @media or @supports block does",
    },
    collections: [
      { id: "primitives" as const, name: "Skryensya / Primitives", modes: FILE_MODES },
      { id: "semantic" as const, name: "Skryensya / Semantic", modes: FILE_MODES },
      { id: "component" as const, name: "Skryensya / Components", modes: FILE_MODES },
    ],
    variables,
    pages: [PAGE],
    stage,
    components: [icon, ...sets],
    styles: shared.styles,
    diagnostics: allDiagnostics,
    report,
  };
  return { ...body, sourceHash: hash(body) } as FigmaManifest;
}

/** Elements that are blocks with no display declared: the browser's own sheet says so. */
const BLOCK_TAGS = new Set([
  "div", "p", "section", "article", "aside", "header", "footer", "nav", "main", "ul", "ol", "li", "dl", "dt", "dd",
  "figure", "figcaption", "blockquote", "details", "summary", "form", "fieldset", "h1", "h2", "h3", "h4", "h5", "h6",
  "hr", "pre", "address", "table",
]);

/** The value of an optional enum's axis that leaves the option out. */
const UNSET = "default";

/**
 * A collection's item texts as text slots of their own (`items 1`, `items 2`…), so each is found by
 * its sample, drawn as a text layer and exposed as a text property like any other.
 */
function withItemSlots(realization: Realization): Realization {
  const items: (readonly [string, { holds: "text"; sample: string; item: string }])[] = Object.entries(realization.collections ?? {})
    .filter(([, collection]) => !collection.undrawn)
    .flatMap(
    ([name, collection]) =>
      collection.items.flatMap((item, i) => [
        ...(item.text === undefined ? [] : [[`${name} ${i + 1}`, { holds: "text" as const, sample: item.text, item: name }] as const]),
        ...Object.entries(item.more ?? {}).map(([slot, text]) => [`${slot} ${i + 1}`, { holds: "text" as const, sample: text, item: name }] as const),
      ]),
  );
  // Every text inside the content trees, numbered by the slot it fills.
  const counts = new Map<string, number>();
  const visit = (tree: UsageTree) => {
    const direct = (tree as { children?: unknown }).children;
    const slots = { ...(direct === undefined ? {} : { children: direct }), ...tree.slots };
    for (const [slot, value] of Object.entries(slots)) {
      const values = Array.isArray(value) ? value : [value];
      for (const entry of values) {
        if (typeof entry === "string") {
          const name = realization.content?.names?.[`${tree.signature}.${slot}`] ?? realization.content?.names?.[slot] ?? slot;
          const n = (counts.get(name) ?? 0) + 1;
          counts.set(name, n);
          items.push([`${name} ${n}`, { holds: "text", sample: entry, item: "content" }]);
        } else if (entry && typeof entry === "object" && "contract" in entry) visit(entry as UsageTree);
      }
    }
  };
  for (const trees of Object.values(realization.content?.trees ?? {})) trees.forEach(visit);
  return items.length ? { ...realization, slots: { ...realization.slots, ...Object.fromEntries(items) } } : realization;
}

async function compileRealization(authored: Realization, shared: Shared): Promise<Compiled> {
  const realization = withItemSlots(authored);
  const { corpus, registry, styles, diagnostics, iconContract } = shared;
  const contract = getContract(realization.contract);
  if (!contract) throw new Error(`unknown contract ${realization.contract}`);
  const signature = contract.signatures[realization.signature];
  if (!signature) throw new Error(`unknown signature ${realization.signature}`);
  // Whether a text or icon must be given: a slot the signature requires, or an option it requires.
  const requiredSlot = (slot: string) => {
    const spec = realization.slots[slot];
    const option = spec?.holds === "text" ? spec.option : undefined;
    // An item's text is what the item is: always there.
    if (spec?.holds === "text" && (spec.item || spec.mountedIn)) return true;
    return option ? ((signature.requires ?? []) as readonly string[]).includes(option) : !!signature.slots[slot]?.required;
  };
  const iconName = (iconContract.options.name as { values: readonly string[] }).values[0];

  // The contract's own sheets, as the tree emitter says a Button needs them; the base bundle first.
  const sample = treeFor(realization, { options: {}, icons: true, iconChildren: false }, iconName);
  const own = contract.css;
  const bundle = [...sheetsForTree(sample).sheets].sort((a, b) => Number(a === own) - Number(b === own));
  // The sample tree leaves every option at its default, so it asks for no appearance sheet. A variant's cells
  // are resolved for EVERY value, so those sheets are read too, after the base they import (cascade order).
  const sheetNames = [...bundle, ...allSheetsOf(contract).filter((name) => !bundle.includes(name))];
  const sheets = sheetNames.map((name) => {
    const rel = name.replace("@skryensya/core/", "");
    const file = corpus.files.find((f) => f.rel === rel);
    if (!file) throw new Error(`sheet ${name} not in the token corpus`);
    return { name: rel, css: file.css };
  });
  // A class the tree uses that none of those sheets defines comes from the base bundle
  // (`sk-interactive` is the state layer's): find the sheet that does, and read it first.
  // A template's own icon (a part, not a slot) is in no tree, so its box's sheet is asked for here.
  // Drawn nested, any baked icon in the markup (Pagination's arrows) is drawn, so its sheet is read too.
  const iconClass = (realization.parts && Object.keys(realization.parts).length) || realization.nested ? [iconContract.parts.root] : [];
  for (const cls of [...sheetsForTree(sample).classes, ...iconClass]) {
    // The sheet that declares the class on its own (`.sk-interactive {`), not one that restyles it.
    const defines = new RegExp(`(^|[{};,]\\s*)\\.${cls}\\s*\\{`, "m");
    if (sheets.some((sheet) => defines.test(sheet.css))) continue;
    const file = corpus.files.find((f) => f.tier === "component" && defines.test(f.css));
    if (file) sheets.unshift({ name: file.rel, css: file.css });
  }
  const interactions = realization.state.interactions;
  const held = realization.simulate ?? [];
  const rules: RuleSet = readRules(sheets, MEDIA_HOLDS, [...interactions.map((i) => i.pseudo), ...held]);
  const unmatchable = new Set<string>();

  // The element the signature calls its host (`host: true` in the template), found by its part.
  const hostPart = (() => {
    const find = (node: unknown): string | undefined => {
      if (!node || typeof node !== "object") return undefined;
      const n = node as { host?: boolean; part?: string; children?: unknown[] };
      if (n.host && n.part) return n.part;
      for (const child of n.children ?? []) {
        const found = find(child);
        if (found) return found;
      }
      return undefined;
    };
    return find(signature.template);
  })();
  const signatureHost = (root: Element) => {
    const cls = hostPart ? contract.parts[hostPart] : undefined;
    return (cls && !root.classList.contains(cls) && root.querySelector(`.${cls}`)) || root;
  };

  const computeCell = (input: CellInput, simulated: readonly string[] = [], attrs: Readonly<Record<string, string>> = {}, on?: string) => {
    const markup = mounted(emitMarkup(treeFor(realization, input, iconName), { fillDefaults: true }), iconContract);
    const host = elementFrom(markup);
    for (const [part, style] of Object.entries(realization.mounted ?? {})) {
      const el = host.classList.contains(contract.parts[part]) ? host : host.querySelector(`.${contract.parts[part]}`);
      if (!el) throw new Error(`mounted: no part ${part} in the markup`);
      el.setAttribute("style", `${el.getAttribute("style") ?? ""}; ${style}`.replace(/^; /, ""));
    }
    for (const spec of Object.values(realization.slots)) {
      if (spec.holds !== "text" || !spec.mountedIn) continue;
      const el = host.querySelector(spec.mountedIn);
      if (!el) throw new Error(`mountedIn: nothing matches ${spec.mountedIn}`);
      el.textContent = spec.sample;
    }
    for (const [selector, marks] of Object.entries(realization.marks ?? {})) {
      const el = host.matches(selector) ? host : host.querySelector(selector);
      if (!el) throw new Error(`marks: nothing matches ${selector}`);
      for (const [name, value] of Object.entries(marks)) el.setAttribute(name, value);
    }
    // A pseudo-class is held by the signature's own host (a Checkbox's input, inside its label); a
    // hover or press is also every ancestor's, as the browser's is.
    const target = signatureHost(host);
    const heldOn = realization.simulateOn ? host.querySelector(realization.simulateOn) : null;
    if (realization.simulateOn && !heldOn) throw new Error(`simulateOn: nothing matches ${realization.simulateOn}`);
    for (const pseudo of held) if (heldOn) heldOn.setAttribute(markerOf(pseudo), "");
    for (const pseudo of [...(heldOn ? [] : held), ...simulated]) {
      for (let el: Element | null = target; el; el = /^:(hover|active)$/.test(pseudo) && el !== host ? el.parentElement : null) {
        el.setAttribute(markerOf(pseudo), "");
      }
    }
    const carrier = on ? host.querySelector(on) : host;
    if (!carrier) throw new Error(`state attributes: nothing matches ${on}`);
    for (const [name, value] of Object.entries(attrs)) carrier.setAttribute(name, value);
    const tree = computeTree(host, rules, unmatchable);
    const drawn = realization.drawFrom ? host.querySelector(realization.drawFrom) : host;
    if (!drawn) throw new Error(`drawFrom: nothing matches ${realization.drawFrom}`);
    return { host: drawn, styles: tree.styles, pseudo: tree.pseudo };
  };
  const fingerprint = (tree: Map<Element, Computed>) => canonical([...tree.values()].map((c) => Object.fromEntries(c)));

  /* Which options are VISUAL: changing one changes what the cascade declares. Derived, never listed. */
  const candidates = signature.options.filter((name) => !realization.exclude.includes(name));
  const defaults = defaultsOf(contract, candidates);
  const base = fingerprint(computeCell({ options: defaults, icons: true, iconChildren: false }).styles);
  const visual = candidates.filter((name) => {
    const option = contract.options[name];
    const alternatives: (string | boolean)[] =
      option.type === "enum" ? [...(option.values ?? [])] : option.type === "boolean" ? [true, false] : [];
    return alternatives.some(
      (value) => fingerprint(computeCell({ options: { ...defaults, [name]: value }, icons: true, iconChildren: false }).styles) !== base,
    );
  });
  const nonVisual = candidates.filter((name) => !visual.includes(name));

  /* The axes: enums as they are, the state booleans folded into one, the rest as true/false. */
  const split = realization.splitBy ? contract.options[realization.splitBy] : undefined;
  if (realization.splitBy && split?.type !== "enum") throw new Error(`splitBy ${realization.splitBy} is not an enum option`);
  // One set per value of the split, or one set for the whole signature when nothing splits it.
  const splitValues: (string | undefined)[] = split ? [...(split.values ?? [])] : [undefined];
  const setBase = realization.id ?? realization.contract;
  const word = signatureWord(contract.id, realization.signature);
  // Unsplit and named after its own signature (Heading), the set is just that name.
  // Also when the realization's own id already says it (AvatarGroup as `avatar-group`, not `avatar-group/group`).
  const alone = !realization.splitBy && (word === setBase || setBase.endsWith(`-${word}`));
  const setIdOf = (splitValue: string | undefined) => (alone ? setBase : `${setBase}/${splitValue ?? word}`);
  const stateOptions = realization.state.options.filter((name) => visual.includes(name));
  const stateName = (option: string) => realization.state.names?.[option] ?? option;
  const axes: Axis[] = [];
  for (const name of visual) {
    if (name === realization.splitBy || stateOptions.includes(name)) continue;
    const option = contract.options[name];
    // An enum with no default and one value (a DescriptionList's `density: compact`) is on or off:
    // `default` is the option left out.
    if (option.type === "enum") axes.push({ name, values: option.default === undefined && option.values?.length === 1 ? [UNSET, ...option.values] : [...(option.values ?? [])] });
    else if (option.type === "boolean") axes.push({ name, values: ["false", "true"] });
  }
  const stateAxis: Axis = {
    name: realization.state.axis,
    values: [
      realization.state.rest,
      ...interactions.map((i) => i.name),
      ...stateOptions.map(stateName),
      ...(realization.state.attributes ?? []).map((a) => a.name),
    ],
  };
  // A component with no states (a Badge is never pressed) gets no state axis: `state=rest` alone
  // would be a variant property with nothing to pick.
  const hasStates = stateAxis.values.length > 1;
  // The state reads best between the enums and the remaining booleans.
  const firstBoolean = axes.findIndex((a) => contract.options[a.name].type === "boolean");
  if (hasStates) axes.splice(firstBoolean < 0 ? axes.length : firstBoolean, 0, stateAxis);

  const iconWhen = Object.values(realization.slots).find((s) => s.holds === "text")?.iconWhen;
  const hookPrefix = `--sk-${realization.contract}-`;

  /* Every cell of every set. */
  const combos = (list: Axis[]): CellProps[] =>
    list.reduce<CellProps[]>((acc, axis) => acc.flatMap((c) => axis.values.map((v) => ({ ...c, [axis.name]: v }))), [{}]);

  // The glyph a slot shows by default, checked against the vocabulary rather than trusted.
  const vocabulary = (iconContract.options.name as { values: readonly string[] }).values;
  const iconDefault = (slot: string) => {
    const name = realization.slots[slot]?.icon ?? DEFAULT_ICON;
    if (!vocabulary.includes(name)) throw new Error(`slot ${slot}: ${name} is not a stable icon name`);
    return name;
  };
  // Beside each row: its variant at rest, with each optional icon slot switched on in turn, or, for a
  // realization that names samples, holding each sample text.
  const samples = realization.samples;
  if (samples && realization.slots[samples.slot]?.holds !== "text") throw new Error(`samples: ${samples.slot} is not a text slot`);
  const showcase: ComponentSet["showcase"] = {
    base: {
      ...(hasStates ? { [realization.state.axis]: realization.state.rest } : {}),
      ...(iconWhen ? { [iconWhen]: "false" } : {}),
    },
    ...(samples
      ? { title: samples.title }
      : Object.values(realization.slots).some((spec) => spec.holds === "icon" && spec.shown)
        ? { title: "without icon" }
        : {}),
    columns: [
      ...Object.entries(realization.slots)
        .filter(([slot, spec]) => spec.holds === "icon" && !requiredSlot(slot))
        // Beside the default, the other way: switched on where it starts off, off where it starts on.
        .map(([slot, spec]) =>
          spec.holds === "icon" && spec.shown ? { slot, label: `${slot}: off`, properties: { [slot]: false } } : { slot, properties: { [slot]: true } },
        ),
      ...(samples?.values ?? []).map((value) => ({ slot: `${samples!.slot}=${value}`, label: value, properties: { [samples!.slot]: value } })),
    ],
  };

  // Where each slot lands, read off the part template: `pre`, the label, `post`.
  const slotOrder: string[] = [];
  // And the icon parts, in the same walk, so each layer lands where the template puts it.
  const drawnParts = realization.parts ?? {};
  const layerOrder: { kind: "slot" | "part"; name: string }[] = [];
  // Which part holds each slot, read off the template: the text is styled by that element.
  const slotPart: Record<string, string> = {};
  const walkTemplate = (node: unknown, holder?: string) => {
    if (!node || typeof node !== "object") return;
    const raw = node as { slot?: string; part?: string; textFromOption?: string; children?: unknown[] };
    // A text the template prints from an option is placed as the slot that names that option.
    const printedBy = raw.textFromOption
      ? Object.entries(realization.slots).find(([, spec]) => spec.holds === "text" && spec.option === raw.textFromOption)?.[0]
      : undefined;
    const n = printedBy ? { ...raw, slot: printedBy } : raw;
    // A repeated node places every item text of its collection, in order.
    const repeat = (node as { repeat?: string }).repeat;
    if (repeat && realization.collections?.[repeat]) {
      for (const [slot, spec] of Object.entries(realization.slots)) {
        if (spec.holds !== "text" || spec.item !== repeat || slotOrder.includes(slot)) continue;
        slotPart[slot] = n.part ?? holder ?? "root";
        slotOrder.push(slot);
        layerOrder.push({ kind: "slot", name: slot });
      }
    }
    // A placeholder is the host's own text, drawn where the host is.
    if (raw.part === "root" || (holder === undefined && raw.part === undefined)) {
      for (const [slot, spec] of Object.entries(realization.slots)) {
        if (spec.holds !== "text" || !spec.pseudo || slotOrder.includes(slot)) continue;
        slotPart[slot] = "root";
        slotOrder.push(slot);
        layerOrder.push({ kind: "slot", name: slot });
      }
    }
    if (n.slot && (n.part ?? holder)) slotPart[n.slot] = (n.part ?? holder)!;
    if (n.part && drawnParts[n.part] && !layerOrder.some((l) => l.kind === "part" && l.name === n.part)) layerOrder.push({ kind: "part", name: n.part });
    if (n.slot && realization.slots[n.slot] && !slotOrder.includes(n.slot)) {
      slotOrder.push(n.slot);
      layerOrder.push({ kind: "slot", name: n.slot });
    }
    for (const child of n.children ?? []) walkTemplate(child, n.part ?? holder);
  };
  walkTemplate(signature.template);
  // Content texts sit inside other signatures' templates: found in the markup, not placed by this one.
  const unplaced = Object.entries(realization.slots)
    .filter(([slot, spec]) => !slotOrder.includes(slot) && !(spec.holds === "text" && (spec.item === "content" || spec.mountedIn)))
    .map(([slot]) => slot);
  if (unplaced.length) throw new Error(`slots the template never places: ${unplaced.join(", ")}`);

  const sets: ComponentSet[] = [];
  const intern = <T>(table: Record<string, T>, value: T) => {
    const id = hash(value);
    table[id] = value;
    return id;
  };
  const everyAxis = axes;
  for (const splitValue of splitValues) {
    // What the contract excludes for this set's value (Steps' segments take no orientation): not an
    // axis of this set, and the option left out of its every cell.
    const excludes = (signature as { excludes?: Record<string, readonly string[]> }).excludes ?? {};
    const excluded = realization.splitBy && splitValue ? (excludes[`${realization.splitBy}=${splitValue}`] ?? []) : [];
    const axes = everyAxis.filter((a) => !excluded.includes(a.name));
    const cells: Cell[] = [];
    for (const props of combos(axes)) {
      const options: Record<string, string | boolean> = { ...defaults, ...(realization.splitBy && splitValue ? { [realization.splitBy]: splitValue } : {}) };
      for (const name of excluded) delete options[name];
      for (const axis of axes) {
        if (axis === stateAxis) continue;
        const option = contract.options[axis.name];
        if (props[axis.name] === UNSET) delete options[axis.name];
        else options[axis.name] = option.type === "boolean" ? props[axis.name] === "true" : props[axis.name];
      }
      for (const name of stateOptions) {
        if (props[stateAxis.name] === stateName(name)) options[name] = true;
        else if (contract.options[name].default === undefined) delete options[name];
        else options[name] = false;
      }
      const iconChildren = iconWhen !== undefined && options[iconWhen] === true;
      const interaction = interactions.find((i) => i.name === props[stateAxis.name]);
      const attributed = realization.state.attributes?.find((a) => a.name === props[stateAxis.name]);
      if (attributed?.given) Object.assign(options, attributed.given);
      const { host, styles: cascaded, pseudo } = computeCell({ options, icons: true, iconChildren }, interaction ? [interaction.pseudo] : [], attributed?.attrs, attributed?.on);
      const cellProps: CellProps = { ...(realization.splitBy && splitValue ? { [realization.splitBy]: splitValue } : {}), ...props };
      const inherited = {
        "font-family": `var(${realization.stage.label.fontFamily})`,
        ...Object.fromEntries(Object.entries(realization.stage.inherit ?? {}).map(([name, token]) => [name, `var(${token})`])),
      };
      const ctxOf = (computed: Computed): Context => ({ computed, registry, cell: cellProps, hookPrefix, component: realization.contract, inherited });
      const ctx = (el: Element): Context => ctxOf(cascaded.get(el)!);

      /*
       * THE NESTED DRAWING: the element's own children, in document order. A text run is its slot's
       * layer (known by the sample it was emitted with), a mounted icon an icon layer, an element that
       * lays out or paints a frame holding its own layers, and a wrapper that does neither is looked
       * through. What is clipped to an accessible name only is not drawn.
       */
      const partOf = (el: Element) => {
        for (const [part, cls] of Object.entries(contract.parts)) if (el.classList.contains(cls)) return part;
        // A part of another contract composed in (a Tile's content inside an Accordion): its BEM name.
        for (const cls of Array.from(el.classList)) {
          const bem = /^sk-[a-z-]+__([a-z-]+)$/.exec(cls);
          if (bem) return bem[1];
        }
        return undefined;
      };
      const slotOfText = (text: string) =>
        Object.entries(realization.slots).find(([, spec]) => spec.holds === "text" && spec.sample === text)?.[0];
      const slotOfPart = (part: string | undefined) => (part ? Object.entries(slotPart).find(([, p]) => p === part)?.[0] : undefined);
      const clipped = (el: Element) => {
        const c = cascaded.get(el)!;
        return (
          /^(1px|0)$/.test(c.get("width") ?? "") &&
          /^(1px|0)$/.test(c.get("height") ?? "") &&
          (/hidden|clip/.test(c.get("overflow") ?? "") || /inset\(50%\)/.test(c.get("clip-path") ?? ""))
        );
      };
      const paints = (el: Context) => {
        const { strokes, fills, effects, ...box } = frameOf(el);
        const zero = (b: Bound<number> | undefined) => !b || ("value" in b && b.value === 0);
        return (
          strokes.length > 0 || fills.length > 0 || effects.length > 0 || box.width !== undefined || box.height !== undefined ||
          box.grow === true || !zero(box.padding.top) || !zero(box.padding.left) || !zero(box.padding.bottom) || !zero(box.padding.right)
        );
      };
      /** A length as the pixels it comes to, when it is plain ones (a padding token is); else undefined. */
      const lengthOf = (text: string, el: Element): number | undefined => {
        try {
          return Number(evaluateAs("number", substituted(text, ctx(el)), "light"));
        } catch {
          return undefined;
        }
      };
      const pixels = (el: Element, name: string): number | undefined => lengthOf(cascaded.get(el)!.get(name) ?? "0", el);
      /** A width or height given as a percentage (`inline-size: var(--sk-progress-fill)`), as that number. */
      const percent = (el: Element, name: string): number | undefined => {
        const raw = cascaded.get(el)!.get(name);
        const match = raw ? /^(-?\d*\.?\d+)%$/.exec(substituted(raw, ctx(el))) : null;
        return match ? Number(match[1]) : undefined;
      };
      /** The room inside an element `outer` wide, when its side padding is plain pixels. */
      const innerOf = (el: Element, outer: number | undefined) => {
        const left = pixels(el, "padding-left");
        const right = pixels(el, "padding-right");
        return outer === undefined || left === undefined || right === undefined ? undefined : outer - left - right;
      };

      /**
       * A child's declarations as its frame reads them. A percentage is of the parent's width: pixels
       * when that is known, the whole of it (a stretch) at 100%, hug otherwise; a full height across a
       * row stretches it too. `inherit` takes the parent's value (a Progress bar's corners).
       */
      const sizing = (child: Element, inner: number | undefined, downward: boolean) => {
        const sized = new Map(cascaded.get(child)!);
        const parent = child.parentElement ? cascaded.get(child.parentElement) : undefined;
        for (const [name, value] of sized) if (value === "inherit" && parent?.get(name) !== undefined) sized.set(name, parent.get(name)!);
        const widthPercent = percent(child, "width");
        const heightPercent = percent(child, "height");
        const across = widthPercent !== undefined && widthPercent !== 100 && inner !== undefined ? (inner * widthPercent) / 100 : undefined;
        if (widthPercent !== undefined) {
          if (across !== undefined) sized.set("width", `${across}px`);
          else sized.delete("width");
        }
        if (heightPercent !== undefined) sized.delete("height");
        const stretch = (heightPercent === 100 && !downward) || (widthPercent === 100 && downward);
        return { computed: sized, across, stretch };
      };

      /** A part's own state layer (a checkbox's control is the one that is hovered), under its content. */
      const overlaysOf = (el: Element): Layer[] =>
        (Object.entries(realization.overlays) as ["before" | "after", string][]).flatMap(([which, name]) => {
          const generated = pseudo.get(el)?.[which];
          const paint = generated && overlayOf(ctxOf(generated));
          return paint?.length ? [{ kind: "overlay" as const, slot: name, fills: paint }] : [];
        });
      /** A part's own focus ring (a checkbox's control, outlined while its input has focus), over it. */
      const ringsOf = (el: Element): Layer[] => {
        const ring = ringOf(ctx(el));
        return ring ? [{ kind: "ring" as const, slot: realization.ring, ...ring }] : [];
      };

      /**
       * A pseudo-element placed absolutely that paints (a step's connector to the next step): a frame
       * out of auto layout, its insets and size resolved against the element's box, a percentage of a
       * size that is known in pixels, and a `100%` of one that is not running on to that edge.
       */
      const paintedPseudosOf = (el: Element, width: number | undefined, height: number | undefined): Layer[] =>
        (["before", "after"] as const).flatMap((which) => {
          const generated = pseudo.get(el)?.[which];
          if (!generated || generated.get("content") === undefined || generated.get("content") === "none") return [];
          if (generated.get("position") !== "absolute" || generated.get("background") === undefined) return [];
          const c = ctxOf(generated);
          if (edgeOf(c) || overlayOf(c)) return [];
          // See-through (a tab's indicator while not selected): nothing to draw.
          const opacity = generated.get("opacity");
          if (opacity !== undefined && lengthOf(opacity, el) === 0) return [];
          const paint = backgroundOf(c, "fill");
          // Clear paint draws nothing (a Toc entry that is not the current one): no layer for it.
          const clear = (p: (typeof paint)[number]) => p.type === "SOLID" && "value" in p.color && p.color.value.a === 0;
          if (!paint.length || paint.every(clear)) return [];
          const at = (name: string, base: number | undefined): number | "reach" | undefined => {
            const raw = generated.get(name);
            if (raw === undefined || raw === "auto") return undefined;
            const text = substituted(raw, c);
            if (/%/.test(text)) {
              if (base === undefined) return /^(calc\()?\s*100%/.test(text) ? "reach" : undefined;
              return lengthOf(text.replace(/(-?\d*\.?\d+)%/g, (_, n) => `${(Number(n) * base) / 100}px`), el);
            }
            return lengthOf(text, el);
          };
          const x = at("left", width) ?? 0;
          const y = at("top", height) ?? 0;
          const w = at("width", width);
          // No height, but pinned top and bottom (a Toc's marker): it runs down to the bottom inset.
          const bottom = at("bottom", height);
          const h = at("height", height) ?? (typeof bottom === "number" ? "reach" : undefined);
          const reachGap = at("height", height) === undefined && typeof bottom === "number" ? bottom : 0;
          if (x === "reach" || y === "reach" || typeof w !== "number" || h === undefined) return [];
          // `translate: -50% 0` (a Timeline's connector, centred on its rail): a share of its own width.
          const [tx = "0"] = (generated.get("translate") ?? "").split(/\s+/).filter(Boolean);
          const shiftX = /%$/.test(tx) ? (Number.parseFloat(tx) / 100) * w : 0;
          const px = (n: number) => ({ value: n, expression: `${n}px` });
          const zero = { value: 0, expression: "0" };
          const box: Box = {
            direction: "HORIZONTAL",
            mainAlign: "MIN",
            crossAlign: "MIN",
            width: px(w),
            ...(typeof h === "number" ? { height: px(h) } : {}),
            padding: { top: zero, right: zero, bottom: zero, left: zero },
            clipsContent: false,
            absolute: { x: x + shiftX, y, ...(h === "reach" ? { reach: "bottom" as const, ...(reachGap ? { reachGap } : {}) } : {}) },
          };
          return [{ kind: "frame" as const, slot: which, box: intern(styles.boxes, box), surface: intern(styles.surfaces, { strokes: [], fills: paint, effects: [] }), layers: [] }];
        });

      /** The bars an element's pseudo-elements paint along its edges, drawn over its content. */
      const edgesOf = (el: Element): Layer[] =>
        (["before", "after"] as const).flatMap((which) => {
          const generated = pseudo.get(el)?.[which];
          const edge = generated && edgeOf(ctxOf(generated));
          return edge ? [{ kind: "edge" as const, slot: "edge", ...edge }] : [];
        });

      /**
       * Siblings pulled over one another by a shared negative leading margin (an AvatarGroup's
       * stack): that overlap, as the negative gap Figma's auto layout draws it with.
       */
      const overlapOf = (el: Element): Bound<number> | undefined => {
        const kids = Array.from(el.children).filter((c) => !clipped(c) && cascaded.get(c)?.get("display") !== "none");
        if (kids.length < 2) return undefined;
        const lead = (c: Element) => cascaded.get(c)?.get("margin-inline-start") ?? cascaded.get(c)?.get("margin-left");
        const raw = lead(kids[1]);
        if (raw === undefined || kids.slice(1).some((c) => lead(c) !== raw)) return undefined;
        const value = lengthOf(raw, kids[1]);
        return value !== undefined && value < 0 ? { value, expression: raw } : undefined;
      };

      /**
       * Whether `el` lays its content out as plain block flow with blocks in it (a `<details>`: its
       * summary over its content): then they stack down, where a block of inline content reads across.
       */
      const blockFlow = (el: Element) => {
        const own = cascaded.get(el)?.get("display");
        if (own !== undefined && own !== "block" && own !== "list-item") return false;
        const blocks = Array.from(el.children).filter((c) => {
          const style = cascaded.get(c);
          if (!style || clipped(c) || style.get("position") === "absolute" || style.get("display") === "none") return false;
          const d = style.get("display");
          return d !== undefined ? /^(block|flex|grid|list-item|table)$/.test(d) : BLOCK_TAGS.has(c.localName);
        });
        return blocks.length >= 2;
      };

      /**
       * `inner`: the width inside `el`, when it is known (the realization's drawing width, carried down
       * through fixed widths and spanning blocks), for children sized as a percentage of it.
       */
      const nestedLayers = (el: Element, inner?: number): Layer[] => {
        const out: Layer[] = [];
        // In a grid laid across, a child in an `fr` column fills the row, as flex-grow does.
        const tracks = gridTracks(ctx(el));
        const rows = /grid/.test(ctx(el).computed.get("display") ?? "") ? gridTracks(ctx(el), "grid-template-rows") : [];
        // An in-flow `::before` is the first grid item (a Procedure's step number): the children
        // start from the next column.
        const lead = pseudo.get(el)?.before;
        let column =
          lead && lead.get("content") !== undefined && lead.get("content") !== "none" && lead.get("position") !== "absolute" && !/^1\s*\/\s*1$/.test(lead.get("grid-area") ?? "")
            ? 1
            : 0;
        let row = 0;
        // What the fixed columns leave for the `fr` one, when the width is known: each other column's
        // own width (a track length, or its child's width), less the gaps between them.
        const frRoom = (() => {
          if (inner === undefined || tracks.length < 2) return undefined;
          const kids = Array.from(el.children).filter((c) => !clipped(c) && cascaded.get(c)?.get("position") !== "absolute");
          let taken = 0;
          for (const [i, track] of tracks.entries()) {
            if (/fr\b/.test(track)) continue;
            const kid = kids[i];
            const width = !/^auto$|content/.test(track) ? lengthOf(track, el) : kid ? pixels(kid, "width") : undefined;
            if (width === undefined) return undefined;
            taken += width;
          }
          const gap = pixels(el, cascaded.get(el)!.has("column-gap") ? "column-gap" : "gap") ?? 0;
          return Math.max(0, inner - taken - gap * (tracks.length - 1));
        })();
        const filling = new Set<Layer>();
        const computed = ctx(el).computed;
        const display = computed.get("display") ?? "";
        const crossAlign = /grid/.test(display) ? computed.get("justify-items") : computed.get("align-items");
        // Children laid down a column (a flex column, a grid of one track); stacking when it stretches them.
        const downward =
          (/flex/.test(display) && /column/.test(computed.get("flex-direction") ?? "")) || (/grid/.test(display) && tracks.length <= 1) || blockFlow(el);
        const stretchy = crossAlign === undefined || crossAlign === "normal" || crossAlign === "stretch";
        const stacking = downward && stretchy;
        // A flex row stretches its items to its height unless told otherwise (a Segmented's options).
        // A minimum counts as set (a Segmented's track grows with an icon above its label). Drawn only where that height is set: in Figma, items filling a row that hugs them would leave
        // it nothing to hug.
        const rowHeight = computed.get("height") ?? computed.get("min-height");
        const rowStretches = !downward && /flex/.test(display) && stretchy && rowHeight !== undefined && rowHeight !== "auto" && !/%/.test(rowHeight);
        // A flex row whose children all grow share its known width evenly (Steps: `flex: 1 1 0` each).
        const growing = Array.from(el.children).filter((c) => !clipped(c) && cascaded.get(c)?.get("position") !== "absolute");
        const share =
          inner !== undefined && !downward && /flex/.test(display) && growing.length > 0 && growing.every((c) => Number(cascaded.get(c)?.get("flex-grow") ?? 0) > 0)
            ? (inner - (pixels(el, cascaded.get(el)!.has("column-gap") ? "column-gap" : "gap") ?? 0) * (growing.length - 1)) / growing.length
            : undefined;
        // Siblings of one part (LabelledSeparator's two rules) are told apart by number: `rule`, `rule 2`.
        const seen = new Map<string, number>();
        const unique = (slot: string) => {
          const n = (seen.get(slot) ?? 0) + 1;
          seen.set(slot, n);
          return n === 1 ? slot : `${slot} ${n}`;
        };
        // An element with `display: contents` is no box: its children lay out as the parent's own.
        const laidOut = (parent: Element): ChildNode[] =>
          Array.from(parent.childNodes).flatMap((node) =>
            node.nodeType === 1 && cascaded.get(node as Element)?.get("display") === "contents" ? laidOut(node as Element) : [node],
          );
        for (const node of laidOut(el)) {
          if (node.nodeType === 3) {
            // White space collapses, as HTML renders it: the emitter wraps long text across lines.
            const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
            if (!text) continue;
            const slot = slotOfText(text) ?? slotOfPart(partOf(el)) ?? "text";
            const spec = realization.slots[slot];
            if (spec?.holds === "text" && spec.hidden) continue;
            const optional = spec ? !requiredSlot(slot) : false;
            // Text set at no size at all (a segmented step's number, hidden that way) is not drawn.
            const look = textOf(ctx(el));
            if ("value" in look.fontSize && look.fontSize.value === 0) continue;
            // Drawn at a width, running text wraps inside its block unless it is told not to.
            // A run of text is a grid item too: it takes its column, and an `fr` one it fills.
            const textTrack = tracks.length > 1 ? tracks[column++] : undefined;
            const inFr = textTrack !== undefined && /fr\b/.test(textTrack);
            // Only a block whose width is known has one to wrap in: a tab's label hugs its tab. And not
            // one that centres its content (a step's disc): there the text sits centred, at its size.
            const centres = /center/.test(crossAlign ?? "") || /center/.test(computed.get("justify-content") ?? "");
            const wraps = inFr || (realization.width && inner !== undefined && computed.get("white-space") !== "nowrap" && !centres);
            out.push({
              kind: "text",
              slot,
              textProperty: slot,
              ...(optional ? { visibleProperty: `show ${slot}` } : {}),
              ...(wraps ? { fill: true as const } : {}),
              // Text of the template's own (a Breadcrumb's "/"), not a slot: drawn as written.
              ...(spec ? {} : { characters: text }),
              text: look,
            });
            if (inFr) filling.add(out[out.length - 1]);
            continue;
          }
          if (node.nodeType !== 1) continue;
          const child = node as Element;
          // Not shown (hidden, or see-through: the face a toggle is not on): not drawn, icons included.
          const shownStyle = cascaded.get(child)!;
          if (shownStyle.get("visibility") === "hidden" || shownStyle.get("display") === "none" || child.hasAttribute("hidden")) continue;
          const seeThrough = shownStyle.get("opacity");
          if (seeThrough !== undefined && lengthOf(seeThrough, child) === 0) continue;
          // An auto leading margin in a flex row (a Navbar's actions) pushes the rest to the end: a
          // spacer that takes the free room, drawn just before it.
          if (!downward && /flex/.test(display) && (shownStyle.get("margin-inline-start") ?? shownStyle.get("margin-left")) === "auto") {
            const zero = { value: 0, expression: "0" };
            out.push({
              kind: "frame",
              slot: unique("spacer"),
              box: intern(styles.boxes, { direction: "HORIZONTAL", mainAlign: "MIN", crossAlign: "MIN", grow: true, padding: { top: zero, right: zero, bottom: zero, left: zero }, clipsContent: false }),
              surface: intern(styles.surfaces, { strokes: [], fills: [], effects: [] }),
              layers: [],
            });
          }
          if (child.classList.contains(iconContract.parts.root)) {
            const part = partOf(el);
            const slot = slotOfPart(part) ?? part ?? "icon";
            const baked = child.getAttribute("data-glyph");
            const named =
              realization.slots[slot]?.icon ?? (part ? drawnParts[part]?.icon : undefined) ?? (baked && vocabulary.includes(baked) ? baked : DEFAULT_ICON);
            if (!vocabulary.includes(named)) throw new Error(`icon ${slot}: ${named} is not a stable icon name`);
            const optional = realization.slots[slot] ? !requiredSlot(slot) : false;
            // Two icons in one part are two layers: `root`, `root 2`.
            out.push({ kind: "icon", slot: unique(slot), ...(optional ? { visibleProperty: slot } : {}), default: named, icon: iconOf(ctx(child)) });
            continue;
          }
          if (clipped(child)) continue;
          // Not drawn until a script shows it (a Segmented's sliding indicator): not drawn here either.
          const own = cascaded.get(child)!;
          if (own.get("visibility") === "hidden" || own.get("display") === "none" || child.hasAttribute("hidden")) continue;
          // A closed `<details>` shows its summary alone, as the browser's own sheet has it.
          if (el.localName === "details" && !el.hasAttribute("open") && child.localName !== "summary") continue;
          // Present but see-through (the indicator a checkbox's state does not show): not drawn.
          const opacity = own.get("opacity");
          if (opacity !== undefined && lengthOf(opacity, child) === 0) continue;
          const { computed: sized, across, stretch } = sizing(child, inner, downward);
          // Its column, in a grid laid across: an `fr` one fills the row, a length one sets its width
          // (a DescriptionList's 10rem term), `auto` leaves it hugging.
          const track = tracks.length > 1 ? tracks[column++] : undefined;
          const fixedTrack = track !== undefined && !/fr\b|^auto$|content/.test(track);
          if (fixedTrack) sized.set("width", track);
          // Down rows, a length row sets its child's height (a step's marker row).
          const rowTrack = rows.length > 0 && tracks.length <= 1 ? rows[row++] : undefined;
          const fixedRow = rowTrack !== undefined && !/fr\b|^auto$|content/.test(rowTrack);
          if (fixedRow) sized.set("height", rowTrack);
          // An only child slid along by `translateX` (a switch's thumb, on) sits that much further in:
          // what auto layout says with the parent's leading padding.
          const only = child.children.length === 1 ? child.children[0] : undefined;
          const slide = only && /^translateX\((.+)\)$/.exec(cascaded.get(only)?.get("transform") ?? "")?.[1];
          if (slide) sized.set("padding-left", `calc(${sized.get("padding-left") ?? "0px"} + ${slide})`);
          // An `fr` column gets what the other columns and the gaps leave of a known width.
          const trackWidth = fixedTrack ? lengthOf(track, child) : track !== undefined && /fr\b/.test(track) ? frRoom : undefined;
          // A field inside (a PasswordInput's input) shows its placeholder, in its `::placeholder` look.
          const fieldSlot = (kind: "placeholder" | "value") =>
            Object.entries(realization.slots).find(([, spec]) => spec.holds === "text" && spec.pseudo === kind)?.[0];
          const placeholderSlot = fieldSlot("placeholder");
          const valueSlot = fieldSlot("value");
          // With no `::placeholder` rule of its own, the browser's: the field's colour, dimmed.
          const ownColor = cascaded.get(child)!.get("color") ?? (inherited as Record<string, string>).color;
          const shown =
            placeholderSlot && child.hasAttribute("placeholder")
              ? (pseudo.get(child)?.placeholder ?? new Map([...cascaded.get(child)!, ["color", `color-mix(in oklab, ${ownColor} 54%, transparent)`]]))
              : undefined;
          // A field's text spans the field, so its own alignment (a NumberField's centred number) shows.
          const fieldText = (slot: string, look: Computed): Layer => ({
            kind: "text",
            slot,
            textProperty: slot,
            ...(requiredSlot(slot) ? {} : { visibleProperty: `show ${slot}` }),
            fill: true,
            text: textOf(ctxOf(look)),
          });
          // A value shows instead of the placeholder, as a field does once it holds one.
          const placeholderLayers: Layer[] =
            valueSlot && /^(input|textarea)$/.test(child.localName) && child.getAttribute("value")
              ? [fieldText(valueSlot, cascaded.get(child)!)]
              : shown
                ? [fieldText(placeholderSlot!, shown)]
                : [];
          const onlyText = child.children.length === 0;
          if (onlyText && !fixedTrack && !fixedRow && !paints(ctxOf(sized))) {
            const flat = nestedLayers(child, inner);
            // Its text fills the `fr` column it stands in (a DescriptionList's value beside its term).
            const fills = track !== undefined && /fr\b/.test(track);
            for (const layer of flat) {
              const kept = fills && layer.kind === "text" ? { ...layer, fill: true as const } : layer;
              if (fills) filling.add(kept);
              out.push(kept);
            }
            continue;
          }
          const { strokes, fills, effects, ...laid } = frameOf(ctxOf(sized));
          const stacked = blockFlow(child) ? { ...laid, direction: "VERTICAL" as const } : laid;
          // A column whose lines are centred (`text-align: center`, a step's label and description)
          // centres what it holds: its texts hug, so centring them is what centring their lines does.
          const flowed =
            stacked.direction === "VERTICAL" && stacked.crossAlign === "MIN" && cascaded.get(child)!.get("text-align") === "center"
              ? { ...stacked, crossAlign: "CENTER" as const }
              : stacked;
          const overlap = overlapOf(child);
          const measured = overlap ? { ...flowed, gap: overlap } : flowed;
          // Placed by its insets rather than laid out (a timeline's marker): where they come to.
          const absolute = (() => {
            if (own.get("position") !== "absolute") return undefined;
            const side = (name: string) => {
              const raw = own.get(name);
              return raw === undefined || raw === "auto" ? undefined : lengthOf(raw, child);
            };
            const left = side("left"), right = side("right"), top = side("top"), bottom = side("bottom");
            const fromRight = left === undefined && right !== undefined;
            const fromBottom = top === undefined && bottom !== undefined;
            const x = fromRight ? right : (left ?? 0);
            const y = fromBottom ? bottom : (top ?? 0);
            if (x === undefined || y === undefined) return undefined;
            // `translate: 35% -35%`: shares of its own size, applied once it is measured.
            const [tx = "0", ty = "0"] = (own.get("translate") ?? "").split(/\s+/).filter(Boolean);
            const share = (t: string) => (/%$/.test(t) ? Number.parseFloat(t) / 100 : 0);
            const shift = share(tx) || share(ty) ? { shift: { x: share(tx), y: share(ty) } } : {};
            return { x, y, ...(fromRight ? { fromRight: true as const } : {}), ...(fromBottom ? { fromBottom: true as const } : {}), ...shift };
          })();
          const selfAlign = own.get("align-self");
          const filled = rowStretches && !measured.height && (selfAlign === undefined || selfAlign === "auto" || selfAlign === "stretch");
          const frameBox = absolute ? { ...measured, absolute } : stretch || filled ? { ...measured, stretch: true as const } : measured;
          const box = track && /fr\b/.test(track) ? { ...frameBox, grow: true as const } : frameBox;
          const slot = unique(partOf(child) ?? child.localName);
          // Drawn at a width, a block down a column spans it, as CSS stretches it by default; so does
          // a block inside a plain block (a nav link filling its list item), the one thing on its line.
          const blockLevel = (d: string | undefined) => d === undefined || /^(block|flex|grid|list-item)$/.test(d);
          const inFlow = !/flex|grid/.test(display) && blockLevel(display || undefined) && blockLevel(cascaded.get(child)!.get("display"));
          const spans = realization.width && inner !== undefined && (stacking || inFlow) && !box.width && !absolute;
          // A part that holds nothing but an optional icon comes and goes with it, box and all.
          const ownWidth = across ?? trackWidth ?? share ?? (spans || frameBox.stretch ? inner : undefined);
          const ownHeight = box.height && "value" in box.height ? box.height.value : undefined;
          const inside = [
            ...paintedPseudosOf(child, ownWidth, ownHeight),
            ...overlaysOf(child),
            ...placeholderLayers,
            ...nestedLayers(child, innerOf(child, ownWidth)),
            ...edgesOf(child),
            ...ringsOf(child),
          ];
          // A box with nothing in it that paints nothing and sizes nothing (segments' hidden labels'
          // wrapper) is not drawn: auto layout would still give it a gap.
          // A side of zero is no size: a ButtonGroup's inset divider is a zero-width span whose line is an undrawn `::before`.
          const takesRoom = (side: typeof box.width | typeof box.height) => side !== undefined && !("value" in side && side.value === 0);
          if (!inside.length && !strokes.length && !fills.length && !effects.length && !takesRoom(box.width) && !takesRoom(box.height) && !absolute) continue;
          const lone = inside.length === 1 && inside[0].kind === "icon" && inside[0].visibleProperty ? inside[0] : undefined;
          out.push({
            kind: "frame",
            slot,
            ...(lone ? { visibleProperty: lone.visibleProperty } : {}),
            // Down a column it stretches across; in a block laid as a row it grows along it.
            box: intern(styles.boxes, spans ? (downward ? { ...box, stretch: true as const } : { ...box, grow: true as const }) : box),
            surface: intern(styles.surfaces, { strokes, fills, effects }),
            layers: lone ? [{ ...lone, visibleProperty: undefined }] : inside,
          });
        }
        // An in-flow `::before` or `::after` that paints (a picked tile's dot) is a box of its own,
        // first or last among the element's content.
        for (const which of ["before", "after"] as const) {
          const generated = pseudo.get(el)?.[which];
          if (!generated || generated.get("content") === undefined || generated.get("content") === "none") continue;
          if (generated.get("position") === "absolute" || generated.get("position") === "fixed") continue;
          if (/^1\s*\/\s*1$/.test(generated.get("grid-area") ?? "")) continue;
          const { strokes, fills, effects, ...box } = frameOf(ctxOf(generated));
          if (!fills.length && !strokes.length) continue;
          // What it says: a string, or a counter (a Procedure's step number), counted as the
          // element's place among its siblings of the same kind.
          const content = generated.get("content") ?? "";
          const quoted = /^["'](.*)["']$/.exec(content)?.[1];
          const counted = /^counter\(/.test(content)
            ? String(Array.from(el.parentElement?.children ?? []).filter((s) => s.className === el.className).indexOf(el) + 1)
            : undefined;
          const said = quoted || counted;
          const layer: Layer = {
            kind: "frame",
            slot: which,
            box: intern(styles.boxes, box),
            surface: intern(styles.surfaces, { strokes, fills, effects }),
            layers: said ? [{ kind: "text", slot: "text", textProperty: "text", characters: said, text: textOf(ctxOf(generated)) }] : [],
          };
          if (which === "before") out.unshift(layer);
          else out.push(layer);
        }
        // A `::before` laid in the same grid cell as the element's content (a radio's circle, under its
        // dot) is a box the content sits centred in: drawn as that frame, holding the rest.
        const under = pseudo.get(el)?.before;
        if (under && under.get("content") !== undefined && under.get("position") !== "absolute" && /^1\s*\/\s*1$/.test(under.get("grid-area") ?? "")) {
          const { strokes, fills, effects, ...box } = frameOf(ctxOf(under));
          const ring = ringOf(ctxOf(under));
          return [
            {
              kind: "frame",
              slot: "before",
              box: intern(styles.boxes, { ...box, direction: "VERTICAL", mainAlign: "CENTER", crossAlign: "CENTER" }),
              surface: intern(styles.surfaces, { strokes, fills, effects }),
              layers: [...out, ...(ring ? [{ kind: "ring" as const, slot: realization.ring, ...ring }] : [])],
            },
          ];
        }
        // Only a text alone in its block, or down a column, has the block's width to fill: beside
        // others in a row (an attribution and its source) each keeps its own. Down a column that
        // centres its items (an EmptyState), a line still wraps at the column's width, and its
        // centring is the text's own alignment.
        if (!downward && out.length > 1)
          return out.map((layer) => (layer.kind === "text" && layer.fill && !filling.has(layer) ? { ...layer, fill: undefined } : layer));
        return out;
      };

      try {
        const layers: Layer[] = [];
        // Pseudo-elements that paint go under the content, first.
        for (const [which, name] of Object.entries(realization.overlays) as ["before" | "after", string][]) {
          const box = pseudo.get(host)?.[which];
          const fills = box && overlayOf(ctxOf(box));
          if (fills?.length) layers.push({ kind: "overlay", slot: name, fills });
        }
        if (realization.nested) layers.push(...nestedLayers(host, innerOf(host, realization.width)));
        // Slots in the order the contract's template places them, never the realization's key order.
        else for (const entry of layerOrder) {
          if (entry.kind === "part") {
            // A fixed icon of the template's own: always shown, showing what the realization names.
            const holder = host.querySelector(`.${contract.parts[entry.name]}`);
            const glyph = holder?.querySelector(`.${iconContract.parts.root}`);
            if (!glyph) throw new Unsupported(`no icon in part ${entry.name}`);
            const name = drawnParts[entry.name].icon;
            if (!vocabulary.includes(name)) throw new Error(`part ${entry.name}: ${name} is not a stable icon name`);
            layers.push({ kind: "icon", slot: entry.name, default: name, icon: iconOf(ctx(glyph)) });
            continue;
          }
          const slot = entry.name;
          const spec = realization.slots[slot];
          if (spec.holds === "text" && spec.hidden) continue;
          const part = contract.parts[slot];
          const holder = part ? host.querySelector(`.${part}`) : host;
          const optional = !requiredSlot(slot);
          if (spec.holds === "icon" || iconChildren) {
            const glyph = holder?.querySelector(`.${iconContract.parts.root}`);
            if (!glyph) throw new Unsupported(`no icon in slot ${slot}`);
            layers.push({
              kind: "icon",
              slot,
              ...(optional ? { visibleProperty: slot } : {}),
              default: iconDefault(slot),
              icon: iconOf(ctx(glyph)),
            });
          } else {
            // Styled by the element that holds the text: a label part when there is one, else the host.
            const holderPart = slotPart[slot] && slotPart[slot] !== "root" ? contract.parts[slotPart[slot]] : undefined;
            const textHolder = (holderPart && host.querySelector(`.${holderPart}`)) || host;
            // A placeholder takes its look from the host's `::placeholder`, cascaded onto the host's own.
            const placeholder = spec.pseudo ? pseudo.get(host)?.placeholder : undefined;
            const text = textOf(placeholder ? ctxOf(placeholder) : ctx(textHolder));
            layers.push({ kind: "text", slot, textProperty: slot, ...(optional ? { visibleProperty: `show ${slot}` } : {}), text });
          }
        }
        // An outline draws over everything, last.
        const ring = ringOf(ctx(host));
        if (ring) layers.push({ kind: "ring", slot: realization.ring, ...ring });
        // Drawn at a width of its own, the host's authored one (a Dialog's, off the viewport) is not read.
        const hostStyle = new Map(cascaded.get(host)!);
        if (realization.width) hostStyle.delete("width");
        const { strokes, fills, effects, ...hostLaid } = frameOf(ctxOf(hostStyle));
        const hostFlow = realization.nested && blockFlow(host) ? { ...hostLaid, direction: "VERTICAL" as const } : hostLaid;
        const hostOverlap = realization.nested ? overlapOf(host) : undefined;
        const hostBox = hostOverlap ? { ...hostFlow, gap: hostOverlap } : hostFlow;
        const box = realization.width && !hostBox.width ? { ...hostBox, width: { value: realization.width, expression: `${realization.width}px` } } : hostBox;
        const key = Object.entries(props).map(([k, v]) => `${k}=${v}`).join(", ");
        const body = { key, props, box: intern(styles.boxes, box), surface: intern(styles.surfaces, { strokes, fills, effects }), layers: intern(styles.layers, layers) };
        // The id is not hashed: it says WHICH cell this is, the hash says whether it is current.
        cells.push({ id: cellId(setIdOf(splitValue), props), ...body, hash: hash(body) });
      } catch (error) {
        if (!(error instanceof Unsupported)) throw error;
        diagnostics.push({ severity: "warning", code: "CELL_UNSUPPORTED", subject: `${setIdOf(splitValue)}: ${JSON.stringify(props)}`, message: error.message });
      }
    }

    const properties: ComponentProperty[] = [];
    // Texts inside composed content that no variant draws (a Tooltip's trigger) get no property.
    const drawnTexts = new Set<string>();
    const collectTexts = (layers: readonly Layer[]) => {
      for (const layer of layers) {
        if (layer.kind === "text") drawnTexts.add(layer.slot);
        if (layer.kind === "frame") collectTexts(layer.layers);
      }
    };
    for (const cell of cells) collectTexts(styles.layers[cell.layers]);
    for (const [slot, spec] of Object.entries(realization.slots)) {
      if (spec.holds === "text" && spec.hidden) continue;
      if (spec.holds === "text" && spec.item && !drawnTexts.has(slot)) continue;
      if (spec.holds === "text") properties.push({ name: slot, type: "TEXT", default: spec.sample });
      // An optional icon slot starts off (Button's pre/post); an optional text starts shown, under
      // its own name so it does not collide with the text property beside it.
      if (!requiredSlot(slot)) {
        properties.push(
          spec.holds === "text" ? { name: `show ${slot}`, type: "BOOLEAN", default: true } : { name: slot, type: "BOOLEAN", default: spec.shown === true },
        );
      }
    }
    const setAxes = axes.map((a) => ({ name: a.name, values: a.values }));
    const defaultOf = (axis: Axis) =>
      axis === stateAxis ? realization.state.rest : String(defaults[axis.name] ?? axis.values[0]);
    // The contract's own order, largest first for the axes the realization reads that way.
    const drawn = (name: string) => {
      const axis = axes.find((a) => a.name === name);
      if (!axis) throw new Error(`grid axis ${name} is not an axis`);
      return { name, values: realization.grid.descending.includes(name) ? [...axis.values].reverse() : [...axis.values] };
    };
    const kept = (name: string) => !excluded.includes(name);
    const grid = { columns: realization.grid.columns.filter(kept).map(drawn), rows: realization.grid.rows.filter(kept).map(drawn) };
    const defaultCell = axes.map((a) => `${a.name}=${defaultOf(a)}`).join(", ");
    sets.push({
      kind: "component-set",
      id: setIdOf(splitValue),
      name: alone ? titleOf(setBase) : `${titleOf(setBase)} / ${splitValue ?? titleOf(word)}`,
      page: PAGE.id,
      axes: setAxes,
      grid,
      defaultCell,
      interactions: interactions.flatMap((i) =>
        i.trigger ? [{ axis: stateAxis.name, from: realization.state.rest, to: i.name, trigger: i.trigger }] : [],
      ),
      showcase,
      properties,
      cells,
      contractHash: surfaceHash(contract),
      visualHash: hash({ axes: setAxes, grid, defaultCell, showcase, properties, cells: cells.map((c) => c.hash) }),
    });
  }



  for (const selector of [...unmatchable].sort()) {
    diagnostics.push({ severity: "info", code: "SELECTOR_UNMATCHABLE", subject: `${realization.contract}: ${selector}`, message: "jsdom cannot evaluate it; treated as not matching" });
  }
  for (const block of rules.skipped) {
    diagnostics.push({ severity: "info", code: "CONDITION_SKIPPED", subject: `${block.sheet} ${block.condition}`, message: `${block.rules} rule(s) under a condition the evaluation context does not hold` });
  }
  return {
    sets,
    axisOrder: [...(realization.splitBy ? [realization.splitBy] : []), ...axes.map((a) => a.name)],
    options: { visual, nonVisual, excluded: [...realization.exclude] },
    naive: {
      allOptions: signature.options.reduce((n, name) => n * stateCount(contract.options[name]), 1),
      visualOptions: visual.reduce((n, name) => n * stateCount(contract.options[name]), 1),
    },
  };
}

const titleOf = (id: string) => id.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

/** What a signature adds to its contract's name, as a word: `BadgeDot` of `badge` is `dot`. */
function signatureWord(contractId: string, signature: string): string {
  const base = titleOf(contractId).replaceAll(" ", "");
  const rest = signature.startsWith(base) && signature.length > base.length ? signature.slice(base.length) : signature;
  return rest.replace(/\./g, "-").replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
}

/* ── the stage: the docs preview card's surface, by token ───────────────────────────────────────── */

function stageOf(realization: Realization, registry: Registry): Stage {
  const token = (name: string, kind: "color" | "number" | "string") => {
    const id = registry.token(name, kind);
    if (!id) throw new Error(`stage token ${name} is not a ${kind}`);
    return { variable: id };
  };
  const { label } = realization.stage;
  return {
    background: token(realization.stage.background, "color") as Bound<Rgba>,
    label: {
      color: token(label.color, "color"),
      fontFamily: token(label.fontFamily, "string"),
      fontSize: token(label.fontSize, "number"),
      fontWeight: token(label.fontWeight, "number"),
    },
    divider: token(realization.stage.divider, "color"),
  };
}

/**
 * A cell's deterministic id: its set, then every axis with its value in alphabetical order. The same
 * props always give the same id, whatever order the realization lists its axes in.
 */
export function cellId(setId: string, props: Record<string, string>): string {
  const pairs = Object.keys(props)
    .sort()
    .map((axis) => `${axis}=${props[axis]}`);
  return `${setId}/${pairs.join(",")}`;
}

/* ── the Icon contract, drawn by the chosen set ─────────────────────────────────────────────────── */

async function iconSetOf(realization: Realization, iconContract: ComponentContract): Promise<IconSet> {
  const option = iconContract.options.name as { values: readonly string[] };
  // The set is an Iconify collection bound by one of core's presets, the same path a consumer takes.
  const { iconSetFromIconify, iconifyPresets } = await import("@skryensya/core/iconify");
  const preset = iconifyPresets[realization.icons.export];
  if (!preset) throw new Error(`no icon preset ${realization.icons.export}`);
  const json = createRequire(import.meta.url)(`${realization.icons.module}/icons.json`);
  // Every name the contract declares, component marks and brand logos included: Figma draws the whole vocabulary.
  const set = iconSetFromIconify(json, preset, { components: true, brands: true }) as Record<string, { body: string; viewBox: string; attrs?: Record<string, string> }>;
  if (!option.values.includes(DEFAULT_ICON)) throw new Error(`the icon vocabulary has no ${DEFAULT_ICON}`);

  const first = set[option.values[0]];
  const attrs = first.attrs ?? {};
  const paint = attrs.stroke && attrs.stroke !== "none" ? "stroke" : "fill";
  const [, , width, height] = first.viewBox.split(/\s+/).map(Number);

  const icons = option.values.map((name) => {
    const data = set[name];
    if (!data) throw new Error(`${realization.icons.export} does not draw ${name}`);
    // The set's own presentation attributes, with `currentColor` made concrete: Figma has no inheritance.
    const presentation = Object.entries(data.attrs ?? {})
      .map(([k, v]) => `${k}="${v === "currentColor" ? "#000000" : v}"`)
      .join(" ");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${data.viewBox}" width="${width}" height="${height}" ${presentation}>${data.body.replaceAll("currentColor", "#000000")}</svg>`;
    return { id: `${iconContract.id}/${name}`, name, svg, hash: hash(svg) };
  });

  const body = {
    kind: "icon-set" as const,
    id: iconContract.id,
    name: titleOf(iconContract.id),
    page: PAGE.id,
    axis: "name",
    source: realization.icons.module,
    default: DEFAULT_ICON,
    paint: paint as IconSet["paint"],
    strokeWidth: Number(attrs["stroke-width"] ?? 0),
    size: width,
    icons,
  };
  return { ...body, hash: hash(body) };
}
