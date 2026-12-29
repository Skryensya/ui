---
num: 42
title: A name that means nothing is an error
short: "Names in the linter"
summary: >-
  A styling hook that does not exist, and a project norm about a component that does not exist, both fail
  in silence. The Stylelint plugin reports the first, knowing the stylesheets' names as well as the
  contracts'; the norms rule stops ESLint on the second.
---

Decision 41 left two things open: the stylesheets, and what a project wants beyond the kit's own rules.

## Hooks are known from the contracts and the stylesheets

A contract declares its hooks, but patterns such as the scrollbar and the grip have hooks and no contract,
and a binding writes some names only a stylesheet reads. Checking against the contracts alone would report
overrides that work. So a name is known when either mentions it. The price is that an internal name counts as
known; the rule is about names that do nothing, not about which ones are public.

An app may keep properties of its own under `--sk-`, as the documentation site does with its preview frame, and
they work. Reporting them all buried the real mistakes: 93 reports on this repository's own apps, most of them
that frame. So an unknown name is reported only when it sits in a component's namespace (`--sk-button-…`) or is a
few letters away from a real hook.

It suggests the closest name and never applies it. A guess that rewrites a stylesheet changes how a page looks.

## A project's norms are its own

`restrict-options` lets a project allow fewer values than the contract, for a folder if it wants. The kit has
no opinion there, so neither preset turns it on. Leaving a prop out is choosing its default, so it is
reported when the default is not allowed.

A setting that names no real component, option or value throws. Ignoring it would leave a norm nobody
enforces looking exactly like one everybody follows. Renaming an option in the kit therefore stops the lint of
a project with a norm about it, which is when that project needs to know.

## What this costs

One more package to release, separate from the ESLint one so that neither asks for a linter an app does not run.
