import { iconOnlyNeedsName } from "./icon-only-needs-name.js";
import { kit, tester } from "../testing.js";

const errors = [{ messageId: "missing" }];

tester.run("icon-only-needs-name", iconOnlyNeedsName, {
  valid: [
    kit("Button", `<Button iconOnly aria-label="Close"><X /></Button>`),
    kit("Button", `<Button iconOnly aria-labelledby="title"><X /></Button>`),
    kit("Button", `<Button iconOnly aria-label={t("close")}><X /></Button>`),
    kit("Button", `<Button iconOnly={false}><X /></Button>`),
    kit("Button", `<Button>Save</Button>`),
    /* Text inside names it, in any slot, as the binding's own check accepts. */
    kit("Button", `<Button iconOnly><X /><span className="sk-visually-hidden">Close</span></Button>`),
    kit("Button", `<Button iconOnly post={<span>Close</span>}><X /></Button>`),
    /* Unknown is never reported. */
    kit("Button", `<Button iconOnly {...props}><X /></Button>`),
    kit("Button", `<Button iconOnly={collapsed}><X /></Button>`),
    kit("Button", `<Button iconOnly>{content}</Button>`),
    kit("Button", `<Button asChild iconOnly><a href="/" aria-label="Home"><X /></a></Button>`),
    kit("Menu", `<Menu triggerIconOnly triggerLabel="More" trigger={<X />} items={[]} />`),
    /* The React Window and Popover fall back to the title. */
    kit("Popover", `<Popover triggerIconOnly title="Filters" trigger={<X />}>Details</Popover>`),
    kit("Window", `<Window triggerIconOnly title="Layers" trigger={<X />} />`),
    kit("Vaul", `<Vaul.Trigger iconOnly aria-label="Menu"><X /></Vaul.Trigger>`),
    /* Not the kit's Button. */
    `import { Button } from "other"; const view = <Button iconOnly><X /></Button>;`,
    `const Button = () => null; const view = <Button iconOnly><X /></Button>;`,
    `import { Button } from "@skryensya/react"; function A({ Button }) { return <Button iconOnly><X /></Button>; }`,
  ],
  invalid: [
    { code: kit("Button", `<Button iconOnly><X /></Button>`), errors },
    { code: kit("Button", `<Button iconOnly={true} aria-label=""><X /></Button>`), errors },
    { code: kit("Button", `<Button iconOnly>{open ? <X /> : <Y />}</Button>`), errors },
    { code: kit("Button", `<Button iconOnly>{open && <X />}</Button>`), errors },
    { code: kit("Button as Action", `<Action iconOnly><X /></Action>`), errors },
    { code: `import { Button } from "@skryensya/react/button"; const view = <Button iconOnly><X /></Button>;`, errors },
    { code: `import * as UI from "@skryensya/react"; const view = <UI.Button iconOnly><X /></UI.Button>;`, errors },
    { code: kit("Button", `<Button asChild iconOnly><a href="/"><X /></a></Button>`), errors },
    { code: kit("Menu", `<Menu triggerIconOnly trigger={<X />} items={[]} />`), errors },
    { code: kit("Vaul", `<Vaul.Trigger iconOnly><X /></Vaul.Trigger>`), errors },
    /* The panel's text is not the trigger's name. */
    { code: kit("Popover", `<Popover triggerIconOnly trigger={<X />}>Details</Popover>`), errors },
  ],
});
