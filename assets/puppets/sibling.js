// A brother or sister asleep in a cocoon: asleep, awake, and gone. Three front views round x 434, 1174 and 1911.
import { V, PI, sin, cos, abs, max, min, exp, sqrt, sign, step, mix, clamp, table, noise, rnd, reseed, solid, shell, grid, cut, tube, turned, ball, hairs, spots, punch, puppet, setDetail } from './workshop.js';

export const sheet = { file: 'sleeping-sibling', cx: 434, cy: 800, views: [[434, 0, 'asleep'], [1174, 0, 'awake'], [1911, 0, 'gone']], strips: [805, 1545], sets: ['silkworm'] };
export const states = ['asleep', 'awake', 'gone'];
const yarn = { sheen: .25, sheenRoughness: .5, sheenColor: '#efe0c2', vary: .5 };
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes, thread: make('silkworm.thread', { strand: true, worn: 'silkworm.threadOld', ...yarn, vary: .8 }), under: make('silkworm.threadOld', yarn), floss: make('silkworm.floss', { ...yarn, glow: .1, side: 2, vary: .35 }), ring: make('silkworm.ring', { vary: .8 }),
  inside: make('silkworm.inside', { side: 2 }), amber: make('silkworm.amber', { side: 2, glow: .7 }), cord: make('silkworm.cord', { strand: true, ...yarn, vary: .8 }), face: make('silkworm.felt', { worn: 'silkworm.blush', bump: .3, sheen: .3, sheenRoughness: .55, sheenColor: '#fff3df', glow: .03, vary: .25 }), fuzz: make('silkworm.thread', { bump: 0, vary: 0, glow: .16 }), lash: make('silkworm.ring', { vary: .3 }),
});

const BODY = table([[384, 44], [396, 72], [420, 122], [455, 163], [500, 203], [560, 239], [620, 261], [700, 270], [800, 268], [900, 263], [1000, 251], [1060, 234], [1120, 197], [1175, 145], [1212, 98], [1240, 74]]);
const TORN = table([[538, .1], [552, 48], [580, 92], [620, 128], [670, 150], [715, 153], [770, 128], [830, 100], [900, 66], [980, 32], [1048, .1]]);
const Y0 = 703, HOLE = 172;

export function build(mats, detail = 1) {
  setDetail(detail); reseed(41);
  const { at, bone, add, finish, root, bones } = puppet('sibling', sheet.cx, sheet.cy, mats), C = sheet.cx;
  bone('hang', 'root', at(C, 330)); const skinAt = (a, y, out = 0) => { const r = BODY(clamp(y, 384, 1240)) + out; return at(C + sin(a) * r, y, cos(a) * r); };

  /* ---------- cord, top knot, tail knot: the same in every state ---------- */
  for (const j of [0, 1, 2]) add('cord', tube(Array.from({ length: 60 }, (_, i) => { const y = mix(345, 0, i / 59), w = y * .062 + j * 2.094; return at(C + cos(w) * 7.2, y, sin(w) * 7.2); }), 8.6, { seg: 220, sides: 8, tile: 60 }));
  const coil = (y0, y1, r0, r1, turns, th, mat = 'thread') => add(mat, tube(Array.from({ length: turns * 14 + 1 }, (_, i) => { const t = i / (turns * 14), a = t * turns * 2 * PI, r = mix(r0, r1, t) + 2 * sin(a * 3.3); return at(C + sin(a) * r, mix(y0, y1, t) + 5 * sin(a + 1), cos(a) * r); }), th, { seg: turns * 26, sides: 8, tile: 70, shade: () => .92 }));
  add('under', ball(at(C, 358), [50, 36, 50], { tile: 110 })); coil(392, 336, 56, 36, 6, 8); coil(352, 322, 26, 17, 3, 7);
  add('under', ball(at(C, 1246), [68, 34, 68], { tile: 110 }), ball(at(C, 1311), [44, 40, 44], { tile: 90 })); coil(1222, 1282, 84, 48, 6, 8.5);
  for (let i = 0; i < 9; i++) { const u = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), w = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(u).normalize(), p = []; for (let j = 0; j < 20; j++) { const q = j / 20 * 2 * PI; p.push(at(C, 1311).addScaledVector(u, cos(q) * 43).addScaledVector(w, sin(q) * 43)); } add('thread', tube(p, 7.5, { ring: true, seg: 50, sides: 7, tile: 70 })); }

  /* ---------- the winding: lazy loops, bundled, that bend round the opening ---------- */
  const LOOPS = []; for (let i = 0; i < 27; i++) for (let j = 0, n = i % 2 ? 4 : 3; j < n; j++) { const over = i % 2, y = mix(415, 1200, (i + .5) / 27) + (j - n / 2) * 13.5; LOOPS.push({ y, tilt: (over ? -1 : 1) * (62 + 45 * step(-.5, .8, noise(i * 3.1))) * step(390, 520, y) * step(1235, 1110, y), p: noise(i * 5.7) * .5, out: over ? 11 : 4.5, r: over ? 7.2 : 6.4, dirt: over ? 0 : .55 }); }
  const wind = (hole, parent, torn) => {
    bone(parent, 'hang', at(C, 390));
    const inHole = (x, y, k = 0) => torn ? y > 538 && y < 1048 && abs(x) < TORN(y) + k : Math.hypot(x, y - Y0) < HOLE + k;
    const body = punch(solid(140, 130, (v, a) => { const y = mix(1240, 384, v); return skinAt(a, y, 2 * noise(a * 4, y * .05)); }, { tile: 130, shade: (u, v) => .8 }), p => p.z > 0 && inHole(p.x, sheet.cy - p.y, -4)); add('under', body); const all = [body];
    for (let i = 0; i < 50; i++) LOOPS[i + 200] ??= { y: mix(400, 1232, i / 49), tilt: 7 * (i % 3 - 1), p: i, out: -1, r: 9.5, dirt: .8 };
    for (const L of LOOPS.filter(Boolean)) {
      let run = []; const N = 110, flush = () => { if (run.length > 6) { const g = tube(run, L.r, { seg: max(8, round(run.length * 1.5)), sides: 7, tile: 74, wear: () => L.dirt, shade: () => L.out > 8 ? 1 : L.out > 0 ? .84 : .6 }); add('thread', g); all.push(g); } run = []; };
      for (let i = 0; i <= N; i++) {
        const a = i / N * 2 * PI + PI; let y = L.y + L.tilt * sin(a + L.p) + 3 * noise(a * 2, L.y * .1); const r = BODY(clamp(y, 384, 1240)), x = sin(a) * r;
        y = clamp(y, 397 + (L.y % 7), 1230 - (L.y % 7));
        if (cos(a) > 0 && inHole(x, y, torn ? 26 : -4)) { flush(); continue; } run.push(skinAt(a, y, L.out));
      }
      flush();
    }
    add('fuzz', hairs(520, spots(...all), 34, { r: .5 }));
  }, round = Math.round;

  /* ---------- the porthole: bound ring, lit lining, the sleeper ---------- */
  wind('round', 'whole', false);
  const front = (x, y, out = 0) => { const r = BODY(y) + out; return at(C + x, y, sqrt(max(1, r * r - x * x))); };
  const ring = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI; ring.push(front(sin(a) * 167, Y0 - cos(a) * 167, 7)); }
  add('ring', tube(ring, (t, a) => 17.5 + .8 * cos(t * 2 * PI * 88), { ring: true, seg: 300, sides: 14, tile: 90 }));
  add('amber', grid(cut(60, 12), cut(24, 6), (u, v) => { const a = u * 2 * PI, k = mix(160, 172, sin(v * PI * .5)) * sqrt(max(0, 1 - max(0, v - .55) ** 2 / .2025)), p = front(sin(a) * 160, Y0 - cos(a) * 160); return V(sin(a) * k, sheet.cy - Y0 + cos(a) * k, p.z - 190 * v); }, { loop: true, tile: 140, shade: (u, v) => mix(1, .55, v) }));
  const fc = at(C, 716, 138), FR = [136, 140, 118]; bone('sleeper', 'whole', fc);
  const cheek = (x, y) => exp(-(((abs(x) - 93) / 34) ** 2 + ((y - 772) / 30) ** 2));
  const face = solid(100, 70, (v, a) => { const q = sin(v * PI) || 1e-4, p = V(sin(a) * q * FR[0], -cos(v * PI) * FR[1], cos(a) * q * FR[2]); p.multiplyScalar(1 + .012 * noise(p.x * .03, p.y * .03, p.z * .03)); return p.add(fc); }, { tile: 170, wear: (u, v, p) => p.z > fc.z ? cheek(p.x, sheet.cy - p.y) * .8 : 0, shade: (u, v, p) => mix(.5, 1, step(134, 92, Math.hypot(p.x, p.y - fc.y))) });
  add('face', face); add('fuzz', hairs(160, spots(face), 9, { r: .35 }));
  const on = (x, y, out = 0) => { const Y = 716 - y, z = FR[2] * sqrt(max(.01, 1 - (x / FR[0]) ** 2 - (Y / FR[1]) ** 2)); return fc.clone().add(V(x, Y, z + out)); }, line = (pts, r, mat = 'lash') => tube(pts.map(([x, y, o = .5]) => on(x, y, o)), t => r * (.45 + .55 * sin(PI * clamp(t, .08, .92))), { seg: 26, sides: 8, tile: 50 });
  add('lash', line([[-27, 788], [-14, 794.5], [0, 796.5], [14, 794.5], [27, 788]], 2));
  bone('asleep', 'sleeper', fc); for (const s of [-1, 1]) { const lid = ball(on(s * 64, 710, -13), [37, 36, 26], { nu: 34, nv: 24, tile: 120, shade: (u, v, p) => mix(.72, 1, step(-28, -4, p.y)) }); add('face', lid); add('lash', line([[s * 100, 726, 3], [s * 88, 740, 5], [s * 66, 747, 6], [s * 46, 741, 5], [s * 33, 727, 3]], 3.4)); }
  bone('awake', 'sleeper', fc); for (const s of [-1, 1]) { const e = on(s * 65, 720, -17); bone(s < 0 ? 'eyeL' : 'eyeR', 'awake', e); add('jet', ball(e, [35, 38, 35], { nu: 40, nv: 28 })); bone('awake'); add('lash', line([[s * 95, 664, .5], [s * 78, 654, .5], [s * 55, 648, .5]], 1.9)); }
  bone('whole'); for (const [a, m, b] of [[[-169, 770, 28], [-20, 812, 22], [108, 848, 32]], [[173, 766, 28], [0, 832, 30], [-206, 934, 22]]]) add('thread', tube([front(...a), front(...m), ...(b[0] < 0 ? [front(-112, 884, 38)] : []), front(...b)], 5.2, { seg: 60, sides: 9, tile: 60 }), ball(front(a[0], a[1], a[2]), 6.5, { nu: 12, nv: 8 }));

  /* ---------- gone: torn open, two lips of floss curled back, loose ends ---------- */
  wind('torn', 'gone', true);
  add('inside', grid(cut(70, 14), cut(40, 8), (u, v) => { const a = mix(PI * .42, PI * 1.58, u), y = mix(500, 1080, v), r = BODY(y) - 24; return at(C + sin(a) * r, y, cos(a) * r); }, { tile: 170, flip: true }));
  for (const s of [-1, 1]) {
    const lip = shell(26, 70, (u, v) => {                   // u: 0 inside the opening, 1 folded back over the winding
      const y = mix(541, 1046, v), w = TORN(y), wide = mix(14, 72, sin(PI * clamp(v * .92 + .02)) ** .8) * (1 + .45 * noise(v * 7, s) + .25 * noise(v * 19, s)), x = s * (w - 9 + wide * u), z = sqrt(max(1, BODY(y) ** 2 - x * x));
      return at(C + x, y + 7 * noise(u * 3, v * 9, s) - 24 * u * step(.2, .5, v) * step(.9, .5, v), z + 17 * sin(PI * clamp(u * .8 + .1)) + 5 * noise(u * 2.5, v * 8, s + 3) - 12 * (1 - u) ** 3);
    }, 9, { tile: 150, lip: .25, inside: .8, shade: (u, v) => mix(.72, 1, step(0, .35, u)) });
    add('floss', lip); add('fuzz', hairs(260, spots(lip[0], lip[1]), 34, { r: .45 }));
    // the corner that has come away
    const c = s < 0 ? [[-215, 752], [-272, 765], [-306, 776]] : [[238, 772], [288, 742], [322, 750]], g = tube(c.map(([x, y], i) => at(C + x, y, [165, 105, 60][i] + 6)), t => mix(26, 5, t ** .7), { seg: 24, sides: 16, tile: 120 }); add('floss', g); add('fuzz', hairs(90, spots(g), 28, { r: .45 }));
  }
  for (const [p, n] of [[[[-236, 706, 120], [-300, 716, 60], [-318, 790, 50], [-306, 850, 55], [-298, 905, 55], [-326, 990, 55]], 'loose0'], [[[142, 868, 236], [128, 905, 252], [122, 990, 256], [128, 1060, 246], [96, 1120, 230], [66, 1166, 214]], 'loose1'], [[[312, 748, 40], [332, 775, 38], [345, 812, 38]], 'loose2']]) {
    const q = p.map(([x, y, z]) => at(C + x, y, z)); bone(n, 'gone', q[0]); add('cord', tube(q, t => 5.6 + 1.2 * step(.9, 1, t), { seg: 70, sides: 9, tile: 60 })); const e = q[q.length - 1], d = e.clone().sub(q[q.length - 2]).normalize();
    for (let i = 0; i < 12; i++) add('fuzz', tube([e, e.clone().addScaledVector(d, 13).add(V(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)))], t => 1.5 * (1 - t * .6), { seg: 4, sides: 4 }));
  }
  finish(); setState(root, 'asleep'); return root;
}
/** asleep, awake or gone. */
export function setState(root, s) { const b = root.userData.bones; b.whole.visible = s !== 'gone'; b.gone.visible = s === 'gone'; b.asleep.visible = s === 'asleep'; b.awake.visible = s === 'awake'; }
export const flex = [['hang', 'z', .09, 1.3], ['hang', 'y', .25, .7], ['sleeper', 'z', .06, 1.7], ['sleeper', 'x', .05, 2.1], ['loose0', 'z', .15, 2], ['loose1', 'z', .15, 1.7], ['loose2', 'z', .3, 2.4]];
