// Runs all test files, the slow ones split into shards (see shard.mjs), with
// one process per CPU core at a time. Prints each process' output in one piece
// when it is done. Fails if any of them fails.
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";

const SHARDS = { model: 6, holder: 4, hooks: 4, rack: 2, layout: 1, presets: 1 };
const queue = Object.entries(SHARDS).flatMap(([name, n]) =>
  Array.from({ length: n }, (_, i) => ({ name, shard: `${i + 1}/${n}` })));
const t0 = Date.now();
const seconds = () => ((Date.now() - t0) / 1000).toFixed(0);
const failed = [];

const run = ({ name, shard }) => new Promise((resolve) => {
  const file = fileURLToPath(new URL(`./${name}.test.mjs`, import.meta.url));
  const child = spawn(process.execPath, [file, shard], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => (out += d));
  child.on("close", (code) => {
    console.log(`\n===== ${name} ${shard} (done at ${seconds()} s, ${code === 0 ? "ok" : "FAILED"}) =====\n${out.trim()}`);
    if (code !== 0) failed.push(`${name} ${shard}`);
    resolve();
  });
});
await Promise.all(Array.from({ length: availableParallelism() }, async () => {
  while (queue.length) await run(queue.shift());
}));
console.log(`\n${failed.length ? `FAILED: ${failed.join(", ")}` : "All tests passed"} in ${seconds()} s`);
process.exit(failed.length ? 1 : 0);
