// The letters of the hotel's sign, from the front for once: tin boxes as tall as six of you, red enamel in the face of them and a glass tube round every stroke.
// The tubes are lit by the game, not by what they are made of. All eight are here, one to a joint, and all but one are put away.
import { PX, fret, slab, stroke } from './joinery.js';
import { STROKES } from './signs.js';
import { V, UNIT, ball, puppet, reseed, rnd, setDetail, tube } from './workshop.js';

export const sheet = { file: 'letter', sets: ['guests', 'gentleman', 'minions'] };
const part = (m, k) => { m.metalness = k; return m; };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes,
  tin: part(make('guests.iron', { worn: 'guests.ironWorn', bump: 1, color: '#d8dce4' }), .5), face: make('guests.crimson', { worn: 'guests.ironWorn', bump: .3, roughness: .55, color: '#8c6864', clearcoat: .6, clearcoatRoughness: .2 }),
  trim: part(make('guests.brassOld', { worn: 'gentleman.brass', color: '#ffe6b4' }), .55), tube: make('minions.egg', { bump: 0, roughness: .15, color: '#4a4a58', clearcoat: 1, clearcoatRoughness: .03 }),
});
/** How wide and tall the strokes stand, in units, and how stout they are. */
export const WIDE = 2.9, TALL = 5.1, STOUT = .62;
export const SIGNS = Object.keys(STROKES);

export function build(mats, detail = 1) {
  setDetail(detail); reseed(67);
  const { root, bone, add, finish } = puppet('letter', 0, 0, mats), O = V(0, 0, 0), at = ([x, y]) => [(x - .5) * WIDE * PX, (y - .5) * TALL * PX];
  bone('sign', 'root', O);
  // the frame it is bolted to: two rails, a brace, and what is left of the cable
  for (const y of [-150, 150]) add('tin', slab(V(0, y, -34), [178, 7, 6], 3));
  add('tin', slab(V(0, 0, -44), [215, 5, 5], 2, { angle: .98 }));
  add('dark', tube([V(-150, 262, -20), V(-92, 214, -16), V(-128, 120, -20), V(-88, 30, -18)], 4, { seg: 14, sides: 5, cap: false }), tube([V(120, -250, -20), V(150, -180, -14), V(110, -120, -20)], 4, { seg: 10, sides: 5, cap: false }));
  for (const [name, strokes] of Object.entries(STROKES)) {
    bone(`sign${name}`, 'sign', O); const w = STOUT * PX;
    setDetail(1); strokes.forEach((s, n) => {
      const P = s.map(at), z = n * 1.5, ring = Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1;
      // every run of a stroke is its own box, and they are lapped at the corners like stovepipe
      for (let i = 0; i < P.length - 1; i++) {
        const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], bend = s.length > 6 ? .1 : .48, e = w * bend, c = V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + i * .4), angle = Math.atan2(u[1], u[0]);
        add('tin', slab(V(c.x, c.y, c.z), [l / 2 + e, w / 2, 26], 6, { angle }));
        add('face', slab(V(c.x, c.y, c.z + 3), [l / 2 + e - 8, w / 2 - 9, 26], 2, { angle, edge: .5, shade: rnd(.85, 1.1) }));
      }
      const run = ring ? P.slice(0, -1) : P;
      add('tube', tube(run.map(([x, y]) => V(x, y, 41 + z)), 7.5, { seg: s.length > 6 ? 30 : Math.max(2, run.length * 4), sides: 6, cap: false, ring, straight: run.length === 2, tile: 90 }));
      for (const [i, [x, y]] of P.entries()) if (s.length < 7 || i % 4 === 0) add('trim', ball(V(x, y, 34 + z), [12, 12, 9], { nu: 8, nv: 6 }));
    });
    setDetail(detail);
    // rivets, and a rim of brass on the first stroke's foot, where a hand would go
    const [fx, fy] = at(strokes[0][0]); add('trim', fret(stroke([[fx - 26, fy - 22], [fx + 26, fy - 22]], 9), 33, 2));
  }
  finish(); root.scale.setScalar(UNIT / PX); return root;
}
export const states = ['dark'];
export const flex = [];
