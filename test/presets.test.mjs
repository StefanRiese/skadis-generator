// Every preset may only set existing parameters, with values inside their ranges.
import { PARAMS } from "../src/model.js";
import { HOLDER_PARAMS } from "../src/holder.js";
import { HOOK_PARAMS } from "../src/hooks.js";
import { RACK_PARAMS } from "../src/rack.js";
import { PRESETS } from "../src/presets.js";

const KINDS = { box: PARAMS, holder: HOLDER_PARAMS, hooks: HOOK_PARAMS, rack: RACK_PARAMS };
let failed = false;
for (const [kind, list] of Object.entries(PRESETS)) {
  for (const { name, values } of list) {
    for (const [k, v] of Object.entries(values)) {
      const p = KINDS[kind].find((x) => x.key === k);
      const bad = !p ? "unknown parameter"
        : p.type === "list" ? (typeof v === "string" ? "" : "list must be a string")
        : p.type === "choice" ? (p.options.some((o) => o.v === v) ? "" : "not one of the options")
        : !(v >= p.min && v <= p.max) ? `outside ${p.min}..${p.max}` : "";
      if (bad) { console.log(`${kind} preset "${name}": ${k}=${v} ${bad}`); failed = true; }
    }
  }
}
if (failed) { console.error("FAILED"); process.exit(1); }
console.log(`OK, ${Object.values(PRESETS).flat().length} presets`);
