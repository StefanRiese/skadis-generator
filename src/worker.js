// Web worker: runs OpenCascade (WASM) so the page stays responsive.
import opencascade from "replicad-opencascadejs";
import wasmUrl from "replicad-opencascadejs/wasm?url";
import * as rc from "replicad";
import seatUrl from "../parts/clip-seat.step?url";
import tclipUrl from "../parts/t-clip.step?url";
import { buildBox, placedTclips, tclipPrintPose, orient } from "./model.js";
import { buildHolder, holderClipPositions } from "./holder.js";
import { build3MF } from "./threemf.js";
import { estimatePrint } from "./printtime.js";

const MESH = { tolerance: 0.05, angularTolerance: 0.2 }; // preview
const FINE = { tolerance: 0.01, angularTolerance: 0.1 }; // downloads

let seat, tclip, last; // last = { kind, P, box, tclips }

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
  let box, warnings, tclips, objects, layout;
  if (kind === "holder") {
    const r = buildHolder(rc, P, seat);
    ({ warnings } = r);
    box = r.holder;
    objects = r.layout.pts.length;
    layout = { seats: r.layout.seats.length, width: r.layout.width, depth: r.layout.depth };
    tclips = holderClipPositions(P).map(([x, y, z]) =>
      orient(tclip).rotate(90, [0, 0, 0], [0, 1, 0]).translate(x, y, z));
  } else {
    ({ box, warnings } = buildBox(rc, P, seat));
    tclips = placedTclips(P, tclip);
  }
  last = { kind, P, box, tclips };
  const [[x0, y0, z0], [x1, y1, z1]] = box.boundingBox.bounds;
  const volume = rc.measureVolume(box);
  // the print plate: the part as modeled plus the T-clips lying flat
  const clip = { volume: rc.measureVolume(tclip), area: rc.measureArea(tclip) };
  const print = estimatePrint([{ volume, area: rc.measureArea(box) }, ...tclips.map(() => clip)], z1 - z0);
  return {
    box: meshOf(box),
    tclips: tclips.map((c) => meshOf(c)),
    warnings,
    objects,
    layout,
    size: [x1 - x0, y1 - y0, z1 - z0],
    volume,
    print,
    ms: performance.now() - t0,
  };
}

function exportFile(kind) {
  if (!last) throw new Error("nothing built yet");
  const { box, tclips } = last;
  const part = last.kind === "holder" ? "holder" : "box";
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
        { shape: box.clone(), name: part, color: "#d9661a" },
        ...tclips.map((c, i) => ({ shape: c.clone(), name: `tclip_${i + 1}`, color: "#cccccc" })),
      ]);
    default:
      throw new Error(`unknown export ${kind}`);
  }
}

self.onmessage = async ({ data }) => {
  const { id, type } = data;
  try {
    await ready;
    if (type === "build") {
      self.postMessage({ id, ok: true, result: await build(data.kind, data.params) });
    } else if (type === "export") {
      self.postMessage({ id, ok: true, result: exportFile(data.kind) });
    }
  } catch (e) {
    self.postMessage({ id, ok: false, error: String(e?.message ?? e) });
  }
};
