// Parametric Skadis box model (replicad / OpenCascade).
//
// Coordinate system: X = width, Y = depth (0 = Skadis board, +Y = front),
// Z = up. Units: mm. The clip seat and T-clip STEP files are used unchanged;
// both come in the same frame (disc in XZ, flat seat face at y=0, body at
// y=-5.4..0) and are turned 180° about Z so the board side stays at y=0.

export const CLIP_R = 14.142135623731; // outer radius of the clip seat
export const CLIP_T = 5.4; // thickness of the clip seat
export const TCLIP_FRONT = 8.9; // how far the inserted T-clip handle reaches to the front
// play between the T-clip handle and the front face of its own clip seat (by the
// seat's design); a wall flush with the seat front may come this close to the handle
export const TCLIP_PLAY = 0.35;

const sameSize = (P) => !!P.box_same;
export const isRound = (P) => !!P.shape;
const SIZES = [{ v: 1, label: "Same size" }, { v: 0, label: "Individual" }];
const SHAPES = [{ v: 0, label: "Rectangular" }, { v: 1, label: "Round" }];

// Same structure as the tool holder (holder.js): what is held, how it is
// laid out, then (under More settings) the body and the clip seats.
export const PARAMS = [
  { group: "Boxes", main: true, key: "shape", label: "Shape", type: "choice", options: SHAPES, value: 0,
    hint: "Round: round front, flat back against the board" },
  { group: "Boxes", main: true, key: "box_same", label: "Sizes", type: "choice", options: SIZES, value: 1,
    hint: "Boxes sit side by side and are joined into one part" },
  { group: "Boxes", main: true, key: "box_count", label: "Number of boxes", value: 1, min: 1, max: 10, step: 1, when: sameSize },
  { group: "Boxes", main: true, key: "width", label: "Width", value: 60, min: 10, max: 300, step: 1,
    when: (P) => sameSize(P) && !isRound(P) },
  { group: "Boxes", main: true, key: "depth", label: "Depth", value: 40, min: 10, max: 300, step: 1,
    when: (P) => sameSize(P) && !isRound(P) },
  { group: "Boxes", main: true, key: "diameter", label: "Diameter", value: 50, min: 10, max: 300, step: 1,
    when: (P) => sameSize(P) && isRound(P) },
  { group: "Boxes", main: true, key: "height", label: "Height", value: 30, min: 8, max: 300, step: 1, when: sameSize,
    hint: "Inside dimensions of each box" },
  { group: "Boxes", main: true, key: "boxes", label: "Box list", type: "list", when: (P) => !sameSize(P),
    value: "60:40:30;30:40:30", itemLabel: "box",
    columns: [
      { f: "w", label: (P) => (isRound(P) ? "Diameter" : "Width"), min: 10, max: 300, step: 1 },
      { f: "d", label: "Depth", min: 10, max: 300, step: 1, when: (P) => !isRound(P) },
      { f: "h", label: "Height", min: 8, max: 300, step: 1 },
    ],
    newItem: { w: 40, d: 40, h: 30 },
    hint: "Inside dimensions, from left to right seen from the front" },
  { group: "Options", main: true, key: "slot", label: "Front slot", type: "checkbox", value: 1, min: 0, max: 1, step: 1 },
  { group: "Options", main: true, key: "front_drop", label: "Front lower by", value: 0, min: 0, max: 290, step: 1,
    hint: "The rim slopes down to a lower front, like a storage bin; 0 = level" },
  { group: "Compartments", main: true, key: "div_x", label: "Across", value: 1, min: 1, max: 12, step: 1,
    hint: "Compartments side by side in each box; 1 = no divider" },
  { group: "Compartments", main: true, key: "div_y", label: "Front to back", value: 1, min: 1, max: 12, step: 1,
    hint: "Compartments one behind the other in each box; 1 = no divider" },
  { group: "Walls", key: "wall", label: "Wall", value: 2, min: 0.8, max: 10, step: 0.1 },
  { group: "Walls", key: "back_wall", label: "Back wall", value: 2, min: 0.8, max: 10, step: 0.1 },
  { group: "Walls", key: "floor", label: "Floor", value: 2, min: 0, max: 10, step: 0.1,
    hint: "0 = no floor, open at the bottom" },
  { group: "Walls", key: "floor_hole", label: "Floor hole Ø", value: 0, min: 0, max: 200, step: 1, when: (P) => P.floor > 0,
    hint: "Round hole in the center of each floor; 0 = none" },
  { group: "Walls", key: "corner_radius", label: "Corner radius", value: 6, min: 0.5, max: 30, step: 0.5,
    hint: "Round boxes: the two outer back corners" },
  { group: "Walls", key: "bottom_fillet", label: "Bottom rounding", value: 1, min: 0, max: 5, step: 0.1 },
  { group: "Walls", key: "pad_fillet", label: "Pad rounding", value: 3, min: 0, max: 7, step: 0.5,
    hint: "Inner corner between a box and the pad behind it" },
  { group: "Walls", key: "slope_start", label: "Slope starts at (%)", value: 0, min: 0, max: 90, step: 5,
    when: (P) => P.front_drop > 0,
    hint: "Share of the depth, from the back, where the rim stays level before it slopes down" },
  { group: "Dividers", key: "div_thickness", label: "Thickness", value: 1.2, min: 0.8, max: 10, step: 0.1,
    when: (P) => P.div_x > 1 || P.div_y > 1 },
  { group: "Dividers", key: "div_drop", label: "Below rim", value: 0, min: 0, max: 290, step: 1,
    when: (P) => P.div_x > 1 || P.div_y > 1, hint: "How much lower than the rim the dividers end (they follow a sloped rim); 0 = up to the rim" },
  { group: "Front slot", enabled: (P) => P.slot, key: "slot_width", label: "Width", value: 30, min: 1, max: 280, step: 1 },
  { group: "Front slot", enabled: (P) => P.slot, key: "slot_depth", label: "Depth from rim", value: 20, min: 0, max: 290, step: 1 },
  { group: "Front slot", enabled: (P) => P.slot, key: "slot_offset_x", label: "Shift sideways", value: 0, min: -150, max: 150, step: 1,
    hint: "Positive = to the right, seen from the front" },
  { group: "Front slot", enabled: (P) => P.slot, key: "slot_radius", label: "Bottom radius", value: 5, min: 0.5, max: 50, step: 0.5 },
  { group: "Front slot", enabled: (P) => P.slot, key: "slot_top_radius", label: "Top rounding", value: 3, min: 0, max: 10, step: 0.5 },
  ...clipParams("rim"),
];

/** Clip seat parameters, the same for the box and the tool holder. */
export function clipParams(top) {
  return [
    { group: "Clip seats", key: "clip_count", label: "Seat positions", value: 0, min: 0, max: 12, step: 1,
      hint: "0 = as many as fit" },
    { group: "Clip seats", key: "clip_spacing", label: "Spacing", value: 40, min: 40, max: 200, step: 40,
      hint: "Skadis hole pitch is 40 mm" },
    { group: "Clip seats", key: "clip_shift", label: "Shift sideways", value: 0, min: -200, max: 200, step: 20,
      hint: "Positive = to the right, seen from the front" },
    { group: "Clip seats", key: "clip_skip", label: "Printed seats", type: "seats", value: 0, min: 0, max: 4095, step: 1 },
    { group: "Clip seats", key: "clip_height", label: "Seat height", value: 15, min: 14.7, max: 60, step: 0.5,
      hint: `Seat center above the ${top}; min = seat radius + clearance` },
    { group: "Clip seats", key: "clearance", label: "Clearance", value: 0.5, min: 0.2, max: 2, step: 0.1 },
  ];
}

export const DEFAULTS = Object.fromEntries(PARAMS.map((p) => [p.key, p.value]));

/** "w:d:h;…" → [{ w, d, h }] (invalid entries are dropped). */
export function parseBoxes(s) {
  return String(s ?? "").split(";").map((e) => e.split(":").map(Number))
    .filter((f) => f.length === 3 && f.every((v) => v > 0)).map(([w, d, h]) => ({ w, d, h }));
}

/** Inside sizes of all boxes, in order from left to right seen from the front. */
export function boxSizes(P) {
  const round = isRound(P);
  const one = round ? { w: P.diameter, d: P.diameter, h: P.height } : { w: P.width, d: P.depth, h: P.height };
  if (P.box_same ?? 1) {
    const n = Math.max(1, Math.round(P.box_count ?? 1));
    return Array.from({ length: n }, () => ({ ...one }));
  }
  // round: the width is the inside diameter, the depth follows from it
  const list = parseBoxes(P.boxes).map((b) => (round ? { ...b, d: b.w } : b));
  return list.length ? list : [one];
}

export function boxOffset(P) {
  // Outer back face of the box: the inner back face sits in front of the
  // T-clip handle + clearance.
  return Math.max(TCLIP_FRONT + P.clearance - P.back_wall, 0);
}

/**
 * Outer extent of every box in the row, centered on x = 0. Neighbours share
 * one wall. Seen from the front +X is on the left, so the first box gets the
 * largest X. Each box: { x0, x1, depth, height, inner } (outer sizes).
 */
export function boxRow(P) {
  const t = P.wall;
  const sizes = boxSizes(P);
  const width = sizes.reduce((a, b) => a + b.w, 0) + (sizes.length + 1) * t;
  let x = width / 2;
  const boxes = sizes.map((b) => {
    const box = { x0: x - b.w - 2 * t, x1: x, depth: b.d + P.back_wall + t, height: b.h + P.floor, inner: b };
    x -= b.w + t;
    return box;
  });
  return { boxes, width };
}

/**
 * Every clip seat position: { x, z, printed }. Numbered from left to right
 * seen from the front (+X is left); each seat sits above the tallest box
 * under it. A position whose bit is set in clip_skip gets no seat.
 */
export function seatPositions(P) {
  const { boxes, width } = boxRow(P);
  const auto = Math.max(1, Math.floor((width - 2 * CLIP_R) / P.clip_spacing) + 1);
  const n = P.clip_count > 0 ? Math.round(P.clip_count) : auto;
  const lift = Math.max(P.clip_height, CLIP_R + P.clearance);
  const top = Math.max(...boxes.map((b) => b.height));
  return Array.from({ length: n }, (_, i) => {
    const x = ((n - 1) / 2 - i) * P.clip_spacing - (P.clip_shift ?? 0);
    const under = boxes.filter((b) => x + CLIP_R > b.x0 && x - CLIP_R < b.x1).map((b) => b.height);
    return { x, z: (under.length ? Math.max(...under) : top) + lift, printed: !(((P.clip_skip ?? 0) >> i) & 1) };
  });
}

/** Centers [x, 0, z] of the clip seats that get printed. */
export function clipPositions(P) {
  return seatPositions(P).filter((s) => s.printed).map((s) => [s.x, 0, s.z]);
}

/**
 * One boolean of `body` with all `tools` at once ("fuse" or "cut"). Much
 * faster than fusing or cutting them one by one, because the growing body
 * is intersected only once.
 */
export function booleanAll(rc, body, tools, op = "fuse") {
  if (!tools.length) return body;
  if (tools.length === 1) return op === "fuse" ? body.fuse(tools[0]) : body.cut(tools[0]);
  const oc = rc.getOC();
  const args = new oc.NCollection_List_TopoDS_Shape();
  const list = new oc.NCollection_List_TopoDS_Shape();
  const b = op === "fuse" ? new oc.BRepAlgoAPI_Fuse() : new oc.BRepAlgoAPI_Cut();
  try {
    args.Append(body.wrapped);
    for (const t of tools) list.Append(t.wrapped);
    b.SetArguments(args);
    b.SetTools(list);
    b.Build();
    if (b.HasErrors()) throw new Error(`${op} of ${tools.length} shapes failed`);
    b.SimplifyResult(true, true, 0.001);
    return rc.cast(b.Shape());
  } finally {
    b.delete();
    args.delete();
    list.delete();
  }
}

/**
 * Join the clip seat tabs and the imported clip seats to the part. Builders
 * can leave this out (fuseSeats: false) so the preview draws them as
 * separate pieces; the downloads then call this once.
 */
export function fuseSeatParts(rc, body, { tabs, places }, seat) {
  return booleanAll(rc, body, [...tabs, ...places.map(([x, z]) => orient(seat).translate(x, 0, z))]);
}

/** Turn an imported clip part (seat or T-clip) into box orientation. */
export function orient(part) {
  return part.clone().rotate(180, [0, 0, 0], [0, 0, 1]);
}

/** Round box: center and inside radius of the circle; the back half is square. */
function roundGeom(P, b) {
  const ri = b.inner.w / 2;
  return { cx: (b.x0 + b.x1) / 2, cy: boxOffset(P) + P.back_wall + ri, ri, ro: ri + P.wall };
}

// floor thickness 0: the interior starts below the part, so the bottom is open
const floorZ = (P) => (P.floor > 0 ? P.floor : -1);

/** Interior of one box, from the floor up to `top` (without a floor: through the bottom). */
function cavity(rc, P, b, top, bottom = floorZ(P)) {
  const t = P.wall, r = P.corner_radius;
  const y0 = boxOffset(P);
  const w = b.x1 - b.x0 - 2 * t;
  if (isRound(P)) {
    const { cx, cy, ri } = roundGeom(P, b);
    return rc.drawCircle(ri).translate(cx, cy).sketchOnPlane("XY", bottom).extrude(top - bottom);
  }
  return rc
    .drawRoundedRectangle(w, b.depth - P.back_wall - t, Math.max(Math.min(r - t, w / 2 - 0.01), 0.5))
    .translate((b.x0 + b.x1) / 2, y0 + (P.back_wall + b.depth - t) / 2)
    .sketchOnPlane("XY", bottom)
    .extrude(top - bottom);
}

const MIN_FRONT = 5; // lowest front wall above the floor

/** Height of the front rim of one box (lower than b.height with front_drop). */
export function frontHeight(P, b) {
  const least = Math.min(P.floor + MIN_FRONT, b.height);
  return Math.max(b.height - (P.front_drop ?? 0), least);
}

/**
 * Where the front slot of a box is cut: { off, sw, sd, sr, rt, y1, yTop }.
 * sideways offset, width, depth from the front rim, bottom and top radius
 * (rt: round boxes only), and where the cutter and its flare start in Y.
 */
function slotGeom(P, b) {
  const h = frontHeight(P, b), r = P.corner_radius, t = P.wall;
  const round = isRound(P);
  // keep the slot within the flat part of the front wall, or on a round
  // box within the front part of the circle
  const off = round ? Math.min(Math.abs(P.slot_offset_x), b.inner.w * 0.25) * Math.sign(P.slot_offset_x) : P.slot_offset_x;
  const sw = round
    ? Math.min(P.slot_width, 2 * (0.35 * b.inner.w - Math.abs(off)))
    : Math.min(P.slot_width, b.inner.w - 2 * Math.max(r - t, 0.5) - 2);
  const sd = Math.min(P.slot_depth, h);
  const sr = Math.max(Math.min(P.slot_radius, sw / 2 - 0.01, sd - 0.01), 0.1);
  let y1 = boxOffset(P) + b.depth - t - 1, yTop = y1, rt = 0;
  if (round) {
    // start just inside the curved wall at the outermost slot edge; the
    // top rounding is part of the cutter (rounding the edges of the curved
    // rim with a fillet fails in OpenCascade)
    const { cy, ri } = roundGeom(P, b);
    const inside = (e) => cy + Math.sqrt(Math.max(ri * ri - e * e, 0)) - 1;
    rt = Math.min(P.slot_top_radius, sd - sr, ri - 0.5 - Math.abs(off) - sw / 2);
    y1 = inside(Math.abs(off) + sw / 2);
    yTop = inside(Math.abs(off) + sw / 2 + Math.max(rt, 0));
  }
  return { off, sw, sd, sr, rt, y1, yTop };
}

/**
 * Cutter that slopes the top of one box (or its dividers, which end `below`
 * the rim) down to the lower front, or null when the rim is level. The rim
 * is flat again across the front wall and around the front slot.
 */
function slopeCutter(rc, P, b, below = 0) {
  const top = b.height - below;
  const low = Math.max(frontHeight(P, b) - below, Math.min(P.floor + 1, top));
  if (top - low < 0.01) return null;
  const ya = boxOffset(P) + P.back_wall, yf = boxOffset(P) + b.depth;
  let ye = yf - P.wall;
  const s = P.slot && P.slot_width > 0 && P.slot_depth > 0 ? slotGeom(P, b) : null;
  if (s && s.sw >= 2) {
    if (isRound(P)) {
      ye = Math.min(ye, s.yTop);
    } else {
      // the top rounding of the slot may reach into a rounded front corner,
      // where the inside of the wall curves back: keep the rim flat there too
      const ri = Math.max(Math.min(P.corner_radius - P.wall, b.inner.w / 2 - 0.01), 0.5);
      const into = Math.abs(s.off) + s.sw / 2 + P.slot_top_radius - (b.inner.w / 2 - ri);
      if (into > 0) ye -= ri - Math.sqrt(Math.max(ri * ri - into * into, 0)) + 0.5;
    }
  }
  const ys = ya + (ye - ya) * (P.slope_start ?? 0) / 100;
  return rc.draw([ys, top]).lineTo([ye, low]).lineTo([yf + 1, low]).lineTo([yf + 1, top + 1]).lineTo([ys, top + 1]).close()
    .sketchOnPlane("YZ", b.x0 - 1).extrude(b.x1 - b.x0 + 2);
}

/**
 * Divider walls of one box (or null): evenly spaced, div_x - 1 running front
 * to back and div_y - 1 running across, from the bottom (through a floor
 * hole) up to div_drop below the rim, trimmed to the inside of the box.
 */
function dividers(rc, P, b) {
  const nx = Math.max(1, Math.round(P.div_x ?? 1)), ny = Math.max(1, Math.round(P.div_y ?? 1));
  if (nx < 2 && ny < 2) return null;
  const dt = P.div_thickness, t = P.wall;
  const top = Math.max(b.height - P.div_drop, P.floor + 1);
  const xa = b.x0 + t, xb = b.x1 - t; // inside, +X is left
  const ya = boxOffset(P) + P.back_wall, yb = ya + b.inner.d;
  const walls = [];
  for (let k = 1; k < nx; k++) {
    // +X is left: the first compartment from the left has the largest X
    const x = xb - k * (xb - xa) / nx;
    walls.push(rc.makeBox([x - dt / 2, ya - 1, 0], [x + dt / 2, yb + 1, top]));
  }
  for (let k = 1; k < ny; k++) {
    const y = ya + k * (yb - ya) / ny;
    walls.push(rc.makeBox([xa - 1, y - dt / 2, 0], [xb + 1, y + dt / 2, top]));
  }
  // overlap the walls by a hair so they end inside them and join in one piece
  const divs = booleanAll(rc, walls[0], walls.slice(1)).intersect(cavity(rc, P, b, top, 0).clone());
  const slope = slopeCutter(rc, P, b, b.height - top);
  return slope ? divs.cut(slope) : divs;
}

function tryOp(warnings, label, fn, fallback) {
  try {
    return fn();
  } catch (e) {
    warnings.push(`${label} skipped`);
    return fallback;
  }
}

/**
 * Build the box (one or more boxes side by side, joined into one part).
 * `seat` is the imported clip seat STEP shape (original frame). `P` uses
 * inside dimensions. Returns { box, shell, warnings }.
 */
export function buildBox(rc, P, seat, { fuseSeats = true } = {}) {
  const warnings = [];
  const { wall: t, floor: fl, corner_radius: r } = P;
  const y0 = boxOffset(P);
  const { boxes } = boxRow(P);
  const clips = clipPositions(P);
  if (!clips.length) warnings.push("no clip seat is printed");
  const half = boxes[0].x1;
  clipPositions(P).forEach(([x]) => {
    if (Math.abs(x) + CLIP_R > half + 0.01) warnings.push("a clip seat sticks out past the boxes");
  });

  // --- one outer footprint per box: rounded where the corner is exposed
  // (no neighbour, or the neighbour is shallower or lower), the pad behind
  // each clip seat that overlaps the box, and the concave pad rounding.
  const solids = [];
  boxes.forEach((b, i) => {
    const left = boxes[i - 1], right = boxes[i + 1]; // left = larger X
    const w = b.x1 - b.x0, d = b.depth;
    const open = (n, front) => !n || n.height < b.height || (front && n.depth < d);
    const round = isRound(P);
    const corners = [];
    if (!round && open(left, true)) corners.push([b.x1, y0 + d]);
    if (!round && open(right, true)) corners.push([b.x0, y0 + d]);
    // round boxes: only the two outer back corners of the row
    if (round ? !left : open(left, false)) corners.push([b.x1, y0]);
    if (round ? !right : open(right, false)) corners.push([b.x0, y0]);
    const rr = Math.min(r, w / 2 - 0.01, (isRound(P) ? b.inner.w / 2 + P.back_wall : d / 2) - 0.01);
    // pads behind the clip seats; a pad that would end inside a rounded back
    // corner runs out to the side of the box instead, and that corner stays
    // square (a pad edge on the corner arc leaves slivers that break the bottom rounding)
    const pads = y0 > 0 ? clips.filter(([x]) => x + CLIP_R > b.x0 && x - CLIP_R < b.x1).map(([x]) => {
      let p0 = x - CLIP_R, p1 = x + CLIP_R;
      const drop = (cx) => { const k = corners.findIndex(([qx, qy]) => qx === cx && qy === y0); if (k >= 0) corners.splice(k, 1); };
      if (p1 <= b.x1 && b.x1 - p1 < rr + 0.5 && corners.some(([qx, qy]) => qx === b.x1 && qy === y0)) { p1 = b.x1; drop(b.x1); }
      if (p0 >= b.x0 && p0 - b.x0 < rr + 0.5 && corners.some(([qx, qy]) => qx === b.x0 && qy === y0)) { p0 = b.x0; drop(b.x0); }
      return [p0, p1];
    }) : [];
    let outline;
    if (round) {
      // round front, square back half that sits flat against the board
      const { cx, cy, ro } = roundGeom(P, b);
      outline = rc.drawRectangle(w, cy - y0).translate(cx, (y0 + cy) / 2).fuse(rc.drawCircle(ro).translate(cx, cy));
    } else {
      outline = rc.drawRectangle(w, d).translate((b.x0 + b.x1) / 2, y0 + d / 2);
    }
    if (corners.length) {
      outline = tryOp(warnings, "corner radius", () => outline.fillet(rr, (c) => c.inList(corners)), outline);
    }
    if (pads.length) {
      for (const [p0, p1] of pads) {
        outline = outline.fuse(rc.drawRectangle(p1 - p0, y0 + 1).translate((p0 + p1) / 2, (y0 + 1) / 2));
      }
      const rf = Math.min(P.pad_fillet, y0 - 0.01);
      const inner = pads.flatMap(([p0, p1]) => [[p0, y0], [p1, y0]])
        .filter(([x]) => x > b.x0 + 0.01 && x < b.x1 - 0.01);
      if (rf > 0 && inner.length) {
        outline = tryOp(warnings, "pad corner rounding", () => outline.fillet(rf, (c) => c.inList(inner)), outline);
      }
    }
    // sloped before the boxes are joined, so a shared wall keeps the higher side
    const solid = outline.sketchOnPlane("XY").extrude(b.height);
    const slope = slopeCutter(rc, P, b);
    solids.push(slope ? solid.cut(slope) : solid);
    if (P.front_drop > 0 && b.height - frontHeight(P, b) < P.front_drop) {
      warnings.push(`front kept at least ${MIN_FRONT} mm above the floor`);
    }
  });
  let body = booleanAll(rc, solids[0], solids.slice(1));
  if (P.bottom_fillet > 0) {
    body = tryOp(warnings, "bottom rounding",
      () => body.fillet(P.bottom_fillet, (e) => e.inPlane("XY", 0)), body);
  }

  // --- interiors
  // (boxes of the same size share one interior, built once and copied)
  const cavs = new Map();
  body = booleanAll(rc, body, boxes.map((b) => {
    const key = `${b.inner.w}:${b.inner.d}:${b.height}`;
    if (!cavs.has(key)) {
      let cav = cavity(rc, P, b, b.height + 1);
      if (fl > 0) {
        cav = tryOp(warnings, "floor rounding",
          () => cav.fillet(Math.min(1, Math.max(r - t, 0.5)), (e) => e.inPlane("XY", fl)), cav);
      }
      cavs.set(key, { cav, x: b.x0 });
    }
    const c = cavs.get(key);
    return c.cav.clone().translate(b.x0 - c.x, 0, 0);
  }), "cut");

  // --- round hole in the center of each floor, leaving at least a 2 mm rim
  if (P.floor_hole > 0 && fl > 0) {
    const holes = [];
    for (const b of boxes) {
      const { w, d } = b.inner;
      const dh = Math.min(P.floor_hole, w - 4, d - 4);
      if (dh < 1) { warnings.push("floor hole skipped where a box is too small"); continue; }
      const cx = (b.x0 + b.x1) / 2, cy = y0 + P.back_wall + d / 2;
      holes.push(rc.makeCylinder(dh / 2, fl + 2, [cx, cy, -1], [0, 0, 1]));
    }
    body = booleanAll(rc, body, holes, "cut");
  }

  // --- front slot in every box (U shape, open at the top)
  if (P.slot && P.slot_width > 0 && P.slot_depth > 0) {
    const slots = [], tops = [];
    for (const b of boxes) {
      const h = frontHeight(P, b), yf = y0 + b.depth;
      const round = isRound(P);
      const cx = (b.x0 + b.x1) / 2;
      const { off, sw, sr, rt, y1, yTop, ...g } = slotGeom(P, b);
      let sd = g.sd;
      if (sw < 2) { warnings.push("front slot skipped where a box is too narrow"); continue; }
      const sx = cx - off; // +X is left, seen from the front
      // no floor and the slot reaches the bottom: cut straight through, so the
      // rounded slot bottom leaves no thin pieces of wall standing at the edge
      if (fl <= 0 && P.slot_depth >= h) sd = h + sr + 1;
      const y2 = yf + 1;
      let slot = booleanAll(rc, rc.makeBox([sx - sw / 2, y1, h - sd + sr], [sx + sw / 2, y2, h + 5]), [
        rc.makeBox([sx - sw / 2 + sr, y1, h - sd], [sx + sw / 2 - sr, y2, h + 5]),
        rc.makeCylinder(sr, y2 - y1, [sx - sw / 2 + sr, y1, h - sd + sr], [0, 1, 0]),
        rc.makeCylinder(sr, y2 - y1, [sx + sw / 2 - sr, y1, h - sd + sr], [0, 1, 0]),
      ]);
      if (rt > 0.1) {
        // widen the top of the slot by a quarter round on each side
        const flare = rc.makeBox([sx - sw / 2 - rt, yTop, h - rt], [sx + sw / 2 + rt, y2, h + 5])
          .cut(rc.makeCylinder(rt, y2 - yTop + 2, [sx - sw / 2 - rt, yTop - 1, h - rt], [0, 1, 0]))
          .cut(rc.makeCylinder(rt, y2 - yTop + 2, [sx + sw / 2 + rt, yTop - 1, h - rt], [0, 1, 0]));
        slot = slot.fuse(flare);
      }
      slots.push(slot);
      if (!round && P.slot_top_radius > 0) {
        tops.push([[sx - sw / 2 - 0.1, yf - t - 0.1, h - 0.1], [sx + sw / 2 + 0.1, yf + 0.1, h + 0.1]]);
      }
    }
    body = booleanAll(rc, body, slots, "cut");
    // top rounding of all rectangular slots in one fillet; if that fails, one by one
    if (tops.length) {
      const edges = (box) => (e) => e.inDirection("Y").inBox(...box);
      try {
        body = body.fillet(P.slot_top_radius, (e) => e.either(tops.map(edges)));
      } catch {
        for (const box of tops) {
          body = tryOp(warnings, "slot top rounding", () => body.fillet(P.slot_top_radius, edges(box)), body);
        }
      }
    }
  }

  // --- dividers (after the slot and its rounding; they run up to the inside of
  // the front wall, also where the slot opens it, so compartments stay closed)
  {
    const made = new Map();
    const divs = [];
    for (const b of boxes) {
      const key = `${b.inner.w}:${b.inner.d}:${b.height}`;
      if (!made.has(key)) made.set(key, { d: tryOp(warnings, "dividers", () => dividers(rc, P, b), null), x: b.x0 });
      const m = made.get(key);
      if (m.d) divs.push(m.d.clone().translate(b.x0 - m.x, 0, 0));
    }
    if (divs.length) {
      body = booleanAll(rc, body, divs);
    }
  }

  const shell = body.clone();

  // --- clip seats on a tab above the pad
  const lift = Math.max(P.clip_height, CLIP_R + P.clearance);
  const tabs = clips.map(([x, , zc]) => rc.makeBox([x - CLIP_R, 0, zc - lift - 1], [x + CLIP_R, CLIP_T, zc])
    .cut(rc.makeCylinder(CLIP_R, CLIP_T + 2, [x, -1, zc], [0, 1, 0])));
  const seats = { tabs, places: clips.map(([x, , z]) => [x, z]) };
  if (fuseSeats) body = fuseSeatParts(rc, body, seats, seat);
  return { box: body, shell, seats, warnings: [...new Set(warnings)] };
}

/** T-clips placed in their seats, turned 90° into the locked (horizontal) position. */
export function placedTclips(P, tclip) {
  return clipPositions(P).map(([x, y, z]) => orient(tclip).rotate(90, [0, 0, 0], [0, 1, 0]).translate(x, y, z));
}

/** T-clip lying on its broad side, min corner at (x0, y0, 0). */
export function tclipPrintPose(tclip, x0, y0 = 0) {
  const c = orient(tclip).rotate(90, [0, 0, 0], [0, 1, 0]);
  const [[xmin, ymin, zmin]] = c.boundingBox.bounds;
  return c.translate(x0 - xmin, y0 - ymin, -zmin);
}

/**
 * Smallest distance between `shape` and `part`, measured only within `margin`
 * of the part (Infinity if nothing of the shape is that close). Cropping the
 * shape first makes this several times faster than measuring the whole part.
 */
export function gapBetween(rc, shape, part, margin = 3) {
  const [[x0, y0, z0], [x1, y1, z1]] = part.boundingBox.bounds;
  const near = shape.intersect(rc.makeBox([x0 - margin, y0 - margin, z0 - margin], [x1 + margin, y1 + margin, z1 + margin]));
  if (![...near.faces].length) return Infinity;
  return rc.measureDistanceBetween(near, part);
}

/** Minimum gaps of seat + T-clip (inserted and locked) to the box and the space above the interiors. */
export function clearanceReport(rc, P, shell, seat, tclip) {
  const { boxes } = boxRow(P);
  const up = boxes.map((b) => cavity(rc, P, b, b.height + 100)).reduce((a, c) => a.fuse(c));
  const rows = [];
  clipPositions(P).forEach(([x, y, z], i) => {
    for (const [pose, ang] of [["inserted", 0], ["locked", 90]]) {
      const c = orient(tclip).rotate(ang, [0, 0, 0], [0, 1, 0]).translate(x, y, z);
      rows.push({ part: `T-clip ${i + 1} ${pose}`,
        box: gapBetween(rc, shell, c), space: gapBetween(rc, up, c) });
    }
    const s = orient(seat).translate(x, y, z);
    rows.push({ part: `Clip seat ${i + 1}`,
      box: gapBetween(rc, shell, s), space: gapBetween(rc, up, s) });
  });
  return rows;
}
