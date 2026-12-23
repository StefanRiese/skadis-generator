// Board designer: parts of the generator placed on a virtual SKÅDIS board.
import * as THREE from "three";
import { mountPage, createViewer, createDownloads, connectWorker, addAreas, addToggle, toGeometry, esc } from "3d-generator";
import { zipSync, strToU8 } from "fflate";
import { KINDS, designParams, designQuery, designName } from "./kinds.js";
import { BOARD_SIZES, BOARD_H, MAX_BOARDS, MAX_ROWS, MAX_ITEMS, boardEdges, boardExtent, holes, holeAt, nearestHole, shapeOf, findPlace,
  checkLayout, encodeLayout, decodeLayout, emptyLayout, snapItems, STEP } from "./layout.js";
import { readLayout, saveLayout, readPrevious, savePrevious, takeDesigns, saveEdit } from "./boardstore.js";
import { pegboardGeometry } from "./pegboard.js";
import { version } from "../package.json";

const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
const page = mountPage({
  title: "Skadis Board Designer",
  sub: "Place parts on a SKÅDIS board, see whether they fit, and download them all.",
  repo: "skadis-generator",
  version,
  credits: `T-clip and seat: ${link("https://www.printables.com/model/256896-skadis-t-clip-system", "Skadis T-Clip System")}
    by ${link("https://www.printables.com/@LineArcLine", "Line Arc Line")},
    ${link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0")}`,
});
const viewer = createViewer(page.viewer, { front: 1 });
viewer.floor.visible = false;
const downloads = createDownloads(page.downloads, (e) => page.setStatus(`Export failed: ${e.message}`, "error"));

// ------------------------------------------------------------ layout and undo
let layout, selected = -1, problems = [];
const undo = [];
let saved = ""; // the layout as last saved

/** Keep the layout in the browser and in the page's address. */
function save() {
  saved = encodeLayout(layout);
  saveLayout(saved);
  history.replaceState(null, "", `${location.pathname}${location.search}#${saved}`);
}
/** A change by the user: can be undone. */
function commit() {
  if (encodeLayout(layout) === saved) return;
  undo.push(saved);
  if (undo.length > 100) undo.shift();
  save();
  update();
}
function restore(text) {
  layout = decodeLayout(text);
  selected = -1;
  save();
  showSettings();
  update();
}

// ------------------------------------------------------------ geometry
// every different design is built once, in up to three workers side by side
const designs = new Map(); // key → { state: "building" | "ready" | "failed", geometry, tclips, shape, warnings, error }
const keyOf = (p) => `${p.kind}?${p.q}`;
const workers = [];
const maxWorkers = Math.max(1, Math.min(3, (navigator.hardwareConcurrency ?? 2) - 1));
async function inWorker(message) {
  let w = workers.find((x) => !x.jobs);
  if (!w && workers.length < maxWorkers) {
    w = { jobs: 0, call: connectWorker(new Worker(new URL("./worker.js", import.meta.url), { type: "module" })) };
    workers.push(w);
  }
  w ??= workers.reduce((a, b) => (b.jobs < a.jobs ? b : a));
  w.jobs++;
  try { return await w.call(message); } finally { w.jobs--; }
}

async function buildDesign(p) {
  const key = keyOf(p), d = { state: "building" };
  designs.set(key, d);
  try {
    const r = await inWorker({ type: "build", kind: p.kind, params: designParams(p.kind, p.q) });
    d.geometry = r.box.map(toGeometry);
    d.tclips = r.tclips.map(toGeometry);
    d.shape = shapeOf([...r.box, ...r.tclips], r.clips);
    d.warnings = r.warnings;
    d.state = "ready";
  } catch (e) {
    console.error(e);
    d.state = "failed";
    d.error = e.message;
  }
  update();
}

// ------------------------------------------------------------ 3D view
const material = (color, glow = 0) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: glow });
const MAT = { part: material(0xd9661a), selected: material(0xe8924f, 0.25), bad: material(0xc62828), badSelected: material(0xe04848, 0.3) };
const clipMat = new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.5 });
const boardMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
viewer.onScheme((dark) => boardMat.color.set(dark ? 0x8c8c88 : 0xf4f3ef));
const boardGroup = new THREE.Group(), partGroup = new THREE.Group();
viewer.scene.add(boardGroup, partGroup);
let showClips = true, boardKey = "";

function drawBoard() {
  const key = [layout.boards.join("-"), layout.rows, layout.shift].join();
  if (key === boardKey) return;
  boardKey = key;
  for (const m of boardGroup.children) m.geometry.dispose();
  boardGroup.clear();
  const h = BOARD_H, edges = boardEdges(layout), all = boardExtent(layout), points = holes(layout).map(([c, r]) => holeAt(layout, c, r));
  for (let i = 0; i < layout.boards.length; i++) {
    const w = edges[i + 1] - edges[i], x0 = all.w / 2 - edges[i + 1]; // the first board is on the left (+X)
    for (let k = 0; k < layout.rows; k++) {
      const z0 = k * h;
      const mine = points.filter(([x, z]) => x > x0 && x < x0 + w && z > z0 && z < z0 + h);
      // a hair smaller, so the joint between two boards shows
      boardGroup.add(new THREE.Mesh(pegboardGeometry({ x0: x0 + 0.5, x1: x0 + w - 0.5, z0: z0 + 0.5, z1: z0 + h - 0.5 }, mine), boardMat));
    }
  }
  frontView();
}

function frontView() {
  const { w, h } = boardExtent(layout), { camera, controls } = viewer;
  const t = Math.tan((camera.fov / 2) * Math.PI / 180);
  const dist = 1.15 * Math.max(h / 2 / t, w / 2 / t / camera.aspect) + 60;
  controls.target.set(0, 0, h / 2);
  camera.position.set(dist * 0.12, dist, h / 2 + dist * 0.15);
  controls.update();
}

function drawParts() {
  partGroup.clear(); // the geometry belongs to the designs and stays
  layout.items.forEach((p, i) => {
    const d = designs.get(keyOf(p));
    if (d?.state !== "ready" || p.c === null) return;
    const g = new THREE.Group(), bad = problems[i]?.length > 0;
    const mat = i === selected ? (bad ? MAT.badSelected : MAT.selected) : bad ? MAT.bad : MAT.part;
    for (const geo of d.geometry) g.add(new THREE.Mesh(geo, mat));
    if (showClips) for (const geo of d.tclips) g.add(new THREE.Mesh(geo, clipMat));
    const [x, z] = holeAt(layout, p.c, p.r);
    g.position.set(x - d.shape.anchor[0], 0, z - d.shape.anchor[1]);
    g.userData.index = i;
    partGroup.add(g);
  });
}

// drag a part along the hole grid; dragging anywhere else turns the view
{
  const ray = new THREE.Raycaster(), canvas = viewer.renderer.domElement;
  const aim = (e) => {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), viewer.camera);
  };
  const partAt = (e) => {
    aim(e);
    viewer.scene.updateMatrixWorld();
    return ray.intersectObjects([...partGroup.children, ...boardGroup.children], true)
      .map((h) => ({ point: h.point, index: h.object.parent.userData.index }))[0]; // the board hides parts seen from behind
  };
  let drag = null, press = null;
  // before the view's own controls see it
  page.viewer.addEventListener("pointerdown", (e) => {
    if (e.target !== canvas || e.button !== 0 || !e.isPrimary) return;
    const hit = partAt(e);
    press = [e.clientX, e.clientY];
    if (hit?.index === undefined) return;
    e.stopPropagation();
    canvas.setPointerCapture(e.pointerId);
    select(hit.index);
    const p = layout.items[hit.index], [x, z] = holeAt(layout, p.c, p.r);
    drag = { p, id: e.pointerId, plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y), dx: x - hit.point.x, dz: z - hit.point.z };
  }, { capture: true });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) {
      if (e.pointerType === "mouse" && !e.buttons) canvas.style.cursor = partAt(e)?.index === undefined ? "" : "move";
      return;
    }
    if (e.pointerId !== drag.id) return;
    aim(e);
    const q = ray.ray.intersectPlane(drag.plane, new THREE.Vector3());
    if (!q) return;
    const [c, r] = nearestHole(layout, q.x + drag.dx, q.z + drag.dz);
    if (c === drag.p.c && r === drag.p.r) return;
    Object.assign(drag.p, { c, r });
    update();
  });
  const end = (e) => {
    if (drag && e.pointerId === drag.id) { drag = null; commit(); return; }
    // a click beside the parts
    if (!drag && press && e.type === "pointerup" && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 4) select(-1);
    press = null;
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
}

addToggle(page.toggles, "Show T-clips", true, (on) => { showClips = on; drawParts(); });
{
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = "Front view";
  b.addEventListener("click", frontView);
  page.toggles.append(b);
}

// ------------------------------------------------------------ panel
addAreas(page.form, [{ label: "Single part", href: "./index.html" }, { label: "Board designer", href: "./board.html" }])(1);
page.form.insertAdjacentHTML("beforebegin", `
  <div class="banner" id="banner" hidden>This is a shared layout. Your own board was set aside.
    <button type="button" id="own">Back to my board</button></div>`);
page.form.id = "board-form";
page.form.innerHTML = `
  <fieldset><legend>Boards</legend>
    <div id="boards"></div>
    <button type="button" id="add-board">Add a board on the right</button>
    <div class="row"><label for="rows">Rows on top of each other</label><select id="rows">${Array.from({ length: MAX_ROWS }, (_, i) =>
      `<option value="${i + 1}">${i + 1}</option>`).join("")}</select></div>
    <div class="row check"><label for="shift"><input type="checkbox" id="shift" /> Shifted holes</label>
      <div class="hint">Off: the corner hole is 20 mm from both edges. Switch it on if your board has no hole there.</div></div>
  </fieldset>
  <fieldset><legend>Parts</legend>
    <select id="add" aria-label="Add a part"><option value="">Add a part from a preset…</option>${Object.entries(KINDS)
      .map(([k, d]) => `<optgroup label="${d.label}">${d.presets.map((x, i) => `<option value="${k}:${i}">${esc(x.name)}</option>`).join("")}</optgroup>`).join("")}</select>
    <ul id="items"></ul>
    <p class="hint">Drag a part to move it. The arrow keys move the selected part, Delete removes it.</p>
  </fieldset>`;
const $ = (id) => document.getElementById(id);
page.form.addEventListener("submit", (e) => e.preventDefault());
page.reset.textContent = "Clear board";
page.reset.insertAdjacentHTML("beforebegin", '<button type="button" id="undo" class="secondary">Undo</button>');

function showSettings() {
  $("boards").innerHTML = layout.boards.map((b, i) => `<div class="row board">
    <label for="board-${i}">Board ${i + 1}</label>
    <select id="board-${i}" data-i="${i}">${Object.entries(BOARD_SIZES)
      .map(([k, s]) => `<option value="${k}"${k === b ? " selected" : ""}>${s.label}</option>`).join("")}</select>
    <button type="button" data-remove="${i}" aria-label="Remove board ${i + 1}"${layout.boards.length < 2 ? " hidden" : ""}>×</button></div>`).join("");
  $("add-board").disabled = layout.boards.length >= MAX_BOARDS;
  $("rows").value = layout.rows;
  $("shift").checked = !!layout.shift;
}
function boardsChanged() {
  snapItems(layout);
  showSettings();
  commit();
}
$("boards").addEventListener("change", (e) => {
  layout.boards[Number(e.target.dataset.i)] = e.target.value;
  boardsChanged();
});
$("boards").addEventListener("click", (e) => {
  const i = e.target.dataset.remove;
  if (i === undefined) return;
  layout.boards.splice(Number(i), 1);
  boardsChanged();
});
$("add-board").addEventListener("click", () => {
  layout.boards.push(layout.boards.at(-1));
  boardsChanged();
});
$("rows").addEventListener("change", () => { layout.rows = Number($("rows").value); boardsChanged(); });
$("shift").addEventListener("change", () => { layout.shift = $("shift").checked ? 1 : 0; boardsChanged(); });

function addItem(p) {
  if (layout.items.length >= MAX_ITEMS) { page.setStatus(`No more than ${MAX_ITEMS} parts`, "error"); return; }
  layout.items.push({ c: null, r: null, ...p });
  selected = layout.items.length - 1;
}
$("add").addEventListener("change", (e) => {
  if (!e.target.value) return;
  const [kind, i] = e.target.value.split(":"), preset = KINDS[kind].presets[Number(i)];
  e.target.value = "";
  addItem({ kind, name: preset.name, q: designQuery(kind, preset.values) });
  commit();
});
function removeItem(i) {
  layout.items.splice(i, 1);
  selected = -1;
  commit();
}
function select(i) {
  if (i === selected) return;
  selected = i;
  drawParts();
  drawList();
  $("items").children[i]?.scrollIntoView({ block: "nearest" });
}

$("items").addEventListener("click", (e) => {
  const li = e.target.closest("li");
  if (!li) return;
  const i = Number(li.dataset.i), p = layout.items[i], act = e.target.closest("button")?.dataset.act;
  if (act === "copy") { addItem({ kind: p.kind, q: p.q, name: p.name }); commit(); }
  else if (act === "remove") removeItem(i);
  else if (act === "edit") {
    saveEdit({ index: i, name: p.name });
    location.href = `./index.html#kind=${p.kind}${p.q ? `&${p.q}` : ""}`;
  } else if (selected !== i) {
    const typing = e.target.closest("input");
    select(i);
    if (typing) $("items").children[i].querySelector("input").focus();
  }
});
$("items").addEventListener("change", (e) => {
  const p = layout.items[Number(e.target.closest("li").dataset.i)];
  p.name = e.target.value.trim() || KINDS[p.kind].label;
  commit();
});

let listHtml = "";
function drawList() {
  const html = layout.items.map((p, i) => {
    const d = designs.get(keyOf(p));
    const notes = d?.state === "failed" ? [`could not be built: ${d.error}`]
      : d?.state === "ready" && p.c === null ? ["no free place on the board"] : problems[i] ?? [];
    return `<li data-i="${i}" class="${i === selected ? "selected" : ""}">
      <input type="text" maxlength="60" value="${esc(p.name)}" aria-label="Name of part ${i + 1}" />
      ${notes.map((n) => `<p class="problem">${esc(n)}</p>`).join("")}
      ${d?.state === "building" ? '<p class="note">Building…</p>' : `<p class="note">${esc(designName(p.kind, designParams(p.kind, p.q)))}</p>`}
      ${(d?.warnings ?? []).map((n) => `<p class="note">${esc(n)}</p>`).join("")}
      <div class="tools"><button type="button" data-act="edit">Edit</button><button type="button" data-act="copy">Duplicate</button><button type="button" data-act="remove">Remove</button></div></li>`;
  }).join("");
  if (html === listHtml) return; // keeps the focus and what is being typed
  listHtml = html;
  $("items").innerHTML = html;
}

function stepBack() {
  if (undo.length) restore(undo.pop());
}
$("undo").addEventListener("click", stepBack);
page.reset.addEventListener("click", () => {
  layout.items = [];
  selected = -1;
  commit();
});
$("own").addEventListener("click", () => {
  const own = readPrevious();
  $("banner").hidden = true;
  if (own === null) return;
  savePrevious(null);
  undo.push(saved);
  restore(own);
});

const MOVES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
document.addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, select, textarea")) return;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); stepBack(); return; }
  const p = layout.items[selected];
  if (!p || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removeItem(selected); return; }
  const m = MOVES[e.key];
  if (!m || p.c === null) return;
  e.preventDefault();
  // the next hole in that direction: two steps in the same row or column
  const [x, z] = holeAt(layout, p.c + 2 * m[0], p.r + 2 * m[1]);
  [p.c, p.r] = nearestHole(layout, x, z);
  commit();
});

// ------------------------------------------------------------ downloads
const fileName = (s) => s.normalize("NFKD").replace(/[^\w-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "part";

/** One print plate per different design, and a list of all parts and their holes. */
async function makeSet() {
  const parts = new Map();
  for (const p of layout.items) {
    const key = keyOf(p);
    if (!parts.has(key)) parts.set(key, { p, n: 0 });
    parts.get(key).n++;
  }
  const text = ["Skadis board", `Boards from left to right: ${layout.boards.map((b) => BOARD_SIZES[b].label).join(", ")}${layout.rows > 1 ? `; ${layout.rows} rows` : ""}`, location.href, "", "Print:"];
  const files = {};
  const plates = await Promise.all([...parts.values()].map(async ({ p, n }, i) => {
    const blob = await inWorker({ type: "plate", kind: p.kind, params: designParams(p.kind, p.q) });
    return { name: `${String(i + 1).padStart(2, "0")}_${fileName(p.name)}_${n}x.3mf`, n, data: new Uint8Array(await blob.arrayBuffer()) };
  }));
  for (const f of plates) {
    files[f.name] = [f.data, { level: 0 }]; // a 3MF is compressed already
    text.push(`  ${f.n} x ${f.name}`);
  }
  text.push("", "Place (hole of the first T-clip from the left, seen from the front):");
  for (const p of layout.items) {
    text.push(p.c === null ? `  ${p.name}: not placed` : `  ${p.name}: ${p.c * STEP} mm from the left edge, ${p.r * STEP} mm from the top edge`);
  }
  files["parts.txt"] = strToU8(text.join("\r\n") + "\r\n");
  return zipSync(files);
}

// ------------------------------------------------------------ all together
/** Builds what is missing, finds a place for new parts, checks and draws everything. */
function update() {
  for (const p of layout.items) if (!designs.has(keyOf(p))) buildDesign(p);
  const shape = (p) => designs.get(keyOf(p))?.shape;
  // new parts wait until all parts with a place are built
  if (layout.items.every((p) => p.c === null || designs.get(keyOf(p)).state !== "building")) {
    let moved = false;
    for (const p of layout.items) {
      if (p.c !== null || !shape(p)) continue;
      const spot = findPlace(layout, shape(p), layout.items.filter((q) => q.c !== null && shape(q)).map((q) => ({ ...q, shape: shape(q) })));
      if (spot) { Object.assign(p, spot); moved = true; }
    }
    if (moved) save();
  }
  const placed = layout.items.map((p, i) => ({ ...p, i, shape: shape(p) })).filter((p) => p.shape && p.c !== null);
  problems = layout.items.map(() => []);
  checkLayout(layout, placed).forEach((w, k) => { problems[placed[k].i] = w; });

  drawBoard();
  drawParts();
  drawList();
  $("undo").disabled = !undo.length;

  const states = layout.items.map((p) => designs.get(keyOf(p)).state), n = layout.items.length;
  const building = states.filter((s) => s === "building").length;
  const bad = layout.items.filter((p, i) => problems[i].length || p.c === null || states[i] === "failed").length;
  if (!n) page.setStatus("The board is empty: add a part on the left");
  else if (building) page.setStatus(`Building ${building} of ${n} parts…`, "busy");
  else if (bad) page.setStatus(`${bad} of ${n} parts ${bad > 1 ? "have" : "has"} a problem, see the list`, "error");
  else page.setStatus(`${n} ${n > 1 ? "parts" : "part"}, everything fits`);
  downloads.show([{ label: "All parts (.zip) — a print plate for each", primary: true, file: "skadis_board.zip", make: makeSet }]);
  downloads.enable(n > 0 && !building && !states.includes("failed"));
}

// ------------------------------------------------------------ start
{
  const own = readLayout(), shared = location.hash.slice(1);
  layout = shared || own ? decodeLayout(shared || own) : emptyLayout();
  // a link to somebody else's board: keep the own one
  if (shared && own && decodeLayout(own).items.length && encodeLayout(layout) !== encodeLayout(decodeLayout(own))) savePrevious(own);
  $("banner").hidden = readPrevious() === null;
  save();
  // designs sent from the generator
  for (const d of takeDesigns()) {
    if (!Object.hasOwn(KINDS, d?.kind ?? "")) continue;
    const old = layout.items[d.replace];
    if (old) { Object.assign(old, { kind: d.kind, q: String(d.q) }); selected = d.replace; }
    else addItem({ kind: d.kind, q: String(d.q), name: String(d.name) });
  }
  saveEdit(null);
  showSettings();
  if (encodeLayout(layout) !== saved) commit(); else update();
}
// another link pasted into the same tab
window.addEventListener("hashchange", () => {
  undo.push(saved);
  restore(location.hash.slice(1));
});
