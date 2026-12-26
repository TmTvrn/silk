// The north wind, as the hotel ordered him from the foundry: a copper face in profile, let into the ventilation, with brass curls and cheeks that really fill.
// He looks to image right, which is into the shaft. The game turns him over for the other wall.
import { PX, fret, oval, petals, slab } from './joinery.js';
import { V, PI, UNIT, sin, cos, exp, ball, clamp, puppet, reseed, setDetail, solid, step, tube, turned } from './workshop.js';

export const sheet = { file: 'draught', sets: ['guests', 'gentleman', 'helpers', 'silkworm'] };
const part = (m, k) => { m.metalness = k; return m; };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes,
  // out in the weather he has gone green, all but the parts of him that work
  copper: part(make('helpers.copper', { bump: .8, roughness: .8, color: '#ffd2b8' }), .35), green: part(make('helpers.plate', { worn: 'helpers.copper', bump: .7, roughness: 1, color: '#86d8c4' }), .2), brass: part(make('guests.brassOld', { worn: 'gentleman.brass', color: '#ffe6b4' }), .5),
  iron: part(make('guests.iron', { worn: 'guests.ironWorn', bump: 1, color: '#d8dce4' }), .5), rag: make('guests.bandage', { bump: .6, color: '#e8ecff' }), glass: eyes.glass,
});
export const RAGS = 3, LINKS = 7;

export function build(mats, detail = 1) {
  setDetail(detail); reseed(83);
  const { root, bone, add, finish } = puppet('draught', 0, 0, mats), O = V(0, 0, 0);

  /* ---------- the hole they put him in: an iron grille with a round top, louvres, and the glass gone out of it ---------- */
  bone('vent', 'root', O);
  const arch = (w, h, y0) => [[-w, y0], [w, y0], ...Array.from({ length: 9 }, (_, i) => { const a = i / 8 * PI; return [w * cos(a), h + w * sin(a)]; })];
  add('iron', fret(arch(92, 78, -168).map(([x, y]) => [x - 74, y]), 12, 4, { holes: [arch(72, 78, -148).map(([x, y]) => [x - 74, y]).reverse()] }));
  add('dark', slab(V(-74, -10, -30), [80, 150, 3], 1));
  for (let i = 0; i < 7; i++) add('iron', slab(V(-74, -130 + i * 38, -12), [74, 7, 9], 4, { shade: .8 }));
  for (const [x, y] of [[-152, -156], [4, -156], [-152, 60], [4, 60]]) add('brass', ball(V(x, y, 14), 7, { nu: 8, nv: 6 }));
  add('brass', fret(petals(-74, 158, 10, 24, 8, 2), 18, 2));

  /* ---------- the head: a skull, a brow like a shelf, a nose that goes first ---------- */
  bone('head', 'root', V(-40, 0, 0));
  add('green', solid(34, 24, (v, a) => {
    const q = sin(v * PI) || 1e-4, d = V(sin(a) * q, -cos(v * PI), cos(a) * q), face = clamp(d.x);
    // a chin, a hollow for the eye, and the brow over it
    const r = 92 + 15 * exp(-(((d.y - .42) / .14) ** 2)) * face - 13 * exp(-(((d.y - .16) / .17) ** 2)) * step(.35, .8, d.x) + 17 * exp(-(((d.y + .78) / .2) ** 2)) * step(.05, .6, d.x) - 10 * step(0, -1, d.x);
    return V(-36 + d.x * r * .93, 14 + d.y * r * 1.08, d.z * r * .8);
  }, { tile: 260, shade: (u, v, p) => .75 + .35 * step(-40, 70, p.y) }));
  add('copper', solid(16, 12, (v, a) => { const k = v, r = 8 + 17 * sin(PI * k ** 1.5); return V(38 + 48 * k ** .8 + .45 * r * sin(a), 60 - 52 * k + r * .75 * sin(a), 12 + r * .9 * cos(a)); }), ball(V(76, 4, 22), [15, 12, 13], { nu: 12, nv: 8 }));
  // an ear, for hearing whether anybody is in the air
  add('green', solid(14, 8, (v, a) => { const r = 24 * sin(v * PI) ** .6; return V(-62 + r * .7 * sin(a), 18 + 30 * (v - .5) * 1.7, 72 + r * .4 * cos(a)); }));
  bone('brow', 'head', V(30, 62, 40)); add('brass', tube([V(-10, 72, 66), V(22, 84, 60), V(48, 74, 42), V(66, 80, 24)], turned([[0, 6], [.3, 17], [.7, 14], [1, 2]]), { seg: 40, sides: 8 }));
  bone('eye', 'head', V(36, 34, 46)); add('glass', ball(V(36, 34, 46), 24, { nu: 16, nv: 12 }));
  bone('pupil', 'eye', V(36, 34, 46)); add('pupil', ball(V(45, 34, 65), [11.5, 12, 6], { nu: 10, nv: 8 }));
  bone('lid', 'head', V(36, 40, 46)); add('green', solid(16, 8, (v, a) => { const q = sin(v * PI / 2), d = V(sin(a) * q, cos(v * PI / 2), cos(a) * q); return V(36 + d.x * 27, 39 + d.y * 23, 46 + d.z * 27); }));

  /* ---------- the business end: a cheek, and lips round a dark hole ---------- */
  bone('cheek', 'head', V(20, -30, 46)); add('copper', ball(V(24, -28, 42), [38, 34, 34], { nu: 20, nv: 14, shade: 1.15 }));
  bone('lips', 'head', V(66, -36, 16));
  add('copper', solid(18, 10, (v, a) => { const r = [16, 27, 30, 27, 21, 24, 27, 22, 14, 9, 7][Math.round(v * 10)]; return V(48 + 48 * v - 8 * step(.8, 1, v), -36 + r * sin(a), 16 + r * .9 * cos(a)); }));
  add('dark', ball(V(89, -36, 16), [4, 12, 12], { nu: 12, nv: 8 }));

  /* ---------- hair and beard: brass, and always blown the wrong way ---------- */
  [[-10, 104, 40, 1.9, 54], [-46, 112, 52, 2.3, 60], [-84, 92, 58, 2.7, 58], [-104, 52, 62, 3.0, 56], [-108, 8, 60, 3.3, 52], [-96, -36, 54, 3.6, 50], [16, 100, 26, 1.5, 40]].forEach(([x, y, z, a, l], i) => {
    bone(`curl${i}`, 'head', V(x, y, z)); const d = [cos(a), sin(a)], n = [-d[1], d[0]], at = (u, w) => V(x + d[0] * u * l + n[0] * w * l, y + d[1] * u * l + n[1] * w * l, z + 6 * u);
    add('brass', tube([at(-.3, 0), at(.4, -.24), at(1, -.1), at(1.16, .34), at(.86, .56), at(.6, .36), at(.76, .2)], turned([[0, 15], [.3, 14], [.7, 9], [1, 3]]), { seg: 90, sides: 7, cap: false, tile: 200 }));
  });
  [[52, -92, 34, -1.2, 40], [22, -104, 44, -1.6, 46], [-14, -102, 50, -2.0, 48], [-52, -88, 54, -2.5, 48]].forEach(([x, y, z, a, l], i) => {
    bone(`beard${i}`, 'head', V(x, y, z)); const d = [cos(a), sin(a)], n = [d[1], -d[0]], at = (u, w) => V(x + d[0] * u * l + n[0] * w * l, y + d[1] * u * l + n[1] * w * l, z + 4 * u);
    add('brass', tube([at(-.3, 0), at(.5, -.2), at(1.1, 0), at(1.1, .42), at(.76, .4), at(.8, .2)], turned([[0, 14], [.3, 13], [.7, 8], [1, 3]]), { seg: 80, sides: 7, cap: false, tile: 200 }));
  });
  add('brass', fret(oval(-40, 8, 10, 10, 10), 86, 2));

  /* ---------- rags somebody tied to him, to see which way he was blowing ---------- */
  for (let i = 0; i < RAGS; i++) for (let j = 0; j < LINKS; j++) {
    const p = V(j * 34, 0, 0); bone(`rag${i}${j}`, j ? `rag${i}${j - 1}` : 'root', p);
    const w = 8.5 - j * .5; add('rag', slab(V(p.x + 18, 0, 0), [20, w, 2], 1.5, { edge: 0, shade: 1 - .05 * (j % 2) })); if (j === LINKS - 1) add('rag', slab(V(p.x + 38, w * .5, 0), [9, w * .32, 2], 1), slab(V(p.x + 34, -w * .5, 0), [7, w * .3, 2], 1));
  }
  finish(); root.scale.setScalar(UNIT / PX); return root;
}
export const states = ['blowing'];
export const flex = [];
