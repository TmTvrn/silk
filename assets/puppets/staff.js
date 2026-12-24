// One of the house staff: a small felt spider in leather gloves. Front view round x 451, three-quarter view round x 1190.
import { Group, Matrix4, Quaternion } from 'three';
import { buildLoad, states as loads, stateNames as loadNames, surfacesFor as loadSurfaces } from './loads.js';
import { V, PI, UNIT, sin, cos, abs, max, min, exp, sqrt, step, mix, rnd, reseed, solid, grid, cut, tube, turned, ball, hairs, spots, puppet, setDetail } from './workshop.js';
import { noise } from './quick.js';

export const sheet = { file: 'house-staff', cx: 451, cy: 830, three: 1190, turn: 28, back: 1916, strips: [850, 1550], sets: ['helpers', 'guests'] };
const wool = { bump: 1.5, sheen: .1, sheenRoughness: .5, sheenColor: '#8a7f70', specularIntensity: .6 };
export const surfacesFor = ({ make, eyes }) => ({
  load: loadSurfaces({ make, eyes }),
  ...eyes, felt: make('helpers.felt', { worn: 'helpers.feltWorn', color: '#d9c8ac', ...wool }), fuzz: make('helpers.felt', { bump: 0, color: '#c8b69c' }), lint: make('helpers.feltWorn', { bump: 0, color: '#ffffff', glow: .5 }),
  waxed: make('helpers.waxed', { worn: 'helpers.waxedWorn', color: '#d6c6b0', roughness: 1.25, bump: .7, specularIntensity: .45 }), glove: make('helpers.glove', { worn: 'helpers.gloveWorn', color: '#e8d2b8', roughness: 1.05, bump: 1.1, specularIntensity: .8 }),
  seam: make('helpers.stitch', { color: '#b5a898', roughness: 1.1 }), claw: make('helpers.claw', { color: '#ffe6c4', roughness: 1.5, clearcoat: .1, clearcoatRoughness: .3 }),
});

export function build(mats, detail = 1) {
  setDetail(detail); reseed(31);
  const P = puppet('staff', sheet.cx, sheet.cy, mats), { at, bone, finish } = P, C = sheet.cx, far = detail < .12;       // far: across the shaft, where nobody could count its hairs
  const add = (mat, ...gs) => { if (!far || !/fuzz|lint|claw/.test(mat)) P.add(mat, ...gs); };
  const lump = p => 2 * noise(p.x * .025, p.y * .025, p.z * .025) + noise(p.x * .07, p.y * .07, p.z * .07);
  const bead = (c, [x, y, z], n, o = {}) => {
    const g = ball(c, [x, y, z], { nu: 140, nv: 96, tile: 150, bend: p => { o.dent?.(p); const a = Math.atan2(p.x, p.z), l = p.length(); p.multiplyScalar(1 + (lump(p) - 4.5 * exp(-(((PI - abs(a)) / .035) ** 2)) * step(1, .9, abs(p.y) / y)) / l); }, ...o });
    add('felt', g); if (!far) add('fuzz', hairs(n, spots(g), 20, { r: .5 })); if (!far) add('lint', hairs(round(n / 14), spots(g), 26, { r: .6, up: .15 }));
    if (!far) for (let i = -3; i <= 3; i++) { const v = i / 3.6, h = sqrt(1 - v * v); add('seam', tube([c.clone().add(V(-9, v * y + 2, -h * z)), c.clone().add(V(0, v * y, -h * z - 4)), c.clone().add(V(9, v * y - 2, -h * z))], 2.4, { seg: 8, sides: 7, shade: () => 1.6 })); }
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
const a = onHead(s * 38, 577, 1), b = onHead(s * 23, 592, 15), c = onHead(s * 11, 608, 24); bone(s < 0 ? 'fangL' : 'fangR', 'head', a);
    add('waxed', wound([a, b], turned([[0, 10], [.3, 14], [.75, 13.5], [1, 10]]), { seg: 30, tile: 90, wear: () => 1, shade: () => 1.5 })); add('claw', tube([b.clone().lerp(a, .15), c], t => mix(8.5, 1.2, t), { seg: 14, sides: 14 }));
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
    if (!far) for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI, o = H(-1, 0).addScaledVector(w, cos(a) * 26.2).add(V(0, 0, sin(a) * 26.2)); bone(`hand${k}`); add('seam', tube([o, o.clone().addScaledVector(w, -sin(a) * 6).add(V(0, 0, cos(a) * 6))], 1.1, { seg: 5, sides: 5, shade: () => 1.8 })); }

    /* ---------- three legs a side ---------- */
    for (const [n, hip, knee, ankle, toe] of [['A', [104, 866, 60], [164, 1018, 92], [160, 1238, 92], [172, 1262, 124]], ['B', [122, 864, -14], [232, 1002, 10], [262, 1228, 4], [296, 1238, 14]], ['C', [108, 868, -96], [190, 988, -118], [207, 1196, -126], [232, 1204, -140]]]) {
      const a = A(...hip), b = A(...knee), c = A(...ankle), f = A(...toe), id = n + k; bone(`thigh${id}`, 'belly', a); add('waxed', ball(a, 16), wound([a, b], turned([[0, 13], [.05, 17.5], [.14, 18], [.17, 16], [.6, 16], [.93, 17], [.98, 18.5], [1, 12]]), { wear: lap }));
      bone(`shin${id}`, `thigh${id}`, b); add('waxed', ball(b, 14), wound([b, c], turned([[0, 12], [.03, 15], [.1, 13.5], [.12, 16], [.5, 15], [.92, 11.5], [.97, 13], [1, 9]]), { seg: 90, wear: lap }));
      bone(`foot${id}`, `shin${id}`, c); const q = f.clone().sub(c); q.y = 0; q.normalize(); const floor = f.y - 14, e = c.clone().addScaledVector(q, 16); e.y = floor + 14;
      add('waxed', wound([c, c.clone().lerp(e, .6).add(V(0, 2, 0)), e.clone().addScaledVector(q, 10)], turned([[0, 11], [.4, 13.5], [.8, 13], [1, 9]]), { seg: 30, tile: 80, wear: () => .15 }));
      const side = V(q.z, 0, -q.x); for (const j of [-1, 1]) { const o = e.clone().addScaledVector(q, 16).addScaledVector(side, j * 7); add('claw', tube([o, o.clone().addScaledVector(q, 11).add(V(0, -2, 0)), o.clone().addScaledVector(q, 16).add(V(0, -13, 0))], t => mix(4.4, .8, t), { seg: 14, sides: 10, tile: 60 })); }
    }
  }
  bone('load', 'chest', at(C, 785, -18)); const root = finish(); Object.assign(root.userData, { load: 'none', hold: null, loads: {}, loadMats: mats.load, loadDetail: detail * .6 }); return root;
}

/* ---------- carrying things ---------- */
/** How each thing is held, in the sheet's pixels: how big, where its middle is, how it is turned; then for each hand the spot its palm lies on, which way the fingers point, which way the palm faces, and how far the fingers close. */
const under = (x, y, z, o = .12) => ({ L: [[-x, y, z], [.35, 0, .94], [0, 1, 0], o], R: [[x, y, z], [-.35, 0, .94], [0, 1, 0], o] }), beside = (x, y, z, n, o) => ({ L: [[-x, y, z], [0, .1, 1], [n, .4, 0], o], R: [[x, y, z], [0, .1, 1], [-n, .4, 0], o] });
const HOLD = {
  linen: { size: .62, at: [0, 744, 186], hands: under(58, 824, 176) },
  egg: { size: .62, at: [0, 768, 208], hands: beside(78, 822, 212, .9, .3) },
  bobbin: { size: .62, at: [0, 782, 200], hands: beside(132, 784, 200, 1, .5) },
  blanket: { size: .62, at: [0, 766, 200], turn: -PI / 2, hands: under(92, 824, 190, .35) },
  wing: { size: .95, at: [215 + 130, 748 - 201, 112], hands: { R: [[211, 752, 108], [.8, -.5, .1], [0, .1, 1], 1.35] } },
  leaf: { size: .72, at: [-285, 626, 112], turn: 1.42, hands: { L: [[-207, 790, 100], [-.95, -.4, 0], [0, 0, 1], 1.3] } },
  spoon: { size: 1, at: [266, 676, 112], turn: 1.3, hands: { R: [[238, 797, 102], [.97, -.2, 0], [0, 0, 1], 1.35] } },
};
export const states = ['none', ...loads], stateNames = { none: 'Empty hands', ...loadNames };
const px = ([x, y, z]) => V(x, 785 - y, z + 18).divideScalar(UNIT), frame = (d, p) => { d = d.clone().normalize(); p = p.clone().addScaledVector(d, -p.dot(d)).normalize(); return new Matrix4().makeBasis(d, p, d.clone().cross(p)); }, toward = (a, b) => new Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
const ARM = s => ({ upper: V(s * 108, -116, -22).divideScalar(UNIT), lower: V(s * 82, -92, 2).divideScalar(UNIT) });

/** How a load is held: `size`, its middle `at` in the bone 'load', and its `turn` about z. */
export const holding = id => ({ size: HOLD[id].size, at: px(HOLD[id].at), turn: HOLD[id].turn ?? 0 });
/** Closes its hands on a load without putting one there, for whoever has their own. */
export function grip(root, id) {
  const u = root.userData, B = u.bones; u.load = id; u.hold = null;
  for (const [n, b] of Object.entries(B)) if (/^(arm|fore|hand|finger\d|thumb)[LR]$/.test(n)) b.quaternion.identity(); B.load.rotation.set(0, 0, 0); if (id === 'none') return;
  u.hold = Object.entries(HOLD[id].hands).map(([k, [spot, way, palm, close]]) => ({ k, s: k === 'L' ? -1 : 1, spot: px(spot), way: V(...way).normalize(), palm: V(...palm).normalize(), close })); live(root);
}
/** Puts a load in its hands: 'linen', 'wing', 'leaf', 'spoon', 'blanket', 'bobbin', 'egg', or 'none' to empty them. Each is made the first time it is asked for. */
export function setLoad(root, id = 'none') {
  const u = root.userData, B = u.bones; for (const g of Object.values(u.loads)) g.visible = false; grip(root, id); if (id === 'none') return;
  const h = HOLD[id]; if (!u.loads[id]) { const g = u.loads[id] = new Group(); g.add(buildLoad(id, u.loadMats, u.loadDetail)); g.scale.setScalar(h.size); g.rotation.z = h.turn ?? 0; g.position.copy(px(h.at)); B.load.add(g); } u.loads[id].visible = true;
}
export const setState = setLoad;
/** Keeps its hands on what it carries. The bone 'load' can lean and lag behind; the arms follow. Call it after anything has moved them. */
export function live(root) {
  const { hold, bones: B } = root.userData; if (!hold) return; B.load.updateMatrix(); const turn = B.load.quaternion;
  for (const { k, s, spot, way, palm, close } of hold) {
    const { upper, lower } = ARM(s), d = way.clone().applyQuaternion(turn), p = palm.clone().applyQuaternion(turn), arm = B[`arm${k}`], out = lower.clone().normalize();
    const to = spot.clone().applyMatrix4(B.load.matrix).addScaledVector(d, -50 / UNIT).addScaledVector(p, -17 / UNIT).sub(arm.position), a = upper.length(), b = lower.length(), l = min(to.length(), (a + b) * .999), dir = to.normalize(), x = (a * a - b * b + l * l) / (2 * l), side = V(s, -.35, -.35); side.addScaledVector(dir, -side.dot(dir)).normalize();
    const e = dir.clone().multiplyScalar(x).addScaledVector(side, sqrt(max(0, a * a - x * x))), fore = B[`fore${k}`], hand = B[`hand${k}`], up = arm.quaternion.copy(toward(upper, e)), low = toward(lower, dir.clone().multiplyScalar(l).sub(e)); fore.quaternion.copy(up).invert().multiply(low);
    hand.quaternion.copy(low).invert().multiply(new Quaternion().setFromRotationMatrix(frame(d, p).multiply(frame(out, V(0, 0, 1)).transpose())));
    for (let i = 0; i < 4; i++) B[`finger${i}${k}`].quaternion.setFromAxisAngle(out.clone().cross(V(0, 0, 1)).normalize(), close); B[`thumb${k}`].quaternion.setFromAxisAngle(V(s * 74, -41, 20).normalize().cross(V(0, 0, 1)).normalize(), close * .7);
  }
}
// the arms swing out and up from where they hang: inward there are legs
export const flex = [['head', 'y', .4, .9], ['head', 'z', .12, 1.5], ['chest', 'z', .06, 1.2], ['armL', 'z', .36, 1.6, -.36], ['armR', 'z', -.36, 1.6, .36], ['foreL', 'z', .32, 2.2, -.34], ['foreR', 'z', -.32, 2.2, .34], ['handL', 'z', .2, 3, -.15], ['handR', 'z', -.2, 3, .15], ['load', 'z', .05, 2.4], ['load', 'x', .04, 1.9], ['fangL', 'z', .25, 5], ['fangR', 'z', -.25, 5], ...['A', 'B', 'C'].flatMap((n, i) => [[`thigh${n}L`, 'x', .18, 4 + i * .01], [`thigh${n}R`, 'x', -.18, 4 + i * .01], [`shin${n}L`, 'x', .18, 4, .08], [`shin${n}R`, 'x', -.18, 4, .08]])];
