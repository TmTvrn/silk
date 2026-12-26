// The Snail, an old gentleman on his way up to his room with everything he owns. His shell is a trunk that has been coiled, and there is more strapped to it.
// He climbs a wall at image right (x 202): his foot is along it, his face is turned to you, and his luggage hangs out into the shaft.
import * as THREE from 'three';
import { V, PI, sin, cos, exp, abs, step, mix, noise, reseed, solid, skin, tube, turned, ball, block, rim, table, puppet, setDetail } from './workshop.js';
import { FACES, button, eye, hoop, lit, patch, spun } from './features.js';

export const sheet = { sets: ['gentleman', 'silkworm', 'guests', 'grub'] };
export const surfacesFor = ({ make }) => ({
  ...FACES, skin: make('silkworm.feltFirm', { bump: .7, color: lit(.62, .6, .4) }), sole: make('silkworm.feltOld', { bump: .6, color: lit(.78, .66, .5) }), leather: make('gentleman.leather', { worn: 'gentleman.leatherWorn', bump: 1, color: lit(1.5, 1.35, 1.2) }),
  strap: make('guests.horn', { bump: .8, color: lit(1.5, 1.2, 1.1) }), brass: make('gentleman.brass', { bump: .4, color: lit(2.2, 1.75, .95) }), label: make('gentleman.label', { bump: .5, color: lit(.95, .92, .85) }), stamp: make('guests.crimson', { bump: .5, color: lit(2, 1.8, 1.8) }), sea: make('gentleman.lacquer', { bump: .3, color: lit(3.4, 3.2, 3) }),
  blue: make('gentleman.lacquerWorn', { bump: .5, color: lit(2.6, 2.4, 2.3) }), case: make('grub.clothDyed', { bump: .8, color: lit(.8, 1.0, .9) }), box: make('gentleman.band', { bump: .6, color: lit(.95, .7, .66) }), tweed: make('guests.tweed', { bump: 1, color: lit(1.5, 1.45, 1.3) }), linen: make('gentleman.linen', { bump: .4, color: lit(1, .97, .9) }), tie: make('guests.crimson', { bump: .7, color: lit(2.1, 1.9, 1.9) }), hair: make('silkworm.floss', { bump: 1, color: lit(1.05, 1.02, .98) }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#cfe3e6', transparent: true, opacity: .16, roughness: .05, clearcoat: 1, vertexColors: true, emissive: '#9fc3cc', emissiveIntensity: .1 }),
});

/* ---------- the coil: 2.3 turns, from its mouth by the wall in to the middle, which stands toward you ---------- */
const C = V(-74, -30, 0), TURNS = 2.3 * 2 * PI, START = -.35;
/** Along it, 0 at the mouth to 1 at the middle: where it is, how thick, and which way is out. */
function coil(t) { const a = START - t * TURNS, k = exp(-t * 1.6), R = 140 * k * (1 - .6 * t ** 4), r = 68 * k; return { p: V(C.x + cos(a) * R, C.y + sin(a) * R, 80 * t ** .8), r, k, out: V(cos(a), sin(a), 0) }; }
/** On it: `a` goes round the coil, 0 straight out and a quarter toward you. */
const onCoil = (t, a, over = 0) => { const { p, r, out } = coil(t), sq = 1 + .1 * cos(a * 4 + PI); return p.addScaledVector(out, cos(a) * (r * sq + over)).add(V(0, 0, sin(a) * (r * sq * 1.3 + over))); };

export function build(mats, detail = 1) {
  setDetail(detail); reseed(31);
  const p = puppet('snail', 0, 0, mats), { add, bone, finish } = p;

  /* ---------- his foot, flat to the wall, with a frill to it ---------- */
  bone('foot', 'root', V(202, -40, 0)); const F = table([[-292, 4, 4], [-270, 14, 16], [-200, 34, 42], [-110, 56, 66], [20, 66, 74], [110, 70, 70], [165, 62, 58], [186, 34, 36], [192, 4, 4]]);
  add('skin', skin(64, 90, (v, a) => { const y = mix(-292, 192, v), [thick, deep] = F(y), c = cos(a - PI / 2); return V(202 - (c < 0 ? -c : c * .02) * thick * 1.25 * (1 + .05 * noise(y * .05, a * 2)), y, -sin(a - PI / 2) * deep); }, { tile: 130, shade: (u, v, q) => mix(.7, 1.1, step(200, 130, q.x)) }));
  for (const s of [-1, 1]) add('sole', tube(Array.from({ length: 30 }, (_, i) => { const y = mix(-286, 184, i / 29); return V(194 - 5 * sin(i * 1.9), y, s * (F(y)[1] + 3 + 3 * sin(i * 1.9))); }), 9, { seg: 100, sides: 14, tile: 60 }));

  /* ---------- the shell ---------- */
  bone('shell', 'root', V(110, -60, 0));
  add('leather', solid(70, 250, (v, a) => onCoil(v * .995, a), { tile: 210, shade: (u, v) => mix(1.12, .72, step(.1, .5, abs(((u + .5) % 1) - .5))) * (1 - .4 * step(.05, 0, v)), wear: (u, v, q) => .45 * step(0, .7, noise(q.x * .02, q.y * .02, 3)) + .3 * exp(-(((u - .5) / .1) ** 2)) }));
  const along = (a, t0, t1, n, over = 1) => Array.from({ length: n }, (_, i) => onCoil(mix(t0, t1, i / (n - 1)), a, over));
  for (const a of [.62, -.62]) add('strap', tube(along(a, .01, .93, 60), t => mix(5.5, 1.6, t), { seg: 180, sides: 14, tile: 50 }));       // the piping along both its edges
  for (const [t, w] of [[.045, 1.1], [.17, 1], [.3, .9], [.43, .8], [.56, .65], [.69, .5], [.82, .35]]) {
    // a strap round it with a buckle, and brass where a corner would be
    const band = (off, over) => Array.from({ length: 20 }, (_, i) => onCoil(t + off, i / 20 * 2 * PI, over)); add('strap', tube(band(0, 1), 9 * w, { ring: true, seg: 66, sides: 12, tile: 60 }));
    const q = onCoil(t, .95, 9 * w), d = q.clone().sub(coil(t).p).normalize(); add('brass', button(q, d, 13 * w, .4)); if (t < .4) for (const s of [-1, 1]) add('brass', button(onCoil(t + s * .022 * w, .1, 1), coil(t).out, 5.5 * w, .8));
  }
  // where he has stayed
  const sticker = (mat, t, a, w, h, turn, round) => add(mat, patch(24, 24, (u, v, o) => { let x = (u - .5) * w, y = (v - .5) * h; if (round) { const q = u * 2 * PI; x = sin(q) * v * w / 2; y = cos(q) * v * h / 2; } const X = x * cos(turn) - y * sin(turn), Y = x * sin(turn) + y * cos(turn), { r, k } = coil(t); return onCoil(t + X / (2000 * k), a + Y / r, 1 + o); }, 3, { tile: 90 }));
  sticker('label', .105, .95, 74, 46, .2); sticker('stamp', .105, .95, 56, 8, .2); sticker('sea', .245, 1.0, 60, 60, 0, true); sticker('label', .245, 1.0, 36, 36, 0, true); sticker('stamp', .37, .9, 60, 36, -.3); sticker('label', .37, .9, 46, 8, -.3); sticker('label', .235, .1, 60, 44, .4); sticker('label', .51, 1.05, 44, 30, .2);
  // something to hold on to: a carrying handle under it
  bone('handle', 'shell', V(-40, -200, 0)); add('strap', tube([V(-96, -204, 0), V(-88, -236, 0), V(-40, -248, 0), V(8, -234, 0), V(16, -196, 0)], 9, { seg: 60, sides: 22, tile: 60 })); for (const x of [-96, 16]) add('brass', ball(V(x, -202, 0), [13, 11, 13], { nu: 28, nv: 18 }));

  /* ---------- two suitcases on the outside of it, and two hatboxes on top ---------- */
  const luggage = (Q, [w, h, d], mat) => {
    add(mat, block(Q, [w, h, d], 12, { n: 18, tile: 120 })); for (const y of [-.56, .56]) add('strap', block(Q.clone().add(V(0, y * h, 0)), [w + 3, 9, d + 3], 5, { n: 12, tile: 60 })); add('brass', ...[-.56, .56].map(y => button(Q.clone().add(V(0, y * h, d + 4)), V(0, 0, 1), 12, .4)));
    for (const x of [-1, 1]) for (const y of [-1, 1]) add('brass', ball(Q.clone().add(V(x * (w - 8), y * (h - 8), d - 8)), 14, { nu: 24, nv: 16 }));
  };
  const flat = (mat, Q, w, h, turn) => add(mat, patch(12, 10, (u, v, o) => { const x = (u - .5) * w, y = (v - .5) * h; return Q.clone().add(V(x * cos(turn) - y * sin(turn), x * sin(turn) + y * cos(turn), o)); }, 3, { tile: 90 }));
  bone('case', 'shell', V(-214, -30, 0)); const A = V(-290, -52, 0); luggage(A, [64, 128, 78], 'case'); flat('label', A.clone().add(V(2, 4, 78)), 74, 54, .12); flat('sea', A.clone().add(V(4, 14, 80)), 54, 9, .12); flat('stamp', A.clone().add(V(-6, 100, 78)), 40, 26, -.2);
  bone('valise', 'case', V(-354, -40, 0)); const B = V(-404, -30, 6); luggage(B, [46, 84, 62], 'blue'); flat('label', B.clone().add(V(0, -4, 62)), 48, 40, -.16); flat('stamp', B.clone().add(V(0, -8, 64)), 34, 8, -.16);
  add('strap', tube([V(-448, -62, 6), V(-464, -48, 6), V(-464, -12, 6), V(-448, 2, 6)], 6.5, { seg: 34, sides: 18 }));
  bone('shell'); for (const y of [44, -124]) add('strap', tube([V(-352, y, 74), V(-250, y + 6, 92), V(-150, y * .8, 104), V(-40, y * .7, 104), V(70, y * .6, 78)], 7, { seg: 80, sides: 16, tile: 60 }));
  bone('hatbox', 'shell', V(-88, 86, 0)); const drum = (x, y, r, h, mat, lid) => { const o = { at: V(x, y, 0), nu: 90, tile: 90 }; add(mat, spun([[0, 0], [r, 0], [r + 2, 3], [r + 2, h], [0, h]], { ...o, nv: 30, shade: u => .75 + .4 * step(-.2, .2, sin(u * 2 * PI * 9)) })); add(lid, spun([[0, h - 5], [r + 6, h - 5], [r + 7, h - 2], [r + 7, h + 12], [r + 4, h + 16], [0, h + 18]], { ...o, nv: 36 })); };
  drum(-88, 84, 74, 58, 'box', 'tie'); add('linen', tube([V(-88, 84, 80), V(-88, 158, 84)], 6, { seg: 4, sides: 14 }));
  bone('hatbox2', 'hatbox', V(-96, 158, 0)); drum(-98, 158, 50, 34, 'linen', 'blue'); for (const s of [-1, 1]) add('tie', tube([V(-98, 208, 0), V(-98 + s * 34, 230, 10), V(-98 + s * 38, 212, 22), V(-98, 208, 8)], 5, { seg: 24, sides: 14 }));

  /* ---------- his neck, in a tweed coat, with a collar and a bow ---------- */
  bone('neck', 'foot', V(150, 90, 0)); add('tweed', tube([V(168, 30, 0), V(150, 92, 4), V(112, 142, 10), V(76, 172, 14)], turned([[0, 60], [.3, 66], [.7, 56], [1, 47]]), { seg: 60, sides: 72, round: .3, tile: 100 }));
  for (const [x, y, z] of [[128, 86, 66], [106, 116, 66]]) add('brass', button(V(x, y, z), V(-.2, 0, 1), 8)); add('tweed', tube([V(160, 120, 58), V(118, 152, 62), V(92, 176, 46)], turned([[0, 5], [.5, 15], [1, 6]]), { seg: 24, sides: 20, tile: 60 }));
  bone('head', 'neck', V(74, 176, 14)); for (const s of [-1, 1]) add('linen', patch(18, 14, (u, v, o) => V(66 + s * (4 + u * 38), 152 + u * 17 + v * 26 * (1 - u * .5), 62 + o - u * 20), 4)); for (const s of [-1, 1]) add('tie', tube([V(64, 154, 68), V(64 + s * 20, 156, 72), V(64 + s * 38, 156 + s * 5, 62)], turned([[0, 5], [.7, 16], [1, 13]]), { seg: 18, sides: 22, round: .4, tile: 60 })); add('tie', ball(V(64, 154, 71), 9, { nu: 24, nv: 16 }));

  /* ---------- his face ---------- */
  add('skin', solid(76, 54, (v, a) => { const q = sin(v * PI) || 1e-4, d = V(sin(a) * q, -cos(v * PI), cos(a) * q); return V(52, 212, 18).add(V(d.x * (62 + 8 * step(.2, -.6, d.y)), d.y * 52, d.z * 58 * (1 + .1 * step(.2, -.4, d.y)))); }, { tile: 130 }));
  add('skin', ball(V(48, 206, 78), [15, 12, 12], { nu: 28, nv: 20, tile: 60, shade: 1.15 })); add('lash', tube([V(28, 172, 66), V(48, 168, 72), V(68, 172, 66)], 3, { seg: 16, sides: 12 }));
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R'; bone(`tache${k}`, 'head', V(48 + s * 4, 194, 80));       // the pride of his face
    add('hair', tube([V(48 + s * 2, 193, 80), V(48 + s * 24, 186, 82), V(48 + s * 50, 178, 70), V(48 + s * 74, 190, 56), V(48 + s * 76, 208, 50)], turned([[0, 10], [.3, 17], [.6, 12], [1, 1.5]]), { seg: 44, sides: 26, tile: 50 }));
    const base = V(48 + s * 30, 248, 18), top = V(48 + s * 48, 322, 26); bone(`stalk${k}`, 'head', base); add('skin', tube([base.clone().add(V(0, -14, 0)), V(48 + s * 44, 284, 20), top], turned([[0, 18], [.5, 13], [1, 17]]), { seg: 26, sides: 28, tile: 90 }));
    eye(p, k, `stalk${k}`, top.clone().add(V(0, 12, 6)), 29, { lid: 'skin', pupil: .5 });
    bone(`brow${k}`, `stalk${k}`, top.clone().add(V(0, 44, 14))); add('hair', tube([V(48 + s * 24, 362, 40), V(48 + s * 48, 372, 42), V(48 + s * 76, 356, 30)], turned([[0, 3], [.4, 10], [1, 2]]), { seg: 24, sides: 18, tile: 40 }));
  }
  /* ---------- his monocle, and the ribbon it is on: a stick one unit long, stretched to fit ---------- */
  bone('monocle', 'root', V(0, 0, 0)); add('brass', rim(a => V(cos(a) * 36, sin(a) * 36, 0), 4.6, { seg: 90, sides: 16 })); add('glass', ball(V(0, 0, 0), [34, 34, 5], { nu: 48, nv: 16 }));
  bone('ribbon', 'root', V(0, 0, 0)); add('strap', tube([V(0, 0, 0), V(0, 100, 0)], 2.6, { seg: 4, sides: 16, cap: false }));
  return finish();
}
export const states = [], flex = [['shell', 'z', .05, 1.2], ['neck', 'z', .05, .9], ['head', 'z', .08, 1.1], ['stalkL', 'z', .12, 1.7], ['stalkR', 'z', .12, 2], ['tacheL', 'z', .1, 2.3], ['tacheR', 'z', .1, 2.3]];
