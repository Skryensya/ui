import { noHandrolledWidget } from "./no-handrolled-widget.js";
import { kit, tester } from "../testing.js";

const errors = [{ messageId: "handrolled" }];

tester.run("no-handrolled-widget", noHandrolledWidget, {
  valid: [
    `const view = <div role="region" aria-label="Results" />;`,
    `const view = <p role="status" />;`,
    `const view = <div role={role} />;`,
    `const view = <div role={open ? "dialog" : undefined} />;`,
    /* The platform's own behaviour. */
    `const view = <dialog role="alertdialog" />;`,
    `const view = <input type="checkbox" role="switch" />;`,
    `const view = <hr role="separator" />;`,
    /* A splitter, which Separator is not. */
    `const view = <div role="separator" tabIndex={0} aria-valuenow={50} />;`,
    /* Its owner, and somebody else's component. */
    kit("Dialog", `<Dialog role="alertdialog" />`),
    `import { Panel } from "other"; const view = <Panel role="dialog" />;`,
    `const view = <div role="constructor" />;`,
  ],
  invalid: [
    { code: `const view = <div role="dialog" />;`, errors },
    { code: `const view = <div role={"tablist"} />;`, errors },
    { code: `const view = <button role="switch" />;`, errors },
    { code: `const view = <div role="separator" />;`, errors },
    { code: `const view = <input type="text" role="combobox" />;`, errors },
    { code: kit("Stack", `<Stack role="toolbar" />`), errors },
  ],
});
