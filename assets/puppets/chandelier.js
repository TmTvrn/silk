// The ballroom's chandelier: six arms of cast brass on a turned stem, wax in every cup, cut glass wherever it could be hung, and three lamps that keep the band's time.
// Each arm is hinged at the stem, so that the whole of it shuts upward like an umbrella. Lustres and beads have joints of their own.
import { PX, fret, petals, slab } from './joinery.js';
import { V, PI, UNIT, sin, cos, ball, puppet, reseed, setDetail, solid, tube, turned } from './workshop.js';

export const sheet = { file: 'chandelier', sets: ['guests', 'gentleman', 'silkworm', 'minions'] };
const part = (m, k) => { m.metalness = k; return m; };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes,
  brass: part(make('guests.brassOld', { worn: 'gentleman.brass', bump: .5, roughness: .8, color: '#ffe6b4' }), .6),
  velvet: make('guests.crimson', { bump: 1, sheen: .3, sheenRoughness: .5, sheenColor: '#d0506a', color: '#ffd0d0' }),
  wax: make('minions.egg', { bump: .8, roughness: .6, glow: .35, color: '#ffe9c8' }),
  crystal: make('minions.egg', { bump: 0, roughness: .2, color: '#5f7fb4', glow: .25, clearcoat: 1, clearcoatRoughness: .02, specularIntensity: 1 }),
});
/** How far out each pair of arms goes, in units, and what hangs where along one: how much of the way out. */
export const REACHES = [9.75, 6.9, 4.1], LUSTRES = [.3, .5, .7, .88], BEADS = 6;
export const armName = (i, s) => `arm${i}${s < 0 ? 'L' : 'R'}`;
/** How far below straight an arm goes, `k` of the way along it. */
export const dip = k => -.55 * sin(PI * k ** .8);

/** Cut glass has corners, or it does not sparkle: a drop, its top at `y`, `h` long. */
const cutDrop = (r, h, y = 0, sides = 6) => solid(sides, 4, (v, a) => { const w = [0, .55, 1, .78, .4, .16, .001][Math.min(6, Math.round(v * 6))]; return V(r * w * sin(a), y - h * v, r * w * cos(a)); });
const facet = (r, y = 0) => cutDrop(r, r * 1.9, y + r * .95, 5);

export function build(mats, detail = 1) {
  setDetail(detail); reseed(53);
  const { root, bone, add, finish } = puppet('chandelier', 0, 0, mats), O = V(0, 0, 0);

  /* ---------- the stem, its velvet sleeve and what it ends in ---------- */
  bone('stem', 'root', O);
  add('brass', tube([V(0, -78), V(0, 232)], turned([[0, 9], [.05, 34], [.12, 40], [.17, 20], [.22, 46], [.3, 50], [.36, 24], [.44, 36], [.52, 30], [.6, 38], [.7, 28], [.78, 34], [.86, 16], [.93, 24], [1, 10]]), { seg: 34, sides: 14, tile: 200 }));
  for (const [y, r] of [[-20, 58], [192, 46]]) add('brass', solid(20, 6, (v, a) => { const q = r * (.7 + .3 * sin(v * PI)) * (1 + .06 * cos(a * 10)); return V(q * sin(a), y + 12 * (v - .5), q * cos(a) * .8); }));
  for (const y of [155, 80, 5]) add('brass', fret(petals(0, y, 31, 41, 10, 2), 44, 3));
  add('velvet', tube([V(0, 226), V(0, 1700)], t => 13 + 3.2 * sin(t * 118), { seg: 90, sides: 7, cap: false, tile: 160 }));
  for (let i = 0; i < 6; i++) add('brass', solid(8, 4, (v, a) => V(18 * sin(a), 300 + i * 260 + 14 * (v - .5), 18 * cos(a))));
  add('crystal', cutDrop(30, 118, -72, 8)); for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; add('crystal', cutDrop(8, 46, -34).translate(50 * sin(a), 0, 40 * cos(a) + 8)); }

  /* ---------- the arms ---------- */
  REACHES.forEach((reach, i) => { for (const s of [-1, 1]) {
    const L = reach * PX, z = [0, 34, -30][i], name = armName(i, s), at = k => V(s * k * L, dip(k) * PX, z), thick = [15, 12.5, 11][i]; bone(name, 'stem', O);
    add('brass', tube(Array.from({ length: 9 }, (_, j) => at(j / 8 * .985 + .015)), turned([[0, thick * 1.3], [.12, thick], [.3, thick * 1.25], [.33, thick * .85], [.6, thick * 1.05], [.63, thick * .75], [.94, thick * .7], [1, thick]]), { seg: 60, sides: 9, cap: false, tile: 200 }));
    // leaves where it bends, and a curl under it
    for (const k of [.32, .62]) { const p = at(k), e = .3 * k + .55; for (const t of [-1, 1]) add('brass', fret([[0, 0], [16, 13 * t], [44, 21 * t], [70, 9 * t], [46, 5 * t]].map(([x, y]) => [p.x + s * x * e, p.y + y * e * 1.4])[t * s > 0 ? 'slice' : 'reverse'](), thick + 5 + z, 1.5, { smooth: .3 })); }
    const c = at(.8), w = 30 + reach * 2; add('brass', tube([at(.66), V(c.x, c.y - w * .9, z), V(c.x + s * w * 1.1, c.y - w * .55, z), V(c.x + s * w * .7, c.y - w * .02, z), V(c.x + s * w * .2, c.y - w * .3, z)], k => 6.5 - 3.5 * k, { seg: 20, sides: 6, cap: false }));
    LUSTRES.forEach((k, j) => { const p = at(k); bone(`lustre${i}${s < 0 ? 'L' : 'R'}${j}`, name, p); add('brass', slab(V(p.x, p.y - 18, p.z), [1.6, 13, 1.6], .8)); add('crystal', facet(6.5, p.y - 26).translate(p.x, 0, p.z), cutDrop(12, 46 + 8 * (j % 2), p.y - 32).translate(p.x, 0, p.z)); });
    // the cup stays upright whatever the arm does
    const tip = at(1); bone(`cup${i}${s < 0 ? 'L' : 'R'}`, name, tip); const put = g => g.translate(tip.x, tip.y, tip.z);
    add('brass', put(solid(18, 7, (v, a) => { const r = [8, 13, 34, 38, 20, 17, 17][Math.min(6, Math.round(v * 6))] * (v > .3 && v < .6 ? 1 + .07 * cos(a * 8) : 1); return V(r * sin(a), -14 + 38 * v, r * cos(a)); })));
    add('wax', put(tube([V(0, 14), V(0, 82)], turned([[0, 13], [.7, 12], [.9, 14], [1, 9]]), { seg: 6, sides: 9 }))); for (let n = 0; n < 3; n++) { const a = -.9 + n * .9; add('wax', put(tube([V(12 * sin(a), 78, 11 * cos(a)), V(15 * sin(a), 46 - n * 9, 13 * cos(a))], t => 3 + 2.4 * t, { seg: 3, sides: 5 }))); }
    add('dark', put(tube([V(0, 80), V(1.5, 94)], 1.8, { seg: 2, sides: 4 })));
    add('crystal', ...[-1, 1].map(t => put(cutDrop(7.5, 34, -4).translate(t * 27, 0, 8))), put(cutDrop(11, 52, -14)));
  } });

  /* ---------- strings of beads, from cup to cup and in to the stem ---------- */
  for (let i = 0; i < REACHES.length; i++) for (const s of ['L', 'R']) for (let j = 0; j < BEADS; j++) { bone(`bead${i}${s}${j}`, 'root', O); add('crystal', facet(j === 2 || j === 3 ? 10.5 : 7.5)); if (j === 2) add('brass', ball(V(0, 13, 0), 4, { nu: 6, nv: 4 })); }
  finish(); root.scale.setScalar(UNIT / PX); return root;
}
export const states = ['flat'];
export const flex = [];
