import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { PARAMS, DEFAULTS } from "./model.js";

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
const form = document.getElementById("params");
const inputs = {};

function readHash() {
  const out = { ...DEFAULTS };
  for (const [k, v] of new URLSearchParams(location.hash.slice(1))) {
    if (k in out && Number.isFinite(Number(v))) out[k] = Number(v);
  }
  return out;
}

function buildForm(values) {
  // main parameters (size) always visible, everything else folded away
  const more = document.createElement("details");
  more.id = "more";
  more.innerHTML = "<summary>More settings</summary>";
  let fs;
  for (const p of PARAMS) {
    if (!fs || fs.dataset.group !== p.group) {
      fs = document.createElement("fieldset");
      fs.dataset.group = p.group;
      fs.innerHTML = `<legend>${p.group}</legend>`;
      (p.main ? form : more).appendChild(fs);
    }
    const row = document.createElement("div");
    row.className = "row";
    const id = `p-${p.key}`;
    if (p.type === "checkbox") {
      row.classList.add("check");
      row.innerHTML = `<label for="${id}"><input type="checkbox" id="${id}" /> ${p.label}</label>
        ${p.hint ? `<div class="hint">${p.hint}</div>` : ""}`;
      const check = row.querySelector("input");
      check.checked = !!values[p.key];
      check.addEventListener("change", () => { syncDisabled(); changed(); });
      inputs[p.key] = { check, p };
      fs.appendChild(row);
      continue;
    }
    row.innerHTML = `<label for="${id}">${p.label}</label>
      <input type="range" min="${p.min}" max="${p.max}" step="${p.step}" aria-label="${p.group} ${p.label}" />
      <input type="number" id="${id}" min="${p.min}" max="${p.max}" step="${p.step}" />
      ${p.hint ? `<div class="hint">${p.hint}</div>` : ""}`;
    const [range, num] = row.querySelectorAll("input");
    range.value = num.value = values[p.key];
    range.addEventListener("input", () => { num.value = range.value; changed(); });
    num.addEventListener("input", () => { range.value = num.value; changed(); });
    inputs[p.key] = { range, num, p };
    fs.appendChild(row);
  }
  form.appendChild(more);
  syncDisabled();
  // open it when a shared link changes one of the folded values
  more.open = PARAMS.some((p) => !p.main && values[p.key] !== DEFAULTS[p.key]);
}

// grey out the slot dimensions while the front slot is switched off
function syncDisabled() {
  const off = !inputs.slot.check.checked;
  for (const { range, num, p } of Object.values(inputs)) {
    if (p.group === "Front slot") range.disabled = num.disabled = off;
  }
}

function currentParams() {
  const P = {};
  for (const [k, { num, check, p }] of Object.entries(inputs)) {
    if (check) { P[k] = check.checked ? 1 : 0; continue; }
    let v = Number(num.value);
    if (!Number.isFinite(v)) v = p.value;
    P[k] = Math.min(Math.max(v, p.min), p.max);
  }
  return P;
}

function setParams(values) {
  for (const [k, { range, num, check }] of Object.entries(inputs)) {
    if (check) check.checked = !!values[k];
    else range.value = num.value = values[k];
  }
  syncDisabled();
  changed();
}

function hashOf(P) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(P)) if (v !== DEFAULTS[k]) q.set(k, v);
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

// ------------------------------------------------------------ build loop
const status = document.getElementById("status");
const exportButtons = [...document.querySelectorAll("[data-export]")];
const setStatus = (text, cls = "") => { status.textContent = text; status.className = cls; };

let building = false, queued = false, timer;
function changed() {
  clearTimeout(timer);
  timer = setTimeout(run, 350);
}

async function run() {
  if (building) { queued = true; return; }
  building = true;
  const P = currentParams();
  history.replaceState(null, "", `${location.pathname}${location.search}${hashOf(P) ? "#" + hashOf(P) : ""}`);
  setStatus("Building…", "busy");
  exportButtons.forEach((b) => (b.disabled = true));
  try {
    const r = await call({ type: "build", params: P });
    replace(modelGroup, [r.box], boxMat);
    replace(clipGroup, r.tclips, clipMat);
    if (!framed) { frame(); framed = true; }
    showReport(r, P);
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

function showReport(r, P) {
  const body = document.querySelector("#report tbody");
  const cell = (v) => `<td class="${v >= P.clearance - 0.01 ? "ok" : "bad"}">${v.toFixed(2)} mm</td>`;
  body.innerHTML = r.report.map((x) => `<tr><td>${x.part}</td>${cell(x.box)}${cell(x.space)}</tr>`).join("");
  const [w, d, h] = r.size;
  document.getElementById("stats").textContent =
    `Overall ${w.toFixed(1)} × ${d.toFixed(1)} × ${h.toFixed(1)} mm · ${(r.volume / 1000).toFixed(1)} cm³ material`;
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
    const kind = b.dataset.export;
    const label = b.textContent;
    b.disabled = true;
    b.textContent = "Preparing…";
    try {
      const blob = await call({ type: "export", kind });
      const P = currentParams();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = NAMES[kind].replace("skadis_", `skadis_${P.width}x${P.depth}x${P.height}_`);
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

document.getElementById("reset").addEventListener("click", () => { framed = false; setParams(DEFAULTS); });
document.getElementById("share").addEventListener("click", async (e) => {
  await navigator.clipboard.writeText(location.href);
  e.target.textContent = "Link copied";
  setTimeout(() => (e.target.textContent = "Copy link to this box"), 1500);
});

buildForm(readHash());
run();
