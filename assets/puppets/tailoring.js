// What the hotel's residents have in common: eyes that look, lids, limbs of two or three joints, and somebody to do up their buttons.
// They are cut at 100 px to one unit of the shaft, y up, looking out at the viewer or along x.
import * as THREE from 'three';
import { V, PI, sin, cos, abs, max, sqrt, step, mix, cut, grid, solid, tube, turned, ball, puppet, reseed, setDetail } from './workshop.js';

const FRONT = V(0, 0, 1);
/** Starts one of them. `seed` keeps its loose ends where they were. */
export const fitting = (name, mats, detail, seed) => { setDetail(detail); reseed(seed); return puppet(name, 0, 0, mats); };
export const facing = (g, d) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(FRONT, d.clone().normalize()));

/** An eye, and a lid over it if it has a surface for one. The joints `eyeID` and `lidID` look along their own z, so a turn about x is up and down. */
export function eye({ add, bone, bones }, id, parent, c, r, to, { lid, white = 'glass', iris = .6 } = {}) {
  const put = (name, mat, g) => { bone(name, parent, c); bones[name].quaternion.setFromUnitVectors(FRONT, to.clone().normalize()); add(mat, g.translate(c.x, c.y, c.z)); };
  put(`eye${id}`, white, ball(V(), r, { nu: 120, nv: 80 }));
  put(`eye${id}`, 'pupil', ball(V(0, 0, r * .58), [r * iris, r * iris, r * .5], { nu: 100, nv: 60 }));
  put(`eye${id}`, 'spark', ball(V(r * .22, r * .3, r * .98), [r * .17, r * .17, r * .08], { nu: 6, nv: 4 }));
  if (lid) put(`lid${id}`, lid, solid(110, 60, (v, a) => { const w = v * PI * .5, q = r * 1.1; return V(sin(a) * sin(w) * q, cos(w) * q, cos(a) * sin(w) * q); }));
}

/** A limb of as many joints as there are gaps between the points: each takes its own radii and what it is made of. Returns the name of the last. */
export function limb({ add, bone }, id, parent, points, parts) {
  let on = parent;
  parts.forEach(({ mat, name, r, sides = 50, seg = 40, ...o }, i) => {
    const [a, b] = [points[i], points[i + 1]], n = `${name}${id}`; bone(n, on, a); on = n;
    add(mat, tube([a, b], typeof r === 'number' ? r : turned(r), { sides, seg, cap: false, ...o }));
  });
  return on;
}

/** A ring of a body that laps over the one behind: from a to b, r(angle) out from the middle, `flare` more at its free edge. */
export const lap = (a, b, across, deep, { flare = 4, bow = 0, side = V(1, 0, 0), nu = 160, nv = 70, ...o } = {}) => {
  const d = b.clone().sub(a), l = d.length(); d.normalize(); const out = d.clone().cross(side).normalize();
  return solid(nu, nv, (v, ang) => { const k = v < .12 ? sqrt(v / .12) * .86 : v > .9 ? sqrt(max(0, 1 - ((v - .9) / .1) ** 2)) : mix(.86, 1, step(.12, .8, v)), q = k * (1 + flare / across * step(.3, .9, v)); return a.clone().addScaledVector(d, l * v + bow * v * v * cos(ang) ** 2).addScaledVector(side, sin(ang) * across * q).addScaledVector(out, cos(ang) * deep * q); }, o);
};

/** A ball with only as many corners as it needs, for whoever has dozens. */
export const bead = (c, [x, y, z], nu = 70, nv = 40, bend) => grid(cut(nu, 6), cut(nv, 4), (u, v) => { const a = u * 2 * PI, q = sin(v * PI) || 1e-4, p = V(sin(a) * q * x, -cos(v * PI) * y, cos(a) * q * z); bend?.(p); return p.add(c); }, { loop: true, tile: 70 });
/** A button lying on whatever faces `n`, with thread through its holes. */
export function button({ add }, c, r, n, mat, thread) {
  const lay = g => facing(g, n).translate(c.x, c.y, c.z);
  add(mat, lay(bead(V(), [r, r, r * .34], 100, 50)));
  if (thread) { add(mat, lay(tube(Array.from({ length: 16 }, (_, i) => V(cos(i / 8 * PI) * r * .86, sin(i / 8 * PI) * r * .86, r * .2)), r * .15, { ring: true, seg: 140, sides: 40 }))); for (const s of [-1, 1]) add(thread, lay(tube([V(-r * .32, s * r * .32, r * .3), V(0, 0, r * .46), V(r * .32, -s * r * .32, r * .3)], r * .11, { seg: 30, sides: 30, cap: false }))); }
}

/** A flat strip along points, `w` wide, lying across `side`. */
export const strip = (pts, w, side, o = {}) => { const c = new THREE.CatmullRomCurve3(pts), k = typeof w === 'function' ? w : () => w; return ['a', 'b'].map((_, i) => grid(cut(o.nu ?? 20, 2), cut(o.nv ?? 100, 6), (u, v) => c.getPointAt(v).addScaledVector(side, (u - .5) * k(v)), { tile: 90, ...o, flip: !!i })); };
/** A tuft of lint: a ball of nothing much. */
export const lint = (c, r) => { const k = abs(sin(c.x * 3 + c.y * 7)) * 9; return ball(c, r, { nu: 100, nv: 60, bend: p => p.multiplyScalar(1 + .28 * sin(p.x / r * 4 + k) * cos(p.y / r * 5 + k)) }); };

/** What most of them wear, brought up a little from the squares it is painted on. */
export const wardrobe = ({ eyes }) => ({ ...eyes, spark: new THREE.MeshBasicMaterial({ color: '#fff4ea' }) });
/** Less of a mirror than its sheet says. */
export const dull = (m, metal) => { m.metalness = metal; return m; };
