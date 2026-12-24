// The Weaver as a puppet, built to match the NB3 puppet sheet.
// One unit is 100 px of that sheet (2000 px wide). Origin is the middle of the thimble, +z is her front.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const { PI, sin, cos, abs, max, min, exp, hypot, floor } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };

// Smooth 3D noise, about -1 to 1
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
function noise(x, y, z) {
  const a = floor(x), b = floor(y), c = floor(z), f = t => t * t * (3 - 2 * t);
  const u = f(x - a), v = f(y - b), w = f(z - c), L = (p, q, t) => p + (q - p) * t;
  const e = k => L(L(hash(a, b, c + k), hash(a + 1, b, c + k), u), L(hash(a, b + 1, c + k), hash(a + 1, b + 1, c + k), u), v);
  return L(e(0), e(1), w) * 2 - 1;
}

/** How finely everything is turned: 1 for a close look, less for the game, where she is a hand high on the screen. */
let fine = 1;
const cut = (n, least) => max(min(n, least), Math.round(n * fine));

// Every geometry carries: color (dirt and shade, multiplies the texture) and _wear (0 base tile, 1 worn tile)
function geo(pos, uv, idx, col, wear) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col.flatMap(c => [c, c, c]), 3));
  g.setAttribute('_wear', new THREE.Float32BufferAttribute(wear, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A tube along points. radius, wear and shade are functions of t (0 to 1) and angle.
function tube(pts, radius, o = {}) {
  const { wear = () => 0, shade = () => 1, tile = 1.2, straight = false, around = 1, cap = true } = o, seg = cut(o.seg ?? 24, o.least ?? 6), sides = cut(o.sides ?? 14, 5);
  const loop = !straight && pts.length > 5 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-3;
  const curve = loop ? new THREE.CatmullRomCurve3(pts.slice(0, -1), true, 'centripetal') : straight ? new THREE.LineCurve3(pts[0], pts[pts.length - 1]) : new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  let len = curve.getLength(); const fr = curve.computeFrenetFrames(seg, loop);
  if (loop) len = max(1, Math.round(len / tile)) * tile;
  const pos = [], uv = [], col = [], we = [], idx = [], off = rnd();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * PI * 2, r = (cap && (i === 0 || i === seg)) ? 1e-4 : radius(t, a);
      const x = p.x + (N.x * cos(a) + B.x * sin(a)) * r, y = p.y + (N.y * cos(a) + B.y * sin(a)) * r, z = p.z + (N.z * cos(a) + B.z * sin(a)) * r;
      pos.push(x, y, z); if (o.silk) uv.push(off + t * len / tile, (floor(off * 57) + j / sides * 2) / 57); else uv.push(off + j / sides * around, off + t * len / tile);
      col.push(shade(t, a)); we.push(clamp(wear(t, a, x, y, z)));
      if (i < seg && j < sides) { const k = i * (sides + 1) + j, m = k + sides + 1; idx.push(k, k + 1, m, k + 1, m + 1, m); }
    }
  }
  const g = geo(pos, uv, idx, col, we);
  // close the shading seam where the tube meets itself
  const n = g.attributes.normal;
  for (let i = 0; i <= seg; i++) {
    const a = i * (sides + 1), b = a + sides, q = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, q.x, q.y, q.z); n.setXYZ(b, q.x, q.y, q.z);
  }
  if (loop) for (let j = 0; j <= sides; j++) {
    const b = seg * (sides + 1) + j, q = V(n.getX(j) + n.getX(b), n.getY(j) + n.getY(b), n.getZ(j) + n.getZ(b)).normalize();
    n.setXYZ(j, q.x, q.y, q.z); n.setXYZ(b, q.x, q.y, q.z);
  }
  return g;
}

// Radius from a list of [t, r] stops
const turn = stops => t => {
  let i = 1; while (i < stops.length - 1 && t > stops[i][0]) i++;
  const [a, p] = stops[i - 1], [b, q] = stops[i];
  return p + (q - p) * step(a, b, t);
};

function ball(c, r, o = {}) {
  const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r];
  const g = new THREE.SphereGeometry(1, cut(o.seg || 28, 10), cut(o.rows || 18, 7));
  if (o.tilt) g.rotateX(PI / 2);
  g.scale(rx, ry, rz); g.translate(c.x, c.y, c.z);
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(o.shade ?? 1), 3));
  g.setAttribute('_wear', new THREE.Float32BufferAttribute(new Array(n).fill(o.wear ?? 0), 1));
  g.computeVertexNormals();
  return g;
}

// A solid cut from flat planes with softened edges: [azimuth, elevation, distance]. Edges come out worn.
function carve(planes, o = {}) {
  const { soft = 60, tile = 1.6, bend = () => 0, wearEdge = 0.9, rough = 0.006, edge = 0.045 } = o, nu = cut(o.nu ?? 220, 24), nv = cut(o.nv ?? 130, 16);
  const P = planes.map(([az, el, d]) => { az *= PI / 180; el *= PI / 180; return [sin(az) * cos(el), sin(el), cos(az) * cos(el), d]; });
  const pos = [], uv = [], col = [], we = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const th = i / nu * PI * 2 - PI, ph = (j / nv - 0.5) * PI * 0.998;
    const x = sin(th) * cos(ph), y = sin(ph), z = cos(th) * cos(ph);
    let a = 0, b = 0, s = 0;
    for (const [nx, ny, nz, d] of P) {
      const k = (nx * x + ny * y + nz * z) / d;
      if (k > a) { b = a; a = k; } else if (k > b) b = k;
      if (k > 0) s += k ** soft;
    }
    let r = 1 / s ** (1 / soft);
    const e = exp(-(((a - b) / a / edge) ** 2));           // 1 on an edge
    const px = x * r, py = y * r, pz = z * r;
    const n1 = noise(px * 5, py * 5, pz * 5), n2 = noise(px * 16 + 9, py * 16, pz * 16);
    const q = bend(px, py, pz, th);                          // { d: push in, w: extra wear, s: shade }
    r += n1 * rough * 1.6 + n2 * rough - (q.d || 0);
    pos.push(x * r, y * r, z * r);
    if (o.flat) uv.push((px + pz * .5) / tile, (py + pz * .8) / tile); else uv.push(th / (PI * 2) * 3, py / tile);
    we.push(clamp(e * wearEdge * step(-0.35, 0.5, n1 + n2 * 0.6) + (q.w || 0)));
    col.push(q.s ?? 1);
    if (i < nu && j < nv) { const k = j * (nu + 1) + i, m = k + nu + 1; idx.push(k, k + 1, m, k + 1, m + 1, m); }
  }
  return geo(pos, uv, idx, col, we);
}

export function build(mats, detail = 1) {
  fine = detail;
  const parts = {}, root = new THREE.Group(); root.name = 'Weaver';
  root.userData = { legs: {}, eyes: [], bones: {} };
  // `on` is the bone that whatever is added next moves with (see moves/puppet.js)
  let on = 'body';
  const add = (name, mat, ...g) => { for (const x of g) x.userData.bone = on; ((parts[name] ??= { mat, g: [] }).g).push(...g); };

  /* ---------- legs ---------- */
  // x is out to the side, z from the turn between the front and three-quarter views
  const LEGS = [
    { hip: [.67, .49, .20], knee: [1.76, 2.18, .92], ankle: [1.11, 4.13, .45], foot: [.25, 5.02, .10], claw: [-.35, 1, .1], bow: .10 },
    { hip: [.86, .13, -.05], knee: [2.32, .53, .42], ankle: [2.42, 1.64, -.37], foot: [1.93, 2.34, -.78], claw: [-.12, 1, 0], bow: .08 },
    { hip: [.96, -.32, -.05], knee: [2.50, -1.07, .30], ankle: [2.43, -2.72, -.40], foot: [1.79, -3.62, -.92], claw: [-.18, -1, 0], bow: .12 },
    { hip: [.76, -.68, .12], knee: [1.92, -2.32, .97], ankle: [1.06, -4.27, .52], foot: [.17, -5.20, -.12], claw: [-.12, -1, .1], bow: .14 },
  ];
  const femur = turn([[0, .06], [.02, .10], [.045, .10], [.06, .075], [.09, .078], [.30, .125], [.60, .088], [.88, .115], [.965, .142], [.99, .13], [1, .10]]);
  const tibia = turn([[0, .08], [.012, .105], [.035, .105], [.05, .088], [.22, .122], [.60, .092], [.90, .095], [.965, .110], [.99, .10], [1, .06]]);
  const tarsus = turn([[0, .045], [.03, .065], [.5, .050], [.90, .046], [.94, .082], [.985, .078], [1, .05]]);
  const rub = (ends, belly) => (t, a, x, y, z) => {
    const n = noise(x * 6, y * 6, z * 6) * .5 + noise(x * 22, y * 22, z * 22) * .35;
    return max(...ends.map(([c, w]) => exp(-(((t - c) / w) ** 2)))) * (.85 + n) + (belly ? exp(-(((t - belly) / .07) ** 2)) * max(0, .35 + n * 1.3) : 0);
  };
  function bristles(a, b, n, len, r, m) {
    const path = m && new THREE.CatmullRomCurve3([a, m, b], false, 'centripetal');
    const d = b.clone().sub(a).normalize();
    for (let i = 0; i < n; i++) {
      const k = rnd(.12, .92), p = path ? path.getPointAt(k) : a.clone().lerp(b, k), s = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(d).normalize();
      const q = p.clone().addScaledVector(s, r + len * rnd(.6, 1.1)).addScaledVector(d, len * rnd(.2, .7));
      add('bristles', 'thread', tube([p.clone().addScaledVector(s, r * .6), q], t => .0055 * (1 - t) + .001, { seg: 3, sides: 4, straight: true, cap: false }));
    }
  }
  for (const side of [-1, 1]) for (const [row, L] of LEGS.entries()) {
    const leg = `leg${(side < 0 ? 0 : 4) + 3 - row}`;       // numbered as in the game
    const at = p => V(p[0] * side, p[1], p[2]);
    const hip = at(L.hip), knee = at(L.knee), ankle = at(L.ankle), foot = at(L.foot);
    const d1 = knee.clone().sub(hip).normalize(), d2 = ankle.clone().sub(knee).normalize();
    root.userData.legs[leg] = { hip, knee, ankle, foot };
    // socket, ball, thigh
    on = `${leg}.socket`;
    const inner = hip.clone().addScaledVector(d1, -.26);
    add('sockets', 'metal', tube([inner, hip.clone().addScaledVector(d1, -.04)], turn([[0, .13], [.7, .125], [.85, .14], [1, .135]]), { straight: true, sides: 22, wear: t => t > .8 ? .8 : .12 }));
    on = `${leg}.thigh`;
    add('legs', 'wood', ball(hip, .118, { wear: .15 }));
    const f0 = hip.clone().addScaledVector(d1, .06), f1 = knee.clone().addScaledVector(d1, -.07);
    add('legs', 'wood', tube([f0, f1], femur, { straight: true, seg: 90, sides: 22, wear: rub([[.965, .045]], .30) }));
    // knee: ball with a brass pin through it
    add('legs', 'wood', ball(knee, .108, { wear: .5 }));
    const pin = d1.clone().cross(d2).normalize(); if (pin.z < 0) pin.negate();
    for (const s of [-1, 1]) add('brass', 'brass', ball(knee.clone().addScaledVector(pin, .1 * s), .027, { seg: 12, rows: 8 }));
    bristles(hip, knee, 7, .10, .10);
    // shin
    on = `${leg}.shin`;
    const s0 = knee.clone().addScaledVector(d2, .07);
    add('legs', 'wood', tube([s0, ankle], tibia, { straight: true, seg: 90, sides: 22, wear: rub([[.02, .035], [.965, .035]], .24) }));
    bristles(knee, ankle, 10, .12, .10);
    // last joint, slightly bowed
    on = `${leg}.needle`;
    const mid = ankle.clone().lerp(foot, .52).add(V(L.bow * side, 0, .02));
    add('legs', 'wood', tube([ankle.clone().addScaledVector(d2, -.03), mid, foot], tarsus, { seg: 46, sides: 16, wear: rub([[.93, .02]], 0) }));
    // two bone hooks
    const c = V(L.claw[0] * side, L.claw[1], L.claw[2]).normalize(), out = V(side * abs(c.y), -c.x * side * c.y, 0).normalize();
    for (const s of [-1, 1]) {
      const p0 = foot.clone().addScaledVector(out, .03 * s), p1 = p0.clone().addScaledVector(c, .13).addScaledVector(out, .040 * s).add(V(0, 0, .03 * s)), p2 = p0.clone().addScaledVector(c, .27).addScaledVector(out, .0 * s);
      add('hooks', 'bone', tube([p0, p1, p2], t => .038 * (1 - t) ** .7 + .003, { seg: 16, sides: 10, tile: .5 }));
    }
    bristles(ankle, foot, 7, .08, .05, mid);
  }

  /* ---------- thimble ---------- */
  on = 'body';
  const T = [[0, 90, .60], [0, -90, .64]];
  for (const [a, d] of [[-78, .84], [-30, .74], [12, .73], [52, .78], [88, .84]]) T.push([a, 0, d]);
  for (const [a, e, d] of [[-62, 30, .80], [-14, 34, .74], [34, 28, .75], [80, 30, .80], [-50, -30, .77], [2, -34, .74], [56, -30, .76], [88, -28, .78], [-88, -28, .79]]) T.push([a, e, d]);
  for (let a = 106; a <= 254; a += 14) { T.push([a, 0, .74 + .08 * abs(cos((a - 90) / 180 * PI))]); T.push([a, 32, .72 + .06 * abs(cos((a - 90) / 180 * PI))], [a, -30, .71 + .06 * abs(cos((a - 90) / 180 * PI))]); }
  const G = .112;
  const thimble = carve(T, {
    nu: 640, nv: 300, tile: 1.4, soft: 130, rough: .003, edge: .016, wearEdge: .7,
    bend(x, y, z, th) {
      const u = th * .80, v = y, row = Math.round((v + .02) / (G * .866)), cx = (Math.round(u / G - (row & 1) / 2) + (row & 1) / 2) * G, cy = row * G * .866 - .02;
      const on = step(1.75, 1.6, abs(th)) * step(-.50, -.46, cy) * step(.18 - .24 * step(.35, .75, abs(th + .1)), .14 - .24 * step(.35, .75, abs(th + .1)), cy), d = hypot(u - cx, v - cy);
      const cup = on * step(.045, .010, d), rim = on * exp(-(((d - .047) / .007) ** 2));
      const seam = exp(-(((abs(th) - PI) / .018) ** 2));
      const dent = noise(x * 2.2 + 4, y * 2.2, z * 2.2);
      return { d: cup * .034 + seam * .022 + max(0, dent - .25) * .06, w: rim * .8 * step(-.5, .4, noise(x * 4, y * 4, z * 4)), s: 1 - cup * .55 - seam * .6 };
    },
  });
  add('thimble', 'metal', thimble);
  const ring = (y, rx, rz, r, wear) => { const p = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * PI * 2; p.push(V(sin(a) * rx, y, cos(a) * rz)); } return tube(p, () => r, { seg: 96, sides: 12, cap: false, wear: (t, a, x, yy, z) => wear + noise(x * 9, yy * 9, z * 9) * .4 }); };
  add('thimble', 'metal', ring(.585, .56, .50, .052, .45), ring(-.625, .57, .52, .055, .5));
  for (let i = 0; i < 13; i++) for (const s of [-1, 1]) { const y = .45 - i * .075, R = .735 - max(0, abs(y) - .2) * .55; add('stitches', 'thread', tube([V(s * .045, y - .02, -R - .004), V(s * .045, y + .02, -R - .004)], () => .011, { seg: 4, sides: 6, straight: true })); }
  add('neck', 'wood', tube([V(0, .55), V(0, .98)], turn([[0, .3], [.3, .3], [.4, .33], [.6, .33], [.7, .3], [1, .34]]), { straight: true, sides: 28 }));

  /* ---------- three dressmaker's pins, stuck in her left side ---------- */
  for (const [p, q] of [[[.42, .20, .56], [.86, .52, .92]], [[.55, .06, .52], [1.10, .20, .90]], [[.52, -.10, .54], [1.08, -.20, .92]]]) {
    const a = V(...p), b = V(...q), d = b.clone().sub(a).normalize();
    add('pins', 'pin', tube([a.clone().addScaledVector(d, -.15), b], () => .017, { straight: true, sides: 10, wear: t => t * .5 }), ball(b, .062, { wear: .55 }));
  }

  /* ---------- hood and brows ---------- */
  on = 'head';
  const move = (g, m) => g.applyMatrix4(m);
  const M = (p, e = [0, 0, 0]) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)), V(1, 1, 1));
  const hood = carve([
    [0, 90, .46], [0, -66, .53],
    [-30, 22, .60], [26, 20, .59], [-74, 20, .54], [72, 22, .54], [-115, 18, .54], [118, 20, .54], [-160, 16, .52], [158, 18, .52],
    [-4, 50, .55], [-58, 52, .50], [54, 50, .50], [180, 48, .52], [-120, 50, .5], [118, 48, .5],
    [0, -14, .70], [-50, -12, .70], [50, -12, .70],
  ], { nu: 420, nv: 240, tile: 1.3, soft: 140, rough: .005, wearEdge: .9, edge: .022, bend: (x, y, z, th) => { const s = exp(-(((abs(th) - PI) / .035) ** 2)); return { d: s * .05, s: 1 - s * .7 }; } });
  add('hood', 'hood', move(hood, M([0, -.86, .50], [.06, 0, 0])));
  for (const s of [-1, 1]) {
    on = `brow${s}`;
    const brow = carve([[0, 6, .17], [180, 0, .20], [90, 0, .44], [-90, 0, .44], [0, 90, .15], [0, -90, .15], [22, 38, .19], [-30, 42, .185], [60, 10, .40], [-62, -8, .41], [10, -40, .19], [80, 40, .40], [-80, 36, .40]],
      { nu: 260, nv: 150, flat: true, tile: 1, soft: 120, rough: .005, wearEdge: 1, edge: .035 });
    add('brows', 'brow', move(brow, M([.42 * s, -1.120 + (s > 0 ? .012 : 0), 1.055], [.10, .42 * s, -.23 * s])));
  }
  on = 'head';
  const lace = (a, b, r = .012) => add('lacing', 'thread', tube([V(...a), V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + (a[2] > 0 ? .02 : -.02)), V(...b)], () => r, { seg: 8, sides: 7 }));
  for (let i = 0; i < 3; i++) { const y = -.88 - i * .19, z = q => .5 - (.545 - .31 * (q + .86)) / .95 - .02; lace([-.11, y, z(y)], [.11, y - .13, z(y - .13)]); lace([.11, y, z(y)], [-.11, y - .13, z(y - .13)]); }
  for (const [y1, y2] of [[-1.0, -1.09], [-1.08, -1.0], [-1.05, -1.05]]) lace([-.12, y1, 1.235], [.12, y2, 1.235], .010);

  /* ---------- face ---------- */
  const F = V(0, -1.40, .72), FR = [.66, .27, .40];
  add('face', 'face', ball(F, FR, { seg: 48, rows: 32 }));
  const onFace = (x, y) => { const u = x / FR[0], v = (y - F.y) / FR[1]; return F.z + FR[2] * Math.sqrt(max(.02, 1 - u * u - v * v)); };
  // eight eyes: two great, three small on each side
  for (const s of [-1, 1]) for (const [x, y, r] of [[.185, -1.42, s < 0 ? .152 : .145], [.405, -1.47, .064], [.432, -1.345, .046], [.525, -1.405, .052]]) {
    const z = onFace(x, y) - (r > .1 ? .015 : 0);
    const which = root.userData.eyes.length, globe = ball(V(x * s, y, z), r, { seg: 40, rows: 28, tilt: true }), gp = globe.attributes.position, dir = new Float32Array(gp.count * 4);
    for (let i = 0; i < gp.count; i++) dir.set([(gp.getX(i) - x * s) / r, (gp.getY(i) - y) / r, (gp.getZ(i) - z) / r, which], i * 4);
    globe.setAttribute('_eye', new THREE.BufferAttribute(dir, 4));      // which way each bit of it faces, for the pupil (materials.js)
    on = `eye${which}`; add('eyes', 'eye', globe); on = 'head';
    const c = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * PI * 2; c.push(V(x * s + cos(a) * r * 1.03, y + sin(a) * r * 1.03, z + r * .18)); }
    add('lids', 'wood', tube(c, () => r * .13 + .006, { seg: 40, sides: 8, cap: false, wear: () => .35 }));
    // two shutters, upper and lower, turned away inside her head until she needs them
    for (const [bone, out] of [['lid', 1.055], ['low', 1.045]]) {
      const lid = new THREE.SphereGeometry(r * out, cut(28, 12), cut(14, 6), 0, PI * 2, 0, PI / 2); lid.rotateX(-PI / 2); lid.translate(x * s, y, z);
      // the hood's own walnut, a touch lighter than the socket, so that a shut eye is never taken for a dark one
      const n = lid.attributes.position.count; lid.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(1.8), 3)); lid.setAttribute('_wear', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
      on = `${bone}${which}`; add('shutters', 'hood', lid);
      // a pale line along the edge that closes, and on the upper one a crease that hangs in a curve once it is down. Both are out of sight while she is awake
      const line = (at, k) => add('creases', 'bone', tube(Array.from({ length: 13 }, (_, i) => at((i - 6) / 6)), t => r * k * (.35 + .65 * sin(t * PI)) + .0015, { seg: 26, sides: 8, shade: () => 1.15 }));
      line(u => { const a = u * 1.35; return V(x * s + sin(a) * r * out, y + (bone === 'lid' ? 1 : -1) * cos(a) * r * out, z); }, .035);
      if (bone === 'lid') line(u => { const a = u * .74, b = .46 - .52 * u * u, c = Math.sqrt(max(0, 1 - a * a - b * b)); return V(x * s + a * r * 1.07, y + b * r * 1.07, z - c * r * 1.07); }, .075);
      on = 'head';
    }
    root.userData.eyes.push(V(x * s, y, z));
  }
  for (const s of [-1, 1]) {
    // jaw: ringed root, then the horn
    on = `jaw${s}`;
    add('jaws', 'wood', tube([V(.31 * s, -1.50, .92), V(.345 * s, -1.62, 1.02), V(.35 * s, -1.75, 1.05)], t => .098 - t * .022 + .013 * abs(sin(t * PI * 5)), { seg: 60, sides: 20, wear: t => .25 + .5 * abs(sin(t * PI * 5)) ** 4 }));
    add('fangs', 'horn', tube([V(.35 * s, -1.70, 1.045), V(.345 * s, -1.90, 1.09), V(.30 * s, -2.05, 1.08), V(.235 * s, -2.17, 1.02)], t => .068 * (1 - t) ** .62 + .004, { seg: 40, sides: 18, tile: .8 }));
    on = 'head';
    // mouth arm: two turned joints, a knuckle, a wooden needle
    add('jaws', 'wood', tube([V(.50 * s, -1.53, .80), V(.62 * s, -1.60, .92), V(.70 * s, -1.66, 1.0)], turn([[0, .05], [.3, .06], [.45, .045], [.6, .062], [.75, .048], [1, .055]]), { seg: 36, sides: 14, wear: () => .2 }));
    on = `palp${s}`;
    add('jaws', 'wood', tube([V(.735 * s, -1.60, 1.0), V(.665 * s, -1.755, 1.02)], turn([[0, .062], [.14, .084], [.40, .078], [.60, .078], [.86, .084], [1, .062]]), { straight: true, seg: 40, sides: 16, wear: t => .25 + .5 * abs(t - .5) }));
    add('needles', 'peg', tube([V(.70 * s, -1.70, .955 + .022 * s), V(-.14 * s, -2.12, .945 + .022 * s)], t => .034 - t * .020, { straight: true, seg: 20, sides: 12, tile: .9 }));
  }
  on = 'whiskers';
  for (let i = 0; i < 13; i++) { const u = (i - 6) / 6; add('beard', 'wood', tube([V(u * .13, -1.57, 1.02), V(u * .20, -1.66, 1.07), V(u * .24 , -1.76 + .07 * abs(u) , 1.06 + rnd(-.03, .03))], t => .017 * (1 - t) + .003, { seg: 8, sides: 6, wear: () => .7 })); }

  /* ---------- the spool ---------- */
  on = 'spool';
  const C = V(0, 1.96), S = V(1.13, 1.16, 1.12);
  add('spool core', 'mat', (() => {
    const g = ball(C, [S.x * 1.005, S.y * 1.005, S.z * 1.005], { seg: 90, rows: 60 }), p = g.attributes.position, c = g.attributes.color, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const n = noise(p.getX(i) * 3, p.getY(i) * 3, p.getZ(i) * 3), k = .5 + n * .2; c.setXYZ(i, k, k, k); uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 2); }
    return g;
  })());
  // a band is several strands wound side by side; n is the axis they are wound around
  function band(n, offset, count, lift, o = {}) {
    n = V(...n).normalize();
    const u = V(0, 1, .13).cross(n).normalize(), v = n.clone().cross(u), w = o.w ?? .046, seg = o.seg ?? 110;
    const dirt = o.dirt ?? rnd(.62, 1);
    for (let k = 0; k < count; k++) {
      const s0 = offset + (k - (count - 1) / 2) * w, r = (o.r ?? .025) * rnd(.86, 1.12), ph = rnd(0, 99), l = lift + rnd(0, .008);
      const pts = [];
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * PI * 2, wob = noise(cos(a) * 1.6 + ph, sin(a) * 1.6, k * .15 + ph) * .022, s = s0 + wob;
        const R = Math.sqrt(max(.01, 1 - s * s)) * (1 + l + noise(cos(a) * 3, sin(a) * 3, ph) * .006);
        pts.push(V((u.x * cos(a) + v.x * sin(a)) * R + n.x * s, (u.y * cos(a) + v.y * sin(a)) * R + n.y * s, (u.z * cos(a) + v.z * sin(a)) * R + n.z * s).multiply(S).add(C));
      }
      const g = tube(pts, () => r, { seg, sides: 6, cap: false, silk: true, tile: .8, shade: () => 1 });
      const edge = count > 2 ? 1 - .26 * abs((k - (count - 1) / 2) / ((count - 1) / 2)) ** 3 : 1;
      const c = g.attributes.color, p = g.attributes.position;
      for (let i = 0; i < c.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = clamp(edge * dirt * (.88 + .42 * noise(x * 2.3, y * 2.3, z * 2.3) + .16 * noise(x * 8, y * 8, z * 8)) - step(1.25, .82, y) * .28, .22, 1); c.setXYZ(i, q, q, q); }
      add('silk', 'silk', g);
    }
  }
  for (let i = 0; i < 26; i++) { const a = i * 2.399 + .4, tilt = rnd(.15, 1.05); band([sin(a) * sin(tilt), cos(tilt), cos(a) * sin(tilt)], rnd(-.62, .62), 4 + floor(rnd(0, 4)), i * .0030, { dirt: rnd(.40, 1) }); }
  for (let i = 0; i < 6; i++) band([rnd(-.2, .2), 1, rnd(-.2, .2)], -.80 + i * .06, 3, .075, { dirt: .5 });
  // the bands that read in the front view
  band([.58, .80, .10], .16, 8, .100, { dirt: 1.1 });
  band([.62, .78, .05], -.42, 7, .104, { dirt: 1.05 });
  band([.40, .86, -.30], .62, 5, .100, { dirt: 1 });
  band([-.55, .82, .12], -.26, 4, .092, { dirt: .84 });
  band([-.30, .90, .30], .50, 3, .096, { dirt: .9 });
  band([-.60, .78, -.06], .00, 1, .150, { dirt: 1, r: .034 });
  const strand = (pts, r = .028, o = {}) => add('silk', 'silk', tube(pts.map(p => V(...p)), t => r * (o.fray ? 1 + step(.86, 1, t) * .7 : 1), { seg: 50, sides: 8, silk: true, tile: .8, shade: () => o.dirt ?? .92 }));
  const knot = (x, y, z, r = .06) => { for (let k = 0; k < 3; k++) { const p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * PI * 2; p.push(V(x + cos(a) * r * (k === 1 ? .5 : 1), y + sin(a) * r * (k === 2 ? .5 : .9), z + sin(a + k) * r * .5)); } add('silk', 'silk', tube(p, () => r * .5, { seg: 30, sides: 8, cap: false, silk: true, tile: .8, shade: () => .9 })); } };
  knot(-.30, 2.52, 1.09); knot(.62, 2.02, 1.03, .055); knot(-.20, 1.30, 1.02, .045);
  strand([[-.92, 2.62, .52], [-1.24, 2.42, .42], [-1.26, 2.24, .40], [-1.10, 2.16, .42]]);
  strand([[.86, 2.72, .5], [1.20, 2.52, .42], [1.26, 2.28, .36], [1.08, 2.18, .40]]);
  strand([[1.10, 1.70, .3], [1.24, 1.60, .28], [1.20, 1.46, .3], [1.04, 1.44, .34]]);
  // the loose end: a cord on a row of bones, which moves/stray.js swings
  const loose = [[-1.02, 1.46, .10], [-1.20, 1.24, .02], [-1.27, .96, -.04], [-1.15, .74, -.02], [-1.25, .50, .02]], LINKS = 14;
  strand(loose, .030, { fray: true }); parts.silk.g.at(-1).userData.cord = cut(50, 6) + 1;
  root.userData.stray = new THREE.CatmullRomCurve3(loose.map(p => V(...p)), false, 'centripetal').getSpacedPoints(LINKS - 1);
  // flyaway fibres
  for (let i = 0; i < 520; i++) {
    const d = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), t = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(d).normalize(), l = rnd(.06, .24);
    const p = d.clone().multiplyScalar(1.05).multiply(S).add(C);
    add('fuzz', 'fuzz', tube([p, p.clone().addScaledVector(d, l * .35).addScaledVector(t, l * .6), p.clone().addScaledVector(d, l * rnd(.1, .7)).addScaledVector(t, l * 1.3)], () => .0020, { seg: 5, sides: 3, cap: false }));
  }

  /* ---------- five fingers, the knot and the line ---------- */
  let finger = 0;
  for (const [x, z, bend] of [[-.26, .10, .09], [-.13, -.18, .05], [0, .24, 0], [.17, .12, -.05], [.28, -.10, -.09]]) {
    on = `finger${finger++}`;
    const b = V(x, 3.02, z), k = V(x * 1.12, 3.50, z * 1.1), t = V(x * .62 + bend * .2, 3.74, z * .7);
    add('fingers', 'wood', tube([b, k], turn([[0, .06], [.8, .062], [1, .06]]), { straight: true, sides: 16, wear: () => .08 }), ball(k, .082, { wear: .2 }), tube([k, t], turn([[0, .06], [.25, .078], [1, .036]]), { straight: true, sides: 16, wear: () => .12 }));
    strand([[t.x, t.y - .03, t.z], [t.x * .55, 3.88, t.z * .5], [x * .1, 4.04, z * .1]], .018);
  }
  on = 'tip';
  for (let k = 0; k < 5; k++) { const p = [], a0 = k * 1.26; for (let i = 0; i <= 14; i++) { const a = i / 14 * PI * 2; const q = V(cos(a) * .125, sin(a) * .085, sin(a) * .06 + .02).applyEuler(new THREE.Euler(k * .7, a0, k * .5)); p.push(q.add(V(0, 4.08, 0))); } add('line', 'silk', tube(p, () => .046, { seg: 40, sides: 10, cap: false, silk: true, tile: .8, shade: () => .92 })); }
  strand([[.08, 4.10, .1], [.24, 4.02, .12], [.29, 3.88, .10], [.36, 3.76, .08]], .036, { fray: true });
  on = 'rope';
  for (let k = 0; k < 2; k++) {
    const p = [], top = 7.6; for (let i = 0; i <= 200; i++) { const t = i / 200, a = t * 2 * PI * 6.2 + k * PI; p.push(V(cos(a) * .046, 4.1 + t * (top - 4.1), sin(a) * .046)); }
    add('rope', 'silk', tube(p, () => .056, { seg: 520, sides: 10, silk: true, tile: .8, shade: t => .9 + .08 * noise(t * 30, k, 0) }));
  }

  // soot and tea stain: how deep each bit of silk sits under its neighbours decides how dirty it is
  {
    const W = 512, H = 256, top = new Float32Array(W * H), all = [...parts.silk.g, ...parts['spool core'].g], q = V();
    const polar = (g, i) => { const p = g.attributes.position; q.set(p.getX(i), p.getY(i), p.getZ(i)).sub(C).divide(S); const d = q.length(); return [floor((Math.atan2(q.x, q.z) / PI / 2 + .5) * W) % W, min(H - 1, floor(Math.acos(q.y / d) / PI * H)), d]; };
    for (const g of all) for (let i = 0; i < g.attributes.position.count; i++) { const [x, y, d] = polar(g, i); if (d < 1.22) top[y * W + x] = max(top[y * W + x], d); }
    // spread the surface height over a neighbourhood
    const wide = (a, n) => { const b = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let t = 0, c = 0; for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) { const k = a[min(H - 1, max(0, y + v)) * W + (x + u + W) % W]; if (k) { t += k; c++; } } b[y * W + x] = c ? t / c : 1; } return b; };
    const near = wide(top, 4);
    for (const g of all) {
      const c = g.attributes.color, p = g.attributes.position;
      for (let i = 0; i < c.count; i++) {
        const [x, y, d] = polar(g, i), X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
        const ao = d > 1.22 ? 1 : step(-.085, .012, d - near[y * W + x]);
        const stain = step(.05, .62, noise(X * 1.5 + 3, Y * 1.5, Z * 1.5) * .7 + noise(X * 4, Y * 4 + 7, Z * 4) * .45), soot = step(.15, .7, noise(X * 2.1 + 20, Y * 2.1, Z * 2.1) * .7 + noise(X * 9, Y * 9, Z * 9) * .4);
        const low = step(1.35, .80, Y), k = c.getX(i), dirt = clamp((1 - ao) * .75 + soot * .42 + low * .45);
        const L = (.35 + .65 * k) * (.30 + .70 * ao);
        c.setXYZ(i, L * (1 - dirt * .52) * (1 - stain * .16), L * (1 - dirt * .60) * (1 - stain * .32), L * (1 - dirt * .68) * (1 - stain * .52));
      }
    }
    for (const g of [...parts.line.g, ...parts.rope.g]) { const c = g.attributes.color, p = g.attributes.position; for (let i = 0; i < c.count; i++) { const Y = p.getY(i), t = step(-.1, .6, noise(p.getX(i) * 9, Y * 2.2, p.getZ(i) * 9)) * .5 + step(4.6, 3.9, Y) * .25, k = c.getX(i) * .92; c.setXYZ(i, k * (1 - t * .35), k * (1 - t * .45), k * (1 - t * .58)); } }
  }

  // One mesh to a part, all of it still where it was modelled. A part that moves in one piece takes its bone's matrix;
  // one that bends (the legs, mostly) is skinned, each vertex to a single bone, or to two along the loose end of silk. Every matrix is a move away from the pose above.
  let tris = 0;
  const { bones } = root.userData, order = [], none = new THREE.Matrix4();
  const boneOf = n => { if (!bones[n]) { const b = bones[n] = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; order.push(b); root.add(b); } return bones[n]; };
  const skinned = [];
  for (const [name, { mat, g }] of Object.entries(parts)) {
    const used = [...new Set(g.flatMap(x => x.userData.cord ? root.userData.stray.map((_, i) => `stray${i}`) : x.userData.bone))];
    used.forEach(boneOf);
    for (const x of g) {
      x.deleteAttribute('uv1');
      if (used.length === 1) continue;
      const n = x.attributes.position.count, at = order.indexOf(bones[x.userData.bone]), I = new Uint16Array(n * 4), W = new Uint8Array(n * 4);
      if (x.userData.cord) {                                // shared between the two bones it is nearest
        const rows = x.userData.cord, links = root.userData.stray.length, first = order.indexOf(bones.stray0);
        for (let i = 0; i < n; i++) { const u = floor(i / (n / rows)) / (rows - 1) * (links - 1), a = min(links - 2, floor(u)), w = Math.round((u - a) * 255); I.set([first + a, first + a + 1], i * 4); W.set([255 - w, w], i * 4); }
      } else for (let i = 0; i < n; i++) { I[i * 4] = at; W[i * 4] = 255; }
      x.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); x.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
    }
    const whole = mergeGeometries(g), m = used.length === 1 ? new THREE.Mesh(whole, mats[mat]) : new THREE.SkinnedMesh(whole, mats[mat]);
    if (m.isSkinnedMesh) skinned.push(m); else { m.matrixAutoUpdate = false; m.matrix = bones[used[0]].matrix; }
    m.name = name; m.castShadow = mat !== 'fuzz' && mat !== 'eye'; m.receiveShadow = mat !== 'eye'; m.frustumCulled = false;
    tris += m.geometry.index.count / 3; root.add(m);
  }
  const skeleton = new THREE.Skeleton(order, order.map(() => none.clone()));
  for (const m of skinned) m.bind(skeleton, none);
  root.userData.triangles = tris;
  return root;
}
