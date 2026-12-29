import { afterAll } from "vitest";
import { destroyComponents } from "./runtime/svelte-hydrate.js";

/*
 * A component whose markup leaves the page is unmounted a frame LATER (`sweep`, svelte-hydrate.ts). When the last
 * test of a file ends by clearing the body, that frame can land after jsdom is gone, and the suite goes red with an
 * unhandled "Cannot read properties of undefined" although every test passed. So each file unmounts what is left
 * and waits for that frame while there is still a document.
 *
 * The timer is taken here, before a test can swap it for a fake one that never fires.
 */
const realSetTimeout = globalThis.setTimeout;

afterAll(async () => {
  destroyComponents(document);
  await new Promise((resolve) => realSetTimeout(resolve, 40));
});
