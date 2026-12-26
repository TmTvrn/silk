// The great copper kettle of the Kitchens, on its chain. It has a dial for a face, and what the dial says is what is about to happen.
// It hangs with its middle at 0; the spout is at image right.
import { V, PI, sin, cos, step, mix, noise, reseed, tube, turned, ball, rim, puppet, setDetail } from './workshop.js';
import { FACES, aglow, button, hoop, lit, patch, spun } from './features.js';

export const sheet = { sets: ['helpers', 'gentleman', 'guests', 'grub'] };
export const surfacesFor = ({ make }) => ({
  ...FACES, copper: make('helpers.copper', { bump: 1, roughness: .8, color: lit(2.7, 2.0, 1.75) }), hot: aglow(make('helpers.copper', { bump: .8, color: lit(2.6, 1, .6) }), '#ff2a08', .6),
  brass: make('gentleman.brass', { bump: .4, color: lit(2.1, 1.7, .95) }), iron: make('guests.iron', { worn: 'guests.ironWorn', bump: 1, color: lit(2, 1.9, 1.8) }), wood: make('grub.mahogany', { bump: .6, color: lit(1.4, 1.2, 1.1) }),
  dial: aglow(make('gentleman.label', { bump: .2, color: lit(1, .96, .86) }), '#6b5a3c', .25), danger: aglow(make('guests.crimson', { bump: .2, color: lit(3, 1, .8) }), '#ff1c06', .5), soot: make('helpers.cage', { bump: .8, color: lit(1.2, 1.1, 1) }),
});
const BELLY = [[0, -122], [104, -122], [122, -112], [146, -70], [152, -30], [146, 14], [126, 56], [92, 86], [70, 96]];

export function build(mats, detail = 1) {
  setDetail(detail); reseed(17);
  const { add, bone, finish } = puppet('kettle', 0, 0, mats);
  /* ---------- the pot: hammered, seamed, sooty below, and mended once ---------- */
  bone('pot', 'root', V(0, 250, 0)); const hit = (a, v) => 1 - .012 * noise(a * 5.1, v * 34, 2);
  const body = o => spun([...BELLY, [68, 100], [0, 100]], { nu: 130, nv: 100, tile: 200, round: hit, shade: (u, v, q) => mix(.35, 1.1, step(-124, -40, q.y)), ...o });
  bone('cold', 'pot', V(0, 0, 0)); add('copper', body());
  bone('hot', 'pot', V(0, 0, 0)); add('hot', body({ shade: (u, v, q) => mix(1.8, .7, step(-110, 60, q.y)) }));
  bone('pot'); add('soot', hoop(-121, 104, 7, 6, { nu: 90, nv: 18 })); add('brass', hoop(-32, 151, 9, 3.4, { nu: 120, nv: 18, round: hit }), hoop(98, 71, 6, 5, { nu: 90, nv: 18 }));
  for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI + .1; if (cos(a) > -.3) add('brass', button(V(sin(a) * 156, -32, cos(a) * 156), V(sin(a), 0, cos(a)), 6.5, .7)); }
  for (const s of [-1, 1]) add('iron', ball(V(s * 70, -132, 40), [20, 17, 20], { nu: 30, nv: 20 }));

  /* ---------- the spout: a goose's neck, with a whistle in its beak ---------- */
  bone('spout', 'pot', V(120, -40, 0)); add('copper', tube([V(112, -62, 0), V(172, -52, 0), V(196, 8, 0), V(204, 62, 0), V(244, 96, 0)], turned([[0, 46], [.18, 38], [.55, 23], [.86, 18], [1, 21]]), { seg: 90, sides: 60, tile: 130 })); add('brass', tube([V(228, 84, 0), V(262, 108, 0)], turned([[0, 24], [.2, 27], [.8, 27], [1, 22]]), { seg: 18, sides: 40 }));
  bone('whistle', 'spout', V(252, 118, 0)); add('brass', ball(V(262, 110, 0), [17, 14, 20], { nu: 34, nv: 22 }), tube([V(252, 122, 0), V(240, 142, 0), V(252, 154, 0)], 5, { seg: 18, sides: 16 }), ball(V(254, 155, 0), 8, { nu: 20, nv: 14 }));

  /* ---------- the lid ---------- */
  bone('lid', 'pot', V(0, 104, 0)); add('copper', spun([[0, 104], [72, 104], [76, 108], [72, 114], [52, 128], [26, 138], [0, 140]], { nu: 100, nv: 50, tile: 160 })); add('brass', hoop(108, 73, 4, 3.4, { nu: 90, nv: 18 }), spun([[0, 136], [12, 138], [9, 146], [9, 150], [0, 152]], { nu: 40, nv: 30 })); add('wood', ball(V(0, 162, 0), [19, 15, 19], { nu: 40, nv: 26 }));

  /* ---------- the handle, wound with wood where a hand goes, and the chain it hangs on ---------- */
  bone('bail', 'root', V(0, 250, 0)); const arc = s => [V(s * 120, 62, 0), V(s * 142, 120, 0), V(s * 118, 200, 0), V(s * 62, 238, 0), V(0, 250, 0)]; for (const s of [-1, 1]) { add('iron', tube(arc(s), 8.5, { seg: 60, sides: 22, tile: 80 })); add('brass', button(V(s * 122, 58, 10), V(s, 0, .8), 17)); }
  add('wood', tube([V(-70, 235, 0), V(-34, 247, 0), V(0, 250, 0), V(34, 247, 0), V(70, 235, 0)], turned([[0, 13], [.1, 16], [.5, 18], [.9, 16], [1, 13]]), { seg: 44, sides: 36, tile: 90 }));
  bone('chain', 'root', V(0, 250, 0)); add('iron', tube([V(0, 262, 0), V(26, 276, 0), V(22, 312, 0), V(0, 330, 0), V(0, 350, 0)], 8, { seg: 40, sides: 20 }));
  // links for as far as anybody looks, and from there up only the look of them: a tall window sees a long way
  for (let i = 14; i < 118; i++) add('iron', tube([V(0, 344 + i * 40, 0), V(0, 388 + i * 40, 0)], t => (i % 2 ? 5 : 8) + (i % 2 ? 3 : 11) * sin(t * PI), { seg: 2, sides: 5, cap: false, tile: 60 }));
  for (let i = 0; i < 14; i++) { const y = 366 + i * 40, flat = i % 2; add('iron', tube(Array.from({ length: 8 }, (_, j) => { const a = j / 8 * 2 * PI, x = sin(a) * 15; return V(flat ? 0 : x, y + cos(a) * 25, flat ? x : 0); }), 6, { ring: true, seg: 30, sides: 12, tile: 60 })); }

  /* ---------- the dial: from asleep to red ---------- */
  const D = V(-8, 22, 142), n = V(0, .2, 1).normalize(), up = V(0, 1, -.2).normalize(), on = (x, y, o = 0) => D.clone().add(V(x, 0, 0)).addScaledVector(up, y).addScaledVector(n, o);
  bone('dial', 'pot', D); add('brass', rim(a => on(cos(a) * 52, sin(a) * 52, 2), 9, { seg: 100, sides: 22 })); const wedge = (a0, a1, r0, r1, o) => patch(60, 12, (u, v, z) => { const a = mix(a0, a1, u), r = mix(r0, r1, v); return on(cos(a) * r, sin(a) * r, z + o); }, 1);
  add('dial', wedge(0, 2 * PI, .5, 50, 3)); add('danger', wedge(-.5, 1.0, 26, 45, 6)); for (let i = 0; i < 9; i++) { const a = PI * 1.15 - i * PI * 1.3 / 8; add('lash', tube([on(cos(a) * 36, sin(a) * 36, 7), on(cos(a) * 45, sin(a) * 45, 7)], 2.2, { seg: 2, sides: 10, cap: false })); }
  bone('needle', 'dial', on(0, 0, 9)); add('lash', tube([on(-10, 0, 10), on(42, 0, 10)], turned([[0, 5], [1, 1.6]]), { seg: 8, sides: 14 }), ball(on(0, 0, 10), 8, { nu: 20, nv: 14 }));
  const root = finish(); root.userData.bones.hot.visible = false; return root;
}
export const states = [], flex = [['pot', 'z', .04, 1.1], ['lid', 'z', .06, 7], ['needle', 'z', 1.2, .6, 1]];
