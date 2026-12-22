// Node check of the plier rack: builds a few variants and checks that the part
// is one valid solid of the planned size, every slot is open to the front and
// ends where planned, the front lip is there, the T-clips (inserted and locked)
// keep their clearance, and the 3MF mesh is closed.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import opencascade from "replicad-opencascadejs";
import * as rc from "replicad";
import { unzipSync, strFromU8 } from "fflate";
import { orient, gapBetween, TCLIP_PLAY } from "../src/model.js";
import { RACK_DEFAULTS, MIN_TOOTH, buildRack } from "../src/rack.js";
import { build3MF } from "../src/threemf.js";
import { PRESETS } from "../src/presets.js";
import { shard } from "./shard.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const wasm = here("../node_modules/replicad-opencascadejs/dist/replicad_single.wasm");
const OC = await opencascade({ locateFile: () => wasm });
rc.setOC(OC);
const load = async (f) => rc.importSTEP(new Blob([readFileSync(here(`../parts/${f}`))]));
const seat = await load("clip-seat.step");
const tclip = await load("t-clip.step");

// third entry: a warning that is expected
const CASES = [
  ["one narrow slot", { count: 1, slot: 5, head: 12 }, "cut out of the rib"],
  ["no lip, square corners", { lip: 0, corner_radius: 0 }],
  ["no ribs, no back wall", { rib_height: 0 }],
  ["large corner radius", { corner_radius: 20 }],
  ["thick lip, no margins", { lip: 10, lip_thickness: 8, edge: 0, gap: 0, back_gap: 0 }],
  ["tools too close", { count: 5, slot: 20, head: 21, gap: 0 }, "moved apart"],
  ["slot shorter than its round end", { slot: 40, head: 60, slot_length: 10 }, "slot depth raised"],
  ["3 seats, middle not printed", { count: 3, clip_count: 3, clip_skip: 2 }],
  ...PRESETS.rack.map((p) => [`preset: ${p.name}`, p.values]),
];

let failed = false;
const fail = (msg) => { console.log(`  FAIL ${msg}`); failed = true; };
for (const [name, over, expected] of shard(CASES)) {
  const P = { ...RACK_DEFAULTS, ...over };
  const t0 = Date.now();
  const { rack, shell, warnings, layout: L } = buildRack(rc, P, seat);
  const [[x0, y0, z0], [x1, y1, z1]] = rack.boundingBox.bounds;
  console.log(`\n${name}: ${Date.now() - t0} ms, ${L.slots.length} slots, volume=${rc.measureVolume(rack).toFixed(0)} mm³, ` +
    `size ${(x1 - x0).toFixed(1)} x ${(y1 - y0).toFixed(1)} x ${(z1 - z0).toFixed(1)} mm`);
  if (warnings.length) console.log("  warnings:", warnings.join(", "));
  if (expected ? !warnings.some((w) => w.includes(expected)) : warnings.length) fail(expected ? `no warning "${expected}"` : "unexpected warning");
  {
    const m = rack.mesh({ tolerance: 0.01, angularTolerance: 0.1 });
    const xml = strFromU8(unzipSync(build3MF([{ name, ...m }]))["3D/3dmodel.model"]);
    const edges = new Map();
    for (const [, ...t] of xml.matchAll(/v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)) {
      for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
        const id = Math.min(t[i], t[j]) + "|" + Math.max(t[i], t[j]);
        edges.set(id, (edges.get(id) || 0) + 1);
      }
    }
    const open = [...edges.values()].filter((c) => c !== 2).length;
    if (open) fail(`3MF mesh has ${open} edges not shared by exactly two triangles`);
  }
  if (!new OC.BRepCheck_Analyzer(rack.wrapped, true, false).IsValid()) fail("shape not valid");
  if (rack.solids.length !== 1) fail(`${rack.solids.length} solids instead of 1`);
  if (Math.abs(x1 - x0 - L.width) > 0.05) fail(`width ${(x1 - x0).toFixed(2)} != layout ${L.width.toFixed(2)}`);
  if (Math.abs(y0) > 0.05 || Math.abs(y1 - L.depth) > 0.05) fail(`depth ${y0.toFixed(2)}..${y1.toFixed(2)} != 0..${L.depth.toFixed(2)}`);
  if (Math.abs(z0) > 0.05) fail(`bottom at ${z0.toFixed(2)}`);
  if (Math.min(...L.teeth) < MIN_TOOTH - 0.01) fail(`only ${Math.min(...L.teeth).toFixed(2)} mm beside a slot`);
  const vol = (a, b) => rc.measureVolume(rack.intersect(rc.makeBox(a, b)));
  const top = P.thickness + P.lip + P.rib_height + 1;
  for (const o of L.slots) {
    // free over its full width from the round end to the front, above and below the plate
    const h = o.s / 2 - 0.05;
    if (vol([o.x - h, L.y0 + o.s / 2, -1], [o.x + h, L.depth + 1, top]) > 0.001) fail(`slot ${o.label} is not open`);
    // and closed right behind its end
    if (vol([o.x - 0.5, L.y0 - 0.6, 0], [o.x + 0.5, L.y0 - 0.1, P.thickness]) < 0.5 * P.thickness * 0.99) fail(`no plate behind slot ${o.label}`);
  }
  // lip in the middle of every piece of plate between the slots
  if (P.lip > 0) {
    const xs = [...L.slots].sort((a, b) => a.x - b.x);
    for (let i = 1; i < xs.length; i++) {
      const x = (xs[i - 1].x + xs[i - 1].s / 2 + xs[i].x - xs[i].s / 2) / 2;
      const v = vol([x - 0.05, L.depth - 0.8, P.thickness], [x + 0.05, L.depth - 0.3, P.thickness + P.lip]);
      if (v < 0.05 * P.lip * 0.98) fail(`no lip at x=${x.toFixed(1)}`);
    }
  }
  // T-clips vs plate, ribs and back wall (see holder.test.mjs for TCLIP_PLAY)
  for (const [i, s] of L.seats.entries()) {
    if (!s.printed) continue;
    for (const ang of [0, 90]) {
      const c = orient(tclip).rotate(ang, [0, 0, 0], [0, 1, 0]).translate(s.x, 0, L.zc);
      const g = gapBetween(rc, shell, c);
      if (g < Math.min(P.clearance, TCLIP_PLAY) - 0.01) fail(`T-clip ${i + 1} at ${ang}°: gap ${g.toFixed(2)}`);
    }
  }
}
if (failed) { console.error("\nFAILED"); process.exit(1); }
console.log("\nOK");
