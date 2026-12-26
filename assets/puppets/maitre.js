// The Maitre d': a praying mantis, and nobody has ever sat down without him. Facing +x, with the wall behind him at -80 and a brass step under him.
// He is a head taller than he needs to be. His arms fold up in front of him in three, as if he were about to say grace.
import { V, PI, sin, cos, step, mix, table, tube, turned, ball, block, shell, solid } from './workshop.js';
import { bead, button, dull, eye, fitting, strip, wardrobe } from './tailoring.js';

export const sheet = { sets: ['gentleman', 'guests', 'minions', 'silkworm'] };
export const surfacesFor = paints => {
  const { make } = paints;
  return {
    ...wardrobe(paints), coat: make('gentleman.lacquer', { color: '#d8e4ff', bump: .4, roughness: 1.2, sheen: .5, sheenRoughness: .5, sheenColor: '#7f96c8' }), satin: make('guests.patent', { color: '#ffffff', roughness: .7, clearcoat: .8, clearcoatRoughness: .2 }), linen: make('gentleman.linen', { color: '#fffaf0' }), napkin: make('guests.bandage', { color: '#ffffff', sheen: .3, sheenColor: '#ffffff' }),
    leaf: make('guests.leaf', { color: '#e6ffc0', roughness: .7, clearcoat: .35, clearcoatRoughness: .3 }), jade: make('guests.leaf', { color: '#b7d998', roughness: .7, bump: .4, clearcoat: .4 }), green: make('silkworm.polished', { color: '#d9f0a0', roughness: .15, clearcoat: 1, clearcoatRoughness: .05 }),
    brass: dull(make('gentleman.brass', { color: '#ffe6b0', roughness: .7 }), .7), thorn: make('minions.ember', { color: '#ffb8a8', roughness: .5, clearcoat: .6 }), hair: make('gentleman.hat', { color: '#ffffff', roughness: .5, clearcoat: .8 }), wing: make('guests.gauze', { color: '#e8f4c8' }), rose: make('guests.crimson', { color: '#ffb0b0' }),
  };
};

/** Up him from the waist to the collar: the middle, half of him from front to back, and half across. */
const TRUNK = table([[-62, -10, 23, 25], [-36, -6, 26, 28], [0, 0, 22, 24], [46, 7, 24, 27], [84, 15, 24, 29], [106, 20, 15, 17], [116, 22, 9, 10]]);
const round = (y, a, out = 0) => { const [x, r, d] = TRUNK(y); return V(x + cos(a) * (r + out), y, sin(a) * (d + out)); };

export function build(mats, detail = 1) {
  const p = fitting('maitre', mats, detail, 5), { add, bone, finish } = p;

  /* ---------- what he stands on ---------- */
  bone('step', 'root', V(-20, -236)); add('brass', block(V(-14, -240), [68, 5, 36], 3, { n: 4 }), tube([V(-78, -300), V(-60, -286), V(-30, -252), V(20, -246)], turned([[0, 5], [1, 4]]), { seg: 90, sides: 60 }), tube([V(-78, -284), V(-70, -262), V(-56, -270), V(-62, -280)], 3, { seg: 90, sides: 50 }), ball(V(-79, -262), [4, 46, 24], { nu: 90, nv: 60 })); add('rose', block(V(-14, -234), [63, 2, 32], 1.6, { n: 3 }));

  /* ---------- him ---------- */
  bone('body', 'root', V(-8, -56)); add('linen', solid(130, 130, (v, a) => { const y = mix(-62, 116, v); return round(y, a, -1); }, { tile: 60 })); for (let i = 0; i < 4; i++) button(p, round(62 - i * 26, 0, 1), 4.4, V(1, 0, 0), 'brass');
  // his coat, cut away in front, with its lapels
  const coat = (y0, y1, a0, a1, out) => shell(170, 120, (u, v) => { const y = mix(y0, y1, v), g = mix(.42, .85, step(.35, 1, v)), a = mix(a0 + g, a1 - g, u); return round(y, a, out + 1.4 * sin(v * PI)); }, 5, { tile: 90 });
  add('coat', coat(106, -58, 0, 2 * PI, 4)); for (const s of [-1, 1]) add('satin', shell(70, 100, (u, v) => { const y = mix(100, -8, v), w = sin(v * PI) ** .7; return round(y, s * (.36 + u * .62 * w + .1 * v), 7 + 3 * sin(u * PI)); }, 3, { tile: 90 })); add('rose', ball(round(58, .98, 13), [6, 7, 7], { nu: 90, nv: 60, bend: q => { q.multiplyScalar(1 + .14 * sin(q.y * 1.3) * sin(q.z * 1.2)); } })); add('leaf', ball(round(50, 1.08, 11), [3, 7, 3], { nu: 50, nv: 40 }));
  add('linen', shell(150, 60, (u, v) => { const a = mix(.32, 2 * PI - .32, u), q = 15 + 2.4 * v - 2 * (1 - v); return V(21 + cos(a) * q, mix(102, 124, v) - 5 * step(.12, 0, u * (1 - u)) * v, sin(a) * q); }, 3)); for (const s of [-1, 1]) add('linen', tube([V(37, 104, s), V(41, 110, s * 9), V(39, 101, s * 17)], turned([[0, 3.6], [.55, 7.5], [1, 6]]), { seg: 60, sides: 60 })); add('linen', ball(V(40, 105), [5, 6, 5], { nu: 70, nv: 50 }));

  // his back half, let down behind him, and the tails of the coat over it
  const back = [V(-14, -44), V(-34, -84), V(-50, -124), V(-60, -160)]; for (let i = 0; i < 3; i++) { bone(`rear${i}`, i ? `rear${i - 1}` : 'body', back[i]); add('leaf', tube([back[i], back[i + 1]], turned([[0, [27, 25, 18][i]], [.8, [28, 21, 11][i]], [1, [24, 17, 3][i]]]), { seg: 70, sides: 100, round: i === 2 ? 1 : 0, tile: 80, shade: t => mix(.75, 1.15, t) })); }
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'R' : 'L', y = [-46, -112, -186]; for (let i = 0; i < 2; i++) { const at = V(-30 - i * 24, y[i] + 2, s * 14); bone(`${i ? 'hem' : 'tail'}${S}`, i ? `tail${S}` : 'body', at); add('coat', shell(90, 90, (u, v) => { const t = i ? .5 + v * .5 : v * .54, Y = mix(y[0], y[2], t), w = mix(1, .34, t); return V(mix(-8, -38, u) * (1 - .3 * t) - 48 * t - 10 * sin(u * PI) - 6, Y - (i ? 10 * v * v * (1 - Math.abs(u * 2 - 1)) : 0), s * mix(30 * w + 6 * t, 2, u * u)); }, 5, { tile: 90 })); }
    bone(`wing${S}`, 'body', V(-32, -30, s * 12)); add('wing', shell(60, 90, (u, v) => V(-34 - 44 * v - 10 * u, -34 - 158 * v, s * (3 + 16 * u * sin(.4 + v * 2.2))), 1.4, { tile: 60 }));
  }
  bone('body'); for (const s of [-1, 1]) button(p, V(-33, -40, s * 11), 5, V(-1, 0, 0), 'brass');

  /* ---------- four long legs, in the right trousers ---------- */
  for (const s of [-1, 1]) for (const [i, [hx, kx, ky, fx]] of [[6, 36, -132, 26], [-16, -30, -118, -48]].entries()) {
    const id = `${i}${s > 0 ? 'R' : 'L'}`, h = V(hx, -52, s * 17), k = V(kx, ky, s * 34), f = V(fx, -222, s * 24), m = k.clone().lerp(f, .62); bone(`thigh${id}`, 'body', h); add('coat', tube([h, k], turned([[0, 13], [.3, 11], [1, 7.5]]), { seg: 70, sides: 70, round: 1, tile: 90 })); bone(`shin${id}`, `thigh${id}`, k); add('coat', tube([k, m], turned([[0, 7.5], [1, 8.4]]), { seg: 50, sides: 70, tile: 90 })); add('linen', tube([m, f], turned([[0, 5.4], [1, 6]]), { seg: 40, sides: 60 }));
    add('satin', ball(f.clone().add(V(8, -5, 0)), [17, 7, 8], { nu: 110, nv: 70, bend: q => { q.y += q.x > 4 ? -1.5 : 0; } })); for (const b of [.7, .82, .94]) add('brass', bead(k.clone().lerp(f, b).add(V(2, 0, s * 6)), [2.2, 2.2, 2.2]));
  }

  /* ---------- his arms, folded in three ---------- */
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'R' : 'L', a = V(20, 84, s * 28), b = V(64, 22, s * 34), c = V(52, 104, s * 25), d = V(72, 48, s * 21); bone(`arm${S}`, 'body', a);
    add('coat', ball(a, [17, 17, 13], { nu: 100, nv: 70 }), tube([a, b], turned([[0, 14], [.4, 14], [1, 11.5]]), { seg: 70, sides: 90, round: .6, tile: 90 })); add('linen', tube([a.clone().lerp(b, .9), a.clone().lerp(b, 1.04)], 11, { seg: 1, sides: 80 })); add('brass', ball(a.clone().lerp(b, .98).add(V(4, 2, s * 10)), 2.8, { nu: 50, nv: 40 }));
    bone(`fore${S}`, `arm${S}`, b); add('jade', tube([b, c], turned([[0, 9], [.3, 14.5], [.75, 11], [1, 7.5]]), { seg: 90, sides: 90, round: .5, tile: 70 }));
    bone(`claw${S}`, `fore${S}`, c); add('linen', ball(c, 9, { nu: 80, nv: 60 }), tube([c, c.clone().lerp(d, .55).add(V(4, 2, 0)), d], turned([[0, 8], [.5, 7], [.85, 4], [1, .8]]), { seg: 90, sides: 70, tile: 60 })); add('thorn', tube([c.clone().lerp(d, .82).add(V(2, 1, 0)), d.clone().addScaledVector(d.clone().sub(c).normalize(), 9)], turned([[0, 4.4], [1, .3]]), { seg: 40, sides: 50 }));
    // the part of him that you should have looked at
    for (let i = 0; i < 5; i++) { const t = .22 + i * .15, q = b.clone().lerp(c, t), e = c.clone().lerp(d, .2 + i * .14); bone(`fore${S}`); add('thorn', tube([q.clone().add(V(8, 2, 0)), q.clone().add(V(20 - i, 9, 0))], turned([[0, 3.4], [1, .3]]), { seg: 1, sides: 40, cap: false })); bone(`claw${S}`); if (i < 4) add('thorn', tube([e.clone().add(V(-4, 0, 0)), e.clone().add(V(-13, -3, 0))], turned([[0, 2.6], [1, .3]]), { seg: 1, sides: 40, cap: false })); }
  }
  // the napkin, over the arm nearest you
  const over = V(46, 46, 36); bone('napkin', 'armR', over); const cloth = (y0, y1, z, w) => shell(80, 70, (u, v) => { const y = mix(y0, y1, v); return V(46 + (u - .5) * w + 3, y + (u - .5) * -10, z + 3.2 * sin(u * 3 * PI + v) * v); }, 3, { tile: 90 });
  add('napkin', shell(80, 80, (u, v) => { const a = mix(-.3, PI + .3, v), q = 16; return V(46 + (u - .5) * 42 + 3, 44 + sin(a) * q + (u - .5) * -26, 34 + cos(a) * q); }, 3, { tile: 90 }), cloth(44, -4, 51, 42), cloth(42, 14, 17, 40)); bone('fold', 'napkin', V(46, -2, 51)); add('napkin', cloth(-2, -50, 52, 41)); add('rose', strip([V(28, -40, 54.5), V(68, -46, 54.5)], 3, V(0, 1, 0), { nv: 50 }));

  /* ---------- his face ---------- */
  bone('neck', 'body', V(21, 112)); add('jade', tube([V(20, 104), V(23, 130), V(27, 142)], turned([[0, 9], [1, 7.5]]), { seg: 50, sides: 70 }));
  // three corners to it, two of them eyes
  bone('head', 'neck', V(27, 142)); add('leaf', solid(170, 120, (v, a) => { const y = mix(-34, 24, v), w = table([[-34, 3], [-26, 10], [-6, 21], [10, 32], [20, 30], [24, 4]])(y), d = table([[-34, 3], [-24, 11], [0, 17], [16, 17], [24, 4]])(y); return V(34 + sin(a) * d - (y < 0 ? y * .18 : 0), 160 + y, cos(a) * w); }, { tile: 80 }));
  add('hair', solid(130, 70, (v, a) => { const b = v * PI * .5, q = cos(b); return V(29 + sin(a) * 17.5 * q, 171 + 15.5 * sin(b) - 2 * step(.5, 1, Math.abs(cos(a)) * q), 2 + cos(a) * 30 * q); }, { tile: 60 })); add('hair', tube([V(47, 176, 8), V(51, 174, 17), V(45, 170, 26)], turned([[0, 2], [.5, 5], [1, 1]]), { seg: 60, sides: 50 }));
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'R' : 'L'; eye(p, S, 'head', V(39, 169, s * 29), 17, V(.62, -.05, s * .78), { lid: 'jade', white: 'green', iris: .52 });
    bone(`feeler${S}`, 'head', V(46, 182, s * 7)); add('hair', tube([V(45, 180, s * 7), V(58, 210, s * 13), V(50, 246, s * 20)], turned([[0, 4.4], [1, 3]]), { seg: 60, sides: 40, cap: false })); bone(`whisk${S}`, `feeler${S}`, V(50, 246, s * 20)); add('hair', tube([V(50, 246, s * 20), V(32, 274, s * 27), V(4, 280, s * 32)], turned([[0, 3], [1, 1.4]]), { seg: 60, sides: 40, cap: false }));
    bone('head'); add('hair', tube([V(53, 144, s * 1.5), V(56, 143, s * 9), V(53, 148, s * 17), V(51, 154, s * 19)], turned([[0, 2.6], [.4, 3], [1, .5]]), { seg: 90, sides: 50 }));       // waxed, every morning
    bone(`jaw${S}`, 'head', V(46, 134, s * 5)); add('jade', tube([V(45, 137, s * 6), V(49, 128, s * 6), V(48, 122, s * 1)], turned([[0, 5], [1, 1.2]]), { seg: 50, sides: 40 }));
  }
  return finish();
}
