// The Lodger: a flea who has not paid since the spring, in the coat he came in. Side view, facing +x, with the wall behind him at -80.
// Two of his feet hold on to it, two dangle, and the last two have his suitcase and his hat.
import { V, PI, sin, cos, sqrt, step, mix, table, noise, tube, turned, ball, block, shell, solid } from './workshop.js';
import { button, dull, eye, facing, fitting, strip, wardrobe } from './tailoring.js';

export const sheet = { sets: ['gentleman', 'guests', 'minions', 'silkworm', 'grub'] };
export const surfacesFor = paints => {
  const { make } = paints;
  return {
    ...wardrobe(paints), tweed: make('guests.tweed', { color: '#ffffff', sheen: .25, sheenColor: '#ffe9d0' }), collar: make('grub.clothDyed', { color: '#ffd9b8' }), lining: make('guests.crimson', { color: '#c98f8f' }),
    skin: make('gentleman.leather', { color: '#fff0e0', roughness: .8, bump: .6, glow: .25, clearcoat: .3 }), ruff: make('grub.ruff', { color: '#fff0e0' }), knit: make('minions.knit', { color: '#fff3e4' }), rust: make('silkworm.amber', { color: '#ffc27a' }),
    hat: make('gentleman.hatWorn', { color: '#ffffff', sheen: .3, sheenColor: '#cfc4b4' }), band: make('guests.crimson', { color: '#ffb0b0' }), cream: make('guests.bandage', { color: '#fff4e4' }), wine: make('guests.crimson', { color: '#ffb4b4' }), glove: make('gentleman.linen', { color: '#fff1df' }),
    leather: make('gentleman.leatherWorn', { color: '#ffd2ac', roughness: .8 }), brass: dull(make('gentleman.brass', { color: '#ffe2a8' }), .7), label: make('gentleman.label', { color: '#fff6e0' }), wing: make('minions.mothWing', { color: '#fff6e8' }), sting: make('minions.ember', { color: '#ffb0a0', glow: .5, roughness: .4 }), dark: make('silkworm.inside', { bump: 0 }),
  };
};

/** The coat from the collar to the waist: height, middle, half of it along x and half across. */
const COAT = table([[-128, -16, 66, 46], [-100, -14, 60, 44], [-60, -10, 50, 40], [-20, -4, 44, 36], [20, 0, 41, 35], [52, 8, 36, 32], [74, 16, 25, 24], [86, 20, 20, 19]]);
const round = (y, a, out = 0) => { const [x, r, d] = COAT(y); return V(x + cos(a) * (r + out), y, sin(a) * (d + out)); };

export function build(mats, detail = 1) {
  const p = fitting('lodger', mats, detail, 13), { add, bone, finish } = p;
  /** A striped stocking, ring by ring. */
  const stocking = (a, b, r, n) => { const f = turned(r); for (let i = 0; i < n; i++) add(i % 2 ? 'cream' : 'wine', tube([a.clone().lerp(b, i / n), a.clone().lerp(b, (i + 1) / n)], t => f((i + t) / n), { seg: 1, sides: 70, cap: false, tile: 50 })); };
  const foot = (c, d, big) => { add('cream', facing(ball(V(0, 0, 9 * big), [7 * big, 6 * big, 14 * big], { nu: 100, nv: 60, tile: 50 }), d).translate(c.x, c.y, c.z)); add('skin', ball(c.clone().addScaledVector(d, 22 * big), 3.4 * big, { nu: 60, nv: 40 })); };       // and a toe through the end of it

  /* ---------- him, and what he has on under the coat ---------- */
  bone('body', 'root', V(-4, -20)); add('knit', ball(V(6, 4), [35, 60, 29], { nu: 150, nv: 110, tile: 80 })); for (let i = 0; i < 4; i++) button(p, V(39 - Math.abs(i - 1.2) * 1.6, 34 - i * 17, 5), 5, V(1, 0, .4), 'brass');
  const open = (y0, y1, a0, a1, o = {}) => shell(o.nu ?? 200, o.nv ?? 70, (u, v) => { const a = mix(a0, a1, u), y = mix(y0, y1, v) + (o.ragged ? 7 * noise(a * 4, o.ragged) * step(.6, 1, v) : 0); return round(y, a, (o.out ?? 0) + 2.6 * noise(a * 3, y * .03) + (o.fold ?? 0) * sin(a * 7) * v); }, 5, { tile: 60, ...o });
  add('tweed', open(82, -26, .62, 2 * PI - .62, { fold: 1.6 }));
  for (const s of [-1, 1]) add('collar', shell(80, 80, (u, v) => { const y = mix(84, 14, v), w = .62 - .5 * sin(v * PI) ** .8 * u; return round(y, s * mix(.62, w, u) * 1.0, 3 + 4 * sin(u * PI)); }, 4, { tile: 60 }));
  add('collar', shell(150, 80, (u, v) => { const a = mix(.75, 2 * PI - .75, u), h = 26 * sin(u * PI) ** .5; return round(80, a, 2 + 11 * v).add(V(-6 * v, h * v)); }, 5, { tile: 60 }));

  // the skirts of it: three pieces of two joints each, so that they can fly
  for (const [i, [a0, a1]] of [[.7, 2.4], [2.1, 4.2], [3.9, 5.58]].entries()) {
    const m = (a0 + a1) / 2; bone(`tail${i}`, 'body', round(-20, m)); add('tweed', open(-14, -72, a0, a1, { out: i === 1 ? 2 : 0, fold: 3, nu: 90, nv: 80 }));
    bone(`hem${i}`, `tail${i}`, round(-66, m)); add('tweed', open(-62, -122 - (i === 1 ? 8 : 0), a0, a1, { out: i === 1 ? 2 : 0, fold: 5, nu: 100, nv: 80, ragged: i + 2 })); add('lining', open(-66, -112, a0 + .1, a1 - .1, { out: -5, fold: 5, nu: 80, nv: 60 }));
  }
  // what the moths have had, and what he did about some of it
  const hole = (y, a, r, on) => { bone(on); const c = round(y, a, 5), n = V(cos(a), .1, sin(a)); add('dark', facing(ball(V(), [r, r * .8, 1.6], { nu: 80, nv: 50 }), n).translate(c.x, c.y, c.z)); add('cream', facing(tube(Array.from({ length: 9 }, (_, i) => V(cos(i / 4.5 * PI) * r * (1 + .2 * (i % 2)), sin(i / 4.5 * PI) * r * .85, 1)), 1.1, { ring: true, seg: 90, sides: 30 }), n).translate(c.x, c.y, c.z)); };
  hole(40, 1.75, 7, 'body'); hole(8, 2.25, 9, 'body'); hole(30, -1.9, 8, 'body'); hole(-2, -1.35, 6, 'body'); hole(-52, 1.5, 7, 'tail0'); hole(-84, 1.9, 10, 'hem0'); hole(-50, -1.7, 9, 'tail2'); hole(-92, -1.4, 8, 'hem2'); hole(-90, 3, 11, 'hem1');
  for (const s of [-1, 1]) { bone('body'); const c = round(-8, s * 1.25, 5); add('rust', facing(block(V(0, 0, 0), [12, 13, 2.5], 2, { n: 2 })[2], V(cos(1.25), 0, s * sin(1.25))).translate(c.x, c.y, c.z)); }

  /* ---------- his head: a long face, and it has been a long year ---------- */
  bone('head', 'body', V(20, 84)); add('skin', solid(150, 110, (v, a) => { const y = mix(-30, 34, v), k = sqrt(Math.max(0, 1 - ((y - 3) / 33) ** 2)), nose = 13 * step(10, -24, y) * step(.5, 1, sin(a)); return V(36 + sin(a) * (27 * k + nose), 104 + y, cos(a) * 24 * k); }, { tile: 90 }));
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'R' : 'L'; eye(p, S, 'head', V(51, 112, s * 14), 11.5, V(.8, 0, s * .8), { lid: 'skin' }); add('ruff', tube([V(56, 127, s * 7), V(60, 126, s * 14), V(54, 120, s * 23)], turned([[0, 2.6], [.4, 3.6], [1, .8]]), { seg: 60, sides: 40 }));       // brows
    bone('head'); add('skin', tube([V(58, 100, s * 8), V(59, 97, s * 15), V(53, 100, s * 21)], 2.6, { seg: 60, sides: 40, shade: () => .7 }));       // and bags
    bone(`tash${S}`, 'head', V(62, 92, s * 3)); add('ruff', tube([V(61, 93, s * 2), V(66, 86, s * 9), V(62, 72, s * 15), V(60, 62, s * 14)], turned([[0, 5], [.35, 9], [.75, 6], [1, 1]]), { seg: 90, sides: 60, tile: 60 }));
  }
  bone('beak', 'head', V(59, 90)); add('sting', tube([V(59, 90), V(66, 66), V(68, 36)], turned([[0, 6], [.5, 3.6], [1, .6]]), { seg: 70, sides: 50 }));
  bone('scarf', 'body', V(12, 82)); add('rust', tube(Array.from({ length: 10 }, (_, i) => V(20 + cos(i / 5 * PI) * 25, 82 + 4 * cos(i / 5 * PI), sin(i / 5 * PI) * 24)), t => 9 + sin(t * 30) * .8, { ring: true, seg: 170, sides: 70, tile: 60 }));
  const ends = [V(0, 80, 24), V(-16, 48, 33), V(-20, 8, 37)]; for (let i = 0; i < 2; i++) { bone(`scarf${i}`, i ? 'scarf0' : 'scarf', ends[i]); add('rust', strip([ends[i], ends[i].clone().lerp(ends[i + 1], .5).add(V(-3, 0, 2)), ends[i + 1]], 19, V(1, .2, 0).normalize(), { tile: 60, nv: 60 })); }
  for (let i = 0; i < 5; i++) add('cream', tube([V(-28 + i * 4, 9, 37), V(-30 + i * 5, -5, 38)], 1.6, { seg: 1, sides: 30, cap: false }));

  bone('hat', 'head', V(30, 130)); const brim = a => 41 + 3 * sin(a * 2 + .6), felt = ([x, y, z]) => V(30 + x * .985 + y * .17 - 4, 132 + y - x * .1, z);
  add('hat', solid(170, 100, (v, a) => { const b = v * PI * .5, q = 31 * cos(b) ** .55, dent = 5 * step(.5, 1, v) * step(.2, 1, sin(a)); return felt([sin(a) * q, 40 * sin(b) ** .8 - dent, cos(a) * q * .92]); }, { tile: 70 }), shell(180, 70, (u, v) => { const a = u * 2 * PI, q = mix(28, brim(a), v); return felt([sin(a) * q, 2 + 7 * v * v * Math.abs(cos(a)) - 3 * v, cos(a) * q * .9]); }, 4, { tile: 70, open: 'lr' }));
  add('band', solid(130, 60, (v, a) => { const b = v * 2 * PI, q = 31.5 + 1.6 * cos(b); return felt([sin(a) * q, 9 + 5.5 * sin(b), cos(a) * q * .92]); })); add('label', facing(block(V(0, 0, 0), [8, 6, .8], .6, { n: 2 })[2], V(.3, .1, 1)).translate(36, 146, 31)); bone('hat'); add('dark', ball(felt([16, 30, 20]), [6, 5, 3], { nu: 70, nv: 40 }));

  // a clothes moth, who has been with him a long time
  bone('moth', 'hat', V(8, 170, 14)); add('ruff', ball(V(8, 170, 14), [10, 4, 4], { nu: 80, nv: 50 })); for (const s of [-1, 1]) { bone(`wing${s > 0 ? 'R' : 'L'}`, 'moth', V(8, 172, 14 + s * 2)); add('wing', shell(60, 60, (u, v) => V(15 - 25 * v * (1 - .1 * u), 173 + 3 * sin(u * PI), 14 + s * (1 + u * 19 * sin(.35 + v * 2))), 1.6, { tile: 60 })); }

  /* ---------- six of these ---------- */
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'R' : 'L';
    // the pair he leaps with
    const hip = V(-12, -42, s * 24), knee = V(34, -84, s * 40), heel = V(-58, -124, s * 32); bone(`thigh0${S}`, 'body', hip); add('collar', tube([hip, knee], turned([[0, 15], [.3, 19], [1, 11]]), { seg: 70, sides: 80, round: 1, tile: 60 })); bone(`shin0${S}`, `thigh0${S}`, knee); add('rust', facing(block(V(0, 0, 0), [8, 7, 2], 1.4, { n: 2 })[2], V(.6, .3, s)).translate(knee.x - 2, knee.y + 4, knee.z + s * 10)); stocking(knee, heel, [[0, 10], [.25, 11], [1, 6]], 7); bone(`foot0${S}`, `shin0${S}`, heel); foot(heel, V(-.62, -.78, 0), 1.1);
    // the pair that has nothing to do
    const h1 = V(6, -52, s * 18), k1 = V(44, -66, s * 27), f1 = V(38, -122, s * 26); bone(`thigh1${S}`, 'body', h1); add('collar', tube([h1, k1], turned([[0, 11], [1, 9]]), { seg: 50, sides: 70, round: 1 })); bone(`shin1${S}`, `thigh1${S}`, k1); stocking(k1, f1, [[0, 8], [.3, 9], [1, 5]], 6); bone(`foot1${S}`, `shin1${S}`, f1); foot(f1, V(.75, -.66, 0), .9);
    // and his hands
    const sh = V(14, 56, s * 28), el = s > 0 ? V(44, 18, 42) : V(50, 22, -46), wr = s > 0 ? V(76, -4, 38) : V(58, 62, -34); bone(`arm${S}`, 'body', sh); add('tweed', tube([sh, el], turned([[0, 15], [1, 13]]), { seg: 60, sides: 80, round: 1, tile: 60 })); add('rust', ball(el.clone().add(V(-6, -2, s * 5)), [8, 9, 8], { nu: 70, nv: 50 }));
    bone(`fore${S}`, `arm${S}`, el); const cuff = el.clone().lerp(wr, .55); add('tweed', tube([el, cuff], turned([[0, 13], [1, 14.5]]), { seg: 40, sides: 80, tile: 60 })); stocking(el.clone().lerp(wr, .4), wr, [[0, 8], [1, 6]], 4);
    bone(`hand${S}`, `fore${S}`, wr); add('glove', ball(wr, [9, 9, 8], { nu: 90, nv: 60 })); for (let i = 0; i < 3; i++) add('glove', tube(s > 0 ? [wr.clone().add(V(5, -3, i * 5 - 5)), wr.clone().add(V(7, -12, i * 5 - 5)), wr.clone().add(V(-1, -13, i * 5 - 5))] : [wr.clone().add(V(-2, 4, i * 5 - 5)), wr.clone().add(V(-4, 16, i * 5 - 5))], 3, { seg: 10, sides: 40, round: 0 }));
  }

  /* ---------- everything he owns ---------- */
  const C = V(78, -56, 38), box = (half, r, at = V()) => block(C.clone().add(at), half, r, { n: 3, tile: 90 }); bone('case', 'handR', V(76, -14, 38)); add('leather', box([42, 29, 12], 5)); add('brass', box([43, 1.6, 13], 1)); for (const x of [-24, 24]) add('skin', box([4, 30, 13.2], 1.5, V(x, 0, 0))); for (const x of [-39, 39]) for (const y of [-26, 26]) add('brass', ball(C.clone().add(V(x, y, 0)), [6, 6, 13.6], { nu: 60, nv: 50 }));
  add('dark', tube([V(64, -26, 38), V(66, -15, 38), V(90, -15, 38), V(92, -26, 38)], 3.6, { seg: 100, sides: 50 })); for (const [x, y, t, m, w] of [[-8, 8, .2, 'label', 9], [8, -8, -.3, 'cream', 10], [-6, -14, .1, 'wine', 6]]) add(m, block(V(0, 0, 0), [w, w * .7, .8], .6, { n: 2, turn: [0, 0, t] })[2].translate(C.x + x, C.y + y, C.z + 13), block(V(0, 0, 0), [w, w * .7, .8], .6, { n: 2, turn: [0, 0, t] })[3].translate(C.x - x, C.y + y, C.z - 13));
  bone('sock', 'case', V(118, -60, 38)); add('cream', tube([V(116, -56, 38), V(130, -64, 38)], 6, { seg: 1, sides: 60 })); add('wine', tube([V(130, -64, 38), V(136, -78, 38)], 6, { seg: 1, sides: 60, round: 1 }));
  return finish();
}
