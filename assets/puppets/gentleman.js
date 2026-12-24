// The gentleman, a beetle in a bowler hat. Measured from his sheet: front view round x 445, three-quarter view round x 1140.
import * as THREE from 'three';
import { V, PI, sin, cos, abs, max, min, exp, sqrt, sign, step, mix, clamp, table, noise, rnd, reseed, solid, shell, grid, cut, tube, turned, ball, block, pins, hairs, spots, punch, puppet, setDetail } from './workshop.js';

export const sheet = { file: 'gentleman', cx: 445, cy: 860, three: 1140, turn: 40, back: 1747, sets: ['gentleman'] };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes,
  lacquer: make('gentleman.lacquer', { worn: 'gentleman.lacquerWorn', roughness: 1.6, clearcoat: .5, clearcoatRoughness: .26, specularIntensity: .3, bump: 1, coat: .9, vary: .8 }),
  head: make('gentleman.head', { roughness: .8, clearcoat: .3, clearcoatRoughness: .3, bump: .7, vary: .8 }),
  limbs: make('gentleman.limbs', { roughness: .9, clearcoat: .12, clearcoatRoughness: .4, vary: .8 }),
  linen: make('gentleman.linen', { bump: .5, vary: .25 }), hat: make('gentleman.hat', { worn: 'gentleman.hatWorn', bump: .6, sheen: .3, sheenRoughness: .6 }), band: make('gentleman.band', { bump: .8 }),
  brass: make('gentleman.brass', { roughness: .9 }), leather: make('gentleman.leather', { worn: 'gentleman.leatherWorn', bump: .4, roughness: 1.1, clearcoat: .15, clearcoatRoughness: .4 }), label: make('gentleman.label', { bump: .6 }),
});

// Half-width, depth forward and depth back at each height
const TORSO = table([[585, 30, 25, 40], [610, 62, 45, 80], [650, 95, 74, 110], [700, 120, 102, 130], [750, 130, 122, 145], [800, 140, 139, 155], [850, 148, 153, 165], [900, 156, 166, 172], [950, 165, 176, 175], [1000, 168, 180, 175], [1050, 158, 171, 165], [1090, 132, 146, 135], [1120, 95, 106, 95], [1142, 50, 58, 50], [1153, .5, .5, .5]]);
const CASE = table([[545, 12, 14], [562, 62, 55], [585, 97, 85], [610, 122, 112], [640, 140, 142], [668, 149, 158], [700, 153, 174], [750, 163, 197], [850, 182, 218], [950, 194, 232], [1000, 193, 236], [1050, 178, 228], [1100, 143, 188], [1140, 85, 125], [1163, 14, 30]]);
const VEST = table([[655, 58], [675, 82], [700, 95], [750, 103], [800, 110], [850, 116], [900, 124], [950, 132], [1000, 135], [1040, 128], [1070, 112], [1095, 86], [1112, 48], [1120, 2]]);
const Z = -70;                                              // the middle of his body, behind the middle of his head

export function build(mats, detail = 1) {
  setDetail(detail); reseed(11);
  const { at, bone, add, finish, bones, root } = puppet('gentleman', sheet.cx, sheet.cy, mats), C = sheet.cx, X = V(1, 0, 0);
  const front = (x, y) => { const [a, b] = TORSO(y); return at(C + x, y, Z + b * sqrt(max(0, 1 - (x / a) ** 2))); };

  bone('body', 'root', at(C, 1130, Z));
  /* ---------- torso, with a groove round the waistcoat ---------- */
  const vestEdge = (x, y) => y < 655 || y > 1120 ? 99 : abs(abs(x) - VEST(y));
  add('lacquer', solid(130, 120, (v, a) => { const y = mix(1153, 585, .5 - .5 * cos(v * PI)), [w, f, b] = TORSO(y); return at(C + sin(a) * w, y, Z + cos(a) * (cos(a) > 0 ? f : b)); }, { tile: 200,
    shade: (u, v, p) => { const x = p.x, y = sheet.cy - p.y; return (p.z > Z ? mix(.45, 1, step(2, 16, vestEdge(x, y))) : 1) * mix(.35, 1, step(640, 730, y + abs(x) * .4)); },
    wear: (u, v, p) => { const x = p.x, y = sheet.cy - p.y; return p.z > Z ? exp(-(((vestEdge(x, y) - 9) / 5) ** 2)) * (.45 + .6 * noise(x * .05, y * .05, 3)) : 0; } }));
  // the rolled edge he is laced into
  const rim = []; for (let i = 0; i <= 60; i++) { const y = mix(664, 1119, sin(i / 60 * PI / 2)); rim.push([VEST(y) + 3, y]); }
  const loop = [...rim.map(([x, y]) => front(-x, y)), ...rim.slice(0, -1).reverse().map(([x, y]) => front(x, y))];
  add('lacquer', tube(loop, 6.5, { seg: 160, sides: 10, wear: (t, u, p) => .5 + .5 * noise(p.x * .06, p.y * .06, p.z * .06) }));

  /* ---------- waistcoat ---------- */
  const cloth = (x, y) => { const p = front(x, y), s = x / max(1, VEST(y)), n = V(x / 165 * .8, 0, 1).normalize(); return p.addScaledVector(n, 6 * (1 - min(1, abs(s)) ** 10) + .5 + 1.6 * noise(x * .02, y * .035, 1) + 2.2 * exp(-(((y - 997 + (x + 100) * .12) / 7) ** 2)) * step(-60, -110, x) + 2 * exp(-(((y - 992 - (x - 100) * .1) / 6) ** 2)) * step(80, 125, x)); };
  for (const s of [-1, 1]) add('linen', grid(cut(46, 8), cut(120, 14), (u, v) => { const y = mix(656, 1119.6, v), w = VEST(y), x = s < 0 ? mix(-w, 6, u) : mix(-6, w, u), p = cloth(x, y); if (s < 0) p.z += 3.5 * step(-20, 2, x); else p.z -= 3 * step(14, -4, x); return p; }, { tile: 130, shade: (u, v, p) => mix(.55, 1, step(0, .07, s < 0 ? u : 1 - u)) * mix(.45, 1, step(668, 705, sheet.cy - p.y)) * (s < 0 ? 1 : mix(.72, 1, step(6, 20, p.x))) }));
  // the running stitch that closes it, and five horn buttons
  const seam = y => { const p = cloth(6.5, y); p.z += 1.5; return p; };
  for (let y = 668; y < 1096; y += 13.4) { const a = seam(y), b = seam(y + 11.5), m = a.clone().lerp(b, .5); m.z += 4; m.x += 2.2; add('black', tube([a, m, b], 1.9, { seg: 8, sides: 6 })); }
  for (const y of [717, 784, 853, 923, 997]) {
    const c = cloth(23, y); c.z += 2; const g = solid(24, 14, (v, a) => { const r = [0.01, 10, 10.6, 10, 7.6, 6.6, 0.01], z = [0, 0, 2.5, 5, 5, 3.4, 3.2], k = v * 6, i = min(5, Math.floor(k)); const q = mix(r[i], r[i + 1], k - i); return V(sin(a) * q, cos(a) * q, mix(z[i], z[i + 1], k - i)); }, { tile: 40, flip: true, wear: () => .3 });
    add('limbs', g.rotateX(y < 800 ? -.22 : y > 950 ? .12 : 0).translate(c.x, c.y, c.z)); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add('dark', ball(V(c.x + i * 2.4, c.y + j * 2.4, c.z + 3.2), [1.3, 1.3, .8], { nu: 8, nv: 5 }));
  }

  /* ---------- shield behind the neck, and the two wing cases, hinged to it ---------- */
  const back = (a, y, out = 0) => { const [w, b] = CASE(y); return at(C + sin(a) * (w + out), y, Z - cos(a) * (b + out)); };   // a: 0 is the middle of his back
  const rub = (k, f = .035) => (u, v, p) => { const e = min(u, 1 - u) * k, d = min(v, 1 - v) * k * 1.5; return exp(-((min(e, d) / .7) ** 2)) * (.62 + .7 * noise(p.x * f, p.y * f, p.z * f)); };
  add('lacquer', shell(90, 40, (u, v) => { const y = mix(550, 664, v); return back((u - .5) * 2 * 1.62, y, -5 - 3 * step(.8, 1, v) + .8 * noise(u * 9, v * 5)); }, 13, { tile: 200, lip: .06, inside: .5, wear: rub(26) }));
  add('lacquer', shell(24, 16, (u, v) => back((u - .5) * .42 * (1 - v * .97), mix(666, 704, v), -7), 10, { lip: .2, tile: 200, wear: () => .15 }));   // the small triangle between them
  for (const s of [-1, 1]) {
    const h = back(s * .62, 650, 5);
    bone(`case${s < 0 ? 'L' : 'R'}`, 'body', back(s * .55, 660, 8));
    add('lacquer', shell(70, 130, (u, v) => { const y = mix(668, 1161, v), k = .22 * (1 - step(668, 706, y)), a0 = .012 + k, a1 = 1.72 - .25 * step(.8, 1, v); const a = mix(a0, a1, u); return back(s * a, y, -9 + 4 * sin(PI * clamp(u)) ** .6); }, 14, { tile: 210, lip: .045, inside: .5, wear: rub(30) }));
    // the hinge: two brass leaves, a barrel, four screws
    const n = V(sin(s * .62) * .9, .22, -cos(.62)).normalize(), side = V(-n.z, 0, n.x).normalize(), up = n.clone().cross(side).normalize();
    const put = (i, j, k = 0) => h.clone().addScaledVector(side, i).addScaledVector(up, j).addScaledVector(n, k), turn = [0, Math.atan2(n.x, n.z), 0];
    for (const j of [-1, 1]) { if (j === -1) bone(`case${s < 0 ? 'L' : 'R'}`); else bone('body'); add('brass', block(put(0, j * 12.5, -3), [21, 11, 2.2], 1.6, { n: 8, tile: 60, turn })); for (const i of [-1, 1]) add('brass', ball(put(i * 13, j * 14, -.5), [4, 4, 2.4], { nu: 12, nv: 8, turn, wear: 1 })); }
    bone('body'); add('brass', tube([put(-22, 0, 1), put(22, 0, 1)], turned([[0, 4.5], [.32, 4.5], [.33, 3.8], [.35, 4.6], [.65, 4.6], [.66, 3.8], [.68, 4.5], [1, 4.5]]), { seg: 40, sides: 12, tile: 60 }));
  }

  /* ---------- limbs: turned wood, a fork at every joint, a brass pin through it ---------- */
  const worn = ends => (t, u, p) => max(...ends.map(e => exp(-(((t - e) / .05) ** 2)))) * (.6 + .5 * noise(p.x * .08, p.y * .08, p.z * .08));
  const limb = (a, b, r0, r1, belly = 1.12) => {
    const d = b.clone().sub(a).normalize();
    return tube([a, b], turned([[0, r0 * .8], [.035, r0], [.3, r0 * belly], [.7, mix(r0, r1, .75)], [.965, r1], [1, r1 * .82]]), { seg: 44, sides: 22, tile: 110, shade: t => mix(.6, 1, step(0, .06, t)) * mix(.6, 1, step(1, .94, t)), wear: worn([.02, .98]) });
  };
  const knuckle = (p, d1, d2, r) => {                       // two cheeks from above, a tongue from below, the pin
    const ax = d1.clone().cross(d2); if (ax.length() < .05) ax.set(0, 0, 1).cross(d1); ax.normalize();
    return { ax, tongue: [ball(p, r * .82, { nu: 20, nv: 14 }), tube([p, p.clone().addScaledVector(d2, r * 1.3)], r * .62, { seg: 4, sides: 12 })], cheeks: [-1, 1].map(s => tube([p.clone().addScaledVector(d1, -r * 1.3).addScaledVector(ax, s * r * .72), p.clone().addScaledVector(d1, r * .35).addScaledVector(ax, s * r * .72)], turned([[0, r * .4], [.8, r * .38], [1, r * .2]]), { seg: 8, sides: 10 })), pin: pins(p, ax, r * 1.12, r * .24) };
  };
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', A = (x, y, z) => at(C + s * x, y, z);
    const sh = A(124, 742, -22), el = A(230, 851, -46), wr = A(312, 937, -24), d1 = el.clone().sub(sh).normalize(), d2 = wr.clone().sub(el).normalize();
    bone(`arm${k}`, 'body', sh);
    add('limbs', ball(sh.clone().addScaledVector(d1, -3), 21.5, { nu: 26, nv: 18 }), limb(sh, el.clone().addScaledVector(d1, -8), 21, 20, 1.02)); add('brass', ball(sh.clone().add(V(s * 1, 0, 21)), [6.5, 6.5, 3.5], { nu: 14, nv: 8, wear: .4 }));
    const e = knuckle(el, d1, d2, 17); add('limbs', ...e.cheeks); add('brass', ...e.pin);
    bone(`fore${k}`, `arm${k}`, el); add('limbs', ...e.tongue, limb(el.clone().addScaledVector(d2, 9), wr.clone().addScaledVector(d2, -8), 19.5, 14.5, 1.05));
    /* hand: a brass wrist, a flat palm, a thumb and four fingers of three joints */
    bone(`hand${k}`, `fore${k}`, wr); add('brass', ball(wr.clone().addScaledVector(d2, -1), 10.5, { nu: 18, nv: 12 }));
    const h = V(s * .72, -.69, .0).normalize(), w = V(s * .22, .1, 1).normalize(), f = h.clone().cross(w).normalize();   // along, across (toward the viewer), out of the palm
    const H = (i, j, q = 0) => wr.clone().addScaledVector(h, i).addScaledVector(w, j).addScaledVector(f, q);
    add('limbs', tube([H(6, 0), H(50, 0)], (t, a) => mix(11, 21, step(0, .5, t)) * mix(1, .8, step(.8, 1, t)), { seg: 18, sides: 24, tile: 90, wear: worn([0, 1]) }).applyMatrix4(squash(wr, f, .62)));
    const finger = (name, base, dir, lens, r, curl) => {
      let p = base, d = dir.clone(), parent = `hand${k}`;
      lens.forEach((l, i) => { const b = `${name}${i}${k}`; bone(b, parent, p); const q = p.clone().addScaledVector(d, l), R = r * (1 - i * .08), last = i === lens.length - 1;
        add('limbs', tube([p, q], turned(last ? [[0, R * .8], [.1, R], [.6, R * .92], [.88, R * .6], [1, R * .15]] : [[0, R * .8], [.1, R], [.9, R * .95], [1, R * .75]]), { seg: 14, sides: 12, tile: 70, wear: worn([.05, last ? .95 : .95]) }));
        p = q; parent = b; d = d.clone().addScaledVector(V(0, -1, 0), curl).normalize(); });
    };
    for (let i = 0; i < 4; i++) finger('finger' + i, H(47 - abs(i - 1.5) * 3, (i - 1.5) * 9.4), h.clone().addScaledVector(w, (i - 1.5) * .07).add(V(0, -.12, 0)).normalize(), [18 - abs(i - 1.4) * 2, 16 - abs(i - 1.4), 16], 6, .42);
    finger('thumb', H(22, 14).add(V(-s * 8, -10, 0)), V(-s * .06, -1, .12).normalize(), [20, 19], 6.4, .1);

    /* two legs on each side */
    for (const [n, hip, knee, ankle, toe, floorY] of [['In', [80, 1092, -42], [82, 1180, -40], [80, 1268, -42], [6, 0, 34], 1299], ['Out', [118, 1072, -98], [143, 1165, -98], [148, 1262, -100], [26, 0, 18], 1291]]) {
      const a = A(...hip), b = A(...knee), c = A(...ankle), u = b.clone().sub(a).normalize(), q = c.clone().sub(b).normalize(), id = n + k;
      bone(`thigh${id}`, 'body', a); add('limbs', limb(a, b.clone().addScaledVector(u, -7), 18, 21, 1.02));
      const e = knuckle(b, u, q, 17.5); add('limbs', ...e.cheeks); add('brass', ...e.pin);
      bone(`shin${id}`, `thigh${id}`, b); add('limbs', ...e.tongue, limb(b.clone().addScaledVector(q, 9), c.clone().addScaledVector(q, -4), 20, 14.5, 1.0));
      bone(`foot${id}`, `shin${id}`, c); add('brass', ball(c.clone().add(V(0, 0, 0)), 9, { nu: 16, nv: 10 }));
      const T = V(s * toe[0], 0, toe[2]).normalize(), base = c.clone().addScaledVector(T, 12); base.y = sheet.cy - floorY + 17;
      add('limbs', ball(base, [20, 17.5, 35], { nu: 28, nv: 18, tile: 100, turn: [0, Math.atan2(T.x, T.z), 0], bend: p => { if (p.y < 0) p.y *= .94; if (p.y < -11) p.y = -11 + (p.y + 11) * .3; p.y -= 2; p.y *= 1 - .22 * step(5, 30, p.z); }, wear: (u, v, p) => step(8, 30, p.z) * .55 + .25 * noise(p.x * .1, p.y * .1, p.z * .1) }));
    }
  }

  /* ---------- head ---------- */
  const hd = at(C, 565, 0), R = [111, 103, 108];
  bone('head', 'body', at(C, 640, -30));
  const jawAt = (x, y) => abs(x) < 33 && y > 617;
  const skull = punch(solid(150, 110, (v, a) => { const q = sin(v * PI) || 1e-4; const p = V(sin(a) * q * R[0], -cos(v * PI) * R[1], cos(a) * q * R[2]); const y = 565 - p.y;
    if (p.z > 0) { const g = max(exp(-(((abs(p.x) - 33) / 2.6) ** 2)) * step(613, 619, y), exp(-(((y - 620 - 3.5 * cos(p.x / 33 * 1.5)) / 2.6) ** 2)) * step(36, 32, abs(p.x))); p.multiplyScalar(1 - .035 * g); }
    return p.add(hd); }, { tile: 190, shade: (u, v, p) => { const x = p.x, y = sheet.cy - p.y; if (p.z < 0) return mix(.6, 1, step(490, 515, y)); const g = max(exp(-(((abs(x) - 33) / 4) ** 2)) * step(613, 619, y), exp(-(((y - 620 - 3.5 * cos(x / 33 * 1.5)) / 4) ** 2)) * step(37, 32, abs(x))); const e = min(Math.hypot(x + 49, y - 545), Math.hypot(x - 49, y - 545)); return (1 - g * .85) * mix(.4, 1, step(32, 42, e)) * mix(.4, 1, step(488, 512, y)); } }), p => p.z > 0 && [-1, 1].some(s => Math.hypot(p.x - s * 49, sheet.cy - p.y - 545) < 30.5)); add('head', skull);
  bone('jaw', 'head', at(C, 622, -10));
  add('head', shell(24, 18, (u, v) => { const x = mix(-31, 31, u), y = mix(622 + 3.5 * cos(x / 33 * 1.5), 660, v), X = x / R[0], Y = (565 - y) / R[1]; return at(C + x, y, R[2] * sqrt(max(.02, 1 - X * X - Y * Y)) - 4.2); }, 9, { lip: .1, tile: 190, shade: () => .85 }));
  // eyes: glass balls let into the wood
  for (const s of [-1, 1]) {
    const c = at(C + s * 49, 545, 82);
    bone('head'); const ring = []; for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; const x = s * 49 + sin(a) * 33, y = 20 + cos(a) * 33; ring.push(hd.clone().add(V(x, y, R[2] * sqrt(1 - (x / R[0]) ** 2 - (y / R[1]) ** 2) - .5))); }
    add('head', tube(ring, 3.6, { ring: true, seg: 60, sides: 10, tile: 100, shade: () => .7 }));
    bone(s < 0 ? 'eyeL' : 'eyeR', 'head', c);
    add('glass', ball(c, 32, { nu: 44, nv: 32, shade: (u, v, p) => mix(.55, 1, step(-4, 16, p.z)) }));
    add('pupil', grid(cut(30, 12), cut(10, 4), (u, v) => { const a = -u * 2 * PI, r = max(.002, v) * .47; return V(sin(a) * sin(r), cos(a) * sin(r), cos(r)).multiplyScalar(32.7).add(c); }, { loop: true, flip: false }));
  }
  // whiskers of twisted cord, two a side
  bone('head'); for (const s of [-1, 1]) for (const [x, y, z] of [[111, 630, 118], [100, 664, 112]]) {
    const a = at(C + s * 33, 597, 98), b = at(C + s * x, y, z), m = a.clone().lerp(b, .5).add(V(0, 4, 5));
    const n = 34, P = [0, 1].map(j => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t), w = t * 30 + j * PI; return p.add(V(0, cos(w) * 1.7, sin(w) * 1.7)); }));
    for (const p of P) add('black', tube(p, 2.1, { seg: 90, sides: 7, shade: () => 2.4 }));
  }

  /* ---------- bowler hat ---------- */
  bone('hat', 'head', at(C, 470, 0));
  const crown = table([[0, .5, 343], [.1, 32, 344], [.24, 56, 349], [.38, 77, 361], [.52, 92, 380], [.68, 101, 405], [.84, 103, 430], [1, 104, 462]]);
  const fell = (x, y, z) => 1 + .012 * noise(x * .03, y * .03, z * .03);
  const crownG = solid(90, 50, (v, a) => { const [r, y] = crown(1 - v), k = fell(sin(a) * r, y, cos(a) * r); return at(C + sin(a) * r * k, y, cos(a) * r * k); }, { tile: 170, shade: (u, v) => mix(.55, 1, step(0, .2, v)), wear: (u, v, p) => .25 * noise(p.x * .02, p.y * .02, p.z * .02) }); add('hat', crownG);
  // brim: in and out along the top, round the lip, back along the bottom; it dips front and back and curls up at the sides
  const brim = solid(110, 40, (v, a) => { const w = v * 2 * PI, side = sin(a) ** 2, t = (1 - cos(w)) / 2, r = mix(92, 154, t), th = 8.5 * sign(sin(w)) * abs(sin(w)) ** .45, dip = mix(33, 12, side), curl = 12 * step(.55, 1, t); return at(C + sin(a) * r, 461 + dip * t ** 1.2 - curl * mix(.6, 1, side) - th + noise(sin(a) * 2, cos(a) * 2, 5) * 1.5, cos(a) * r); }, { tile: 170, flip: false, shade: (u, v) => v > .5 ? .8 : mix(.55, 1, step(0, .12, v)), wear: (u, v, p) => exp(-(((abs(v - .5)) / .07) ** 2)) * (.7 + .5 * noise(p.x * .06, p.y * .06, p.z * .06)) }); add('hat', brim);
  const fray = u => 1.6 * noise(u * 60, 1) + .8 * noise(u * 160, 2);
  add('band', solid(120, 14, (v, a) => { const y = mix(462, 427 + fray(a), v), r = 106.5 + .8 * noise(a * 3, v * 2) - 3 * step(.9, 1, v); return at(C + sin(a) * r, y, cos(a) * r); }, { tile: 110, shade: (u, v) => mix(.5, 1, step(0, .25, v)) }));
  add('band', shell(14, 14, (u, v) => { const a = 1.12 + u * .2, r = 110.5 + 2 * sin(u * PI); return at(C + sin(a) * r, mix(425 + fray(u * 5), 461, v), cos(a) * r); }, 4, { lip: .12, tile: 110 }));
  add('hat', hairs(420, spots(crownG, brim), 7, { r: .35 }).flat());
  // antennae, through the brim
  for (const s of [-1, 1]) { const a = at(C + s * 74, 470, 80), m = at(C + s * 95, 394, 82), b = at(C + s * 134, 344, 74); bone(s < 0 ? 'feelerL' : 'feelerR', 'hat', a);
    add('limbs', tube([a, m, b], t => t > .6 ? mix(3.6, 6.8, step(.6, .82, t)) * mix(1, .7, step(.92, 1, t)) : 3.9 + 1.3 * exp(-((((t * 9) % 1 - .5) / .16) ** 2)), { seg: 80, sides: 12, wear: t => t > .9 ? .7 : .2 })); }

  /* ---------- his suitcase, a thing of its own ---------- */
  const sx = C + 407, K = (x, y, z = 0) => at(sx + x - 2154, y, -30 + z);    // measured in the back view, where it stands round x 2154
  bone('suitcase', 'root', K(2154, 1022)); const scuff = (u, v, p) => { const q = p.clone().sub(K(2154, 1177)); return step(120, 163, abs(q.x)) * step(75, 111, abs(q.y)) * .7 + .3 * step(.2, .9, noise(p.x * .04, p.y * .04, p.z * .04)); };
  add('leather', block(K(2154, 1177), [163, 111, 50], 13, { n: 40, tile: 170, bend: p => { p.z += sign(p.z) * 5 * cos(p.x / 163 * 1.4) * cos(p.y / 111 * 1.4); }, shade: (u, v, p) => mix(.5, 1, step(1, 5, abs(p.z + 30))), wear: scuff }));
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const c = K(2154 + x * 149, 1177 + y * 97, z * 37); add('leather', ball(c, 24, { nu: 24, nv: 16, tile: 120, wear: () => .55, bend: p => { p.x = clamp(p.x, -17, 17); p.y = clamp(p.y, -17, 17); p.z = clamp(p.z, -16, 16); } })); add('brass', ball(K(2154 + x * 146, 1177 + y * 93, z * 54.5), [4.5, 4.5, 3], { nu: 12, nv: 8, wear: .5 })); }
  for (const x of [2061, 2247]) {
    const w = 12, path = [[1066, 57], [1062, 48], [1062, 0], [1062, -48], [1066, -57], [1177, -59], [1289, -56], [1292, 0], [1289, 56]];
    add('leather', grid(cut(8, 4), 80, (u, v) => { const i = min(path.length - 2, Math.floor(v * (path.length - 1))), t = v * (path.length - 1) - i, a = path[i], b = path[i + 1]; return K(x + (u - .5) * 2 * w, mix(a[0], b[0], t), mix(a[1], b[1], t)); }, { tile: 120, wear: () => .2, flip: true }));
    add('leather', shell(10, 40, (u, v) => { const y = mix(1062, 1290, v); return K(x + (u - .5) * 2 * w, y, 59 + 3 * cos((y - 1177) / 111 * 1.4)); }, 5, { lip: .12, tile: 120, wear: () => .3 }));
    add('leather', shell(10, 20, (u, v) => { const y = mix(1096, 1216, v), k = w * (1 - .85 * step(.86, 1, v)); return K(x + (u - .5) * 2 * k, y, 67 + 2 * sin(v * 3)); }, 4.5, { lip: .12, tile: 120, wear: () => .35 }));
    const r = [[-17, 1127], [17, 1127], [17, 1170], [-17, 1170]], P = r.flatMap(([a, b], i) => { const [c, d] = r[(i + 1) % 4]; return [[.08, 0], [.5, 0], [.92, 0]].map(([t]) => K(x + mix(a, c, t), mix(b, d, t), 72)); });
    add('brass', tube(P, 3, { ring: true, seg: 60, sides: 10, tile: 60, wear: () => .4 }), tube([K(x, 1129, 73), K(x, 1171, 75)], 2, { sides: 8 }));
  }
  add('label', shell(20, 14, (u, v) => { const a = -.17, x = mix(-54, 54, u) * (1 - .1 * (step(.8, 1, v) + step(.2, 0, v)) * abs(2 * u - 1)), y = mix(-27, 27, v); return K(2157 + x * cos(a) - y * sin(a) * -1, 1206 + x * sin(a) + y * cos(a), 58.5 + noise(u * 4, v * 3) * .8 + 1.5 * step(.8, 1, abs(2 * u - 1))); }, 1.6, { lip: .02, tile: 110, shade: (u, v) => mix(.7, 1, step(0, .12, min(u, 1 - u, v, 1 - v))) }));
  add('leather', tube([K(2101, 1062), K(2099, 1040), K(2112, 1022), K(2153, 1016), K(2194, 1022), K(2207, 1040), K(2206, 1062)], t => mix(5, 7.5, step(.1, .35, min(t, 1 - t))), { seg: 60, sides: 14, tile: 110, wear: t => .3 + .4 * step(.3, .5, min(t, 1 - t)) }));
  for (const x of [2101, 2206]) add('brass', tube([K(x - 7, 1066), K(x - 6, 1050), K(x + 6, 1050), K(x + 7, 1066)], 2.6, { sides: 8, tile: 60 }));
  return finish();
}

/** Flattens something across `n`, about `p`. */
function squash(p, n, k) { const q = new THREE.Quaternion().setFromUnitVectors(n, V(0, 0, 1)), m = new THREE.Matrix4().makeRotationFromQuaternion(q), r = m.clone().invert(); return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(r).multiply(new THREE.Matrix4().makeScale(1, 1, k)).multiply(m).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); }

/** What moves, for the joints test: bone, axis, how far, how fast. */
export const flex = [['head', 'y', .5, .8], ['head', 'z', .1, 1.3], ['jaw', 'x', .16, 7, .16], ['caseL', 'y', .45, .7, -.45], ['caseR', 'y', -.45, .7, .45], ['armL', 'z', .45, 1.1], ['armR', 'z', -.45, 1.1], ['foreL', 'z', .5, 1.7, -.4], ['foreR', 'z', -.5, 1.7, .4], ['handL', 'z', .3, 2.3], ['handR', 'z', -.3, 2.3], ['thighInL', 'x', .3, 3], ['thighInR', 'x', -.3, 3], ['thighOutL', 'x', -.3, 3], ['thighOutR', 'x', .3, 3], ['shinInL', 'x', .3, 3, .3], ['shinInR', 'x', -.3, 3, .3], ['feelerL', 'z', .15, 2.1], ['feelerR', 'z', .15, 2.6], ['hat', 'y', .06, 1.5]];
