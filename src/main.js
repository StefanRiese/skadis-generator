import * as THREE from "three";
import { createGenerator, connectWorker, addAreas, addToggle, replaceMeshes, esc } from "3d-generator";
import { boxSizes, seatPositions } from "./model.js";
import { KINDS, designQuery, designName } from "./kinds.js";
import { sendDesign, readEdit, saveEdit } from "./boardstore.js";
import { BOARD as PEGBOARD, pegboardGeometry } from "./pegboard.js";
import { version } from "../package.json";

const call = connectWorker(new Worker(new URL("./worker.js", import.meta.url), { type: "module" }));

let lastLayout = null; // layout (holder, hook rail, rack) of the last build: { seats, width, depth, height, hooks }

// one toggle per clip seat position: printed or left out (bit set in clip_skip)
function seatsEditor(p, value, onChange, kind) {
  const hooks = {};
  const row = document.createElement("div");
  row.className = "row seats";
  let skip = value;
  const render = (n) => {
    row.innerHTML = `<label>${p.label}</label><div class="seg wrap">${Array.from({ length: n }, (_, i) =>
      `<button type="button" data-i="${i}" aria-pressed="${!((skip >> i) & 1)}" aria-label="Clip seat ${i + 1}">${i + 1}</button>`).join("")}</div>
      <div class="hint">Numbered from left to right, seen from the front. Click a position to leave its seat out${{ holder: "; the back wall stays closed there", hooks: "; it gets no tab", rack: "; the back wall stays closed there" }[kind] ?? ""}</div>`;
    row.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      skip ^= 1 << Number(b.dataset.i);
      render(n);
      onChange();
    }));
    hooks.after?.();
  };
  // seat positions follow from the layout, which the worker computes
  const context = (P) => render(kind === "box" ? seatPositions(P).length : lastLayout?.seats ?? Math.max(P.clip_count, 1));
  return { row, hooks, context, get: () => skip, set: (v) => { skip = v; } };
}

// ------------------------------------------------------------ 3D view
const boxMat = new THREE.MeshStandardMaterial({ color: 0xd9661a, roughness: 0.6, metalness: 0.0 });
const clipMat = new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.5 });
const modelGroup = new THREE.Group();
const clipGroup = new THREE.Group();

// SKÅDIS board behind the part: slot holes every 40 mm in a row, rows 20 mm
// apart and shifted by 20 mm. The hole grid is lined up with the first T-clip.
const BOARD = { ...PEGBOARD, margin: 50 };
const boardMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
const boardGroup = new THREE.Group();
boardGroup.visible = false;
let lastClips = [];

function updateBoard() {
  for (const c of boardGroup.children) c.geometry.dispose();
  boardGroup.clear();
  if (!modelGroup.children.length) return;
  const bb = new THREE.Box3().setFromObject(modelGroup);
  const [ax, , az] = lastClips[0] ?? [0, 0, bb.max.z];
  const { pitch, row, holeW, holeH, margin } = BOARD;
  // board edges halfway between hole columns / rows, covering the part plus a margin
  const snap = (v, a, step, dir) => a + (Math[dir](((v - a) / step) - 0.5) + 0.5) * step;
  const x0 = snap(bb.min.x - margin, ax, row, "floor"), x1 = snap(bb.max.x + margin, ax, row, "ceil");
  const z0 = snap(bb.min.z - margin, az, row, "floor"), z1 = snap(bb.max.z + margin, az, row, "ceil");
  const r = holeW / 2, holes = [];
  for (let k = Math.ceil((z0 - az) / row); az + k * row < z1; k++) {
    const z = az + k * row;
    if (z - holeH / 2 < z0 + 2 || z + holeH / 2 > z1 - 2) continue;
    const shift = ((k % 2) + 2) % 2 ? row : 0;
    for (let i = Math.ceil((x0 - ax - shift) / pitch); ax + shift + i * pitch < x1; i++) {
      const x = ax + shift + i * pitch;
      if (x - r < x0 + 2 || x + r > x1 - 2) continue;
      holes.push([x, z]);
    }
  }
  boardGroup.add(new THREE.Mesh(pegboardGeometry({ x0, x1, z0, z1 }, holes), boardMat));
}

// buttons that hand the design to the board designer (board.html)
function addBoardButtons(form) {
  const root = document.createElement("div");
  root.className = "actions";
  document.querySelector("#settings .actions").after(root);
  const button = (label, onClick) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", () => onClick(b));
    root.append(b);
  };
  const send = (extra) => {
    const P = form.params();
    return sendDesign({ kind: form.kind, q: designQuery(form.kind, P), name: designName(form.kind, P), ...extra });
  };
  const edit = readEdit(); // came here to change a part of the board
  if (edit) {
    button("Update on the board", (b) => {
      if (!send({ replace: edit.index })) { b.textContent = "No browser storage"; return; }
      saveEdit(null);
      location.href = "./board.html";
    });
    root.insertAdjacentHTML("beforebegin", `<p class="editing">Editing “${esc(edit.name)}” from your board.</p>`);
  }
  let timer;
  button(edit ? "Add as new part" : "Add to board", (b) => {
    const label = edit ? "Add as new part" : "Add to board";
    b.textContent = send() ? "Added" : "No browser storage";
    clearTimeout(timer);
    timer = setTimeout(() => (b.textContent = label), 1500);
  });
}

function setup({ page, form, viewer }) {
  addAreas(page.form, [{ label: "Single part", href: "./index.html" }, { label: "Board designer", href: "./board.html" }])(0);
  addBoardButtons(form);
  viewer.scene.add(modelGroup, clipGroup, boardGroup);
  viewer.onScheme((dark) => boardMat.color.set(dark ? 0x8c8c88 : 0xf4f3ef));
  addToggle(page.toggles, "Show T-clip", true, (on) => { clipGroup.visible = on; });
  addToggle(page.toggles, "Show board", false, (on) => {
    boardGroup.visible = on;
    viewer.floor.visible = !on; // the part hangs on the board, not on the floor
  });
}

async function build({ kind, P }) {
  const r = await call({ type: "build", kind, params: P });
  lastLayout = r.layout ?? null;
  replaceMeshes(modelGroup, r.box, boxMat);
  replaceMeshes(clipGroup, r.tclips, clipMat);
  lastClips = r.clips ?? [];
  updateBoard();
  return { model: modelGroup, warnings: r.warnings, message: `Built in ${(r.ms / 1000).toFixed(1)} s` };
}

// ------------------------------------------------------------ downloads
/** Size of the design for the file names. */
function sizeName(kind, P) {
  if (kind === "holder") return lastLayout ? `${Math.round(lastLayout.width)}x${Math.round(lastLayout.depth)}` : "holder";
  if (kind === "rack") return lastLayout ? `${lastLayout.slots}x_${Math.round(lastLayout.width)}x${Math.round(lastLayout.depth)}` : "rack";
  if (kind === "hooks") return `${lastLayout?.hooks ?? ""}hooks`;
  if (boxSizes(P).length > 1 || !P.box_same) return `${boxSizes(P).length}x`;
  return P.shape ? `d${P.diameter}x${P.height}` : `${P.width}x${P.depth}x${P.height}`;
}

// the buttons name the part being made
function exports({ kind, P }) {
  const part = { holder: "Holder", hooks: "Hook rail", rack: "Plier rack" }[kind] ?? "Box";
  const name = { holder: "holder", hooks: "hookrail", rack: "plierrack" }[kind] ?? (boxSizes(P).length > 1 || !P.box_same ? "boxes" : "box");
  const item = (what, label, file, primary = false) => ({
    label, primary, file: () => `skadis_${sizeName(kind, P)}_${file}`, make: () => call({ type: "export", kind: what }),
  });
  return [
    item("plate-3mf", `Print plate (.3mf) — ${part.toLowerCase()} + T-clip`, `${name}_plate.3mf`, true),
    item("box-step", `${part} (.step)`, `${name}.step`),
    item("box-stl", `${part} (.stl)`, `${name}.stl`),
    item("tclip-stl", "T-clip (.stl)", "tclip.stl"),
    item("assembly-step", "Assembly (.step)", "assembly.step"),
  ];
}

const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
createGenerator({
  page: {
    title: "Skadis Generator",
    sub: "Parts for the IKEA SKÅDIS pegboard, held by a twist T-clip. All values in mm.",
    repo: "skadis-generator",
    version,
    credits: `T-clip and seat: ${link("https://www.printables.com/model/256896-skadis-t-clip-system", "Skadis T-Clip System")}
      by ${link("https://www.printables.com/@LineArcLine", "Line Arc Line")},
      ${link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0")}`,
  },
  store: "skadis-generator",
  kinds: KINDS,
  types: { seats: seatsEditor },
  view: { front: 1 },
  setup, build, exports,
});
