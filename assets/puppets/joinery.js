// Flat bar, plate and fretwork for the house's own ironmongery. It is only ever seen from the front, so nothing here has a back.
// Everything is in pixels like the rest of the workshop, and goes together with what that makes.
import * as THREE from 'three';
import { rnd } from './workshop.js';

/** Pixels to a unit of the shaft, for whatever is built to measure. */
export const PX = 100;
const FIELDS = [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['_wear', 1]];

function made(position, normal, uv, wear, shade) {
  const g = new THREE.BufferGeometry(), all = { position, normal, uv, color: shade.flatMap(s => [s, s, s]), _wear: wear };
  for (const [name, size] of FIELDS) g.setAttribute(name, new THREE.Float32BufferAttribute(all[name], size));
  return g;
}

/** A bar or a block with its edges taken off: half-sizes, and how much is taken. Rubbed bright along the edges, which is what draws it in the dark. */
export function slab(c, [x, y, z], bevel = 2, { angle = 0, tile = 120, shade = 1, edge = 1 } = {}) {
  const P = [], N = [], U = [], W = [], S = [], I = [], b = Math.min(bevel, x * .9, y * .9), ou = rnd(), ov = rnd();
  const ring = (dx, dy, dz) => [[-dx, -dy, dz], [dx, -dy, dz], [dx, dy, dz], [-dx, dy, dz]], face = ring(x - b, y - b, z), lip = ring(x, y, z - b), back = ring(x, y, -z);
  const quad = (a, n, w, s) => { const k = P.length / 3; for (const [px, py, pz] of a) { P.push(px, py, pz); N.push(...n); U.push(ou + (px + pz) / tile, ov + py / tile); W.push(w); S.push(s * shade); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  quad(face, [0, 0, 1], 0, 1);
  [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([nx, ny], i) => { const j = (i + 1) % 4; quad([lip[i], lip[j], face[j], face[i]], [nx * .7, ny * .7, .7], edge, 1.25); quad([back[i], back[j], lip[j], lip[i]], [nx, ny, 0], .2 * edge, .7); });
  const g = made(P, N, U, W, S); g.setIndex(I);
  if (angle) g.rotateZ(angle);
  return g.translate(c.x, c.y, c.z);
}

/** Cut out of plate along an outline of [x, y] points, with holes if it has any. Its face stands `depth` in front of z 0. */
export function fret(outline, depth = 6, bevel = 2, { holes = [], tile = 120, shade = 1, edge = 1, smooth = 0 } = {}) {
  const v = pts => pts.map(([x, y]) => new THREE.Vector2(x, y)), shape = new THREE.Shape(v(outline)); shape.holes = holes.map(h => new THREE.Path(v(h)));
  const e = new THREE.ExtrudeGeometry(shape, { depth: Math.max(.5, depth - bevel), bevelEnabled: bevel > 0, bevelSegments: 1, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, curveSegments: 4 }), p = e.attributes.position, n = e.attributes.normal, P = [], N = [], U = [], W = [], S = [];
  for (let k = 0; k < p.count; k += 3) {
    if (n.getZ(k) < -.2) continue;
    for (let j = k; j < k + 3; j++) { const [x, y, z, nz] = [p.getX(j), p.getY(j), p.getZ(j), n.getZ(j)], cham = nz > .2 && nz < .95; P.push(x, y, z); N.push(n.getX(j), n.getY(j), nz + smooth); U.push(x / tile, y / tile); W.push(cham ? edge : nz < .2 ? .2 * edge : 0); S.push(shade * (cham ? 1.25 : nz < .2 ? .7 : 1)); }
  }
  return made(P, N, U, W, S).setIndex(Array.from({ length: P.length / 3 }, (_, i) => i));
}

/** Points round an oval, from the right, `n` of them. */
export const oval = (x, y, rx, ry = rx, n = 16, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + i / n * 2 * Math.PI; return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; });
/** A flower of `n` petals. */
export const petals = (x, y, r0, r1, n, steps = 4) => Array.from({ length: n * steps }, (_, i) => { const a = i / (n * steps) * 2 * Math.PI, k = Math.abs(Math.sin(a * n / 2)), r = r0 + (r1 - r0) * k; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
/** The outline of a line of some width with square ends, through [x, y] points. */
export function stroke(pts, w) {
  const side = s => pts.map(([x, y], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [x - s * dy / l * w / 2, y + s * dx / l * w / 2]; });
  return [...side(1), ...side(-1).reverse()].reverse();
}
