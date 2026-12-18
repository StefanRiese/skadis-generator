// Runs all test files in parallel (one process each) and prints each file's
// output in one piece when it is done. Fails if any file fails.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const FILES = ["presets", "model", "holder", "hooks"];
const t0 = Date.now();
const results = await Promise.all(FILES.map((name) => new Promise((resolve) => {
  const file = fileURLToPath(new URL(`./${name}.test.mjs`, import.meta.url));
  const child = spawn(process.execPath, [file], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => (out += d));
  child.on("close", (code) => {
    console.log(`\n===== ${name} (${((Date.now() - t0) / 1000).toFixed(0)} s, ${code === 0 ? "ok" : "FAILED"}) =====\n${out.trim()}`);
    resolve({ name, code });
  });
})));
const failed = results.filter((r) => r.code !== 0).map((r) => r.name);
console.log(`\n${failed.length ? `FAILED: ${failed.join(", ")}` : "All tests passed"} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(failed.length ? 1 : 0);
