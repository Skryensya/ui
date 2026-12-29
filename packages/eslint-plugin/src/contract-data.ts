import raw from "@skryensya/core/install-manifest.json" with { type: "json" };
import type { ComponentContract } from "@skryensya/core/contract";
import { KIT_ROLES } from "@skryensya/core/kit-roles";
import { contracts } from "@skryensya/core/registry";

/*
 * EVERY FACT THE RULES CHECK, derived from the contracts and never typed here. A new part, a new
 * icon-only option or a new role reaches the linter by being declared in Core.
 *
 * Plain data on purpose: `scripts/build.ts` runs this module once and ships its result.
 */

export type IconOnlyRule = {
  /** The option that hides the text: `iconOnly`, `triggerIconOnly`. */
  readonly option: string;
  /** Props any one of which names the control. */
  readonly names: readonly string[];
  /** Props whose content is inside the control, so text in one of them names it too. */
  readonly content: readonly string[];
};

/** Props the React binding falls back to for the name, beyond what the contract asks of authored markup. */
const ALSO_NAMED_BY: Readonly<Record<string, readonly string[]>> = {
  Popover: ["title"],
  Window: ["title"],
};

export type Component = {
  /** What an app writes: `Dialog`, `Vaul.Trigger`. */
  readonly name: string;
  /** Where it is imported from. Not every component is in the root entry. */
  readonly entry: string;
};

export type OptionFacts = {
  /** Every value it takes, when the contract lists them. */
  readonly values?: readonly string[];
  /** What the component does when the prop is left out. */
  readonly default?: string | boolean | number;
};

export type ContractData = {
  /** React component → the props that are contract options. */
  readonly options: Readonly<Record<string, Readonly<Record<string, OptionFacts>>>>;
  /** React component → its icon-only rules. */
  readonly iconOnly: Readonly<Record<string, readonly IconOnlyRule[]>>;
  /** ARIA role → the React components that own it. */
  readonly roles: Readonly<Record<string, readonly Component[]>>;
  /** Part class (`sk-tabs__list`) → the React components that draw it. */
  readonly parts: Readonly<Record<string, readonly Component[]>>;
};

const manifest = raw as unknown as Record<string, { react: { entry: string; names: string[] } | null } | undefined>;

/**
 * The React component a signature is written as. Usually its name up to the dot (`Button.action` is
 * `Button`), the whole id when the binding exports it so (`Vaul.Trigger`), and the contract's first
 * component when the two are named differently (`Segmented` is `SegmentedControl`).
 */
function componentOf(contract: ComponentContract, signature: string): Component | undefined {
  const react = manifest[contract.id]?.react;
  if (!react) return undefined;
  const name = [signature, signature.split(".")[0]!].find((candidate) => react.names.includes(candidate)) ?? react.names[0]!;
  return { name, entry: react.entry };
}

function add(list: readonly Component[] | undefined, component: Component): readonly Component[] {
  return list?.some(({ name }) => name === component.name) ? list : [...(list ?? []), component];
}

function factsOf(contract: ComponentContract, name: string): OptionFacts {
  const option = contract.options[name]!;
  const source = option.valuesFrom;
  const values = option.values ?? (source && (contracts as Record<string, ComponentContract>)[source.contract]?.options[source.option]?.values);
  return { ...(values && { values }), ...(option.default !== undefined && { default: option.default }) };
}

/** One prop over several signatures of a component: any of their values, and a default only if they agree on it. */
function merged(a: OptionFacts, b: OptionFacts): OptionFacts {
  return {
    ...(a.values && b.values && { values: [...new Set([...a.values, ...b.values])] }),
    ...(a.default !== undefined && a.default === b.default && { default: a.default }),
  };
}

function derive(): ContractData {
  const all = Object.values(contracts) as readonly ComponentContract[];
  const options: Record<string, Record<string, OptionFacts>> = {};
  const iconOnly: Record<string, IconOnlyRule[]> = {};
  const parts: Record<string, readonly Component[]> = {};

  for (const contract of all) {
    const main = componentOf(contract, Object.keys(contract.signatures)[0]!);
    if (!main) continue;
    const propOf = (option: string) => contract.options[option]?.prop ?? option;

    for (const [id, signature] of Object.entries(contract.signatures)) {
      const props = (options[componentOf(contract, id)!.name] ??= {});
      for (const option of signature.options) {
        const facts = factsOf(contract, option);
        const prop = propOf(option);
        props[prop] = props[prop] ? merged(props[prop], facts) : facts;
      }
    }

    for (const rule of contract.a11y ?? []) {
      const option = Object.entries(rule.when).find(([name, value]) => /iconOnly$/i.test(name) && value === true)?.[0];
      if (!option) continue;
      for (const [id, signature] of Object.entries(contract.signatures)) {
        if (!signature.options.includes(option) || (rule.signatures && !rule.signatures.includes(id))) continue;
        const { name } = componentOf(contract, id)!;
        const known = (iconOnly[name] ??= []);
        if (known.some((entry) => entry.option === propOf(option))) continue;
        known.push({
          option: propOf(option),
          names: [...rule.requiresOneOf.map(propOf), ...(ALSO_NAMED_BY[name] ?? [])],
          /* `triggerIconOnly` is about the trigger alone: a Popover's children are its panel, not its name. */
          content: option.startsWith("trigger") ? ["trigger"] : Object.keys(signature.slots),
        });
      }
    }

    for (const part of Object.values(contract.parts)) if (part.includes("__")) parts[part] = add(parts[part], main);
  }

  const roles: Record<string, readonly Component[]> = {};
  for (const [role, owners] of Object.entries(KIT_ROLES)) {
    for (const owner of owners) {
      const contract = all.find(({ signatures }) => owner in signatures);
      const component = contract && componentOf(contract, owner);
      if (component) roles[role] = add(roles[role], component);
    }
  }
  return { options, iconOnly, roles, parts };
}

export const contractData: ContractData = derive();
