// Parametric hook rail for SKÅDIS (replicad / OpenCascade).
//
// A flat rail against the board with a row of hooks for tools with a string
// or loop: each hook is an arm straight out to the front with a raised tip.
// Same frame as the box: X = width, Y = depth (0 = Skadis board, +Y =
// front), Z = up. The arms sit flush with the bottom of the rail (z = 0), so
// the part prints as it hangs: arms on the bed, tips growing up.

import { CLIP_R, CLIP_T, clipParams, booleanAll, fuseSeatParts } from "./model.js";

const SIZES = [{ v: 1, label: "Same size" }, { v: 0, label: "Individual" }];
const isSame = (P) => !!P.same;
const S = Math.SQRT1_2;

// Same structure as box and tool holder: what is held first, then (under
// More settings) the shape, the body and the clip seats.
export const HOOK_PARAMS = [
  { group: "Hooks", main: true, key: "same", label: "Sizes", type: "choice", options: SIZES, value: 1 },
  { group: "Hooks", main: true, key: "count", label: "Number of hooks", value: 5, min: 1, max: 30, step: 1, when: isSame },
  { group: "Hooks", main: true, key: "length", label: "Length", value: 35, min: 10, max: 150, step: 1, when: isSame,
    hint: "How far the hook sticks out in front of the rail" },
  { group: "Hooks", main: true, key: "tip", label: "Tip height", value: 10, min: 0, max: 60, step: 0.5, when: isSame,
    hint: "Raised end above the arm, keeps the loop on (0 = none)" },
  { group: "Hooks", main: true, key: "hooks", label: "Hook list", type: "list", when: (P) => !isSame(P),
    value: "Lanyard:35:10:3;Tape measure:25:8:1;Scissors:45:12:1", itemLabel: "hook",
    columns: [
      { f: "name", label: "Name", type: "text" },
      { f: "l", label: "Length", min: 10, max: 150, step: 1 },
      { f: "t", label: "Tip", min: 0, max: 60, step: 0.5 },
      { f: "n", label: "Qty", min: 0, max: 30, step: 1 },
    ],
    newItem: { name: "Hook", l: 35, t: 10, n: 1 },
    hint: "Placed from left to right, seen from the front" },
  { group: "Hooks", main: true, key: "spacing", label: "Spacing", value: 25, min: 6, max: 200, step: 1,
    hint: "Center to center" },
  { group: "Hook shape", key: "hook_width", label: "Hook width", value: 8, min: 3, max: 40, step: 0.5 },
  { group: "Hook shape", key: "arm", label: "Arm thickness", value: 6, min: 2, max: 30, step: 0.5 },
  { group: "Hook shape", key: "tip_thickness", label: "Tip thickness", value: 5, min: 2, max: 30, step: 0.5 },
  { group: "Hook shape", key: "edge_fillet", label: "Edge rounding", value: 1, min: 0, max: 10, step: 0.5,
    hint: "Vertical edges of the arm end and the tip; 0 = sharp" },
  { group: "Hook shape", key: "top_fillet", label: "Top fillet", value: 4, min: 0, max: 20, step: 0.5,
    hint: "Between the arm and the rail" },
  { group: "Hook shape", key: "side_fillet", label: "Side fillets", value: 4, min: 0, max: 20, step: 0.5,
    hint: "Both sides of the arm where it meets the rail; 0 = none" },
  { group: "Rail", key: "height", label: "Height", value: 40, min: 10, max: 200, step: 1,
    hint: "Raised automatically when the clip seats need more. The rail is as thick as the clip seats (5.4)" },
  { group: "Rail", key: "corner_radius", label: "Corner radius", value: 3, min: 0, max: 20, step: 0.5 },
  { group: "Rail", key: "edge", label: "Edge margin", value: 3, min: 0, max: 50, step: 0.5,
    hint: "From the outer hooks (with their side fillets) to the ends of the rail" },
  { group: "Rail", key: "width", label: "Width", value: 0, min: 0, max: 600, step: 1,
    hint: "0 = just wide enough for the hooks" },
  ...clipParams("hook arms"),
];

export const HOOK_DEFAULTS = Object.fromEntries(HOOK_PARAMS.map((p) => [p.key, p.value]));

/** "name:length:tip:n;…" → [{ name, l, t, n }] (invalid entries are dropped). */
export function parseHooks(s) {
  return String(s ?? "").split(";").map((e) => e.split(":")).filter((f) => f.length === 4).map(([name, l, t, n]) => ({
    name: name.trim(), l: Number(l), t: Number(t), n: Math.round(Number(n)),
  })).filter((h) => h.l > 0 && h.t >= 0 && h.n >= 0 && h.n <= 100);
}

/** One entry per hook, left to right seen from the front: { l, t, label }. */
export function hookList(P) {
  if (isSame(P)) {
    return Array.from({ length: Math.max(1, Math.round(P.count)) }, (_, i) => ({ l: P.length, t: P.tip, label: String(i + 1) }));
  }
  return parseHooks(P.hooks).flatMap((h) => Array.from({ length: h.n }, () => ({ l: h.l, t: h.t, label: h.name })));
}

/**
 * Everything that follows from the parameters without CAD: hook positions,
 * rail size, clip seats and warnings. The rail is centered on x = 0.
 */
export function hookLayout(P) {
  const warnings = [];
  const hooks = hookList(P);
  if (!hooks.length) warnings.push("no hooks");
  const n = Math.max(hooks.length, 1);
  const hw = P.hook_width;
  const side = Math.min(P.side_fillet, ...hooks.map((h) => Math.max(h.l - Math.min(P.tip_thickness, h.l / 2) - 1, 0)));
  if (P.spacing < hw + 2) warnings.push("spacing is smaller than hook width + 2");
  // hooks with their side fillets plus the edge margin; at least one clip seat wide
  const need = Math.max((n - 1) * P.spacing + hw + 2 * (side + P.edge), 2 * CLIP_R + 2);
  let width = P.width > 0 ? P.width : need;
  if (width < need) {
    warnings.push("rail width raised to fit the hooks");
    width = need;
  }
  // seen from the front +X is on the left: the first hook gets the largest X
  const placed = hooks.map((h, i) => ({ ...h, x: ((n - 1) / 2 - i) * P.spacing }));
  for (const h of placed) {
    if (h.l > 8 * P.arm) warnings.push(`hook ${h.label} is long for its arm thickness`);
  }
  const topFillet = Math.min(P.top_fillet, ...hooks.map((h) => Math.max(h.l - Math.min(P.tip_thickness, h.l / 2) - 2, 0)));
  // seat center above the arms and their top fillet, out of the T-clip's way
  const zc = P.arm + topFillet + Math.max(P.clip_height, CLIP_R + P.clearance);
  const height = Math.max(P.height, zc + CLIP_R);
  const ns = Math.max(1, Math.floor((width - 2 * CLIP_R) / P.clip_spacing) + 1);
  const count = P.clip_count > 0 ? Math.round(P.clip_count) : ns;
  const seats = Array.from({ length: count }, (_, i) => ({
    x: ((count - 1) / 2 - i) * P.clip_spacing - P.clip_shift,
    printed: !((P.clip_skip >> i) & 1),
  }));
  if (!seats.some((s) => s.printed)) warnings.push("no clip seat is printed");
  seats.forEach((s, i) => {
    if (s.printed && Math.abs(s.x) + CLIP_R > width / 2 + 0.01) warnings.push(`clip seat ${i + 1} sticks out past the rail`);
  });
  const depth = CLIP_T + Math.max(...placed.map((h) => h.l), 0);
  return { hooks: placed, width, height, depth, zc, seats, side, topFillet, warnings };
}

/** Clip seats that get printed, as [x, y, z] like clipPositions() of the box. */
export function hookClipPositions(P) {
  const L = hookLayout(P);
  return L.seats.filter((s) => s.printed).map((s) => [s.x, 0, L.zc]);
}

/** Side profile of one hook in the YZ plane (u = Y, v = Z), from inside the rail to the tip. */
function hookProfile(rc, P, h, topFillet) {
  const T = CLIP_T, a = P.arm;
  const ye = T + h.l;
  const tt = Math.min(P.tip_thickness, h.l / 2);
  const top = a + h.t;
  const rt = tt / 2;
  const ri = h.t > 0 ? Math.max(Math.min(1.5, h.t - rt - 0.5), 0) : 0; // inside corner of the tip
  const f = Math.max(Math.min(topFillet, h.l - tt - ri - 0.5), 0);
  let pen = rc.draw([T - 0.5, 0]).lineTo([ye, 0]);
  if (h.t > 0) {
    if (h.t - rt > ri + 0.01) {
      pen = pen.lineTo([ye, top - rt]).threePointsArcTo([ye - tt, top - rt], [ye - rt, top]);
    } else {
      pen = pen.lineTo([ye, top]).lineTo([ye - tt, top]);
    }
    pen = ri > 0
      ? pen.lineTo([ye - tt, a + ri]).threePointsArcTo([ye - tt - ri, a], [ye - tt - ri + ri * S, a + ri - ri * S])
      : pen.lineTo([ye - tt, a]);
  } else {
    pen = pen.lineTo([ye, a]);
  }
  pen = f > 0
    ? pen.lineTo([T + f, a]).threePointsArcTo([T, a + f], [T + f - f * S, a + f - f * S]).lineTo([T - 0.5, a + f])
    : pen.lineTo([T - 0.5, a]);
  return pen.close();
}

/** One hook at x = 0 with its rounded edges and side fillets. */
function buildHook(rc, P, h, L, side) {
  const T = CLIP_T, hw = P.hook_width;
  let hook = hookProfile(rc, P, h, L.topFillet).sketchOnPlane("YZ", -hw / 2).extrude(hw);
  // round the vertical edges: the front corners of arm and tip (outline
  // seen from above) and the back corners of the tip; the rail end stays square
  const tt = Math.min(P.tip_thickness, h.l / 2);
  const re = Math.min(P.edge_fillet, hw / 2 - 0.1, tt / 2 - 0.1);
  if (re > 0) {
    const ye = T + h.l, y0 = T - 1, top = P.arm + h.t + 1;
    const outline = rc.drawRectangle(hw, ye - y0).translate(0, (y0 + ye) / 2)
      .fillet(re, (c) => c.inList([[-hw / 2, ye], [hw / 2, ye]]));
    hook = hook.intersect(outline.sketchOnPlane("XY", -1).extrude(top + 1));
    if (h.t > 0) {
      hook = booleanAll(rc, hook, [-1, 1].map((dir) => {
        const xe = dir * hw / 2, xi = xe - dir * re;
        return rc.makeBox([Math.min(xe, xi), ye - tt - 0.01, P.arm], [Math.max(xe, xi), ye - tt + re, top])
          .cut(rc.makeCylinder(re, top - P.arm + 2, [xi, ye - tt + re, P.arm - 1], [0, 0, 1]));
      }), "cut");
    }
  }
  const s = Math.min(side, Math.max(h.l - tt - 1, 0));
  if (s > 0) {
    hook = booleanAll(rc, hook, [-1, 1].map((dir) => {
      const xe = dir * hw / 2, xo = xe + dir * s;
      return rc.makeBox([Math.min(xe, xo), T - 0.5, 0], [Math.max(xe, xo), T + s, P.arm])
        .cut(rc.makeCylinder(s, P.arm + 2, [xo, T + s, -1], [0, 0, 1]));
    }));
  }
  return hook;
}

/** Build the hook rail. Returns { rail, shell, warnings, layout }. */
export function buildHookRail(rc, P, seat, { fuseSeats = true } = {}) {
  const L = hookLayout(P);
  const warnings = [...L.warnings];
  const { width: w, height: H, zc, side } = L;
  const T = CLIP_T, hw = P.hook_width;

  // rail against the board, corners rounded as seen from the front
  const r = Math.min(P.corner_radius, w / 2 - 0.01, H / 2 - 0.01);
  let face = rc.drawRectangle(w, H).translate(0, H / 2);
  if (r > 0) face = face.fillet(r);
  let body = face.sketchOnPlane("XZ").extrude(T);
  {
    const [[, ya], [, yb]] = body.boundingBox.bounds;
    body = body.translate(0, -Math.min(ya, yb), 0);
  }
  const printed = L.seats.filter((q) => q.printed);
  // opening where a clip seat is printed (the seat fills it)
  body = booleanAll(rc, body, printed.map((s) => rc.makeCylinder(CLIP_R, T + 2, [s.x, -1, zc], [0, 1, 0])), "cut");

  // every different hook is built once at x = 0, then copied into place
  const made = new Map();
  const hooks = L.hooks.map((h) => {
    const key = `${h.l}:${h.t}`;
    if (!made.has(key)) made.set(key, buildHook(rc, P, h, L, side));
    return made.get(key).clone().translate(h.x, 0, 0);
  });
  body = booleanAll(rc, body, hooks);

  const shell = body.clone();

  // clip seats in the rail
  const seats = {
    // no tabs: the rail is as thick as a seat, so the rail around the opening is the tab
    tabs: [],
    places: printed.map((s) => [s.x, zc]),
  };
  if (fuseSeats) body = fuseSeatParts(rc, body, seats, seat);
  return { rail: body, shell, seats, warnings: [...new Set(warnings)], layout: L };
}
