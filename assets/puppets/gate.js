// The lift's folding gate, laid across the shaft: black iron uprights, a lattice of brass strap that opens and shuts like scissors,
// a lamp on the post that leads, and a cast pocket in either wall for it to go into. Shut, it is as wide as the shaft.
import { PX, fret, oval, petals, slab, stroke } from './joinery.js';
import { calm } from './spiderling.js';
import { V, PI, UNIT, sin, cos, ball, puppet, reseed, setDetail, solid, tube, turned } from './workshop.js';

export const sheet = { file: 'gate', sets: ['guests', 'gentleman', 'minions', 'silkworm'] };
const part = (m, k) => { m.metalness = k; return m; };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes,
  iron: calm(part(make('guests.iron', { worn: 'guests.ironWorn', bump: 1, roughness: 1, color: '#d8dce4' }), .5), .3, .8),
  brass: part(make('guests.brassOld', { worn: 'gentleman.brass', bump: .7, roughness: .95, color: '#ffe6b4' }), .55),
  enamel: make('guests.crimson', { bump: .2, roughness: .5, color: '#ffc8c0', clearcoat: .8, clearcoatRoughness: .15 }),
  lamp: make('silkworm.amber', { bump: .2, roughness: .4, color: '#ffd89a', glow: 1.4, clearcoat: 1, clearcoatRoughness: .05 }),
  paper: make('gentleman.label', { bump: .5 }), wood: make('guests.spoon', { bump: .6, color: '#ffe0c0' }), cloth: make('guests.bandage', { bump: .6 }), blue: make('minions.knit', { bump: .8 }), dark: eyes.dark,
});

/** Folds across it, how wide each is when it is shut, how long a strap is, and how close the uprights stand when it is folded. */
export const CELLS = 14, WIDE = 20 * .98 / CELLS, STRAP = 1.56, SHUT = .085;
const TALL = 92, POCKET = 132;

/** What the people of each floor have left hanging on it, from the street up. */
const CHARMS = {
  lobby(add) { add('brass', tube([V(0, -10), V(0, -58)], 4, { seg: 1, sides: 6 }), fret(petals(0, -2, 9, 17, 3), 5, 2, { holes: [oval(0, 0, 6, 6, 8)] }), slab(V(8, -52, 0), [8, 3.4, 3], 1), slab(V(7, -42, 0), [6, 3, 3], 1)); add('enamel', fret(oval(-20, -34, 13, 17, 12), 5, 2)); add('paper', fret(oval(-20, -34, 7, 9, 10), 6.5, .5)); },
  linen(add) { add('cloth', fret([[-15, 0], [13, 0], [13, -44], [30, -58], [24, -74], [6, -72], [-14, -50]], 9, 4, { smooth: .4 })); add('blue', slab(V(-1, -9, 6), [15, 5, 5], 2), slab(V(-1, -23, 6), [15, 3, 5], 1.5)); add('wood', slab(V(-3, 6, 8), [4, 13, 4], 1.5), slab(V(4, 6, 8), [3, 12, 4], 1.5)); },
  kitchens(add) { add('iron', tube([V(6, 6), V(-4, 8), V(-6, 0), V(0, -8), V(0, -62)], 3.6, { seg: 10, sides: 6 })); add('brass', solid(12, 6, (v, a) => { const r = 22 * Math.sqrt(Math.max(.001, 1 - (v * 1.02 - 1) ** 2)); return V(-10 + r * sin(a), -62 - 24 * (1 - v), r * .8 * cos(a)); })); },
  ballroom(add) { add('paper', fret([[-34, 2], [-22, 14], [0, 6], [22, 14], [34, 2], [28, -18], [10, -20], [0, -10], [-10, -20], [-28, -18]], 7, 3, { smooth: .4, holes: [oval(-15, -3, 8, 5, 8), oval(15, -3, 8, 5, 8)] })); add('enamel', slab(V(-30, -34, 0), [3, 24, 2], 1, { angle: .1 }), slab(V(30, -40, 0), [3, 30, 2], 1, { angle: -.08 })); add('brass', fret(petals(0, 12, 4, 10, 5), 9, 2)); },
  garden(add) { add('wood', solid(12, 6, (v, a) => { const r = 14 + 9 * v; return V(r * sin(a), -48 + 34 * v, r * cos(a)); })); add('cloth', fret(oval(-1, 0, 17, 14, 10), 6, 3, { smooth: .4 })); for (const s of [-1, 1]) add('brass', tube([V(s * 4, -10), V(s * 14, 8), V(s * 26, 2)], t => 4 * (1 - t) + 1, { seg: 6, sides: 5 })); },
  cellar(add) { add('iron', fret(oval(0, -18, 19, 22, 14), 7, 3, { holes: [oval(0, -18, 11, 14, 12)] })); add('brass', slab(V(0, -50, 0), [25, 20, 9], 4)); add('dark', ball(V(0, -46, 12), 5.5, { nu: 8, nv: 6 }), slab(V(0, -56, 11), [2.4, 7, 2], .8)); },
  nursery(add) { add('paper', fret(Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + i * PI / 5, r = i % 2 ? 13 : 30; return [r * cos(a), -34 + r * sin(a)]; }), 8, 3, { smooth: .3 })); add('dark', ball(V(-7, -33, 9), 2.6, { nu: 6, nv: 5 }), ball(V(7, -33, 9), 2.6, { nu: 6, nv: 5 })); add('blue', tube([V(0, 6), V(0, -10)], 2, { seg: 1, sides: 5 })); },
  loom(add) { add('wood', slab(V(0, -8, 0), [20, 5, 14], 3), slab(V(0, -56, 0), [20, 5, 14], 3)); add('enamel', tube([V(0, -12), V(0, -52)], turned([[0, 11], [.5, 17], [1, 11]]), { seg: 5, sides: 10, cap: false })); },
  roof(add) { add('iron', fret([...oval(0, -26, 26, 28, 14, -.9).slice(0, 12), ...oval(0, -26, 14, 17, 14, -.9).slice(0, 12).reverse()], 8, 3)); add('brass', ball(V(0, 0, 6), 5, { nu: 7, nv: 5 })); },
};
export const HANGS = Object.keys(CHARMS);

export function build(mats, detail = 1) {
  setDetail(detail); reseed(17);
  const { root, bone, add, finish } = puppet('gate', 0, 0, mats), O = V(0, 0, 0);
  // Every other upright is the taller, and has a curl to each side of its head.
  for (let i = 0; i <= CELLS; i++) {
    const tall = i % 2 === 0, lead = i === CELLS, up = tall ? TALL + 10 : TALL - 8; bone(`post${i}`, 'root', O);
    if (lead) continue;
    add('iron', slab(O, [9.5, up, 7], 3.2, { shade: 1.15 }));
    for (const s of [-1, 1]) add('brass', tube([V(0, s * (up - 4)), V(0, s * (up + (tall ? 34 : 18)))], turned(tall ? [[0, 9], [.12, 11], [.22, 6], [.5, 12], [.75, 7], [1, 1]] : [[0, 8], [.2, 10], [.4, 6], [.7, 10], [1, 3]]), { seg: 8, sides: 7, cap: false }));
    if (tall) for (const [s, t] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) add('brass', tube([V(s * 5, t * 58, 9), V(s * 24, t * 64, 9), V(s * 33, t * 82, 9), V(s * 21, t * 91, 9), V(s * 15, t * 80, 9)], k => 4 - 1.6 * k, { seg: 9, sides: 5, cap: false }));
    add('brass', fret(petals(0, 0, tall ? 11 : 8, tall ? 23 : 15, tall ? 8 : 6, 2), 23, 1.5));
    add('iron', ball(V(0, 0, 24), tall ? 7 : 5, { nu: 7, nv: 5 }));
  }
  // The strap is in two rows, and each cross has one in front and one behind.
  for (let i = 0; i < CELLS; i++) for (const row of [0, 1]) for (const lean of [0, 1]) {
    const L = STRAP * PX / 2; bone(`strap${i}${row}${lean}`, 'root', O);
    add('brass', slab(V(0, 0, lean ? 13 : -9), [L, lean ? 8 : 7.5, 3], 2.4, { shade: lean ? 1 : .62, edge: lean ? 1 : .3 }));
    for (const s of [-1, 1]) add('brass', slab(V(s * (L - 3), 0, lean ? 17 : -5), [4.5, 4.5, 3], 2));
  }

  /* ---------- the post that leads: a grip, a crest and the lamp ---------- */
  bone(`post${CELLS}`);
  add('iron', slab(V(0, 0, 4), [9, 112, 13], 3.5)); for (const s of [-1, 1]) add('brass', slab(V(s * 11, 0, 6), [3.4, 116, 10], 2.2));
  for (const s of [-1, 1]) {
    add('brass', tube([V(0, s * 108, 4), V(0, s * 160, 4)], turned([[0, 13], [.14, 16], [.26, 8], [.52, 17], [.76, 9], [1, 1.5]]), { seg: 10, sides: 9, cap: false }));
    add('brass', fret(petals(0, s * 74, 8, 15, 5, 3), 24, 3));
  }
  add('brass', solid(14, 5, (v, a) => { const r = [30, 34, 27][Math.min(2, Math.floor(v * 3))]; return V(r * sin(a), r * cos(a), 12 + 20 * v); }), fret(petals(0, 0, 35, 49, 12, 2), 22, 2));
  add('lamp', solid(14, 7, (v, a) => { const r = 25 * sin(v * PI / 2 + .02); return V(r * sin(a), r * cos(a), 30 + 16 * cos(v * PI / 2)); }));
  for (const s of [-1, 1]) add('brass', tube([V(s * 12, 46, 14), V(s * 27, 54, 16), V(s * 27, 78, 16), V(s * 12, 86, 14)], 5, { seg: 8, sides: 6 }));

  /* ---------- the moth of the house, on the middle post ---------- */
  bone(`post${CELLS / 2}`);
  const wing = s => [[0, 6], [18, 26], [50, 40], [66, 30], [56, 6], [36, -4], [44, -24], [30, -38], [12, -28], [0, -10]].map(([x, y]) => [s * x, y]);
  add('enamel', fret(oval(0, 0, 58, 47, 20), 21, 3)); add('brass', fret(oval(0, 0, 66, 55, 22), 22, 3, { holes: [oval(0, 0, 55, 44, 22)] }));
  for (const s of [-1, 1]) { const w = wing(s).map(([x, y]) => [x * .74, y * .78]); add('brass', fret(s > 0 ? w.reverse() : w, 27, 3, { smooth: .2 }), tube([V(s * 2, 18, 27), V(s * 9, 33, 27), V(s * 19, 34, 27)], 1.8, { seg: 5, sides: 4, cap: false })); }
  add('brass', ball(V(0, 0, 27), [6, 21, 6], { nu: 8, nv: 6 }));

  /* ---------- hung on the grip, floor by floor ---------- */
  for (const [name, hang] of Object.entries(CHARMS)) { bone(`charm.${name}`, `post${CELLS}`, V(0, -128, 26)); hang((mat, ...gs) => { for (const g of gs) g.translate(0, -140, 26); add(mat, ...gs); }); }

  /* ---------- a pocket in either wall, cast, with a fan on it; its mouth is at the face of the stone ---------- */
  for (const s of [-1, 1]) {
    const at = V(0, 0, 0), k = x => s * x; bone(s < 0 ? 'pocketL' : 'pocketR', 'root', at);
    // It is bolted to the lift's rail as well as to the stone, which on the roof is all that holds it.
    for (const y of [-88, 88]) { add('iron', slab(V(k(-46), y, -26), [58, 7, 6], 2.5, { shade: 1.1 })); add('brass', ball(V(k(-94), y, -17), 7, { nu: 7, nv: 5 })); }
    const flip = pts => s > 0 ? pts : pts.map(([x, y]) => [-x, y]).reverse();
    add('iron', fret(flip([[4, -112], [30, -132], [POCKET - 24, -132], [POCKET, -108], [POCKET, 108], [POCKET - 24, 132], [30, 132], [4, 112]]), 34, 6, { edge: .9 }));
    add('brass', slab(V(k(9), 0, 30), [7, 124, 12], 4)); for (const t of [-1, 1]) add('brass', ball(V(k(9), t * 130, 34), 12, { nu: 9, nv: 7 }));
    // a sunrise, like the ones over the doors
    for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * PI * .94, l = i % 2 ? 66 : 82; add('brass', fret(stroke([[k(24 + 14 * cos(a)), 14 * sin(a)], [k(24 + l * cos(a)), l * sin(a)]], 7), 41, 2)); }
    add('brass', fret(flip(oval(24, 0, 17, 17, 16)), 45, 4)); add('enamel', ball(V(k(24), 0, 45), 8, { nu: 8, nv: 6 }));
    for (const y of [-112, 112]) for (const x of [38, 104]) add('brass', ball(V(k(x), y, 34), 5.5, { nu: 7, nv: 5 }));
  }
  finish(); root.scale.setScalar(UNIT / PX); return root;
}
export const states = ['shut'];
export const flex = [];
