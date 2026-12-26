// The silverfish: it has been through every drawer in the hotel, and some of them are still on it.
// Seen from above with its nose down, for it comes down your line head first. The middle of it is at 0.
import { V, PI, sin, cos, max, sqrt, step, table, tube, turned, ball, solid } from './workshop.js';
import { button, dull, eye, fitting, lap, lint, wardrobe } from './tailoring.js';

export const sheet = { sets: ['helpers', 'silkworm', 'minions', 'guests'] };
export const surfacesFor = paints => {
  const { make } = paints, silver = { iridescence: .8, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 420], clearcoat: .5, clearcoatRoughness: .3 };
  return {
    ...wardrobe(paints), scale: dull(make('helpers.plate', { color: '#ffffff', roughness: .8, bump: .5, ...silver }), .4), dark: dull(make('helpers.plate', { color: '#c3cede', roughness: 1, bump: .6, ...silver }), .4),
    limb: make('silkworm.ring', { color: '#e8d8d0', roughness: .9 }), feeler: make('silkworm.cord', { color: '#e6e4ea' }), jaw: make('silkworm.polished', { roughness: .5, clearcoat: .4 }),
    knit: make('minions.knit', { color: '#ffffff' }), lint: make('silkworm.floss', { glow: .25 }), thread: make('silkworm.thread', { color: '#ffe9d0' }), button: make('silkworm.polished', { color: '#fff1e0', roughness: .4, clearcoat: .7 }), red: make('guests.crimson', { color: '#ff9a90' }),
  };
};

const WIDE = table([[-104, 6], [-94, 22], [-76, 34], [-52, 40], [-22, 45], [12, 40], [44, 30], [76, 19], [104, 8]]);
/** Where each plate begins under the one before, and its free edge. The first three are its shoulders. */
const PLATES = [[-66, -26], [-34, 2], [-6, 28], [20, 46], [38, 63], [56, 79], [73, 94], [88, 108]];

export function build(mats, detail = 1) {
  const p = fitting('silverfish', mats, detail, 31), { add, bone, finish } = p;
  bone('body', 'root', V(0, -46)); add('dark', solid(120, 90, (v, a) => { const y = -90 + 192 * v, w = max(.5, WIDE(y) - 6) * (v < .05 ? sqrt(v / .05) : v > .96 ? sqrt((1 - v) / .04) : 1); return V(sin(a) * w, y, cos(a) * w * .42); }));
  // each hangs on the one before, so that a wriggle runs down it
  PLATES.forEach(([a, b], i) => {
    const w = WIDE((a + b) / 2), y = V(0, a + 6); bone(`plate${i}`, i ? `plate${i - 1}` : 'body', y); add(i % 2 ? 'dark' : 'scale', lap(V(0, a), V(0, b), w, w * .52, { flare: i < 3 ? 5 : 3, bow: i < 3 ? 13 : 8, tile: 70, shade: (u, v) => .5 + .75 * step(.2, .95, v) }));
    if (i > 2) for (const s of [-1, 1]) add('feeler', tube([V(s * w * .9, b - 6, 4), V(s * (w + 13), b + 7, 2)], turned([[0, 1.6], [1, .3]]), { seg: 1, sides: 20, cap: false }));
  });

  // the top of somebody's sock, worn round the middle, and a button it is very pleased with
  bone('plate4'); add('knit', solid(170, 80, (v, a) => { const b = v * 2 * PI, y = 48 + sin(b) * 12, w = WIDE(y) + 6 + cos(b) * 3.4 + (cos(b) > .3 ? 1.6 * sin(a * 14) : 0); return V(sin(a) * w, y, cos(a) * w * .56); }, { tile: 46 }));
  bone('plate1'); button(p, V(6, -12, 29), 17, V(.1, .05, 1), 'button', 'red');
  bone('plate2'); add('lint', lint(V(-34, 20, 14), 11), lint(V(-41, 10, 8), 7)); bone('plate5'); add('lint', lint(V(20, 72, 9), 8));

  bone('head', 'body', V(0, -64, 2)); const brow = ball(V(0, -80, 3), [33, 27, 19], { nu: 160, nv: 100, tile: 70, bend: q => { q.x *= 1 - .24 * step(4, -24, q.y); } }); add('scale', brow);
  add('lint', lint(V(-9, -63, 19), 13), lint(V(6, -60, 18), 10), lint(V(17, -65, 13), 7));       // a cap, of sorts
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'L' : 'R'; eye(p, S, 'head', V(s * 16.5, -88, 13), 12.5, V(s * .24, -.3, 1), { lid: 'dark' });
    bone(`feeler${S}`, 'head', V(s * 21, -96, 6)); add('feeler', tube([V(s * 20, -94, 6), V(s * 42, -116, 14), V(s * 58, -146, 12)], turned([[0, 4], [1, 2.4]]), { seg: 60, sides: 40, cap: false }));
    bone(`whisk${S}`, `feeler${S}`, V(s * 58, -146, 12)); add('feeler', tube([V(s * 58, -146, 12), V(s * 72, -180, 6), V(s * 66, -212, 0)], turned([[0, 2.6], [1, .7]]), { seg: 60, sides: 40, cap: false }));
    bone(`jaw${S}`, 'head', V(s * 10, -100, 4)); add('jaw', tube([V(s * 11, -99, 5), V(s * 13, -110, 7), V(s * 2.5, -117, 7)], turned([[0, 5.4], [.6, 4.4], [1, 1]]), { seg: 60, sides: 50 }));
    for (let i = 0; i < 3; i++) {
      const y = -44 + i * 28, w = WIDE(y) * .7, out = [30, 34, 30][i], back = [-20, 6, 26][i]; bone(`leg${i}${S}`, `plate${i}`, V(s * w, y, -4));
      add('limb', tube([V(s * w, y, -4), V(s * (w + out * .7), y + back * .3, 13), V(s * (w + out), y + back, -6)], turned([[0, 6], [.5, 4.4], [1, 2.4]]), { seg: 70, sides: 50, cap: false }));
      add('limb', ball(V(s * (w + out), y + back, -6), [4.4, 3.4, 3], { nu: 50, nv: 40 }));
    }
  }

  // three long bristles, with a yard of something caught on the middle one
  [[-.62, 92], [0, 118], [.62, 92]].forEach(([a, l], i) => {
    const d = V(sin(a), cos(a)), o = V(sin(a) * 6, 100, 0), m = o.clone().addScaledVector(d, l * .5).add(V(0, 0, 8)), e = o.clone().addScaledVector(d, l * .92).add(V(sin(a) * 24, 6, 0));
    bone(`tail${i}`, 'plate7', o); add('feeler', tube([o, m], turned([[0, 4.4], [1, 3]]), { seg: 40, sides: 40, cap: false }));
    bone(`tip${i}`, `tail${i}`, m); add('feeler', tube([m, m.clone().lerp(e, .5).add(V(0, 0, 3)), e], turned([[0, 3], [1, .6]]), { seg: 60, sides: 40, cap: false }));
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const t = .15 + k * .19, c = o.clone().addScaledVector(d, l * t); bone(t < .5 ? `tail${i}` : `tip${i}`); add('feeler', tube([c, c.clone().add(V(d.y * s * 9 + d.x * 8, -d.x * s * 9 + d.y * 8, 4))], turned([[0, 1.1], [1, .3]]), { seg: 1, sides: 15, cap: false })); }
  });
  bone('tail1'); add('thread', tube(Array.from({ length: 9 }, (_, i) => V(7 * sin(i * 1.7), 128 + i * 3.4, 6 + 7 * cos(i * 1.7))), 2.4, { seg: 160, sides: 40 })); bone('scrap', 'tail1', V(4, 154, 6)); add('red', tube([V(4, 154, 6), V(17, 172, 9), V(9, 196, 6), V(22, 214, 3)], turned([[0, 2.8], [1, 1.6]]), { seg: 90, sides: 40 }));
  return finish();
}
