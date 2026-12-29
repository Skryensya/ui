import { noHandwrittenAnatomy } from "./no-handwritten-anatomy.js";
import { kit, tester } from "../testing.js";

const errors = [{ messageId: "handwritten" }];

tester.run("no-handwritten-anatomy", noHandwrittenAnatomy, {
  valid: [
    `const view = <div className="card" />;`,
    /* Roots and utilities are not anatomy. */
    `const view = <p className="sk-text sk-visually-hidden" />;`,
    `const view = <div className="sk-made-up__part" />;`,
    /* Pieces of a name nobody can read from here. */
    "const view = <div className={`sk-tabs__list${suffix}`} />;",
    `const view = <div className={styles.list} />;`,
    kit("Tabs", `<Tabs className="mine" />`),
  ],
  invalid: [
    { code: `const view = <div className="mine sk-tabs__list" />;`, errors },
    { code: "const view = <div className={`${mine} sk-tabs__list`} />;", errors },
    { code: `const view = <div className={cx("a", open && "sk-tabs__list")} />;`, errors },
    { code: `const view = <div className="sk-tabs__list sk-tabs__trigger" />;`, errors: [...errors, ...errors] },
  ],
});
