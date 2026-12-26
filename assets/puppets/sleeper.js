// A sleeper of the Nursery: one of the little ones in a sock of a cap, with four eyes to open and six feet to do it in. It sleeps in a knotted handkerchief on a thread.
// Its middle is at 0 and it faces you.
import { V, PI, sin, cos, mix, step, reseed, shell, tube, turned, ball, puppet, setDetail } from './workshop.js';
import { FACES, cord, eye, hoop, lit, patch, spun } from './features.js';

export const sheet = { sets: ['silkworm', 'minions', 'gentleman', 'grub'] };
export const surfacesFor = ({ make }) => ({
  ...FACES, felt: make('silkworm.feltOld', { bump: .9, color: lit(.85, .6, .82) }), fluff: make('silkworm.floss', { bump: 1, color: lit(1.1, 1.05, 1) }), suit: make('grub.cloth', { bump: .8, color: lit(.95, .82, .62) }),
  knit: make('minions.knit', { bump: 1.2, color: lit(.75, .85, 1.2) }), pale: make('minions.knit', { bump: 1.2, color: lit(1.6, 1.15, .8) }), blush: make('silkworm.blush', { bump: .4, color: lit(1.2, .75, .7) }), hankie: make('gentleman.linen', { bump: .5, color: lit(.72, .8, .95) }), hem: make('gentleman.linen', { bump: .5, color: lit(1.1, 1.06, .98) }), cord: make('silkworm.thread', { strand: true, bump: 1, color: lit(1.1, 1, .9) }),
});
/** Name, where, how large: the great pair, and the small pair outside and above. */
const EYES = [['A', -22, 2, 49, 17], ['B', 22, 2, 49, 17], ['C', -43, 25, 33, 9], ['D', 43, 25, 33, 9]];

export function build(mats, detail = 1) {
  setDetail(detail); reseed(5);
  const p = puppet('sleeper', 0, 0, mats), { add, bone, finish } = p;
  bone('body', 'root', V(0, -30, 0)); add('suit', ball(V(0, -44, 0), [47, 40, 40], { nu: 60, nv: 40, tile: 70 })); for (const y of [-34, -50]) add('knit', ball(V(0, y, 40 - (y < -40 ? 1 : 0)), [5, 5, 3.5], { nu: 18, nv: 12 }));

  bone('head', 'body', V(0, -14, 0)); add('felt', ball(V(0, 6, 0), [66, 55, 54], { nu: 76, nv: 54, tile: 120, shade: (u, v) => mix(.75, 1.08, step(.1, .7, v)) }));
  for (const s of [-1, 1]) add('blush', patch(22, 10, (u, v, o) => { const a = u * 2 * PI, x = s * 42 + sin(a) * v * 11, y = -14 + cos(a) * v * 8; return V(x, y, 54 * Math.sqrt(Math.max(0, 1 - (x / 66) ** 2 - ((y - 6) / 55) ** 2)) + o + 1); }, 1));
  for (const [k, x, y, z, r] of EYES) {
    eye(p, k, 'head', V(x, y, z), r, { lid: 'felt', tile: 60, look: [x * .006, 0, 1], pupil: .66 });
    // shut, it is only a line
    bone(`lash${k}`, 'head', V(x, y, z)); add('lash', tube([-1, -.5, 0, .5, 1].map(t => V(x + t * r * 1.05, y - r * .38 * (1 - t * t), z + r * (1.2 - .5 * t * t))), t => 3 * sin(PI * mix(.15, .85, t)), { seg: 18, sides: 12 }));
  }
  for (const [k, s] of [['L', -1], ['R', 1]]) { bone(`brow${k}`, 'head', V(s * 22, 28, 56)); add('lash', tube([V(s * 7, 25, 59), V(s * 22, 28, 57), V(s * 39, 27, 48)], turned([[0, 4.6], [1, 2]]), { seg: 14, sides: 14 })); }
  bone('mouth', 'head', V(0, -20, 53)); add('gape', ball(V(0, -21, 49), [8, 7, 5], { nu: 26, nv: 16 }));

  /* ---------- a nightcap that was somebody's sock ---------- */
  bone('cap', 'head', V(0, 40, 0)); add('pale', hoop(38, 53, 9, 6, { nu: 80, nv: 22, deep: .84, tile: 50 })); add('knit', spun([[0, 40], [52, 40], [50, 58], [40, 76], [32, 88], [0, 90]], { nu: 70, nv: 44, deep: .84, tile: 60 }));
  bone('cap1', 'cap', V(0, 80, 0)); add('pale', tube([V(0, 74, 0), V(16, 104, 0), V(40, 116, 2)], turned([[0, 35], [.5, 28], [1, 21]]), { seg: 22, sides: 48, tile: 60, cap: false }));
  bone('cap2', 'cap1', V(40, 116, 2)); add('knit', tube([V(33, 113, 2), V(60, 112, 6), V(78, 88, 12)], turned([[0, 22], [.6, 16], [1, 9]]), { seg: 22, sides: 40, tile: 60 }));
  bone('pom', 'cap2', V(80, 84, 12)); add('fluff', ball(V(83, 74, 13), 17, { nu: 40, nv: 28, tile: 46, bend: q => q.multiplyScalar(1 + .12 * sin(q.x * .9) * sin(q.y * .8)) }));

  /* ---------- six feet in odd socks; the first two are as good as hands ---------- */
  for (const [k, s] of [['L', -1], ['R', 1]]) [[40, -26, 20, 74, -14, 40], [42, -48, 14, 80, -58, 26], [26, -68, 12, 44, -98, 20]].forEach(([x, y, z, fx, fy, fz], i) => {
    const a = V(s * x, y, z), b = V(s * fx, fy, fz), m = a.clone().lerp(b, .55).add(V(0, 6, 4)); bone(`leg${i}${k}`, 'body', a); add('suit', tube([a, m], turned([[0, 11], [1, 9]]), { seg: 8, sides: 26, round: .8, tile: 60 }));
    bone(`foot${i}${k}`, `leg${i}${k}`, m); add((i + (s > 0)) % 2 ? 'knit' : 'pale', tube([m, b], turned([[0, 9], [.6, 11], [1, 13]]), { seg: 10, sides: 28, round: .9, tile: 46 }));
  });

  /* ---------- the handkerchief ---------- */
  bone('sling', 'root', V(0, 150, 0));
  add('hankie', shell(60, 30, (u, v) => { const t = u * 2 - 1, w = v * 2 - 1, sag = 1 - t * t; return V(t * 92, 34 - 116 * sag + 26 * w * w * sag + 3 * sin(t * 14 + w * 3), w * 58 * (.25 + .75 * sag ** .6)); }, 5, { tile: 90 }));
  for (const w of [1, -1]) add('hem', tube(Array.from({ length: 24 }, (_, i) => { const t = i / 23 * 2 - 1, sag = 1 - t * t; return V(t * 92, 34 - 116 * sag + 26 * sag + 3 * sin(t * 14 + w * 3), w * 58 * (.25 + .75 * sag ** .6)); }), 3.6, { seg: 60, sides: 12 }));
  for (const s of [-1, 1]) { add('hankie', ball(V(s * 94, 38, 0), [9, 12, 11], { nu: 24, nv: 16 }), tube([V(s * 94, 40, 0), V(s * 108, 56, 6), V(s * 116, 46, 8)], turned([[0, 6], [1, 13]]), { seg: 12, sides: 20 })); add('cord', tube([V(s * 92, 38, 0), V(0, 150, -20)], 2.6, { seg: 6, sides: 16, cap: false, tile: 16 })); }
  add('cord', ball(V(0, 150, -20), 7, { nu: 22, nv: 14 })); cord('cord', add, V(0, 150, -20), 4600, 2.6, { tile: 16 });
  return finish();
}
export const states = [], flex = [['cap1', 'z', .1, 1.4], ['cap2', 'z', .14, 1.7], ['pom', 'z', .2, 2], ['head', 'z', .05, 1]];
