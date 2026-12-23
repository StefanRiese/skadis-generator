// Web worker: runs OpenCascade (WASM) so the page stays responsive.
import opencascade from "replicad-opencascadejs";
import wasmUrl from "replicad-opencascadejs/wasm?url";
import * as rc from "replicad";
import { serveWorker } from "3d-generator/worker";
import seatUrl from "../parts/clip-seat.step?url";
import tclipUrl from "../parts/t-clip.step?url";
import { buildBox, placedTclips, tclipPrintPose, orient, clipPositions, fuseSeatParts } from "./model.js";
import { buildHolder, holderClipPositions } from "./holder.js";
import { buildHookRail, hookClipPositions } from "./hooks.js";
import { buildRack, rackClipPositions } from "./rack.js";
import { build3MF } from "./threemf.js";

const MESH = { tolerance: 0.05, angularTolerance: 0.2 }; // preview
const FINE = { tolerance: 0.01, angularTolerance: 0.1 }; // downloads

// parts other than the box: each builder returns { [key]: shape, shell, seats, warnings, layout }
const PLATES = {
  holder: { build: buildHolder, clips: holderClipPositions, name: "holder", key: "holder" },
  hooks: { build: buildHookRail, clips: hookClipPositions, name: "hook rail", key: "rail" },
  rack: { build: buildRack, clips: rackClipPositions, name: "plier rack", key: "rack" },
};

let seat, tclip, last; // last = { kind, P, shell, seats, tclips, part }
let seatMesh; // preview mesh of one clip seat at the origin, copied to every seat position

const ready = (async () => {
  const OC = await opencascade({ locateFile: () => wasmUrl });
  rc.setOC(OC);
  const load = async (url) => rc.importSTEP(await (await fetch(url)).blob());
  [seat, tclip] = await Promise.all([load(seatUrl), load(tclipUrl)]);
})();

const meshOf = (shape, opts = MESH) => {
  const m = shape.mesh(opts);
  return { vertices: m.vertices, triangles: m.triangles, normals: m.normals };
};

async function build(kind, P) {
  const t0 = performance.now();
  // the clip seats are not joined to the part for the preview (that boolean
  // with the imported seat is slow); the downloads join them once (fullPart)
  let box, warnings, tclips, layout, clips, seats;
  const plate = PLATES[kind];
  if (plate) {
    const r = plate.build(rc, P, seat, { fuseSeats: false });
    ({ warnings, seats } = r);
    box = r[plate.key];
    layout = { seats: r.layout.seats.length, width: r.layout.width, depth: r.layout.depth,
      height: r.layout.height, hooks: r.layout.hooks?.length, slots: r.layout.slots?.length };
    clips = plate.clips(P);
    tclips = clips.map(([x, y, z]) =>
      orient(tclip).rotate(90, [0, 0, 0], [0, 1, 0]).translate(x, y, z));
  } else {
    ({ box, warnings, seats } = buildBox(rc, P, seat, { fuseSeats: false }));
    tclips = placedTclips(P, tclip);
    clips = clipPositions(P);
  }
  last = { kind, P, shell: box, seats, tclips, part: null };
  seatMesh ??= meshOf(orient(seat));
  return {
    box: [meshOf(box), ...seats.tabs.map((t) => meshOf(t)), ...seats.places.map(([x, z]) => moved(seatMesh, x, z))],
    tclips: tclips.map((c) => meshOf(c)),
    warnings,
    layout,
    clips,
    ms: performance.now() - t0,
  };
}

/** Copy of a mesh moved by (x, 0, z). */
function moved(m, x, z) {
  const v = Float32Array.from(m.vertices);
  for (let i = 0; i < v.length; i += 3) { v[i] += x; v[i + 2] += z; }
  return { ...m, vertices: v };
}

/** The part with its clip seats joined, built on the first download. */
function fullPart() {
  last.part ??= fuseSeatParts(rc, last.shell, last.seats, seat);
  return last.part;
}

function exportFile(kind) {
  if (!last) throw new Error("nothing built yet");
  const { tclips } = last;
  const box = fullPart();
  const part = PLATES[last.kind]?.name ?? "box";
  switch (kind) {
    case "plate-3mf": {
      const [[, ymin], [xmax]] = box.boundingBox.bounds;
      const parts = [{ name: `Skadis ${part}`, ...meshOf(box, FINE) }];
      tclips.forEach((_, i) => parts.push({
        name: `T-clip ${i + 1}`, ...meshOf(tclipPrintPose(tclip, xmax + 8, ymin + i * 12), FINE),
      }));
      return new Blob([build3MF(parts)], { type: "model/3mf" });
    }
    case "box-step":
      return box.blobSTEP();
    case "box-stl":
      return box.blobSTL({ ...FINE, binary: true });
    case "tclip-stl":
      return tclipPrintPose(tclip, 0).blobSTL({ ...FINE, binary: true });
    case "assembly-step":
      return rc.exportSTEP([
        { shape: box.clone(), name: part.replace(" ", "_"), color: "#d9661a" },
        ...tclips.map((c, i) => ({ shape: c.clone(), name: `tclip_${i + 1}`, color: "#cccccc" })),
      ]);
    default:
      throw new Error(`unknown export ${kind}`);
  }
}

serveWorker({
  build: ({ kind, params }) => build(kind, params),
  export: ({ kind }) => exportFile(kind),
  // both in one call, for the board designer
  plate: async ({ kind, params }) => { await build(kind, params); return exportFile("plate-3mf"); },
}, ready);
