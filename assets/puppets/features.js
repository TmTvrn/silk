// What the later guests have in common: turned shapes, eyes that look, lids that shut, and a cord to hang from.
// Theirs is a simpler scale than the sheets': 100 px to one unit of the shaft, y up.
import * as THREE from 'three';
import { V, PI, sin, cos, max, min, step, mix, solid, grid, cut, tube, ball, UNIT } from './workshop.js';

/** Scale for the root of anything modelled at 100 px to a unit of the shaft. */
export const LIFE = UNIT / 100;
const face = (name, color, o) => Object.assign(new THREE.MeshPhysicalMaterial({ color, vertexColors: true, ...o }), { name });
/** Eyes that can be seen across a dark shaft: the white has a little light of its own, and so has the window in the pupil. */
export const FACES = {
  ivory: face('ivory', '#efe4cd', { roughness: .3, emissive: '#efdcb8', emissiveIntensity: .2 }),
  pupil: face('pupil', '#0b0807', { roughness: .25, specularIntensity: .4 }),
  glint: face('glint', '#ffffff', { roughness: .5, emissive: '#fff4e0', emissiveIntensity: .9 }),
  gape: face('gape', '#260a0a', { roughness: .8 }),
  tongue: face('tongue', '#b8473f', { roughness: .5, emissive: '#5a1210', emissiveIntensity: .3 }),
  lash: face('lash', '#17100e', { roughness: .8 }),
};
/** A material that is a color multiplied into its map, and may be brighter than its map. */
export const lit = (r, g, b) => new THREE.Color().setRGB(r, g, b);
/** Light of its own, in the color it is painted. */
export const aglow = (m, color, k) => { m.emissive.set(color); m.emissiveIntensity = k; return m; };

/** Turned on a lathe: [radius, height] from the bottom up. Two rows alike make an edge. */
export function spun(rows, o = {}) {
  const n = rows.length - 1, curve = new THREE.CatmullRomCurve3(rows.map(([r, y]) => V(max(r, .3), y)), false, 'centripetal'), p = V(0, 0, 0), c = o.at ?? V(0, 0, 0);
  const at = o.straight ? v => { const q = min(n - 1e-6, v * n), i = q | 0; return p.set(max(.3, mix(rows[i][0], rows[i + 1][0], q - i)), mix(rows[i][1], rows[i + 1][1], q - i), 0); } : v => curve.getPoint(v, p);
  return solid(o.nu ?? 80, o.nv ?? n * 12, (v, a) => { const q = at(v), r = q.x * (o.round?.(a, v) ?? 1); return V(c.x + sin(a) * r, c.y + q.y, c.z + cos(a) * r * (o.deep ?? 1)); }, o);
}
/** Something thin laid on a surface that faces the viewer: spot(u, v, out) gives its points. Nobody sees the back of it. */
export function patch(nu, nv, spot, thick, o) {
  const g = grid(cut(nu, 6), cut(nv, 4), (u, v) => spot(u, v, thick), o), N = g.attributes.normal.array, I = g.index.array; let z = 0;
  for (let i = 2; i < N.length; i += 3) z += N[i];
  if (z < 0) { for (let i = 0; i < N.length; i++) N[i] *= -1; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; }
  return g;
}

/** An eye at p on `parent`, looking toward the viewer: bones `eye…` to turn, and `lid…` to shut, 0 open and 1.7 shut about x. */
export function eye({ add, bone }, k, parent, p, r, o = {}) {
  bone(`eye${k}`, parent, p);
  const d = V(...(o.look ?? [0, 0, 1])).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d), put = g => g.applyQuaternion(q).translate(p.x, p.y, p.z), w = o.pupil ?? .56;
  add('ivory', ball(p, r, { nu: 44, nv: 30, shade: (u, v, e) => mix(.72, 1, step(-r, r * .3, e.y - p.y)) }));
  // the pupil lies on it like a coin on a ball
  add('pupil', put(solid(36, 14, (v, a) => { const t = max(.004, sin(v * PI)) * w, h = r * (v > .5 ? 1.035 : .9); return V(sin(a) * sin(t) * h, cos(a) * sin(t) * h, cos(t) * h); })));
  add('glint', put(ball(V(-r * w * .32, r * w * .4, r * 1.0), r * w * .24, { nu: 20, nv: 14 })));
  if (o.lid) {
    bone(`lid${k}`, parent, p);
    add(o.lid, solid(44, 22, (v, a) => { const out = v < .75, t = out ? v / .75 : (1 - v) / .25, b = t * PI / 2 * 1.04, R = r * (out ? 1.12 : 1.05), z = sin(b) * R; return V(p.x + sin(a) * z, p.y + sin(a + PI / 2) * z, p.z - cos(b) * R); }, { tile: o.tile ?? 110, shade: () => o.shade ?? .9 }));
  }
}
/** A long thin thing up out of the picture. */
export const cord = (mat, add, p, up, r, o) => add(mat, tube([p, p.clone().add(V(0, up, 0))], r, { seg: 4, sides: 18, cap: false, tile: 40, ...o }));
/** A round button, or a coin, facing d. */
export const button = (p, d, r, thick = .5) => ball(V(0, 0, 0), [r, r, r * thick], { nu: 30, nv: 18, shade: (u, v, q) => mix(.7, 1.35, step(-r, r, q.y)) }).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.clone().normalize())).translate(p.x, p.y, p.z);
/** A band of cloth round something: rows of the lathe under it, a little further out. */
export const hoop = (y, r, h, t, o = {}) => spun([[r - t, y - h], [r + t * .6, y - h], [r + t, y - h * .4], [r + t, y + h * .4], [r + t * .6, y + h], [r - t, y + h], [r - t, y - h]], { nv: 24, ...o });
