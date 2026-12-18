import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { PARAMS, DEFAULTS, boxSizes, seatPositions } from "./model.js";
import { HOLDER_PARAMS, HOLDER_DEFAULTS } from "./holder.js";
import { HOOK_PARAMS, HOOK_DEFAULTS } from "./hooks.js";
import { PRESETS } from "./presets.js";
import { version } from "../package.json";

// ------------------------------------------------------------ worker RPC
const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
let nextId = 1;
const pending = new Map();
worker.onmessage = ({ data }) => {
  const p = pending.get(data.id);
  pending.delete(data.id);
  data.ok ? p.resolve(data.result) : p.reject(new Error(data.error));
};
const call = (msg) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject });
  worker.postMessage({ id, ...msg });
});

// ------------------------------------------------------------ parameters
const KINDS = {
  box: { label: "Box", params: PARAMS, defaults: DEFAULTS },
  holder: { label: "Tool holder", params: HOLDER_PARAMS, defaults: HOLDER_DEFAULTS },
  hooks: { label: "Hook rail", params: HOOK_PARAMS, defaults: HOOK_DEFAULTS },
};
const form = document.getElementById("params");
let kind = "box";
let inputs = {};
const values = { box: { ...DEFAULTS }, holder: { ...HOLDER_DEFAULTS }, hooks: { ...HOOK_DEFAULTS } };
let lastLayout = null; // holder / hook rail layout of the last build: { seats, width, depth, height, hooks }

/** Known settings of one kind from [key, value] pairs, on top of its defaults. */
function settingsOf(k, entries) {
  const { params, defaults } = KINDS[k];
  const out = { ...defaults };
  for (const [key, v] of entries) {
    const p = params.find((x) => x.key === key);
    if (!p) continue;
    if (p.type === "list") out[key] = String(v);
    else if (Number.isFinite(Number(v))) out[key] = Number(v);
  }
  return out;
}

// the last design of every kind is kept in the browser; a shared link wins
const STORE = "skadis-generator";
function readStored() {
  try {
    const st = JSON.parse(localStorage.getItem(STORE) ?? "null");
    if (!st || typeof st !== "object") return;
    for (const k of Object.keys(KINDS)) {
      if (st.values?.[k] && typeof st.values[k] === "object") values[k] = settingsOf(k, Object.entries(st.values[k]));
    }
    if (st.kind in KINDS) kind = st.kind;
  } catch { /* no storage or broken entry: start from the defaults */ }
}
function store() {
  try {
    localStorage.setItem(STORE, JSON.stringify({ kind, values }));
  } catch { /* storage full or blocked */ }
}

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (!location.hash.slice(1)) return;
  kind = q.get("kind") in KINDS ? q.get("kind") : "box";
  values[kind] = settingsOf(kind, q);
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function kindSwitch() {
  const fs = document.createElement("fieldset");
  fs.innerHTML = `<legend>Make</legend><div class="seg" role="group" aria-label="What to make">${Object.entries(KINDS)
    .map(([k, d]) => `<button type="button" data-kind="${k}" aria-pressed="${k === kind}">${d.label}</button>`).join("")}</div>
    <select id="presets" aria-label="Start from a preset"><option value="">Start from a preset…</option>${PRESETS[kind]
      .map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join("")}</select>`;
  // a preset replaces all settings of this kind: its values on top of the defaults
  fs.querySelector("#presets").addEventListener("change", (e) => {
    const preset = PRESETS[kind][Number(e.target.value)];
    if (!preset) return;
    framed = false;
    setParams({ ...KINDS[kind].defaults, ...preset.values });
  });
  fs.querySelectorAll("button[data-kind]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.kind === kind) return;
    values[kind] = currentParams();
    kind = b.dataset.kind;
    framed = false;
    buildForm(values[kind]);
    changed();
  }));
  return fs;
}

// editor for a list parameter ("a:b:c;…"), one input per column (p.columns),
// used for the holder's objects and the individual box sizes
function listEditor(p, value, onChange) {
  const hooks = {};
  const cols = p.columns;
  const item = p.itemLabel ?? "item";
  const parse = (v) => String(v ?? "").split(";").map((e) => e.split(":")).filter((f) => f.length === cols.length)
    .map((f) => Object.fromEntries(cols.map((c, k) => [c.f, c.type === "text" ? f[k] : Number(f[k])])));
  const valid = (o) => cols.every((c) => c.type === "text" || (Number.isFinite(o[c.f]) && o[c.f] >= (c.min ?? 0)));
  const format = (list) => list.filter(valid)
    .map((o) => cols.map((c) => (c.type === "text" ? String(o[c.f]).replace(/[:;]/g, " ") : o[c.f])).join(":")).join(";");
  // columns may depend on other settings (when, label as a function); hidden
  // columns keep their values
  let ctx = {};
  const label = (c) => (typeof c.label === "function" ? c.label(ctx) : c.label);
  const shown = () => cols.filter((c) => !c.when || c.when(ctx));
  const signature = () => shown().map((c) => `${c.f}:${label(c)}`).join(",");
  const row = document.createElement("div");
  row.className = "row list";
  let list = parse(value);
  const render = () => {
    const vis = shown();
    const template = vis.map((c) => (c.type === "text" ? "minmax(0, 1.6fr)" : "minmax(0, 1fr)")).join(" ") + " 30px";
    row.innerHTML = `<div class="obj-head" style="grid-template-columns:${template}">${vis.map((c) => `<span>${label(c)}</span>`).join("")}<span></span></div>
      ${list.map((o, i) => `<div class="obj" data-i="${i}" style="grid-template-columns:${template}">
        ${vis.map((c) => c.type === "text"
          ? `<input type="text" data-f="${c.f}" value="${esc(o[c.f])}" aria-label="${item} ${i + 1} ${label(c)}" />`
          : `<input type="number" data-f="${c.f}" min="${c.min}" max="${c.max}" step="${c.step}" value="${o[c.f]}" aria-label="${item} ${i + 1} ${label(c)}" />`).join("")}
        <button type="button" class="del" aria-label="Remove ${item} ${i + 1}">×</button></div>`).join("")}
      <button type="button" class="add">Add ${item}</button>${p.hint ? `<div class="hint">${p.hint}</div>` : ""}`;
    row.querySelectorAll(".obj").forEach((el) => {
      const i = Number(el.dataset.i);
      el.querySelectorAll("input").forEach((inp) => inp.addEventListener("input", () => {
        const c = cols.find((x) => x.f === inp.dataset.f);
        list[i][c.f] = c.type === "text" ? inp.value : Number(inp.value);
        onChange();
      }));
      el.querySelector(".del").addEventListener("click", () => { list.splice(i, 1); render(); onChange(); });
    });
    row.querySelector(".add").addEventListener("click", () => {
      const o = { ...p.newItem };
      for (const c of cols) if (c.type === "text") o[c.f] = `${o[c.f] ?? item} ${list.length + 1}`;
      list.push(o);
      render();
      onChange();
    });
    hooks.after?.();
  };
  render();
  const context = (P) => {
    const before = signature();
    ctx = P;
    if (signature() !== before) render();
  };
  return { row, hooks, context, get: () => format(list), set: (v) => { list = parse(v); render(); } };
}

// one toggle per clip seat position: printed or left out (bit set in clip_skip)
function seatsEditor(p, value, onChange) {
  const hooks = {};
  const row = document.createElement("div");
  row.className = "row seats";
  let skip = value;
  const render = (n) => {
    row.innerHTML = `<label>${p.label}</label><div class="seg wrap">${Array.from({ length: n }, (_, i) =>
      `<button type="button" data-i="${i}" aria-pressed="${!((skip >> i) & 1)}" aria-label="Clip seat ${i + 1}">${i + 1}</button>`).join("")}</div>
      <div class="hint">Numbered from left to right, seen from the front. Click a position to leave its seat out${{ holder: "; the back wall stays closed there", hooks: "; it gets no tab" }[kind] ?? ""}</div>`;
    row.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      skip ^= 1 << Number(b.dataset.i);
      render(n);
      onChange();
    }));
    hooks.after?.();
  };
  return { row, render, hooks, get: () => skip, set: (v) => { skip = v; } };
}

function buildForm(vals) {
  form.innerHTML = "";
  inputs = {};
  form.appendChild(kindSwitch());
  const { params, defaults } = KINDS[kind];
  // main parameters always visible, everything else folded away
  const more = document.createElement("details");
  more.id = "more";
  more.innerHTML = "<summary>More settings</summary>";
  let fs;
  for (const p of params) {
    if (!fs || fs.dataset.group !== p.group) {
      fs = document.createElement("fieldset");
      fs.dataset.group = p.group;
      fs.innerHTML = `<legend>${p.group}</legend>`;
      (p.main ? form : more).appendChild(fs);
    }
    const id = `p-${p.key}`;
    const hint = p.hint ? `<div class="hint">${p.hint}</div>` : "";
    if (p.type === "list") {
      const ed = listEditor(p, vals[p.key], changed);
      inputs[p.key] = { ...ed, p };
      fs.appendChild(ed.row);
      continue;
    }
    if (p.type === "seats") {
      const ed = seatsEditor(p, vals[p.key], changed);
      inputs[p.key] = { ...ed, p };
      fs.appendChild(ed.row);
      continue;
    }
    const row = document.createElement("div");
    row.className = "row";
    if (p.type === "choice") {
      row.classList.add("choice");
      row.innerHTML = `<label>${p.label}</label><div class="seg" role="group" aria-label="${p.label}">${p.options
        .map((o) => `<button type="button" data-v="${o.v}">${o.label}</button>`).join("")}</div>${hint}`;
      let v = vals[p.key];
      const btns = [...row.querySelectorAll("button")];
      const show = () => btns.forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.v) === v));
      btns.forEach((b) => b.addEventListener("click", () => { v = Number(b.dataset.v); show(); syncVisible(); changed(); }));
      show();
      inputs[p.key] = { row, p, get: () => v, set: (x) => { v = x; show(); } };
      fs.appendChild(row);
      continue;
    }
    if (p.type === "checkbox") {
      row.classList.add("check");
      row.innerHTML = `<label for="${id}"><input type="checkbox" id="${id}" /> ${p.label}</label>${hint}`;
      const check = row.querySelector("input");
      check.checked = !!vals[p.key];
      check.addEventListener("change", () => { syncVisible(); changed(); });
      inputs[p.key] = { row, p, get: () => (check.checked ? 1 : 0), set: (x) => { check.checked = !!x; }, controls: [check] };
      fs.appendChild(row);
      continue;
    }
    row.innerHTML = `<label for="${id}">${p.label}</label>
      <input type="range" min="${p.min}" max="${p.max}" step="${p.step}" aria-label="${p.group} ${p.label}" />
      <input type="number" id="${id}" min="${p.min}" max="${p.max}" step="${p.step}" />${hint}`;
    const [range, num] = row.querySelectorAll("input");
    range.value = num.value = vals[p.key];
    range.addEventListener("input", () => { num.value = range.value; changed(); });
    num.addEventListener("input", () => { range.value = num.value; changed(); });
    inputs[p.key] = {
      row, p, controls: [range, num],
      get: () => {
        const v = Number(num.value);
        return Number.isFinite(v) && num.value !== "" ? Math.min(Math.max(v, p.min), p.max) : p.value;
      },
      set: (x) => { range.value = num.value = x; },
    };
    fs.appendChild(row);
  }
  form.appendChild(more);
  for (const [k, entry] of Object.entries(inputs)) addRevert(k, entry);
  syncVisible();
  syncReverts();
  // open it when a shared link changes one of the folded values
  more.open = params.some((p) => !p.main && vals[p.key] !== defaults[p.key]);
}

// small ↺ behind each setting, shown once it differs from the default
const REVERT_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 3 9.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M2 3v4h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function addRevert(key, entry) {
  const def = KINDS[kind].defaults[key];
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "revert";
  btn.innerHTML = REVERT_ICON;
  btn.setAttribute("aria-label", `Reset ${entry.p.group}: ${entry.p.label} to default`);
  btn.title = entry.p.type === "list" || entry.p.type === "seats" || entry.p.type === "choice"
    ? "Reset to default" : `Reset to default (${def})`;
  btn.addEventListener("click", () => {
    entry.set(def);
    syncVisible();
    changed();
  });
  entry.revert = btn;
  // lists: in the header row; others: last cell of the row
  const place = () => (entry.p.type === "list" ? entry.row.querySelector(".obj-head span:last-child") : entry.row).appendChild(btn);
  if (entry.hooks) entry.hooks.after = place;
  place();
}

function syncReverts() {
  const d = KINDS[kind].defaults;
  for (const [k, entry] of Object.entries(inputs)) {
    entry.revert?.classList.toggle("off", entry.get() === d[k]);
  }
}

// box: grey out the slot dimensions while the front slot is off;
// holder: show only the rows that apply to the chosen arrangement
function syncVisible() {
  const P = currentParams();
  for (const { row, p, controls } of Object.values(inputs)) {
    if (p.group === "Front slot" && controls) controls.forEach((c) => (c.disabled = !P.slot));
    if (row) row.hidden = p.when ? !p.when(P) : false;
  }
  for (const entry of Object.values(inputs)) entry.context?.(P);
  for (const fs of form.querySelectorAll("fieldset[data-group]")) {
    fs.hidden = ![...fs.querySelectorAll(":scope > .row")].some((r) => !r.hidden);
  }
  // seat positions follow from the layout, which the worker computes
  if (inputs.clip_skip) {
    inputs.clip_skip.render(kind === "box" ? seatPositions(P).length : lastLayout?.seats ?? Math.max(P.clip_count, 1));
  }
}

function currentParams() {
  return Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.get()]));
}

function setParams(vals) {
  buildForm(vals);
  changed();
}

function hashOf(P) {
  const q = new URLSearchParams();
  if (kind !== "box") q.set("kind", kind);
  const d = KINDS[kind].defaults;
  for (const [k, v] of Object.entries(P)) if (v !== d[k]) q.set(k, v);
  return q.toString();
}

// ------------------------------------------------------------ viewer
const viewer = document.getElementById("viewer");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(window.devicePixelRatio);
viewer.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 1, 5000);
camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(150, 250, 300);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.6);
fill.position.set(-200, -100, 100);
scene.add(fill);

// floor grid, colors follow the light/dark color scheme
const darkScheme = window.matchMedia("(prefers-color-scheme: dark)");
let grid;
function makeGrid() {
  const pos = grid ? grid.position.clone() : null;
  if (grid) { scene.remove(grid); grid.geometry.dispose(); grid.material.dispose(); }
  grid = darkScheme.matches
    ? new THREE.GridHelper(400, 40, 0x5a5a60, 0x3a3a3f)
    : new THREE.GridHelper(400, 40, 0x999999, 0xcccccc);
  grid.rotation.x = Math.PI / 2;
  grid.material.transparent = true;
  grid.material.opacity = darkScheme.matches ? 0.6 : 0.35;
  if (pos) grid.position.copy(pos);
  grid.visible = !document.querySelector("#showboard input")?.checked;
  scene.add(grid);
}
makeGrid();
darkScheme.addEventListener("change", makeGrid);

const boxMat = new THREE.MeshStandardMaterial({ color: 0xd9661a, roughness: 0.6, metalness: 0.0 });
const clipMat = new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.5 });
const modelGroup = new THREE.Group();
const clipGroup = new THREE.Group();
scene.add(modelGroup, clipGroup);

function toGeometry({ vertices, triangles, normals }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(triangles);
  return g;
}

function replace(group, meshes, mat) {
  for (const c of group.children) c.geometry.dispose();
  group.clear();
  for (const m of meshes) group.add(new THREE.Mesh(toGeometry(m), mat));
}

let framed = false;
function frame() {
  const bb = new THREE.Box3().setFromObject(modelGroup);
  const c = bb.getCenter(new THREE.Vector3());
  const r = bb.getSize(new THREE.Vector3()).length();
  controls.target.copy(c);
  camera.position.set(c.x + r * 0.9, c.y + r * 1.4, c.z + r * 0.8);
  grid.position.set(c.x, c.y, 0);
  controls.update();
}

function resize() {
  const { clientWidth: w, clientHeight: h } = viewer;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewer);
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

document.querySelector("#showclip input").addEventListener("change", (e) => { clipGroup.visible = e.target.checked; });

// SKÅDIS board behind the part: 5 mm thick, front face at y = 0, vertical
// slot holes (about 5 × 15 mm) every 40 mm in a row, rows 20 mm apart and
// shifted by 20 mm. The hole grid is lined up with the first T-clip.
const BOARD = { t: 5, pitch: 40, row: 20, holeW: 5, holeH: 15, margin: 50 };
const boardMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
const boardGroup = new THREE.Group();
boardGroup.visible = false;
scene.add(boardGroup);
let lastClips = [];
const boardToggle = document.querySelector("#showboard input");
function boardColors() {
  boardMat.color.set(darkScheme.matches ? 0x8c8c88 : 0xf4f3ef);
}
boardColors();
darkScheme.addEventListener("change", boardColors);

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
  const shape = new THREE.Shape();
  shape.moveTo(x0, z0); shape.lineTo(x1, z0); shape.lineTo(x1, z1); shape.lineTo(x0, z1); shape.closePath();
  const r = holeW / 2, half = holeH / 2 - r;
  for (let k = Math.ceil((z0 - az) / row); az + k * row < z1; k++) {
    const z = az + k * row;
    if (z - holeH / 2 < z0 + 2 || z + holeH / 2 > z1 - 2) continue;
    const shift = ((k % 2) + 2) % 2 ? row : 0;
    for (let i = Math.ceil((x0 - ax - shift) / pitch); ax + shift + i * pitch < x1; i++) {
      const x = ax + shift + i * pitch;
      if (x - r < x0 + 2 || x + r > x1 - 2) continue;
      const hole = new THREE.Path();
      hole.moveTo(x + r, z - half);
      hole.lineTo(x + r, z + half);
      hole.absarc(x, z + half, r, 0, Math.PI, false);
      hole.lineTo(x - r, z - half);
      hole.absarc(x, z - half, r, Math.PI, 2 * Math.PI, false);
      shape.holes.push(hole);
    }
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: BOARD.t, bevelEnabled: false, curveSegments: 6 });
  const mesh = new THREE.Mesh(g, boardMat);
  mesh.rotation.x = Math.PI / 2; // shape plane → XZ, extruded towards -Y (behind the part)
  boardGroup.add(mesh);
}

function showBoard(on) {
  boardGroup.visible = on;
  grid.visible = !on; // the part hangs on the board, not on the floor
}
boardToggle.addEventListener("change", (e) => showBoard(e.target.checked));

// ------------------------------------------------------------ build loop
document.getElementById("version").textContent = `v${version}`;
const status = document.getElementById("status");
const exportButtons = [...document.querySelectorAll("[data-export]")];
const setStatus = (text, cls = "") => { status.textContent = text; status.className = cls; };

let building = false, queued = false, timer;
function changed() {
  syncReverts();
  clearTimeout(timer);
  timer = setTimeout(run, 350);
}

async function run() {
  if (building) { queued = true; return; }
  building = true;
  syncVisible();
  const P = currentParams();
  labelExports();
  history.replaceState(null, "", `${location.pathname}${location.search}${hashOf(P) ? "#" + hashOf(P) : ""}`);
  values[kind] = P;
  store();
  setStatus("Building…", "busy");
  exportButtons.forEach((b) => (b.disabled = true));
  try {
    const r = await call({ type: "build", kind, params: P });
    lastLayout = r.layout ?? null;
    if (lastLayout) syncVisible();
    replace(modelGroup, r.box, boxMat);
    replace(clipGroup, r.tclips, clipMat);
    lastClips = r.clips ?? [];
    updateBoard();
    if (!framed) { frame(); framed = true; }
    setStatus(r.warnings.length ? `Built with warnings: ${r.warnings.join(", ")}` : `Built in ${(r.ms / 1000).toFixed(1)} s`,
      r.warnings.length ? "error" : "");
    exportButtons.forEach((b) => (b.disabled = false));
  } catch (e) {
    setStatus(`Error: ${e.message}`, "error");
  } finally {
    building = false;
    if (queued) { queued = false; run(); }
  }
}


// export buttons name the part being made
function labelExports() {
  const part = { holder: "Holder", hooks: "Hook rail" }[kind] ?? "Box";
  for (const b of exportButtons) {
    if (b.dataset.export === "plate-3mf") b.textContent = `Print plate (.3mf) — ${part.toLowerCase()} + T-clip`;
    if (b.dataset.export === "box-step") b.textContent = `${part} (.step)`;
    if (b.dataset.export === "box-stl") b.textContent = `${part} (.stl)`;
  }
}

// ------------------------------------------------------------ downloads
const NAMES = {
  "plate-3mf": "skadis_box_plate.3mf",
  "box-step": "skadis_box.step",
  "box-stl": "skadis_box.stl",
  "tclip-stl": "skadis_tclip.stl",
  "assembly-step": "skadis_assembly.step",
};
for (const b of exportButtons) {
  b.addEventListener("click", async () => {
    const what = b.dataset.export;
    const label = b.textContent;
    b.disabled = true;
    b.textContent = "Preparing…";
    try {
      const blob = await call({ type: "export", kind: what });
      const P = currentParams();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = kind === "holder"
        ? NAMES[what].replace("skadis_box", "skadis_holder").replace("skadis_", `skadis_${holderSize()}_`)
        : kind === "hooks"
          ? NAMES[what].replace("skadis_box", "skadis_hookrail").replace("skadis_", `skadis_${lastLayout?.hooks ?? ""}hooks_`)
          : boxSizes(P).length > 1 || !P.box_same
          ? NAMES[what].replace("skadis_box", "skadis_boxes").replace("skadis_", `skadis_${boxSizes(P).length}x_`)
          : NAMES[what].replace("skadis_", P.shape ? `skadis_d${P.diameter}x${P.height}_` : `skadis_${P.width}x${P.depth}x${P.height}_`);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) {
      setStatus(`Export failed: ${e.message}`, "error");
    } finally {
      b.textContent = label;
      b.disabled = false;
    }
  });
}

function holderSize() {
  return lastLayout ? `${Math.round(lastLayout.width)}x${Math.round(lastLayout.depth)}` : "holder";
}

document.getElementById("reset").addEventListener("click", () => { framed = false; setParams(KINDS[kind].defaults); });
document.getElementById("share").addEventListener("click", async (e) => {
  await navigator.clipboard.writeText(location.href);
  e.target.textContent = "Link copied";
  setTimeout(() => (e.target.textContent = "Copy link"), 1500);
});

readStored();
readHash();
buildForm(values[kind]);
run();
