// A spiderling on its thread: iron cage of silk, thimble, black lacquer head. Hangs head down. Front view round x 443, three-quarter view round x 1180.
import { V, PI, UNIT, sin, cos, abs, max, min, exp, sqrt, floor, step, mix, table, noise, rnd, reseed, solid, grid, cut, tube, turned, ball, hairs, spots, puppet, setDetail } from './workshop.js';

export const sheet = { file: 'spiderling', cx: 443, cy: 796, three: 1180, turn: 32, back: 1908, strips: [820, 1540], sets: ['helpers', 'silkworm'] };
const shine = { clearcoat: .3, clearcoatRoughness: .3, coat: .5, roughness: 1.25 };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes, legs: make('helpers.lacquer', { worn: 'helpers.claw', bump: .8, ...shine }), head: make('helpers.lacquer', { worn: 'helpers.claw', bump: .35, ...shine, clearcoat: .7, clearcoatRoughness: .2, roughness: 1 }), cage: make('helpers.cage', { roughness: .9 }), plate: make('helpers.plate', { roughness: .8 }),
  copper: make('helpers.copper', { roughness: .8 }), claw: make('helpers.claw', { color: '#ffffff', roughness: .7, clearcoat: .4 }), bone: make('silkworm.polished', { roughness: .5, clearcoat: .4 }),
  silk: make('silkworm.thread', { strand: true, vary: .8, sheen: .25, sheenColor: '#efe0c2' }), core: make('silkworm.threadOld'), fuzz: make('silkworm.thread', { bump: 0, vary: 0, glow: .16 }), bristle: make('helpers.waxedWorn', { bump: 0, vary: 0 }),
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
  setDetail(detail); reseed(57);
  const { at, bone, add, finish } = puppet('spiderling', sheet.cx, sheet.cy, mats), C = sheet.cx;
  const rub = (...ends) => (t, u, p) => max(...ends.map(([c, w]) => exp(-(((t - c) / w) ** 2)))) * (.8 + .5 * noise(p.x * .05, p.y * .05, p.z * .05));

  /* ---------- thimble, back plate ---------- */
  bone('body', 'root', at(C, 795, -20)); const BC = at(C, 0, -22), N = 9, prof = table([[728, 1], [732, 62], [752, 80], [790, 95], [830, 99], [858, 92], [872, 70], [876, 1]]);
  const hull = (a, y, out = 0) => { const w = 2 * PI / N, q = ((a % w) + w) % w - w / 2, r = prof(y) * cos(w / 2) / cos(q) * 1.03 + out; return V(BC.x + sin(a) * r, sheet.cy - y, BC.z + cos(a) * r * .86); };
  add('plate', solid(N * 10, 40, (v, a) => { const p = hull(a + .2, mix(876, 728, v)); return p.addScaledVector(V(p.x, 0, p.z - BC.z).normalize(), 1.6 * noise(p.x * .08, p.y * .08, p.z * .08)); }, { tile: 150, shade: (u, v) => mix(.55, 1, step(0, .25, v)) }));
  for (let r = 0; r < 6; r++) for (let i = -9; i <= 9; i++) { const a = (i + (r % 2) / 2) * .155 + .1, y = 783 + r * 12.5; if (r === 0 && abs(i) > 3) continue; const p = hull(a, y, -1.2), n = V(p.x - BC.x, 0, (p.z - BC.z) * 1.3).normalize(); add('dark', ball(p, 4.3, { nu: 12, nv: 8 })); add('plate', tube(Array.from({ length: 10 }, (_, k) => { const q = k / 10 * 2 * PI, s = V(n.z, 0, -n.x); return p.clone().addScaledVector(n, .8).addScaledVector(s, cos(q) * 5).add(V(0, sin(q) * 5, 0)); }), 1.1, { ring: true, seg: 14, sides: 5, shade: () => 1.5 })); }
  const wide = table([[735, 80], [752, 74], [800, 72], [860, 74], [905, 90]]), deep = y => -112 - 10 * sin((y - 735) / 170 * PI);
  for (const s of [-1, 1]) add('plate', solid(40, 40, (v, a) => { const y = mix(735, 905, v), w = wide(y) / 2, k = max(.02, sin(v * PI)) ** .25, x = s * w + cos(a) * w * .99, q = abs(x) / wide(y); return at(C + x, y, deep(y) + 34 * q * q + sin(a) * 7 * k); }, { tile: 160, shade: (u, v, p) => mix(.35, 1, step(0, 7, abs(p.x))) }));
  for (const [y, w] of [[737, 78], [904, 88]]) add('plate', tube(Array.from({ length: 13 }, (_, i) => { const x = (i / 6 - 1) * w; return at(C + x, y - 2 * cos(x / w * 1.5), deep(y) + 34 * (x / w) ** 2 - 4); }), 5, { seg: 40, sides: 12, shade: () => 1.25 }));
  for (const [x, y, x1, y1] of [[540, 742, 494, 781], [571, 784, 515, 799], [571, 831, 515, 817]]) { const a = at(x, y, 116), b = at(x1, y1, 66); add('copper', tube([a, b], t => mix(3.6, 2, t), { seg: 12, sides: 10 }), ball(a, [8, 8, 5], { nu: 18, nv: 12, turn: [0, .6, 0] })); }

  /* ---------- cage of silk ---------- */
  bone('cage', 'body', at(C, 726, -6)); const CC = at(C, 577, 0), H = 147, W = 113, RW = y => W * sqrt(max(0, 1 - ((y - 577) / H) ** 2)) ** .85;
  add('cage', tube([at(C, 742, -4), at(C, 712, 0)], 31, { sides: 28 }), tube([at(C, 712, 0), at(C, 436, 0)], 13, { sides: 16 }), ball(at(C, 712), [46, 13, 46]), ball(at(C, 442), [46, 14, 46]));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, pts = Array.from({ length: 15 }, (_, k) => { const t = mix(.09, .91, k / 14) * PI; return at(C + sin(a) * W * sin(t), 577 + H * cos(t), cos(a) * W * sin(t)); }); add('cage', tube(pts, (t, q) => 6.6 / max(abs(cos(q)), abs(sin(q))) ** .75, { seg: 44, sides: 16, wear: () => .2 })); }
  add('core', ball(at(C, 582), [84, 80, 84], { tile: 90, shade: .7 }));
  const loop = (y, tilt, ph, r, hold, mat = 'silk', shade = 1) => tube(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * 2 * PI, Y = y + tilt * sin(a + ph) + 2.5 * noise(a * 2, y); const R = hold(Y); return at(C + sin(a) * R, Y, cos(a) * R); }), r, { ring: true, seg: 100, sides: 7, tile: 60, shade: () => shade });
  const inner = y => 85 * sqrt(max(.15, 1 - ((y - 582) / 84) ** 2)) ** .7;
  for (let i = 0; i < 40; i++) add('silk', loop(mix(512, 652, ((i * 7) % 40) / 39), (i % 2 ? 1 : -1) * rnd(4, 24), rnd(-.6, .6), 4.4, y => inner(min(655, max(509, y))) + i * .12, 'silk', rnd(.72, 1)));
  const outer = [[512, 16, .2], [538, -34, 0], [566, 44, .4], [590, -30, -.3], [612, 36, -.4], [630, -28, .5]].map(([y, t, p]) => loop(y, t, p, 5.4, Y => RW(Y) + 11)); add('silk', outer); add('fuzz', hairs(260, spots(...outer), 26, { r: .45 }));
  // spinnerets, knot, thread
  [[-.26, .10, .09], [-.13, -.18, .05], [0, .24, 0], [.17, .12, -.05], [.28, -.10, -.09]].forEach(([x, z, bend], i) => {
    const b = at(C + x * 100, 440, z * 100), k = at(C + x * 132, 388, z * 129), t = at(C + x * 73 + bend * 23, 364, z * 82); bone(`finger${i}`, 'cage', b); add('legs', tube([b, k], px([[0, .06], [.8, .062], [1, .06]]), { sides: 16 }), ball(k, 9.4, { wear: .2 }), tube([k, t], px([[0, .06], [.25, .078], [1, .036]]), { sides: 16 })); bone('cage'); add('silk', tube([t, at(C + x * 50, 345, z * 40), at(C, 326, 0)], 2.6, { seg: 14, sides: 7, tile: 40 }));
  });
  bone('thread', 'cage', at(C, 322)); for (let k = 0; k < 6; k++) { const u = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), w = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(u).normalize(); add('silk', tube(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 2 * PI; return at(C, 321).addScaledVector(u, cos(a) * 14).addScaledVector(w, sin(a) * 12); }), 5.2, { ring: true, seg: 34, sides: 9, tile: 50 })); }
  for (const j of [0, 1, 2]) add('silk', tube(Array.from({ length: 50 }, (_, i) => { const y = mix(312, 0, i / 49), w = y * .075 + j * 2.094; return at(C + cos(w) * 5, y, sin(w) * 5); }), 5.6, { seg: 170, sides: 8, tile: 50 }));
  add('silk', tube([at(C + 6, 326, 8), at(C + 26, 338, 12), at(C + 32, 362, 10)], t => 4 + 2 * step(.85, 1, t), { seg: 20, sides: 8, tile: 50 }));

  /* ---------- head ---------- */
  const hc = at(448, 926, 56), R = 92; bone('head', 'body', at(446, 872, 10)); const out = (x, y, k = 1) => { const p = V(x - 448, 926 - y, 0); p.z = sqrt(max(1, R * R - p.x ** 2 - p.y ** 2)); return p.multiplyScalar(k).add(hc); };
  add('head', ball(hc, R, { nu: 90, nv: 60, tile: 230, wear: (u, v, p) => .42 * step(.45, .9, noise(p.x * .05, p.y * .05, p.z * .05)) }));
  for (const s of [-1, 1]) {
    for (const [x, y, r, big] of [[39.5, 951, 30.5, 1], [73.5, 911, 12.5, 0]]) {
      const c = out(448 + s * x, y, big ? .82 : .95), d = c.clone().sub(hc).normalize(); d.z += big ? 1.3 : 0; d.normalize(); if (big) bone(s < 0 ? 'eyeL' : 'eyeR', 'head', c); else bone('head');
      add('red', ball(c, r, { nu: 44, nv: 30, shade: (u, v, p) => big ? mix(.42, 1.1, step(r * .5, -r * .8, p.y)) : mix(.5, 1.1, step(r * .5, -r, p.y)) }));
      const a = V(0, 1, 0).cross(d).normalize(), b = d.clone().cross(a); if (big) add('pupil', grid(cut(30, 10), cut(8, 4), (u, v) => { const q = -u * 2 * PI, k = max(.002, v) * .5; return c.clone().addScaledVector(a, sin(q) * sin(k) * r * 1.012).addScaledVector(b, cos(q) * sin(k) * r * 1.012).addScaledVector(d, cos(k) * r * 1.012); }, { loop: true }));
      bone('head'); const k = big ? .30 : .05, rr = r * sqrt(1 - k * k) + 1.2; add('head', tube(Array.from({ length: 24 }, (_, i) => { const q = i / 24 * 2 * PI; const n = c.clone().sub(hc).normalize(), e = V(0, 1, 0).cross(n).normalize(), f = n.clone().cross(e); return c.clone().addScaledVector(e, cos(q) * rr).addScaledVector(f, sin(q) * rr).addScaledVector(n, r * k); }), big ? 2.6 : 1.8, { ring: true, seg: 50, sides: 8 }));
    }
    add('copper', ball(at(448 + s * 91, 960, 48), 6.5, { nu: 16, nv: 12 }));
    const a = at(448 + s * 31, 992, 92), b = at(448 + s * 31, 1030, 98); bone(s < 0 ? 'fangL' : 'fangR', 'head', a); add('legs', tube([a, b], turned([[0, 11], [.1, 13.5], [.75, 13], [.95, 13.5], [1, 11]]), { sides: 20, wear: t => .7 * step(.6, .95, t) })); add('bone', tube([at(448 + s * 32, 1024, 98), at(448 + s * 30, 1044, 104), at(448 + s * 20, 1058, 102)], t => 9 * (1 - t) ** .6 + .6, { seg: 24, sides: 14 }));
  }

  /* ---------- legs, jointed like hers ---------- */
  const femur = px([[0, .06], [.02, .10], [.045, .10], [.06, .075], [.09, .078], [.30, .125], [.60, .088], [.88, .115], [.965, .142], [.99, .13], [1, .10]]), tibia = px([[0, .08], [.012, .105], [.035, .105], [.05, .088], [.22, .122], [.60, .092], [.90, .095], [.965, .110], [.99, .10], [1, .06]]), tarsus = px([[0, .045], [.03, .065], [.5, .050], [.90, .046], [.94, .082], [.985, .078], [1, .05]]);
  const bristles = (a, b, n, len, r) => { const d = b.clone().sub(a).normalize(); for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, rnd(.12, .92)), s = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(d).normalize(); add('bristle', tube([p.clone().addScaledVector(s, r * .6), p.clone().addScaledVector(s, r + len * rnd(.6, 1.1)).addScaledVector(d, len * rnd(.2, .7))], t => .7 * (1 - t) + .12, { seg: 3, sides: 4, cap: false })); } };
  for (const s of [-1, 1]) LEGS.forEach((L, i) => {
    const id = `${i}${s < 0 ? 'L' : 'R'}`, q = p => V(p[0] * s, p[1], p[2]).multiplyScalar(UNIT), hip = q(L.hip), knee = q(L.knee), ankle = q(L.ankle), foot = q(L.foot), d1 = knee.clone().sub(hip).normalize(), d2 = ankle.clone().sub(knee).normalize();
    bone('body'); add('plate', tube([V(hip.x * .62, hip.y * .8, -78), hip.clone().addScaledVector(d1, -5)], px([[0, .13], [.7, .125], [.85, .14], [1, .135]]), { sides: 20, shade: () => .7 }));
    bone(`thigh${id}`, 'body', hip); add('legs', ball(hip, 13.9), tube([hip.clone().addScaledVector(d1, 7), knee.clone().addScaledVector(d1, -8)], femur, { seg: 70, sides: 20, wear: rub([.97, .04], [.3, .06]) }), ball(knee, 12.7, { wear: .3 })); bristles(hip, knee, 7, 12, 12);
    const pin = d1.clone().cross(d2).normalize(); add('copper', ball(knee.clone().addScaledVector(pin, 12), 3.2, { nu: 10, nv: 8 }), ball(knee.clone().addScaledVector(pin, -12), 3.2, { nu: 10, nv: 8 }));
    bone(`shin${id}`, `thigh${id}`, knee); add('legs', tube([knee.clone().addScaledVector(d2, 8), ankle], tibia, { seg: 70, sides: 20, wear: rub([.02, .03], [.97, .03]) })); bristles(knee, ankle, 10, 14, 12);
    bone(`foot${id}`, `shin${id}`, ankle); const m = ankle.clone().lerp(foot, .5).add(V(s * L.bow * UNIT * .6, 0, L.bow * UNIT * .4)); add('legs', tube([ankle, m, foot], tarsus, { seg: 50, sides: 16 })); bristles(ankle, foot, 4, 10, 6);
    const c = V(L.claw[0] * s, L.claw[1], L.claw[2]).normalize(), e = V(c.y, -c.x, .3).normalize(); for (const j of [-1, 1]) { const o = foot.clone().addScaledVector(e, j * 5); add('bone', tube([o, o.clone().addScaledVector(c, 14).addScaledVector(e, j * 5), o.clone().addScaledVector(c, 29).addScaledVector(e, j * -1)], t => 4.6 * (1 - t) ** .7 + .4, { seg: 16, sides: 10 })); }
  });
  return finish();
}
export const flex = [['body', 'z', .05, 1.1], ['head', 'y', .3, .9], ['head', 'z', .12, 1.4], ['cage', 'z', .05, 1.7], ['fangL', 'z', .25, 5], ['fangR', 'z', -.25, 5], ...['L', 'R'].flatMap((k, j) => [0, 1, 2, 3].flatMap(i => [[`thigh${i}${k}`, 'z', .12, 2, 0], [`shin${i}${k}`, 'z', .16 * (j ? -1 : 1), 2.4], [`foot${i}${k}`, 'z', .2, 2.9]]))];
