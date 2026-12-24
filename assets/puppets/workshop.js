// Shared tools for building the puppets from their picture sheets.
// Parts are written in the pixels of the sheet (2353 wide): x to the right, y down, z toward the viewer.
// finish() turns that into the scene's units, 100 px of a 2000 px sheet each, the same scale as the Weaver.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const UNIT = 117.65;
export const { PI, sin, cos, abs, max, min, exp, hypot, floor, sqrt, sign, round } = Math;
export const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const mix = (a, b, t) => a + (b - a) * t;

let seed = 7;
export const reseed = s => { seed = s; };
export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
/** Smooth 3D noise, about -1 to 1. */
export function noise(x, y = 0, z = 0) {
  const a = floor(x), b = floor(y), c = floor(z), f = t => t * t * (3 - 2 * t), u = f(x - a), v = f(y - b), w = f(z - c);
  const e = k => mix(mix(hash(a, b, c + k), hash(a + 1, b, c + k), u), mix(hash(a, b + 1, c + k), hash(a + 1, b + 1, c + k), u), v);
  return mix(e(0), e(1), w) * 2 - 1;
}

/** How finely everything is turned: 1 for a close look, less for the game. */
let fine = 1;
export const setDetail = d => { fine = d; };
export const cut = (n, least = 4) => max(min(n, least), round(n * fine));

/** A smooth curve through [x, y, y2, …] rows: at(x) gives the other columns. */
export function table(rows) {
  const n = rows[0].length - 1, X = rows.map(r => r[0]);
  return x => {
    let i = 0; while (i < X.length - 2 && x > X[i + 1]) i++;
    const t = clamp((x - X[i]) / (X[i + 1] - X[i])), h = X[i + 1] - X[i], out = [];
    for (let k = 1; k <= n; k++) {
      const p = j => rows[clamp(j, 0, X.length - 1)][k], q = j => X[clamp(j, 0, X.length - 1)];
      let s = j => { const a = q(j) - q(j - 1), b = q(j + 1) - q(j), da = a ? (p(j) - p(j - 1)) / a : 0, db = b ? (p(j + 1) - p(j)) / b : 0; return !a ? db : !b ? da : da * db <= 0 ? 0 : 2 * da * db / (da + db); };
      const m0 = s(i) * h, m1 = s(i + 1) * h, t2 = t * t, t3 = t2 * t;
      out.push((2 * t3 - 3 * t2 + 1) * p(i) + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * p(i + 1) + (t3 - t2) * m1);
    }
    return n === 1 ? out[0] : out;
  };
}

/** A sheet of points. f(u, v) gives a Vector3, both 0 to 1. `loop` closes it in u. Texture runs by true length, `tile` px a repeat. */
export function grid(nu, nv, f, o = {}) {
  const { tile = 120, shade = () => 1, wear = () => 0, loop = false, flip = false, spin = false } = o;
  const P = [], pos = [], uv = [], col = [], we = [], idx = [], W = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(loop && i === nu ? 0 : i / nu, j / nv));
  // lengths: across along the widest row, down along the middle column
  let wide = 0; for (let j = 0; j <= nv; j++) { let s = 0; for (let i = 1; i <= nu; i++) s += P[j * W + i].distanceTo(P[j * W + i - 1]); wide = max(wide, s); }
  const mid = nu >> 2; let down = [0]; for (let j = 1; j <= nv; j++) down.push(down[j - 1] + max(P[j * W + mid].distanceTo(P[(j - 1) * W + mid]), 1e-3));
  const across = loop ? max(1, round(wide / tile)) : wide / tile, ou = rnd(), ov = rnd();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = P[j * W + i], u = i / nu, v = j / nv; pos.push(p.x, p.y, p.z);
    if (spin) uv.push(ov + down[j] / tile, ou + u * across); else uv.push(ou + u * across, ov - down[j] / tile);
    const c = shade(u, v, p); col.push(c, c, c); we.push(clamp(wear(u, v, p)));
    if (i < nu && j < nv) { const k = j * W + i, m = k + W; flip ? idx.push(k, k + 1, m, k + 1, m + 1, m) : idx.push(k, m, k + 1, k + 1, m, m + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('_wear', new THREE.Float32BufferAttribute(we, 1));
  g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal, join = (a, b) => { const q = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, q.x, q.y, q.z); n.setXYZ(b, q.x, q.y, q.z); };
  if (loop) for (let j = 0; j <= nv; j++) join(j * W, j * W + nu);
  for (const j of [0, nv]) if (P[j * W].distanceTo(P[j * W + (nu >> 1)]) < .5) { const s = V(0, 0, 0); for (let i = 0; i <= nu; i++) s.add(V(n.getX(j * W + i), n.getY(j * W + i), n.getZ(j * W + i))); s.normalize(); for (let i = 0; i <= nu; i++) n.setXYZ(j * W + i, s.x, s.y, s.z); }
  return g;
}

/** Turns closed geometry right side out. */
function outward(gs) {
  let v = 0; const a = V(), b = V(), c = V();
  for (const g of gs) { const P = g.attributes.position, I = g.index; for (let k = 0; k < I.count; k += 3) { a.fromBufferAttribute(P, I.getX(k)); b.fromBufferAttribute(P, I.getX(k + 1)); c.fromBufferAttribute(P, I.getX(k + 2)); v += a.dot(b.cross(c)); } }
  if (v < 0) for (const g of gs) { const I = g.index.array; for (let k = 0; k < I.length; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; } const N = g.attributes.normal.array; for (let k = 0; k < N.length; k++) N[k] *= -1; }
  return gs;
}

/** A closed skin round an axis. at(v, angle) gives a point; angle 0 faces the viewer, a quarter turn is image right. */
export const skin = (nu, nv, at, o = {}) => grid(cut(nu, 10), cut(nv, 6), (u, v) => at(v, u * 2 * PI), { ...o, loop: true, flip: false });
export const solid = (nu, nv, at, o) => outward([skin(nu, nv, at, o)])[0];

/** Something with thickness: f(u, v) is its middle, `thick` px in all, thinned to a round lip along every edge. */
export function shell(nu, nv, f, thick, o = {}) {
  nu = cut(nu, 8); nv = cut(nv, 8);
  const e = 1e-3, N = (u, v) => { const a = clamp(u - e), b = clamp(u + e), c = clamp(v - e), d = clamp(v + e); return f(b, v).sub(f(a, v)).cross(f(u, d).sub(f(u, c))).normalize(); };
  const lip = o.lip ?? .05, open = o.open || '', h = (u, v) => { const q = t => sqrt(max(0, 1 - max(0, 1 - t / lip) ** 2)); return min(open.includes('l') ? 1 : q(u), open.includes('r') ? 1 : q(1 - u), open.includes('t') ? 1 : q(v), open.includes('b') ? 1 : q(1 - v)); };
  // rows bunch up toward the edges, where the lip turns
  const bunch = t => { const k = .5 - .5 * cos(PI * t); return mix(t, k, .75); };
  const side = s => (a, b) => { const u = bunch(a), v = bunch(b), n = N(clamp(u, .002, .998), clamp(v, .002, .998)); return f(u, v).addScaledVector(n, s * h(u, v) * thick / 2); };
  const wrap = fn => fn && ((a, b, p) => fn(bunch(a), bunch(b), p));
  const oo = { ...o, shade: wrap(o.shade) ?? (() => 1), wear: wrap(o.wear) ?? (() => 0) };
  const out = o.inside ?? 1, two = [1, -1].map(s => grid(nu, nv, side(s), { ...oo, flip: s > 0, shade: (a, b, p) => oo.shade(a, b, p) * (s === (o.face ?? 1) ? 1 : out) }));
  return outward(two);
}

/** A tube along points: radius(t, angle), px. */
export function tube(pts, radius, o = {}) {
  const straight = o.straight ?? pts.length === 2, seg = cut(o.seg ?? (straight ? 24 : 36), 5), sides = cut(o.sides ?? 18, 5), r = typeof radius === 'function' ? radius : () => radius;
  const loop = o.ring, curve = straight ? new THREE.LineCurve3(pts[0], pts[pts.length - 1]) : new THREE.CatmullRomCurve3(pts, !!loop, 'centripetal');
  const fr = curve.computeFrenetFrames(seg, !!loop), cap = !loop && o.cap !== false;
  // extra rows turn the ends in: a soft edge, or with `round` a full dome
  const K = cap ? (o.round ? 6 : 3) : 0, n = seg + 2 * K, T = j => clamp((j - K) / seg), dome = o.round ?? .16;
  return outward([grid(sides, n, (u, v) => {
    const j = round(v * n), t = T(j), i = clamp(j - K, 0, seg), a = u * 2 * PI, over = j < K ? j - K : max(0, j - K - seg), w = K ? over / K * PI / 2 : 0, k = max(1e-3, o.round ? cos(w) : cos(w) ** .5) * r(t, a);
    return curve.getPointAt(t).addScaledVector(fr.tangents[i], sin(w) * r(t, 0) * dome).addScaledVector(fr.normals[i], cos(a) * k).addScaledVector(fr.binormals[i], sin(a) * k);
  }, { tile: 90, ...o, loop: true, flip: o.flip ?? true, shade: (u, v, p) => (o.shade?.(T(round(v * n)), u, p)) ?? 1, wear: (u, v, p) => (o.wear?.(T(round(v * n)), u, p)) ?? 0 })])[0];
}
/** Radius from [t, r] stops, smooth between. */
export const turned = stops => { const f = table(stops); return t => max(.01, f(t)); };

export function ball(c, r, o = {}) {
  const [x, y, z] = Array.isArray(r) ? r : [r, r, r];
  const g = solid(o.nu ?? 32, o.nv ?? 20, (v, a) => { const q = sin(v * PI) || 1e-4, p = V(sin(a) * q * x, -cos(v * PI) * y, cos(a) * q * z); if (o.bend) o.bend(p); return p; }, { ...o, wear: typeof o.wear === 'function' ? o.wear : () => o.wear ?? 0, shade: typeof o.shade === 'function' ? o.shade : () => o.shade ?? 1 });
  if (o.turn) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.turn)));
  return g.translate(c.x, c.y, c.z);
}

/** A block with soft corners, half-sizes in px. */
export function block(c, [x, y, z], r, o = {}) {
  const n = o.n ?? 26, faces = [[V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], [V(-1, 0, 0), V(0, 1, 0), V(0, 0, -1)], [V(0, 0, -1), V(0, 1, 0), V(1, 0, 0)], [V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0)], [V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)], [V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)]], H = V(x, y, z), I = V(x - r, y - r, z - r);
  const sq = t => { const k = t * 2 - 1; return sign(k) * (1 - (1 - abs(k)) ** 1.8); };
  return faces.map(([a, b, d]) => {
    const g = grid(cut(n, 5), cut(n, 5), (u, v) => {
      const p = V(0, 0, 0).addScaledVector(a, sq(u)).addScaledVector(b, sq(v)).add(d).multiply(H), q = p.clone().clamp(I.clone().negate(), I), e = p.clone().sub(q); if (e.lengthSq()) q.addScaledVector(e.normalize(), r); o.bend?.(q); return q;
    }, { ...o, flip: true });
    if (o.turn) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.turn)));
    return g.translate(c.x, c.y, c.z);
  });
}

/** A soft edge round something set into a surface: at(angle) gives the points. */
export const rim = (at, r, o = {}) => tube(Array.from({ length: 32 }, (_, i) => at(i / 32 * 2 * PI)), r, { ring: true, seg: 72, sides: 10, ...o });

/** A hinge pin's two heads, on either side of p along `axis`. */
export const pins = (p, axis, half, r = 6) => [-1, 1].map(s => ball(p.clone().addScaledVector(axis, half * s), r, { nu: 12, nv: 8, wear: .3 }));

/** Loose hairs over a surface: at() gives { p, n }, a random spot and the way out of it. */
export function hairs(n, at, len, o = {}) {
  const out = []; n = round(n * min(1, fine * 1.4));
  for (let i = 0; i < n; i++) {
    const { p, n: d } = at(), t = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(d).normalize(), l = len * rnd(.35, 1), up = o.up ?? .45;
    if (o.lie) t.lerp(o.lie, .75).normalize();
    out.push(tube([p.clone().addScaledVector(d, -1), p.clone().addScaledVector(d, l * up * .7).addScaledVector(t, l * .4), p.clone().addScaledVector(d, l * up * rnd(.5, 1.2)).addScaledVector(t, l)], t => (o.r ?? .55) * (1 - t * .7), { seg: 5, sides: 3, cap: false, tile: 60 }));
  }
  return out;
}
/** Random spots on geometries. */
export function spots(...gs) {
  const at = gs.map(g => g.index.count / 3), all = at.reduce((a, b) => a + b, 0), a = V(), b = V(), c = V();
  return () => {
    for (;;) {
      let k = floor(rnd() * all), i = 0; while (k >= at[i]) k -= at[i++];
      const g = gs[i], P = g.attributes.position, I = g.index; a.fromBufferAttribute(P, I.getX(k * 3)); b.fromBufferAttribute(P, I.getX(k * 3 + 1)); c.fromBufferAttribute(P, I.getX(k * 3 + 2));
      const n = b.clone().sub(a).cross(c.clone().sub(a)), area = n.length(); if (area < 1e-6 || rnd() * (g._big ??= bigOf(g)) > area) continue;
      return { p: a.clone().add(b).add(c).divideScalar(3), n: n.normalize() };
    }
  };
}
function bigOf(g) { const P = g.attributes.position, I = g.index, a = V(), b = V(), c = V(); let m = 0; for (let k = 0; k < I.count; k += 3) { a.fromBufferAttribute(P, I.getX(k)); b.fromBufferAttribute(P, I.getX(k + 1)); c.fromBufferAttribute(P, I.getX(k + 2)); m = max(m, b.sub(a).cross(c.sub(a)).length()); } return m; }

/** Cuts a hole: drops every triangle whose middle passes the test. */
export function punch(g, test) {
  const P = g.attributes.position, I = g.index.array, keep = [], m = V();
  for (let k = 0; k < I.length; k += 3) { m.set(0, 0, 0); for (let j = 0; j < 3; j++) m.add(V(P.getX(I[k + j]), P.getY(I[k + j]), P.getZ(I[k + j]))); if (!test(m.divideScalar(3))) keep.push(I[k], I[k + 1], I[k + 2]); }
  g.setIndex(keep); return g;
}

/** Starts a puppet. (cx, cy) is the sheet pixel that becomes its origin. */
export function puppet(name, cx, cy, mats) {
  const root = new THREE.Group(); root.name = name;
  const bones = { root }, pivot = { root: V(0, 0, 0) }, bins = new Map(); let on = 'root';
  /** A sheet pixel, and how far toward the viewer. */
  const at = (x, y, z = 0) => V(x - cx, cy - y, z);
  /** Goes on with a bone, made the first time it is named. */
  const bone = (n, parent, p) => {
    if (!bones[n]) { const b = bones[n] = new THREE.Group(); b.name = n; pivot[n] = p.clone(); bones[parent].add(b); b.position.copy(p).sub(pivot[parent]).divideScalar(UNIT); }
    on = n; return bones[n];
  };
  const add = (mat, ...gs) => { const k = `${on}|${mat}`; if (!mats[mat]) throw Error(`No surface called ${mat}`); if (!bins.has(k)) bins.set(k, { bone: on, mat, g: [] }); bins.get(k).g.push(...gs.flat()); };
  const finish = () => {
    let count = 0;
    for (const { bone: b, mat, g } of bins.values()) {
      const m = g.length > 1 ? mergeGeometries(g) : g[0], p = pivot[b]; m.translate(-p.x, -p.y, -p.z).scale(1 / UNIT, 1 / UNIT, 1 / UNIT);
      const mesh = new THREE.Mesh(m, mats[mat]); mesh.name = `${b}.${mat}`; mesh.castShadow = mesh.receiveShadow = true; bones[b].add(mesh); count += m.index.count / 3;
    }
    root.userData = { ...root.userData, bones, triangles: count, meshes: bins.size }; return root;
  };
  return { root, at, bone, add, finish, bones };
}
