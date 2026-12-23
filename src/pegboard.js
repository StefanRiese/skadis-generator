// 3D shape of a SKÅDIS board: 5 mm thick, front face at y = 0, with vertical
// slot holes (about 5 × 15 mm).
import * as THREE from "three";

export const BOARD = { t: 5, pitch: 40, row: 20, holeW: 5, holeH: 15 };

/** Board from (x0, z0) to (x1, z1) with slot holes centered at [x, z]. */
export function pegboardGeometry({ x0, x1, z0, z1 }, holes) {
  const shape = new THREE.Shape();
  shape.moveTo(x0, z0); shape.lineTo(x1, z0); shape.lineTo(x1, z1); shape.lineTo(x0, z1); shape.closePath();
  const r = BOARD.holeW / 2, half = BOARD.holeH / 2 - r;
  for (const [x, z] of holes) {
    const hole = new THREE.Path();
    hole.moveTo(x + r, z - half);
    hole.lineTo(x + r, z + half);
    hole.absarc(x, z + half, r, 0, Math.PI, false);
    hole.lineTo(x - r, z - half);
    hole.absarc(x, z - half, r, Math.PI, 2 * Math.PI, false);
    shape.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: BOARD.t, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(Math.PI / 2); // shape plane → XZ, extruded towards -Y (behind the parts)
  return g;
}
