// A row of cradles in the Nursery: wicker, on bentwood rockers, each on a cord of its own, and somebody asleep in every one of them but one.
// 100 px to a unit, a cradle every 250. Each is built about 0 on the bone c0 … c7.
import { V, PI, sin, cos, sqrt, max, mix, step, reseed, shell, tube, turned, ball, puppet, setDetail } from './workshop.js';
import { bead } from './silkworm.js';
import { FACES, lit, patch, spun } from './features.js';

export const MANY = 8;
export const sheet = { sets: ['silkworm', 'minions', 'gentleman', 'grub'] };
export const surfacesFor = ({ make }) => ({
  ...FACES, bead, wicker: make('grub.tassel', { bump: 1.6, color: lit(1.75, 1.45, 1.05) }), wood: make('grub.mahogany', { bump: .6, color: lit(1.7, 1.4, 1.2) }), linen: make('gentleman.linen', { bump: .5, color: lit(1.1, 1.05, .98) }), cord: make('silkworm.thread', { strand: true, bump: 1, color: lit(1, .92, .84) }),
  dusk: make('silkworm.thread', { strand: true, bump: 1, color: lit(.09, .08, .11) }), quiltA: make('minions.knit', { bump: 1.2, color: lit(1.05, 1.1, 1.3) }), quiltB: make('silkworm.amber', { bump: .8, color: lit(1.1, 1, .8) }), quiltC: make('silkworm.blush', { bump: .8, color: lit(1.15, .9, .85) }),
  skinA: make('silkworm.felt', { bump: .8, color: lit(.95, .86, .72) }), skinB: make('silkworm.feltOld', { bump: .8, color: lit(.95, .76, 1) }), blush: make('silkworm.blush', { bump: .3, color: lit(1.2, .75, .7) }),
});
/** A small dark bead of a thing, from the front. Eight sleepers at full price would cost more than the Weaver. */
const dot = (p, w, h) => patch(14, 8, (u, v, o) => V(p.x + sin(u * 2 * PI) * v * w, p.y + cos(u * 2 * PI) * v * h, p.z + 4 * (1 - v * v) + o), 1);
const RX = 104, RZ = 66;

export function build(mats, detail = 1) {
  setDetail(detail); reseed(9);
  const { add, bone, finish } = puppet('cradles', 0, 0, mats), oval = (x, y, z, r) => tube(Array.from({ length: 20 }, (_, i) => { const a = i / 20 * 2 * PI; return V(sin(a) * x, y, cos(a) * z); }), r, { ring: true, seg: 70, sides: 14, tile: 40 });
  for (let i = 0; i < MANY; i++) {
    const c = `c${i}`, quilt = ['quiltA', 'quiltC', 'quiltB'][i % 3], skin = i % 2 ? 'skinB' : 'skinA';
    bone(c, 'root', V(0, 0, 0));
    // the basket: the weave is in the light and dark of it
    add('wicker', spun([[0, -58], [70, -58], [92, -38], [101, -6], [RX, 12], [97, 12], [90, -20], [0, -30]], { nu: 88, nv: 40, deep: RZ / RX, tile: 70, shade: (u, v) => v > .66 ? .45 : mix(.72, 1.15, .5 + .5 * sin(u * 2 * PI * 11) * sin(v * 26)) })); add('wicker', oval(RX - 1, 12, RZ - 1, 8), oval(76, -56, 48, 6));
    for (const z of [40, -40]) add('wood', tube([V(-112, -52, z), V(-60, -78, z), V(0, -87, z), V(60, -78, z), V(112, -52, z)], turned([[0, 9], [.1, 6], [.9, 6], [1, 9]]), { seg: 40, sides: 18, tile: 80 }));
    // half a hood, behind the head, with a frill to it
    const hood = (u, v) => { const a = u * PI, x = mix(100, -2, v), h = sqrt(max(0, 1 - ((x + 4) / 106) ** 2)); return V(x, 12 + sin(a) * 88 * h ** .8, -cos(a) * RZ * h * .5 - RZ * .5 * h); };
    add('wicker', shell(34, 26, hood, 6, { tile: 70, shade: (u, v) => mix(.8, 1.15, .5 + .5 * sin(u * 34) * sin(v * 22)) })); add('linen', tube(Array.from({ length: 16 }, (_, j) => { const q = hood(j / 15, 1); return q.add(V(-3 * cos(j * PI), 2 * sin(j * PI / 2), 0)); }), 8, { seg: 50, sides: 14, tile: 40 }));
    // a quilt that has got over the side
    add(quilt, ball(V(-42, 10, 0), [58, 24, 54], { nu: 50, nv: 26, tile: 56 }), patch(26, 22, (u, v, o) => { const a = mix(-1.05, .25, u), k = step(0, .3, v), y = mix(24, -34 - 8 * sin(u * 11), v); return V(sin(a) * (RX + 3 + o) * (1 - .1 * step(.3, 1, v)), y, cos(a) * (RZ + 6 + o + 4 * sin(u * 16)) * mix(.8, 1, k)); }, 4, { tile: 56 }));
    /* ---------- who is in it ---------- */
    const h = V(30, 44, 26), b = `b${i}`; bone(b, c, V(26, 18, 10)); add(skin, ball(h, [33, 30, 28], { nu: 48, nv: 34, tile: 90 })); add('quiltA linen quiltC'.split(' ')[i % 3], spun([[0, 62], [27, 62], [30, 56], [31, 64], [24, 76], [10, 86], [0, 88]], { at: V(h.x + 2, 0, h.z - 4), nu: 50, nv: 40, tile: 46 }), ball(V(h.x + 4, 93, h.z - 4), [8, 13, 8], { nu: 14, nv: 10, tile: 40 }));
    for (const s of [-1, 1]) {
      const q = V(h.x + s * 12.5, h.y + 1, h.z + 23); bone(`eye${i}${s < 0 ? 'L' : 'R'}`, b, q); add('bead', dot(V(q.x, q.y, q.z + 6), 7.5, 8.5)); bone(`shut${i}${s < 0 ? 'L' : 'R'}`, b, q); add('lash', tube([-1, 0, 1].map(t => V(q.x + t * 9, q.y - 4 * (1 - t * t), q.z + 11 - 4 * t * t)), 1.9, { seg: 10, sides: 12 }));
      bone(b); add('blush', patch(12, 6, (u, v, o) => V(h.x + s * 21 + sin(u * 2 * PI) * v * 7, h.y - 9 + cos(u * 2 * PI) * v * 5, h.z + 21 - s * sin(u * 2 * PI) * v * 4 + o), 1));
    }
    add('gape', dot(V(h.x, h.y - 13, h.z + 25), 4.5, 4));
    /* ---------- how it hangs ---------- */
    bone(`cord${i}`, c, V(0, 170, 0)); for (const s of [-1, 1]) add('cord', tube([V(s * RX, 14, 0), V(0, 170, -30)], 2.6, { seg: 5, sides: 14, cap: false, tile: 16 })); 
    // from there up it is nearly the colour of the dark: eight pale cords would be taken for silk
    add('dusk', tube([V(0, 170, -30), V(0, 4700, -30)], 2.4, { seg: 4, sides: 14, cap: false, tile: 16 })); add(quilt, tube([V(0, 172, -26), V(-22, 186, -22), V(-24, 164, -18), V(0, 172, -20), V(24, 164, -18), V(22, 186, -22), V(0, 172, -26)], 4.5, { seg: 30, sides: 12 }));
  }
  return finish();
}
export const states = [], flex = [];
