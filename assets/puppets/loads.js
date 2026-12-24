// The seven things the staff carry about, each called what the game calls it. All stand at the same origin and one shows at a time.
// buildLoad() makes one alone, for a servant's hands.
import * as THREE from 'three';
import { V, PI, UNIT, sin, cos, abs, max, min, exp, sqrt, floor, hypot, step, mix, clamp, rnd, reseed, solid, shell, grid, cut, tube, turned, ball, hairs, spots, puppet, setDetail } from './workshop.js';
import { noise, table } from './quick.js';

export const states = ['linen', 'wing', 'leaf', 'spoon', 'blanket', 'bobbin', 'egg'];
export const stateNames = { linen: 'Linen', wing: 'Moth wing', leaf: 'Leaf', spoon: 'Spoon', blanket: 'Blanket', bobbin: 'Bobbin', egg: 'Egg' };
/** The middle of each on the sheet. */
const AT = { linen: [301, 464], wing: [903, 372], leaf: [1512, 383], spoon: [2014, 416], blanket: [455, 1168], bobbin: [1238, 1242], egg: [1902, 1246] };
const BOX = { linen: [90, 260, 640, 680], wing: [660, 100, 1140, 680], leaf: [1200, 160, 1800, 620], spoon: [1700, 290, 2353, 560], blanket: [250, 790, 700, 1568], bobbin: [940, 1040, 1540, 1460], egg: [1660, 1000, 2140, 1480] };
export const sheet = { file: 'staff-loads', cx: 0, cy: 0, sets: ['guests'], cells: states.map(s => ({ x: AT[s][0], y: AT[s][1], state: s, box: BOX[s] })) };

// what is cut out of the sheet itself: the wing, and one leaf laid flat
const art = {};
// Loading starts on import; each picture fills in when it arrives.
if (typeof document !== 'undefined') for (const n of ['wing-c', 'wing-a', 'wing-n', 'leaf-c', 'leaf-n']) { const t = art[n] = new THREE.TextureLoader().load(new URL(`./textures/art/load-${n}.avif`, import.meta.url).href); t.anisotropy = 8; if (n.endsWith('c')) t.colorSpace = THREE.SRGBColorSpace; }

export const surfacesFor = ({ make, eyes }) => {
  const own = o => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .8, ...o }), bright = (c, k) => new THREE.Color(c).multiplyScalar(k), cord = { strand: true, bump: 1.2, roughness: 1 };
  return {
    ...eyes, linen: make('guests.bandage', { bump: .55, color: '#f8f0dc' }), thread: make('guests.bandage', { bump: 0, color: '#fff4e4' }), lint: make('guests.bandage', { bump: 0, glow: .1 }),
    wing: own({ map: art['wing-c'], normalMap: art['wing-n'], alphaMap: art['wing-a'], alphaTest: .5, side: THREE.DoubleSide, roughness: .9, color: '#e6dac6' }), down: own({ color: '#b3997b', roughness: 1 }), rib: own({ color: '#86705a', roughness: 1 }),
    leaf: own({ map: art['leaf-c'], normalMap: art['leaf-n'], normalScale: new THREE.Vector2(.6, .6), roughness: .85, color: bright('#fff6dc', 1.3) }), stem: make('guests.leaf', { bump: .5, roughness: 1.3, color: '#e0d8b0' }), sepal: own({ color: '#4a2f1c' }), pith: own({ color: '#c9b78f' }),
    spoon: make('guests.spoon', { roughness: 1.1, bump: .6, color: '#f4ead0', clearcoat: .15, clearcoatRoughness: .45 }), rung: make('guests.spoon', { roughness: 1.2, color: '#a09488' }),
    tweed: make('guests.tweed', { bump: .8, color: '#c4b6a8' }), wool: make('guests.tweed', { bump: 0, color: bright('#ffffff', 1.5), glow: .3 }), twine: make('guests.gauze', { ...cord, color: '#8f7f70' }), silk: make('guests.gauze', { ...cord, color: '#fff6ea', sheen: .2 }), floss: make('guests.bandage', { bump: 0, color: '#fffaf2', glow: .15 }),
    egg: own({ color: '#c4a988', roughness: .62, clearcoat: .15, clearcoatRoughness: .5 }), veil: own({ color: '#d8c8b0', roughness: .7, transparent: true, opacity: .22, depthWrite: false }),
  };
};

/** Whether they are being made for a hand on the far side of the shaft, where a hair is nothing. */
let distant = false;
const tufts = (n, at, len, o) => distant ? [] : hairs(n, at, len, o);
const round = Math.round, turnOf = (a, b) => new THREE.Quaternion().setFromUnitVectors(a, b.clone().normalize());
/** Two faces of a flat thing, with the picture laid on by hand: f gives the middle, face(u, v) the spot in the picture. */
function pictured(nu, nv, f, face, thick, o = {}) {
  nu = cut(nu, 8); nv = cut(nv, 8); const e = .002, N = (u, v) => f(clamp(u + e), v).sub(f(clamp(u - e), v)).cross(f(u, clamp(v + e)).sub(f(u, clamp(v - e)))).normalize(), lip = (u, v) => sqrt(1 - (1 - min(1, min(u, 1 - u, v, 1 - v) / .05)) ** 2);
  return [1, -1].map(s => { const g = grid(nu, nv, (u, v) => f(u, v).addScaledVector(N(clamp(u, .01, .99), clamp(v, .01, .99)), s * thick / 2 * (o.flat ? 1 : lip(u, v))), { ...o, flip: s > 0 }), uv = g.attributes.uv; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [a, b] = face(i / nu, j / nv); uv.setXY(j * (nu + 1) + i, a, b); } return g; });
}
/** One turn of thread round an axis along x: `r(x, angle)` how far out it lies. */
const turnRound = (x0, lean, skew, r, n = 26) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, x = x0 + lean * cos(a) + skew * sin(a), q = r(x, a); return V(x, cos(a) * q, sin(a) * q); });

const MAKE = {
  /* three folded sheets, one on another */
  linen(at, add) {
    [[548, 45, 0], [470, 46, 2], [386, 49, -1]].forEach(([y0, H, dx], i) => {
      const D = 104, bent = (p, x) => p.add(V(0, 4 * noise(x * .018 + i * 9, p.z * .02) - 7 * exp(-(((x - 290) / 38) ** 2)) * clamp((p.y - at(0, y0).y) / 26, -.7, 1) * (i === 0 ? .5 : 1), 2.2 * noise(x * .025, p.y * .05, i * 5) + (p.z > 0 ? 6 * noise(x * .05, p.y * .035, i) : 0)));
      const fold = (x0, x1, h, d, scallop, o) => solid(90, 90, (v, a) => {
        const end = .06, k = v < end ? sin(v / end * PI / 2) : v > 1 - end ? sin((1 - v) / end * PI / 2) : 1, t = clamp((v - end) / (1 - 2 * end)), sq = (c, e) => (c < 0 ? -1 : 1) * abs(c) ** e, y = sq(cos(a), .74) * h * (.0 + 1 * mix(.55, 1, k)), z = sq(sin(a), .5) * d * mix(.9, 1, k), yy = v === 0 || v === 1 ? 0 : 1;
        const x = mix(x0, x1, t) + (v < end ? -7 : v > 1 - end ? 5 : 0) * k * scallop + (v < .5 ? -1 : 1) * scallop * 6 * abs(cos(y / h * 4.2 + noise(y0, z * .02))) * (.7 + .5 * noise(y0 * 3, y * .04)) * step(.12, 0, min(v, 1 - v)); return bent(at(x + dx, y0, 0).add(V(0, y * yy, z * yy)), x);
      }, { tile: 420, shade: (u, v, p) => mix(.3, 1, step(1, .55, abs((p.y - at(0, y0).y) / H)) ** .8) * mix(.8, 1, step(0, .05, min(v, 1 - v))), ...o });
      add('linen', fold(142, 444, H - 1, D, 1), fold(330, 462, H - 7, D - 6, 1, { shade: () => .8 }));
      const hem = solid(70, 12, (v, a) => { const sq = (c, e) => (c < 0 ? -1 : 1) * abs(c) ** e, b = v * 2 * PI, x = 436 + cos(b) * 11 * abs(cos(b)) ** -.4, k = 1 + (sin(b) * 1.6) / H; return bent(at(x + dx, y0, 0).add(V(0, sq(cos(a), .74) * (H + .4) * k, sq(sin(a), .5) * (D + .6) * k)), x); }, { tile: 420, shade: (u, v, p) => mix(.3, 1, step(1, .55, abs((p.y - at(0, y0).y) / H)) ** .8) }); add('linen', hem);
      if (!distant) for (let k = 0; k < 9; k++) { const y = mix(-.72, .72, k / 8) * H + rnd(-2, 2), z = D * .985; add('thread', tube([bent(at(420 + dx, y0, z).add(V(0, y, 1)), 420), bent(at(425 + dx, y0, z + 3).add(V(0, y + 1.5, 0)), 425), bent(at(431 + dx, y0, z + 1).add(V(0, y + 4, 0)), 431)], 1, { seg: 8, sides: 5, shade: () => .9 })); }
      const g = fold(142, 444, H, D + 1, 1); add('lint', ...tufts(130, spots(g), 9, { r: .3 }));
    });
  },
  /* a wing, torn off */
  wing(at, add) {
    const [x0, y0] = [1550 / 2.1216, 290 / 2.1216], W = 740 / 2.1216, H = 1000 / 2.1216, bow = (x, y) => 26 * sin((x - x0) / W * 2.6) * step(.9, .2, (y - y0) / H) + 9 * sin((x + y * .4) * .045) * step(620, 380, y) + 3 * noise(x * .03, y * .03);
    const P = (x, y, z = 0) => at(x, y, bow(x, y) + z), face = (u, v) => [u, 1 - v]; for (const z of [-.9, .9]) add('wing', pictured(54, 74, (u, v) => P(x0 + u * W, y0 + v * H, z), face, .9, { flat: true, shade: () => 1 }));
    const edge = [[768, 594], [800, 583], [850, 552], [900, 506], [950, 453], [1000, 385], [1035, 318], [1056, 255], [1065, 205], [1062, 170], [1048, 150]].map(([x, y]) => P(x - 1, y)); add('rib', tube(edge, t => mix(4.2, 1, t ** .7), { seg: 70, sides: 10, shade: t => .8 + .2 * noise(t * 30) }));       // the stiff leading edge
    for (const v of [[[772, 585], [808, 545], [840, 500], [870, 440], [900, 340], [914, 295]], [[772, 585], [812, 520], [826, 430], [820, 320]], [[772, 585], [860, 545], [915, 480], [958, 400], [975, 300]], [[745, 570], [775, 500], [782, 420], [772, 330]]]) for (const s of [-1, 1]) add('rib', tube(v.map(([x, y]) => P(x, y, s * 1.3)), t => mix(1.5, .5, t), { seg: 40, sides: 6, shade: () => .95 }));
    const root = ball(P(766, 584), [14, 12, 8], { nu: 24, nv: 16, shade: () => .4 }); add('down', root, ...tufts(420, spots(root), 17, { r: .45, up: .5 }));
    const side = [[741, 560], [743, 500], [746, 440], [751, 370], [760, 330]]; if (!distant) for (let i = 0; i < 190; i++) { const t = rnd() ** 1.3 * (side.length - 1.001), k = floor(t), f = t - k, x = mix(side[k][0], side[k + 1][0], f) + rnd(0, 4), y = mix(side[k][1], side[k + 1][1], f), l = rnd(5, 15), z = rnd(-2, 2); add('down', tube([P(x, y, z), P(x - l * .3, y - l * .6, z), P(x - l * .45, y - l, z + rnd(-4, 4))], q => .45 * (1 - q * .6), { seg: 4, sides: 3, cap: false, shade: () => 1.2 })); }
    if (!distant) for (let i = 0; i < 260; i++) { const s = i % 2 ? 1 : -1, a = rnd(.35, 1.3), l = rnd(10, 105), x = 768 + cos(a) * l * .8, y = 582 - sin(a) * l, q = rnd(8, 18); add('down', tube([P(x, y, s * 1.4), P(x + cos(a) * q * .5, y - sin(a) * q * .5, s * 4), P(x + cos(a) * q, y - sin(a) * q, s * 3.4)], t => .5 * (1 - t * .6), { seg: 4, sides: 3, cap: false, shade: () => 1.15 })); }
  },
  /* a mulberry bud, its leaves still shut */
  leaf(at, add) {
    const A = at(1385, 463), B = at(1762, 214), ax = B.clone().sub(A), L = ax.length(); ax.normalize(); const up = V(-ax.y, ax.x, 0), R = table([[0, 8], [.08, 34], [.2, 76], [.38, 112], [.52, 118], [.68, 100], [.82, 64], [.93, 27], [1, 6]]), C = (s, q, r) => A.clone().addScaledVector(ax, s * L).addScaledVector(up, sin(q) * r).add(V(0, 0, cos(q) * r));
    add('leaf', pictured(50, 40, (u, v) => C(mix(.03, .97, v), u * 2 * PI, R(mix(.03, .97, v)) * .84), (u, v) => [.5 + .3 * sin(u * 6 * PI), .1 + v * .8], 2, { flat: true, shade: () => .3 }));
    // each leaf: where it sits round the bud, from where to where along it, how wide, how high it lies, how its tip turns out
    const wide = table([[0, .05], [.06, .3], [.18, .72], [.34, .98], [.48, 1], [.65, .8], [.8, .48], [.92, .17], [1, .01]]);
    const flat = table([[0, .07], [.08, .15], [.18, .24], [.3, .31], [.42, .35], [.5, .34], [.58, .26], [.7, .17], [.82, .1], [.92, .05], [1, .008]]);       // how wide the leaf is in the picture
    const leaf = (q0, s0, s1, w, lift, curl, o = {}) => { const saw = (v, k) => 1 + .05 * (((v * 15 + k) % 1 + 1) % 1 - .5) * step(0, .1, v) * step(1, .9, v), f = (u, v) => { const x = u * 2 - 1, s = mix(s0, s1, v), out = R(min(s, .9)) * (s > .9 ? mix(1, .6, (s - .9) / .15) : 1), wd = w * wide(v) * saw(v, x < 0 ? 0 : .4), q = q0 + (o.twist ?? 0) * v + x * wd / max(out, 46), edge = abs(x) ** 3 * (o.lifted ?? 5) * step(.05, .3, v), rib = -3 * exp(-((x * wd / 5) ** 2)); return C(s, q, out + lift + edge + rib * .5 + curl * max(0, v - .86) ** 1.4 * 14 + 2.4 * noise(x * 3 + q0 * 7, v * 9, q0)); };
      add('leaf', pictured(46, 60, f, (u, v) => { return [.5 - (u * 2 - 1) * flat(v), mix(.1, .955, v)]; }, 3, { shade: (u, v, p) => (o.shade ?? 1) * mix(.86, 1.06, .5 + .5 * noise(p.x * .02, p.y * .02, 4)) }));
      const mid = Array.from({ length: 16 }, (_, i) => f(.5, i / 15).add(f(.5, i / 15).sub(A.clone().addScaledVector(ax, f(.5, i / 15).sub(A).dot(ax))).normalize().multiplyScalar(1.5))); add('stem', tube(mid, t => mix(4, .7, t ** .7), { seg: 50, sides: 9, shade: () => (o.shade ?? 1) * 1.05 })); return f(.5, 0); };
    leaf(2.4, .1, 1.0, 120, 0, 10, { shade: .8 }); leaf(3.7, .1, .97, 125, 2, 14, { shade: .8 }); leaf(.9, .2, 1.04, 100, 1, 6, { shade: .9 }); leaf(-.35, .3, 1.05, 96, 2, 8, { shade: .85 });
    leaf(4.75, .12, 1.0, 105, 5, 16, { shade: .85 }); leaf(-.02, .16, .845, 116, 8, 4, { lifted: 6 }); const top = leaf(1.22, .02, .8, 112, 15, 16, { lifted: 8 }), low = leaf(-1.3, .12, .86, 86, 16, 26, { shade: .9, lifted: 10 });
    const node = at(1356, 480), main = C(.2, 0, R(.2) + 8); add('stem', tube([at(1259, 548), at(1310, 513), node], turned([[0, 17], [.1, 18.5], [.7, 17], [1, 22]]), { seg: 40, sides: 22, shade: (t, u) => .72 + .18 * noise(u * 26, t * 3) }), tube([node, at(1388, 455, 14), at(1425, 430, 50), main], turned([[0, 17], [.4, 13], [1, 5]]), { seg: 34, sides: 16 }), tube([node, A.clone().add(V(10, 8, 0)), C(.2, 0, 0)], 24, { seg: 24, sides: 18, shade: () => .7 }), tube([node, at(1372, 440, -4), at(1392, 418), top], turned([[0, 12], [.5, 8], [1, 5]]), { seg: 34, sides: 14 }), tube([node, at(1392, 496, 4), at(1436, 482, 6), low], turned([[0, 13], [.4, 8.5], [1, 5]]), { seg: 34, sides: 14 }));
    const end = at(1258, 548), d = at(1310, 513).sub(end).normalize(); if (!distant) for (let i = 0; i < 26; i++) { const a = i * 2.4, r = sqrt(i / 26) * 16; add('pith', ball(end.clone().addScaledVector(V(-d.y, d.x, 0), cos(a) * r).add(V(0, 0, sin(a) * r)), rnd(2.4, 3.6), { nu: 8, nv: 6 })); }
    for (const [x, y, z, a, l] of [[1364, 466, 20, .75, 38], [1376, 490, 20, .4, 54], [1366, 478, -20, .9, 40]]) add('sepal', shell(12, 16, (u, v) => at(x, y, z).add(V(cos(a) * v * l, sin(a) * v * l, 5 * sin(v * 3))).add(V(-sin(a), cos(a), 0).multiplyScalar((u - .5) * 13 * (1 - v ** 1.6 * .95))).add(V(0, 0, 3 * cos((u - .5) * 3))), 2));
  },
  /* a wooden spoon, longer than whoever has it */
  spoon(at, add) {
    const tilt = .07, half = table([[0, .1], [2, 7], [7, 11.5], [20, 13], [120, 11.5], [240, 10], [300, 14], [330, 24], [360, 42], [395, 52], [425, 52.5], [455, 46], [478, 37], [492, 25], [500, 12], [503, .1]]), deep = table([[0, .1], [3, 6], [12, 9], [150, 9], [280, 9], [330, 17], [380, 33], [420, 37], [460, 28], [490, 13], [503, .1]]), rise = x => 5 * sin(x / 503 * 3), at2 = (x, y, z) => at(1763, 442).add(V(x * cos(tilt) - y * sin(tilt), x * sin(tilt) + y * cos(tilt), z));
    const hollow = (x, y) => { const q = hypot((x - 425) / 71, y / 43); return 32 * step(1, .3, q) ** .7; }, cx = -4;
    const g = solid(110, 190, (v, a) => { const x = 503 * (.5 - .5 * cos(v * PI)) ** .9, h = half(x), y = sin(a) * h, c = cos(a), face = step(300, 350, x), z = c > 0 ? c ** mix(1, .3, face) * mix(deep(x), 7, face) - hollow(x, y) * face : c * deep(x); return at2(x, y + cx * 0 + rise(x) * 0 + 1.1 * noise(x * .02, a), z); }, { tile: 260, shade: (u, v, p) => { const q = p.clone().sub(at(1763, 442)), x = q.x * cos(tilt) + q.y * sin(tilt), y = q.y * cos(tilt) - q.x * sin(tilt), h = p.z < 6 && cos(u * 2 * PI) > 0 ? hollow(x, y) / 32 : 0; return mix(1, .62, h * step(-10, 40, y)) * (.85 + .2 * noise(x * .012, y * .16, p.z * .1)); } }); add('spoon', g);
  },
  /* a blanket, rolled up and tied */
  blanket(at, add) {
    const mid = table([[-20, 466, 0], [850, 458, 0], [1000, 432, 0], [1120, 421, 0], [1240, 422, 0], [1360, 446, 0], [1500, 476, 0], [1520, 478, 0]]), ties = [[1024, 38, 0], [1172, -14, 8], [1314, -52, 0]], waist = (y, a) => ties.reduce((s, [t, l]) => s + exp(-(((y - t - l * .5 * sin(a)) / 21) ** 2)), 0);
    const wide = table([[850, 92], [940, 97], [1090, 101], [1240, 101], [1400, 98], [1500, 88]]), turns = 2.25, q1 = .66, thick = 9;       // a = 0 faces you, a quarter turn is image right
    const wall = (u, v, y0 = 852, y1 = 1492) => {       // u winds outward from the heart of the roll to the loose edge
      const a = q1 + turns * 2 * PI * (1 - u), y = mix(y0, y1, v) + 7 * noise(u * 9, v < .5 ? 0 : 5) * step(.12, 0, min(v, 1 - v)) + 20 * (1 - u) ** .7 * step(.2, 0, min(v, 1 - v)) * (v < .5 ? -1 : 1), w = waist(y, a), out = wide(y) - (1 - u) * turns * (thick + 7) - w * 13 * step(.3, .8, u), last = step(.84, 1, u) * (1 - min(1, w * 1.3)), open = step(1330, 1410, y) * step(1510, 1450, y) ** .4 + step(1010, 920, y) * mix(.75, 1, step(850, 900, y));
      const r = out + last * (8 + 46 * open) + 2.6 * noise(sin(a) * 2 + 5, y * .03, cos(a) * 2), aa = a + last * open * .3, [x] = mid(y); return at(x + sin(aa) * r, y, cos(aa) * r * .94);
    };
    const cloth = shell(210, 100, wall, thick, { tile: 215, lip: .018, shade: (u, v, p) => { const y = at(0, 0).y - p.y, a = q1 + turns * 2 * PI * (1 - u), w = waist(y, a); return mix(1, .5, w * step(.5, .9, u)) * (u < .56 ? .45 : 1) * mix(.8, 1.05, .5 + .5 * noise(p.x * .04, p.y * .04, p.z * .04)) * mix(1, .4, step(.62, .555, u) * step(.5, .55, u)); } }); add('tweed', cloth);
    add('tweed', solid(40, 40, (v, a) => { const y = mix(866, 1478, clamp((v - .06) / .88)), k = v < .06 ? v / .06 : v > .94 ? (1 - v) / .06 : 1, [x] = mid(y); return at(x + sin(a) * 58 * k, y, cos(a) * 54 * k); }, { tile: 300, shade: () => .22 }));
    // blanket stitch along both ends and the loose edge
    const stitch = (f, n, o) => { if (!distant) for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = f(t, 0), q = f(t, 1), r = f(t, .5); add('wool', tube([p, r, q], 1.1, { seg: 8, sides: 5, shade: () => .42 })); } };
    const far = (u, v, k) => { const p = wall(u, v), [x] = mid(at(0, 0).y - p.y), o = V(p.x - at(x, 0).x, 0, p.z).normalize(); return p.addScaledVector(o, k); };
    for (const s of [0, 1]) stitch((t, k) => far(mix(.56, .995, t), s ? 1 - .022 * k : .022 * k, 5.6 - 2 * abs(k - .5)), 74); stitch((t, k) => far(1 - .006 * k, mix(.02, .98, t), 5.6), 60);
    add('wool', ...tufts(3400, spots(...cloth), 24, { r: .42, up: .5 }));
    ties.forEach(([y0, l], i) => { const ring = (dy, dr) => Array.from({ length: 36 }, (_, k) => { const a = k / 36 * 2 * PI, y = y0 + l * .5 * sin(a) + dy, [x] = mid(y), r = wide(y) - 13 + 8.5 + dr + 1.2 * noise(k, i); return at(x + sin(a) * r, y, cos(a) * r * .94); }); add('twine', tube(ring(0, 0), 3.5, { ring: true, seg: 120, sides: 10, tile: 26 })); if (i === 1) add('twine', tube(ring(8, 0), 3.4, { ring: true, seg: 120, sides: 10, tile: 26 })); });
    const k = at(420, 1169, 92); add('twine', ball(k, [10, 8, 7], { nu: 18, nv: 12, tile: 26 }), tube([k, at(408, 1146, 100), at(376, 1114, 97), at(342, 1098, 80)], 4.4, { seg: 40, sides: 10, tile: 26 }), tube([k, at(438, 1184, 101), at(454, 1212, 100), at(478, 1244, 88)], 4.6, { seg: 40, sides: 10, tile: 26 }));
    for (const [x, y, z, dx, dy] of [[342, 1098, 80, -1, -.3], [478, 1244, 88, .5, 1]]) if (!distant) for (let i = 0; i < 22; i++) { const l = rnd(8, 18), a = rnd(-6, 6), b = rnd(-6, 6); add('twine', tube([at(x, y, z), at(x + dx * l * .5 + a * .5, y + dy * l * .5 + b * .5, z + a * .4), at(x + dx * l + a, y + dy * l + b, z + b * .8)], .9, { seg: 5, sides: 4, cap: false })); }
  },
  /* a bobbin, badly wound */
  bobbin(at, add) {
    const hull = x => 99 * sqrt(max(.02, 1 - (x / 233) ** 2)), O = at(...AT.bobbin); const put = g => g.translate(O.x, O.y, O.z), wood = [];
    for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI + .16, d = V(0, cos(a), sin(a)), e = V(0, -sin(a), cos(a)); wood.push(solid(14, 70, (v, b) => { const x = mix(-221, 221, v), sq = c => (c < 0 ? -1 : 1) * abs(c) ** .5, k = v === 0 || v === 1 ? .01 : 1, w = mix(4, 7.5, hull(x) / 99) * k; return V(x, 0, 0).addScaledVector(d, hull(x) - 6 + sq(cos(b)) * 6 * k + .8 * noise(x * .03, i)).addScaledVector(e, sq(sin(b)) * w); }, { tile: 120, shade: (u, v) => .75 + .25 * noise(v * 6, i, 3) + .2 * cos(u * 2 * PI) })); }
    for (const s of [-1, 1]) wood.push(solid(40, 16, (v, a) => { const b = v * PI, r = sin(b) ** .5 * 30; return V(s * 219 + cos(b) * 7, cos(a) * r, sin(a) * r); }, { tile: 120, shade: () => .8 }), solid(40, 10, (v, a) => { const b = v * 2 * PI; return V(s * 150 + cos(b) * 7, cos(a) * (68 + sin(b) * 5), sin(a) * (68 + sin(b) * 5)); }, { tile: 120, shade: () => .5 }));
    wood.push(solid(36, 30, (v, a) => V(mix(-216, 216, v), cos(a) * (v === 0 || v === 1 ? 0 : 36), sin(a) * (v === 0 || v === 1 ? 0 : 36)), { tile: 120, shade: () => .3 })); add('rung', wood.map(put));
    const full = table([[-160, 66], [-148, 80], [-120, 108], [-50, 129], [10, 131], [70, 128], [122, 108], [150, 80], [160, 66]]), lie = (x, a, k = 0) => full(clamp(x, -160, 160)) + 5 * noise(x * .025, cos(a) * 2, sin(a) * 2) + k, N = V(0, 0, 0);
    add('floss', put(solid(60, 40, (v, a) => { const x = mix(-150, 150, v), q = v === 0 || v === 1 ? 60 : lie(x, a, -10); return N.clone().set(x, cos(a) * q, sin(a) * q); }, { shade: (u, v, p) => .34 + .1 * noise(p.x * .05, p.y * .05, p.z * .05) })));
    const loop = (pts, r, o) => add('silk', put(tube(pts, r, { ring: true, seg: 46, sides: 6, tile: 16, ...o })));
    for (let i = 0; i < 165; i += distant ? 3 : 1) { const top = i > 85, over = top ? rnd(0, 7) : 0, x = top ? 138 * rnd(-1, 1) : mix(-148, 148, i / 85) + rnd(-3, 3), l = top ? 40 : 24, light = top ? rnd(.95, 1.15) : rnd(.6, .85), room = 156 - abs(x); loop(turnRound(x, clamp(rnd(-l, l), -room, room), clamp(rnd(-l, l), -room, room), (q, a) => lie(q, a, over - 3)), distant ? 5 : 2.6, { shade: () => light }); }
    for (let i = 0; i < 11; i++) add('silk', put(tube([V(-126, -48, 98), V(-90, -50 + i * 2, 116), V(20, -22 + i * 3.6, 131), V(100, 2 + i * 4.4, 122), V(150, 10 + i * 5, 92)].map(p => p.add(V(0, rnd(-1.5, 1.5), (i % 3) * 1.4))), 2.2, { seg: 50, sides: 6, tile: 16 })));       // a hank thrown across
    for (const [x, y, z] of [[-124, -52, 101], [98, 26, 118], [30, -92, 92], [128, 6, 104]]) add('silk', put(ball(V(x, y, z), [9, 8, 6], { nu: 14, nv: 10, tile: 16 })));
    const loose = [[[60, 108, 60], [70, 150, 40], [100, 148, 44], [128, 100, 70], [142, 20, 104], [150, -60, 90], [130, -128, 50], [92, -152, 10], [60, -128, 0]], [[-150, 80, 40], [-142, 106, 40], [-110, 122, 40], [-60, 126, 40]], [[-70, -112, 40], [-30, -142, 30], [20, -146, 30], [50, -128, 40]], [[-20, -124, 40], [10, -152, 20], [48, -150, 10], [66, -122, 10]], [[-124, 60, 90], [-60, -10, 128], [0, -100, 82], [-16, -128, 30]], [[96, 92, 78], [70, 20, 128], [20, -60, 116], [-40, -108, 60]]];
    for (const l of loose) add('silk', put(tube(l.map(p => V(...p)), 1.9, { seg: 70, sides: 6, tile: 16 }))); const skin = solid(40, 30, (v, a) => { const x = mix(-150, 150, v), q = lie(x, a, 1); return V(x, cos(a) * q, sin(a) * q); }); add('lint', ...tufts(1100, spots(skin), 26, { r: .34, up: .55 }).map(put));
  },
  /* an egg, too big for it, wrapped */
  egg(at, add) {
    const O = at(...AT.egg), R = y => { const t = clamp(y / 193.5, -1, 1); return 152 * sqrt(max(0, 1 - t * t)) * (1 - .085 * (t + .12) * (1 - .25 * t * t)); }, P = (y, a, k = 0) => { const r = R(y), n = V(sin(a) * r, y * .62, cos(a) * r).normalize(); return O.clone().add(V(sin(a) * r, y, cos(a) * r)).addScaledVector(n, k); };
    add('egg', solid(90, 70, (v, a) => P(-cos(v * PI) * 193.4, a, .7 * noise(sin(a) * 3, v * 7, cos(a) * 3)), { tile: 200, shade: (u, v, p) => .93 + .07 * noise(p.x * .03, p.y * .03, p.z * .03) - .28 * step(.55, .8, noise(p.x * .15, p.y * .15, p.z * .15)) * step(-.1, .5, noise(p.x * .02, p.y * .02, 7)) }));
    const low = a => -126 + 9 * sin(a + 2) + 5 * noise(sin(a) * 2, cos(a) * 2), top = a => 74 + 12 * sin(a * 2 + 1) + 7 * noise(sin(a) * 3, cos(a) * 3, 2); add('veil', solid(70, 24, (v, a) => { const b = v < .5 ? v * 2 : 2 - v * 2; return P(mix(low(a), top(a), b), a, v < .5 ? 2.2 : 1.2); }, { shade: (u, v, p) => .95 + .1 * noise(p.x * .1, p.y * .03, p.z * .1) }));
    const loop = (y, l, m, k, mat, r, o, squeeze = min(1, min(80 - y, y + 128) / hypot(l, m))) => add(mat, tube(Array.from({ length: 30 }, (_, i) => { const a = i / 30 * 2 * PI; return P(y + (l * cos(a) + m * sin(a)) * squeeze + 3 * noise(cos(a) * 2, y, sin(a) * 2), a, k); }), r, { ring: true, seg: 60, sides: 5, ...o }));
    for (let i = 0; i < (distant ? 14 : 105); i++) loop(rnd(-80, 36), rnd(-70, 70), rnd(-70, 70), rnd(1.6, 3.6), 'floss', rnd(.3, .6) * (distant ? 3 : 1), { seg: 48, sides: 3, shade: () => rnd(.85, 1.05) });
    for (const [y, l, m, r] of [[66, -6, 4, 1.5], [-20, -20, 46, 2.3], [-30, 22, -58, 1.7], [-48, 10, 36, 2.1], [-104, 16, 12, 2.2], [-60, -30, -34, 1.5], [10, 34, 30, 1.4], [18, -26, -40, 1.5]]) loop(y, l, m, 3.6, 'floss', r, { seg: 90, sides: 7, shade: () => 1.04 });
    const k = P(-88, .46, 5); add('floss', ball(k, [6, 5, 4.5], { nu: 14, nv: 10 }), tube([k, k.clone().add(V(8, 7, 3)), k.clone().add(V(16, 5, 1))], 1.2, { seg: 10, sides: 5 }), tube([k, k.clone().add(V(-3, -10, 3)), k.clone().add(V(-9, -16, 0))], 1.2, { seg: 10, sides: 5 }));
    const skin = solid(40, 24, (v, a) => P(mix(-118, 66, v), a, 3)); add('lint', ...tufts(170, spots(skin), 34, { r: .28, up: .7 }));
  },
};

/** One load alone, standing at its own middle. `mats` is what surfacesFor() gives. */
export function buildLoad(id, mats, detail = 1) {
  setDetail(detail); distant = detail < .12; reseed(17 + states.indexOf(id)); const [x, y] = AT[id], p = puppet(`load-${id}`, x, y, mats); MAKE[id](p.at, (mat, ...gs) => { if (gs.length) p.add(mat, ...gs); }); const g = p.finish(); if (id === 'egg') for (const m of g.children) m.castShadow = !/floss|veil|lint/.test(m.name); return g;       // silk this fine casts nothing
}
/** All seven, or only the one called `only`. */
export function build(mats, detail = 1, only) {
  const root = new THREE.Group(), bones = { root }; root.name = 'loads'; let triangles = 0, meshes = 0;
  for (const s of only ? [only] : states) { const g = buildLoad(s, mats, detail); bones[s] = g; root.add(g); triangles += g.userData.triangles; meshes += g.userData.meshes; }
  root.userData = { bones, triangles, meshes }; setState(root, only ?? 'linen'); return root;
}
export function setState(root, state) { for (const s of states) if (root.userData.bones[s]) root.userData.bones[s].visible = s === state; root.userData.state = state; }
export const flex = states.flatMap((s, i) => [[s, 'y', .5, .8], [s, 'z', .06, 1.7]]);
