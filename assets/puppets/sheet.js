// Washing day, across the whole of the shaft: one long sheet of the hotel's, on a line between two pulleys, held by pegs who take it personally.
// The sheet itself is moved about by the game (drape.ts); here is a scrap of it, and everything it hangs by.
import { PX, fret, oval, petals, slab, stroke } from './joinery.js';
import { V, PI, UNIT, sin, cos, ball, puppet, reseed, setDetail, solid, tube } from './workshop.js';

export const sheet = { file: 'sheet', sets: ['guests', 'gentleman', 'silkworm'] };
const part = (m, k) => { m.metalness = k; return m; };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes,
  linen: make('gentleman.linen', { bump: .5, roughness: 1, side: 2, sheen: .3, sheenRoughness: .6, sheenColor: '#cfe0ff' }),
  rope: make('silkworm.cord', { bump: .6, color: '#e8d6b4' }), wood: make('guests.spoon', { bump: .5, color: '#ffd9ac' }), thread: make('guests.crimson', { bump: .8, color: '#ffb8b8' }),
  patch: make('guests.tweed', { bump: .8, color: '#c8d0e8' }), iron: part(make('guests.iron', { worn: 'guests.ironWorn', color: '#d8dce4' }), .5), brass: part(make('guests.brassOld', { worn: 'gentleman.brass', color: '#ffe6b4' }), .55),
});

export const PEGS = 11, ROPES = 20;

export function build(mats, detail = 1) {
  setDetail(detail); reseed(29);
  const { root, bone, add, finish } = puppet('sheet', 0, 0, mats), O = V(0, 0, 0);
  bone('scrap', 'root', O); add('linen', slab(O, [4, 4, 1]));
  // One is painted as if it were worried, and it is right.
  for (let i = 0; i < PEGS; i++) {
    bone(`peg${i}`, 'root', O); const big = 1 + .12 * sin(i * 2.3);
    for (const s of [-1, 1]) add('wood', slab(V(s * 5.5, -17, 22), [4.6, 25, 5], 2));
    add('wood', solid(9, 6, (v, a) => { const r = 14 * big * Math.sqrt(Math.max(.002, 1 - (v * 2 - 1) ** 2)); return V(r * sin(a), 15 + (v * 2 - 1) * 14 * big, 22 + r * cos(a)); }), slab(V(0, 2, 22), [12, 4, 10], 3));
    for (const s of [-1, 1]) add('dark', ball(V(s * 5, 17, 22 + 13.5 * big), [2.4, i % 3 ? 2.4 : 3.6, 1.6], { nu: 6, nv: 5 }));
    add(i % 2 ? 'thread' : 'dark', tube([V(-4, 9, 35), V(0, i % 3 ? 10.5 : 7.5, 36.5), V(4, 9, 35)], 1.2, { seg: 4, sides: 4, cap: false }));
    if (i % 4 === 1) add('thread', fret(petals(0, 30 * big, 3, 9, 4, 3), 30, 3, { smooth: .4 }));
  }
  for (let i = 0; i < ROPES; i++) { bone(`rope${i}`, 'root', O); add('rope', tube([V(-PX / 2, 0, 12), V(PX / 2, 0, 12)], 4.4, { seg: 1, sides: 6, cap: false, tile: 40 })); }

  /* ---------- what is on it: the hotel's letter, worked in red, and where it has been mended ---------- */
  bone('mark', 'root', O);
  add('thread', fret([[-34, -32], [-22, -32], [-22, 6], [0, -20], [22, 6], [22, -32], [34, -32], [34, 32], [22, 32], [0, 4], [-22, 32], [-34, 32]], 5, 3, { smooth: .3 }));
  for (const s of [-1, 1]) add('thread', fret(oval(s * 56, 0, 6, 6, 8), 4, 2, { smooth: .3 }), slab(V(s * 56, 22, 2), [3, 9, 3], 1.5), slab(V(s * 56, -22, 2), [3, 9, 3], 1.5));
  for (const [n, w, h, a] of [['darn0', 30, 24, .16], ['darn1', 22, 28, -.24]]) {
    bone(n, 'root', O); add('patch', slab(V(0, 0, 2), [w, h, 3], 3, { angle: a, edge: 0 }));
    for (let i = 0; i < 12; i++) { const t = i / 12 * 4, e = Math.floor(t), k = (t - e) * 2 - 1, [x, y] = [[k * w, -h], [w, k * h], [-k * w, h], [-w, -k * h]][e], [c, s] = [cos(a), sin(a)]; add('rope', slab(V(x * c - y * s, x * s + y * c, 5), [1.6, 7, 2], 1, { angle: a + (e % 2 ? PI / 2 : 0) + .3 })); }
  }

  /* ---------- a pulley on a bracket at either wall ---------- */
  for (const s of [-1, 1]) {
    bone(s < 0 ? 'hookL' : 'hookR', 'root', O);
    add('iron', slab(V(s * 26, 6, -4), [8, 62, 9], 4), fret(s > 0 ? stroke([[26, 46], [2, 34], [-14, 8]], 9) : stroke([[-26, 46], [-2, 34], [14, 8]], 9), 8, 2));
    for (const y of [-42, 54]) add('brass', ball(V(s * 26, y, 6), 5, { nu: 7, nv: 5 }));
    bone(s < 0 ? 'wheelL' : 'wheelR', s < 0 ? 'hookL' : 'hookR', V(-s * 10, 0, 8));
    add('brass', solid(16, 6, (v, a) => { const r = 27 - 6 * sin(v * PI); return V(-s * 10 + r * sin(a), r * cos(a), 4 + 12 * v); }), fret(petals(-s * 10, 0, 8, 21, 5, 4), 22, 2)); add('iron', ball(V(-s * 10, 0, 22), 5, { nu: 7, nv: 5 }));
  }
  finish(); root.scale.setScalar(UNIT / PX); return root;
}
export const states = ['hung'];
export const flex = [];
