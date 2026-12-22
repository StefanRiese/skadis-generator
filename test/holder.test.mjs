// Node check of the tool holder plate: builds a few variants, checks the
// layout (no two thick ends closer than the gap), the plate size, the gaps
// between the T-clips and the plate, ribs and thick ends, and that the 3MF
// mesh is closed (every edge shared by exactly two triangles).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import opencascade from "replicad-opencascadejs";
import * as rc from "replicad";
import { orient, gapBetween, TCLIP_PLAY } from "../src/model.js";
import { unzipSync, strFromU8 } from "fflate";
import { HOLDER_DEFAULTS, buildHolder } from "../src/holder.js";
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

const CASES = [
  ["default grid 4x2", {}],
  ["compact 8, depth 100", { layout: 1, max_depth: 100 }],
  ["individual grid, pocket pods", { same: 0, thickness: 12, pod_depth: 6, pod_style: 0 }],
  ["ring pods", { pod_depth: 8 }],
  ["individual compact, tall ring pods", { same: 0, layout: 1, pod_depth: 20, ring_wall: 2.4 }],
  ["individual compact", { same: 0, layout: 1 }],
  ["3 seats, middle not printed", { cols: 5, clip_count: 3, clip_skip: 2 }],
  ["seat under the rib", { cols: 2, rows: 1, clip_count: 2, clip_shift: 20 }],
  ["compact, 20 mixed", { same: 0, layout: 1, max_depth: 90, objects: "A:6:34:3;B:4:26:5;C:3:18:8;D:8:40:2;E:2:12:2" }],
  ["tall back", { rib_height: 60, clip_count: 3, clip_skip: 2 }],
  ["no ribs, no back wall", { rib_height: 0 }],
  ["low ribs", { rib_height: 10 }],
  ...PRESETS.holder.map((p) => [`preset: ${p.name}`, p.values]),
  ["big front corners", { corner_radius: 12 }],
  ["negative gap, ring pods", { gap: -6, pod_depth: 10 }],
  ["negative gap, compact mixed, pockets", { same: 0, layout: 1, gap: -4, thickness: 8, pod_depth: 5, pod_style: 0 }],
  ["gap limited by the shaft holes", { same: 0, gap: -10, objects: "A:6:10:4;B:4:9:2" }],
];

let failed = false;
const fail = (msg) => { console.log(`  FAIL ${msg}`); failed = true; };
for (const [name, over] of shard(CASES)) {
  const P = { ...HOLDER_DEFAULTS, ...over };
  const t0 = Date.now();
  const { holder, shell, warnings, layout: L } = buildHolder(rc, P, seat);
  const [[x0, y0, z0], [x1, y1, z1]] = holder.boundingBox.bounds;
  console.log(`\n${name}: ${Date.now() - t0} ms, ${L.pts.length} objects, volume=${rc.measureVolume(holder).toFixed(0)} mm³, ` +
    `size ${(x1 - x0).toFixed(1)} x ${(y1 - y0).toFixed(1)} x ${(z1 - z0).toFixed(1)} mm`);
  if (warnings.length) console.log("  warnings:", warnings.join(", "));
  {
    const m = holder.mesh({ tolerance: 0.01, angularTolerance: 0.1 });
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
  const sticksOut = warnings.some((w) => w.includes("sticks out"));
  if (!sticksOut && Math.abs(x1 - x0 - L.width) > 0.05) fail(`width ${(x1 - x0).toFixed(2)} != layout ${L.width.toFixed(2)}`);
  if (Math.abs(y1 - y0 - L.depth) > 0.05 || Math.abs(y0) > 0.05) fail(`depth ${(y1 - y0).toFixed(2)} != layout ${L.depth.toFixed(2)}`);
  if (!new OC.BRepCheck_Analyzer(holder.wrapped, true, false).IsValid()) fail("shape not valid");
  if (holder.solids.length !== 1) fail(`${holder.solids.length} solids instead of 1`);
  // ribs end before the front edge and the rounded front corners
  if (L.ribT > 0) {
    const rf = Math.min(P.corner_radius, L.width / 2 - 0.01, L.depth - 0.01);
    const y0 = L.depth - Math.max(P.edge, rf + 1) + 0.01;
    for (const sx of [-1, 1]) {
      const zone = rc.makeBox([sx * L.width / 2, y0, P.thickness + 0.01], [sx * (L.width / 2 - L.ribT), L.depth + 1, P.thickness + P.rib_height + 1]);
      const v = rc.measureVolume(holder.intersect(zone));
      if (v > 0.01) fail(`rib reaches ${v.toFixed(2)} mm³ into the front edge zone`);
    }
  }
  // thick ends: pairwise gap, inside the plate, in front of the T-clip
  L.pts.forEach((p, i) => {
    L.pts.slice(i + 1).forEach((q) => {
      const g = Math.hypot(p.x - q.x, p.y - q.y) - (p.D + q.D) / 2;
      if (g < Math.max(P.gap, L.gap) - 0.01) fail(`thick ends ${p.label}/${q.label} only ${g.toFixed(2)} apart`);
      const h = Math.hypot(p.x - q.x, p.y - q.y) - (p.d + q.d) / 2 - P.hole_clearance;
      if (h < 1.2 - 0.01) fail(`shaft holes ${p.label}/${q.label} only ${h.toFixed(2)} apart`);
    });
    if (p.y - p.D / 2 < 8.9 + P.clearance - 0.01) fail(`${p.label} too close to the board`);
    if (Math.abs(p.x) + p.D / 2 > L.width / 2 - L.ribT + 0.01) fail(`${p.label} reaches into a rib`);
  });
  if (P.layout && L.depth > P.max_depth + 0.01) fail(`depth ${L.depth.toFixed(1)} > max ${P.max_depth}`);
  // T-clips (every printed seat, inserted and locked) vs plate + ribs and the space of the thick ends.
  // The back wall is flush with the front of the clip seats, so the handle may pass it with the
  // play it has to its own seat (TCLIP_PLAY); the T-clip touches the seat itself, which locks it.
  const heads = L.pts.length
    ? rc.makeCompound(L.pts.map((p) => rc.makeCylinder(p.D / 2, 60, [p.x, p.y, L.ring ? P.thickness : P.thickness - L.pod], [0, 0, 1])))
    : null;
  for (const [i, s] of L.seats.entries()) {
    if (!s.printed) continue; // left-out positions are closed by the back wall
    for (const ang of [0, 90]) {
      const c = orient(tclip).rotate(ang, [0, 0, 0], [0, 1, 0]).translate(s.x, 0, L.zc);
      const gBody = gapBetween(rc, shell, c);
      const gHead = heads ? gapBetween(rc, heads, c) : Infinity;
      if (gBody < Math.min(P.clearance, TCLIP_PLAY) - 0.01 || gHead < P.clearance - 0.01) {
        fail(`T-clip ${i + 1} at ${ang}°: gap to plate ${gBody.toFixed(2)}, to thick ends ${gHead.toFixed(2)}`);
      }
    }
  }
}
if (failed) { console.error("\nFAILED"); process.exit(1); }
console.log("\nOK");
