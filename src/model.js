// Parametric Skadis box model (replicad / OpenCascade).
//
// Coordinate system: X = width, Y = depth (0 = Skadis board, +Y = front),
// Z = up. Units: mm. The clip seat and T-clip STEP files are used unchanged;
// both come in the same frame (disc in XZ, flat seat face at y=0, body at
// y=-5.4..0) and are turned 180° about Z so the board side stays at y=0.

export const CLIP_R = 14.142135623731; // outer radius of the clip seat
export const CLIP_T = 5.4; // thickness of the clip seat
export const TCLIP_FRONT = 8.9; // how far the inserted T-clip handle reaches to the front

export const PARAMS = [
  { group: "Size", main: true, key: "width", label: "Width", value: 60, min: 30, max: 300, step: 1 },
  { group: "Size", main: true, key: "depth", label: "Depth", value: 40, min: 15, max: 300, step: 1 },
  { group: "Size", main: true, key: "height", label: "Height", value: 30, min: 8, max: 300, step: 1,
    hint: "Inside dimensions of the open space" },
  { group: "Box", key: "wall", label: "Wall", value: 2, min: 0.8, max: 10, step: 0.1 },
  { group: "Box", key: "back_wall", label: "Back wall", value: 2, min: 0.8, max: 10, step: 0.1 },
  { group: "Box", key: "floor", label: "Floor", value: 2, min: 0.6, max: 10, step: 0.1 },
  { group: "Box", key: "corner_radius", label: "Corner radius", value: 6, min: 0.5, max: 30, step: 0.5 },
  { group: "Box", key: "bottom_fillet", label: "Bottom rounding", value: 1, min: 0, max: 5, step: 0.1 },
  { group: "Options", main: true, key: "slot", label: "Front slot", type: "checkbox", value: 1, min: 0, max: 1, step: 1 },
  { group: "Front slot", key: "slot_width", label: "Width", value: 30, min: 1, max: 280, step: 1 },
  { group: "Front slot", key: "slot_depth", label: "Depth from rim", value: 30, min: 0, max: 290, step: 1 },
  { group: "Front slot", key: "slot_offset_x", label: "Offset X", value: 0, min: -150, max: 150, step: 1 },
  { group: "Front slot", key: "slot_radius", label: "Bottom radius", value: 5, min: 0.5, max: 50, step: 0.5 },
  { group: "Front slot", key: "slot_top_radius", label: "Top rounding", value: 3, min: 0, max: 10, step: 0.5 },
  { group: "Clip", key: "clip_count", label: "Clip seats", value: 1, min: 1, max: 6, step: 1 },
  { group: "Clip", key: "clip_spacing", label: "Spacing", value: 40, min: 40, max: 200, step: 40,
    hint: "Skadis hole pitch is 40 mm" },
  { group: "Clip", key: "clip_height", label: "Height above rim", value: 15, min: 14.7, max: 60, step: 0.5,
    hint: "Seat center; min = seat radius + clearance" },
  { group: "Clip", key: "pad_fillet", label: "Pad corner rounding", value: 3, min: 0, max: 7, step: 0.5 },
  { group: "Clip", key: "clearance", label: "Clearance", value: 0.5, min: 0.2, max: 2, step: 0.1 },
];

export const DEFAULTS = Object.fromEntries(PARAMS.map((p) => [p.key, p.value]));

/**
 * The size parameters are the inside (open) dimensions. The geometry below
 * works with the outer box size, so convert once at each entry point.
 */
export function toOuter(P) {
  return { ...P,
    width: P.width + 2 * P.wall,
    depth: P.depth + P.back_wall + P.wall,
    height: P.height + P.floor };
}

export function boxOffset(P) {
  // Outer back face of the box: the inner back face sits in front of the
  // T-clip handle + clearance.
  return Math.max(TCLIP_FRONT + P.clearance - P.back_wall, 0);
}

export function clipPositions(P) {
  const n = Math.max(Math.round(P.clip_count), 0);
  const zc = P.height + Math.max(P.clip_height, CLIP_R + P.clearance);
  return Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * P.clip_spacing, 0, zc]);
}

/** Turn an imported clip part (seat or T-clip) into box orientation. */
export function orient(part) {
  return part.clone().rotate(180, [0, 0, 0], [0, 0, 1]);
}

function cavity(rc, P, top) {
  const { width: w, depth: d, wall: t, floor: fl, corner_radius: r, back_wall: bw } = P;
  const y0 = boxOffset(P);
  return rc
    .drawRoundedRectangle(w - 2 * t, d - bw - t, Math.max(Math.min(r - t, (w - 2 * t) / 2 - 0.01), 0.5))
    .translate(0, y0 + (bw + d - t) / 2)
    .sketchOnPlane("XY", fl)
    .extrude(top - fl);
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
 * Build the box. `seat` and `tclip` are the imported STEP shapes (original
 * frame). `params` uses inside dimensions. Returns { box, shell, tclips, warnings }.
 */
export function buildBox(rc, params, seat) {
  const P = toOuter(params);
  const warnings = [];
  const { width: w, depth: d, height: h, wall: t, floor: fl, corner_radius: r } = P;
  const y0 = boxOffset(P);
  const clips = clipPositions(P);

  // --- outer footprint: box + pad behind each clip seat (same width as the
  // seat) + concave rounding between them. Joined in 2D, so the bottom edge
  // gets one continuous fillet.
  let outline = rc.drawRoundedRectangle(w, d, Math.min(r, w / 2 - 0.01, d / 2 - 0.01)).translate(0, y0 + d / 2);
  if (y0 > 0) {
    for (const [x] of clips) {
      outline = outline.fuse(rc.drawRectangle(2 * CLIP_R, y0 + 1).translate(x, (y0 + 1) / 2));
    }
    const rf = Math.min(P.pad_fillet, y0 - 0.01);
    if (rf > 0) {
      const corners = clips.flatMap(([x]) => [[x - CLIP_R, y0], [x + CLIP_R, y0]]);
      outline = tryOp(warnings, "pad corner rounding",
        () => outline.fillet(rf, (c) => c.inList(corners)),
        outline);
    }
  }
  let body = outline.sketchOnPlane("XY").extrude(h);
  if (P.bottom_fillet > 0) {
    body = tryOp(warnings, "bottom rounding",
      () => body.fillet(P.bottom_fillet, (e) => e.inPlane("XY", 0)), body);
  }

  // --- interior
  let cav = cavity(rc, P, h + 1);
  cav = tryOp(warnings, "floor rounding",
    () => cav.fillet(Math.min(1, Math.max(r - t, 0.5)), (e) => e.inPlane("XY", fl)), cav);
  body = body.cut(cav);

  // --- front slot (U shape, open at the top)
  const sw = P.slot_width, sd = P.slot_depth;
  if (P.slot && sw > 0 && sd > 0) {
    const sx = P.slot_offset_x, yf = y0 + d;
    const sr = Math.max(Math.min(P.slot_radius, sw / 2 - 0.01, sd - 0.01), 0.1);
    const y1 = yf - t - 1, y2 = yf + 1;
    let slot = rc.makeBox([sx - sw / 2, y1, h - sd + sr], [sx + sw / 2, y2, h + 5])
      .fuse(rc.makeBox([sx - sw / 2 + sr, y1, h - sd], [sx + sw / 2 - sr, y2, h + 5]))
      .fuse(rc.makeCylinder(sr, y2 - y1, [sx - sw / 2 + sr, y1, h - sd + sr], [0, 1, 0]))
      .fuse(rc.makeCylinder(sr, y2 - y1, [sx + sw / 2 - sr, y1, h - sd + sr], [0, 1, 0]));
    body = body.cut(slot);
    if (P.slot_top_radius > 0) {
      body = tryOp(warnings, "slot top rounding",
        () => body.fillet(P.slot_top_radius, (e) =>
          e.inDirection("Y").inBox([sx - sw / 2 - 0.1, yf - t - 0.1, h - 0.1], [sx + sw / 2 + 0.1, yf + 0.1, h + 0.1])),
        body);
    }
  }

  const shell = body.clone();

  // --- clip seats on a tab above the pad
  for (const [x, , zc] of clips) {
    const tab = rc.makeBox([x - CLIP_R, 0, h - 1], [x + CLIP_R, CLIP_T, zc])
      .cut(rc.makeCylinder(CLIP_R, CLIP_T + 2, [x, -1, zc], [0, 1, 0]));
    body = body.fuse(tab).fuse(orient(seat).translate(x, 0, zc));
  }
  return { box: body, shell, warnings };
}

/** T-clips placed in their seats, turned 90° into the locked (horizontal) position. */
export function placedTclips(params, tclip) {
  return clipPositions(toOuter(params)).map(([x, y, z]) => orient(tclip).rotate(90, [0, 0, 0], [0, 1, 0]).translate(x, y, z));
}

/** T-clip lying on its broad side, min corner at (x0, y0, 0). */
export function tclipPrintPose(tclip, x0, y0 = 0) {
  const c = orient(tclip).rotate(90, [0, 0, 0], [0, 1, 0]);
  const [[xmin, ymin, zmin]] = c.boundingBox.bounds;
  return c.translate(x0 - xmin, y0 - ymin, -zmin);
}

/** Minimum gaps of seat + T-clip (inserted and locked) to the box and the space above the interior. */
export function clearanceReport(rc, params, shell, seat, tclip) {
  const P = toOuter(params);
  const up = cavity(rc, P, P.height + 100);
  const rows = [];
  clipPositions(P).forEach(([x, y, z], i) => {
    for (const [pose, ang] of [["inserted", 0], ["locked", 90]]) {
      const c = orient(tclip).rotate(ang, [0, 0, 0], [0, 1, 0]).translate(x, y, z);
      rows.push({ part: `T-clip ${i + 1} ${pose}`,
        box: rc.measureDistanceBetween(shell, c), space: rc.measureDistanceBetween(up, c) });
    }
    const s = orient(seat).translate(x, y, z);
    rows.push({ part: `Clip seat ${i + 1}`,
      box: rc.measureDistanceBetween(shell, s), space: rc.measureDistanceBetween(up, s) });
  });
  return rows;
}
