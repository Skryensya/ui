/*
 * ONE HEAVY RUN AT A TIME, ON THE WHOLE MACHINE, and each one small enough to work beside.
 *
 *     node scripts/heavy.ts <command> [...args]
 *
 * Runs the command once no other heavy run is going, whichever clone, worktree or session started it.
 * Two checks at once do not finish sooner on a laptop: they swap, and tests fail on a stopwatch
 * (2026-12-29: three packages in a row, none of them broken).
 *
 * THE LOCK IS A LOCAL PORT, not a file: the system frees it when the process dies, however it dies, so
 * there is never a stale lock to delete by hand. Whoever waits asks the port who has it, and says so.
 *
 * VITEST_MAX_WORKERS: Vitest opens one worker per core for EVERY package, and Turbo runs two packages, so a
 * check was up to 14 processes on 8 cores. Two is the default here; set the variable to choose another.
 *
 * In CI it only runs the command: the runner is not shared, and it should use all of it.
 * SK_HEAVY=off skips the queue. Everything started from here inherits SK_HEAVY=held, so a heavy command
 * inside another does not wait for its own parent.
 */
import { spawn } from "node:child_process";
import { connect, createServer, type Server } from "node:net";
import { constants } from "node:os";

const PORT = Number(process.env.SK_HEAVY_PORT ?? 47_811);
const MAGIC = "skryensya-heavy ";
const RETRY_MS = 2_000;

function tryHold(label: string): Promise<Server | undefined> {
  return new Promise((resolve, reject) => {
    const server = createServer((socket) => {
      socket.on("error", () => {});
      socket.end(MAGIC + label);
    });
    server.once("error", (error: NodeJS.ErrnoException) => (error.code === "EADDRINUSE" ? resolve(undefined) : reject(error)));
    server.listen(PORT, "127.0.0.1", () => resolve(server));
  });
}

/** What the holder says it is running. `undefined`: it left meanwhile. `null`: that port is some other program's. */
function askHolder(): Promise<string | null | undefined> {
  return new Promise((resolve) => {
    let text = "";
    const socket = connect(PORT, "127.0.0.1");
    socket.setTimeout(5_000, () => {
      socket.destroy();
      resolve(null);
    });
    socket.on("data", (chunk) => (text += chunk));
    socket.on("error", () => resolve(undefined));
    socket.on("end", () => resolve(text.startsWith(MAGIC) ? text.slice(MAGIC.length) : null));
  });
}

async function hold(label: string): Promise<Server | undefined> {
  let told: string | undefined;
  for (;;) {
    const server = await tryHold(label);
    if (server) return server;
    const holder = await askHolder();
    if (holder === null) {
      console.error(`heavy: port ${PORT} belongs to another program, so this runs without a queue. SK_HEAVY_PORT picks another.`);
      return undefined;
    }
    if (holder && holder !== told) {
      console.error(`heavy: waiting for another run to finish: ${holder}\nheavy: SK_HEAVY=off skips the queue.`);
      told = holder;
    }
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
  }
}

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error("usage: node scripts/heavy.ts <command> [...args]");
  process.exit(2);
}

const env = { ...process.env };
let lock: Server | undefined;
if (!env.CI) {
  env.VITEST_MAX_WORKERS ??= "2";
  if (env.SK_HEAVY !== "held" && env.SK_HEAVY !== "off") {
    lock = await hold(`${[command, ...args].join(" ")} (pid ${process.pid}, ${process.cwd()})`);
    env.SK_HEAVY = "held";
  }
}

const child = spawn(command, args, { stdio: "inherit", env, shell: process.platform === "win32" });
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => child.kill(signal));
child.on("error", (error) => {
  console.error(`heavy: ${error.message}`);
  process.exit(127);
});
child.on("exit", (code, signal) => {
  lock?.close();
  process.exit(code ?? 128 + (signal ? constants.signals[signal] : 0));
});
