// Parametric tool holder plate for SKÅDIS (replicad / OpenCascade).
//
// A flat plate with holes: the shaft of each object (screwdriver, awl, …)
// goes through, the thick end rests on top. Same frame as the box: X = width,
// Y = depth (0 = Skadis board, +Y = front), Z = up, plate bottom at z = 0.
// The plate hangs on the same clip seats and T-clips as the box.

import { CLIP_R, CLIP_T, TCLIP_FRONT, orient } from "./model.js";

const LAYOUT = [{ v: 0, label: "Grid" }, { v: 1, label: "Compact" }];
const SAME = [{ v: 1, label: "Same size" }, { v: 0, label: "Individual" }];
const isGrid = (P) => !P.layout;
const isSame = (P) => !!P.same;

export const HOLDER_PARAMS = [
  { group: "Layout", main: true, key: "layout", label: "Arrangement", type: "choice", options: LAYOUT, value: 0,
    hint: "Grid: fixed columns and rows. Compact: as narrow as possible on the wall within a maximum depth." },
  { group: "Layout", main: true, key: "same", label: "Objects", type: "choice", options: SAME, value: 1 },
  { group: "Object", main: true, key: "shaft", label: "Shaft Ø", value: 6, min: 1, max: 60, step: 0.5, when: isSame,
    hint: "Part that goes through the plate" },
  { group: "Object", main: true, key: "head", label: "Head Ø", value: 28, min: 2, max: 120, step: 0.5, when: isSame,
    hint: "Thick end above the plate; sets the spacing" },
  { group: "Object", main: true, key: "objects", label: "Objects", type: "objects", when: (P) => !isSame(P),
    value: "PH2:6:30:2;Flat 3:3:22:3;Torx:4:26:3;Awl:5:34:1" },
  { group: "Grid", main: true, key: "cols", label: "Columns (X)", value: 4, min: 1, max: 20, step: 1, when: isGrid },
  { group: "Grid", main: true, key: "rows", label: "Rows (Y)", value: 2, min: 1, max: 10, step: 1,
    when: (P) => isGrid(P) && isSame(P) },
  { group: "Compact", main: true, key: "count", label: "Number of objects", value: 8, min: 1, max: 60, step: 1,
    when: (P) => !isGrid(P) && isSame(P) },
  { group: "Compact", main: true, key: "max_depth", label: "Max depth", value: 75, min: 20, max: 300, step: 1,
    when: (P) => !isGrid(P), hint: "How far the plate may stick out from the board" },
  { group: "Plate", key: "thickness", label: "Thickness", value: 4, min: 1.5, max: 40, step: 0.5 },
  { group: "Plate", key: "pod_depth", label: "Pod depth", value: 0, min: 0, max: 40, step: 0.5,
    hint: "Pocket of head Ø for the thick end (0 = flat plate, max = thickness − 1.2)" },
  { group: "Plate", key: "gap", label: "Gap between heads", value: 3, min: 0, max: 30, step: 0.5 },
  { group: "Plate", key: "hole_clearance", label: "Hole clearance", value: 0.6, min: 0, max: 3, step: 0.1 },
  { group: "Plate", key: "edge", label: "Edge margin", value: 3, min: 0, max: 20, step: 0.5 },
  { group: "Plate", key: "corner_radius", label: "Front corner radius", value: 3, min: 0, max: 20, step: 0.5 },
  { group: "Ribs", key: "rib_height", label: "Rib height", value: 30, min: 0, max: 150, step: 1,
    hint: "Ribs stand on top of the plate at the left and right end (0 = no ribs)" },
  { group: "Ribs", key: "rib_thickness", label: "Rib thickness", value: 3, min: 1, max: 15, step: 0.5 },
  { group: "Clip", key: "clip_count", label: "Seat positions", value: 0, min: 0, max: 12, step: 1,
    hint: "On the 40 mm pitch; 0 = as many as fit between the ribs" },
  { group: "Clip", key: "clip_shift", label: "Shift sideways", value: 0, min: -200, max: 200, step: 20 },
  { group: "Clip", key: "clip_skip", label: "Printed seats", type: "seats", value: 0, min: 0, max: 4095, step: 1 },
  { group: "Clip", key: "clip_height", label: "Height above plate", value: 15, min: 14.7, max: 60, step: 0.5,
    hint: "Seat center; min = seat radius + clearance" },
  { group: "Clip", key: "clearance", label: "Clearance", value: 0.5, min: 0.2, max: 2, step: 0.1 },
];

export const HOLDER_DEFAULTS = Object.fromEntries(HOLDER_PARAMS.map((p) => [p.key, p.value]));

/** "name:d:D:n;…" → [{ name, d, D, n }] (invalid entries are dropped). */
export function parseObjects(s) {
  return String(s ?? "").split(";").map((e) => e.split(":")).filter((f) => f.length === 4).map(([name, d, D, n]) => ({
    name: name.trim(), d: Number(d), D: Number(D), n: Math.round(Number(n)),
  })).filter((o) => o.d > 0 && o.D > 0 && o.n >= 0 && o.n <= 100);
}

export function formatObjects(list) {
  return list.map((o) => `${String(o.name).replace(/[:;]/g, " ")}:${o.d}:${o.D}:${o.n}`).join(";");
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
 * Compact: the narrowest of (a) greedy packing, biggest first, each object at
 * the left-most free spot touching the walls or placed objects, (b) straight
 * and staggered rows by the largest head, (c) grids sorted by size that fit.
 */
function layoutCompact(objs, gap, yb, ymax) {
  if (!objs.length) return { pts: [], tooDeep: false };
  const order = objs.map((_, i) => i).sort((a, b) => objs[b].D - objs[a].D);
  const placed = [];
  let tooDeep = false;
  const E = 1e-6;
  for (const i of order) {
    const o = objs[i], r = o.D / 2, ylo = yb + r, xl = r;
    let yhi = ymax - r;
    if (yhi < ylo) { yhi = ylo; tooDeep = true; }
    const cand = [[xl, ylo], [xl, yhi]];
    placed.forEach((p, a) => {
      const s = p.D / 2 + r + gap;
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
    });
    let best = null;
    for (const [x, y] of cand) {
      if (x < xl - E || y < ylo - E || y > yhi + E) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.D / 2 + r + gap - E)) continue;
      if (!best || x < best[0] - E || (Math.abs(x - best[0]) <= E && y < best[1])) best = [x, y];
    }
    placed.push({ ...o, x: best[0], y: best[1] });
  }
  let bestPts = placed, bestW = span(placed);
  const sorted = order.map((i) => objs[i]);
  const Dm = sorted[0].D, p = Dm + gap;
  for (const v of [p, p * Math.sqrt(3) / 2]) {
    const k = Math.max(1, Math.floor((ymax - yb - Dm) / v + E) + 1);
    const slots = [];
    for (let i = 0; slots.length < objs.length * 2 + 4; i++) {
      for (let r = 0; r < k; r++) slots.push([i * p + (v < p && r % 2 ? p / 2 : 0), yb + Dm / 2 + r * v]);
    }
    slots.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const pts = sorted.map((o, n) => ({ ...o, x: slots[n][0], y: slots[n][1] }));
    if (span(pts) < bestW - 0.01) { bestW = span(pts); bestPts = pts; }
  }
  for (let cols = 1; cols <= objs.length; cols++) {
    const pts = layoutGrid(sorted, cols, gap, yb);
    if (Math.max(...pts.map((q) => q.y + q.D / 2)) > ymax + E) continue;
    if (span(pts) < bestW - 0.01) { bestW = span(pts); bestPts = pts; }
  }
  return { pts: bestPts, tooDeep };
}

/**
 * Everything that follows from the parameters without CAD: object positions,
 * plate size, clip seat positions and warnings. The plate is centered on x = 0.
 */
export function holderLayout(P) {
  const warnings = [];
  const yb = TCLIP_FRONT + P.clearance; // thick ends stay in front of the T-clip handle
  const objs = objectList(P);
  if (!objs.length) warnings.push("no objects");
  for (const o of objs) {
    if (o.d + P.hole_clearance >= o.D) warnings.push(`${o.label}: head Ø must be larger than shaft Ø + clearance`);
  }
  const ribT = P.rib_height > 0 ? P.rib_thickness : 0;
  let pts;
  if (isGrid(P)) {
    pts = layoutGrid(objs, P.cols, P.gap, yb);
  } else {
    const r = layoutCompact(objs, P.gap, yb, P.max_depth - P.edge);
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
  pts = pts.map((p) => ({ ...p, x: p.x - cx }));

  // clip seats on the 40 mm pitch; by default as many as fit between the ribs
  const inner = width - 2 * (ribT + P.clearance);
  const auto = Math.max(1, Math.floor((inner - 2 * CLIP_R) / 40) + 1);
  const n = P.clip_count > 0 ? Math.round(P.clip_count) : auto;
  const zc = P.thickness + Math.max(P.clip_height, CLIP_R + P.clearance);
  const seats = Array.from({ length: n }, (_, i) => ({
    x: (i - (n - 1) / 2) * 40 + P.clip_shift,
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
  const pod = Math.min(P.pod_depth, Math.max(P.thickness - 1.2, 0));
  if (pod < P.pod_depth) warnings.push("pod depth limited to thickness − 1.2");
  return { pts, width, depth, seats, zc, pod, ribT, warnings };
}

/** Clip seats that get printed, as [x, y, z] like clipPositions() of the box. */
export function holderClipPositions(P) {
  const L = holderLayout(P);
  return L.seats.filter((s) => s.printed).map((s) => [s.x, 0, L.zc]);
}

/** Build the plate. Returns { holder, shell, warnings, layout }. */
export function buildHolder(rc, P, seat) {
  const L = holderLayout(P);
  const warnings = [...L.warnings];
  const { width: w, depth: d, pts, zc, pod, ribT } = L;
  const T = P.thickness;

  const rf = Math.min(P.corner_radius, w / 2 - 0.01, d - 0.01);
  let sk = rc.drawRectangle(w, d).translate(0, d / 2);
  if (rf > 0) {
    sk = sk.fillet(rf, (c) => c.inList([[-w / 2, d], [w / 2, d]]));
  }
  let body = sk.sketchOnPlane("XY").extrude(T);

  // ribs on top at both ends: triangle, highest at the board
  if (ribT > 0 && P.rib_height > 0) {
    const len = Math.max(d - P.edge, 5);
    for (const x of [-w / 2, w / 2 - ribT]) {
      const rib = rc.draw([0, T - 0.5]).lineTo([0, T + P.rib_height]).lineTo([len, T]).lineTo([len, T - 0.5]).close()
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

  // holes and pods
  for (const p of pts) {
    body = body.cut(rc.makeCylinder((p.d + P.hole_clearance) / 2, T + 2, [p.x, p.y, -1], [0, 0, 1]));
    if (pod > 0) {
      body = body.cut(rc.makeCylinder((p.D + P.hole_clearance) / 2, pod + 1, [p.x, p.y, T - pod], [0, 0, 1]));
    }
  }

  const shell = body.clone();

  // clip seats on a tab above the back edge
  for (const s of L.seats.filter((q) => q.printed)) {
    const tab = rc.makeBox([s.x - CLIP_R, 0, T - 1], [s.x + CLIP_R, CLIP_T, zc])
      .cut(rc.makeCylinder(CLIP_R, CLIP_T + 2, [s.x, -1, zc], [0, 1, 0]));
    body = body.fuse(tab).fuse(orient(seat).translate(s.x, 0, zc));
  }
  return { holder: body, shell, warnings, layout: L };
}
