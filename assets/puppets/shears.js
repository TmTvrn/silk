// The Shears: an earwig who does the hotel's alterations, with a pair of tailor's shears where her tail should be.
// Side view, facing +x. The blades cross the line at 0; the rest of her curls up and over, so that she can see what she is cutting.
import { V, PI, abs, sin, cos, max, min, sqrt, step, table, tube, turned, ball, solid } from './workshop.js';
import { dull, eye, facing, fitting, lap, limb, strip, wardrobe } from './tailoring.js';

export const sheet = { sets: ['helpers', 'gentleman', 'guests', 'silkworm', 'grub', 'minions'] };
export const surfacesFor = paints => {
  const { make } = paints;
  return {
    ...wardrobe(paints), shell: make('grub.mahogany', { roughness: .8, clearcoat: .7, clearcoatRoughness: .25, color: '#ffd9c4' }), dark: make('gentleman.limbs', { color: '#ffe2d0', roughness: .9, clearcoat: .3 }),
    steel: dull(make('helpers.plate', { color: '#ffffff', roughness: .55, bump: .25, clearcoat: .6 }), .5), edge: dull(make('silkworm.polished', { color: '#ffffff', bump: 0, roughness: .25, clearcoat: 1 }), .15), enamel: make('minions.ember', { bump: .2, color: '#ffb0a0', roughness: .4, clearcoat: 1, clearcoatRoughness: .1 }),
    brass: dull(make('gentleman.brass', { color: '#ffe6b0', roughness: .8 }), .7), felt: make('guests.crimson', { color: '#ffc8c8', sheen: .3, sheenColor: '#ff9aa0' }), tape: make('gentleman.label', { color: '#ffe9a8' }), ink: make('gentleman.hat', { bump: 0 }),
    linen: make('gentleman.linen', { color: '#fff6ea' }), pearl: make('silkworm.polished', { roughness: .3, clearcoat: 1, color: '#fff6f0' }), gold: dull(make('gentleman.brass', { color: '#ffd890', roughness: .5 }), .8), glove: make('silkworm.polished', { color: '#fff4e8', roughness: .8 }),
  };
};

export const PIVOT = V(-56, -26, 0);
const HIGH = table([[-20, 13], [0, 19], [30, 21], [80, 15], [118, 7], [134, .8]]);
/** From her waist round to her tail, and how stout she is at each. */
const TAIL = [[V(-46, 104), 31, 27], [V(-82, 98), 33, 28], [V(-110, 74), 32, 27], [V(-126, 42), 28, 24], [V(-128, 10), 23, 20], [V(-114, -14), 17, 15]];
const LEGS = [[-24, 74, -44, 44, -34, 6], [-50, 78, -74, 44, -66, 6], [-72, 76, -100, 50, -96, 6]];

export function build(mats, detail = 1) {
  const p = fitting('shears', mats, detail, 77), { add, bone, finish } = p;

  /* ---------- her rail, which is made to measure: one unit of it, and two ends ---------- */
  bone('rail', 'root', V(0, 0, -34)); add('brass', tube([V(-50, 0, -34), V(50, 0, -34)], 5.5, { seg: 1, sides: 80, cap: false, shade: () => 1.1 }));
  for (const s of [-1, 1]) { const S = s < 0 ? 'L' : 'R', at = V(s * 50, 0, -34); bone(`end${S}`, 'root', at); add('brass', ball(at, [7, 10, 10], { nu: 100, nv: 60 }), ball(V(s * 58, 0, -34), 8, { nu: 80, nv: 60 }), tube([V(s * 44, 0, -34), V(s * 44, 24, -44), V(s * 36, 34, -50)], 3.4, { seg: 60, sides: 50, cap: false }), ball(V(s * 36, 34, -50), [12, 12, 4], { nu: 100, nv: 50 })); }

  /* ---------- all of her, on two wheels ---------- */
  bone('body', 'root', V(-56, 40));
  add('brass', solid(100, 60, (v, a) => { const b = v * PI, w = sin(b) ** .4; return V(-66 + sin(a) * 40 * w, 10 + cos(a) * 9 * w, -24 - cos(b) * 3); }));
  for (const [x, n] of [[-94, 'A'], [-38, 'B']]) { bone(`wheel${n}`, 'body', V(x, 9, -28)); add('brass', tube(Array.from({ length: 12 }, (_, i) => V(x + cos(i / 6 * PI) * 12, 9 + sin(i / 6 * PI) * 12, -28)), 4.4, { ring: true, seg: 130, sides: 50 })); for (let i = 0; i < 3; i++) { const c = cos(i * PI / 3) * 12, d = sin(i * PI / 3) * 12; add('gold', tube([V(x - c, 9 - d, -28), V(x + c, 9 + d, -28)], 2, { seg: 1, sides: 40, cap: false })); } }

  // her bodice, with two short wing cases for a cape
  bone('chest', 'body', V(-46, 100)); add('felt', solid(150, 90, (v, a) => { const t = v * 2 - 1, k = sqrt(max(0, 1 - t * t)), c = V(-46, 100).lerp(V(14, 116), v); return c.add(V(-sin(a) * .22, sin(a), cos(a) * .82).multiplyScalar(k * (32 - 8 * v))).add(V(t * 8, 0)); }, { tile: 60 }));
  for (const s of [-1, 1]) add('shell', ball(V(-46, 118, s * 14), [36, 17, 17], { nu: 130, nv: 80, turn: [s * -.35, 0, .22], tile: 60 }));
  for (let i = 0; i < 3; i++) add('gold', ball(V(-6 - i * 15, 85 - i * 3, 17), 3, { nu: 60, nv: 40 }));
  add('linen', tube(Array.from({ length: 14 }, (_, i) => { const a = i / 7 * PI; return V(16 - sin(a) * 6, 116 + sin(a) * 22, cos(a) * 20 * (1 + .1 * (i % 2))); }), t => 7 + 1.6 * cos(t * 28 * PI), { ring: true, seg: 220, sides: 60, tile: 40 }));

  // a tape measure round her neck, with an end down either side
  add('tape', strip(Array.from({ length: 9 }, (_, i) => V(4 - i * .5, 116 + 27 * cos((i / 4 - 1) * 1.9), 27 * sin((i / 4 - 1) * 1.9))), 11, V(1, .15, 0).normalize(), { nv: 140 }));
  for (const [i, z] of [30, -30].entries()) {
    const long = i ? 62 : 84, a = V(2, 104, z), m = V(0, 104 - long * .5, z + 3), e = V(3, 104 - long, z); bone(`tape${i}`, 'chest', a); add('tape', strip([a, m], 11, V(1, 0, 0))); bone(`tip${i}`, `tape${i}`, m); add('tape', strip([m, e], 11, V(1, 0, 0))); add('brass', tube([e.clone().add(V(-6, 0)), e.clone().add(V(6, 0))], 2, { seg: 1, sides: 40 }));
    for (let k = 0; k < 7; k++) { const y = 98 - k * long / 7.4; bone(k * 2 < 7 ? `tape${i}` : `tip${i}`); for (const o of [-1.4, 1.4]) add('ink', tube([V(k % 2 ? 1 : -3, y, z + 3 * sin(k * .5) + o), V(6.5, y, z + 3 * sin(k * .5) + o)], 1.1, { seg: 1, sides: 15, cap: false })); }
  }

  /* ---------- the rest of her, plate after plate round to the shears ---------- */
  TAIL.forEach(([a, r, d], i) => { const b = TAIL[i + 1]?.[0] ?? V(-88, -26); bone(`tail${i}`, i ? `tail${i - 1}` : 'body', a); const way = b.clone().sub(a), from = a.clone().addScaledVector(way, -.35), to = a.clone().addScaledVector(way, 1.12); add(i % 2 ? 'dark' : 'shell', lap(from, to, d, r, { side: V(0, 0, 1), flare: 5, nu: 150, nv: 80, tile: 70, shade: (u, v) => .6 + .6 * step(.1, .95, v) })); });

  bone('shears', 'tail5', PIVOT); add('gold', ball(PIVOT.clone().add(V(0, 0, 13)), [10, 10, 5], { nu: 110, nv: 60 }), ball(PIVOT.clone().add(V(0, 0, -13)), [10, 10, 5], { nu: 90, nv: 50 })); add('dark', tube([PIVOT.clone().add(V(-7, 0, 14.5)), PIVOT.clone().add(V(7, 0, 14.5))], 2.4, { seg: 1, sides: 40 }));
  // Each has its cutting edge along the middle and its back away from it. The one above has its handle below, as they do.
  for (const s of [-1, 1]) {
    const name = s > 0 ? 'bladeA' : 'bladeB', z = s * 5, at = (x, y, w = 0) => PIVOT.clone().add(V(x, s * y, z + w)); bone(name, 'shears', PIVOT);
    add('steel', solid(110, 110, (v, a) => { const x = -20 + 154 * v, h = HIGH(x) * (v < .03 ? sqrt(v / .03) : 1), k = sin(a); return at(x, h * (.5 + .5 * k), cos(a) * 4.2 * min(1, h / 8) * (1 - .55 * step(.2, -1, k))); }, { tile: 80, shade: (u, v, q) => .8 + .7 * step(.35, 0, abs(q.y - PIVOT.y) / 22) }));
    add('edge', tube([at(4, .6), at(70, .4), at(131, 1.4)], 1.7, { seg: 60, sides: 40, cap: false }));
    const ring = s > 0 ? [19, 16] : [24, 18], o = V(-56, -(ring[1] + 7)); add('enamel', tube([at(-8, 2), at(-24, -4), at(o.x + ring[0] * .8, o.y + 9)], turned([[0, 9], [1, 6]]), { seg: 60, sides: 60 }), tube(Array.from({ length: 14 }, (_, i) => at(o.x + cos(i / 7 * PI) * ring[0], o.y + sin(i / 7 * PI) * ring[1])), 5.4, { ring: true, seg: 160, sides: 60 }));
  }

  /* ---------- her face, close to the work ---------- */
  bone('head', 'chest', V(18, 114)); add('shell', ball(V(40, 112), [29, 25, 25], { nu: 160, nv: 110, tile: 90, turn: [0, 0, -.35], bend: q => { const k = step(8, 28, q.x); q.y *= 1 - .3 * k; q.z *= 1 - .3 * k; } }));
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'R' : 'L', c = V(50, 115, s * 17); eye(p, S, 'head', c, 12, V(.72, -.42, s * .9), { lid: 'shell' });
    const d = V(.72, -.42, s * .9).normalize(); bone('specs', 'head', V(52, 114)); add('gold', facing(tube(Array.from({ length: 12 }, (_, i) => V(cos(i / 6 * PI) * 14.5, sin(i / 6 * PI) * 14.5, 0)), 1.9, { ring: true, seg: 160, sides: 40 }), d).translate(...c.clone().addScaledVector(d, 9).toArray()), tube([c.clone().add(V(-8, 8, s * 8)), V(24, 128, s * 23)], 1.5, { seg: 1, sides: 30, cap: false }));
    bone(`feeler${S}`, 'head', V(46, 132, s * 9)); add('dark', tube([V(46, 130, s * 9), V(62, 152, s * 13), V(56, 176, s * 17)], turned([[0, 3.6], [1, 2]]), { seg: 60, sides: 40, cap: false })); bone(`whisk${S}`, `feeler${S}`, V(56, 176, s * 17)); add('dark', tube([V(56, 176, s * 17), V(40, 192, s * 20), V(18, 190, s * 22)], turned([[0, 2], [1, .8]]), { seg: 60, sides: 40, cap: false }));
    bone(`jaw${S}`, 'head', V(62, 98, s * 6)); add('dark', tube([V(60, 100, s * 7), V(68, 94, s * 7), V(69, 87, s * 2)], turned([[0, 5], [1, 1.6]]), { seg: 50, sides: 40 }));
    // one hand smooths the thread, the other has a needle in it
    limb(p, S, 'chest', [V(-2, 100, s * 22), V(26, 78, s * 34), V(46, 58, s * 17)], [{ name: 'arm', mat: 'felt', r: [[0, 8], [.7, 9], [1, 6]], seg: 60 }, { name: 'fore', mat: 'dark', r: 4.2 }]); add('linen', tube([V(27, 77, s * 33.4), V(31, 73, s * 30)], 8.4, { seg: 1, sides: 70 }));
    bone(`hand${S}`, `fore${S}`, V(46, 58, s * 17)); add('glove', ball(V(49, 55, s * 15), [8.5, 7, 7], { nu: 100, nv: 60 }), tube([V(51, 57, s * 14), V(59, 53, s * 9)], 2.8, { seg: 1, sides: 40, round: 1 }), tube([V(50, 51, s * 13), V(57, 48, s * 8)], 2.8, { seg: 1, sides: 40, round: 1 }));
    if (s > 0) add('edge', tube([V(48, 44, 9), V(66, 62, 8)], turned([[0, .5], [.8, 1.6], [1, 1.2]]), { seg: 1, sides: 40 }));
    LEGS.forEach(([x0, y0, x1, y1, x2, y2], i) => { if (i < 2 || s > 0) limb(p, `${i}${S}`, 'body', [V(x0, y0, s * 20), V(x1, y1 + 8, s * 40), V(x2, y2, s > 0 ? -12 : -44)], [{ name: 'thigh', mat: 'dark', r: [[0, 7.5], [1, 4.6]] }, { name: 'shin', mat: 'dark', r: [[0, 4.8], [1, 3]] }]); });
  }

  // a pincushion, worn as a hat, with her pins in it
  bone('hat', 'head', V(26, 132)); const cushion = (v, a) => { const b = v * PI, r = 21 * sin(b) * (1 - .1 * cos(6 * a) ** 2 * sin(b)); return V(sin(a) * r - cos(b) * 3, 11 - cos(b) * 13, cos(a) * r); }; add('felt', facing(solid(180, 90, (v, a) => { const q = cushion(v, a); return V(q.x, q.z, q.y); }), V(-.35, 1, 0)).translate(26, 128, 0)); add('gold', ball(V(17, 152), 4, { nu: 60, nv: 40 }));
  for (const [i, [x, z, l]] of [[-.9, .5, 26], [-.35, -.6, 30], [.5, .7, 24], [.85, -.2, 27], [-.1, .95, 22]].entries()) { const a = V(20 + x * 12, 143, z * 13), b = a.clone().add(V(x * 10 - 5, l, z * 10)); add('edge', tube([a, b], 1.1, { seg: 1, sides: 30, cap: false })); add(['pearl', 'enamel', 'pearl', 'gold', 'enamel'][i], ball(b, 4.6, { nu: 80, nv: 50 })); }
  return finish();
}

