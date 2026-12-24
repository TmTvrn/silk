// The lift boy, wound in silk at his post, one hand still on the lever. Front view round x 408, three-quarter view round x 1122.
import { Quaternion } from 'three';
import { V, PI, UNIT, sin, cos, abs, max, min, exp, sqrt, floor, hypot, step, mix, clamp, rnd, reseed, solid, shell, grid, cut, tube, turned, ball, hairs, spots, puppet, setDetail } from './workshop.js';
import { noise, table } from './quick.js';

// The painter kept the lever on image right in the back view too; a real turn puts it on the left.
export const sheet = { file: 'lift-boy', cx: 408, cy: 830, three: 1122, turn: 40, back: 1960, strips: [842, 1592], sets: ['guests'] };
const cloth = { bump: .6, roughness: 1.05, color: '#ecdccb', sheen: .1, sheenRoughness: .6, sheenColor: '#fff4e0' };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes, bandage: make('guests.bandage', { worn: 'guests.bandageOld', ...cloth }), under: make('guests.bandageOld', cloth), fray: make('guests.bandage', { bump: 0, color: '#eadfce' }),
  felt: make('guests.crimson', { bump: 1.2, color: '#dcc8c8', sheen: .15, sheenRoughness: .5, sheenColor: '#c0465a' }), fuzz: make('guests.crimson', { bump: 0, glow: .5 }),
  patent: make('guests.patent', { roughness: 1.4, clearcoat: .5, clearcoatRoughness: .25 }), brass: make('guests.brassOld', { roughness: 1.2, color: '#d2c8b4' }),
  iron: make('guests.iron', { worn: 'guests.ironWorn', bump: 1.2, roughness: 1.1, color: '#c8c0b4' }), stitch: make('guests.bandageOld', { bump: 0, color: '#a89c90' }),
});

/* ---------- winding: every bandage is a loop cut by a plane, pulled round a form and laid over the ones before it ---------- */
const THICK = 4.6, round = Math.round;
/** Whether he is being made for the far side of a room, where a thread is nothing. */
let distant = false;
/** Or for the far side of a dark one, where a strip is only a strip. */
let coarse = false;
/** A form with elliptical rings. rows: [sheet y, middle x, half-width, middle z, half-depth]. Negative inside. */
const lathe = (rows, cx, cy) => { const t = table(rows), y0 = rows[0][0], y1 = rows[rows.length - 1][0]; return p => { const y = cy - p.y, [x, rx, z, rz] = t(clamp(y, y0, y1)), d = (hypot((p.x + cx - x) / rx, (p.z - z) / rz) - 1) * min(rx, rz), over = max(y0 - y, y - y1); return over > 0 ? max(d, over) : d; }; };
/** A round limb through points with radii. */
const limb = pts => { const parts = pts.slice(1).map(([b, rb], i) => { const [a, ra] = pts[i], ab = b.clone().sub(a); return { a, ab, ra, rb, l: ab.lengthSq() }; }); return p => { let d = 1e9; for (const { a, ab, l, ra, rb } of parts) { const x = p.x - a.x, y = p.y - a.y, z = p.z - a.z, t = clamp((x * ab.x + y * ab.y + z * ab.z) / l); d = min(d, sqrt((x - ab.x * t) ** 2 + (y - ab.y * t) ** 2 + (z - ab.z * t) ** 2) - mix(ra, rb, t)); } return d; }; };
/** What a tight loop does over a hollow: r holds distances round a middle, k how tight. */
function taut(r, k) {
  const n = r.length, P = r.map((q, i) => [q * cos(i / n * 2 * PI), q * sin(i / n * 2 * PI), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = Q => { const H = []; for (const p of Q) { while (H.length > 1 && turn(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
  const on = [...half(P), ...half([...P].reverse())].map(p => p[2]).sort((a, b) => a - b), out = [...r];
  on.forEach((i, q) => {
    const j = on[(q + 1) % on.length], gap = (j - i + n) % n, X = m => r[m] * cos(m / n * 2 * PI), Y = m => r[m] * sin(m / n * 2 * PI), dx = X(j) - X(i), dy = Y(j) - Y(i);
    for (let s = 1; s < gap; s++) { const m = (i + s) % n, a = m / n * 2 * PI; out[m] = mix(r[m], max(r[m], (X(i) * dy - Y(i) * dx) / (cos(a) * dy - sin(a) * dx)), k); }
  });
  return out;
}
/** Winds strips, given bottom to top. Each: c, n the plane it lies in, w its width, form what it goes round, taut 0 to 1, on which limb it is, over: lies on every limb. */
function wind(strips, add) {
  const spot = V(0, 0, 0);
  for (const [i, s] of strips.entries()) { s.n.normalize(); s.e = abs(s.n.z) > .8 ? V(0, 1, 0) : V(0, 0, -1); s.e.addScaledVector(s.n, -s.e.dot(s.n)).normalize(); s.f = s.n.clone().cross(s.e); s.k = i * 7.31 + rnd(0, 40); s.wave ??= 3; }
  const wob = (s, p) => s.wave * noise(p.x * .011 + s.k, p.y * .011, p.z * .011) + 1.1 * noise(p.x * .09 + s.k, p.y * .09, p.z * .09), off = (s, p) => (p.x - s.c.x) * s.n.x + (p.y - s.c.y) * s.n.y + (p.z - s.c.z) * s.n.z;
  // more than 11 is as good as 99, and most are: then there is no need to ask how its edge wanders
  const past = (s, p) => { const o = off(s, p); return abs(o) - s.wave - 1.2 - s.w / 2 > 11 ? 99 : abs(o + wob(s, p)) - s.w / 2; }, meets = (a, b) => a.on === b.on || a.over || b.over;
  for (const [me, s] of strips.entries()) {
    const nu = coarse ? 16 : distant ? 26 : cut(s.nu ?? 138, 36), inner = cut(distant ? 2 : max(6, round(s.w / 5)), distant ? 2 : 4), lipped = distant ? [0, 4.6] : [0, .9, 2.4, 4.6], T = coarse ? [0, s.w / 2, s.w] : [...lipped, ...Array.from({ length: inner - 1 }, (_, i) => mix(4.6, s.w - 4.6, (i + 1) / inner)), ...lipped.map(e => s.w - e).reverse()], nv = T.length - 1;
    const way = Array.from({ length: nu }, (_, i) => s.e.clone().multiplyScalar(cos(i / nu * 2 * PI)).addScaledVector(s.f, sin(i / nu * 2 * PI)));
    const lay = T.map(t => {
      const o = s.c.clone().addScaledVector(s.n, t - s.w / 2), r = way.map(d => { let q = s.reach ?? 330; for (let k = 0; k < (coarse ? 14 : 40); k++) { const f = s.form(spot.copy(o).addScaledVector(d, q)); if (f < .15) break; q -= f * .8; if (q < 1) { q = 1; break; } } return q; });
      return taut(r, s.taut ?? .85).map((q, i) => { const p = o.clone().addScaledVector(way[i], q); return p.addScaledVector(s.n, -wob(s, p)); });
    });
    const under = strips.slice(0, me).filter(o => meets(s, o)), above = strips.slice(me + 1).filter(o => meets(s, o)), top = [], out = [], dim = [], hid = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
      const p = lay[j][i], n = lay[j][(i + 1) % nu].clone().sub(lay[j][(i + nu - 1) % nu]).cross(lay[min(nv, j + 1)][i].clone().sub(lay[max(0, j - 1)][i])).normalize();
      let h = 0; for (const o of under) { const g = past(o, p); if (g < 9) h += step(9, -1, g) * step(20, 5, o.form(p)); } h = h < 1 ? h : 1 + (h - 1) * .62;
      const t = T[j], e = min(t, s.w - t), lip = sqrt(max(0, 1 - (1 - min(1, e / 4.6)) ** 2)), fold = (s.pleat ?? 1) * step(0, 8, e) * (1.5 * noise(t * .11 + s.k, i / nu * 5, s.k) + .9 * noise(t * .27 + s.k, i / nu * 9, 3)) + step(7, 2, e) * 1.3 * (1 + noise(i * 60 / nu, s.k));
      top.push(p.clone().addScaledVector(n, (h + lip) * THICK * (s.thick ?? 1) - .8 + fold)); out.push(n);
      let sh = 1, b = 99; for (const o of above) { const g = past(o, p); if (g > 11 || o.form(p) > 13) continue; b = min(b, g); sh *= mix(.36, 1, step(-1, 11, g) ** .7); } hid.push(b < -5); dim.push(sh * (s.tone?.(p) ?? 1) * mix(.86, 1.05, .5 + .5 * noise(p.x * .02 + s.k, p.y * .02, p.z * .02)));
    }
    const id = (u, v) => round(v * nv) * nu + round(u * nu) % nu, W = nu + 1;
    const age = (u, v, p) => .16 + .45 * step(6, 0, min(T[round(v * nv)], s.w - T[round(v * nv)])) + .45 * step(.15, .8, noise(p.x * .016 + s.k, p.y * .016, p.z * .016));
    const g = grid(nu, nv, (u, v) => top[id(u, v)], { loop: true, flip: true, tile: 330, shade: (u, v) => dim[id(u, v)], wear: age }), I = g.index.array, keep = [], gone = k => hid[floor(k / W) * nu + (k % W) % nu];       // what lies deep under another strip is left out
    for (let k = 0; k < I.length; k += 3) if (!(gone(I[k]) && gone(I[k + 1]) && gone(I[k + 2]))) keep.push(I[k], I[k + 1], I[k + 2]); if (!keep.length) continue; g.setIndex(keep); add('bandage', g);
    if (s.over) add('under', grid(nu, 3, (u, v) => { const k = floor(round(v * 3) * nv / 3) * nu + round(u * nu) % nu; return top[k].clone().addScaledVector(out[k], -THICK * .8); }, { loop: true, tile: 330, shade: () => .3 }));
    // the cut edges have come undone: short ends sticking out, and here and there a long one
    const len = lay[0].reduce((a, p, i) => a + p.distanceTo(lay[0][(i + 1) % nu]), 0), many = round(len / 5.5 * min(1, cut(100, 10) / 70));
    if (!distant) for (const side of [0, nv]) for (let q = 0; q < many; q++) {
      const i = floor(rnd() * nu), i1 = (i + 1) % nu, k = side * nu + i, in2 = (side ? nv - 2 : 2) * nu, f = rnd(), long = rnd() < .012, w = rnd(-.8, .8), l = long ? rnd(14, 30) : rnd(2, 6.5), up = long ? rnd(.1, .7) : rnd(-.1, .35); if (hid[k] || dim[k] < .5) continue;
      const p = top[k].clone().lerp(top[in2 + i], .5).lerp(top[side * nu + i1].clone().lerp(top[in2 + i1], .5), f), d = s.n.clone().multiplyScalar(side ? 1 : -1), a = top[side * nu + i1].clone().sub(top[k]).normalize(), o = out[k];
      add('fray', tube([p, p.clone().addScaledVector(d, l * .5).addScaledVector(a, l * w * .3).addScaledVector(o, l * up * .7 + 1), p.clone().addScaledVector(d, l * .9).addScaledVector(a, l * w).addScaledVector(o, l * up)], t => (long ? .42 : .6) * (1 - .5 * t), { seg: 4, sides: 3, cap: false, shade: () => dim[k] }));
    }
  }
}

/* ---------- where things are, in the sheet's pixels ---------- */
const LEVER = [697, 1372, 94], KNOB = [788, 912, 170], SHOULDER = [557, 584, 6], ELBOW = [654, 776, 78], THROW = .5;       // THROW: how far the lever swings, in radians
const BODY = [[425, 409, 46, 0, 46], [450, 409, 49, 0, 49], [482, 409, 53, 0, 54], [502, 409, 62, 0, 60], [520, 411, 86, -2, 70], [545, 413, 126, -3, 88], [585, 414, 134, -3, 98], [650, 414, 131, 0, 103], [720, 412, 130, 0, 105], [810, 411, 125, 2, 106], [920, 409, 124, 4, 108], [1010, 406, 126, 4, 110], [1100, 405, 119, 3, 107], [1200, 405, 107, 2, 100], [1290, 403, 98, 0, 93], [1345, 404, 87, 0, 83], [1385, 406, 64, 0, 62], [1407, 408, 34, 0, 34], [1414, 409, 4, 0, 4]];
const HEAD = [[225, 408, 60, -4, 64], [255, 408, 90, -4, 94], [290, 408, 96, -4, 102], [335, 409, 95, -3, 102], [375, 409, 82, 0, 97], [410, 410, 65, 6, 86], [436, 410, 46, 14, 68], [452, 410, 27, 18, 45], [459, 410, 5, 20, 8]];

export function build(mats, detail = 1) {
  setDetail(detail); distant = detail < .12; coarse = detail < .06; reseed(41);
  const { root, at, bone, add, finish } = puppet('liftboy', sheet.cx, sheet.cy, mats), { cx, cy } = sheet;
  /** A strip whose middle crosses the front from (x0, y0) to (x1, y1). back: how much lower it runs behind. */
  const band = (form, x0, y0, x1, y1, w, o = {}) => ({ form, c: at((x0 + x1) / 2, (y0 + y1) / 2 + (o.back ?? 0) / 2, 0), n: V(y1 - y0, x1 - x0, (o.back ?? 0) * -(x1 - x0) / 210), w, ...o });
  const lining = { tile: 330, shade: () => .36 };

  /* ---------- body, with the other arm bound against it ---------- */
  bone('body', 'root', at(408, 1405)); const BOUND = [[300, 568, -8, 34], [264, 602, -20, 38], [250, 740, -14, 33], [262, 880, 0, 27], [275, 982, 12, 17]].map(([x, y, z, r]) => [at(x, y, z), r]);
  const body = lathe(BODY, cx, cy), arm = limb(BOUND), both = p => min(body(p), arm(p)), T = table(BODY);
  add('under', solid(60, distant ? 400 : 80, (v, a) => { const y = mix(1414, 425, v), [x, rx, z, rz] = T(y); return at(x + sin(a) * (rx - 1), y, z + cos(a) * (rz - 1)); }, lining), tube(BOUND.map(q => q[0]), turned([[0, 34], [.14, 36], [.45, 32], [.78, 26], [1, 17]]), { seg: 50, sides: 22, round: 1, ...lining }));
  const b = (...a) => band(body, ...a), o = (...a) => ({ ...band(both, ...a), over: true, nu: 170 }), down = table([[560, 280], [610, 262], [740, 250], [880, 262], [990, 275]]), r = (y, w, tilt) => ({ form: arm, c: at(down(y), y, mix(-22, 10, clamp((y - 590) / 390))), n: V(tilt, 1, -.12), w, thick: .7, on: 'arm', nu: 60, taut: 1, reach: 90, wave: 2 });
  wind([
    b(350, 1405, 466, 1403, 40, { taut: 1 }), b(330, 1392, 480, 1380, 52), b(315, 1340, 500, 1372, 58), b(300, 1300, 505, 1335, 62, { back: 20 }), b(300, 1255, 512, 1318, 62, { back: -20 }), b(290, 1205, 515, 1262, 60), b(290, 1130, 525, 1222, 74, { back: 30 }),       // legs
    b(280, 1100, 540, 1130, 90), b(285, 1150, 530, 1160, 90, { back: -10 }), b(300, 1330, 505, 1290, 80), b(280, 960, 540, 1075, 80), b(275, 1040, 535, 1035, 70), b(280, 930, 540, 985, 70), b(345, 1424, 508, 1272, 72, { back: 10 }),
    b(280, 905, 540, 895, 70), b(280, 850, 540, 850, 80), b(280, 770, 545, 775, 80), b(280, 690, 550, 700, 62), b(280, 645, 550, 640, 66), b(290, 598, 548, 590, 66),       // chest
    b(335, 531, 485, 534, 30, { taut: .5 }), b(345, 512, 474, 514, 22, { taut: .4 }), b(345, 505, 474, 497, 34, { taut: .3 }), b(350, 476, 468, 487, 28), b(350, 462, 468, 452, 30), b(350, 442, 468, 446, 26),       // neck
    b(262, 566, 548, 742, 60, { taut: .7 }), b(275, 520, 556, 700, 74, { taut: .7 }), b(278, 738, 530, 540, 48, { taut: .7 }), b(276, 700, 536, 494, 84, { taut: .7, back: 14 }),       // crossed over the shoulders
    r(985, 26, .1), r(962, 28, -.2), r(936, 30, .1), r(906, 34, -.15), r(872, 38, .2), r(835, 40, -.2), r(795, 42, .1), r(752, 44, -.15), r(712, 44, .12), r(680, 44, .3), r(645, 50, -.2), r(608, 50, .5), r(584, 60, -.35), r(566, 44, -.8),       // the bound arm
    o(240, 842, 545, 838, 60, { taut: .8 }), o(236, 850, 545, 935, 78, { back: 24 }), b(285, 985, 535, 1110, 60), b(285, 1168, 530, 1002, 92, { back: -20 }), b(276, 1068, 538, 912, 98, { back: 16 }), o(220, 762, 550, 754, 91, { taut: .97, pleat: 1.4, wave: 4 }),       // round the both of them
  ], add);

  /* ---------- the arm on the lever ---------- */
  const sh = at(...SHOULDER), el = at(...ELBOW), knob = at(...KNOB), wr = knob.clone().lerp(el, 30 / knob.distanceTo(el)), top = sh.clone().add(V(-8, -4, 0)), mid = sh.clone().lerp(el, .3), low = el.clone().lerp(wr, .4);
  const round2 = (a, b, form, list) => list.map(([t, w, x, y]) => { const n = b.clone().sub(a).normalize(); n.add(V(x * -n.y, x * n.x, y)); return { form, c: a.clone().lerp(b, t), n, w, nu: 64, reach: 95, wave: 2.2, taut: 1, thick: .7, pleat: .7 }; });
  bone('armR', 'body', sh); add('under', tube([top, mid, el], turned([[0, 34], [.3, 38], [1, 29]]), { seg: 34, sides: 22, round: 1, ...lining }));
  wind(round2(sh, el, limb([[top, 36], [mid, 40], [el, 31]]), [[.95, 34, .1, 0], [.86, 38, .35, .1], [.72, 44, .3, 0], [.6, 44, .45, -.1], [.46, 46, .3, .1], [.33, 46, .5, 0], [.18, 48, .35, -.1], [.04, 46, .55, .1], [-.08, 36, .2, 0]]), add);
  bone('foreR', 'armR', el); add('under', tube([el, low, wr], turned([[0, 31], [.4, 32], [1, 23]]), { seg: 34, sides: 22, round: 1, ...lining }));
  wind(round2(el, wr, limb([[el, 33], [low, 34], [wr, 25]]), [[-.06, 40, -.1, 0], [.1, 44, .2, .1], [.93, 34, -.1, 0], [.8, 36, .15, .1], [.66, 40, -.15, 0], [.5, 42, .2, -.1], [.33, 46, .1, .1], [.2, 40, .4, 0]]), add);

  /* ---------- head: a face can just be made out ---------- */
  bone('head', 'body', at(409, 452, 0)); const egg = lathe(HEAD, cx, cy), H = table(HEAD), spot = (p, x, y, w, h) => exp(-(((p.x - x) / w) ** 2 + ((p.y - (cy - y)) / h) ** 2));
  const dent = p => p.z > 0 ? step(20, 70, p.z) * (13 * (spot(p, -43, 318, 26, 17) + spot(p, 45, 318, 26, 17)) - 19 * spot(p, 2, 360, 15, 28) - 8 * spot(p, 2, 380, 15, 11) - 4 * spot(p, 1, 296, 60, 10)) : 0;
  add('under', solid(50, 44, (v, a) => { const y = mix(459, 225, v), [x, rx, z, rz] = H(y), p = at(x + sin(a) * rx, y, z + cos(a) * rz); return p.addScaledVector(V(sin(a), 0, cos(a)), -dent(p) - 1); }, lining));
  const h = (yL, yR, w, back, q) => band(p => egg(p) + dent(p), 312, yL, 506, yR, w, { back, taut: .1, reach: 150, nu: 130, wave: 2.4, tone: p => clamp(1 - dent(p) / 26, .4, 1.12), ...q });
  wind([h(438, 446, 36, -14), h(330, 322, 60, 8, { pleat: 1.3 }), h(400, 442, 34, -6), h(446, 418, 30, 6), h(372, 372, 56, 26, { pleat: 1.2 }), h(262, 330, 44, 30), h(300, 268, 56, 44), { form: egg, c: at(409, 335, 0), n: V(0, .42, 1), w: 56, reach: 170, taut: 1, wave: 2.5 }], add);

  /* ---------- cap, set a little back ---------- */
  bone('cap', 'head', at(409, 262, 0)); const LEAN = .17, K = (x, y, z) => at(409, 266, -3).add(V(x, y, z).applyAxisAngle(V(1, 0, 0), -LEAN));       // y is up from the cap's lower edge
  const wall = table([[-2, 93], [0, 100], [5, 103], [30, 102], [70, 101.5], [86, 100], [94, 95], [98, 86]]), wool = p => 1.3 * noise(p.x * .03, p.y * .03, p.z * .03) + .5 * noise(p.x * .11, p.y * .11, p.z * .11);
  const felt = solid(110, 70, (v, a) => { const y = v < .62 ? mix(-2, 86, v / .62) : v < .8 ? mix(86, 98, sin((v - .62) / .18 * PI / 2)) : 98 - 12 * (v - .8), q = (v < .8 ? wall(y) : mix(86, .2, (v - .8) / .2)) - 3.2 * exp(-(((PI - a) / .02) ** 2)) * step(1, .9, v), w = wool(V(sin(a) * q, y, cos(a) * q)); return K(sin(a) * (q + (v < .9 ? w : 0)), y + (v > .7 ? w : 0), cos(a) * (q + (v < .9 ? w : 0))); }, { tile: 130, shade: (u, v) => mix(.55, 1, step(0, .06, v)) });
  const hoop = (R, y, r, o) => solid(90, 12, (v, a) => { const b = v * 2 * PI; return K(sin(a) * (R + cos(b) * r), y + sin(b) * r, cos(a) * (R + cos(b) * r)); }, { tile: 130, ...o });
  add('felt', felt, hoop(101, 2.5, 3.7), hoop(94, 94, 1.8, { shade: () => .8 })); if (!distant) add('fuzz', hairs(1300, spots(felt), 11, { r: .42, up: .3 }));
  const square = x => sign0(x) * abs(x) ** .35; add('patent', solid(110, 18, (v, a) => { const b = v * 2 * PI, q = 103.5 + square(cos(b)) * 2.6; return K(sin(a) * q, 19 + square(sin(b)) * 9.5 + 1.2 * noise(a * 2, 4), cos(a) * q); }, { tile: 90 }));
  const peak = (u, v) => { const a = (u - .5) * 2.25, e = abs(u - .5) * 2, w = sqrt(max(0, 1 - e ** 2.6)), q = 101 + v * 40 * w; return K(sin(a) * q * mix(1, .96, v), 9 - v * w * 27 - 5 * e * e, cos(a) * q); };
  add('patent', shell(70, 18, peak, 4.2, { tile: 90, lip: .12 }), tube(Array.from({ length: 41 }, (_, i) => peak(i / 40, 1)), 2.9, { seg: 80, sides: 10 }));
  if (!distant) for (let i = 3; i < 38; i++) add('stitch', tube([peak(i / 41, .8), peak((i + .55) / 41, .8)].map(p => p.add(V(0, 2.4, .4))), .8, { seg: 5, sides: 5 }));
  const button = (p, d, r) => add('brass', ball(V(0, 0, 0), [r, r, r * .6], { nu: 26, nv: 18, shade: (u, v, q) => mix(.6, 1.7, step(0, r * .4, q.z)) }).applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 0, 1), d.normalize())).translate(p.x, p.y, p.z));
  button(K(0, 63, 106), V(0, sin(LEAN), 1), 14.5); for (const s of [-1, 1]) button(K(s * 106, 14, 6), V(s, 0, .12), 10.5);

  /* ---------- the lever: base, two cheeks and a pin; then the rod and knob, which swing ---------- */
  const O = at(...LEVER), ahead = V(KNOB[0] - LEVER[0], 0, KNOB[2] - LEVER[2]).normalize(), pin = V(-ahead.z, 0, ahead.x), Q = (h, y, w) => O.clone().addScaledVector(ahead, h).add(V(0, y, 0)).addScaledVector(pin, w);
  const cast = p => .8 * (noise(p.x * .06, p.y * .06, p.z * .06) + .5 * noise(p.x * .17, p.y * .17, p.z * .17)), rub = p => .15 + .5 * step(.2, .8, noise(p.x * .04 + 9, p.y * .04, p.z * .04));
  /** A thick plate: put(x, y, w) places it, line(angle) is its outline, half its thickness, r how round its edges are. */
  const plate = (put, line, half, r, o) => solid(o?.nu ?? 60, 26, (v, a) => { const [x, y] = line(a), t = v * 2 - 1, s = abs(t), e = clamp((s - .3) / .25) * PI / 2, l = hypot(x, y), q = s > .55 ? (l - r) * (1 - (s - .55) / .45) + .01 : l - r * (1 - cos(e)), w = sign0(t) * (s <= .3 ? (half - r) * s / .3 : half - r + r * sin(e)), p = put(x / l * q, y / l * q, w); return p.addScaledVector(p.clone().sub(O).normalize(), cast(p)); }, { tile: 110, wear: (u, v, p) => rub(p) + .5 * step(.2, .06, abs(abs(v * 2 - 1) - .45)), ...o });
  const flat = (x0, z0, y) => (x, z, w) => O.clone().add(V(x0 + x, y + w, z0 + z)), circle = r => a => [sin(a) * r, cos(a) * r], six = (r, t) => a => { const q = r / cos(((a + t) % (PI / 3) + PI / 3) % (PI / 3) - PI / 6); return [sin(a) * q, cos(a) * q]; };
  const arch = a => { const x = sin(a), y = cos(a); if (y >= 0) return [x * 47, y * 47]; const q = min(47 / max(abs(x), 1e-3), 52 / -y); return [x * q * (1 + .22 * step(-24, -52, y * q)), y * q]; };
  bone('base', 'root', O); add('iron', plate(flat(0, 0, -62), circle(118), 13, 5, { nu: 90 }), plate(flat(0, 0, -47), circle(70), 5, 4));
  for (const s of [-1, 1]) { add('iron', plate((h, y, w) => Q(h, y, s * 33 + w), arch, 11.5, 4), tube(Array.from({ length: 20 }, (_, i) => Q(sin(i / 10 * PI) * 57, -49, s * 33 + cos(i / 10 * PI) * 14)), 5, { ring: true, seg: 50, sides: 8, shade: () => .7 })); add('brass', plate((h, y, w) => Q(h, y, s * 47 + w), circle(14), 5, 3, { nu: 26 })); }
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .55, x = sin(a) * 94, z = cos(a) * 94; add('iron', plate(flat(x, z, -46.5), circle(16.5), 3, 1.5, { nu: 24 }), plate(flat(x, z, -38), six(12.5, a), 7, 2, { nu: 36, wear: () => .6 })); }
  bone('lever', 'base', O); const axis = knob.clone().sub(O), up = t => O.clone().addScaledVector(axis, t), pits = p => step(.52, .8, noise(p.x * .16, p.y * .16, p.z * .16));
  add('iron', plate(Q, circle(29), 18, 4), tube([up(.03), up(.95)], turned([[0, 21], [.06, 19], [.12, 18], [1, 15.5]]), { seg: 90, sides: 24, tile: 110, wear: (t, u, p) => rub(p) * .9 + .5 * step(.3, .8, noise(p.x * .05, p.y * .02, p.z * .05)), shade: t => mix(.6, 1, step(0, .12, t)) }), tube([up(.895), up(.925)], 20, { seg: 8, sides: 24 }));
  add('brass', ball(knob, 44, { nu: 70, nv: 50, tile: 150, bend: p => p.multiplyScalar(1 - .028 * pits(p)), shade: (u, v, p) => mix(1, .6, pits(p)) * mix(1.1, 1.6, .5 + .5 * noise(p.x * .05, p.y * .05, p.z * .05)) }));
  bone('throw', 'base', O);       // nothing hangs from it: its turn about z is where the lever is, 0 to 1
  finish(); root.userData.lever = { pin, sh, el, knob, O }; setLever(root, 0); return root;
}
const sign0 = x => x < 0 ? -1 : 1, between = (a, b) => new Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());

/** Moves the lever, from 0 (as painted, pushed away) to 1 (pulled in to him). His arm follows. */
export function setLever(root, v) { root.userData.bones.throw.rotation.z = v; live(root); }
/** Keeps his hand on the knob. Call it after anything has moved him. */
export function live(root) {
  const { bones: B, lever: { pin, sh, el, knob, O } } = root.userData, v = clamp(B.throw.rotation.z); B.lever.quaternion.setFromAxisAngle(pin, v * THROW);
  B.body.updateMatrix(); const d = knob.clone().sub(O).applyQuaternion(B.lever.quaternion).add(O).divideScalar(UNIT).applyMatrix4(B.body.matrix.clone().invert()).sub(B.armR.position);       // from his shoulder to the knob
  const r0 = el.clone().sub(sh), r1 = knob.clone().sub(el), a = r0.length() / UNIT, b = r1.length() / UNIT, l = min(d.length(), (a + b) * .9995), way = d.normalize(), x = (a * a - b * b + l * l) / (2 * l), rest = knob.clone().sub(sh).normalize();
  const side = r0.clone().addScaledVector(rest, -r0.dot(rest)).normalize().lerp(V(.8, -.25, -.55), step(0, .3, v)); side.addScaledVector(way, -side.dot(way)).normalize();       // which way the elbow goes
  const e = way.clone().multiplyScalar(x).addScaledVector(side, sqrt(max(0, a * a - x * x))); B.armR.quaternion.copy(between(r0, e)); B.foreR.quaternion.copy(B.armR.quaternion).invert().multiply(between(r1, way.clone().multiplyScalar(l).sub(e)));
}
export const flex = [['body', 'z', .025, 1.1], ['body', 'x', .02, .8], ['head', 'y', .5, .7], ['head', 'x', .1, 1.3, .06], ['cap', 'z', .02, 2.2], ['throw', 'z', .5, .9, .5]];
