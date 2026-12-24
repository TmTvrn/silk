// Next year's staff: a heap of eggs in waxed paper and silk, held together by threads, and nine that are out already.
// The game stirs an egg now and then and sends the little ones running, so every egg in front and every spider has a bone of its own.
import { V, PI, sin, cos, abs, max, exp, sqrt, step, mix, noise, rnd, reseed, solid, tube, ball, hairs, spots, puppet, setDetail } from './workshop.js';

export const sheet = { file: 'egg-clutch', sets: ['minions', 'helpers'], cells: [{ x: 500, y: 790, deg: 0, box: [0, 0, 975, 1568] }] };
export const surfacesFor = ({ make }) => ({
  egg: make('minions.egg', { bump: 1.7, roughness: 1.05, color: '#efd8ca', glow: 0 }), web: make('minions.web', { bump: 0, color: '#fff6ee', glow: .2 }),
  fuzz: make('minions.fuzz', { bump: .9, color: '#d8d2ce' }), wisp: make('minions.fuzz', { bump: 0, color: '#a8a2a0' }), leg: make('helpers.waxed', { bump: .8, color: '#8d8a8c', specularIntensity: .5 }),
});

// Eggs you can see, x and y on the sheet, r, and how near they are; then the ones behind that fill the heap
const EGGS = [[480, 545, 73, 0], [276, 687, 75, 15], [422, 653, 72, 20], [630, 605, 74, 14], [770, 603, 74, -6], [183, 815, 74, 8], [359, 781, 74, 78], [532, 713, 72, 66], [678, 738, 74, 30], [815, 753, 73, -14], [290, 883, 74, 74], [461, 850, 77, 118], [608, 897, 75, 104], [743, 870, 73, 44], [211, 960, 69, 0], [343, 1010, 74, 42], [470, 965, 75, 30], [608, 1023, 72, 34], [774, 980, 70, 6]];
const BEHIND = [[525, 632, 62, -70], [268, 785, 62, -74], [455, 757, 70, -40], [580, 805, 74, -34], [650, 830, 66, -50], [380, 915, 66, -44], [690, 965, 62, -70], [350, 690, 70, -110], [600, 690, 74, -120], [740, 690, 70, -120], [250, 880, 70, -110], [430, 870, 76, -140], [560, 900, 74, -140], [735, 820, 72, -120], [310, 975, 68, -96], [480, 1000, 68, -100], [640, 1000, 66, -96], [480, 600, 60, -110], [440, 760, 74, -170], [620, 790, 72, -180]];
const TINY = [[512, 421, 20], [414, 503, 84], [868, 595, 40], [657, 642, 110], [725, 665, 116], [696, 776, 122], [895, 917, 40], [119, 1007, 50], [510, 1037, 122]];

/** Below this it is made for the far side of a room: no hair, and a few thick threads for the many fine ones. */
const FAR = .06;

export function build(mats, detail = 1) {
  const far = detail < FAR; setDetail(detail); reseed(17);
  const { root, at, bone, add, finish } = puppet('eggs', 500, 790, mats), all = [...EGGS, ...BEHIND].map(([x, y, r, z]) => ({ c: at(x, y, z), r }));
  // pressed together, but never one inside another: they only give way toward you or away
  for (let n = 0; n < 60; n++) for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) { const a = all[i], b = all[j], flat = Math.hypot(a.c.x - b.c.x, a.c.y - b.c.y), need = (a.r + b.r) * .97; if (flat < need && a.c.distanceTo(b.c) < need) { const gap = sqrt(need * need - flat * flat), dz = a.c.z - b.c.z, d = (gap - abs(dz)) / 2 * (dz < 0 ? -1 : 1) * .5; a.c.z += d; b.c.z -= d; } }
  /** Lifts a point clear of every egg. */
  const clear = (p, by = 1.2) => { for (const e of all) { const d = p.clone().sub(e.c), l = d.length(); if (l < e.r + by) p.copy(e.c).addScaledVector(d, (e.r + by) / l); } return p; };
  const some = (k = 1) => V(rnd(-k, k), rnd(-k, k), rnd(-k, k));

  all.forEach(({ c, r }, i) => {
    const front = i < EGGS.length; if (front) bone(`egg${i}`, 'root', c); else bone('heap', 'root', V(0, 0, 0));
    // torn papers laid over one another: each a little flatter and a little lighter or darker, their edges standing up
    const paper = Array.from({ length: far ? 9 : 24 }, () => ({ d: some().normalize(), s: rnd(.84, 1.06) })), near = d => { let a = -2, b = -2, s = 1; for (const p of paper) { const q = p.d.dot(d) + .05 * noise(d.x * 4 + p.s * 90, d.y * 4, d.z * 4); if (q > a) { b = a; a = q; s = p.s; } else if (q > b) b = q; } return [a, a - b, s]; };
    const g = solid(front ? 76 : 34, front ? 50 : 22, (v, a) => { const q = sin(v * PI) || 1e-4, d = V(sin(a) * q, -cos(v * PI), cos(a) * q), [m, e] = near(d); return c.clone().addScaledVector(d, r * .972 * mix(1, 1 / max(.7, m), .3) * (.99 + .01 * noise(d.x * 2 + i, d.y * 2, d.z * 2)) + 1.5 * exp(-((e / .02) ** 2)) + .9 * noise(d.x * 9, d.y * 9, d.z * 9 + i) + .5 * abs(noise(d.x * 22, d.y * 22, d.z * 22))); },
      { tile: 210, shade: (u, v, p) => { const d = p.clone().sub(c).normalize(); let hid = 0; for (const o of all) if (o.c !== c) hid = max(hid, step(1.5, 1.02, p.distanceTo(o.c) / o.r)); return near(d)[2] * mix(1, .62, hid) * mix(.9, 1, step(-60, 60, c.z)); } });
    const col = g.attributes.color; for (let k = 0; k < col.count; k++) { const s = col.getX(k); col.setXYZ(k, s, s * mix(.86, 1, step(.55, .95, s)), s * mix(.74, 1, step(.55, .95, s))); }      // warm where they shade each other
    add('egg', g);
    // silk wound round each, a few turns that never quite agree
    for (let k = 0; k < (far ? 0 : front ? 9 : 3); k++) { const a = some().normalize(), b = some().cross(a).normalize(), f = rnd(0, 6), l = rnd(2.2, 5.2), w = rnd(-.25, .25), n = a.clone().cross(b); add('web', tube(Array.from({ length: 16 }, (_, j) => { const t = f + l * j / 15; return c.clone().addScaledVector(a.clone().multiplyScalar(cos(t)).addScaledVector(b, sin(t)).addScaledVector(n, w).normalize(), r + .4); }), rnd(.35, .6), { seg: 26, sides: 4, cap: false, shade: () => .9 })); }
  });

  /* ---------- the threads between them: gathered where two eggs meet, fanned out over each ---------- */
  bone('web', 'root', V(0, 0, 0));
  const strand = (pts, r) => add('web', tube(pts, t => r * (far ? 5 : 1) * (.55 + .9 * abs(t - .5)), { seg: far ? 3 : 9, sides: 3, cap: false })), many = n => far ? Math.ceil(n / 12) : n;
  const tie = (a, b, n, up) => { const d = b.c.clone().sub(a.c).normalize(), m = a.c.clone().lerp(b.c, a.r / (a.r + b.r)).addScaledVector(up, mix(a.r, b.r, .5) * .62), on = (e, s) => e.c.clone().addScaledVector(up.clone().multiplyScalar(rnd(.5, 1.1)).addScaledVector(d, s * rnd(-.25, .7)).add(some(.75)).normalize(), e.r + 1); for (let i = 0; i < many(n); i++) { const p = on(a, 1), q = on(b, -1), k = m.clone().add(some(9)).add(V(0, rnd(-9, 0), 0)); strand([p, clear(p.clone().lerp(k, .5)), k, clear(k.clone().lerp(q, .5)), q], rnd(.28, .55)); } };
  for (let i = 0; i < EGGS.length; i++) for (let j = 0; j < i; j++) { const a = all[i], b = all[j], d = b.c.clone().sub(a.c); if (Math.hypot(d.x, d.y) > (a.r + b.r) * 1.12) continue; const u = d.normalize(), up = V(0, 0, 1).addScaledVector(u, -u.z).normalize(), out = V(a.c.x + b.c.x, a.c.y + b.c.y, 0).normalize(); tie(a, b, 24, up); if (abs(u.x * out.y - u.y * out.x) > .75) tie(a, b, 22, out.addScaledVector(u, -out.dot(u)).add(V(0, 0, .3)).normalize()); }
  const seat = TINY.map(([x, y, z]) => { const p = at(x, y, z); for (const e of all) { const d = Math.hypot(p.x - e.c.x, p.y - e.c.y); if (d < e.r) p.z = max(p.z, e.c.z + sqrt(e.r * e.r - d * d) + 14); } return p; });
  // and from the little ones to the heap
  for (const [t, ...to] of [[0, 0, 3, 3], [1, 1, 2, 1], [2, 4, 9], [5, 12], [6, 9, 9, 18], [7, 14, 5, 15], [8, 17, 15]]) for (const e of to) { const s = seat[t], g = all[e], d = s.clone().sub(g.c).normalize(); for (let i = 0; i < many(16); i++) { const q = g.c.clone().addScaledVector(d.clone().add(some(.8)).normalize(), g.r + 1), p = s.clone().add(some(5)), l = p.distanceTo(q); strand([p, clear(p.clone().lerp(q, .33).add(V(rnd(-2, 2), -l * rnd(.03, .13), 0))), clear(p.clone().lerp(q, .7).add(some(5)).add(V(0, -l * rnd(.03, .14), 0))), q], rnd(.3, .58)); } }

  /* ---------- the nine that are out: a bead of black wool and eight ends of wire ---------- */
  TINY.forEach((p, i) => {
    const c = clear(seat[i], 14), turn = rnd(-.12, .12), b = ball(c, 24, { nu: 34, nv: 24, tile: 110, bend: q => q.multiplyScalar(1 + .05 * noise(q.x * .12 + i, q.y * .12, q.z * .12)) }); bone(`tiny${i}`, 'root', c); add('fuzz', b); if (!far) add('wisp', hairs(120, spots(b), 24, { r: .36, up: .45 }));
    for (const [k, s] of [[.36, 1], [1.08, 1], [2.06, 1], [2.78, 1]].flatMap(([k]) => [[k, 1], [k, -1]])) { const a = k * s + turn + rnd(-.05, .05), d = V(sin(a), cos(a), .1), e = c.clone().addScaledVector(d, rnd(50, 56)).add(V(0, 0, -4)); add('leg', tube([c.clone().addScaledVector(d, 18), c.clone().addScaledVector(d, 38).add(V(0, 0, 3)), e], t => (far ? 3.6 : 2.5) + .8 * step(.86, .95, t), far ? { seg: 2, sides: 3, cap: false } : { seg: 18, sides: 9, tile: 40, round: .8 })); }
  });
  return finish();
}
export const flex = [...EGGS.map((_, i) => [`egg${i}`, i % 2 ? 'x' : 'y', .1, 1.4 + i % 5 * .3]), ...TINY.flatMap((_, i) => [[`tiny${i}`, 'z', .16, 5 + i % 4], [`tiny${i}`, 'x', .12, 4 + i % 3]])];
