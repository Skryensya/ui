import type { Rule } from "eslint";
import type { Expression, ImportDeclaration, SpreadElement } from "estree";
import type { JSXAttribute, JSXElement, JSXExpressionContainer, JSXFragment, JSXOpeningElement } from "estree-jsx";
import type { Component } from "./contract-data.js";

/*
 * WHAT A LINTER CAN KNOW ABOUT JSX, and the one policy every rule shares: a value that is not written
 * in the file (a variable, a call, a spread) is UNKNOWN, and unknown never reports. A missed problem is
 * caught by the binding's own dev warning; a false one teaches people to disable the rule.
 */

const PACKAGE = /^@skryensya\/react(\/|$)/;

type AnyNode = { type: string };

/** The kit component an element renders (`Button`, `Vaul.Trigger`), whatever it was imported as; undefined when it is not the kit's. */
export function kitComponent(context: Rule.RuleContext, element: JSXOpeningElement): string | undefined {
  const { name } = element;
  const member = name.type === "JSXMemberExpression" ? name.property.name : undefined;
  const object = name.type === "JSXMemberExpression" ? name.object : name;
  if (object.type !== "JSXIdentifier") return undefined;

  for (let scope: ReturnType<typeof context.sourceCode.getScope> | null = context.sourceCode.getScope(element as never); scope; scope = scope.upper) {
    const variable = scope.set.get(object.name);
    if (!variable) continue;
    const definition = variable.defs[0];
    if (definition?.type !== "ImportBinding") return undefined;
    if (!PACKAGE.test(String((definition.parent as ImportDeclaration).source.value))) return undefined;
    const specifier = definition.node;
    if (specifier.type === "ImportNamespaceSpecifier") return member;
    if (specifier.type !== "ImportSpecifier") return undefined;
    const imported = specifier.imported.type === "Identifier" ? specifier.imported.name : String(specifier.imported.value);
    return member ? `${imported}.${member}` : imported;
  }
  return undefined;
}

/** The tag of a DOM element (`div`), undefined for a component. */
export function domTag(element: JSXOpeningElement): string | undefined {
  return element.name.type === "JSXIdentifier" && /^[a-z]/.test(element.name.name) ? element.name.name : undefined;
}

export function hasSpread(element: JSXOpeningElement): boolean {
  return element.attributes.some((attribute) => attribute.type === "JSXSpreadAttribute");
}

export function attribute(element: JSXOpeningElement, name: string): JSXAttribute | undefined {
  return element.attributes.find(
    (entry): entry is JSXAttribute => entry.type === "JSXAttribute" && entry.name.type === "JSXIdentifier" && entry.name.name === name,
  );
}

export const UNKNOWN = Symbol("unknown");

/** What an attribute holds: its value when the file states it, `UNKNOWN` when it does not, `undefined` when absent. */
export function staticValue(entry: JSXAttribute | undefined): unknown {
  if (!entry) return undefined;
  if (entry.value === null) return true;
  if (entry.value.type === "Literal") return entry.value.value;
  if (entry.value.type !== "JSXExpressionContainer") return UNKNOWN;
  return expressionValue(entry.value.expression);
}

function expressionValue(expression: JSXExpressionContainer["expression"]): unknown {
  if (expression.type === "Literal") return expression.value;
  if (expression.type === "Identifier" && expression.name === "undefined") return undefined;
  if (expression.type === "TemplateLiteral" && expression.expressions.length === 0) return expression.quasis[0]!.value.cooked;
  return UNKNOWN;
}

/** Every value an attribute can be seen to take, through conditionals; the branches it cannot read are left out. */
export function writtenValues(entry: JSXAttribute): unknown[] {
  const visit = (node: AnyNode): unknown[] => {
    if (node.type === "ConditionalExpression") {
      const { consequent, alternate } = node as unknown as { consequent: AnyNode; alternate: AnyNode };
      return [...visit(consequent), ...visit(alternate)];
    }
    const value = expressionValue(node as Expression);
    return value === UNKNOWN ? [] : [value];
  };
  if (entry.value?.type === "JSXExpressionContainer") return visit(entry.value.expression);
  const value = staticValue(entry);
  return value === UNKNOWN ? [] : [value];
}

/** Whether content could put text on the page. True for anything unknown; false only when provably textless. */
export function mayHaveText(node: AnyNode | null | undefined): boolean {
  if (!node) return false;
  switch (node.type) {
    case "JSXText":
      return (node as unknown as { value: string }).value.trim() !== "";
    case "JSXEmptyExpression":
      return false;
    case "JSXExpressionContainer":
      return mayHaveText((node as unknown as JSXExpressionContainer).expression);
    case "JSXFragment":
    case "JSXElement":
      return (node as unknown as JSXElement | JSXFragment).children.some(mayHaveText);
    case "LogicalExpression": {
      const { left, operator, right } = node as unknown as { left: AnyNode; operator: string; right: AnyNode };
      /* `open && <X />` renders its right side; the left is a condition. */
      return mayHaveText(right) || (operator !== "&&" && mayHaveText(left));
    }
    case "ConditionalExpression": {
      const { consequent, alternate } = node as unknown as { consequent: AnyNode; alternate: AnyNode };
      return mayHaveText(consequent) || mayHaveText(alternate);
    }
    default: {
      const value = expressionValue(node as Expression);
      if (value === UNKNOWN || typeof value === "number") return true;
      return typeof value === "string" && value.trim() !== "";
    }
  }
}

/**
 * Every whole class name written in a `className`, through conditionals and helpers like `cx(...)`. A
 * token glued to a `${…}` is a fragment of an unknown name, so it is left out.
 */
export function writtenClasses(entry: JSXAttribute | undefined): string[] {
  const found: string[] = [];
  const add = (text: string) => found.push(...text.split(/\s+/).filter(Boolean));

  const visit = (node: AnyNode | SpreadElement | null | undefined): void => {
    if (!node) return;
    const any = node as unknown as Record<string, never>;
    switch (node.type) {
      case "Literal":
        if (typeof any.value === "string") add(any.value);
        return;
      case "TemplateLiteral": {
        const quasis = any.quasis as { value: { cooked: string } }[];
        quasis.forEach(({ value }, index) => {
          let text = value.cooked ?? "";
          if (index > 0) text = text.replace(/^\S+/, "");
          if (index < quasis.length - 1) text = text.replace(/\S+$/, "");
          add(text);
        });
        (any.expressions as AnyNode[]).forEach(visit);
        return;
      }
      case "JSXExpressionContainer":
        return visit(any.expression);
      case "ConditionalExpression":
        visit(any.consequent);
        return visit(any.alternate);
      case "LogicalExpression":
        visit(any.left);
        return visit(any.right);
      case "CallExpression":
        return (any.arguments as AnyNode[]).forEach(visit);
      case "ArrayExpression":
        return (any.elements as (AnyNode | null)[]).forEach(visit);
    }
  };

  visit(entry?.value);
  return found;
}

/** `Dialog (@skryensya/react/dialog) or Popover (@skryensya/react/popover)`. */
export const listed = (components: readonly Component[]) => components.map(({ name, entry }) => `${name} (${entry})`).join(" or ");
