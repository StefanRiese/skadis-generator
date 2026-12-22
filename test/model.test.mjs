// Node check of the model: builds the default box (and a variant), prints
// validity, size, volume and the clearance report.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import opencascade from "replicad-opencascadejs";
import * as rc from "replicad";
import { DEFAULTS, buildBox, clearanceReport, boxSizes, boxOffset, boxRow, frontHeight } from "../src/model.js";

import { PRESETS } from "../src/presets.js";
import { shard } from "./shard.mjs";
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const wasm = here("../node_modules/replicad-opencascadejs/dist/replicad_single.wasm");
const OC = await opencascade({ locateFile: () => wasm });
rc.setOC(OC);

const load = async (f) => rc.importSTEP(new Blob([readFileSync(here(`../parts/${f}`))]));
const seat = await load("clip-seat.step");
const tclip = await load("t-clip.step");

let failed = false;
const CASES = [
  ["default", {}],
  ["wide, 2 clips", { width: 100, height: 40, slot_width: 50, slot_depth: 20, clip_count: 2 }],
  ["no front slot", { slot: 0 }],
  ["3 boxes, same size, 2 clips", { box_count: 3, width: 40, clip_count: 2 }],
  ["individual boxes", { box_same: 0, boxes: "60:40:30;30:60:50;45:30:20", clip_count: 3, clip_spacing: 40 }],
  ["individual, clip over a step", { box_same: 0, boxes: "30:40:20;30:40:45", clip_count: 1 }],
  ["4 boxes, 3 seats, middle left out", { box_count: 4, width: 35, clip_count: 3, clip_skip: 2 }],
  ["4 boxes, automatic seats", { box_count: 4, width: 35 }],
  ["round", { shape: 1 }],
  ["round, no slot, 1 clip", { shape: 1, slot: 0, diameter: 40, height: 60 }],
  ["round, 3 boxes, slot shifted", { shape: 1, box_count: 3, diameter: 45, slot_offset_x: 8 }],
  ["floor hole", { floor_hole: 20 }],
  ["floor hole, round, 3 boxes, too large", { shape: 1, box_count: 3, floor_hole: 200 }],
  ["no floor", { floor: 0 }],
  ["no floor, round, slot deeper than the box", { floor: 0, shape: 1, slot_depth: 40 }],
  ["no floor, 2 boxes, slot deeper than the box", { floor: 0, box_count: 2, slot_depth: 40 }],
  ["no floor, round, 2 boxes, no slot", { floor: 0, shape: 1, box_count: 2, slot: 0 }],
  ["round, pad ending at a rounded corner", { shape: 1, box_same: 0, boxes: "30:30:70;30:30:70;45:45:60", slot: 0 }],
  ["smallest boxes, 4 x 10 x 10", { box_count: 4, width: 10, depth: 10, slot: 0 }],
  ["smallest round boxes, 3 x Ø10", { shape: 1, box_count: 3, diameter: 10 }],
  ["round, individual", { shape: 1, box_same: 0, boxes: "60:40:30;35:40:50;80:40:25" }],
  ["dividers 3 x 2", { width: 90, depth: 60, div_x: 3, div_y: 2 }],
  ["dividers, 2 boxes, lower, floor hole", { box_count: 2, div_x: 2, div_drop: 10, floor_hole: 20 }],
  ["dividers, round, individual", { shape: 1, box_same: 0, boxes: "60:40:30;35:40:50", div_x: 2, div_y: 2 }],
  ["dividers, no floor", { floor: 0, div_y: 3, depth: 60 }],
  ["sloped front, slot", { front_drop: 12, slot_depth: 10 }],
  ["sloped front, slope starts late", { front_drop: 15, slope_start: 90, slot: 0 }],
  ["sloped front, round, slot shifted", { shape: 1, height: 60, front_drop: 25, slot_offset_x: 5 }],
  ["sloped front, round, no slot", { shape: 1, height: 60, front_drop: 30, slot: 0 }],
  ["sloped front, individual boxes", { box_same: 0, boxes: "60:40:30;30:60:50;45:30:40", front_drop: 15, slot_depth: 12, clip_count: 3 }],
  ["sloped front, dividers 2 x 3, lower", { width: 90, depth: 60, height: 50, front_drop: 25, div_x: 2, div_y: 3, div_drop: 8, slot: 0 }],
  ["sloped front, no floor", { floor: 0, front_drop: 10, slot: 0 }],
  ...PRESETS.box.map((p) => [`preset: ${p.name}`, p.values]),
];
for (const [name, over] of shard(CASES)) {
  const P = { ...DEFAULTS, ...over };
  const t0 = Date.now();
  const { box, shell, warnings } = buildBox(rc, P, seat);
  const [[x0, y0, z0], [x1, y1, z1]] = box.boundingBox.bounds;
  const vol = rc.measureVolume(box);
  console.log(`\n${name}: ${Date.now() - t0} ms, solids=${box.solids?.length ?? "?"}, volume=${vol.toFixed(0)} mm³, ` +
    `size ${(x1 - x0).toFixed(1)} x ${(y1 - y0).toFixed(1)} x ${(z1 - z0).toFixed(1)} mm`);
  if (warnings.length) console.log("  warnings:", warnings.join(", "));
  // size parameters are inside dimensions: outer width = inside widths + one wall more than boxes
  const sizes = boxSizes(P);
  const expect = sizes.reduce((a, b) => a + b.w, 0) + (sizes.length + 1) * P.wall;
  if (Math.abs((x1 - x0) - expect) > 0.01) {
    console.log(`  outer width ${(x1 - x0).toFixed(2)} != ${expect.toFixed(2)} (inside widths + walls)`);
    failed = true;
  }
  // front face: back offset + back wall + inside depth (round: diameter) + wall
  const front = Math.max(...sizes.map((b) => b.d)) + boxOffset(P) + P.back_wall + P.wall;
  // (unless the slot cuts the front down to the floor)
  const slotDown = P.slot && P.slot_depth >= Math.min(...sizes.map((b) => b.h));
  if (!slotDown && Math.abs(y1 - front) > 0.01) { console.log(`  front at ${y1.toFixed(2)} != ${front.toFixed(2)}`); failed = true; }
  if (box.solids.length !== 1) { console.log(`  ${box.solids.length} solids instead of 1`); failed = true; }
  for (const r of clearanceReport(rc, P, shell, seat, tclip)) {
    console.log(`  ${r.part.padEnd(20)} gap to box ${r.box.toFixed(2)} mm, to interior/space above ${r.space.toFixed(2)} mm`);
    if (r.space < P.clearance - 0.01) failed = true;
  }
  // sloped front: the front wall ends at the lower height, the back at the full one
  if (P.front_drop > 0) {
    for (const b of boxRow(P).boxes) {
      const hf = frontHeight(P, b), yf = boxOffset(P) + b.depth, x = b.x0 + (b.x1 - b.x0) / 2;
      const vol = (ya, yb, za, zb) => rc.measureVolume(shell.intersect(rc.makeBox([x - 0.5, ya, za], [x + 0.5, yb, zb])));
      if (Math.abs(hf - (b.height - P.front_drop)) > 0.01) { console.log("  front height limited"); failed = true; }
      if (vol(yf - P.wall + 0.05, yf + 0.5, hf + 0.01, b.height + 1) > 0.001) { console.log("  front wall too high"); failed = true; }
      if (!P.slot && vol(yf - P.wall / 2 - 0.2, yf - P.wall / 2 + 0.2, hf - 1, hf) < 0.39) { console.log("  front wall too low"); failed = true; }
      const yb = boxOffset(P) + P.back_wall / 2;
      if (vol(yb - 0.2, yb + 0.2, b.height - 1, b.height) < 0.39) { console.log("  back wall too low"); failed = true; }
    }
  }
  // dividers: a probe in the middle of every divider wall of every box is solid
  if (P.div_x > 1 || P.div_y > 1) {
    for (const b of boxRow(P).boxes) {
      const xa = b.x0 + P.wall, xb = b.x1 - P.wall, ya = boxOffset(P) + P.back_wall, yb = ya + b.inner.d;
      const top = b.height - P.div_drop, z = P.front_drop ? P.floor + 2 : (Math.max(P.floor, 0) + top) / 2, e = 0.2;
      const probes = [];
      for (let k = 1; k < P.div_x; k++) probes.push([xb - k * (xb - xa) / P.div_x, ya + (yb - ya) * 0.37]);
      for (let k = 1; k < P.div_y; k++) probes.push([xa + (xb - xa) * 0.37, ya + k * (yb - ya) / P.div_y]);
      for (const [px, py] of probes) {
        const v = rc.measureVolume(box.intersect(rc.makeBox([px - e, py - e, z - e], [px + e, py + e, z + e])));
        if (v < (2 * e) ** 3 * 0.99) { console.log(`  no divider at x=${px.toFixed(1)} y=${py.toFixed(1)}`); failed = true; }
      }
      // and nothing above the divider top in the middle of the box, when lower than the rim
      if (P.div_drop > 0 && P.div_x > 1) {
        const px = xb - (xb - xa) / P.div_x;
        const v = rc.measureVolume(box.intersect(rc.makeBox([px - 1, ya + 5, top + 0.1], [px + 1, yb - 5, b.height + 1])));
        if (v > 0.01) { console.log(`  divider higher than ${P.div_drop} below the rim`); failed = true; }
      }
    }
  }
  if (warnings.length) failed = true;
}
if (failed) { console.error("\nFAILED"); process.exit(1); }
console.log("\nOK");
