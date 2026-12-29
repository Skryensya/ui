import { Linter } from "eslint";
import { expect, it } from "vitest";
import plugin from "../index.js";
import { kit, tester } from "../testing.js";
import { restrictOptions } from "./restrict-options.js";

const options = [{ Button: { appearance: ["plain", "tactile"] } }];
const errors = [{ messageId: "written" }];

tester.run("restrict-options", restrictOptions, {
  valid: [
    { code: kit("Button", `<Button appearance="tactile">Save</Button>`), options },
    { code: kit("Button", `<Button>Save</Button>`), options },
    { code: kit("Button", `<Button appearance={look}>Save</Button>`), options },
    { code: kit("Button", `<Button {...props}>Save</Button>`), options: [{ Button: { variant: ["ghost"] } }] },
    { code: `import { Button } from "other"; const view = <Button appearance="frosted" />;`, options },
    /* No settings, no opinion. */
    kit("Button", `<Button appearance="frosted">Save</Button>`),
  ],
  invalid: [
    {
      code: kit("Button", `<Button appearance="frosted">Save</Button>`),
      options,
      errors: [{ message: 'This project does not use <Button appearance="frosted">. Allowed: "plain", "tactile".' }],
    },
    { code: kit("Button", `<Button appearance={calm ? "plain" : "brutalist"}>Save</Button>`), options, errors },
    { code: kit("Vaul", `<Vaul.Trigger iconOnly aria-label="Menu" />`), options: [{ "Vaul.Trigger": { iconOnly: [false] } }], errors },
    /* Leaving the prop out is choosing its default. */
    { code: kit("Button", `<Button>Save</Button>`), options: [{ Button: { variant: ["ghost"] } }], errors: [{ messageId: "byDefault" }] },
    {
      code: kit("Button", `<Button appearance="frosted">Save</Button>`),
      options: [{ Button: { appearance: { allow: ["plain"], message: "See the brand guide." } } }],
      errors: [{ message: 'This project does not use <Button appearance="frosted">. Allowed: "plain". See the brand guide.' }],
    },
  ],
});

it.each([
  [{ Buton: { variant: ["ghost"] } }, /no component "Buton"/],
  [{ Button: { colour: ["red"] } }, /"colour" is not an option of Button/],
  [{ Button: { variant: ["gost"] } }, /never takes "gost"/],
])("a setting that names nothing real stops the run: %j", (settings, message) => {
  const config: Linter.Config[] = [{ plugins: { skryensya: plugin }, rules: { "skryensya/restrict-options": ["error", settings] } }];
  expect(() => new Linter().verify("const a = 1;", config)).toThrow(message);
});
