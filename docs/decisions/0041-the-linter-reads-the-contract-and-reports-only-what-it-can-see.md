---
num: 41
title: The linter reads the contract and reports only what it can see
short: "The linter"
summary: >-
  Apps that use the React binding install one ESLint plugin with two presets. Its facts are derived
  from the contracts when it is built, never typed in a rule; a value the file does not state is
  unknown and never reported; and what TypeScript already rejects is left to TypeScript.
---

The kit checks itself (the validator), a composition (the tree review) and a rendered component (the
binding's warnings in development). Nothing checked the code of an app that uses it, before it runs.

## The facts are derived

Which options hide a control's text, which props name it, which roles have a component and which classes
are parts all come from the contracts. `contract-data.ts` derives them, and the build inlines the result:
the plugin ships as one file with no dependency but ESLint, and linting an app never loads Core.

`KIT_ROLES` moved from `ai-compiler` to Core for this. The tree review and the linter both say "this role
has a component", and two lists would come to disagree.

## Unknown is not a problem

A linter sees one file. A spread, a variable or another component's inside may hold the name a rule is
looking for, so those are silent. A missed problem is still caught by the binding when it renders; a false
one teaches people to turn the rule off.

## Handwritten anatomy is a rule, private classes are not

Parts are public and permanent (decisions 2 and 7), and a stylesheet may target them. What the rule reports
is narrower: in React the binding writes the anatomy, so the same markup typed by hand is a copy that stops
matching when the component changes. It warns in `recommended` because the copy works today.

## Why ESLint

Oxlint and Biome are faster, but an app adopting the kit most likely runs ESLint already, and its rule API
gives what these need: JSX, and the scope that says whether `Button` is this kit's. Stylelint, for hooks
that do not exist, and a parser for the Vanilla binding's HTML are separate plugins if they are wanted.

## What this costs

The plugin reads the installed kit's version only through its own: it versions and ships with the rest, so
an app upgrades both together. ESLint is a peer from 9 up, the first with flat config by default.
