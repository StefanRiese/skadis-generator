// Node check of the board designer's logic: hole grid, layout as text,
// collisions with simple blocks and with real parts, finding a free place.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import opencascade from "replicad-opencascadejs";
import * as rc from "replicad";
import { emptyLayout, holes, isHole, holeAt, nearestHole, shapeOf, collide, missedClips, sticksOut, findPlace,
  checkLayout, encodeLayout, decodeLayout, snapItems } from "../src/layout.js";
import { KINDS, designParams, designQuery, designName } from "../src/kinds.js";
import { buildBox, clipPositions, placedTclips } from "../src/model.js";

// hole grid
const L = emptyLayout();
assert(isHole(L, 1, 1) && isHole(L, 2, 2) && !isHole(L, 1, 2) && !isHole(L, 0, 0) && !isHole(L, 28, 2));
assert.equal(holes(L).length, 14 * 14 + 13 * 13);
assert(isHole({ ...L, shift: 1 }, 2, 1) && !isHole({ ...L, shift: 1 }, 1, 1));
const two = { ...L, boards: ["56", "36"] };
assert(!isHole(two, 28, 2) && isHole(two, 29, 1)); // none on the joint, the grid goes on behind it
assert.equal(holes(two).length, holes(L).length + 9 * 14 + 8 * 13);
assert.equal(holes({ ...two, rows: 2 }).length, 2 * holes(two).length);
assert(!isHole({ ...L, rows: 2 }, 2, 28) && isHole({ ...L, rows: 2 }, 1, 29));
assert.deepEqual(holeAt(L, 1, 1), [260, 540]); // top left, +X is left
for (const [c, r] of holes(L)) assert.deepEqual(nearestHole(L, ...holeAt(L, c, r).map((v) => v + 4)), [c, r]);

// designs and layouts as text
for (const [kind, d] of Object.entries(KINDS)) {
  for (const x of d.presets) {
    assert.deepEqual(designParams(kind, designQuery(kind, x.values)), { ...d.defaults, ...x.values });
    assert(designName(kind, { ...d.defaults, ...x.values }));
  }
}
assert.equal(designParams("box", "box_count=99999&nonsense=1&shape=7&width=").box_count, 10);
const full = { boards: ["76", "36", "56"], rows: 2, shift: 1, items: [
  { kind: "rack", q: designQuery("rack", { same: 0, tools: "A&B|C:20:40:2;Ü:10:30:1" }), name: "Zange #1 & Co = 5%", c: 2, r: 1 },
  { kind: "box", q: "", name: "Box", c: null, r: null }] };
assert.deepEqual(decodeLayout(encodeLayout(full)), full);
assert.deepEqual(decodeLayout("boards=toString-99-36&rows=1e9&p=1|1|x|constructor|&p=|"), { ...emptyLayout(), boards: ["36"], rows: 3 });
assert.equal(decodeLayout("p=1|2|x|box|").items[0].c, null); // no hole there
const small = { ...L, boards: ["36"], items: [{ kind: "box", q: "", name: "x", c: 27, r: 3 }] };
snapItems(small);
assert(isHole(small, small.items[0].c, small.items[0].r) && small.items[0].r === 3);

// blocks: [x0, x1, y0, y1, z0, z1]
const block = ([x0, x1, y0, y1, z0, z1]) => ({
  vertices: [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1],
  triangles: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7] });
const at = (shape, c, r, name = "") => ({ shape, c, r, name });
const b40 = shapeOf([block([-20, 20, 0, 30, -30, 10])], [[0, 0, 0]]);
assert(b40.near.every((v) => v === 0) && b40.far.every((v) => v === 30));
assert(!collide(at(b40, 3, 3), at(b40, 5, 3)) && collide(at(b40, 3, 3), at(b40, 4, 4))); // touching is fine
assert(!collide(at(b40, 3, 3), at(b40, 3, 5)) && collide(at(b40, 3, 3), at(b40, 3, 3)));
for (const half of [15.5, 20.5, 19.75]) { // touching at any size, on both sides
  const left = shapeOf([block([-half, half, 0, 9, -5, 5])], [[0, 0, 0]]), right = shapeOf([block([half - 40, 40 - half, 0, 9, -5, 5])], [[0, 0, 0]]);
  assert(!collide(at(left, 3, 3), at(right, 5, 3)) && !collide(at(right, 3, 3), at(left, 5, 3)));
}
// one in front of the other
const front = shapeOf([block([-20, 20, 40, 60, -30, 10])], [[0, 0, 0]]);
assert(!collide(at(b40, 3, 3), at(front, 3, 3)));
// left and right are not mixed up: this one reaches 60 mm to the left (+X)
const left = shapeOf([block([-10, 60, 0, 30, -10, 10])], [[0, 0, 0]]);
assert(collide(at(b40, 3, 3), at(left, 7, 3)) === false && collide(at(b40, 5, 3), at(left, 7, 3)) && !collide(at(left, 3, 3), at(b40, 5, 3)));

// T-clips and edges
assert.deepEqual(missedClips(L, at({ clips: [[0, 0], [-40, 0], [-80, 0]] }, 25, 3)), [3]);
assert.deepEqual(missedClips(L, at({ clips: [[0, 0], [-40, 15]] }, 5, 5)), [2]);
assert.deepEqual(missedClips(L, at({ clips: [[0, 0], [-20, 20]] }, 5, 5)), []);
assert.deepEqual(missedClips(two, at({ clips: [[0, 0], [-40, 0]] }, 27, 3)), []); // across the joint
assert(!sticksOut(two, at(b40, 28, 2)));
assert(!sticksOut(L, at(b40, 1, 1)) && sticksOut(L, at(b40, 1, 27)));

// real boxes: 64 mm wide, so 80 mm apart is free and 40 mm is not
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
rc.setOC(await opencascade({ locateFile: () => here("../node_modules/replicad-opencascadejs/dist/replicad_single.wasm") }));
const load = async (f) => rc.importSTEP(new Blob([readFileSync(here(`../parts/${f}`))]));
const [seat, tclip] = [await load("clip-seat.step"), await load("t-clip.step")];
const P = designParams("box", "");
const mesh = (s) => s.mesh({ tolerance: 0.05, angularTolerance: 0.2 });
const box = shapeOf([mesh(buildBox(rc, P, seat).box), ...placedTclips(P, tclip).map(mesh)], clipPositions(P));
assert(!collide(at(box, 3, 3), at(box, 7, 3)) && collide(at(box, 3, 3), at(box, 5, 3)));
assert(collide(at(box, 3, 3), at(box, 3, 5)) && !collide(at(box, 3, 3), at(box, 3, 7)));

// fill a board: no part may have a problem, and it ends when the board is full
const placed = [];
for (let n = 0; n < 200; n++) {
  const spot = findPlace(L, box, placed);
  if (!spot) break;
  placed.push(at(box, spot.c, spot.r, `Box ${n + 1}`));
}
assert(placed.length >= 36 && placed.length < 200, `${placed.length} boxes`);
assert(checkLayout(L, placed).every((w) => !w.length));
const bad = checkLayout(L, [at(box, 3, 3, "A"), at(box, 4, 4, "B")]);
assert.deepEqual(bad, [["overlaps B"], ["overlaps A"]]);
console.log(`OK, ${placed.length} default boxes on a 56 × 56 board`);
