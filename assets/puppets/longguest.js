// The Long Guest: one centipede, a great many slippers. Facing +x, with the middle of him at 0.
// He is only as long as the shaft is wide: whoever moves him brings each length of him round again as it goes in at the far door.
import * as THREE from 'three';
import { V, PI, sin, cos, sqrt, step, cut, grid, tube, turned, ball, block, shell, solid } from './workshop.js';
import { bead, button, dull, eye, facing, fitting, limb, wardrobe } from './tailoring.js';

/** How many lengths of him there are, and how far apart. */
export const LENGTHS = 17, APART = 130;
export const sheet = { sets: ['guests', 'gentleman', 'silkworm', 'minions'] };
export const surfacesFor = paints => {
  const { make } = paints, flannel = { sheen: .4, sheenRoughness: .6, sheenColor: '#ffffff' };
  return {
    ...wardrobe(paints), cream: make('guests.bandage', { color: '#fff6e8', ...flannel }), stripe: make('gentleman.lacquer', { color: '#e9f2ff', bump: .3, roughness: 1.4, ...flannel, sheenColor: '#8fb0e0' }), skin: make('silkworm.amber', { color: '#ffd8b0', bump: .6 }), cheek: make('silkworm.blush', {}),
    slipper: make('guests.crimson', { color: '#ffb6b0', sheen: .5, sheenColor: '#ff8a80' }), sole: make('gentleman.leather', { color: '#ffd8b8' }), pom: make('silkworm.floss', { glow: .2 }), brass: dull(make('gentleman.brass', { color: '#ffe6b0', roughness: .7 }), .7), button: make('silkworm.polished', { color: '#fff4ea', clearcoat: .7, roughness: .4 }),
    wax: make('silkworm.polished', { color: '#fff4dc', glow: .35 }), flame: new THREE.MeshBasicMaterial({ color: '#ffd070' }), dark: make('silkworm.inside', { bump: 0 }), black: new THREE.MeshBasicMaterial({ color: '#050406' }), label: make('gentleman.label', { color: '#fff6dc' }), ink: make('gentleman.hat', { bump: 0 }), hair: make('gentleman.limbs', { color: '#ffe6d0' }),
  };
};

export function build(mats, detail = 1) {
  const p = fitting('longguest', mats, detail, 63), { add, bone, finish } = p;

  /* ---------- the middles of him: a pillow in striped flannel, and a pair of feet ---------- */
  const pillow = x => 51 * sqrt(Math.max(.1, 1 - (Math.abs(x) / 85) ** 2.4));
  for (let i = 0; i < LENGTHS; i++) {
    bone(`seg${i}`, 'root', V(0, 14)); const bands = 6;
    for (let k = 0; k < bands; k++) { const x0 = -72 + k * 24; add(k % 2 ? 'stripe' : 'cream', grid(cut(170), 1, (u, v) => { const a = u * 2 * PI, x = x0 + 24 * v, r = pillow(x); return V(x, 16 + cos(a) * r, sin(a) * r * .8); }, { loop: true, tile: 70, flip: true, shade: (u, v, q) => .72 + .4 * step(-40, 50, q.y) })); }
    // some of him has been mended, and one of him has lost a button
    if (i % 5 === 2) add('slipper', facing(block(V(), [13, 12, 2], 1.4, { n: 2, turn: [0, 0, .2] })[2], V(.05, .2, 1)).translate(-12, 26, 39)); if (i % 5 !== 4) button(p, V(6, 8, 41), 6, V(0, -.1, 1), 'button');
    for (const s of [-1, 1]) {
      const S = s > 0 ? 'R' : 'L', h = V(0, -20, s * 24), k = V(3, -54, s * 30), f = V(0, -80, s * 30); bone(`leg${i}${S}`, `seg${i}`, h); add('cream', tube([h, k], turned([[0, 17], [1, 14]]), { seg: 1, sides: 85, cap: false })); if (s > 0) add('stripe', tube([k.clone().add(V(0, 7, 0)), k.clone().add(V(0, -5, 0))], 16, { seg: 1, sides: 85, cap: false }));
      bone(`foot${i}${S}`, `leg${i}${S}`, k); add('skin', tube([k, f], 7, { seg: 1, sides: 60, cap: false })); add('slipper', bead(V(12, -86, s * 30), [27, 13, 13], 100, 60, q => { q.y *= q.y > 0 && q.x < 0 ? .55 : 1; q.y += step(4, 27, q.x) * 6; })); if (s > 0) { add('sole', bead(V(11, -97, s * 30), [28, 4, 13], 90, 40)); add('pom', bead(V(24, -72, s * 31), [9, 9, 9])); }
    }
  }

  /* ---------- the end of him, with a notice on it ---------- */
  bone('tail', 'root', V(0, 14)); add('cream', bead(V(4, 16), [66, 48, 39], 150, 80)); add('stripe', solid(150, 50, (v, a) => { const b = v * 2 * PI, r = 47 + cos(b) * 3; return V(-6 + sin(b) * 8, 16 + cos(a) * r, sin(a) * r * .82); }));
  bone('sign', 'tail', V(-50, 20)); add('ink', tube([V(-50, 24), V(-62, 4, 6), V(-66, -12, 8)], 1.8, { seg: 40, sides: 30, cap: false }), tube([V(-50, 24), V(-78, 6, 6), V(-70, -12, 8)], 1.8, { seg: 40, sides: 30, cap: false })); add('label', block(V(-68, -40, 9), [21, 29, 1.6], 1.4, { n: 3 })); for (let k = 0; k < 3; k++) for (const z of [11.2, 6.8]) add('ink', block(V(-68, -30 - k * 11, z), [13 - k * 2, 2.4, .5], .4, { n: 2 }));

  /* ---------- the other end ---------- */
  bone('head', 'root', V(-34, 18)); add('skin', solid(150, 100, (v, a) => { const b = v * PI, q = sin(b); return V(-2 + 46 * sin(a) * q * (sin(a) > 0 ? 1 : .8), 22 - cos(b) * 47 * (1 - .06 * cos(b)), cos(a) * q * 42); }, { tile: 90 }));
  add('cream', tube(Array.from({ length: 12 }, (_, i) => V(-34 + 4 * (i % 2), 14 + cos(i / 6 * PI) * 45, sin(i / 6 * PI) * 38)), 10, { ring: true, seg: 200, sides: 60 }));
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'R' : 'L'; eye(p, S, 'head', V(24, 32, s * 23), 15, V(.75, -.05, s * .72), { lid: 'skin' }); bone('head'); add('cheek', ball(V(25, 8, s * 27), [9, 7, 6], { nu: 80, nv: 50 }));
    bone(`feeler${S}`, 'head', V(26, 58, s * 14)); add('hair', tube([V(26, 56, s * 14), V(52, 82, s * 20), V(60, 112, s * 24)], turned([[0, 4], [1, 2.6]]), { seg: 60, sides: 45, cap: false })); bone(`whisk${S}`, `feeler${S}`, V(60, 112, s * 24)); add('hair', tube([V(60, 112, s * 24), V(72, 132, s * 27), V(92, 134, s * 28)], turned([[0, 2.6], [1, 1.2]]), { seg: 50, sides: 45, cap: false }), bead(V(92, 134, s * 28), [4, 4, 4]));
    add('hair', tube([V(43, 10, s * 3), V(48, 3, s * 13), V(41, 0, s * 24)], turned([[0, 3], [.5, 6], [1, 1]]), { seg: 60, sides: 50 }));
  }
  bone('head'); add('cheek', ball(V(46, 16), [9, 8, 9], { nu: 90, nv: 60 })); bone('mouth', 'head', V(41, -8)); add('dark', ball(V(37, -9), [8, 9, 11], { nu: 90, nv: 60 }));

  // a nightcap, which is most of a sock, and falls whichever way he is not going
  bone('cap', 'head', V(-2, 52)); add('cream', solid(150, 60, (v, a) => { const b = v * 2 * PI; return V(-4 + sin(a) * (38 + cos(b) * 7), 48 + sin(b) * 9 - sin(a) * 5, cos(a) * (36 + cos(b) * 7)); })); const way = [V(-4, 50), V(-22, 92), V(-62, 112), V(-104, 92), V(-126, 48)], stout = [36, 30, 21, 12, 6];
  for (let i = 0; i < 4; i++) { if (i) bone(`cap${i}`, i > 1 ? `cap${i - 1}` : 'cap', way[i]); for (let k = 0; k < 2; k++) add(k ? 'stripe' : 'cream', tube([way[i].clone().lerp(way[i + 1], k / 2), way[i].clone().lerp(way[i + 1], (k + 1) / 2)], t => stout[i] + (stout[i + 1] - stout[i]) * (k + t) / 2, { seg: 1, sides: 120, cap: false })); add('stripe', bead(way[i], [stout[i], stout[i], stout[i]].map(q => q * .98), 110, 60)); }
  add('pom', ball(V(-128, 38), 15, { nu: 110, nv: 70, bend: q => { q.multiplyScalar(1 + .14 * sin(q.x * .5) * cos(q.y * .6)); } }));

  /* ---------- he can find his own way, thank you ---------- */
  limb(p, 'R', 'head', [V(-8, -14, 30), V(24, -34, 44), V(66, -14, 34)], [{ name: 'arm', mat: 'cream', r: 13, sides: 70 }, { name: 'fore', mat: 'stripe', r: [[0, 12], [1, 14]], sides: 70, cap: true }]);
  bone('hand', 'foreR', V(66, -14, 34)); add('skin', ball(V(72, -12, 34), [10, 9, 9], { nu: 80, nv: 50 })); add('brass', solid(120, 60, (v, a) => { const b = v * PI, q = sin(b) ** .5; return V(90 + sin(a) * 25 * q, -10 - cos(b) * 4 + 5 * q ** 6, 34 + cos(a) * 25 * q); }), tube([V(90, -8, 34), V(90, 2, 34)], 9, { seg: 1, sides: 70 }), tube(Array.from({ length: 8 }, (_, i) => V(66 + cos(i / 4 * PI) * 8, -8 + sin(i / 4 * PI) * 8, 34)), 2.4, { ring: true, seg: 100, sides: 45 }));
  add('wax', tube([V(90, 0, 34), V(90, 34, 34)], turned([[0, 7.5], [.8, 6.5], [1, 7.4]]), { seg: 30, sides: 70, round: .4 }), ball(V(95, 18, 38), [3, 8, 3], { nu: 50, nv: 40 })); bone('flame', 'hand', V(90, 36, 34)); add('flame', ball(V(90, 48, 34), [6, 14, 6], { nu: 80, nv: 60, bend: q => { if (q.y > 0) { q.x *= 1 - q.y / 15; q.z *= 1 - q.y / 15; } } }));
  limb(p, 'L', 'head', [V(-8, -14, -30), V(18, -40, -40), V(44, -26, -26)], [{ name: 'arm', mat: 'cream', r: 13, sides: 70 }, { name: 'fore', mat: 'stripe', r: 12, sides: 70 }]); add('skin', ball(V(48, -24, -24), 9, { nu: 70, nv: 50 }));

  /* ---------- a door in either wall, that is not there until he wants it ---------- */
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'R' : 'L', c = V(0, 0), arch = (a, r) => { const x = sin(a), y = cos(a); return V(s * -6 + x * 30 * r, y > 0 ? 34 + y * 62 * r : Math.max(34 + y * 260, -126 * r), x * 58 * r); }; bone(`door${S}`, 'root', c);
    add('black', grid(cut(180, 14), 1, (u, v) => arch(u * 2 * PI, 1 - v * .999), { loop: true }), grid(cut(180, 14), 1, (u, v) => arch(u * 2 * PI, 1 - v * .999), { loop: true, flip: true })); add('brass', tube(Array.from({ length: 24 }, (_, i) => arch(i / 12 * PI, 1.02)), 6, { ring: true, seg: 260, sides: 60 }));
    bone(`leaf${S}`, `door${S}`, V(s * -6 - 28, 0, -30)); add('hair', shell(80, 90, (u, v) => V(s * -6 - 28 + u * 58, 88 - v * 176 - 22 * (u * 2 - 1) ** 2 * (1 - v), -30), 6, { tile: 90 })); add('brass', ball(V(s * -6 + 20, -8, -25), 5, { nu: 60, nv: 40 }), block(V(s * -6, 48, -26), [13, 8, 1.4], 1, { n: 2 }));
    for (const i of [0, 1]) { const at = V(-s * 4, -62, 16 - i * 34); bone(`peep${i}${S}`, `door${S}`, at); add('skin', tube([at, at.clone().add(V(-s * 26, -10, 0))], 8, { seg: 1, sides: 60, cap: false })); const q = facing(bead(V(), [13, 13, 27], 100, 60, w => { w.y += step(4, 27, w.z) * 7; }), V(-s, 0, .15)); add('slipper', q.translate(at.x - s * 40, at.y - 16, at.z)); add('pom', bead(V(at.x - s * 52, at.y + 1, at.z), [9, 9, 9])); }
  }
  return finish();
}
