// Node check of the model: builds the default box (and a variant), prints
// validity, size, volume and the clearance report.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import opencascade from "replicad-opencascadejs";
import * as rc from "replicad";
import { DEFAULTS, buildBox, clearanceReport } from "../src/model.js";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const wasm = here("../node_modules/replicad-opencascadejs/dist/replicad_single.wasm");
const OC = await opencascade({ locateFile: () => wasm });
rc.setOC(OC);

const load = async (f) => rc.importSTEP(new Blob([readFileSync(here(`../parts/${f}`))]));
const seat = await load("clip-seat.step");
const tclip = await load("t-clip.step");

let failed = false;
for (const [name, over] of [["default", {}], ["wide, 2 clips", { width: 100, height: 40, slot_width: 50, slot_depth: 20, clip_count: 2 }], ["no front slot", { slot: 0 }]]) {
  const P = { ...DEFAULTS, ...over };
  const t0 = Date.now();
  const { box, shell, warnings } = buildBox(rc, P, seat);
  const [[x0, y0, z0], [x1, y1, z1]] = box.boundingBox.bounds;
  const vol = rc.measureVolume(box);
  console.log(`\n${name}: ${Date.now() - t0} ms, solids=${box.solids?.length ?? "?"}, volume=${vol.toFixed(0)} mm³, ` +
    `size ${(x1 - x0).toFixed(1)} x ${(y1 - y0).toFixed(1)} x ${(z1 - z0).toFixed(1)} mm`);
  if (warnings.length) console.log("  warnings:", warnings.join(", "));
  // size parameters are inside dimensions: outer width = inside + both walls
  if (Math.abs((x1 - x0) - (P.width + 2 * P.wall)) > 0.01) {
    console.log(`  outer width ${(x1 - x0).toFixed(2)} != inside ${P.width} + 2 × wall ${P.wall}`);
    failed = true;
  }
  for (const r of clearanceReport(rc, P, shell, seat, tclip)) {
    console.log(`  ${r.part.padEnd(20)} gap to box ${r.box.toFixed(2)} mm, to interior/space above ${r.space.toFixed(2)} mm`);
    if (r.space < P.clearance - 0.01) failed = true;
  }
  if (warnings.length) failed = true;
}
if (failed) { console.error("\nFAILED"); process.exit(1); }
console.log("\nOK");
