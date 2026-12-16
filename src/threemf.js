// Minimal 3MF writer: every part becomes its own object, so slicers such as
// PrusaSlicer can move and configure each part separately.
import { zipSync, strToU8 } from "fflate";

const esc = (s) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);

/** parts: [{ name, vertices: number[] (xyz...), triangles: number[] (abc...) }] */
export function build3MF(parts) {
  const objects = [];
  const items = [];
  parts.forEach((p, i) => {
    const id = i + 1;
    // OpenCascade meshes every face on its own, so neighbouring faces have
    // their own copies of the shared edge vertices. 3MF connects triangles by
    // vertex index only: merge vertices at the same position, or the mesh is
    // open along every face border and slicers "repair" it (closing holes).
    const v = [], index = new Map(), remap = [];
    for (let k = 0; k < p.vertices.length; k += 3) {
      const key = `${p.vertices[k].toFixed(5)} ${p.vertices[k + 1].toFixed(5)} ${p.vertices[k + 2].toFixed(5)}`;
      let n = index.get(key);
      if (n === undefined) {
        n = v.length;
        index.set(key, n);
        const [x, y, z] = key.split(" ");
        v.push(`<vertex x="${x}" y="${y}" z="${z}"/>`);
      }
      remap.push(n);
    }
    const t = [];
    for (let k = 0; k < p.triangles.length; k += 3) {
      const a = remap[p.triangles[k]], b = remap[p.triangles[k + 1]], c = remap[p.triangles[k + 2]];
      if (a === b || b === c || a === c) continue; // collapsed by the merge
      t.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
    }
    objects.push(`<object id="${id}" name="${esc(p.name)}" type="model"><mesh><vertices>${v.join("")}</vertices>` +
      `<triangles>${t.join("")}</triangles></mesh></object>`);
    items.push(`<item objectid="${id}"/>`);
  });
  const model = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">' +
    `<resources>${objects.join("")}</resources><build>${items.join("")}</build></model>`;
  const types = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>' +
    "</Relationships>";
  return zipSync({
    "[Content_Types].xml": strToU8(types),
    "_rels/.rels": strToU8(rels),
    "3D/3dmodel.model": strToU8(model),
  }, { level: 6 });
}
