// The Bellhop: the counter bell from the front desk, who has been given legs, a jacket and a cap, and is so pleased about it.
// He faces you with his soles at 0. The dome is his head; the hammer that rings him hangs at his left ear.
import { V, PI, sin, cos, abs, step, mix, reseed, tube, turned, ball, puppet, setDetail } from './workshop.js';
import { FACES, aglow, button, cord, eye, hoop, lit, patch, spun } from './features.js';

export const sheet = { sets: ['guests', 'silkworm', 'gentleman'] };
export const surfacesFor = ({ make }) => ({
  ...FACES, brass: make('gentleman.brass', { bump: .5, roughness: .85, color: lit(2.5, 1.95, 1.05) }), hot: aglow(make('gentleman.brass', { bump: .5, roughness: .9, color: lit(2.6, .7, .3) }), '#ff2408', .85),
  trim: make('guests.brassOld', { bump: .4, color: lit(2.7, 2, .9) }), cloth: make('guests.crimson', { bump: .9, color: lit(2.5, 2.3, 2.3) }), glove: make('gentleman.linen', { bump: .5, color: lit(1.1, 1.05, .98) }),
  patent: make('guests.patent', { roughness: .6, color: lit(1.8, 1.7, 1.7) }), blush: make('silkworm.blush', { bump: .3, color: lit(1.25, .72, .55) }), cord: make('guests.crimson', { bump: .6, color: lit(2.2, 1.6, 1.4) }), limb: make('gentleman.hat', { bump: .4, color: lit(2.4, 2.2, 2.6) }),
});

/** The dome, from the lip up. */
const DOME = [[93, 112], [99, 113], [100, 117], [97, 121], [92, 128], [88, 142], [80, 166], [64, 188], [40, 202], [14, 207], [0, 207]];
/** How far out the dome is at a height. */
const wide = y => { for (let i = 3; i < DOME.length; i++) if (y < DOME[i][1]) { const [r0, y0] = DOME[i - 1], [r1, y1] = DOME[i]; return mix(r0, r1, (y - y0) / (y1 - y0)); } return 0; };
const on = (a, y, out = 0) => V(sin(a) * (wide(y) + out), y, cos(a) * (wide(y) + out));

export function build(mats, detail = 1) {
  setDetail(detail); reseed(12);
  const p = puppet('bellhop', 0, 0, mats), { add, bone, finish } = p;

  /* ---------- a short stout jacket: two rows of buttons, and piping ---------- */
  bone('body', 'root', V(0, 62, 0)); bone('jacket', 'body', V(0, 62, 0));
  add('cloth', spun([[0, 48], [30, 48], [44, 54], [51, 68], [52, 86], [46, 102], [30, 112], [0, 112]], { deep: .86, nv: 60, tile: 90 }));
  add('trim', hoop(56, 46, 2.4, 2.6, { deep: .86, tile: 40 }), tube([V(0, 56, 42), V(0, 80, 46), V(0, 100, 41)], 1.6, { seg: 14, sides: 12 }));
  for (const s of [-1, 1]) for (const [y, x, z] of [[68, 17, 42], [81, 19, 43], [94, 20, 39]]) add('trim', button(V(s * x, y, z), V(s * .4, .1, 1), 5.4));
  for (const s of [-1, 1]) { add('trim', ball(V(s * 47, 97, 0), [13, 6, 13], { nu: 28, nv: 14 })); for (let i = 0; i < 7; i++) { const a = i / 6 * PI - PI / 2; add('trim', tube([V(s * (47 + cos(a) * 12), 95, sin(a) * 12), V(s * (47 + cos(a) * 14), 86, sin(a) * 14)], 2, { seg: 3, sides: 10, cap: false })); } }

  /* ---------- the bell ---------- */
  bone('bell', 'body', V(0, 108, 0)); const shade = (u, v, q) => mix(.62, 1.12, step(110, 185, q.y)) * (1 - .35 * step(.9, 1, sin(u * 2 * PI) * -1));
  bone('dome', 'bell', V(0, 108, 0)); const dome = o => spun([[0, 122], [84, 118], ...DOME], { nu: 110, nv: 76, tile: 170, shade, ...o }); add('brass', dome(), hoop(124, 95, 2, 2.4, { nu: 120, nv: 16 }));
  bone('hot', 'bell', V(0, 108, 0)); add('hot', dome({ shade: (u, v, q) => mix(1, 1.4, step(120, 190, q.y)) }));

  /* ---------- his face ---------- */
  bone('face', 'bell', V(0, 150, 0));
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R'; eye(p, k, 'face', V(s * 28, 163, 66), 21, { lid: 'brass', look: [s * .06, 0, 1], pupil: .62 });
    bone('face'); add('blush', patch(24, 24, (u, v, o) => { const a = u * 2 * PI, r = v * .15; return on(s * .66 + sin(a) * r, 141 + cos(a) * r * 62, o + 1); }, 2.4));
    bone(`brow${k}`, 'face', V(s * 27, 192, 72)); add('patent', tube([V(s * 13, 190, 76), V(s * 26, 195, 73), V(s * 41, 189, 64)], turned([[0, 2], [.4, 4.6], [1, 1.8]]), { seg: 18, sides: 14 }));
  }
  // a grin that opens downwards: its top edge is its hinge
  bone('mouth', 'face', V(0, 143, 88)); const grin = (u, v, o) => { const t = u * 2 - 1, y = 143 + 5 * t * t - v * 20 * (1 - abs(t) ** 2.4); return on(t * .37, y, o); };
  add('gape', patch(36, 20, (u, v, o) => grin(u, v, o + 1.5), 2.4)); add('tongue', patch(24, 14, (u, v, o) => grin(mix(.27, .73, u), mix(.58, .95, v), o + 3), 2)); add('ivory', patch(30, 10, (u, v, o) => grin(mix(.1, .9, u), mix(.02, .26, v), o + 2.8), 2));
  bone('smile', 'face', V(0, 143, 88)); add('patent', tube(Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return on(t * .42, 143 + 7 * t * t, 2); }), t => 2.6 * sin(PI * mix(.12, .88, t)) ** .6, { seg: 36, sides: 12 }));

  /* ---------- a pillbox cap over one eye, and its strap ---------- */
  bone('cap', 'bell', V(-6, 203, 0)); const tip = g => g.translate(6, -203, 0).rotateZ(.17).translate(-6, 203, 0);
  add('cloth', tip(spun([[0, 197], [38, 197], [41, 200], [42, 226], [40, 230], [36, 231], [0, 230]], { at: V(-6, 0, 0), nv: 50, tile: 90 }))); add('trim', tip(hoop(203, 41, 3.6, 2.6, { at: V(-6, 0, 0) })), tip(hoop(228, 40.5, 1.6, 2, { at: V(-6, 0, 0) })), tip(ball(V(-6, 233, 0), [7, 5, 7], { nu: 24, nv: 14 })), tip(button(V(-6, 215, 42), V(0, 0, 1), 7.5)));

  /* ---------- the hammer that rings him, on a spring at one side ---------- */
  bone('hammer', 'bell', V(84, 114, -22)); add('trim', tube([V(84, 112, -22), V(121, 126, -20), V(128, 160, -14), V(112, 187, -6)], 4, { seg: 34, sides: 14 }), ball(V(106, 187, -4), [15, 11, 11], { nu: 34, nv: 22 }), ball(V(84, 113, -22), 8, { nu: 20, nv: 14 }));

  /* ---------- arms with white gloves ---------- */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', sh = V(s * 48, 95, 0), el = V(s * 84, 82, 6), wr = V(s * 114, 100, 14);
    bone(`arm${k}`, 'body', sh); add('cloth', tube([sh, el], turned([[0, 11], [.5, 10.5], [1, 9.5]]), { seg: 10, sides: 24, round: .9, tile: 70 }));
    bone(`fore${k}`, `arm${k}`, el); add('cloth', tube([el, wr], turned([[0, 9.5], [1, 10.5]]), { seg: 10, sides: 24, round: .7, tile: 70 })); const d = wr.clone().sub(el).normalize(), cuff = wr.clone().addScaledVector(d, -3); add('trim', tube([cuff, cuff.clone().addScaledVector(d, 6)], 12.5, { seg: 4, sides: 26 }));
    bone(`hand${k}`, `fore${k}`, wr); const f = (x, y, z) => wr.clone().add(V(s * x, y, z)); add('glove', ball(f(14, 9, 0), [15, 16, 11], { nu: 34, nv: 24, tile: 80 }), ...[[25, 24, -2, 5.6], [15, 29, 1, 5.8], [31, 13, -2, 5.2]].map(([x, y, z, r]) => tube([f(14, 10, 0), f(x, y, z)], r, { seg: 5, sides: 16, round: 1 })), tube([f(6, 10, 2), f(1, 22, 6)], 5.2, { seg: 5, sides: 16, round: 1 }));
  }
  /* ---------- legs that were made for running: striped trousers, spats and patent shoes ---------- */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', hip = V(s * 21, 56, 0), kn = V(s * 23, 34, 5), an = V(s * 24, 12, 0);
    bone(`leg${k}`, 'body', hip); add('limb', tube([hip, kn], turned([[0, 11], [1, 8.5]]), { seg: 8, sides: 24, round: .8, tile: 60 })); add('trim', tube([hip.clone().add(V(s * 11, 0, 2)), kn.clone().add(V(s * 8.6, 0, 1))], 1.7, { seg: 4, sides: 12 }));
    bone(`shin${k}`, `leg${k}`, kn); add('limb', tube([kn, an], turned([[0, 8.5], [1, 7.5]]), { seg: 8, sides: 24, round: .8, tile: 60 })); add('glove', spun([[0, 10], [11, 10], [12, 13], [9, 24], [0, 24]], { at: V(an.x, 0, 0), nv: 24, nu: 40, tile: 60 }));
    bone(`foot${k}`, `shin${k}`, an); add('patent', ball(V(an.x + s * 3, 8, 12), [12.5, 9.5, 22], { nu: 36, nv: 22, bend: q => { if (q.y < -5) q.y = -5; } }), ball(V(an.x, 8, -4), [10, 8, 9], { nu: 24, nv: 14 }));
  }
  /* ---------- the bell-pull he waits on ---------- */
  bone('pull', 'root', V(0, 110, 0)); const h = V(0, 110, 0); cord('cord', add, h, 4600, 3.4); add('trim', ball(h.clone().add(V(0, -4, 0)), 9, { nu: 24, nv: 16 })); add('cord', spun([[0, -44], [13, -44], [14, -40], [8, -12], [5, -8], [0, -8]], { at: h, nv: 30, nu: 40, round: a => 1 + .09 * cos(a * 9) }));
  const root = finish(); root.userData.bones.hot.visible = false; return root;
}
export const states = [], flex = [['armL', 'z', .3, 3], ['armR', 'z', .3, 3.4], ['legL', 'x', .6, 5], ['legR', 'x', -.6, 5], ['hammer', 'z', .2, 6], ['eyeL', 'y', .4, 1], ['eyeR', 'y', .4, 1]];
