// You, just hatched: a needle-felted silkworm. Front view round x 443, three-quarter view round x 1177.
import { V, PI, sin, cos, abs, max, min, exp, sqrt, sign, step, mix, clamp, table, noise, rnd, reseed, solid, tube, turned, ball, hairs, spots, punch, rim, puppet, setDetail } from './workshop.js';

export const sheet = { file: 'silkworm-1-hatchling', cx: 443, cy: 810, three: 1177, turn: 30, back: 1916, strips: [835, 1555], sets: ['silkworm'] };
const wool = { bump: .35, roughness: 1.05, sheen: .3, sheenRoughness: .55, glow: .03, vary: .3 };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes, head: make('silkworm.felt', { worn: 'silkworm.blush', ...wool, sheenColor: '#fff3df' }), body: make('silkworm.felt', { worn: 'silkworm.feltOld', ...wool, sheenColor: '#fff3df' }),
  firm: make('silkworm.feltFirm', { ...wool, sheenColor: '#fff3df' }), tail: make('silkworm.polished', { ...wool, bump: .4 }), seam: make('silkworm.threadOld'), fuzz: make('silkworm.felt', { roughness: 1, glow: .16, bump: 0, vary: 0 }),
});

const HEAD = table([[311, .5], [317, 48], [330, 84], [355, 124], [400, 164], [450, 187], [500, 200], [560, 206], [600, 202], [630, 187], [657, 157], [680, 112], [694, 62], [701, .5]]);
// Rings from the neck to the tail: height, depth, half-width, half-thickness
export const RINGS = [[728, -15, 163, 90], [845, -25, 177, 72], [938, -27, 178, 70], [1033, -32, 167, 71], [1127, -48, 147, 72], [1207, -80, 120, 65], [1254, -132, 87, 54], [1262, -192, 56, 44]];

export function build(mats, detail = 1) {
  setDetail(detail); reseed(23);
  const { at, bone, add, finish } = puppet('silkworm', sheet.cx, sheet.cy, mats), C = sheet.cx, P = RINGS.map(([y, z]) => at(C, y, z));
  const lump = (p, k = 2.2) => k * (noise(p.x * .022, p.y * .022, p.z * .022) + .45 * noise(p.x * .06, p.y * .06, p.z * .06));

  /* ---------- body: stuffed rings, one bone each, down to the tail ---------- */
  RINGS.forEach(([, , R, H], i) => {
    const c = P[i], a = P[max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], down = b.clone().sub(a).normalize(), f = V(1, 0, 0).cross(down).normalize(), last = i === RINGS.length - 1; if (f.z < 0) f.negate();
    const up = down.clone().negate(), pivot = i ? c.clone().lerp(P[i - 1], .5) : c.clone();
    bone(`ring${i}`, i === 1 ? 'ring0' : i ? `ring${i - 1}` : 'root', pivot);
    const g = solid(96, 40, (v, q) => {
      const w = v * PI, h = -cos(w), k = (1 - min(.99999, abs(h)) ** 2.5) ** .42, p = c.clone().addScaledVector(up, h * H).add(V(sin(q) * R * k, 0, 0)).addScaledVector(f, cos(q) * R * .98 * k);
      const n = V(sin(q), 0, 0).addScaledVector(f, cos(q)); return p.addScaledVector(n, lump(p) - 5 * exp(-(((abs(q - PI)) / .05) ** 2)) * k);       // drawn in along the back seam
    }, { tile: 190, shade: v0 => 1, wear: (u, v) => step(.45, .75, abs(cos(v * PI))) * .8 });
    // darker where one ring presses on the next
    const col = g.attributes.color, pos = g.attributes.position; for (let k = 0; k < col.count; k++) { const h = V(pos.getX(k), pos.getY(k), pos.getZ(k)).sub(c).dot(up) / H, s = mix(.4, 1, step(.92, .58, abs(h))); col.setXYZ(k, s, s * mix(.93, 1, s), s * mix(.82, 1, s)); }
    add('body', g); add('fuzz', hairs(170, spots(g), 24, { r: .5 }));
    for (let k = -2; k <= 2; k++) { const y = k * H * .3, back = f.clone().negate(); const o = c.clone().addScaledVector(up, y).addScaledVector(back, R * .98 - 1); add('seam', tube([o.clone().add(V(-7, 1.5, 0)), o.clone().addScaledVector(back, 3.5), o.clone().add(V(7, -1.5, 0))], 1.8, { seg: 8, sides: 6 })); }
    if (i > 0 && i < 5) for (const s of [-1, 1]) {           // two soft feet on each of the four middle rings
      const x = [0, 90, 88, 77, 65][i] * s, z = R * .98 * sqrt(1 - (x / R) ** 2), o = c.clone().add(V(x, 0, 0)).addScaledVector(f, z + 14); bone(`foot${i}${s < 0 ? 'L' : 'R'}`, `ring${i}`, o);
      const b = ball(o, 31, { nu: 34, nv: 24, tile: 130, bend: p => p.multiplyScalar(1 + .03 * noise(p.x * .05 + i, p.y * .05, p.z * .05)), shade: (u, v, p) => mix(.55, 1, step(-14, 10, p.dot(f))) }); add('firm', b); add('fuzz', hairs(26, spots(b), 11, { r: .45 }));
    }
    if (last) { bone('tail', `ring${i}`, at(C, 1235, -225)); add('tail', tube([at(C, 1240, -208), at(C, 1212, -248), at(C, 1184, -272), at(C, 1152, -300)], t => mix(21, 3.5, t ** .8), { seg: 40, sides: 20, tile: 110 })); }
  });

  /* ---------- arms ---------- */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', A = (x, y, z) => at(C + s * x, y, z), sh = A(148, 722, -22), el = A(250, 803, -28), wr = A(318, 872, -22);
    const limb = (name, a, b, r0, r1) => { const g = tube([a.clone().lerp(b, -.12), a.clone().lerp(b, .5).add(V(s * 3, 3, 0)), b.clone().lerp(a, -.1)], turned([[0, r0 * .7], [.1, r0], [.9, r1], [1, r1 * .7]]), { seg: 34, sides: 26, tile: 150, shade: t => name === 'arm' ? mix(.6, 1, step(.05, .3, t)) : 1 }); add('firm', g); add('fuzz', hairs(70, spots(g), 18, { r: .45 })); };
    bone(`arm${k}`, 'ring0', sh); limb('arm', sh, el, 41, 30); bone(`fore${k}`, `arm${k}`, el); limb('fore', el, wr, 30, 21);
    bone(`hand${k}`, `fore${k}`, wr); const h = [ball(A(329, 884, -20), [21, 21, 15], { nu: 24, nv: 16, tile: 120 })];
    for (const [x, y, z, r] of [[366, 915, -8, 9.5], [358, 924, -20, 9.5], [346, 924, -32, 9]]) h.push(tube([A(334, 890, z * .7 - 6), A(mix(334, x, .6) + 3, mix(890, y, .55), z), A(x, y, z)], t => r * mix(1.15, .85, t), { seg: 16, sides: 14, tile: 90, round: 1 }));
    h.push(tube([A(320, 886, -4), A(310, 900, 4), A(309, 912, 6)], t => 10.5 * mix(1.1, .8, t), { seg: 14, sides: 14, tile: 90, round: 1 })); add('firm', h);
  }

  /* ---------- head ---------- */
  bone('head', 'ring0', at(C, 690, -10));
  const cheek = (x, y) => max(exp(-((((abs(x) - 143) / 40) ** 2 + ((y - 590) / 36) ** 2)))) * .85;
  const eyeAt = s => at(C + s * 88, 498, 170), hollow = p => Math.min(...[-1, 1].map(s => p.distanceTo(eyeAt(s))));
  const skull = solid(130, 90, (v, a) => { const y = mix(701, 311, .5 - .5 * cos(v * PI)), r = HEAD(y), p = at(C + sin(a) * r, y, cos(a) * r * 1.0); const n = V(sin(a) * r, 506 - y, cos(a) * r).normalize(); p.addScaledVector(n, lump(p, 2.8) - 5 * exp(-((abs(a - PI) / .035) ** 2)) - 8 * exp(-(((hollow(p) - 56) / 9) ** 2))); return p; },
    { tile: 210, wear: (u, v, p) => p.z > 0 ? cheek(p.x, sheet.cy - p.y) * .78 : 0, shade: (u, v, p) => mix(.6, 1, step(697, 640, sheet.cy - p.y)) * mix(.55, 1, step(54, 68, hollow(p))) });
  const inEye = (p, k = 1) => p.z > 0 && [-1, 1].some(s => Math.hypot((p.x - s * 88) / 48, (p.y - eyeAt(s).y) / 51) < k); punch(skull, p => inEye(p)); add('head', skull); add('fuzz', hairs(900, spots(skull), 30, { r: .5 }));
  for (let y = 326; y < 690; y += 15) { const r = HEAD(y); add('seam', tube([at(C - 8, y - 2, -r + 1), at(C, y, -r - 3), at(C + 8, y + 2, -r + 1)], 1.9, { seg: 8, sides: 6 })); }
  for (const s of [-1, 1]) { bone(s < 0 ? 'eyeL' : 'eyeR', 'head', eyeAt(s)); add('jet', ball(eyeAt(s), [51, 54, 51], { nu: 48, nv: 34 })); bone('head'); add('head', rim(a => { const x = s * 88 + sin(a) * 50, y = 498 - cos(a) * 53, r = HEAD(y); return at(C + x, y, sqrt(r * r - x * x) - 5); }, 6.5, { shade: () => .8, tile: 150 })); }
  /* the two long feelers, jointed once */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', A = (x, y, z) => at(C + s * x, y, z), a = A(170, 480, 30), b = A(258, 527, 22), c = A(338, 607, 6);
    bone(`feeler${k}`, 'head', a); const one = tube([A(158, 474, 30), A(210, 494, 27), b], turned([[0, 38], [.12, 41], [.6, 35], [.94, 29], [1, 21]]), { seg: 40, sides: 28, tile: 150, shade: t => mix(.6, 1, step(.1, .32, t)) * mix(1, .6, step(.93, 1, t)) }); add('head', one); add('fuzz', hairs(90, spots(one), 22, { r: .45 }));
    bone(`tip${k}`, `feeler${k}`, b); const two = tube([A(250, 520, 22), A(296, 560, 16), c], turned([[0, 21], [.07, 29], [.6, 26], [.9, 23.5], [1, 22]]), { seg: 40, sides: 28, tile: 150, round: .9, shade: t => mix(.6, 1, step(0, .1, t)) }); add('head', two); add('fuzz', hairs(80, spots(two), 18, { r: .45 }));
  }
  return finish();
}
export const flex = [['head', 'y', .3, .9], ['head', 'z', .08, 1.4], ['ring1', 'z', .06, 1.8], ['ring2', 'z', .08, 1.8], ['ring3', 'x', .12, 1.6], ['ring4', 'x', .14, 1.6], ['ring5', 'x', .14, 1.6], ['ring6', 'x', .12, 1.6], ['tail', 'x', .25, 3], ['armL', 'z', .35, 2], ['armR', 'z', -.35, 2], ['foreL', 'z', .3, 2.4], ['foreR', 'z', -.3, 2.4], ['feelerL', 'z', .2, 1.7], ['feelerR', 'z', .2, 2.1], ['tipL', 'z', .25, 2.3], ['tipR', 'z', -.25, 2.7]];
