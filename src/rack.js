// Parametric plier rack for SKÅDIS (replicad / OpenCascade).
//
// A flat plate with slots that are open at the front, like a comb: pliers,
// wrenches or scissors slide in from the front, the narrow part hangs through
// the slot and the wide part (handles, wrench head) rests on top. Same frame,
// ribs, back wall and clip seats as the tool holder; plate bottom at z = 0.

import { CLIP_R, TCLIP_FRONT, clipParams, booleanAll, fuseSeatParts } from "./model.js";
import { RIB_PARAMS, parseObjects, plateSeats, addRibs, addBackWall, plateSeatParts } from "./holder.js";

const SIZES = [{ v: 1, label: "Same size" }, { v: 0, label: "Individual" }];
const isSame = (P) => !!P.same;
export const MIN_TOOTH = 5; // least width of the plate between two slots

export const RACK_PARAMS = [
  { group: "Tools", main: true, key: "same", label: "Sizes", type: "choice", options: SIZES, value: 1,
    hint: "The slot takes the part that hangs down; the tool width is the wide part that rests on top and sets the spacing" },
  { group: "Tools", main: true, key: "count", label: "Number of tools", value: 3, min: 1, max: 30, step: 1, when: isSame },
  { group: "Tools", main: true, key: "slot", label: "Slot width", value: 22, min: 2, max: 100, step: 0.5, when: isSame },
  { group: "Tools", main: true, key: "head", label: "Tool width", value: 45, min: 3, max: 200, step: 0.5, when: isSame },
  { group: "Tools", main: true, key: "tools", label: "Tool list", type: "list", when: (P) => !isSame(P),
    value: "Pliers:24:50:2;Side cutter:20:45:1;Scissors:16:60:1", itemLabel: "tool",
    columns: [
      { f: "name", label: "Name", type: "text" },
      { f: "d", label: "Slot", min: 2, max: 100, step: 0.5 },
      { f: "D", label: "Width", min: 3, max: 200, step: 0.5 },
      { f: "n", label: "Qty", min: 0, max: 30, step: 1 },
    ],
    newItem: { name: "Tool", d: 20, D: 45, n: 1 },
    hint: "Placed from left to right, seen from the front" },
  { group: "Tools", main: true, key: "slot_length", label: "Slot depth", value: 30, min: 5, max: 150, step: 1,
    hint: "How far the tools slide in from the front edge" },
  { group: "Plate", key: "thickness", label: "Thickness", value: 5, min: 2, max: 40, step: 0.5 },
  { group: "Plate", key: "back_gap", label: "Behind the slots", value: 5, min: 0, max: 60, step: 0.5,
    hint: "Room between the T-clips and the end of the slots, for the thick part of the tools" },
  { group: "Plate", key: "corner_radius", label: "Corner radius", value: 3, min: 0, max: 20, step: 0.5,
    hint: "Front corners, also at the slot openings" },
  { group: "Plate", key: "lip", label: "Front lip", value: 4, min: 0, max: 30, step: 0.5,
    hint: "Raised front edge that keeps the tools from sliding out (0 = none)" },
  { group: "Plate", key: "lip_thickness", label: "Lip thickness", value: 3, min: 1, max: 20, step: 0.5, when: (P) => P.lip > 0 },
  { group: "Plate", key: "gap", label: "Gap between tools", value: 2, min: 0, max: 50, step: 0.5 },
  { group: "Plate", key: "edge", label: "Edge margin", value: 3, min: 0, max: 30, step: 0.5 },
  ...RIB_PARAMS,
  ...clipParams("plate"),
];

export const RACK_DEFAULTS = Object.fromEntries(RACK_PARAMS.map((p) => [p.key, p.value]));

/** One entry per tool, left to right seen from the front: { s, w, label } (slot and tool width). */
export function toolList(P) {
  if (isSame(P)) {
    return Array.from({ length: Math.max(1, Math.round(P.count)) }, (_, i) => ({ s: P.slot, w: P.head, label: String(i + 1) }));
  }
  return parseObjects(P.tools).flatMap((o) => Array.from({ length: o.n }, () => ({ s: o.d, w: o.D, label: o.name })));
}

/**
 * Everything that follows from the parameters without CAD: slot positions,
 * plate size, clip seats and warnings. The plate is centered on x = 0.
 */
export function rackLayout(P) {
  const warnings = [];
  const tools = toolList(P);
  if (!tools.length) warnings.push("no tools");
  for (const o of tools) if (o.w <= o.s) warnings.push(`${o.label}: tool width must be larger than the slot`);
  const ribT = P.rib_height > 0 ? P.rib_thickness : 0;

  // slot centers from left to right; the plate between two slots keeps MIN_TOOTH
  let x = 0, raised = false;
  const xs = tools.map((o, i) => {
    if (i > 0) {
      const q = tools[i - 1];
      const want = (q.w + o.w) / 2 + P.gap, least = (q.s + o.s) / 2 + MIN_TOOTH;
      if (want < least - 1e-6) raised = true;
      x += Math.max(want, least);
    }
    return x;
  });
  if (raised) warnings.push(`tools moved apart to keep ${MIN_TOOTH} mm between the slots`);
  // ends: the tool plus the margin in front of the rib, and enough plate beside the slot
  const end = (o) => Math.max(o.w / 2 + P.edge + ribT, o.s / 2 + Math.max(MIN_TOOTH, ribT + 1));
  let x0 = 0, x1 = 0;
  if (tools.length) {
    x0 = Math.min(...tools.map((o, i) => xs[i] - end(o)));
    x1 = Math.max(...tools.map((o, i) => xs[i] + end(o)));
  }
  const width = Math.max(x1 - x0, 2 * CLIP_R + 2 * ribT);
  const cx = (x0 + x1) / 2;
  // seen from the front +X is on the left: the first tool gets the largest X
  const slots = tools.map((o, i) => ({ ...o, x: cx - xs[i] }));

  // the slots end in a half circle, which must fit in their depth
  const need = Math.max(0, ...tools.map((o) => o.s / 2 + 1));
  const length = Math.max(P.slot_length, need);
  if (length > P.slot_length) warnings.push(`slot depth raised to ${length.toFixed(1)} for the round slot end`);
  const y0 = TCLIP_FRONT + P.clearance + P.back_gap; // end of the slots, in front of the T-clip handle
  const depth = y0 + length;

  // narrowest piece of plate at the front edge limits the corner radius
  const sorted = [...slots].sort((a, b) => a.x - b.x);
  const edges = [-width / 2, ...sorted.flatMap((o) => [o.x - o.s / 2, o.x + o.s / 2]), width / 2];
  const teeth = [];
  for (let i = 0; i < edges.length; i += 2) teeth.push(edges[i + 1] - edges[i]);
  const rf = Math.max(0, Math.min(P.corner_radius, Math.min(...teeth) / 2 - 0.1, ...slots.map((o) => length - o.s / 2 - 0.1)));

  const { seats, zc } = plateSeats(P, width, ribT, warnings);
  return { slots, teeth, width, depth, y0, length, rf, ribT, seats, zc, warnings };
}

/** Clip seats that get printed, as [x, y, z] like clipPositions() of the box. */
export function rackClipPositions(P) {
  const L = rackLayout(P);
  return L.seats.filter((s) => s.printed).map((s) => [s.x, 0, L.zc]);
}

/** Build the rack. Returns { rack, shell, warnings, layout }. */
export function buildRack(rc, P, seat, { fuseSeats = true } = {}) {
  const L = rackLayout(P);
  const { width: w, depth: d, slots, y0, rf } = L;
  const T = P.thickness;

  // outline seen from above: the plate minus the slots, front corners rounded
  let face = rc.drawRectangle(w, d).translate(0, d / 2);
  for (const o of slots) {
    const yc = y0 + o.s / 2;
    face = face.cut(rc.drawRectangle(o.s, d + 1 - yc).translate(o.x, (yc + d + 1) / 2).fuse(rc.drawCircle(o.s / 2).translate(o.x, yc)));
  }
  if (rf > 0.05) {
    const front = [[-w / 2, d], [w / 2, d], ...slots.flatMap((o) => [[o.x - o.s / 2, d], [o.x + o.s / 2, d]])];
    face = face.fillet(rf, (c) => c.inList(front));
  }
  let body = face.clone().sketchOnPlane("XY").extrude(T);

  body = addRibs(rc, body, P, L, rf);

  // front lip: the front strip of the same outline, built up on the plate
  if (P.lip > 0) {
    const lt = Math.min(P.lip_thickness, L.length);
    const strip = rc.makeBox([-w / 2 - 1, d - lt, T - 0.5], [w / 2 + 1, d + 1, T + P.lip]);
    body = booleanAll(rc, body, [face.sketchOnPlane("XY").extrude(T + P.lip).intersect(strip)]);
  }
  body = addBackWall(rc, body, P, L);

  const shell = body.clone();
  const seats = plateSeatParts(rc, P, L);
  if (fuseSeats) body = fuseSeatParts(rc, body, seats, seat);
  return { rack: body, shell, seats, warnings: [...new Set(L.warnings)], layout: L };
}
