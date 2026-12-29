import parser from "@typescript-eslint/parser";
import { RuleTester } from "eslint";
import { describe, it } from "vitest";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

export const tester = new RuleTester({
  languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});

/** A file that imports from the kit. */
export const kit = (names: string, jsx: string) => `import { ${names} } from "@skryensya/react";\nconst view = ${jsx};`;
