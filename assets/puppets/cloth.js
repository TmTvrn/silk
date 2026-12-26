// The great loom of the sixth floor, seen from the side it works toward: a roller in either wall, the warp between them, and a reed that comes across
// beating the cloth up as it goes, with a shuttle that never stops. The cloth itself is laid by the game (drape.ts); here is a scrap of it.
import { PX, fret, oval, petals, slab, stroke } from './joinery.js';
import { V, PI, UNIT, sin, cos, ball, puppet, reseed, setDetail, solid, tube, turned } from './workshop.js';

export const sheet = { file: 'cloth', sets: ['guests', 'gentleman', 'silkworm', 'grub'] };
const part = (m, k) => { m.metalness = k; return m; };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes,
  stuff: make('gentleman.band', { bump: .9, roughness: 1, side: 2, color: '#fff6e6' }), thread: make('silkworm.thread', { bump: .5, color: '#fff2dc' }),
  wood: make('grub.mahogany', { worn: 'grub.mahoganyWorn', bump: .5, roughness: .8, color: '#ffe2cc', clearcoat: .3, clearcoatRoughness: .3 }), pale: make('guests.spoon', { bump: .5, color: '#ffe2c0' }),
  brass: part(make('guests.brassOld', { worn: 'gentleman.brass', color: '#ffe6b4' }), .55), iron: part(make('guests.iron', { worn: 'guests.ironWorn', color: '#d8dce4' }), .5),
});
export const WARPS = 9;

export function build(mats, detail = 1) {
  setDetail(detail); reseed(41);
  const { root, bone, add, finish } = puppet('cloth', 0, 0, mats), O = V(0, 0, 0), H = 120;
  bone('scrap', 'root', O); add('stuff', slab(O, [4, 4, 1]));
  for (let i = 0; i < WARPS; i++) { bone(`warp${i}`, 'root', O); add('thread', tube([V(-PX / 2, 0), V(PX / 2, 0)], 1.9, { seg: 1, sides: 4, cap: false, tile: 30, shade: () => .42 })); }

  /* ---------- the rollers, with a cog and a catch ---------- */
  for (const s of [-1, 1]) {
    bone(s < 0 ? 'beamL' : 'beamR', 'root', O); const x = s * 34;
    add('wood', tube([V(x, -H - 26), V(x, H + 26)], turned([[0, 20], [.07, 26], [.1, 17], [.16, 22], [.5, 24], [.84, 22], [.9, 17], [.93, 26], [1, 20]]), { seg: 14, sides: 10, cap: false, tile: 200 }));
    add('thread', tube([V(x, -H + 6), V(x, H - 6)], 26, { seg: 1, sides: 10, cap: false, tile: 60 }));
    for (const t of [-1, 1]) add('iron', fret([[x - 30, t * (H + 22) - 9], [x + 34, t * (H + 22) - 9], [x + 34, t * (H + 22) + 9], [x - 30, t * (H + 22) + 9]], 30, 3)), add('brass', ball(V(x, t * (H + 22), 32), 7, { nu: 8, nv: 6 }));
    bone(s < 0 ? 'cogL' : 'cogR', s < 0 ? 'beamL' : 'beamR', V(x, 0, 34)); const teeth = Array.from({ length: 48 }, (_, i) => { const a = i / 48 * 2 * PI, r = [30, 38, 38, 30][i % 4]; return [x + r * cos(a), r * sin(a)]; });
    add('brass', fret(teeth, 40, 2, { holes: [0, 1, 2, 3, 4].map(i => oval(x + 19 * cos(i * PI / 2.5), 19 * sin(i * PI / 2.5), 6, 6, 8)) })); add('iron', ball(V(x, 0, 41), 8, { nu: 8, nv: 6 }));
  }

  /* ---------- the reed: two rails and a row of dents, with a grip on top ---------- */
  bone('reed', 'root', O);
  for (const t of [-1, 1]) add('wood', slab(V(0, t * (H + 14), 14), [30, 15, 16], 6, { tile: 200 })), add('brass', slab(V(0, t * (H + 14), 30), [22, 3, 2], 1.5), ball(V(-22, t * (H + 14), 30), 4.5, { nu: 6, nv: 5 }), ball(V(22, t * (H + 14), 30), 4.5, { nu: 6, nv: 5 }));
  for (let i = 0; i < 5; i++) add('brass', slab(V(-16 + i * 8, 0, 14), [2, H + 4, 6], 1.2));
  add('wood', tube([V(0, H + 26, 14), V(0, H + 72, 14)], turned([[0, 9], [.2, 13], [.35, 8], [.7, 15], [.95, 9], [1, 1]]), { seg: 10, sides: 9, cap: false }));

  /* ---------- the shuttle: a boat with brass at either end, a full bobbin, and a face like a pike ---------- */
  bone('shuttle', 'root', V(0, 0, 40));
  const hull = []; for (let i = 0; i <= 12; i++) { const t = i / 12, y = -66 + 132 * t; hull.push([19 * sin(PI * t) ** .7, y]); } for (let i = 11; i > 0; i--) { const t = i / 12; hull.push([-19 * sin(PI * t) ** .7, -66 + 132 * t]); }
  const lay = g => { const q = Array.isArray(g) ? g : [g]; for (const one of q) one.translate(0, 0, 40); return q; };
  add('pale', lay(fret(hull, 15, 5, { holes: [oval(0, -4, 8.5, 32, 14)], tile: 160, smooth: .25 })));
  add('thread', lay(tube([V(0, -34, 8), V(0, 26, 8)], turned([[0, 4], [.25, 9], [.6, 9.5], [1, 3]]), { seg: 6, sides: 8, cap: false, tile: 24, shade: () => .42 })));
  for (const t of [-1, 1]) add('brass', lay(tube([V(0, t * 54, 8), V(0, t * 80, 8)], turned([[0, 11.5], [.3, 9], [1, 1.2]]), { seg: 5, sides: 8, cap: false })));
  for (const s of [-1, 1]) add('thread', lay(ball(V(s * 7.5, 43, 19), 5.4, { nu: 8, nv: 6 }))), add('dark', lay(ball(V(s * 7, 45, 23.5), 2.6, { nu: 6, nv: 5 })));
  add('brass', lay(fret(petals(0, -48, 3, 7, 4, 3), 21, 1.5)), lay(fret(stroke([[-6, 34], [0, 32], [6, 34]], 2.4), 21, .8)));
  finish(); root.scale.setScalar(UNIT / PX); return root;
}
export const states = ['loom'];
export const flex = [];
