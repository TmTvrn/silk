// The lantern grub: a paper lantern with a worried face. Front view round x 440, three-quarter view round x 1224.
import { V, PI, sin, cos, abs, max, min, exp, sqrt, round, step, mix, noise, rnd, reseed, solid, shell, grid, cut, tube, turned, ball, hairs, spots, punch, rim, puppet, setDetail } from './workshop.js';

export const sheet = { file: 'lantern-grub', cx: 440, cy: 860, three: 1224, turn: 33, back: 1908, strips: [850, 1500], sets: ['grub', 'helpers'] };
const wool = { bump: .8, sheen: .12, sheenRoughness: .5, sheenColor: '#8a857c' };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes, paper: make('grub.paper', { worn: 'grub.scorched', bump: .7, vary: .5, lit: 1.35, roughness: 1.4 }), patch: make('grub.patch', { bump: .6, lit: .35, side: 2 }), scorched: make('grub.scorched', { bump: .6, lit: .35, side: 2 }), rib: make('grub.bamboo', { lit: .25 }),
  cloth: make('grub.cloth', { worn: 'grub.clothDyed', bump: .5, vary: .4 }), dyed: make('grub.clothDyed', { bump: .5 }), pale: make('grub.cloth', { bump: .4, glow: .1 }), ruff: make('grub.ruff', { bump: 0, vary: .2 }), mahogany: make('grub.mahogany', { worn: 'grub.mahoganyWorn', clearcoat: .3, clearcoatRoughness: .4 }),
  tassel: make('grub.tassel', { strand: true, vary: .8 }), limbs: make('grub.limbs', { worn: 'grub.mahoganyWorn', clearcoat: .1, clearcoatRoughness: .4, roughness: 1.3 }), wound: make('grub.wound'), claw: make('grub.mahoganyWorn'), felt: make('helpers.felt', wool), fuzz: make('helpers.felt', { bump: 0, vary: 0, color: '#ffffff' }),
});

const HOOPS = [[736, 104], [750, 122], [790, 164], [831, 194], [881, 214], [931, 223], [980, 216], [1030, 190], [1069, 150], [1092, 112], [1108, 86]];

export function build(mats, detail = 1) {
  setDetail(detail); reseed(67);
  const { at, bone, add, finish } = puppet('grub', sheet.cx, sheet.cy, mats), C = sheet.cx, w = PI / 6;

  /* ---------- lantern: twelve ribs, paper drawn flat between them ---------- */
  bone('lantern', 'root', at(C, 920));
  const bare = y => { let i = 0; while (i < HOOPS.length - 2 && y > HOOPS[i + 1][0]) i++; const [a, r] = HOOPS[i], [b, q] = HOOPS[i + 1], t = min(1, max(0, (y - a) / (b - a))); return [mix(r, q, t), t]; };
  const skinAt = (a, y, out = 0) => { const [r, t] = bare(y), q = ((a % w) + w) % w - w / 2, k = r * cos(w / 2) / cos(q) - 3.5 * sin(t * PI) * cos(q * 6) + out; return at(C + sin(a) * k, y, cos(a) * k); };
  const crease = (a, y) => 3 * (1 - abs(noise(sin(a) * 9, y * .035, cos(a) * 9))) ** 5 + 1.5 * noise(sin(a) * 14, y * .06, cos(a) * 14);
  add('paper', solid(144, 100, (v, a) => { const y = mix(1108, 736, v); return skinAt(a, y, crease(a, y) * sin(PI * bare(y)[1])); }, { tile: 260, shade: (u, v) => mix(.7, 1, step(0, .2, v)), wear: (u, v, p) => .5 * step(.35, 0, v) * step(-.1, .7, noise(p.x * .02, p.y * .02, p.z * .02)) }));
  for (let i = 0; i < 12; i++) add('rib', tube(HOOPS.map(([y]) => skinAt(i * w, y, .5)), 3.1, { seg: 60, sides: 8, tile: 80 }));
  for (const [y] of HOOPS.slice(1, -1)) { const p = []; for (let i = 0; i < 12; i++) for (const t of [0, .33, .67]) p.push(skinAt((i + t) * w, y, .2)); add('rib', tube(p, 1.7, { ring: true, seg: 144, sides: 6, tile: 80 })); }
  for (const [a, y, h, u, mat] of [[-.86, 878, 27, .10, 'patch'], [-.80, 825, 18, .07, 'patch'], [-.88, 980, 26, .10, 'patch'], [.10, 991, 22, .11, 'scorched'], [-.42, 1062, 18, .13, 'scorched'], [2.5, 890, 24, .1, 'patch']]) {
    const edge = (x, z) => 1 + .09 * noise(x * 9 + y, z * 9) ; add(mat, grid(cut(16), cut(16), (s, t) => { const x = s * 2 - 1, z = t * 2 - 1; return skinAt(a + x * u * edge(z, 3) + z * .012, y + z * h * edge(x, 7), 2.6); }, { tile: 120 }));
    for (let k = 0; k < 20; k++) { const q = k % 5 / 2.5 - .8, e = k < 10 ? 1 : -1, [x, z] = k % 10 < 5 ? [q, e] : [e, q]; add('rib', tube([skinAt(a + x * u * .88, y + z * h * .88, 3.6), skinAt(a + x * u * 1.06, y + z * h * 1.06, 2.4)], .9, { seg: 3, sides: 4 })); }
  }
  add('mahogany', solid(72, 26, (v, a) => { const y = mix(1143, 1102, v), k = (1 - abs(v * 2 - 1) ** 5) ** .3; return at(C + sin(a) * max(.1, 88 * k), y, cos(a) * max(.1, 88 * k)); }, { wear: (u, v, p) => .5 * step(.8, 1, v) }));

  /* ---------- tassel ---------- */
  bone('tassel', 'lantern', at(C, 1143)); add('tassel', tube([at(C - 4, 1138), at(C - 3, 1184)], 2.4, { sides: 7, tile: 40 }), tube([at(C + 4, 1138), at(C + 3, 1184)], 2.4, { sides: 7, tile: 40 })); add('mahogany', ball(at(C, 1192), 13, { wear: .5 }));
  add('tassel', ball(at(C, 1218), [15, 15, 15], { tile: 40 })); for (let i = 0; i < 5; i++) add('tassel', tube(Array.from({ length: 12 }, (_, k) => { const a = k / 12 * 2 * PI; return at(C + cos(a) * 13, 1233 + i * 3.4, sin(a) * 13); }), 2, { ring: true, seg: 30, sides: 6, tile: 40 }));
  bone('skirt', 'tassel', at(C, 1246)); for (let i = 0; i < 64; i++) { const a = i * 2.4, r = sqrt((i + .5) / 64), x = cos(a) * r, z = sin(a) * r, e = 1372 + rnd(-7, 5); add('tassel', tube([at(C + x * 13, 1240, z * 13), at(C + x * 21, 1275, z * 21), at(C + x * 25 + rnd(-2, 2), 1320, z * 25), at(C + x * 31 + rnd(-3, 3), e, z * 31)], t => 2.4 + .8 * step(.93, 1, t), { seg: 34, sides: 6, tile: 30 })); }

  /* ---------- four little legs ---------- */
  for (const s of [-1, 1]) for (const [n, z0, p] of [['Out', 6, [[84, 1114], [126, 1160], [108, 1200], [92, 1226], [95, 1252]]], ['In', 72, [[43, 1122], [55, 1168], [48, 1207], [41, 1232], [41, 1256]]]]) {
    const [a, b, c, d, e] = p.map(([x, y], i) => at(C + s * x, y, z0 + [0, 10, 8, 4, 8][i])), k = n + (s < 0 ? 'L' : 'R'), seg = (q, r, g, h, m = .3) => tube([q, r], turned([[0, g * .8], [.08, g], [.8, h], [.92, h * 1.1], [1, h * .85]]), { seg: 30, sides: 18, wear: t => m * step(.75, .95, t) });
    bone(`thigh${k}`, 'lantern', a); add('limbs', ball(a, 13), seg(a, b, 12.5, 11.5, .8), ball(b, 9.5)); bone(`shin${k}`, `thigh${k}`, b); add('limbs', seg(b.clone().lerp(c, .12), c, 10, 9, .8), ball(c, 7));
    bone(`foot${k}`, `shin${k}`, c); add('limbs', seg(c, d, 6.5, 7)); for (let i = 0; i < 4; i++) add('limbs', ball(d.clone().lerp(e, .1 + i * .28), [6.4 - i * .4, 5, 6.4 - i * .4], { nu: 16, nv: 10 })); for (const j of [-1, 1]) add('claw', tube([e, e.clone().add(V(j * 6, -6, 3)), e.clone().add(V(j * 5, -15, 4))], t => mix(3, .5, t), { seg: 12, sides: 8 }));
  }

  /* ---------- collar, ruff, head ---------- */
  bone('neck', 'lantern', at(C, 722, -20)); add('mahogany', solid(60, 24, (v, a) => { const k = max(.002, (1 - abs(v * 2 - 1) ** 3.2) ** .4); return at(C + sin(a) * 54 * k, mix(740, 689, v), -52 + cos(a) * 54 * k); }, { wear: (u, v) => .35 * step(.3, .5, v) }));
  const ruff = ball(at(C, 706, 14), [84, 32, 72], { bend: p => p.multiplyScalar(1 + .06 * noise(p.x * .05, p.y * .05, p.z * .05)), shade: .2 }); add('ruff', ruff); const some = spots(ruff); add('ruff', hairs(2600, () => { for (;;) { const s = some(); if (s.n.y < .75) return s; } }, 50, { r: 1, up: .7, lie: V(0, -.8, 0) }));
  bone('head', 'neck', at(C, 690, 30)); const hc = at(C, 617, 48), HR = [79, 72, 79], on = (x, y, o = 0) => { const Y = 617 - y, k = 1 + o / 79; return hc.clone().add(V(x, Y, 79 * sqrt(max(.01, 1 - (x / 79) ** 2 - (Y / 72) ** 2))).multiplyScalar(k)); };
  const skull = ball(hc, HR, { nu: 90, nv: 60, tile: 150, bend: p => p.multiplyScalar(1 + .018 * noise(p.x * .04, p.y * .04, p.z * .04)), shade: (u, v, p) => mix(.4, 1, step(-70, -30, p.y)) }); punch(skull, p => p.z > 0 && [-1, 1].some(s => Math.hypot(p.x - s * 38.5, p.y - 242) < 22)); add('felt', skull); add('fuzz', hairs(420, spots(skull), 13, { r: .45 }));
  add('felt', tube([on(-19, 663, -1), on(-8, 657, 0), on(8, 657, 0), on(19, 663, -1)], 3.4, { seg: 24, sides: 10, round: 1, shade: () => 1.5 }), tube([on(-17, 666, 0), on(0, 661, 0), on(17, 666, 0)], 1.6, { seg: 20, sides: 6, shade: () => .1 }));
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', e = at(C + s * 38.5, 618, 110); bone(`eye${k}`, 'head', e); add('glass', ball(e, 24.5, { nu: 44, nv: 30, shade: (u, v, p) => mix(.5, 1.02, step(0, 14, p.z)) })); add('pupil', grid(cut(30, 10), cut(8, 4), (u, v) => { const a = -u * 2 * PI, r = max(.002, v) * .55; return V(sin(a) * sin(r), cos(a) * sin(r), cos(r)).multiplyScalar(24.8).add(e); }, { loop: true }));
    bone('head'); add('felt', rim(a => on(s * 38.5 + sin(a) * 23.5, 618 - cos(a) * 23.5, -2), 3.2, { shade: () => 1.2 })); bone(`brow${k}`, 'head', on(s * 36, 590)); add('felt', tube([on(s * 12, 582, 1), on(s * 28, 584, 3), on(s * 46, 592, 3), on(s * 62, 604, 0)], turned([[0, 5], [.4, 7.5], [1, 3.5]]), { seg: 30, sides: 14, round: .8, shade: () => 1.5 }));
    // feathered feelers
    const root = at(C + s * 34, 562, 62), path = [root, at(C + s * 52, 521, 66), at(C + s * 92, 483, 62), at(C + s * 140, 467, 54), at(C + s * 199, 464, 44)]; bone(`feeler${k}`, 'head', root); add('wound', tube(path, t => mix(3, 1.3, t), { seg: 60, sides: 8, tile: 30 }));
    for (let i = 0; i < 25; i++) { const f = (.14 + i / 25 * .84) * 4, j = min(3, Math.floor(f)), a = path[j].clone().lerp(path[j + 1], f - j), d = path[j + 1].clone().sub(path[j]).normalize(), len = 31 * sin(PI * mix(.12, .93, i / 24)) ** .6; const cat = (g) => { const p = path[max(0, j - 1)], q = path[min(4, j + 2)], t = f - j; return .5 * (2 * path[j][g] + (path[j + 1][g] - p[g]) * t + (2 * p[g] - 5 * path[j][g] + 4 * path[j + 1][g] - q[g]) * t * t + (3 * path[j][g] - p[g] - 3 * path[j + 1][g] + q[g]) * t ** 3); }; a.set(cat('x'), cat('y'), cat('z')); const n = V(-d.y * s, d.x * s, 0); for (const [o, l] of [[1, len], [-1, len * .75]]) add('wound', tube([a, a.clone().addScaledVector(n, o * l).addScaledVector(d, l * .3)], t => mix(1.15, .7, t), { seg: 6, sides: 5, tile: 30 })); }

    /* arms, resting on the paper */
    const A = (x, y, z) => at(C + s * x, y, z), sh = A(50, 694, 84), el = A(104, 742, 112), wr = A(58, 768, 158), pm = A(39, 780, 170), arm = (q, r, g, h) => tube([q, r], turned([[0, g * .8], [.1, g], [.82, h], [.93, h * 1.12], [1, h * .8]]), { seg: 30, sides: 18, wear: t => .7 * step(.8, .97, t) });
    bone(`arm${k}`, 'neck', sh); add('limbs', ball(sh, 11), arm(sh, el, 11, 10), ball(el, 9.5, { wear: .3 })); bone(`fore${k}`, `arm${k}`, el); add('limbs', arm(el, wr, 9.5, 7.5), ball(wr, 6.5));
    bone(`hand${k}`, `fore${k}`, wr); add('limbs', ball(pm, [15, 11, 8], { turn: [.5, 0, s * .55] })); [[10, 802, 184], [17, 809, 185], [27, 811, 186], [14, 784, 182]].forEach(([x, y, z], i) => { const b = i === 3 ? A(36, 773, 176) : A(31 + i * 6, 787 + i * 2, 175), t = A(x, y, z), m = b.clone().lerp(t, .5).add(V(0, 2, 3)); bone(`finger${i}${k}`, `hand${k}`, b); add('limbs', tube([b, m], turned([[0, 3.8], [.8, 4], [1, 3.4]]), { seg: 10, sides: 12, wear: () => .3 }), tube([m, t], turned([[0, 3.6], [.5, 3.6], [1, 1.4]]), { seg: 12, sides: 12 })); });

    /* ---------- cloth wings, sewn on wire ---------- */
    const wing = (name, root, e, bulge, n, spot, z1, back) => {
      const z0 = -92, tip = v => { const f = v * (e.length - 1), i = min(e.length - 2, Math.floor(f)), t = f - i, q = [e[i], e[i + 1]]; return [mix(q[0][0], q[1][0], t), mix(q[0][1], q[1][1], t)]; };
      const flat = (u, v, z = 0) => { let [x, y] = tip(v); const dent = 13 * abs(sin(v * n * PI)) ** .8 * u ** 8; const dx = x - root[0], dy = y - root[1], l = Math.hypot(dx, dy); x = root[0] + dx * u * (1 - dent / l); y = root[1] + dy * u * (1 - dent / l) + (v - .5) * 22 * (1 - u); const b = sin(PI * u ** .9) * (bulge * (1 - v) ** 2 - back * v ** 3), m = V(-dy / l, dx / l); return at(C + s * (x + dy / l * b), y - dx / l * b, mix(z0, z1, u) + 7 * sin(v * n * PI) * u * .5 + 5 * noise(u * 3, v * 5) + z); };
      bone(name + k, 'neck', at(C + s * root[0], root[1], z0)); const O = spot, wave = (u, v) => max(exp(-(((u - .70 - .035 * sin(v * n * 2 * PI) - .02 * noise(v * 13)) / .035) ** 2)) * .75, exp(-(((u - .9 - .02 * sin(v * n * 2 * PI)) / .045) ** 2)) * .6, .5 * step(.25, 0, u));
      const cloth = shell(70, 90, (u, v) => flat(mix(.03, 1, u), v), 5, { tile: 120, lip: .015, wear: (u, v) => wave(u, v), shade: (u, v) => 1 - .22 * abs(cos(v * n * PI)) ** 14 }); add('cloth', cloth);
      for (let i = 0; i <= n; i++) add('dyed', tube([.04, .3, .6, .97].map(u => flat(u, min(.995, max(.005, i / n)))), t => mix(3.4, 2, t), { seg: 40, sides: 8 }));
      const rim = tube(Array.from({ length: n * 8 + 1 }, (_, i) => flat(.995, i / (n * 8))), 4.6, { seg: n * 16, sides: 8, shade: () => 1.15 }); add('pale', rim, hairs(260, spots(rim), 9, { r: .6 }));
      for (const f of [1, -1]) { const p = flat(O[0], O[1], f * 2.5), t = [0, 0, s * O[2]]; add('dyed', ball(p, [17, 23, 2.6], { turn: t, shade: .5 })); add('pale', ball(p.clone().add(V(0, 0, f * 1.4)), [10, 14, 2.4], { turn: t })); add('dyed', ball(p.clone().add(V(0, 0, f * 2.8)), [4, 7, 1.6], { turn: t, shade: 1.1 })); }
      for (let i = 1; i < 34; i++) { const u = i / 35, a = flat(u, .004, -5), b = flat(u + .012, .045, -5); add('pale', tube([a, b], 1.5, { seg: 4, sides: 5, shade: () => .85 })); }
    };
    wing('wing', [52, 702], [[380, 343], [356, 398], [346, 452], [341, 500], [334, 542], [320, 588], [302, 632], [282, 674], [264, 699]], 72, 8, [.6, .36, .9], -112, 4);
    wing('hind', [50, 722], [[252, 750], [274, 782], [272, 832], [254, 884], [204, 912], [160, 900]], 14, 5, [.74, .36, .8], -175, 18);
  }
  return finish();
}
export const flex = [['lantern', 'z', .05, 1.1], ['head', 'y', .35, .9], ['head', 'z', .12, 1.3], ['wingL', 'y', .45, 6], ['wingR', 'y', -.45, 6], ['hindL', 'y', .4, 6, .1], ['hindR', 'y', -.4, 6, -.1], ['feelerL', 'z', .12, 2.3], ['feelerR', 'z', -.12, 2.3], ['tassel', 'z', .12, 1.7], ['skirt', 'z', .1, 1.7], ['browL', 'z', .12, 2], ['browR', 'z', -.12, 2], ['armL', 'z', -.12, 1.8], ['armR', 'z', .12, 1.8], ['thighOutL', 'z', .2, 3], ['thighOutR', 'z', -.2, 3], ['thighInL', 'z', .12, 3.3], ['thighInR', 'z', -.12, 3.3], ['shinOutL', 'z', .2, 3.4], ['shinOutR', 'z', -.2, 3.4]];
