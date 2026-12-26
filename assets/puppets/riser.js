// An early riser: one of those you let out, going up to the light in her nightgown, with a scarf on because it is cold at that hour, and a candle.
// She is the far moth of moth.js, dressed. Measured as that is: 0 is the middle of her chest, and the pixels are those of its sheet.
import * as THREE from 'three';
import * as moth from './moth.js';
import { V, PI, sin, cos, mix, step, reseed, tube, turned, ball, puppet, setDetail } from './workshop.js';
import { FACES, aglow, hoop, lit, spun } from './features.js';

export const sheet = { sets: [...moth.sheet.sets, 'gentleman', 'guests'] };
export const surfacesFor = paints => {
  const { make } = paints, own = moth.surfacesFor(paints); for (const k of ['foreFront', 'hindFront']) { own[k].side = THREE.DoubleSide; aglow(own[k], '#33170a', 1); own[k].color.setRGB(.74, .66, .56); }
  return {
    ...own, ...FACES, gown: aglow(make('gentleman.linen', { bump: .5, color: lit(.5, .5, .74), side: THREE.DoubleSide }), '#6070ff', .03), lace: aglow(make('guests.gauze', { bump: .6, color: lit(1.1, .95, .78) }), '#ffb060', .05), ribbon: make('silkworm.blush', { bump: .4, color: lit(1.3, .7, .6) }),
    knit: make('minions.knit', { bump: 1.2, color: lit(1.5, .75, .5) }), blush: make('silkworm.blush', { bump: .3, color: lit(1.2, .75, .62) }), slipper: make('silkworm.blush', { bump: .8, color: lit(1.1, .55, .5) }), brass: make('gentleman.brass', { bump: .4, color: lit(2.2, 1.7, .9) }), wax: aglow(make('gentleman.label', { bump: .2, color: lit(1.1, 1, .85) }), '#ff9a40', .5),
  };
};

export function build(mats, detail = 1) {
  const inner = moth.build(mats, detail, 'far'), wings = [];
  inner.updateMatrixWorld(true); const at = V(0, 0, 0), B = inner.userData.bones;
  // her wings are bent by two joints each there; here they only swing, so they may as well be solid
  for (const m of [...inner.children]) if (m.isSkinnedMesh) { const id = m.name.split('.')[0], g = m.geometry.clone(); g.morphAttributes = {}; g.morphTargetsRelative = false; g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); B[id].getWorldPosition(at); g.translate(-at.x, -at.y, -at.z); wings.push([id, new THREE.Mesh(g, m.material)]); m.removeFromParent(); }
  for (const [id, m] of wings) { m.name = `${id}.${m.material.name}`; B[id].add(m); }
  for (const n of ['tail0', 'leg1L', 'leg1R', 'leg2L', 'leg2R', 'leg0L', 'leg0R']) B[n].removeFromParent();      // nobody sees them under the gown

  setDetail(detail); reseed(8);
  const { root, add, bone, finish } = puppet('riser', 0, 0, mats);
  /* ---------- the gown, in three flounces, each hung from the one above ---------- */
  const flounce = (name, parent, y0, y1, r0, r1, n) => {
    bone(name, parent, V(0, y0, -6)); const fold = a => 1 + .075 * cos(a * n) + .03 * cos(a * (n * 2 + 1)), o = { at: V(0, 0, -6), nu: 280, nv: 34, tile: 130 };
    add('gown', spun([[r1 * .8, y1 + 10], [r1, y1], [mix(r0, r1, .72), mix(y0, y1, .6)], [r0, y0], [r0 * .55, y0 + 14], [0, y0 + 16]], { ...o, round: (a, v) => mix(1, fold(a), step(.8, .1, v)), shade: (u, v) => mix(.78, 1.06, .5 + .5 * cos(u * 2 * PI * n)) * mix(1, .85, step(.7, 1, v)) }));
    add('lace', hoop(y1 - 7, r1, 11, 3, { ...o, nv: 16, round: fold, tile: 60 })); add('ribbon', hoop(y1 + 7, r1 * .985, 3.2, 3, { ...o, nv: 12, round: fold }));
  };
  bone('dress', 'root', V(0, 60, 0)); flounce('gown0', 'dress', 40, -70, 78, 104, 7); flounce('gown1', 'gown0', -58, -190, 96, 138, 9); flounce('gown2', 'gown1', -176, -316, 128, 176, 11);
  for (const y of [18, -8, -34]) { bone('gown0'); add('ribbon', ball(V(0, y, 78 + (18 - y) * .22), [7, 7, 5], { nu: 22, nv: 14 })); }
  for (const s of [-1, 1]) { bone(`slipper${s < 0 ? 'L' : 'R'}`, 'gown2', V(s * 44, -300, 10)); add('lace', tube([V(s * 44, -290, 6), V(s * 46, -338, 10)], 13, { seg: 5, sides: 26 })); add('slipper', ball(V(s * 50, -350, 24), [21, 15, 34], { nu: 38, nv: 24 })); add('lace', ball(V(s * 50, -338, 46), 11, { nu: 24, nv: 16 })); }

  /* ---------- sleeves; one hand holds a candle, the other is held out ---------- */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', a = V(s * 62, 22, 36), b = V(s * 122, -26, 74), c = V(s * 142, 18, 104);
    bone(`arm${k}`, 'dress', a); add('gown', tube([a, a.clone().lerp(b, .5).add(V(0, 6, 0)), b], turned([[0, 24], [.5, 34], [1, 30]]), { seg: 18, sides: 40, round: .5, tile: 90 })); add('lace', tube([b, b.clone().lerp(c, .35)], turned([[0, 24], [1, 30]]), { seg: 5, sides: 40, tile: 50 }));
    bone(`fore${k}`, `arm${k}`, b); add('felt', tube([b, c], turned([[0, 13], [.7, 11], [1, 14]]), { seg: 12, sides: 28, round: 1, tile: 60 }));
  }
  bone('candle', 'foreR', V(146, 34, 110)); add('brass', spun([[0, 34], [30, 34], [36, 42], [33, 43], [27, 38], [0, 38]], { at: V(150, 0, 110), nu: 60, nv: 30 }), spun([[0, 38], [12, 38], [13, 56], [0, 56]], { at: V(150, 0, 110), nu: 36, nv: 20 })); add('wax', spun([[0, 54], [9, 54], [9, 104], [6, 108], [0, 107]], { at: V(150, 0, 110), nu: 34, nv: 30 }));

  /* ---------- asleep on her feet, and smiling ---------- */
  bone('face', 'root', V(0, 86, 0));
  for (const s of [-1, 1]) { add('felt', ball(V(s * 35.5, 118, 37), [24, 25, 24], { nu: 40, nv: 28, tile: 90, shade: 1.05 })); add('lash', tube([-1, -.5, 0, .5, 1].map(t => V(s * 37 + t * 21, 112 - 10 * (1 - t * t), 63 - 9 * t * t)), t => 5 * sin(PI * mix(.12, .88, t)), { seg: 18, sides: 12 })); add('blush', ball(V(s * 47, 90, 48), [15, 10, 9], { nu: 26, nv: 16 })); }
  add('lash', tube([V(-17, 92, 76), V(0, 82, 84), V(17, 92, 76)], turned([[0, 2.4], [.5, 4.6], [1, 2.4]]), { seg: 18, sides: 12 }));

  /* ---------- the scarf: twice round, and two ends for the wind ---------- */
  bone('scarf', 'dress', V(0, 60, 0)); for (const [y, r, t] of [[62, 60, 17], [44, 68, 18]]) add('knit', tube(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 2 * PI; return V(sin(a) * r, y - 8 * cos(a) + 3 * sin(a * 2), cos(a) * r * .95 - 4); }), t, { ring: true, seg: 70, sides: 26, tile: 56 }));
  add('knit', ball(V(34, 36, 66), [20, 18, 16], { nu: 34, nv: 22, tile: 50 })); const L = 78; let from = V(36, 30, 68), was = 'scarf';
  for (let i = 0; i < 4; i++) { const n = `end${i}`, to = from.clone().add(V(L * .55, -L * .75, 4)), w = V(0, 0, 1), d = to.clone().sub(from).normalize(), x = d.clone().cross(w); bone(n, was, from); const F = from; add('knit', ball(F.clone().lerp(to, .5), [L * .62, 24, 7], { nu: 40, nv: 18, tile: 56, turn: [0, 0, Math.atan2(d.y, d.x)] })); if (i === 3) for (let j = -2; j <= 2; j++) add('knit', tube([to.clone().addScaledVector(x, j * 8), to.clone().addScaledVector(x, j * 10).addScaledVector(d, 26)], 4, { seg: 4, sides: 12 })); was = n; from = to; }

  finish(); const body = B.body; root.add(body); Object.assign(root.userData.bones, Object.fromEntries(Object.entries(B).filter(([n]) => n !== 'root' && !root.userData.bones[n])));
  root.userData.bones.head.attach(root.userData.bones.face);
  return root;
}
export const states = [], flex = [['wingL', 'y', .5, 4], ['wingR', 'y', -.5, 4], ['hindL', 'y', .4, 4], ['hindR', 'y', -.4, 4], ['gown1', 'z', .06, 2], ['gown2', 'z', .08, 2], ['end0', 'z', .2, 2]];
