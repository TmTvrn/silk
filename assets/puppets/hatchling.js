// One that has just hatched: a bead of black wool on eight wrapped wires, with two enormous pale eyes. Harmless, so nothing on it is red.
// Curled up asleep it tucks its chin in and its back shows as a second ball behind.
import { V, PI, UNIT, sin, cos, abs, max, exp, sqrt, step, mix, noise, rnd, reseed, solid, grid, cut, tube, turned, ball, hairs, spots, rim, puppet, setDetail } from './workshop.js';
import { calm, length } from './spiderling.js';
import * as THREE from 'three';

export const sheet = { file: 'egg-clutch', sets: ['helpers', 'minions'], cells: [{ x: 1182, y: 766, deg: 0, state: 'awake@sheet', box: [980, 0, 1368, 1568] }, { x: 1503, y: 766, deg: 67, state: 'awake@sheet', box: [1368, 0, 1642, 1568] }, { x: 1828, y: 766, deg: 180, state: 'awake@sheet', box: [1642, 0, 2015, 1568] }, { x: 2127, y: 795, deg: 0, state: 'curled', box: [2015, 0, 2353, 1568] }] };
const wool = { bump: .9, specularIntensity: .3 };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes, wool: make('minions.fuzz', { ...wool, color: '#fff8f0' }), fuzz: make('minions.fuzz', { bump: 0, color: '#a39c98', glow: .3, specularIntensity: .1 }), wire: calm(make('helpers.waxed', { worn: 'helpers.copper', bump: 1, color: '#a8a4a4', specularIntensity: .6 }), .2), stitch: make('helpers.stitch', { bump: .5, color: '#ffffff' }),
  claw: make('helpers.copper', { roughness: 1, color: '#a89c90' }), lid: make('helpers.glove', { bump: .5, color: '#a7a9b0', roughness: 1.1 }), horn: make('helpers.glove', { bump: .3, color: '#c0aca0' }),
  spark: new THREE.MeshBasicMaterial({ color: '#f4f6fa' }),
});

const R = [103, 99, 101];
// hip, knee, ankle and toe of each left leg, from the front one back; the ground is 155 under its middle
const LEGS = [[[-46, -76, 42], [-90, -64, 62], [-94, -134, 72], [-100, -145, 92]], [[-62, -72, 20], [-119, -60, 30], [-130, -134, 38], [-152, -145, 49]], [[-64, -70, -10], [-128, -57, -14], [-143, -133, -20], [-168, -144, -28]], [[-50, -72, -36], [-100, -59, -60], [-114, -133, -70], [-132, -144, -82]]];
const CURLED = {
  '0R': [[113, -45, 58], [76, -27, 92], [18, -92, 104], [9, -106, 104]], '1R': [[113, -58, 58], [89, -42, 84], [33, -110, 94], [23, -122, 92]], '2R': [[116, -72, 42], [104, -57, 66], [48, -123, 78], [38, -136, 74]], '3R': [[112, -80, 10], [104, -72, 34], [58, -122, 46], [48, -130, 44]],
  '0L': [[-50, -70, 40], [-76, -77, 66], [-20, -92, 96], [-4, -91, 104]], '1L': [[-34, -98, 35], [-58, -106, 58], [4, -104, 90], [20, -102, 96]], '2L': [[-14, -122, 20], [-36, -127, 44], [14, -120, 74], [28, -115, 80]], '3L': [[0, -120, -10], [-10, -128, 16], [30, -128, 46], [42, -124, 54]],
};

export function build(mats, detail = 1) {
  const far = detail < .06; setDetail(detail); reseed(29);       // far: for the other side of a room, where a hair is nothing
  const { root, bone, add, finish } = puppet('hatchling', 0, 0, mats), O = V(0, 0, 0);
  const on = (x, y, k = 1) => V(x, y, R[2] * sqrt(max(.01, 1 - (x / R[0]) ** 2 - (y / R[1]) ** 2))).multiplyScalar(k);
  // combed round and round, as a ball of wool is felted
  const edge = p => p.z > 0 ? Math.min(...[-1, 1].map(s => Math.hypot(p.x - s * 48, (p.y - 15) * .9))) : 99;
  const coat = (g, c, n) => { if (far) return; const any = spots(g), at = () => { for (;;) { const s = any(); if (c !== true || (edge(s.p) > 41 && !(s.p.z > 0 && Math.hypot(abs(s.p.x) - 65, s.p.y - 60) < 20))) return s; } }; for (let i = 0; i < 4; i++) { const w = V([1, -1, .2, -.4][i], .3, [.4, .5, -1, 1][i]).normalize(); add('fuzz', hairs(n / 4, at, 10, { r: .3, up: .3, lie: w.clone().cross(V(.3, 1, .2)).normalize() })); } add('fuzz', hairs(n / 40, at, 15, { r: .24, up: .4 })); };

  /* ---------- the bead, its eyes and its two small jaws ---------- */
  bone('body', 'root', O); bone('head', 'body', O);
  const EYE = s => on(s * 47.5, 15, .87); const bead = solid(110, 76, (v, a) => { const q = sin(v * PI) || 1e-4, d = V(sin(a) * q, -cos(v * PI), cos(a) * q), p = V(d.x * R[0], d.y * R[1], d.z * R[2]), seam = d.z < .35 ? exp(-((p.x / 5) ** 2)) : 0; return p.addScaledVector(d, 1.4 * noise(p.x * .03, p.y * .03, p.z * .03) + .8 * noise(p.x * .09, p.y * .09, p.z * .09) - 5 * seam + 2.5 * exp(-(((edge(p) - 40) / 6) ** 2))); }, { tile: 230, shade: (u, v, p) => mix(.35, 1, step(28, 42, edge(p))) * (p.z < 30 ? 1 - .6 * exp(-((p.x / 4) ** 2)) : 1) });
  add('wool', bead); coat(bead, true, 5200);
  for (let i = far ? 1 : 0; i < 15; i += far ? 3 : 1) { const a = mix(1.05, -1.3, i / 14), r = 100, y = sin(a) * r, z = -cos(a) * r, n = V(0, sin(a), -cos(a)), t = rnd(-3, 3); add('stitch', tube([V(-11, y + t, z).addScaledVector(n, -5), V(-8, y + t * .7, z).addScaledVector(n, 2), V(8, y - t * .7, z).addScaledVector(n, 2), V(11, y - t, z).addScaledVector(n, -5)], 1.9, { seg: 16, sides: 7, tile: 30, shade: () => 1.5 })); }
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', e = EYE(s), out = on(s * 47.5, 15).normalize(), a = V(0, 1, 0).cross(out).normalize(), b = out.clone().cross(a);
    bone(`eye${k}`, 'head', e); add('glass', ball(e, [33, 36, 33], { nu: 48, nv: 34, shade: (u, v, p) => mix(.42, 1.12, step(35, 17, Math.hypot(p.clone().sub(e).dot(a), p.clone().sub(e).dot(b) + 3))) }));
    const look = out.clone().add(V(-s * .22, 0, .5)).normalize(), c = V(0, 1, 0).cross(look).normalize(), d = look.clone().cross(c); add('jet', grid(cut(34, 12), cut(8, 4), (u, v) => { const q = -u * 2 * PI, w = max(.002, v) * .44, p = V(0, 0, 0).addScaledVector(c, sin(q) * sin(w)).addScaledVector(d, cos(q) * sin(w)).addScaledVector(look, cos(w)); return e.clone().add(V(p.x * 33.5, p.y * 36.5, p.z * 33.5)); }, { loop: true }));
    add('spark', ball(e.clone().add(V(-.36, .42, .83).normalize().multiply(V(33.6, 36.6, 33.6))), [4.6, 5.4, 1.6], { nu: 16, nv: 12, turn: [-.45, -.4, 0] }));
    bone('head'); add('lid', rim(q => { const p = on(s * 48 + sin(q) * 31, 15 + cos(q) * 35); return p.addScaledVector(p.clone().normalize(), .5); }, 2.6, { shade: () => .45, tile: 60 }));
    // asleep: a leather lid with one crease
    bone(`lid${k}`, 'head', e); add('lid', ball(e, [35.5, 38.5, 35.5], { nu: 54, nv: 44, tile: 120, bend: p => { const f = (p.y + 9 + p.x * p.x * .004) / 2.6; p.multiplyScalar(1 - .06 * exp(-f * f)); }, shade: (u, v, p) => 1.5 - 1.2 * exp(-(((p.y + 9 + p.x * p.x * .004) / 3) ** 2)) }));
    bone('beads', 'head', O); add('glass', ball(on(s * 65, 60, 1.01), 9, { nu: 22, nv: 16 }));
    bone('head'); const j = on(s * 31, -48, .96), t = V(s * 14, -70, j.z + 14); bone(`jaw${k}`, 'head', j); add('horn', tube([j, j.clone().lerp(t, .64)], (t => t0 => t(t0) * (1 + .09 * abs(sin(t0 * PI * 6))))(turned([[0, 8], [.2, 10], [.8, 9], [1, 6.5]])), { seg: 60, sides: 18, round: .3, shade: () => 1.1, tile: 60 }), tube([j.clone().lerp(t, .58), t], q => 5.6 * (1 - q) ** .7 + .4, { seg: 14, sides: 12, shade: () => 1.3 }));
  }
  bone('rear', 'body', O); const rear = ball(O, [84, 90, 84], { nu: 64, nv: 44, tile: 230, bend: p => p.multiplyScalar(1 + .02 * noise(p.x * .03, p.y * .03, p.z * .03)) }); add('wool', rear); coat(rear, false, 2200);

  /* ---------- eight legs of wire, wound with waxed thread; the wire shows at the bends ---------- */
  root.userData.legs = {};
  for (const s of [-1, 1]) LEGS.forEach((L, i) => {
    const id = `${i}${s < 0 ? 'L' : 'R'}`, P = L.map(([x, y, z]) => V(-x * s, y, z)), [hip, knee, ankle, toe] = P; root.userData.legs[id] = P;
    const wound = (a, m, b, r0, r1, worn) => tube([a, m, b], t => mix(r0, r1, t) * (1 + .1 * exp(-(((t - .06) / .06) ** 2)) + .035 * noise(t * 30, i, s)), { seg: 60, sides: 16, cap: !far, tile: 88, round: .9, wear: t => worn(t), shade: () => 1 }), f = toe.clone().sub(ankle).normalize(), w = V(-f.z, 0, f.x).normalize();
    bone(`thigh${id}`, 'body', hip); add('wire', wound(hip, hip.clone().lerp(knee, .55).add(V(0, 5, 0)), knee, 8.8, 7.8, t => .5 * step(.86, .97, t)));
    bone(`shin${id}`, `thigh${id}`, knee); add('wire', wound(knee, knee.clone().lerp(ankle, .5).addScaledVector(V(-s * 0, 0, 0), 1), ankle, 7.8, 6.6, t => .5 * step(.1, 0, t)));
    bone(`foot${id}`, `shin${id}`, ankle); add('wire', wound(ankle, ankle.clone().lerp(toe, .5).add(V(0, 1, 0)), toe, 6.6, 6.2, () => .15)); for (const j of far ? [] : [-1, 0, 1]) { const o = toe.clone().addScaledVector(w, j * 3.6).addScaledVector(f, 3), e = f.clone().addScaledVector(w, j * .3); add('claw', tube([o, o.clone().addScaledVector(e, 7).add(V(0, 1, 0)), o.clone().addScaledVector(e, 13).add(V(0, -4, 0))], t => 2.3 * (1 - t) ** .7 + .3, { seg: 9, sides: 7 })); }
  });
  finish(); setState(root, 'awake'); return root;
}
export const states = ['awake', 'curled'], stateNames = { awake: 'Awake', curled: 'Curled up' };
/** awake or curled. '@sheet' after the name looks down on it as its sheet does. */
export function setState(root, name) {
  const [s, on] = name.split('@'); root.rotation.x = on ? .2 : 0; curl(root, s === 'curled' ? 1 : 0);
}
/** How far it is curled up: 0 awake, 1 asleep, and anything between on its way from one to the other. */
export function curl(root, k) {
  const b = root.userData.bones, Q = () => new THREE.Quaternion();
  b.head.rotation.set(.3 * k, -.3 * k, .46 * k); b.head.scale.setScalar(1 - .08 * k); b.rear.visible = k > 0; b.beads.visible = k < .5; b.rear.position.set(82 / UNIT * k, -48 / UNIT * k, -46 / UNIT * k);
  // the lids come out from behind the eyes, and go back there
  for (const s of ['L', 'R']) { b[`lid${s}`].visible = k > 0; b[`lid${s}`].scale.setScalar(mix(.86, 1, step(.3, .8, k))); b[`eye${s}`].visible = k < 1; }
  for (const [id, P] of Object.entries(root.userData.legs)) {
    const T = P.map((p, i) => p.clone().lerp(V(...CURLED[id][i]), k)); let up = Q(); b[`thigh${id}`].position.copy(T[0]).divideScalar(UNIT);
    ['thigh', 'shin', 'foot'].forEach((n, i) => { const o = b[n + id], d = P[i + 1].clone().sub(P[i]), t = T[i + 1].clone().sub(T[i]), l = t.length() / d.length(), turn = Q().setFromUnitVectors(d.clone().normalize(), t.normalize()); o.quaternion.copy(up.clone().invert().multiply(turn)); up = turn; length(o, d.clone().normalize(), l); const next = b[['shin', 'foot'][i] + id]; if (next) next.position.copy(d).multiplyScalar(l / UNIT); });
  }
}
export const flex = [['body', 'z', .05, 2.2], ['head', 'y', .3, .9], ['head', 'z', .1, 1.4], ['eyeL', 'y', .25, 1.7], ['eyeR', 'y', .25, 1.7], ['jawL', 'z', .25, 5], ['jawR', 'z', -.25, 5], ...['L', 'R'].flatMap((k, j) => [0, 1, 2, 3].flatMap(i => [[`thigh${i}${k}`, 'y', .16 * ((i + j) % 2 ? 1 : -1), 4], [`shin${i}${k}`, 'z', .12 * (j ? 1 : -1), 4]]))];
