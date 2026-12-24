// The other twenty-four, in the order the game keeps them: three to a floor, from the lobby up to the roof.
// Each has its own cocoon, face and the one thing that was not taken from it, measured off the three sheets of eight.
import { V, PI, sin, cos, abs, max, min, exp, sqrt, sign, step, mix, clamp, table, noise, rnd, shell, grid, cut, tube, turned, ball, block, hypot, floor } from './workshop.js';

/** One px of these sheets is this many of the plain sibling's. */
export const SMALL = .51;
export const LEAF = [370, 1220, 520, 1360], TICKET = [1840, 1290, 1930, 1405];

/* ---------- faces: brows [outer, middle, inner] and mouths, on the right half, in px from the middle of the face ---------- */
const FLAT = [[82, 664], [57, 654], [33, 653]], SAD = [[84, 667], [56, 658], [28, 643]], CROSS = [[82, 648], [54, 656], [24, 674]], HIGH = [[80, 662], [62, 648], [42, 645]], LOW = [[82, 668], [54, 656], [26, 645]];
const smile = (w, y, deep) => ({ line: [[-w, y], [-w * .55, y + deep * .72], [0, y + deep], [w * .55, y + deep * .72], [w, y]] });
const tent = (w, y, up) => ({ line: [[-w, y + up], [-w * .6, y + up * .62], [-w * .12, y], [w * .12, y], [w * .6, y + up * .62], [w, y + up]] });
/** An open one: half-width, then the upper and lower lip as (−1…1) → y. */
const open = (w, top, low) => ({ w, top, low });
const round = (w, h, y) => open(w, t => y - h * sqrt(max(0, 1 - t * t)), t => y + h * sqrt(max(0, 1 - t * t)));
const ASLEEP = { line: smile(20, 785, 3), smile: smile(28, 782, 9), open: round(9, 9, 786), small: smile(12, 786, 2), frown: tent(20, 779, 9) };

/* ---------- cocoons: [y, half-width] down the outline, and how the bottom ends ---------- */
const knot = { end: 'knot' }, cone = { end: 'cone' };
const HANG = { full: [330, 'full'], low: [378, 'small'] };
const USUAL = [[388, 60], [400, 90], [420, 132], [440, 162], [460, 182], [500, 216], [540, 241], [580, 258], [620, 270], [700, 272], [780, 272], [860, 267], [940, 259], [1000, 257], [1040, 254], [1080, 242], [1120, 219], [1160, 186], [1200, 143], [1244, 84]];
const STOUT = [[372, 50], [390, 98], [420, 155], [440, 180], [460, 198], [500, 231], [540, 255], [580, 272], [620, 282], [700, 284], [780, 283], [860, 279], [940, 271], [1000, 269], [1040, 265], [1080, 252], [1120, 230], [1160, 202], [1200, 162], [1244, 88]];
const LEAN = [[412, 52], [430, 92], [460, 148], [500, 186], [540, 214], [580, 231], [620, 243], [700, 246], [780, 243], [860, 239], [940, 237], [1000, 233], [1040, 227], [1080, 212], [1120, 187], [1160, 150], [1200, 118]];

/* ---------- keepsakes. k has the workshop's tools bound to this cocoon: P(x, y) a sheet pixel to [x, y], on(x, y, out) a point on its front ---------- */
const strands = (k, mat, pts, r, o = {}) => k.add(mat, tube(pts, r, { sides: 7, seg: 30, tile: 90, ...o }));
/** A cloth that lies on the front of the cocoon: f(u, v) gives [x, y, out]. */
const laid = (k, nu, nv, f, thick, o) => shell(nu, nv, (u, v) => k.on(...f(u, v)), thick, o);

function key(k) {
  const z = 203, p = (x, y, d = 0) => { const [a, b] = k.P(x, y); return k.at(a, b, z + d); }; k.hang('keep', p(457, 452));
  strands(k, 'twine', [k.on(...k.P(456, 449), -6), p(457, 456), p(456, 500, 3), p(454, 540, 3), p(453, 552, 7), p(452, 558, 0), p(451, 550, -5), p(455, 520, -2)], 2.6);
  const c = p(453, 564); k.add('brass', tube(Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 2 * PI; return c.clone().add(V(sin(a) * 30, cos(a) * 25, 0)); }), 6.6, { ring: true, seg: 44, sides: 10, wear: t => .3 + .4 * noise(t * 9) }));
  k.add('brass', tube([p(453, 577), p(454, 633)], turned([[0, 10], [.05, 13], [.09, 13], [.12, 7.5], [.16, 12], [.2, 12], [.23, 7], [.9, 7], [.93, 8.5], [1, 7]]), { seg: 60, sides: 14, round: true }));
  for (const [x, y, w, h] of [[463, 620.5, 9, 14], [470, 615, 9, 5], [469, 626, 9, 5]]) k.add('brass', block(p(x, y), [w, h, 4.4], 2, { n: 8 }));
}
function tassel(k) {
  k.hang('keep', k.on(206, 1015, 12)); const tilt = 17;
  for (const [y, r] of [[985, 9.6], [1005, 9.6]]) k.add('sash', tube(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * 2 * PI; return k.skin(a, y + tilt * sin(a) + 2.5 * noise(a * 2, y), 6); }), r, { ring: true, seg: 150, sides: 8, tile: 62 }));
  const o = [206, 1016]; for (let i = 0; i < 3; i++) { const a = i * 1.1 - 1.1; k.add('sash', tube(Array.from({ length: 14 }, (_, j) => { const q = j / 14 * 2 * PI; return k.on(o[0] + cos(q) * 15 * cos(a) - sin(q) * 23 * sin(a), o[1] + cos(q) * 15 * sin(a) + sin(q) * 23 * cos(a), 13 + 10 * cos(q * 2 + i)); }), 8.4, { ring: true, seg: 34, sides: 8, tile: 62 })); }
  k.add('sash', ball(k.on(o[0], o[1], 12), [15, 20, 13], { nu: 18, nv: 12 }));
  for (const [x, top, len, lean, dz] of [[188, 1062, 128, -11, 4], [220, 1056, 126, 16, -8]]) {
    const z = 176 + dz, at = (dx, y, d = 0) => k.at(x + dx, y, z + d); strands(k, 'sash', [k.on(204, 1024, 14), at(2, 1042, 8), at(0, top + 4)], 7.5, { tile: 62 });
    k.add('sash', ball(at(0, top + 10), [16, 17, 15], { nu: 20, nv: 14, tile: 46 })); for (const y of [27, 32, 37]) k.add('sash', tube(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 2 * PI; return at(sin(a) * 11, top + y, cos(a) * 11); }), 3.4, { ring: true, seg: 22, sides: 6, tile: 30 }));
    for (let i = 0; i < 34; i++) { const a = i * 2.4, r = sqrt((i + .5) / 34), e = len + rnd(-9, 5) + 4 * r; k.add('sash', tube([at(sin(a) * r * 9, top + 26, cos(a) * r * 9), at(sin(a) * r * 17 + lean * .3, top + 58, cos(a) * r * 16), at(sin(a) * r * 21 + lean + rnd(-2, 2), top + e, cos(a) * r * 19)], 3.1, { seg: 10, sides: 5, tile: 44, shade: t => mix(.62, 1, step(0, .5, t)) * rnd(.86, 1) })); }
  }
}
function napkin(k) {
  k.hang('keep', k.on(0, 850, 20)); const w = table([[0, 137], [.1, 139], [.2, 130], [.55, 74], [.9, 22], [1, 7]]);
  const fold = (x, v) => 7 * sin(x * .055 + 1.2) * (1 - v * .7) + 9 * exp(-(((x + 20 - 50 * v) / 13) ** 2)) + 6 * exp(-(((x - 62 + 50 * v) / 12) ** 2)) * (1 - v);
  k.add('linen', laid(k, 40, 40, (u, v) => { const x = mix(-1, 1, u) * w(v) + 2 - 4 * v; return [x, mix(836 + 10 * cos(x * .023) - 6 * u, 1015, v), 26 + fold(x, v) + 22 * step(.62, .1, v) - 34 * step(.1, 0, v)]; }, 6, { tile: 340, lip: .035, inside: .85, shade: (u, v) => mix(.75, 1, step(0, .16, v)) }));
}
function peg(k) {
  const y0 = 304, y1 = 512, z = y => mix(104, 226, (y - y0) / (y1 - y0)); k.hang('keep', k.at(0, 420, 160));
  for (const s of [-1, 1]) {
    // half a peg: straight outside, and inside it opens at the top, closes at the wire, has a round bite, and closes again
    const inner = table([[0, 10], [.38, 4], [.5, 3.5], [.62, 3.5], [.68, 8], [.72, 11], [.76, 8], [.82, 2.2], [.97, 1.5], [1, 6]]), outer = table([[0, 31], [.05, 33], [.45, 35], [.52, 32], [.58, 32], [.64, 36], [.94, 35], [1, 29]]);
    k.add('wood', shell(12, 46, (u, v) => { const y = mix(y0, y1, v); return k.at(s * mix(inner(v), outer(v), u), y, z(y)); }, 26, { tile: 210, lip: .06, shade: (u, v) => (.82 + .18 * step(.0, .1, u)) * (1 - .4 * exp(-(((v - .55) / .04) ** 2))) }));
  }
  const wy = y0 + (y1 - y0) * .55, w = (x, y, d) => k.at(x, y, z(y) + d); for (let i = 0; i < 3; i++) k.add('steel', tube(Array.from({ length: 12 }, (_, j) => { const a = j / 12 * 2 * PI; return w(sin(a) * 9, wy + cos(a) * 9 - 12, 16 + i * 0 - i * 10); }), 2.3, { ring: true, seg: 20, sides: 6 }));
  strands(k, 'steel', [w(8, wy - 14, 17), w(24, wy - 6, 18), w(37, wy + 2, 14), w(38, wy + 3, -14)], 2.4, { straight: false }); strands(k, 'steel', [w(-8, wy - 16, 17), w(-37, wy - 24, 15), w(-40, wy, 10), w(-37, wy + 6, -12)], 2.4);
}
function scarf(k) {
  k.hang('keep', k.on(-120, 900, 30)); const mid = a => 908 + 26 * cos(a) - 6 * sin(a), H = 60;
  k.add('knit', shell(22, 150, (u, v) => { const a = v * 2 * PI + PI, y = mid(a) + mix(-H, H, u), r = 20 + 7 * sin(PI * u) + 2.4 * noise(a * 5, u * 2); return k.skin(a, y, r); }, 19, { tile: 540, open: 'tb', lip: .12, shade: (u, v) => mix(.72, 1, sin(PI * u) ** .6) }));
  // the loose end comes over the band and hangs
  k.add('knit', shell(18, 60, (u, v) => { const x = mix(-148, -116, step(.35, 0, v)) + mix(-1, 1, u) * mix(50, 58, v) - 50 * v, y = mix(862, 1212, v) + 9 * (u - .5) * v, up = step(0, .1, v); return k.at(x, y, k.on(clamp(x, -190, 0), min(y, 1010), 0).z + mix(14, 52, up) * mix(1, .42, step(.3, .75, v)) + 5 * sin(PI * u) - 26 * step(.4, 1, v)); }, 20, { tile: 540, lip: .08, shade: (u, v) => mix(.66, 1, sin(PI * u) ** .5) }));
  // a ribbed roll where it turns over
  k.add('knit', tube([k.on(-176, 858, 30), k.on(-122, 848, 44), k.on(-64, 862, 34)], t => 17 + 5 * sin(PI * t), { seg: 20, sides: 12, tile: 540 }));
}
function ticket(k) {
  const s = 115 / 512, X = x => TICKET[0] + x * s, Y = y => TICKET[1] + y * s, L = table([[0, 104, 74], [.36, 116, 200], [.62, 109, 300], [.84, 89, 380], [1, 57, 428]]), Rr = table([[0, 347, 74], [.18, 374, 130], [.42, 373, 210], [.82, 351, 350], [1, 347, 404]]);
  const z = 168, p = (x, y, d = 0) => k.at(...k.P(x, y), z + d); k.hang('keep', p(1896, 1252));
  const g = shell(26, 34, (u, v) => { const [a, b] = L(v), [c, d] = Rr(v), x = mix(a, c, u), y = mix(b, d, u) - 28 * sin(PI * u) * (1 - v) ** 3 + 66 * sin(PI * min(1, u * .86)) ** .9 * v ** 4; return p(X(x), Y(y), 54 * u * (1 - v * .45) + 7 * noise(u * 2.2, v * 2.6) + 16 * step(.7, 1, u) * step(.75, 1, v) - 8 * v); }, 3.4, { lip: .03 });
  k.add('ticket', ...g.map(q => k.art(q, TICKET)));
  strands(k, 'twine', [k.on(...k.P(1897, 1250), -4), k.on(...k.P(1896, 1262), 12), p(1891, 1290, 48), p(1894, 1311, 45), p(1896, 1316, 30), p(1899, 1300, 26), k.on(...k.P(1897, 1272), 8)], 3);
}
function frill(k) {
  const y0 = 1236, N = 18; k.hang('keep', k.at(0, y0 + 8, 0));
  k.add('paper', shell(288, 14, (u, v) => { const a = u * 2 * PI, fold = 2 * abs(((u * N + .25) % 1) - .5) * 2 - 1, L = mix(0, 1, v), r = mix(34, 172, L ** .95) * (1 + .05 * fold * L), w = sin(a), out = w * .93; return k.at(r * sin(out) * 1.16, y0 + 206 * L * cos(out * .82), cos(a) * mix(26, 66, L) + fold * 9 * L * sign(cos(a) || 1) * sqrt(abs(cos(a)))); }, 3, { tile: 160, open: 'lr', lip: .05, shade: (u, v) => (.8 + .2 * step(-.6, .5, 2 * abs(((u * N + .25) % 1) - .5) * 2 - 1)) * mix(.68, 1, step(0, .35, v)) }));
  k.add('paper', ball(k.at(0, y0 + 14, 0), [44, 24, 42], { nu: 24, nv: 12, shade: .7 }));
}
function bow(k) {
  k.hang('keep', k.on(2, 938, 20));
  for (const s of [-1, 1]) for (const back of [0, 1]) {
    const h = table([[0, 16], [.18, 22], [.6, 52], [.9, 61], [1, 59]]), o = back ? .93 : 1;
    k.add('satin', shell(26, 24, (u, v) => { const x = mix(8, 148 * o, u), q = v * 2 - 1, y = 938 + q * h(u) * o - (back ? 5 : 0) - 4 * u * s * .3, puff = back ? 4 : 13 + 24 * sin(PI * clamp(u * .92 + .06)) * sqrt(max(0, 1 - q * q * .9)); return k.on(2 + s * x, y, puff + 5 * exp(-(((q - .24 + .3 * u) / .13) ** 2)) * (1 - u) - 5 * exp(-(((q + .2 - .3 * u) / .12) ** 2)) * (1 - u * .8)); }, 7, { tile: 30, lip: .06, inside: .6, shade: (u, v) => mix(.5, 1, step(0, .3, u)) }));
  }
  k.add('satin', tube([k.on(2, 906, 10), k.on(2, 916, 32), k.on(2, 940, 37), k.on(2, 962, 31), k.on(2, 972, 8)], (t, a) => 17 + 1.6 * cos(a * 5), { seg: 26, sides: 20, tile: 30 }));
}
function feet(k) {
  const T = [[[1820, 457], [1820, 487], [1824, 511], [1830, 534], [1834, 556], [1842, 578], [1855, 603], [1873, 636]], [[2161, 444], [2161, 473], [2160, 508], [2152, 540], [2146, 567], [2138, 590], [2126, 608], [2108, 630]]];
  T.forEach((row, j) => { const s = j ? 1 : -1; k.hang(j ? 'keepR' : 'keepL', k.skin(s * PI / 2, 1040, 0)); row.forEach((q, i) => {
    const [x, y] = k.P(...q), tip = k.at(x, y, 26 + 9 * sin(i * 2.1)), lift = j ? [-14, -14, -20, -22, -22, -20, -14, -8][i] : [22, 26, 26, 24, 14, 10, 4, 2][i] * -1, ry = y + lift * (j ? 1 : 1) * .9, root = k.at(s * (k.half(min(ry, 1236)) - 22), min(ry, 1262), 10), d = tip.clone().sub(root), len = d.length();
    k.add('felt', tube([root, root.clone().addScaledVector(d, .5).add(V(0, 4, 3)), tip], turned([[0, 25], [.3, 22], [.5, 20], [.55, 15], [.6, 18.5], [.76, 17], [.79, 12], [.84, 14.5], [.96, 11.5], [1, 7]]), { seg: 34, sides: 11, tile: 90, shade: t => mix(.7, 1, step(.1, .5, t)) * (1 - .3 * exp(-(((t - .55) / .02) ** 2)) - .3 * exp(-(((t - .79) / .02) ** 2))) }));
    d.normalize(); k.add('claw', tube([tip.clone().addScaledVector(d, -2), tip.clone().addScaledVector(d, 5).add(V(0, -1, 0)), tip.clone().addScaledVector(d, 11).add(V(0, -5, 0))], t => 4.6 * (1 - t) + .5, { seg: 6, sides: 6 })); if (len > 0) k.fuzz(tip.clone().lerp(root, .5), 16, 6);
  }); });
}
function leaf(k) {
  const s = 150 / 512, W = (x, y, o) => [...k.P(LEAF[0] + x * s, LEAF[1] + y * s), o], A = table([[0, 200, 286], [.1, 189, 250], [.24, 190, 205], [.36, 220, 160], [.5, 262, 112], [.64, 320, 92], [.78, 385, 78], [.9, 436, 54], [1, 478, 36]]), B = table([[0, 206, 290], [.1, 228, 314], [.24, 284, 322], [.36, 332, 298], [.5, 372, 252], [.64, 398, 206], [.78, 424, 148], [.9, 452, 92], [1, 478, 36]]);
  k.hang('keep', k.on(...W(120, 380, 12)));
  const lift = v => 14 + 34 * step(.35, 1, v), put = (x, y, o) => { const [a, b] = W(x, y); return k.at(a, b, k.on(min(a, 212), b, 0).z + o); };
  k.add('leaf', ...shell(24, 60, (u, v) => { const [a, b] = A(v), [c, d] = B(v), q = u * 2 - 1, saw = 1 - .13 * (((v * 13 + (q > 0 ? .4 : 0)) % 1)) * abs(q) ** 6 * step(1, .9, v), m = [(a + c) / 2, (b + d) / 2]; return put(mix(m[0], q < 0 ? a : c, abs(q) * saw), mix(m[1], q < 0 ? b : d, abs(q) * saw), lift(v) + 11 * abs(q) ** 1.3 + 4 * sin(v * 9 + q)); }, 3, { lip: .03 }).map(g => k.art(g, LEAF)));
  k.add('stem', tube([put(24, 446, 8), put(80, 392, 13), put(140, 338, 15), put(206, 284, 20)], t => 5.8 - 1.6 * t, { seg: 30, sides: 9, shade: t => 1 }));
}
function rain(k) { for (const [x, y, r] of [[1401, 1251, 19], [1480, 1257, 19], [1355, 1302, 19], [1540, 1348, 20]]) { const [a, b] = k.P(x, y), h = k.half(b) + 2, p = k.skin(Math.asin(clamp(a / h, -.96, .96)), b, 6); k.hang('keep', p); k.add('drop', ball(p, [r, r * 1.08, r * .9], { nu: 26, nv: 18, shade: (u, v, q) => { const x = q.x / r, y = q.y / r, d = hypot(x, y); return mix(.62, 1.5, step(-.7, .8, x * .5 - y * .8)) * mix(1, .3, step(.72, 1, d)); } })); k.add('spark', ball(p.clone().add(V(-r * .36, r * .42, r * .72)), [r * .2, r * .26, 1.6], { nu: 8, nv: 6 }), ball(p.clone().add(V(r * .3, -r * .52, r * .6)), [r * .3, r * .09, 1.2], { nu: 8, nv: 6 })); } }
function twin(k) {
  const x0 = 373, z0 = 30, p = (x, y, z = z0) => k.at(...k.P(x, y), z); k.hang('keep', k.skin(PI / 2, 560, 0));
  strands(k, 'thread', [k.skin(1.35, 520, 2), p(498, 262, 20), p(530, 325, 26), p(543, 370), p(549, 412)], 6, { seg: 40, tile: 150 }); strands(k, 'thread', [k.skin(1.4, 845, 2), p(520, 402, 20), p(541, 412)], 5.4, { tile: 150 });
  const R = table([[848, 12], [862, 34], [885, 62], [920, 84], [960, 91], [1000, 86], [1060, 68], [1110, 50], [1150, 34], [1172, 14]]);
  k.wound({ x0, z0, R, top: 850, end: 1170, r: 7.4, gap: 11.5, tilt: 15, over: [[868, 24], [882, 26], [1030, 34], [1048, 38], [1066, 42], [1084, 46], [1120, 40]] });
  const c = p(552, 461, z0 + 84); k.add('ring', tube(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 2 * PI, x = sin(a) * 48, y = cos(a) * 48; return c.clone().add(V(x, y, -.0042 * x * x)); }), 8.6, { ring: true, seg: 70, sides: 9, tile: 150 }));
  k.add('face', ball(c.clone().add(V(0, 0, -16)), [44, 44, 26], { nu: 32, nv: 20, tile: 120, shade: (u, v, q) => mix(.6, 1, step(44, 30, hypot(q.x, q.y))) })); for (const s of [-1, 1]) k.add('lash', tube([c.clone().add(V(s * 7, 1, 9)), c.clone().add(V(s * 15, 0, 8.6)), c.clone().add(V(s * 23, 1, 6))], 2.7, { seg: 8, sides: 7 }));
}
function loose(k) {
  const q = [[1498, 610, 40], [1482, 645, 46], [1462, 675, 48], [1441, 692, 44], [1448, 706, 40], [1480, 716, 36], [1507, 738, 30], [1513, 765, 26], [1494, 797, 24], [1462, 822, 24], [1443, 850, 26], [1447, 880, 28], [1464, 906, 28], [1484, 934, 28]].map(([x, y, z]) => k.at(...k.P(x, y), z)); k.hang('keep', q[3]);
  strands(k, 'thread', q, t => 8.4 - 1.6 * t, { seg: 120, sides: 8, tile: 165 }); const e = q[13], d = e.clone().sub(q[12]).normalize();
  for (let i = 0; i < 16; i++) k.add('fuzz', tube([e.clone().addScaledVector(d, -6), e.clone().addScaledVector(d, 9).add(V(rnd(-5, 5), rnd(-4, 4), rnd(-4, 4))), e.clone().addScaledVector(d, 20).add(V(rnd(-13, 13), rnd(-9, 9), rnd(-9, 9)))], t => 1.7 * (1 - t * .7), { seg: 4, sides: 3 }));
}
function stitches(k) {
  k.hang('keep', k.on(0, 994, 0));
  const Y = 994, y = a => Y + 5 * sin(a * 2) - 4; for (let i = 0; i < 26; i++) { const a = -1.36 + i * 2 * PI / 26 + .03 * noise(i * 3.3), l = .02 + .035 * sin(a), h = 27 + 3 * noise(i * 1.7); k.add('black', tube([k.skin(a + l, y(a) - h, -2), k.skin(a + l * .8, y(a) - h * .8, 8), k.skin(a, y(a), 12), k.skin(a - l * .5, y(a) + h * .8, 8), k.skin(a - l, y(a) + h, -2)], 3, { seg: 14, sides: 7 })); }
  k.add('black', tube(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 2 * PI; return k.skin(a, y(a) + 2 * noise(i), 6); }), t => 1.1 + .7 * noise(t * 60), { ring: true, seg: 160, sides: 5 }));
}
function needle(k) {
  const z = k.half(1062) + 8, p = (x, y, d = 0) => k.at(...k.P(x, y), z + d), a = p(181, 1239), b = p(526, 1351), d = b.clone().sub(a), n = V(-d.y, d.x, 0).normalize(), at = t => a.clone().addScaledVector(d, t); k.hang('keep', at(.45));
  // a flat eye with a hole in it, then a long taper
  const eye = at(.052), E = Array.from({ length: 28 }, (_, i) => { const q = i / 28 * 2 * PI; return eye.clone().addScaledVector(d, .042 * cos(q)).addScaledVector(n, 11 * sin(q) * (1 + .1 * cos(q))); }); k.add('bone', tube(E, 7.4, { ring: true, seg: 60, sides: 12, tile: 200 }));
  k.add('bone', tube([at(.088), at(.55), b], turned([[0, 15], [.08, 16.5], [.3, 15], [.62, 11], [.88, 5.6], [.97, 2.4], [1, .8]]), { straight: true, seg: 60, sides: 16, tile: 200 }));
  for (const [i, s] of [-1, 0, 1, 2].entries()) { const c = at(.5 + s * .032); k.add('thread', tube([[-74, -26, -34], [-44, -14, -2], [0, 0, 15], [44, 15, 2], [76, 25, -30]].map(([x, y, w]) => c.clone().add(V(x - s * 3, y * 1.5 + 6, w))), 9.6, { seg: 34, sides: 9, tile: 110, shade: () => 1 - i * .02 })); }
}
function feather(k) {
  const z = 236, p = (x, y, d = 0) => k.at(...k.P(x, y), z + d), q = [p(714, 1166, -56), p(738, 1194, -30), p(768, 1224, -6), p(800, 1248, 14), p(835, 1270, 16)]; k.hang('keep', q[4]); const at = t => { const i = min(3, floor(t * 4)), f = t * 4 - i; return q[i].clone().lerp(q[i + 1], f); };
  k.add('quill', tube(q, t => 1 + 2 * t, { seg: 30, sides: 7 }));
  const W = [table([[0, 34], [.1, 44], [.3, 60], [.5, 62], [.72, 44], [.95, 22]]), table([[0, 34], [.08, 38], [.3, 54], [.5, 66], [.72, 56], [.95, 26]])];
  [-1, 1].forEach((s, j) => { const N = cut(130, 40); for (let i = 0; i < N; i++) {
    const t = .01 + .95 * i / N, o = at(t), d = at(min(1, t + .03)).sub(at(max(0, t - .03))).normalize(), out = V(-d.y, d.x, 0).multiplyScalar(-s).normalize(), down = step(.52, .8, t), split = noise(t * (j ? 11 : 9), s * 3) , l = W[j](t) * (1 + .1 * down * rnd(-3, 3)) * (1 - .16 * step(-.35, -.65, split)), back = mix(-1.9, -.4, step(-.12, .3, t)) + down * rnd(-.5, .5) + .2 * step(.1, .5, split);
    const e = [0, .35, .7, 1].map(f => o.clone().addScaledVector(out, l * f * (1 - .18 * f)).addScaledVector(d, l * (back * f + .12 * f * f) * 1).add(V(0, -down * 9 * f * f * rnd(0, 1.4), 9 * sin(f * 2) + down * rnd(-12, 12) * f + 4 * s * f)));
    k.add('down', k.strip(e, down > .4 ? 1.7 : t < .02 ? 1.2 : mix(3.7, 2, down) * 130 / N, V(0, 0, 1), mix(1, .66, rnd() * (j ? 1 : .7))));
  } });
}
function split(k) {
  const w = v => 26 * sin(PI * clamp(v)) ** .8 * mix(.5, 1.12, step(0, .62, v)), y = v => mix(938, 1286, v); k.hang('keep', k.on(4, 1100, 0));
  k.add('light', grid(cut(12, 6), cut(40, 16), (u, v) => k.on(4 + (u * 2 - 1) * (w(v) + 1), y(v), -12), { flip: true, shade: (u, v) => mix(.3, 1, (1 - abs(u * 2 - 1)) ** .8 * step(0, .3, v) ** .5) }));
  const halo = (wide, tall, out, k0) => grid(cut(24, 10), cut(24, 10), (u, v) => { const a = u * 2 * PI; return k.at(4 + sin(a) * v * wide, 1155 + cos(a) * v * tall, k.half(1100) + out); }, { shade: (u, v) => k0 * (1 - v) ** 2 }); k.add('halo', halo(90, 215, 14, .06));
}

const HOLD = { x: [362, 905, 1447, 1990], y: [331, 1126] };
let count = 0;
/** id, the button's name, outline, face when awake, and asleep as the game has it. */
const one = (id, name, top, rows, tail, face, asleep, o = {}) => { const i = count++; return { id, name, cocoon: i, sheet: 1 + floor(i / 8), cx: HOLD.x[i % 4], cy: HOLD.y[floor(i % 8 / 4)], neck: HANG[top], rows, ...tail, ...face, asleep: ASLEEP[asleep], ...o }; };
export const WHO = [
  one('key', 'Room key', 'full', STOUT.map(([y, r]) => [y, r - 6]), knot, { brows: FLAT, mouth: smile(33, 777, 13) }, 'open', { keep: key }),
  one('tassel', 'Tassel', 'low', [[404, 46], [420, 70], [440, 112], [460, 146], [500, 187], [540, 219], [580, 236], [620, 247], [700, 249], [780, 247], [860, 242], [940, 238], [1000, 236], [1040, 228], [1080, 214], [1120, 188], [1160, 150], [1200, 124], [1240, 104], [1280, 86], [1320, 68], [1350, 56], [1376, 34]], cone, { mouth: smile(28, 776, 9) }, 'smile', { keep: tassel }),
  one('napkin', 'Napkin', 'full', [[352, 54], [370, 116], [390, 154], [420, 198], [460, 240], [500, 268], [540, 289], [580, 304], [620, 312], [700, 314], [780, 311], [860, 308], [940, 301], [1000, 297], [1040, 291], [1080, 280], [1120, 262], [1160, 236], [1200, 200], [1240, 142], [1262, 90]], { end: 'nub' }, { brows: SAD, mouth: open(31, t => 776 - 5 * (1 - t * t) + 3, t => 776 + 23 * sqrt(max(0, 1 - t * t)) ** 1.2) }, 'small', { keep: napkin, up: -22 }),
  one('peg', 'Clothes peg', 'low', LEAN.map(([y, r]) => [y - 14, r]).map(([y, r]) => [y, r + 20 * step(420, 560, y)]).concat([[1240, 86]]), knot, { eye: 'up', mouth: open(28, t => 777 + 6 * (1 - t * t), t => 777 + 17 * (1 - t * t)) }, 'line', { keep: peg }),
  one('open', 'Open mouth', 'full', STOUT, knot, { brows: FLAT.map(([x, y]) => [x, y + 2]), mouth: round(21, 14, 783), wet: true }, 'open'),
  one('scarf', 'Scarf', 'full', STOUT, knot, { brows: LOW, eye: 'wide', mouth: { line: [[-29, 783], [-18, 787], [-7, 780], [0, 775], [7, 780], [18, 787], [29, 783]] } }, 'line', { keep: scarf }),
  one('smoke', 'Scorched', 'low', [[402, 46], [420, 112], [440, 149], [460, 174], [500, 210], [540, 238], [580, 256], [620, 265], [700, 267], [780, 265], [860, 258], [940, 257], [1000, 252], [1040, 248], [1080, 236], [1120, 211], [1160, 180], [1200, 142], [1240, 116], [1280, 95], [1320, 76], [1360, 58], [1392, 46], [1410, 28]], cone, { brows: SAD.map(([x, y]) => [x, y + 2]), eye: 'heavy', mouth: round(7, 5, 779) }, 'line', { scorch: true }),
  one('ticket', 'Kitchen ticket', 'full', STOUT, knot, { brows: CROSS, mouth: tent(27, 773, 14) }, 'frown', { keep: ticket }),
  one('frill', 'Cutlet frill', 'full', [[352, 60], [370, 122], [390, 160], [420, 210], [460, 246], [500, 274], [540, 294], [580, 309], [620, 318], [700, 317], [780, 314], [860, 314], [940, 307], [1000, 304], [1040, 297], [1080, 285], [1120, 268], [1160, 248], [1200, 212], [1240, 150], [1254, 104]], { end: 'none' }, { brows: SAD, mouth: tent(25, 772, 15) }, 'small', { keep: frill, up: -22, dim: .55 }),
  one('bow', 'Bow tie', 'full', USUAL.slice(0, -2).concat([[1200, 142], [1240, 110], [1285, 78]]), { end: 'knot', down: 24 }, { mouth: smile(27, 772, 20) }, 'smile', { keep: bow }),
  one('dream', 'Dreaming', 'full', USUAL, knot, { mouth: smile(24, 780, 4) }, 'smile', { shut: true }),
  one('feet', 'Sixteen feet', 'full', USUAL.slice(0, -2).concat([[1200, 158], [1240, 128], [1280, 100], [1320, 78], [1360, 58], [1392, 32]]), cone, { brows: LOW, mouth: tent(20, 770, 13) }, 'line', { keep: feet }),
  one('leaf', 'Mulberry leaf', 'full', USUAL, knot, { brows: HIGH, mouth: smile(29, 777, 11) }, 'smile', { keep: leaf }),
  one('cross', 'Cross', 'full', [[362, 52], [380, 104], [400, 144], [420, 178], [460, 219], [500, 250], [540, 274], [580, 292], [620, 303], [700, 304], [780, 303], [860, 298], [940, 289], [1000, 288], [1040, 284], [1080, 272], [1120, 248], [1160, 220], [1200, 180], [1240, 114], [1254, 84]], { end: 'nub' }, { brows: CROSS.map(([x, y]) => [x, y + 2]), mouth: open(18, t => 770 + 9 * abs(t) ** 2.5, t => 791), creased: true }, 'open', { up: -14 }),
  one('rain', 'Rain', 'full', USUAL, knot, { brows: LOW.map(([x, y]) => [x, y - (x < 60 ? -5 : 0)]), mouth: smile(30, 772, 14) }, 'line', { keep: rain }),
  one('hum', 'Humming', 'low', LEAN.concat([[1240, 82]]), knot, { brows: HIGH.map(([x, y]) => [x, y + 6]), mouth: round(7.5, 11, 781) }, 'small', { shut: true }),
  one('twin', 'The little one', 'full', USUAL, knot, { mouth: smile(28, 776, 10) }, 'line', { keep: twin }),
  one('worried', 'Worried', 'full', USUAL.map(([y, r]) => [y, r + 4]), knot, { brows: SAD.map(([x, y]) => [x, y - 2]), mouth: open(26, t => 772 + 18 * t * t, t => 784 + 7 * t * t) }, 'small'),
  one('loose', 'Loose thread', 'full', [[438, 52], [450, 66], [470, 98], [500, 137], [540, 174], [580, 193], [620, 206], [700, 212], [780, 210], [860, 205], [940, 203], [1000, 201], [1040, 193], [1080, 175], [1120, 149], [1160, 135], [1200, 122], [1240, 108], [1280, 94], [1320, 79], [1360, 65], [1400, 50], [1426, 28]], cone, { brows: LOW, mouth: smile(22, 784, -9) }, 'line', { keep: loose, up: 56 }),
  one('stitches', 'Stitches', 'full', [[414, 50], [430, 74], [450, 116], [480, 158], [500, 178], [540, 209], [580, 229], [620, 239], [700, 242], [780, 238], [860, 235], [940, 233], [1000, 228], [1040, 218], [1080, 205], [1120, 178], [1160, 145], [1200, 121], [1240, 103], [1280, 84], [1320, 65], [1350, 53], [1376, 32]], cone, { mouth: smile(28, 775, 11) }, 'line', { keep: stitches, up: 30 }),
  one('needle', 'Needle', 'full', [[418, 50], [434, 76], [450, 110], [480, 152], [500, 174], [540, 204], [580, 223], [620, 236], [700, 238], [780, 235], [860, 231], [940, 229], [1000, 226], [1040, 220], [1080, 205], [1120, 174], [1160, 143], [1200, 113], [1240, 95], [1280, 76], [1320, 58], [1346, 46], [1362, 28]], cone, { brows: CROSS, mouth: tent(28, 771, 15) }, 'frown', { keep: needle, up: 34 }),
  one('feather', 'Feather', 'low', USUAL.map(([y, r]) => [y + 12 * step(520, 400, y), r - 4]), knot, { brows: SAD, mouth: { line: [[-27, 785], [-14, 782], [-3, 772], [3, 772], [14, 780], [28, 786]] } }, 'small', { keep: feather }),
  one('plain', 'Awake', 'low', USUAL.map(([y, r]) => [y + 10 * step(520, 400, y), r]), knot, { mouth: smile(27, 778, 10) }, 'smile'),
  one('split', 'Split', 'low', [[402, 46], [420, 100], [440, 138], [460, 166], [500, 202], [540, 230], [580, 247], [620, 257], [700, 260], [780, 257], [860, 253], [940, 251], [1000, 248], [1040, 242], [1080, 226], [1120, 206], [1160, 172], [1200, 126], [1240, 99], [1280, 77], [1310, 62], [1330, 50], [1350, 30]], cone, { mouth: smile(27, 775, 12) }, 'smile', { keep: split, slit: (x, y) => y > 936 && y < 1288 && abs(x - 4) < 26 * sin(PI * (y - 936) / 352) ** .8 * mix(.5, 1.12, step(936, 1154, y)) }),
];
/** One sheet's eight, for the compare pictures. */
export const cells = n => WHO.filter(w => w.sheet === n).map(w => ({ x: w.cx, y: w.cy + 97 * SMALL, scale: SMALL, state: w.id, box: [[0, 634, 1176, 1719][w.cocoon % 4], w.cocoon % 8 < 4 ? 0 : w.sheet === 3 ? 884 : 784, [634, 1176, 1719, 2353][w.cocoon % 4], w.cocoon % 8 < 4 ? w.sheet === 3 ? 884 : 784 : 1568] }));
