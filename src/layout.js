// Board designer without page and CAD: the hole grid of a SKÅDIS board, parts
// placed on it, collisions between them, and the layout as text for the link.
//
// Holes are counted in steps of 20 mm: column c from the left edge and row r
// from the top edge. World frame as for the parts, seen from the front (+X is
// left): the board is centered on x = 0 and stands on z = 0, its front is y = 0.
import { KINDS } from "./kinds.js";

export const STEP = 20;
// all boards are 56 cm high, so different widths can be joined into one row
export const BOARD_SIZES = {
  36: { w: 360, label: "36 × 56 cm" },
  56: { w: 560, label: "56 × 56 cm" },
  76: { w: 760, label: "76 × 56 cm" },
};
export const BOARD_H = 560;
export const MAX_BOARDS = 6, MAX_ROWS = 3, MAX_ITEMS = 100;
const ALIGN = 0.6; // how far a T-clip may be off the center of its hole

/**
 * Layout: { boards, rows, shift, items: [{ kind, q, name, c, r }] }.
 * boards: sizes of the joined boards from left to right; rows: how many such
 * rows hang on top of each other; c, r: hole of the first T-clip, or null.
 */
export const emptyLayout = () => ({ boards: ["56"], rows: 1, shift: 0, items: [] });

/** Left edges of the boards in a row and the right end, in mm from the left. */
export function boardEdges(L) {
  const edges = [0];
  for (const b of L.boards) edges.push(edges.at(-1) + BOARD_SIZES[b].w);
  return edges;
}

/** Outer size of all boards together. */
export function boardExtent(L) {
  return { w: boardEdges(L).at(-1), h: BOARD_H * L.rows };
}

/** Is there a hole? Every second row is moved by half a pitch; there is none on an edge or between two boards. */
export function isHole(L, c, r) {
  const { w, h } = boardExtent(L);
  return c > 0 && r > 0 && c * STEP < w && r * STEP < h && !boardEdges(L).includes(c * STEP) && (r * STEP) % BOARD_H !== 0
    && (c + r + L.shift) % 2 === 0;
}

/** All holes as [c, r], row by row from the top left. */
export function holes(L) {
  const { w, h } = boardExtent(L), out = [];
  for (let r = 1; r < h / STEP; r++) for (let c = 1; c < w / STEP; c++) if (isHole(L, c, r)) out.push([c, r]);
  return out;
}

/** World position [x, z] of a hole. */
export function holeAt(L, c, r) {
  const { w, h } = boardExtent(L);
  return [w / 2 - c * STEP, h - r * STEP];
}

/** The hole nearest to a world position. */
export function nearestHole(L, x, z) {
  let best = null, dist = Infinity;
  for (const [c, r] of holes(L)) {
    const [hx, hz] = holeAt(L, c, r), d = (hx - x) ** 2 + (hz - z) ** 2;
    if (d < dist) { dist = d; best = [c, r]; }
  }
  return best;
}

// ---------------------------------------------------------------- shapes

/**
 * Depth map of a part seen from the front: for every 1 mm cell the space from
 * its nearest to its furthest point from the board. `meshes` as the worker
 * returns them, `clips` the centers of its T-clips. The map is relative to the
 * first T-clip, so parts on the 20 mm grid share the same cells.
 */
export function shapeOf(meshes, clips) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const { vertices: v } of meshes) {
    for (let i = 0; i < v.length; i += 3) {
      x0 = Math.min(x0, v[i]); x1 = Math.max(x1, v[i]);
      z0 = Math.min(z0, v[i + 2]); z1 = Math.max(z1, v[i + 2]);
    }
  }
  const [ax, az] = clips.length ? [clips[0][0], clips[0][2]] : [(x0 + x1) / 2, z1];
  const i0 = Math.floor(x0 - ax), k0 = Math.floor(z0 - az);
  const nx = Math.ceil(x1 - ax) - i0, nz = Math.ceil(z1 - az) - k0;
  const near = new Float32Array(nx * nz).fill(Infinity), far = new Float32Array(nx * nz).fill(-Infinity);
  // sample a little beside the cell centers: no edge of a part lies exactly
  // there, so parts that only touch never share a cell
  const S = 0.5137;
  for (const { vertices: v, triangles: t } of meshes) {
    for (let n = 0; n < t.length; n += 3) {
      const [a, b, c] = [t[n] * 3, t[n + 1] * 3, t[n + 2] * 3];
      const X = [a, b, c].map((p) => v[p] - ax - i0 - S), Z = [a, b, c].map((p) => v[p + 2] - az - k0 - S);
      const area = (X[1] - X[0]) * (Z[2] - Z[0]) - (X[2] - X[0]) * (Z[1] - Z[0]);
      if (Math.abs(area) < 1e-9) continue; // seen edge-on
      const iMax = Math.min(nx - 1, Math.floor(Math.max(...X))), kMax = Math.min(nz - 1, Math.floor(Math.max(...Z)));
      for (let k = Math.max(0, Math.ceil(Math.min(...Z))); k <= kMax; k++) {
        for (let i = Math.max(0, Math.ceil(Math.min(...X))); i <= iMax; i++) {
          const wb = ((i - X[0]) * (Z[2] - Z[0]) - (X[2] - X[0]) * (k - Z[0])) / area;
          const wc = ((X[1] - X[0]) * (k - Z[0]) - (i - X[0]) * (Z[1] - Z[0])) / area;
          if (wb < -1e-6 || wc < -1e-6 || wb + wc > 1 + 1e-6) continue;
          const y = v[a + 1] + wb * (v[b + 1] - v[a + 1]) + wc * (v[c + 1] - v[a + 1]), cell = k * nx + i;
          if (y < near[cell]) near[cell] = y;
          if (y > far[cell]) far[cell] = y;
        }
      }
    }
  }
  return {
    i0, k0, nx, nz, near, far, anchor: [ax, az],
    // relative to the first T-clip
    bounds: { x0: x0 - ax, x1: x1 - ax, z0: z0 - az, z1: z1 - az },
    clips: clips.map(([x, , z]) => [x - ax, z - az]),
  };
}

/** Do two placed parts ({ shape, c, r }) take the same space? */
export function collide(a, b) {
  const A = a.shape, B = b.shape;
  // cell offset from b to a; columns count to the right, +X is left
  const di = (a.c - b.c) * STEP, dk = (a.r - b.r) * STEP;
  const iFrom = Math.max(A.i0, B.i0 + di), iTo = Math.min(A.i0 + A.nx, B.i0 + B.nx + di);
  const kFrom = Math.max(A.k0, B.k0 + dk), kTo = Math.min(A.k0 + A.nz, B.k0 + B.nz + dk);
  for (let k = kFrom; k < kTo; k++) {
    for (let i = iFrom; i < iTo; i++) {
      const p = (k - A.k0) * A.nx + i - A.i0, q = (k - dk - B.k0) * B.nx + i - di - B.i0;
      if (Math.min(A.far[p], B.far[q]) - Math.max(A.near[p], B.near[q]) > 0.2) return true;
    }
  }
  return false;
}

/** Numbers (from 1) of the T-clips of a placed part that do not meet a hole. */
export function missedClips(L, { shape, c, r }) {
  return shape.clips.flatMap(([x, z], i) => {
    const dc = -x / STEP, dr = -z / STEP;
    const off = Math.max(Math.abs(dc - Math.round(dc)), Math.abs(dr - Math.round(dr))) * STEP;
    return off <= ALIGN && isHole(L, c + Math.round(dc), r + Math.round(dr)) ? [] : [i + 1];
  });
}

/** Does a placed part reach past the edge of the boards? */
export function sticksOut(L, { shape, c, r }) {
  const { w, h } = boardExtent(L), [x, z] = holeAt(L, c, r), b = shape.bounds;
  return x + b.x0 < -w / 2 - 0.5 || x + b.x1 > w / 2 + 0.5 || z + b.z0 < -0.5 || z + b.z1 > h + 0.5;
}

/**
 * First free hole for a part, row by row from the top left: on the board, all
 * T-clips in holes, clear of the parts already placed. Null if there is none.
 */
export function findPlace(L, shape, placed) {
  for (const [c, r] of holes(L)) {
    const p = { shape, c, r };
    if (!sticksOut(L, p) && !missedClips(L, p).length && !placed.some((q) => collide(p, q))) return { c, r };
  }
  return null;
}

/** Problems of every placed part: a list of texts per part. `placed`: { shape, c, r, name }. */
export function checkLayout(L, placed) {
  const out = placed.map((p) => {
    const w = [], missed = missedClips(L, p);
    if (!p.shape.clips.length) w.push("has no T-clip");
    if (missed.length) w.push(`T-clip ${missed.join(", ")} ${missed.length > 1 ? "do" : "does"} not meet a hole`);
    if (sticksOut(L, p)) w.push("reaches past the edge of the board");
    return w;
  });
  const hit = placed.map(() => []);
  for (let a = 0; a < placed.length; a++) {
    for (let b = a + 1; b < placed.length; b++) {
      if (collide(placed[a], placed[b])) { hit[a].push(placed[b].name); hit[b].push(placed[a].name); }
    }
  }
  hit.forEach((names, i) => { if (names.length) out[i].unshift(`overlaps ${names.join(", ")}`); });
  return out;
}

// ---------------------------------------------------------------- as text

const cleanName = (s) => String(s).replace(/\|/g, " ").trim().slice(0, 60);

/** Layout → text behind "#" in the link. Each part: column|row|name|kind|settings. */
export function encodeLayout(L) {
  const q = new URLSearchParams();
  q.set("boards", L.boards.join("-"));
  if (L.rows > 1) q.set("rows", L.rows);
  if (L.shift) q.set("shift", 1);
  for (const p of L.items) q.append("p", [p.c ?? "", p.r ?? "", cleanName(p.name), p.kind, p.q].join("|"));
  return q.toString();
}

/** Text → layout; anything invalid falls back to the default or is dropped. */
export function decodeLayout(text) {
  const L = emptyLayout(), q = new URLSearchParams(text ?? "");
  const boards = (q.get("boards") ?? "").split("-").filter((b) => Object.hasOwn(BOARD_SIZES, b)).slice(0, MAX_BOARDS);
  if (boards.length) L.boards = boards;
  L.rows = Math.min(Math.max(Math.round(Number(q.get("rows"))) || 1, 1), MAX_ROWS);
  L.shift = q.get("shift") === "1" ? 1 : 0;
  for (const e of q.getAll("p").slice(0, MAX_ITEMS)) {
    const [c, r, name, kind, ...rest] = e.split("|");
    if (!Object.hasOwn(KINDS, kind ?? "")) continue;
    const on = /^\d+$/.test(c) && /^\d+$/.test(r) && isHole(L, Number(c), Number(r));
    L.items.push({ kind, q: rest.join("|"), name: cleanName(name) || KINDS[kind].label, c: on ? Number(c) : null, r: on ? Number(r) : null });
  }
  return L;
}

/** Move parts whose hole is gone (another board size) to the nearest one. */
export function snapItems(L) {
  for (const p of L.items) {
    if (p.c === null || isHole(L, p.c, p.r)) continue;
    [p.c, p.r] = nearestHole(L, ...holeAt(L, p.c, p.r));
  }
}
