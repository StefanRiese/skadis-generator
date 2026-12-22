// Node check of the hook rail: builds a few variants and checks that the part
// is one valid solid, its size matches the layout, the arms sit on z = 0, the
// T-clips (inserted and locked) keep the clearance to the rail and hooks, and
// the 3MF mesh is closed (every edge shared by exactly two triangles).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import opencascade from "replicad-opencascadejs";
import * as rc from "replicad";
import { orient, CLIP_T, gapBetween, TCLIP_PLAY } from "../src/model.js";
import { unzipSync, strFromU8 } from "fflate";
import { HOOK_DEFAULTS, buildHookRail } from "../src/hooks.js";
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
  ["default, 5 hooks", {}],
  ["individual", { same: 0 }],
  ["one hook", { count: 1 }],
  ["no tip, no fillets", { tip: 0, top_fillet: 0, side_fillet: 0 }],
  ["low tip", { tip: 2 }],
  ["large edge rounding", { edge_fillet: 10 }],
  ["no edge rounding", { edge_fillet: 0 }],
  ["short hooks, big fillets", { length: 12, top_fillet: 20, side_fillet: 20 }],
  ["tight spacing", { count: 8, spacing: 12, hook_width: 6 }],
  ["wide rail, 2 seats, first not printed", { width: 200, clip_count: 2, clip_skip: 1 }],
  ["square corners, tall rail", { corner_radius: 0, height: 60 }],
  ["seat at the rounded corner", { count: 2, edge: 0, corner_radius: 8, clip_count: 1 }],
  ["no edge margin", { edge: 0 }],
  ["tabs joined (big corner radius)", { width: 200, clip_count: 3, corner_radius: 8 }],
  ["rail at seat height (plain plate)", { height: 39 }],
  ["rail lower than the hooks need", { height: 5 }],
  ...PRESETS.hooks.map((p) => [`preset: ${p.name}`, p.values]),
];

let failed = false;
const fail = (msg) => { console.log(`  FAIL ${msg}`); failed = true; };
for (const [name, over] of shard(CASES)) {
  const P = { ...HOOK_DEFAULTS, ...over };
  const t0 = Date.now();
  const { rail, shell, warnings, layout: L } = buildHookRail(rc, P, seat);
  const [[x0, y0, z0], [x1, y1, z1]] = rail.boundingBox.bounds;
  console.log(`\n${name}: ${Date.now() - t0} ms, ${L.hooks.length} hooks, volume=${rc.measureVolume(rail).toFixed(0)} mm³, ` +
    `size ${(x1 - x0).toFixed(1)} x ${(y1 - y0).toFixed(1)} x ${(z1 - z0).toFixed(1)} mm`);
  if (warnings.length) console.log("  warnings:", warnings.join(", "));
  {
    const m = rail.mesh({ tolerance: 0.01, angularTolerance: 0.1 });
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
  if (warnings.some((w) => w.includes("skipped"))) fail("an operation was skipped");
  if (!new OC.BRepCheck_Analyzer(rail.wrapped, true, false).IsValid()) fail("shape not valid");
  if (rail.solids.length !== 1) fail(`${rail.solids.length} solids instead of 1`);
  const sticksOut = warnings.some((w) => w.includes("sticks out"));
  if (!sticksOut && Math.abs(x1 - x0 - L.width) > 0.05) fail(`width ${(x1 - x0).toFixed(2)} != layout ${L.width.toFixed(2)}`);
  if (Math.abs(y0) > 0.05 || Math.abs(y1 - L.depth) > 0.05) fail(`depth ${y0.toFixed(2)}..${y1.toFixed(2)} != 0..${L.depth.toFixed(2)}`);
  if (Math.abs(z0) > 0.05 || Math.abs(z1 - L.height) > 0.05) fail(`height ${z0.toFixed(2)}..${z1.toFixed(2)} != 0..${L.height.toFixed(2)}`);
  if (!warnings.some((w) => w.includes("width raised") || w.includes("spacing")) && L.hooks.length && P.width === 0 &&
      Math.abs(L.width - Math.max((L.hooks.length - 1) * P.spacing + P.hook_width + 2 * (L.side + P.edge), 30.3)) > 0.5) {
    fail(`auto width ${L.width.toFixed(1)}`);
  }
  // nothing sticks out of the rail outline (rounded corners) in the upper half, where the seats are
  {
    const r = Math.min(P.corner_radius, L.width / 2 - 0.01, L.height / 2 - 0.01);
    let face = rc.drawRectangle(L.width, L.height).translate(0, L.height / 2);
    if (r > 0) face = face.fillet(r);
    let outline = face.sketchOnPlane("XZ").extrude(10);
    const [[, ya], [, yb]] = outline.boundingBox.bounds;
    outline = outline.translate(0, -Math.min(ya, yb) - 2, 0);
    const outside = rc.makeBox([-L.width / 2 - 5, 0, L.height / 2], [L.width / 2 + 5, 5.4, L.height + 5]).cut(outline);
    const v = rc.measureVolume(rail.intersect(outside));
    if (!sticksOut && v > 0.01) fail(`${v.toFixed(2)} mm³ outside the rounded rail outline`);
  }
  // every hook reaches its length and is on the bed
  for (const h of L.hooks) {
    const probe = rc.makeBox([h.x - 0.5, CLIP_T + h.l - 1, 0], [h.x + 0.5, CLIP_T + h.l - 0.6, 0.5]);
    if (rc.measureDistanceBetween(rail, probe) > 0.01) fail(`hook ${h.label} does not reach its length on the bed`);
  }
  // T-clips (every printed seat, inserted and locked) vs rail and hooks. The rail is flush
  // with the front of the clip seats, so the handle may pass it with the play it has to its
  // own seat (TCLIP_PLAY); the T-clip touches the seat itself, which locks it.
  for (const [i, s] of L.seats.entries()) {
    if (!s.printed) continue;
    for (const ang of [0, 90]) {
      const c = orient(tclip).rotate(ang, [0, 0, 0], [0, 1, 0]).translate(s.x, 0, L.zc);
      const g = gapBetween(rc, shell, c);
      if (g < Math.min(P.clearance, TCLIP_PLAY) - 0.01) fail(`T-clip ${i + 1} at ${ang}°: gap to rail ${g.toFixed(2)}`);
    }
  }
}
if (failed) { console.error("\nFAILED"); process.exit(1); }
console.log("\nOK");
