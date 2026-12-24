// One of the house staff: a small felt spider in leather gloves. Front view round x 451, three-quarter view round x 1190.
import { V, PI, sin, cos, abs, max, min, exp, sqrt, step, mix, noise, rnd, reseed, solid, grid, cut, tube, turned, ball, hairs, spots, puppet, setDetail } from './workshop.js';

export const sheet = { file: 'house-staff', cx: 451, cy: 830, three: 1190, turn: 28, back: 1916, strips: [850, 1550], sets: ['helpers'] };
const wool = { bump: .8, sheen: .12, sheenRoughness: .5, sheenColor: '#8a857c', vary: .7 };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes, felt: make('helpers.felt', { worn: 'helpers.feltWorn', ...wool }), fuzz: make('helpers.felt', { bump: 0, vary: 0, color: '#ffffff' }), lint: make('helpers.feltWorn', { bump: 0, vary: 0, color: '#ffffff', glow: .3 }),
  waxed: make('helpers.waxed', { worn: 'helpers.waxedWorn', roughness: .75, bump: 1.2, vary: .8 }), glove: make('helpers.glove', { worn: 'helpers.gloveWorn', roughness: 1.1, bump: .4, clearcoat: .1, clearcoatRoughness: .5 }),
  seam: make('helpers.stitch', { roughness: .8 }), claw: make('helpers.claw', { roughness: .8, clearcoat: .4, clearcoatRoughness: .2 }),
});

export function build(mats, detail = 1) {
  setDetail(detail); reseed(31);
  const { at, bone, add, finish } = puppet('staff', sheet.cx, sheet.cy, mats), C = sheet.cx;
  const lump = p => 2 * noise(p.x * .025, p.y * .025, p.z * .025) + noise(p.x * .07, p.y * .07, p.z * .07);
  const bead = (c, [x, y, z], n, o = {}) => {
    const g = ball(c, [x, y, z], { nu: 96, nv: 64, tile: 150, bend: p => { o.dent?.(p); const a = Math.atan2(p.x, p.z), l = p.length(); p.multiplyScalar(1 + (lump(p) - 4.5 * exp(-(((PI - abs(a)) / .035) ** 2)) * step(1, .9, abs(p.y) / y)) / l); }, ...o });
    add('felt', g); add('fuzz', hairs(n, spots(g), 20, { r: .5 })); add('lint', hairs(round(n / 14), spots(g), 26, { r: .6, up: .15 }));
    for (let i = -3; i <= 3; i++) { const v = i / 3.6, h = sqrt(1 - v * v); add('seam', tube([c.clone().add(V(-9, v * y + 2, -h * z)), c.clone().add(V(0, v * y, -h * z - 4)), c.clone().add(V(9, v * y - 2, -h * z))], 2.4, { seg: 8, sides: 7, shade: () => 1.6 })); }
    return g;
  };
  const round = Math.round, wound = (pts, r, o = {}) => tube(pts, r, { seg: 70, sides: 18, tile: 105, ...o });

  /* ---------- three beads: belly, chest, head ---------- */
  const belly = at(C, 906, -28), chest = at(C, 706, -12), hc = at(C, 505, 0);
  bone('belly', 'root', belly); bead(belly, [136, 136, 138], 420, { shade: (u, v, p) => mix(.35, 1, step(134, 90, p.y)), wear: (u, v, p) => .28 * step(.3, 1, noise(p.x * .03, p.y * .03, p.z * .03)) });
  for (const [x, y] of [[-65, 826], [-58, 815], [59, 822]]) { const q = V(x, belly.y * 0 + (906 - y), 0), z = 138 * sqrt(1 - (q.x / 136) ** 2 - (q.y / 136) ** 2); add('seam', tube([at(C + x - 7, y - 6, z - 30), at(C + x, y, z - 24), at(C + x + 7, y + 6, z - 30)], 2.2, { seg: 8, sides: 6, shade: () => 1.8 })); }   // where it was mended
  bone('chest', 'belly', at(C, 785, -18)); bead(chest, [101, 87, 100], 240, { shade: (u, v, p) => mix(.35, 1, step(85, 50, abs(p.y))) });
  bone('head', 'chest', at(C, 628, -4));
  const eye = s => at(C + s * 60, 508, 98);
  bead(hc, [137, 126, 137], 460, { dent: p => { for (const s of [-1, 1]) if (p.z > 0 && Math.hypot((p.x - s * 60) / 41, (p.y + 3) / 44) < 1) p.z = min(p.z, 84); }, shade: (u, v, p) => { const q = p.clone().add(hc), d = min(q.distanceTo(eye(-1)), q.distanceTo(eye(1))); return mix(.35, 1, step(-124, -80, p.y)) * (p.z > 0 ? mix(.45, 1, step(40, 62, d)) : 1); } });
  const onHead = (x, y, out = 0) => { const Y = 505 - y, z = 137 * sqrt(max(.01, 1 - (x / 137) ** 2 - (Y / 126) ** 2)); return hc.clone().add(V(x, Y, z).multiplyScalar(1 + out / 137)); };
  for (const s of [-1, 1]) {
    bone('head'); const ring = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * PI; ring.push(onHead(s * 60 + sin(a) * 41, 508 + cos(a) * 44.5, 1.5)); } add('glove', tube(ring, 3.4, { ring: true, seg: 70, sides: 10, wear: () => .25 }));
    const e = eye(s); bone(s < 0 ? 'eyeL' : 'eyeR', 'head', e);
    add('glass', ball(e, [42, 45, 45], { nu: 52, nv: 36, shade: (u, v, p) => mix(.5, 1.02, step(0, 26, p.z)) }));
    add('pupil', grid(cut(34, 12), cut(10, 4), (u, v) => { const a = -u * 2 * PI, r = max(.002, v) * .44; return V(sin(a) * sin(r) * 42, cos(a) * sin(r) * 45, cos(r) * 45).multiplyScalar(1.012).add(e); }, { loop: true }));
    bone('head'); add('glass', ball(onHead(s * 86, 446, 2), 10.5, { nu: 22, nv: 16 }));
    // little fangs, bound with thread
    const a = onHead(s * 33, 586, 2), b = onHead(s * 19, 603, 16), c = onHead(s * 9, 614, 22); bone(s < 0 ? 'fangL' : 'fangR', 'head', a);
    add('waxed', wound([a, b], turned([[0, 9], [.3, 12.5], [.8, 11.5], [1, 9]]), { seg: 30, tile: 70, wear: () => .6 })); add('claw', tube([b.clone().lerp(a, .15), c], t => mix(8.5, 1.2, t), { seg: 14, sides: 14 }));
  }

  /* ---------- arms, bound in waxed thread, and gloves ---------- */
  const lap = (t, u, p) => .9 * exp(-(((t - .97) / .04) ** 2)) + .8 * exp(-(((t - .03) / .03) ** 2)) + .2 * noise(p.x * .07, p.y * .07, p.z * .07);
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', A = (x, y, z) => at(C + s * x, y, z), sh = A(86, 654, -14), el = A(194, 770, -36), wr = A(276, 862, -34);
    bone(`arm${k}`, 'chest', sh); add('waxed', ball(sh, 17), wound([sh, el], turned([[0, 13], [.05, 17], [.4, 15.5], [.88, 15], [.94, 17], [.99, 16], [1, 11]]), { wear: lap }));
    bone(`fore${k}`, `arm${k}`, el); add('waxed', ball(el, 14.5), wound([el, wr], turned([[0, 12], [.05, 17.5], [.3, 19], [.75, 17], [1, 15]]), { wear: lap }));
    bone(`hand${k}`, `fore${k}`, wr); const d = wr.clone().sub(el).normalize(), w = V(-d.y * s, d.x * s, 0).normalize(), H = (i, j, z = 0) => wr.clone().addScaledVector(d, i).addScaledVector(w, j * -s * s).add(V(0, 0, z));
    // cuff with a turned hem and a row of stitches, then the palm
    add('glove', tube([H(-8, 0), H(20, 0)], turned([[0, 24], [.12, 27.5], [.25, 25.5], [1, 23]]), { seg: 20, sides: 28, tile: 110, wear: t => t < .3 ? .55 : .1 }));
    add('glove', ball(H(44, 0), [27, 37, 16], { nu: 30, nv: 22, tile: 110, turn: [0, 0, Math.atan2(d.y, d.x) - PI / 2], wear: .12 }));
    const finger = (n, base, tip, r) => { bone(`${n}${k}`, `hand${k}`, base); const m = base.clone().lerp(tip, .5).add(V(0, 0, 4)); add('glove', tube([base, m, tip], turned([[0, r * 1.05], [.3, r], [.62, r * .95], [.9, r * .85], [1, r * .78]]), { round: 1, seg: 24, sides: 16, tile: 90, wear: t => .15 + .35 * step(.7, 1, t) })); };
    [[367, 950], [348, 974], [327, 977], [306, 968]].forEach(([x, y], i) => finger('finger' + i, H(66 - abs(i - 1.5) * 4, (i - 1.5) * 13), A(x, y, -30 - abs(i - 1.5) * 2), 8.6)); finger('thumb', H(30, -20, 6), A(350, 903, -12), 10);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI, o = H(-1, 0).addScaledVector(w, cos(a) * 26.2).add(V(0, 0, sin(a) * 26.2)); bone(`hand${k}`); add('seam', tube([o, o.clone().addScaledVector(w, -sin(a) * 6).add(V(0, 0, cos(a) * 6))], 1.1, { seg: 5, sides: 5, shade: () => 1.8 })); }

    /* ---------- three legs a side ---------- */
    for (const [n, hip, knee, ankle, toe] of [['A', [104, 866, 60], [164, 1018, 92], [160, 1238, 92], [172, 1262, 124]], ['B', [122, 864, -14], [232, 1002, 10], [262, 1228, 4], [296, 1238, 14]], ['C', [108, 868, -96], [190, 988, -118], [207, 1196, -126], [232, 1204, -140]]]) {
      const a = A(...hip), b = A(...knee), c = A(...ankle), f = A(...toe), id = n + k; bone(`thigh${id}`, 'belly', a); add('waxed', ball(a, 16), wound([a, b], turned([[0, 13], [.05, 17.5], [.14, 18], [.17, 16], [.6, 16], [.93, 17], [.98, 18.5], [1, 12]]), { wear: lap }));
      bone(`shin${id}`, `thigh${id}`, b); add('waxed', ball(b, 14), wound([b, c], turned([[0, 12], [.03, 15], [.1, 13.5], [.12, 16], [.5, 15], [.92, 11.5], [.97, 13], [1, 9]]), { seg: 90, wear: lap }));
      bone(`foot${id}`, `shin${id}`, c); const q = f.clone().sub(c); q.y = 0; q.normalize(); const floor = f.y - 14, e = c.clone().addScaledVector(q, 16); e.y = floor + 14;
      add('waxed', wound([c, c.clone().lerp(e, .6).add(V(0, 2, 0)), e.clone().addScaledVector(q, 10)], turned([[0, 11], [.4, 13.5], [.8, 13], [1, 9]]), { seg: 30, tile: 80, wear: () => .15 }));
      const side = V(q.z, 0, -q.x); for (const j of [-1, 1]) { const o = e.clone().addScaledVector(q, 16).addScaledVector(side, j * 7); add('claw', tube([o, o.clone().addScaledVector(q, 11).add(V(0, -2, 0)), o.clone().addScaledVector(q, 16).add(V(0, -13, 0))], t => mix(4.4, .8, t), { seg: 14, sides: 10, tile: 60 })); }
    }
  }
  return finish();
}
export const flex = [['head', 'y', .4, .9], ['head', 'z', .12, 1.5], ['chest', 'z', .06, 1.2], ['armL', 'z', .5, 1.6], ['armR', 'z', -.5, 1.6], ['foreL', 'z', .5, 2.2, -.3], ['foreR', 'z', -.5, 2.2, .3], ['handL', 'z', .3, 3], ['handR', 'z', -.3, 3], ['fangL', 'z', .25, 5], ['fangR', 'z', -.25, 5], ...['A', 'B', 'C'].flatMap((n, i) => [[`thigh${n}L`, 'x', .18, 4 + i * .01], [`thigh${n}R`, 'x', -.18, 4 + i * .01], [`shin${n}L`, 'x', .18, 4, .08], [`shin${n}R`, 'x', -.18, 4, .08]])];
