// Parametric tool holder plate for SKÅDIS (replicad / OpenCascade).
//
// A flat plate with holes: the shaft of each object (screwdriver, awl, …)
// goes through, the thick end rests on top. Same frame as the box: X = width,
// Y = depth (0 = Skadis board, +Y = front), Z = up, plate bottom at z = 0.
// The plate hangs on the same clip seats and T-clips as the box.

import { CLIP_R, CLIP_T, TCLIP_FRONT, clipParams, booleanAll, fuseSeatParts } from "./model.js";

const LAYOUT = [{ v: 0, label: "Grid" }, { v: 1, label: "Compact" }];
const SIZES = [{ v: 1, label: "Same size" }, { v: 0, label: "Individual" }];
const isGrid = (P) => !P.layout;
const isSame = (P) => !!P.same;
const POD_STYLES = [{ v: 1, label: "Ring" }, { v: 0, label: "Pocket" }];
const isRing = (P) => !!P.pod_style;

/** Ribs and back wall, the same for the tool holder and the plier rack. */
export const RIB_PARAMS = [
  { group: "Ribs and back wall", key: "rib_height", label: "Height", value: 30, min: 0, max: 150, step: 1,
    hint: "Closed back wall and ribs at the left and right end, on top of the plate (0 = none). The back wall is as thick as the clip seats (5.4), flush with them" },
  { group: "Ribs and back wall", key: "rib_thickness", label: "Rib thickness", value: 3, min: 1, max: 15, step: 0.5 },
];

// Same structure as the box (model.js): what is held, how it is laid out,
// then (under More settings) the body and the clip seats.
export const HOLDER_PARAMS = [
  { group: "Objects", main: true, key: "same", label: "Sizes", type: "choice", options: SIZES, value: 1,
    hint: "Shaft Ø goes through the plate; head Ø is the thick end above it and sets the spacing" },
  { group: "Objects", main: true, key: "count", label: "Number of objects", value: 8, min: 1, max: 60, step: 1,
    when: (P) => !isGrid(P) && isSame(P) },
  { group: "Objects", main: true, key: "shaft", label: "Shaft Ø", value: 6, min: 1, max: 60, step: 0.5, when: isSame },
  { group: "Objects", main: true, key: "head", label: "Head Ø", value: 28, min: 2, max: 120, step: 0.5, when: isSame },
  { group: "Objects", main: true, key: "objects", label: "Object list", type: "list", when: (P) => !isSame(P),
    value: "PH2:6:30:2;Flat 3:3:22:3;Torx:4:26:3;Awl:5:34:1", itemLabel: "object",
    columns: [
      { f: "name", label: "Name", type: "text" },
      { f: "d", label: "Shaft Ø", min: 1, max: 60, step: 0.5 },
      { f: "D", label: "Head Ø", min: 2, max: 120, step: 0.5 },
      { f: "n", label: "Qty", min: 0, max: 50, step: 1 },
    ],
    newItem: { name: "Object", d: 5, D: 25, n: 1 },
    hint: "Placed from left to right, seen from the front" },
  { group: "Layout", main: true, key: "layout", label: "Arrangement", type: "choice", options: LAYOUT, value: 0,
    hint: "Grid: fixed columns and rows. Compact: as narrow as possible on the wall within a maximum depth." },
  { group: "Layout", main: true, key: "cols", label: "Columns", value: 4, min: 1, max: 20, step: 1, when: isGrid },
  { group: "Layout", main: true, key: "rows", label: "Rows", value: 2, min: 1, max: 10, step: 1,
    when: (P) => isGrid(P) && isSame(P) },
  { group: "Layout", main: true, key: "max_depth", label: "Max depth", value: 75, min: 20, max: 300, step: 1,
    when: (P) => !isGrid(P), hint: "How far the plate may stick out from the board" },
  { group: "Plate", key: "thickness", label: "Thickness", value: 4, min: 1.5, max: 40, step: 0.5 },
  { group: "Plate", key: "corner_radius", label: "Corner radius", value: 3, min: 0, max: 20, step: 0.5,
    hint: "The two front corners" },
  { group: "Plate", key: "pod_depth", label: "Pod depth", value: 0, min: 0, max: 40, step: 0.5,
    hint: "Pod of head Ø that holds the thick end (0 = none)" },
  { group: "Plate", key: "pod_style", label: "Pod style", type: "choice", options: POD_STYLES, value: 1,
    when: (P) => P.pod_depth > 0,
    hint: "Ring: built up on top of the plate. Pocket: cut into the plate (max depth = thickness − 1.2)" },
  { group: "Plate", key: "ring_wall", label: "Ring wall", value: 1.6, min: 0.8, max: 10, step: 0.2,
    when: (P) => P.pod_depth > 0 && isRing(P) },
  { group: "Plate", key: "gap", label: "Gap between heads", value: 3, min: -20, max: 30, step: 0.5,
    hint: "Negative: the heads (pods, rings) overlap and merge; the shaft holes keep at least 1.2 mm between them" },
  { group: "Plate", key: "hole_clearance", label: "Hole clearance", value: 0.6, min: 0, max: 3, step: 0.1 },
  { group: "Plate", key: "edge", label: "Edge margin", value: 3, min: 0, max: 20, step: 0.5 },
  ...RIB_PARAMS,
  ...clipParams("plate"),
];

export const HOLDER_DEFAULTS = Object.fromEntries(HOLDER_PARAMS.map((p) => [p.key, p.value]));

/** "name:d:D:n;…" → [{ name, d, D, n }] (invalid entries are dropped). */
export function parseObjects(s) {
  return String(s ?? "").split(";").map((e) => e.split(":")).filter((f) => f.length === 4).map(([name, d, D, n]) => ({
    name: name.trim(), d: Number(d), D: Number(D), n: Math.round(Number(n)),
  })).filter((o) => o.d > 0 && o.D > 0 && o.n >= 0 && o.n <= 100);
}

/** One entry per object to hold: { d, D, label }. */
export function objectList(P) {
  if (isSame(P)) {
    const n = isGrid(P) ? P.cols * P.rows : P.count;
    return Array.from({ length: n }, (_, i) => ({ d: P.shaft, D: P.head, label: String(i + 1) }));
  }
  return parseObjects(P.objects).flatMap((o) => Array.from({ length: o.n }, () => ({ d: o.d, D: o.D, label: o.name })));
}

const span = (pts) => Math.max(...pts.map((p) => p.x + p.D / 2)) - Math.min(...pts.map((p) => p.x - p.D / 2));

/** Grid: column and row pitch follow the largest head in each column / row. */
function layoutGrid(objs, cols, gap, yb) {
  cols = Math.max(1, Math.min(cols, objs.length || 1));
  const rows = Math.ceil(objs.length / cols);
  const colD = Array(cols).fill(0), rowD = Array(rows).fill(0);
  objs.forEach((o, i) => {
    colD[i % cols] = Math.max(colD[i % cols], o.D);
    rowD[Math.floor(i / cols)] = Math.max(rowD[Math.floor(i / cols)], o.D);
  });
  const xs = [], ys = [];
  let x = 0;
  for (const d of colD) { xs.push(x + d / 2); x += d + gap; }
  let y = yb;
  for (const d of rowD) { ys.push(y + d / 2); y += d + gap; }
  return objs.map((o, i) => ({ ...o, x: xs[i % cols], y: ys[Math.floor(i / cols)] }));
}

/**
 * Place the objects one by one, in the given order. Each goes to the spot
 * that widens the layout least, and among those to the left-most one, so
 * small objects fill the gaps between big ones. Spots are where an object
 * touches two things: the back or front limit, the left end, or an object
 * already placed (keeping the gap).
 */
function packGreedy(seq, gap, yb, ymax) {
  const E = 1e-6;
  const placed = [];
  let right = -Infinity, tooDeep = false;
  for (const o of seq) {
    const r = o.D / 2, ylo = yb + r, xl = r;
    let yhi = ymax - r;
    if (yhi < ylo) { yhi = ylo; tooDeep = true; }
    const cand = [[xl, ylo], [xl, yhi]];
    for (let a = 0; a < placed.length; a++) {
      const p = placed[a], s = p.D / 2 + r + gap;
      for (const y of [ylo, yhi]) {
        const dy = y - p.y;
        if (Math.abs(dy) <= s) { const dx = Math.sqrt(s * s - dy * dy); cand.push([p.x + dx, y], [p.x - dx, y]); }
      }
      const dx = xl - p.x;
      if (Math.abs(dx) <= s) { const dy = Math.sqrt(s * s - dx * dx); cand.push([xl, p.y + dy], [xl, p.y - dy]); }
      for (let b = a + 1; b < placed.length; b++) {
        const q = placed[b], t = q.D / 2 + r + gap;
        const ex = q.x - p.x, ey = q.y - p.y, dd = Math.hypot(ex, ey);
        if (dd === 0 || dd > s + t || dd < Math.abs(s - t)) continue;
        const k = (s * s - t * t + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(s * s - k * k, 0));
        const mx = p.x + k * ex / dd, my = p.y + k * ey / dd;
        cand.push([mx + h * ey / dd, my - h * ex / dd], [mx - h * ey / dd, my + h * ex / dd]);
      }
    }
    let best = null, bestR = Infinity;
    for (const [x, y] of cand) {
      if (x < xl - E || y < ylo - E || y > yhi + E) continue;
      const nr = Math.max(right, x + r);
      if (nr > bestR + E) continue;
      if (Math.abs(nr - bestR) <= E && best && (x > best[0] + E || (Math.abs(x - best[0]) <= E && y >= best[1]))) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.D / 2 + r + gap - E)) continue;
      best = [x, y];
      bestR = nr;
    }
    placed.push({ ...o, x: best[0], y: best[1] });
    right = bestR;
  }
  return { pts: placed, tooDeep };
}

// small deterministic random generator, so every run gives the same layout
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Try to fit the objects into width W: start from the given layout squeezed
 * to W, then push every overlapping pair apart and back inside the limits,
 * again and again. Returns the new positions or null if it does not settle.
 */
function settle(pts, W, gap, yb, ymax, iters, rand, shake) {
  const n = pts.length, TOL = 0.002;
  const w0 = span(pts), x0 = Math.min(...pts.map((p) => p.x - p.D / 2));
  const xs = pts.map((p) => (p.x - x0 - p.D / 2) * (W - p.D) / Math.max(w0 - p.D, 1e-9) + p.D / 2 + shake * (rand() - 0.5));
  const ys = pts.map((p) => p.y + shake * (rand() - 0.5));
  const r = pts.map((p) => p.D / 2);
  const clamp = (i) => {
    xs[i] = Math.min(Math.max(xs[i], r[i]), W - r[i]);
    ys[i] = Math.min(Math.max(ys[i], yb + r[i]), Math.max(ymax - r[i], yb + r[i]));
  };
  for (let i = 0; i < n; i++) clamp(i);
  for (let it = 0; it < iters; it++) {
    let worst = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const s = r[i] + r[j] + gap;
        let dx = xs[j] - xs[i], dy = ys[j] - ys[i];
        if (Math.abs(dx) >= s || Math.abs(dy) >= s) continue;
        let d = Math.hypot(dx, dy);
        if (d >= s) continue;
        if (d < 1e-9) { dx = 1e-3 * (i - j); dy = 1e-3; d = Math.hypot(dx, dy); }
        const over = s - d;
        worst = Math.max(worst, over);
        // the bigger object moves less
        const wi = r[j] * r[j] / (r[i] * r[i] + r[j] * r[j]), wj = 1 - wi;
        const k = over * 1.01 / d;
        xs[i] -= dx * k * wi; ys[i] -= dy * k * wi;
        xs[j] += dx * k * wj; ys[j] += dy * k * wj;
        clamp(i); clamp(j);
      }
    }
    if (worst < TOL) return pts.map((p, i) => ({ ...p, x: xs[i], y: ys[i] }));
  }
  return null;
}

/** Make a layout narrower by bisection on the width with settle(). */
function compress(pts, gap, yb, ymax) {
  if (pts.length < 2) return pts;
  const area = pts.reduce((a, p) => a + Math.PI * ((p.D + gap) / 2) ** 2, 0);
  let hi = span(pts), lo = Math.max(Math.max(...pts.map((p) => p.D)), area / (ymax - yb + gap) - gap);
  let best = pts;
  const iters = Math.max(150, Math.min(1500, Math.round(400000 / (pts.length * pts.length))));
  const rand = rng(pts.length * 104729);
  for (let step = 0; step < 10 && hi - lo > 0.2; step++) {
    const W = (lo + hi) / 2;
    let got = null;
    // if it jams, shake the start a little and try again
    for (let a = 0; a < 4 && !got; a++) got = settle(best, W, gap, yb, ymax, iters, rand, a * Math.max(Math.abs(gap), 1) * 0.8);
    if (got) { best = got; hi = span(got); } else lo = W;
  }
  return best;
}

/**
 * Compact: the narrowest of
 * (a) the greedy packing above, for many orders of the objects: biggest
 *     first, smallest first, alternating, and a fixed set of shuffles
 *     (big ones kept roughly first),
 * (b) straight and staggered rows by the largest head,
 * (c) grids sorted by size that fit the depth.
 */
function layoutCompact(objs, gap, yb, ymax) {
  if (!objs.length) return { pts: [], tooDeep: false };
  const desc = [...objs].sort((a, b) => b.D - a.D);
  let best = packGreedy(desc, gap, yb, ymax), bestW = span(best.pts);
  const tooDeep = best.tooDeep;
  const keep = (pts) => { const w = span(pts); if (w < bestW - 0.01) { bestW = w; best = { pts, tooDeep }; } };

  const mixed = desc.some((o) => o.D !== desc[0].D);
  if (mixed) {
    const orders = [[...desc].reverse()];
    const alt = [];
    for (let a = 0, b = desc.length - 1; a <= b; a++, b--) { alt.push(desc[a]); if (a !== b) alt.push(desc[b]); }
    orders.push(alt);
    // cost of one packing grows with n³, so fewer shuffles for many objects
    const n = objs.length, trials = Math.max(8, Math.min(200, Math.round(60000 / (n * n * n) * 40)));
    const rand = rng(n * 7919 + Math.round(desc[0].D * 100));
    for (let t = 0; t < trials; t++) {
      const noise = 0.15 + 0.5 * (t / trials);
      orders.push(desc.map((o) => [o, o.D * (1 + noise * (rand() - 0.5))]).sort((a, b) => b[1] - a[1]).map(([o]) => o));
    }
    for (const seq of orders) keep(packGreedy(seq, gap, yb, ymax).pts);
  }

  const Dm = desc[0].D, p = Dm + gap, E = 1e-6;
  for (const v of [p, p * Math.sqrt(3) / 2]) {
    const k = Math.max(1, Math.floor((ymax - yb - Dm) / v + E) + 1);
    const slots = [];
    for (let i = 0; slots.length < objs.length * 2 + 4; i++) {
      for (let r = 0; r < k; r++) slots.push([i * p + (v < p && r % 2 ? p / 2 : 0), yb + Dm / 2 + r * v]);
    }
    slots.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    keep(desc.map((o, n) => ({ ...o, x: slots[n][0], y: slots[n][1] })));
  }
  for (let cols = 1; cols <= objs.length; cols++) {
    const pts = layoutGrid(desc, cols, gap, yb);
    if (Math.max(...pts.map((q) => q.y + q.D / 2)) > ymax + E) continue;
    keep(pts);
  }
  if (!tooDeep) keep(compress(best.pts, gap, yb, ymax));
  return best;
}

/**
 * Everything that follows from the parameters without CAD: object positions,
 * plate size, clip seat positions and warnings. The plate is centered on x = 0.
 */
let cache = { key: null, value: null };
export function holderLayout(P) {
  const key = JSON.stringify(P);
  if (cache.key !== key) cache = { key, value: computeLayout(P) };
  return { ...cache.value, warnings: [...cache.value.warnings] };
}

function computeLayout(P) {
  const warnings = [];
  const yb = TCLIP_FRONT + P.clearance; // thick ends stay in front of the T-clip handle
  const objs0 = objectList(P);
  if (!objs0.length) warnings.push("no objects");
  for (const o of objs0) {
    if (o.d + P.hole_clearance >= o.D) warnings.push(`${o.label}: head Ø must be larger than shaft Ø + clearance`);
  }
  const ribT = P.rib_height > 0 ? P.rib_thickness : 0;
  // a ring around the thick end takes room on the plate: lay out by its outside
  const ring = P.pod_depth > 0 && isRing(P) ? P.hole_clearance / 2 + P.ring_wall : 0;
  const objs = objs0.map((o) => ({ ...o, head: o.D, D: o.D + 2 * ring }));
  // a negative gap lets the heads overlap, but no further than the shaft holes
  // allow: between the holes of two neighbours stays a wall of 1.2 mm
  let gap = P.gap;
  if (gap < 0 && objs.length > 1) {
    const hole = (o) => (o.d + P.hole_clearance) / 2;
    const least = Math.max(...objs.flatMap((a, i) => objs.slice(i + 1).map((b) =>
      hole(a) + hole(b) + 1.2 - a.D / 2 - b.D / 2)));
    if (gap < least) {
      gap = least;
      warnings.push(`gap limited to ${least.toFixed(1)} so the shaft holes stay apart`);
    }
  }
  let pts;
  if (isGrid(P)) {
    pts = layoutGrid(objs, P.cols, gap, yb);
  } else {
    const r = layoutCompact(objs, gap, yb, P.max_depth - P.edge);
    if (r.tooDeep) warnings.push("an object is too big for the max depth");
    pts = r.pts;
  }
  let x0 = -14, x1 = 14, depth = yb + 10;
  if (pts.length) {
    x0 = Math.min(...pts.map((p) => p.x - p.D / 2));
    x1 = Math.max(...pts.map((p) => p.x + p.D / 2));
    depth = Math.max(...pts.map((p) => p.y + p.D / 2)) + P.edge;
  }
  let width = x1 - x0 + 2 * (P.edge + ribT);
  width = Math.max(width, 2 * CLIP_R + 2 * ribT);
  const cx = (x0 + x1) / 2;
  // seen from the front, +X is on the left: mirror so the layout (and the
  // order of the objects) reads from left to right
  pts = pts.map((p) => ({ ...p, x: cx - p.x }));

  const { seats, zc } = plateSeats(P, width, ribT, warnings);
  let pod = P.pod_depth;
  if (!ring) {
    pod = Math.min(P.pod_depth, Math.max(P.thickness - 1.2, 0));
    if (pod < P.pod_depth) warnings.push("pod depth limited to thickness − 1.2");
  }
  return { pts, width, depth, seats, zc, pod, ring: ring > 0, ribT, gap, warnings };
}

/** Clip seats that get printed, as [x, y, z] like clipPositions() of the box. */
export function holderClipPositions(P) {
  const L = holderLayout(P);
  return L.seats.filter((s) => s.printed).map((s) => [s.x, 0, L.zc]);
}

// ---- parts shared by all plates that hang on a back wall (tool holder, plier rack)

/** Clip seat positions along the back edge: { seats: [{ x, printed }], zc }. */
export function plateSeats(P, width, ribT, warnings) {
  // clip seats on the spacing pitch; by default as many as fit between the ribs
  const inner = width - 2 * (ribT + P.clearance);
  const auto = Math.max(1, Math.floor((inner - 2 * CLIP_R) / P.clip_spacing) + 1);
  const n = P.clip_count > 0 ? Math.round(P.clip_count) : auto;
  const zc = P.thickness + Math.max(P.clip_height, CLIP_R + P.clearance);
  const seats = Array.from({ length: n }, (_, i) => ({
    // numbered from left to right as seen from the front (+X is left);
    // a positive shift moves the seats to the right
    x: ((n - 1) / 2 - i) * P.clip_spacing - P.clip_shift,
    printed: !((P.clip_skip >> i) & 1),
  }));
  if (!seats.some((s) => s.printed)) warnings.push("no clip seat is printed");
  seats.forEach((s, i) => {
    if (s.printed && (s.x - CLIP_R < -width / 2 - 0.01 || s.x + CLIP_R > width / 2 + 0.01)) {
      warnings.push(`clip seat ${i + 1} sticks out past the plate`);
    }
    if (ribT && Math.abs(s.x) + CLIP_R + P.clearance > width / 2 - ribT) {
      warnings.push(`clip ${i + 1} is cut out of the rib`);
    }
  });
  return { seats, zc };
}

/** Add the ribs at both ends of a plate. `rf` = radius of its front corners. */
export function addRibs(rc, body, P, L, rf) {
  const { width: w, depth: d, zc, ribT } = L;
  const T = P.thickness;
  // ribs on top at both ends: full height up to the front face of the back
  // wall, then sloping down to the front
  if (ribT > 0 && P.rib_height > 0) {
    const bw = CLIP_T;
    // end before the front edge: at least the edge margin, and in front of
    // the rounded front corners with 1 mm to spare
    const len = Math.max(d - Math.max(P.edge, rf + 1), bw + 5);
    for (const x of [-w / 2, w / 2 - ribT]) {
      let pen = rc.draw([0, T - 0.5]).lineTo([0, T + P.rib_height]);
      pen = pen.lineTo([bw, T + P.rib_height]);
      const rib = pen.lineTo([len, T]).lineTo([len, T - 0.5]).close()
        .sketchOnPlane("YZ", x).extrude(ribT);
      body = body.fuse(rib);
    }
    // keep the clip zone free where a seat overlaps a rib
    for (const s of L.seats) {
      const c = CLIP_R + P.clearance;
      if (Math.abs(s.x) + c > w / 2 - ribT) {
        body = body.cut(rc.makeBox([s.x - c, -1, T], [s.x + c, TCLIP_FRONT + P.clearance, Math.max(zc + c, T + P.rib_height) + 1]));
      }
    }
  }
  return body;
}

/** Add the closed back wall, with openings for the printed clip seats. */
export function addBackWall(rc, body, P, L) {
  const { width: w, zc } = L;
  const T = P.thickness;
  // closed back across the full width, as high as the ribs; open only
  // where a clip seat is printed (the seat fills the opening)
  if (P.rib_height > 0) {
    let wall = rc.makeBox([-w / 2, 0, T - 0.5], [w / 2, CLIP_T, T + P.rib_height]);
    for (const s of L.seats.filter((q) => q.printed)) {
      wall = wall.cut(rc.makeCylinder(CLIP_R, CLIP_T + 2, [s.x, -1, zc], [0, 1, 0]));
    }
    body = body.fuse(wall);
  }
  return body;
}

/** Tabs and places of the printed clip seats, for fuseSeatParts(). */
export function plateSeatParts(rc, P, L) {
  const { width: w, zc } = L;
  const T = P.thickness;
  // clip seats on a tab above the back edge
  const printed = L.seats.filter((q) => q.printed);
  // the tab under a seat is only needed where the back wall (as thick as the
  // seat) does not already cover it: no or low ribs, or a seat past the end
  const covered = P.rib_height > 0 && T + P.rib_height >= zc;
  const tabbed = printed.filter((s) => !covered || Math.abs(s.x) + CLIP_R > w / 2);
  return {
    tabs: tabbed.map((s) => rc.makeBox([s.x - CLIP_R, 0, T - 1], [s.x + CLIP_R, CLIP_T, zc])
      .cut(rc.makeCylinder(CLIP_R, CLIP_T + 2, [s.x, -1, zc], [0, 1, 0]))),
    places: printed.map((s) => [s.x, zc]),
  };
}

/** Build the plate. Returns { holder, shell, warnings, layout }. */
export function buildHolder(rc, P, seat, { fuseSeats = true } = {}) {
  const L = holderLayout(P);
  const warnings = [...L.warnings];
  const { width: w, depth: d, pts, pod } = L;
  const T = P.thickness;

  const rf = Math.min(P.corner_radius, w / 2 - 0.01, d - 0.01);
  let sk = rc.drawRectangle(w, d).translate(0, d / 2);
  if (rf > 0) {
    sk = sk.fillet(rf, (c) => c.inList([[-w / 2, d], [w / 2, d]]));
  }
  let body = sk.sketchOnPlane("XY").extrude(T);

  body = addRibs(rc, body, P, L, rf);

  // ring pods: built up on top of the plate (p.D is the outside of the ring)
  if (pod > 0 && L.ring && pts.length) {
    body = booleanAll(rc, body, pts.map((p) => rc.makeCylinder(p.D / 2, pod + 0.5, [p.x, p.y, T - 0.5], [0, 0, 1])));
  }
  // holes and pods, cut in one go; a pocket goes into the plate, a ring is open on top
  const pz = L.ring ? T : T - pod;
  body = booleanAll(rc, body, pts.flatMap((p) => [
    rc.makeCylinder((p.d + P.hole_clearance) / 2, T + pod + 2, [p.x, p.y, -1], [0, 0, 1]),
    ...(pod > 0 ? [rc.makeCylinder((p.head + P.hole_clearance) / 2, T + pod + 1 - pz, [p.x, p.y, pz], [0, 0, 1])] : []),
  ]), "cut");

  body = addBackWall(rc, body, P, L);

  const shell = body.clone();

  const seats = plateSeatParts(rc, P, L);
  if (fuseSeats) body = fuseSeatParts(rc, body, seats, seat);
  return { holder: body, shell, seats, warnings, layout: L };
}
