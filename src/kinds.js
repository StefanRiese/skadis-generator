// What can be made, and how a design of one kind is written as text.
import { PARAMS, DEFAULTS, boxSizes } from "./model.js";
import { HOLDER_PARAMS, HOLDER_DEFAULTS, objectList } from "./holder.js";
import { HOOK_PARAMS, HOOK_DEFAULTS, hookList } from "./hooks.js";
import { RACK_PARAMS, RACK_DEFAULTS, toolList } from "./rack.js";
import { PRESETS } from "./presets.js";

export const KINDS = {
  box: { label: "Box", params: PARAMS, defaults: DEFAULTS, presets: PRESETS.box },
  holder: { label: "Tool holder", params: HOLDER_PARAMS, defaults: HOLDER_DEFAULTS, presets: PRESETS.holder },
  hooks: { label: "Hook rail", params: HOOK_PARAMS, defaults: HOOK_DEFAULTS, presets: PRESETS.hooks },
  rack: { label: "Plier rack", params: RACK_PARAMS, defaults: RACK_DEFAULTS, presets: PRESETS.rack },
};

/** The settings that differ from the defaults, like in the link of the generator. */
export function designQuery(kind, P) {
  const { params, defaults } = KINDS[kind];
  const q = new URLSearchParams();
  for (const { key } of params) if (P[key] !== undefined && P[key] !== defaults[key]) q.set(key, P[key]);
  return q.toString();
}

/** All settings of a design; unknown ones are dropped, numbers kept in their range. */
export function designParams(kind, query) {
  const { params, defaults } = KINDS[kind];
  const P = { ...defaults };
  for (const [key, v] of new URLSearchParams(query)) {
    const p = params.find((x) => x.key === key);
    if (!p) continue;
    if (p.type === "list") { P[key] = v; continue; }
    const n = Number(v);
    if (v === "" || !Number.isFinite(n)) continue;
    if (p.type === "choice") { if (p.options.some((o) => o.v === n)) P[key] = n; } else P[key] = Math.min(Math.max(n, p.min), p.max);
  }
  return P;
}

/** Short name of a design, from its main sizes. */
export function designName(kind, P) {
  if (kind === "holder") return `Tool holder for ${objectList(P).length}`;
  if (kind === "hooks") return `Hook rail, ${hookList(P).length} hooks`;
  if (kind === "rack") return `Plier rack for ${toolList(P).length}`;
  const sizes = boxSizes(P), b = sizes[0];
  if (sizes.length > 1) return `${sizes.length} boxes in a row`;
  return P.shape ? `Round box Ø${b.w} × ${b.h}` : `Box ${b.w} × ${b.d} × ${b.h}`;
}
