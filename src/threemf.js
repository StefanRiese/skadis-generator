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
    const v = [];
    for (let k = 0; k < p.vertices.length; k += 3) {
      v.push(`<vertex x="${p.vertices[k].toFixed(5)}" y="${p.vertices[k + 1].toFixed(5)}" z="${p.vertices[k + 2].toFixed(5)}"/>`);
    }
    const t = [];
    for (let k = 0; k < p.triangles.length; k += 3) {
      t.push(`<triangle v1="${p.triangles[k]}" v2="${p.triangles[k + 1]}" v3="${p.triangles[k + 2]}"/>`);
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
