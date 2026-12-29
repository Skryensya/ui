import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { test } from "node:test";

const script = new URL("./heavy.ts", import.meta.url).pathname;

function run(code: string, port: number, extra: Record<string, string> = {}) {
  // The suite itself may be running under the queue, or in CI: neither may leak into what is measured.
  const { CI: _ci, SK_HEAVY: _held, VITEST_MAX_WORKERS: _workers, ...clean } = process.env;
  const child = spawn(process.execPath, [script, process.execPath, "-e", code], {
    env: { ...clean, SK_HEAVY_PORT: String(port), ...extra },
  });
  let out = "";
  child.stdout.on("data", (chunk) => (out += chunk));
  child.stderr.on("data", (chunk) => (out += chunk));
  const done = new Promise<{ code: number | null; out: string }>((resolve) => child.on("close", (code) => resolve({ code, out })));
  return { child, done };
}

const stamps = "console.log('start', Date.now()); setTimeout(() => console.log('end', Date.now()), 700)";
const at = (out: string, word: string) => Number(new RegExp(`${word} (\\d+)`).exec(out)?.[1]);
const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });

test("two runs never overlap, and the one waiting names the other", async () => {
  const port = await freePort();
  const [a, b] = await Promise.all([run(stamps, port).done, run(stamps, port).done]);
  const [first, second] = at(a.out, "start") < at(b.out, "start") ? [a, b] : [b, a];
  assert.ok(at(second.out, "start") >= at(first.out, "end"), `${first.out}\n${second.out}`);
  assert.match(second.out, /waiting for another run to finish: .*pid \d+/);
});

test("a killed run frees the queue", async () => {
  const port = await freePort();
  const held = run("setInterval(() => {}, 1000); console.log('up')", port);
  await new Promise((resolve) => held.child.stdout.once("data", resolve));
  held.child.kill("SIGTERM");
  assert.equal((await held.done).code, 143);
  assert.equal((await run("0", port).done).code, 0);
});

test("the command's exit code comes back", async () => {
  assert.equal((await run("process.exit(7)", await freePort()).done).code, 7);
});

test("workers are capped locally, a chosen value wins, and CI is left alone", async () => {
  const show = "console.log('workers', process.env.VITEST_MAX_WORKERS, process.env.SK_HEAVY)";
  const port = await freePort();
  assert.match((await run(show, port).done).out, /workers 2 held/);
  assert.match((await run(show, port, { VITEST_MAX_WORKERS: "5" }).done).out, /workers 5 held/);
  assert.match((await run(show, port, { CI: "true" }).done).out, /workers undefined undefined/);
});

test("a heavy run inside another does not wait for its parent", async () => {
  const port = await freePort();
  const inner = `require('node:child_process').execFileSync(process.execPath, [${JSON.stringify(script)}, process.execPath, '-e', "console.log('inner')"], { stdio: 'inherit' })`;
  assert.match((await run(inner, port).done).out, /inner/);
});
