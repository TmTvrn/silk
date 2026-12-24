// A spiderling on its thread: iron cage of silk, thimble, black lacquer head. Hangs head down. Front view round x 443, three-quarter view round x 1180.
// Its six moods are on a sheet of their own, spiderling-moods, drawn a little smaller and with the head turned up to you.
import * as THREE from 'three';
import { V, PI, UNIT, sign, sin, cos, abs, max, min, exp, sqrt, step, mix, table, noise, rnd, reseed, solid, grid, cut, clamp, tube as pipe, turned, ball, hairs, spots, puppet, setDetail } from './workshop.js';

/** Whether tubes are left open at the ends: more than half of a thin one is the turning in of its ends, and in a crowd nobody can see them. */
let open = false;
const tube = (pts, r, o = {}) => pipe(pts, r, open && !o.round && o.cap === undefined ? { ...o, cap: false } : o);

export const sheet = { file: 'spiderling', cx: 443, cy: 796, three: 1180, turn: 32, back: 1908, strips: [820, 1540], sets: ['helpers', 'silkworm'] };
/** Takes the pale shine off where a surface turns away: `least` of it is left at the very edge. */
export const calm = (m, least, by = .75) => {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nfloat calm=mix(${least.toFixed(3)},1.,smoothstep(.1,${by.toFixed(3)},saturate(dot(geometryNormal,geometryViewDir))));reflectedLight.directSpecular*=calm;reflectedLight.indirectSpecular*=calm;reflectedLight.directDiffuse*=mix(.4,1.,calm);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect*=calm;clearcoatSpecularIndirect*=calm;\n#endif`); };
  m.customProgramCacheKey = () => `${key.call(m)},calm${least},${by}`; return m;
};
const named = (m, name) => { m.name = name; return m; };
const shine = { clearcoat: .12, clearcoatRoughness: .4, coat: .3, roughness: 1.7 }, part = (m, k) => { m.metalness = k; return m; };
const cell = (state, i) => { const c = i % 3, d = i > 2; return { state: `${state}@sheet`, x: [421, 1179, 1935][c], y: d ? 1177 : 397, box: [[0, 800, 1557][c], d ? 784 : 0, [800, 1557, 2353][c], d ? 1568 : 784] }; };
export const sheets = { moods: { file: 'spiderling-moods', cells: ['hide', 'beg', 'pose', 'tuck', 'grip', 'splay'].map(cell) } };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes, legs: named(calm(part(make('helpers.lacquer', { worn: 'helpers.copper', bump: .5, ...shine }), 0), .12, .85), 'legs'), head: calm(part(make('helpers.lacquer', { worn: 'helpers.claw', bump: .1, ...shine, clearcoat: .7, clearcoatRoughness: .2, coat: .05, roughness: 1.3 }), 0), .08, .8),
  cage: calm(make('helpers.cage', { roughness: 1.2, bump: .8 }), .25), plate: calm(part(make('helpers.plate', { roughness: 1.3, bump: .6, color: '#a6aaa2' }), .7), .2, .8), spark: new THREE.MeshBasicMaterial({ color: '#fff4ea' }),
  copper: make('helpers.copper', { roughness: .8 }), claw: make('helpers.claw', { color: '#ffffff', roughness: .7, clearcoat: .4 }), bone: make('silkworm.polished', { roughness: .6, clearcoat: .25, color: '#d2ac8a' }),
  silk: make('silkworm.thread', { strand: true, vary: .8, color: '#fff0f2', sheen: .25, sheenColor: '#efe0c2' }), core: make('silkworm.threadOld'), fuzz: make('silkworm.thread', { bump: 0, vary: 0, glow: .16 }), bristle: make('helpers.waxedWorn', { bump: 0, vary: 0 }),
});

// Out from the middle, up, and toward the viewer, in scene units: the Weaver's own four legs, for they are her children
const LEGS = [
  { hip: [.67, .49, .20], knee: [1.76, 2.18, .92], ankle: [1.11, 4.13, .45], foot: [.25, 5.02, .10], claw: [-.35, 1, .1], bow: .10 },
  { hip: [.86, .13, -.05], knee: [2.32, .53, .42], ankle: [2.42, 1.64, -.37], foot: [1.93, 2.34, -.78], claw: [-.12, 1, 0], bow: .08 },
  { hip: [.96, -.32, -.05], knee: [2.50, -1.07, .30], ankle: [2.43, -2.72, -.40], foot: [1.79, -3.62, -.92], claw: [-.18, -1, 0], bow: .12 },
  { hip: [.76, -.68, .12], knee: [1.92, -2.32, .97], ankle: [1.06, -4.27, .52], foot: [.17, -5.20, -.12], claw: [-.12, -1, .1], bow: .14 },
];
const px = s => turned(s.map(([t, r]) => [t, r * UNIT]));

export function build(mats, detail = 1) {
  setDetail(detail); open = detail < .25; reseed(57); const plain = detail < .25;      // one of a crowd: without what is too small to be seen in the shaft
  const { root, at, bone, add, finish } = puppet('spiderling', sheet.cx, sheet.cy, mats), C = sheet.cx;
  const rub = (...ends) => (t, u, p) => max(...ends.map(([c, w, k = 1]) => k * exp(-(((t - c) / w) ** 2)))) * (.8 + .5 * noise(p.x * .05, p.y * .05, p.z * .05));

  /* ---------- thimble, back plate ---------- */
  bone('body', 'root', at(C, 795, -20)); const BC = at(C, 0, -22), N = 9, prof = table([[728, 1], [732, 62], [752, 80], [790, 95], [830, 99], [858, 92], [872, 70], [876, 1]]);
  const hull = (a, y, out = 0) => { const w = 2 * PI / N, q = ((a % w) + w) % w - w / 2, r = prof(y) * cos(w / 2) / cos(q) * 1.03 + out; return V(BC.x + sin(a) * r, sheet.cy - y, BC.z + cos(a) * r * .86); };
  bone('thimble', 'body', at(C, 795, -20)); add('plate', solid(N * 10, 40, (v, a) => { const p = hull(a + .2, mix(876, 728, v)); return p.addScaledVector(V(p.x, 0, p.z - BC.z).normalize(), 1.6 * noise(p.x * .08, p.y * .08, p.z * .08)); }, { tile: 150, shade: (u, v) => mix(.55, 1, step(0, .25, v)) }));
  if (!plain) for (let r = 0; r < 6; r++) for (let i = -9; i <= 9; i++) { const a = (i + (r % 2) / 2) * .155 + .1, y = 783 + r * 12.5; if (r === 0 && abs(i) > 3) continue; const p = hull(a, y, -1.2), n = V(p.x - BC.x, 0, (p.z - BC.z) * 1.3).normalize(); add('dark', ball(p, 4.3, { nu: 12, nv: 8 })); add('plate', tube(Array.from({ length: 10 }, (_, k) => { const q = k / 10 * 2 * PI, s = V(n.z, 0, -n.x); return p.clone().addScaledVector(n, .8).addScaledVector(s, cos(q) * 5).add(V(0, sin(q) * 5, 0)); }), 1.1, { ring: true, seg: 14, sides: 5, shade: () => .95 })); }
  bone('back', 'thimble', at(C, 820, -112)); const wide = table([[735, 80], [752, 74], [800, 72], [860, 74], [905, 90]]), deep = y => -112 - 10 * sin((y - 735) / 170 * PI);
  for (const s of [-1, 1]) add('plate', solid(40, 40, (v, a) => { const y = mix(735, 905, v), w = wide(y) / 2, k = max(.02, sin(v * PI)) ** .25, x = s * w + cos(a) * w * .99, q = abs(x) / wide(y); return at(C + x, y, deep(y) + 34 * q * q + sin(a) * 7 * k); }, { tile: 160, shade: (u, v, p) => mix(.35, 1, step(0, 7, abs(p.x))) }));
  for (const [y, w] of [[737, 78], [904, 88]]) add('plate', tube(Array.from({ length: 13 }, (_, i) => { const x = (i / 6 - 1) * w; return at(C + x, y - 2 * cos(x / w * 1.5), deep(y) + 34 * (x / w) ** 2 - 4); }), 5, { seg: 40, sides: 12, shade: () => 1.25 }));
  bone('pins', 'thimble', at(545, 790, 90)); for (const [x, y, x1, y1] of [[540, 742, 494, 781], [571, 784, 515, 799], [571, 831, 515, 817]]) { const a = at(x, y, 116), b = at(x1, y1, 66); add('copper', tube([a, b], t => mix(3.6, 2, t), { seg: 12, sides: 10 }), ball(a, [8, 8, 5], { nu: 18, nv: 12, turn: [0, .6, 0] })); } bone('body');

  /* ---------- cage of silk ---------- */
  bone('cage', 'body', at(C, 726, -6)); const CC = at(C, 577, 0), H = 147, W = 113, RW = y => W * sqrt(max(0, 1 - ((y - 577) / H) ** 2)) ** .85;
  add('cage', tube([at(C, 742, -4), at(C, 712, 0)], 31, { sides: 28 }), tube([at(C, 712, 0), at(C, 436, 0)], 13, { sides: 16 }), ball(at(C, 712), [46, 13, 46]), ball(at(C, 442), [46, 14, 46]));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, pts = Array.from({ length: 15 }, (_, k) => { const t = mix(.09, .91, k / 14) * PI; return at(C + sin(a) * W * sin(t), 577 + H * cos(t), cos(a) * W * sin(t)); }); add('cage', tube(pts, (t, q) => 6.6 / max(abs(cos(q)), abs(sin(q))) ** .75, { seg: 44, sides: 16, wear: () => .2 })); }
  add('core', ball(at(C, 582), [84, 80, 84], { tile: 90, shade: .7 }));
  const loop = (y, tilt, ph, r, hold, mat = 'silk', shade = 1) => tube(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * 2 * PI, Y = y + tilt * sin(a + ph) + 2.5 * noise(a * 2, y); const R = hold(Y); return at(C + sin(a) * R, Y, cos(a) * R); }), r, { ring: true, seg: 100, sides: 7, tile: 60, shade: () => shade });
  const inner = y => 85 * sqrt(max(.15, 1 - ((y - 582) / 84) ** 2)) ** .7;
  for (let i = 0; i < 40; i += plain ? 2 : 1) add('silk', loop(mix(512, 652, ((i * 7) % 40) / 39), (i % 2 ? 1 : -1) * rnd(4, 24), rnd(-.6, .6), 4.4, y => inner(min(655, max(509, y))) + i * .12, 'silk', rnd(.72, 1)));
  const outer = [[512, 16, .2], [538, -34, 0], [566, 44, .4], [590, -30, -.3], [612, 36, -.4], [630, -28, .5]].map(([y, t, p]) => loop(y, t, p, 5.4, Y => RW(Y) + 11)); add('silk', outer); add('fuzz', hairs(260, spots(...outer), 26, { r: .45 }));
  // spinnerets, knot, thread
  [[-.26, .10, .09], [-.13, -.18, .05], [0, .24, 0], [.17, .12, -.05], [.28, -.10, -.09]].forEach(([x, z, bend], i) => {
    const b = at(C + x * 100, 440, z * 100), k = at(C + x * 132, 388, z * 129), t = at(C + x * 73 + bend * 23, 364, z * 82); bone(`finger${i}`, 'cage', b); add('legs', tube([b, k], px([[0, .06], [.8, .062], [1, .06]]), { sides: 16 }), ball(k, 9.4, { wear: .2 }), tube([k, t], px([[0, .06], [.25, .078], [1, .036]]), { sides: 16 })); bone('thread', 'cage', at(C, 322)); add('silk', tube([t, at(C + x * 50, 345, z * 40), at(C, 326, 0)], 2.6, { seg: 14, sides: 7, tile: 40 }));
  });
  bone('thread', 'cage', at(C, 322)); for (let k = 0; k < 6; k++) { const u = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), w = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(u).normalize(); add('silk', tube(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 2 * PI; return at(C, 321).addScaledVector(u, cos(a) * 14).addScaledVector(w, sin(a) * 12); }), 5.2, { ring: true, seg: 34, sides: 9, tile: 50 })); }
  for (const j of [0, 1, 2]) add('silk', tube(Array.from({ length: 50 }, (_, i) => { const y = mix(312, 0, i / 49), w = y * .075 + j * 2.094; return at(C + cos(w) * 5, y, sin(w) * 5); }), 5.6, { seg: 170, sides: 8, tile: 50 }));
  add('silk', tube([at(C + 6, 326, 8), at(C + 26, 338, 12), at(C + 32, 362, 10)], t => 4 + 2 * step(.85, 1, t), { seg: 20, sides: 8, tile: 50 }));

  /* ---------- head ---------- */
  const hc = at(448, 926, 56), R = 92; bone('head', 'body', at(446, 872, 10)); const out = (x, y, k = 1) => { const p = V(x - 448, 926 - y, 0); p.z = sqrt(max(1, R * R - p.x ** 2 - p.y ** 2)); return p.multiplyScalar(k).add(hc); };
  add('head', ball(hc, R, { nu: 90, nv: 60, tile: 300, wear: (u, v, p) => .42 * step(.45, .9, noise(p.x * .05, p.y * .05, p.z * .05)) }));
  for (const s of [-1, 1]) {
    for (const [x, y, r, big] of [[39.5, 951, 30.5, 1], [73.5, 911, 12.5, 0]]) {
      const c = out(448 + s * x, y, big ? .82 : .95), d = c.clone().sub(hc).normalize(); d.z += big ? 1.3 : 0; d.normalize(); if (big) bone(s < 0 ? 'eyeL' : 'eyeR', 'head', c); else bone('head');
      add('red', ball(c, r, { nu: 44, nv: 30, shade: (u, v, p) => big ? mix(.3, 1.15, step(r * .6, -r * .8, p.y)) : mix(.5, 1.1, step(r * .5, -r, p.y)) }));
      const a = V(0, 1, 0).cross(d).normalize(), b = d.clone().cross(a); if (big) add('pupil', grid(cut(30, 10), cut(8, 4), (u, v) => { const q = -u * 2 * PI, k = max(.002, v) * .5; return c.clone().addScaledVector(a, sin(q) * sin(k) * r * 1.012).addScaledVector(b, cos(q) * sin(k) * r * 1.012).addScaledVector(d, cos(k) * r * 1.012); }, { loop: true }));
      if (big) add('spark', ball(c.clone().addScaledVector(d.clone().add(V(.3, .36, 0)).normalize(), r * 1.02), [r * .16, r * .16, r * .05], { nu: 14, nv: 10 }));
      bone('head'); const k = big ? .30 : .05, rr = r * sqrt(1 - k * k) + 1.2; add('head', tube(Array.from({ length: 24 }, (_, i) => { const q = i / 24 * 2 * PI; const n = c.clone().sub(hc).normalize(), e = V(0, 1, 0).cross(n).normalize(), f = n.clone().cross(e); return c.clone().addScaledVector(e, cos(q) * rr).addScaledVector(f, sin(q) * rr).addScaledVector(n, r * k); }), big ? 2.6 : 1.8, { ring: true, seg: 50, sides: 8 }));
    }
    add('copper', ball(at(448 + s * 91, 960, 48), 6.5, { nu: 16, nv: 12 }));
    const a = at(448 + s * 31, 992, 92), b = at(448 + s * 31, 1030, 98); bone(s < 0 ? 'fangL' : 'fangR', 'head', a); add('legs', tube([a, b], turned([[0, 11], [.1, 13.5], [.75, 13], [.95, 13.5], [1, 11]]), { sides: 20, wear: t => .7 * step(.6, .95, t) })); add('bone', tube([at(448 + s * 32, 1024, 98), at(448 + s * 30, 1044, 104), at(448 + s * 20, 1058, 102)], t => 9 * (1 - t) ** .6 + .6, { seg: 24, sides: 14 }));
  }

  // shut: a lid over each eye, with a worn line where it closes
  bone('lids', 'head', hc); for (const s of [-1, 1]) for (const [x, y, r, k] of [[39.5, 951, 30.5, .82], [73.5, 911, 12.5, .95]]) { const c = out(448 + s * x, y, k); add('head', ball(c, r * 1.1, { nu: 40, nv: 28, tile: 200 })); add('copper', tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 5 - 1) * 1.15; return c.clone().add(V(sin(a) * r * 1.07, -r * (.34 + .1 * cos(a)), cos(a) * r * 1.03)); }), t => (r > 20 ? 1.7 : .9) * sin(PI * min(.97, max(.03, t))) ** .5, { seg: 26, sides: 6, shade: () => .7 })); }

  /* ---------- legs, jointed like hers ---------- */
  const stout = plain ? 1.4 : 1, bar = s => px(s.map(([t, r]) => [t, r * stout])); const femur = bar([[0, .06], [.02, .10], [.045, .10], [.06, .075], [.09, .078], [.30, .125], [.60, .088], [.88, .115], [.965, .142], [.99, .13], [1, .10]]), tibia = bar([[0, .08], [.012, .105], [.035, .105], [.05, .088], [.22, .122], [.60, .092], [.90, .095], [.965, .110], [.99, .10], [1, .06]]), tarsus = bar([[0, .045], [.03, .065], [.5, .050], [.90, .046], [.94, .082], [.985, .078], [1, .05]]);
  const bristles = (a, b, n, len, r) => { if (plain) return; const d = b.clone().sub(a).normalize(); for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, rnd(.12, .92)), s = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(d).normalize(); add('bristle', tube([p.clone().addScaledVector(s, r * .6), p.clone().addScaledVector(s, r + len * rnd(.6, 1.1)).addScaledVector(d, len * rnd(.2, .7))], t => .7 * (1 - t) + .12, { seg: 3, sides: 4, cap: false })); } };
  const collar = (p, d, w) => add('legs', tube([p.clone().addScaledVector(d, -2.6), p.clone().addScaledVector(d, 2.6)], w, { seg: 6, sides: 20, wear: () => .42 }), plain ? [] : tube([p.clone().addScaledVector(d, 5), p.clone().addScaledVector(d, 7)], w * .8, { seg: 4, sides: 16, shade: () => .25 }));
  for (const s of [-1, 1]) LEGS.forEach((L, i) => {
    const id = `${i}${s < 0 ? 'L' : 'R'}`, q = p => V(p[0] * s, p[1], p[2]).multiplyScalar(UNIT), hip = q(L.hip), knee = q(L.knee), ankle = q(L.ankle), foot = q(L.foot), d1 = knee.clone().sub(hip).normalize(), d2 = ankle.clone().sub(knee).normalize();
    bone('body'); add('plate', tube([V(hip.x * .62, hip.y * .8, -78), hip.clone().addScaledVector(d1, -5)], px([[0, .13], [.7, .125], [.85, .14], [1, .135]]), { sides: 20, shade: () => .32 }));
    bone(`thigh${id}`, 'body', hip); add('legs', ball(hip, 13.9), tube([hip.clone().addScaledVector(d1, 7), knee.clone().addScaledVector(d1, -8)], femur, { seg: 70, sides: 20, wear: rub([.97, .04], [.3, .09, .6], [.04, .03]) }), ball(knee, 12.7, { wear: .3 })); bristles(hip, knee, 7, 12, 12); collar(knee.clone().addScaledVector(d1, -13), d1.clone().negate(), 16.2);
    const pin = d1.clone().cross(d2).normalize(); if (!plain) add('copper', ball(knee.clone().addScaledVector(pin, 12), 3.2, { nu: 10, nv: 8 }), ball(knee.clone().addScaledVector(pin, -12), 3.2, { nu: 10, nv: 8 }));
    bone(`shin${id}`, `thigh${id}`, knee); add('legs', tube([knee.clone().addScaledVector(d2, 8), ankle], tibia, { seg: 70, sides: 20, wear: rub([.03, .03], [.97, .03]) })); bristles(knee, ankle, 10, 14, 12); collar(knee.clone().addScaledVector(d2, 11), d2, 13); collar(ankle.clone().addScaledVector(d2, -5), d2.clone().negate(), 12.4);
    bone(`foot${id}`, `shin${id}`, ankle); const m = ankle.clone().lerp(foot, .5).add(V(s * L.bow * UNIT * .6, 0, L.bow * UNIT * .4)); add('legs', tube([ankle, m, foot], tarsus, { seg: 50, sides: 16 })); bristles(ankle, foot, 4, 10, 6);
    bone(`claw${id}`, `foot${id}`, foot); const c = V(L.claw[0] * s, L.claw[1], L.claw[2]).normalize(), e = V(c.y, -c.x, .3).normalize(); for (const j of [-1, 1]) { const o = foot.clone().addScaledVector(e, j * 3.6), h = e.clone().multiplyScalar(-s); add('bone', tube([o, o.clone().addScaledVector(c, 15).addScaledVector(e, j * 5).addScaledVector(h, 3), o.clone().addScaledVector(c, 32).addScaledVector(e, j * 5.5).addScaledVector(h, -3)], t => 4 * (1 - t) ** .75 + .35, { seg: 16, sides: 10 })); }
  });
  const claw = L => V(...L.claw).normalize(); root.userData.legs = Object.fromEntries([-1, 1].flatMap(s => LEGS.map((L, i) => [`${i}${s < 0 ? 'L' : 'R'}`, [...[L.hip, L.knee, L.ankle, L.foot].map(p => V(p[0] * s, p[1], p[2])), claw(L).setX(claw(L).x * s)]])));
  finish(); setState(root, 'hang'); return root;
}

/* ---------- moods, by the names the game has for them ---------- */
// Where hip, knee, ankle and foot of the left legs fall on the sheet, and whether each length comes toward you (1) or goes away (-1). `R` where the right leg does something else.
const STAND = { 0: [355, 400, 297, 262, 235, 345, 200, 393, -1, 1, 1], 1: [355, 420, 257, 347, 205, 440, 170, 497, -1, 1, 1], 2: [350, 455, 265, 405, 217, 520, 193, 572, 1, 1, 1] };
const MOODS = {
  wait: { ...STAND, 3: [1127, 458, 1072, 548, 1078, 640, 1100, 702, 2, 1, 1] },
  hide: { ...STAND, 3: [370, 462, 298, 557, 395, 493, 425, 470, 2, 1, 1] },
  beg: { ...STAND, 3: [1127, 458, 1097, 590, 1120, 680, 1134, 745, 2, 1, 1] },
  pose: { ...STAND, 1: [1870, 420, 1772, 345, 1708, 242, 1685, 165, 1, 1, 1], '1R': STAND[1], 3: [1865, 490, 1785, 518, 1710, 620, 1665, 675, 1, 1, 1] },
  tuck: { 0: [345, 1140, 297, 1102, 336, 1215, 372, 1280, 1, -1, -1], 1: [345, 1190, 295, 1160, 345, 1255, 385, 1300, 1, -1, -1], 2: [350, 1230, 303, 1210, 355, 1275, 395, 1310, 1, -1, -1], 3: [365, 1270, 324, 1257, 390, 1300, 420, 1322, 1, -1, -1] },
  grip: { 0: [1095, 1140, 1047, 1095, 1022, 1005, 1016, 958, 1, 1, 1], 1: [1110, 1190, 1003, 1180, 982, 1105, 970, 1048, 1, 1, 1], 2: [1140, 1262, 1100, 1300, 1147, 1378, 1192, 1450, -1, 1, 1], 3: [1110, 1240, 1055, 1275, 1120, 1350, 1165, 1395, 2, 1, 1] },
  splay: { 0: [1850, 1100, 1835, 1050, 1785, 960, 1748, 900, 1, 1, 1], 1: [1850, 1180, 1790, 1130, 1685, 1108, 1625, 1098, 1, 1, 1], 2: [1862, 1235, 1785, 1235, 1700, 1260, 1650, 1285, 1, 1, 1], 3: [1875, 1285, 1835, 1325, 1800, 1410, 1768, 1470, 1, 1, 1] },
};
export const states = ['hang', ...Object.keys(MOODS)];
export const stateNames = { hang: 'Hanging', wait: 'Waiting', hide: 'Shy', beg: 'Begging', pose: 'Showing off', tuck: 'Asleep', grip: 'Pouncing', splay: 'Flung wide' };
const SMALL = .78, Q = () => new THREE.Quaternion();
/** Makes a bone's parts k times as long, along d. */
export function length(b, d, k) { for (const m of b.children) if (m.isMesh) { m.matrixAutoUpdate = false; const { x, y, z } = d, j = k - 1; m.matrix.set(1 + j * x * x, j * x * y, j * x * z, 0, j * x * y, 1 + j * y * y, j * y * z, 0, j * x * z, j * y * z, 1 + j * z * z, 0, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; } }
/** hang, or a mood. The moods let go of the thread. '@sheet' after the name draws it as small as its sheet does. */
export function setState(root, name) {
  const [s, on] = name.split('@'), b = root.userData.bones, mood = MOODS[s]; root.scale.setScalar(on ? SMALL : 1);
  b.body.rotation.set(mood ? -1 : 0, 0, 0); b.head.rotation.set(mood ? 1 : 0, 0, 0); b.cage.rotation.set(mood ? .72 : 0, 0, 0); b.lids.visible = s === 'tuck'; b.thimble.rotation.set(mood ? .75 : 0, 0, 0); b.thimble.scale.set(mood ? 1.2 : 1, 1, 1);
  b.thread.visible = b.pins.visible = !mood; const home = root.userData.home ??= Object.fromEntries(['body', 'head', 'cage', 'thimble'].map(n => [n, b[n].position.clone()]));
  for (const [n, y, z] of [['body', -.55, 0], ['head', .55, .1], ['cage', .28, .15], ['thimble', .62, -.35]]) { b[n].position.copy(home[n]); if (mood) b[n].position.add(n === 'body' ? V(0, y, z) : V(0, y, z).applyQuaternion(b.body.quaternion.clone().invert())); }
  for (let i = 0; i < 5; i++) b[`finger${i}`].visible = !mood;
  for (const [id, P] of Object.entries(root.userData.legs)) {
    const side = id[1] === 'L' ? 1 : -1, m = mood && ((side < 0 && mood[`${id[0]}R`]) || mood[id[0]]); let up = Q().setFromEuler(b.body.rotation);
    ['thigh', 'shin', 'foot'].forEach((n, i) => {
      const o = b[n + id], d = P[i + 1].clone().sub(P[i]), L = d.length(); d.normalize(); let k = 1, turn = Q();
      if (m) {
        const x = (m[i * 2 + 2] - m[i * 2]) * side / UNIT / SMALL, y = (m[i * 2 + 1] - m[i * 2 + 3]) / UNIT / SMALL, z = m[8 + i], flat = Math.hypot(x, y); k = clamp(flat / (.92 * L), abs(z) > 1 ? .8 : .5, 1);
        turn.setFromUnitVectors(d, V(x, y, sign(z) * sqrt(max(0, (k * L) ** 2 - flat * flat))).normalize());
      }
      o.quaternion.copy(up.clone().invert().multiply(turn)); up = turn; length(o, d, k); const next = b[['shin', 'foot'][i] + id]; (next ?? b[`claw${id}`]).position.copy(d).multiplyScalar(L * k);
      if (!next) b[`claw${id}`].quaternion.copy(m ? Q().setFromUnitVectors(P[4], d) : Q());
    });
  }
}
export const flex = [['body', 'z', .05, 1.1], ['head', 'y', .3, .9], ['head', 'z', .12, 1.4], ['cage', 'z', .05, 1.7], ['fangL', 'z', .25, 5], ['fangR', 'z', -.25, 5], ...['L', 'R'].flatMap((k, j) => [0, 1, 2, 3].flatMap(i => [[`thigh${i}${k}`, 'z', .12, 2, 0], [`shin${i}${k}`, 'z', .16 * (j ? -1 : 1), 2.4], [`foot${i}${k}`, 'z', .2, 2.9]]))];
