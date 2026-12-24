// The hotel's wrapped guests: six bundles of real bandage, each named for who is inside. They hang in the dark and sway from the top.
// Every strip is laid in turn over the ones before it, and lies on whatever is under it.
import * as THREE from 'three';
import { V, PI, sin, cos, abs, max, min, exp, sqrt, floor, round, hypot, step, mix, clamp, rnd, reseed, grid, cut, solid, tube, turned, ball, punch, puppet, setDetail } from './workshop.js';
import { noise, table } from './quick.js';

const ONE = 'wrapped-guests-1', TWO = 'wrapped-guests-2', GUESTS = {      // where each hangs from on its sheet
  beetle: { x: 567, y: 562, file: ONE, box: [0, 0, 860, 1568] }, cricket: { x: 1178, y: 557, file: ONE, box: [860, 0, 1412, 1568] }, moth: { x: 1783, y: 556, file: ONE, box: [1412, 0, 2353, 1568] },
  snail: { x: 388, y: 416, file: TWO, box: [0, 0, 880, 1568] }, plain: { x: 1177, y: 386, file: TWO, box: [880, 0, 1500, 1568] }, empty: { x: 1918, y: 0, file: TWO, box: [1500, 0, 2353, 1568] },
};
const cells = f => Object.entries(GUESTS).filter(([, g]) => g.file === f).map(([state, { x, y, box }]) => ({ x, y, deg: 0, state, box })), sets = ['guests', 'silkworm'];
export const sheets = { one: { file: ONE, cells: cells(ONE), sets }, two: { file: TWO, cells: cells(TWO), sets } };
export const sheet = sheets.one;
export const states = Object.keys(GUESTS), stateNames = { beetle: 'Stag beetle', cricket: 'Cricket', moth: 'Moth', snail: 'Snail', plain: 'Plain', empty: 'Empty' };

/** Where the chances stood as each was begun, the first time they were all made: so each comes out the same alone. */
const SEED = { beetle: 77, cricket: 1845996728, moth: 129867549, snail: 327747064, plain: 608881957, empty: 554351699 };

/* ---------- cloth ---------- */
const ART = {}; if (globalThis.document) for (const n of ['fore', 'hind']) { const t = ART[n] = new THREE.TextureLoader().load(new URL(`./textures/art/guest-${n}.avif`, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
export const surfacesFor = ({ make, eyes }) => {
  const cloth = (k, o) => make(`guests.${k}`, { bump: .8, worn: 'guests.bandageOld', color: '#ebdcc7', ...o });
  const wing = t => { const m = new THREE.MeshPhysicalMaterial({ map: t, roughness: .9, vertexColors: true, sheen: .2, sheenColor: '#e8cfa8', sheenRoughness: .6 }); m.name = 'wing'; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.12))*1.3;\n#include <color_fragment>'); }; return m; };
  const thread = make('guests.bandage', { color: '#f0dcbc', bump: 0, roughness: 1, glow: .05 }); thread.side = THREE.DoubleSide;
  return {
    ...eyes, cloth: cloth('bandage'), clothOld: cloth('bandageOld', { worn: undefined }), thread, rope: make('guests.gauze', { strand: true, vary: .8 }), cord: make('guests.gauze', { strand: true, vary: .9, color: '#e6d6c4' }),
    lining: make('guests.tweed', { bump: .25, color: '#34323f', roughness: 1, sheen: .5, sheenRoughness: .35, sheenColor: '#3a3a58' }), hollow: make('guests.bandageOld', { color: '#9a7c56', bump: .4 }), horn: make('guests.patent', { worn: 'guests.horn', bump: .5, clearcoat: .16, clearcoatRoughness: .4, roughness: 1.2, color: '#ffffff' }), hornTip: make('guests.spoon', { color: '#b98a78', bump: .5, clearcoat: .3 }), iron: make('guests.ironWorn', { roughness: .7 }),
    feather: make('silkworm.polished', { bump: .15, color: '#7c6450', roughness: .9 }), fore: wing(ART.fore), hind: wing(ART.hind), eye: make('guests.horn', { bump: .06, color: '#c8a090', roughness: .3, clearcoat: 1, clearcoatRoughness: .05 }),
  };
};

/** What so many `passes` over a map `NA` round and `NY + 1` high make of it, each place taking after its four neighbors. */
function soften(from, NA, NY, passes, own, share, highest) {
  let S = Float32Array.from(from), Q = new Float32Array(S.length);
  for (let n = 0; n < passes; n++) {
    for (let j = 0; j <= NY; j++) {
      const at = j * NA, up = j ? at - NA : at, down = j < NY ? at + NA : at;
      for (let i = 0; i < NA; i++) { const a = S[at + i], b = S[i ? at + i - 1 : at + NA - 1], c = S[i < NA - 1 ? at + i + 1 : at], d = S[up + i], e = S[down + i]; Q[at + i] = highest && !n ? max(a, b, c, d, e) : (a * own + b + c + d + e) / share; }
    }
    [S, Q] = [Q, S];
  }
  return S;
}

/** All six, or only the one called `only`. */
export function build(mats, detail = 1, only) {
  setDetail(detail);
  const P = puppet('guests', 0, 0, mats), { root, bone } = P, add = (mat, ...gs) => { if (!far || mat !== 'thread') P.add(mat, ...gs); }, many = min(1, .15 + detail * .85), far = detail < .12; let who, at;      // far: too small on the screen for a thread to show
  const wanted = id => !only || only === id, enter = id => { who = id; reseed(SEED[id]); const { x, y } = GUESTS[id]; at = (px, py, z = 0) => V(px - x, y - py, z); bone(id, 'root', V(0, 0, 0)); };
  const on = (n, parent, p) => bone(`${who}${n}`, parent ? `${who}${parent}` : who, p);

  /** Joints down the middle of somebody, for whoever wants to bend them: all of them start where the guest does. And an elbow, kept in until it is wanted: `x`, `y` is its place, `r` how big. */
  const spine = (x, y, r) => { for (const n of [1, 2, 3]) { on(`Bend${n}`, '', V(0, 0, 0)); add('cloth', grid(1, 1, () => V(0, 0, 0))); } on('Elbow', '', at(x, y)); add('cloth', ball(at(x, y), [r * .8, r * 1.2, r * .7], { nu: 20, nv: 14, tile: 330, shade: () => .85 })); reseed(SEED[who]); bone(who); };

  /** Many short flat threads in one piece: rows of [from, to, out, half-width, shade]. */
  const threads = rows => {
    const pos = [], nor = [], col = [], uv = [], idx = [];
    for (const [a, b, n, w, c, bow = 1.2] of rows) { const side = b.clone().sub(a).cross(n).normalize(), m = a.clone().lerp(b, .55).addScaledVector(n, bow), k = pos.length / 3; [[a, 1], [m, 1], [b, .55]].forEach(([p, f], i) => { for (const h of [-1, 1]) { pos.push(p.x + side.x * w * f * h, p.y + side.y * w * f * h, p.z + side.z * w * f * h); const q = n.clone().addScaledVector(side, h * .6).normalize(); nor.push(q.x, q.y, q.z); const s = c * [.8, 1, 1.03][i]; col.push(s, s, s); uv.push(k * .017 % 1, i * .1); } }); idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('_wear', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  };
  const wisp = (pts, r = .8, o = {}) => tube(pts, t => r * (1 - .45 * t), { seg: 12, sides: 4, cap: false, tile: 30, ...o });
  const pin = (a, b) => add('iron', tube([a, a.clone().lerp(b, .5).add(V(0, 0, 3)), b], 1.3, { seg: 8, sides: 6 }), ball(a, 2.9, { nu: 10, nv: 7 }));

  /**
   * Wraps a body in bandage. rows: height, half-width, and where its middle is, from top to bottom.
   * strips, in the order they are laid: [left, right, width, sag]: how high the middle of the strip is at the body's left and right side, and how far it bows down in front.
   * Each is a loop round the body. It rests on a map of how high the cloth already is there, and adds itself to it.
   */
  function wrap(rows, strips, o = {}) {
    const f = table(rows.map(r => [r[0], r[1], r[2] ?? o.x, r[3] ?? o.z ?? 0])), y0 = rows[0][0], y1 = rows[rows.length - 1][0], flat = o.flat ?? .92, th = o.th ?? 5, tile = o.tile ?? 330, put = o.place ?? (p => p), hole = o.hole, slim = o.slim ?? 5;
    const NA = far ? 64 : 128, NY = max(24, round((y1 - y0) / (far ? 7 : 3.5))), dy = (y1 - y0) / NY, id = (i, j) => j * NA + ((i % NA) + NA) % NA; let F = new Float32Array(NA * (NY + 1));
    const read = (M, a, y) => { const i = a / (2 * PI) * NA, j = clamp((y - y0) / dy, 0, NY - .001), i0 = floor(i), j0 = floor(j), u = i - i0, v = j - j0; return mix(mix(M[id(i0, j0)], M[id(i0 + 1, j0)], u), mix(M[id(i0, j0 + 1)], M[id(i0 + 1, j0 + 1)], u), v); };
    const spot = (a, y, h) => { const q = clamp(y, y0, y1), [R, x, z] = f(q), r = R - slim * step(8, 40, R), t = min(1, r / 26), k = r + h * t; y = q + (y > (y0 + y1) / 2 ? 1 : -1) * h * (1 - t) * .8; return put(o.local ? V(x + sin(a) * k, -y, z + cos(a) * k * flat) : at(x + sin(a) * k, y, z + cos(a) * k * flat)); };
    const lie = strips.map(([l, r, w, sag = 0]) => {
      const ph = rnd(0, 9), once = f => { let last, is; return a => a === last ? is : (is = f(last = a)); }, mid = once(a => (l + r) / 2 + (r - l) / 2 * sin(a) + sag * cos(a) + (o.wander ?? 3) * noise(cos(a) * 1.3 + ph, sin(a) * 1.3, ph)), wide = once(a => { const e = .01, y = mid(a), s = (mid(a + e) - mid(a - e)) / (2 * e) / max(20, f(clamp(y, y0, y1))[0]); return w / 2 * sqrt(1 + s * s) * (1 + .06 * noise(cos(a) * 2 + ph, sin(a) * 2, 4)); });
      // the cloth is a little stiff: it takes the highest thing under it, softened
      const S = soften(F, NA, NY, far ? 2 : 3, 2, 6, true);
      const H = S.map((v, k) => max(v, F[k])); for (let i = 0; i < NA; i++) { const a = i / NA * 2 * PI, m = mid(a), q = wide(a); for (let j = 0; j <= NY; j++) if (abs(y0 + j * dy - m) < q) F[id(i, j)] = H[id(i, j)] + th; }
      return { mid, wide, H, ph, w };
    });
    // how deep each place lies below the cloth round it
    const B = soften(F, NA, NY, far ? 1 : 3, 1, 5, false);
    const dirt = (a, y) => mix(1, .74, step(.45, 1, (y - y0) / (y1 - y0))) * (1 + .07 * noise(sin(a) * 2 + 3, y * .012, cos(a) * 2)) * (o.tone ?? 1), sunk = (a, y, h) => mix(1, .42, step(.06, .75, (read(B, a, y) - h) / th)), hid = (a, y, h) => read(F, a, y) - h > th * .45;
    const cutout = g => { if (hole) punch(g, hole); return g; };
    add(o.under ?? 'cloth', cutout(solid(64, 56, (v, a) => { const y = mix(y1, y0, .5 - .5 * cos(v * PI)); return spot(a, y, 0); }, { tile, shade: (u, v) => { const y = mix(y1, y0, .5 - .5 * cos(v * PI)), a = u * 2 * PI; return dirt(a, y) * .8 * sunk(a, y, 0); } })));
    const ROW = far ? [[-1, 0], [-.97, 1.25], [-.5, 1], [.5, 1], [.97, 1.25], [1, 0]] : [[-1, 0], [-1, .8], [-.95, 1.35], [-.86, 1.15], [-.5, 1], [0, 1], [.5, 1], [.86, 1.15], [.95, 1.35], [1, .8], [1, 0]], hem = [];
    for (const { mid, wide, H, ph, w } of lie) {
      const nu = cut(o.nu ?? 104, far && o.nu < 60 ? 14 : 24), nv = ROW.length - 1, known = new Map(), where = (u, v) => { const key = round(v * nv) * 2 + u; let w = known.get(key); if (!w) known.set(key, w = find(u, v)); return w; }, find = (u, v) => { const [x, k] = ROW[round(v * nv)], a = u * 2 * PI, y = mid(a) - x * wide(a) * (1 - .012 * noise(u * 90, x, ph)), fold = 1.1 * noise(cos(a) * 1.5 + ph, sin(a) * 1.5, x * 3.2 + ph) * step(1, .7, abs(x)); const base = read(H, a, y); return [a, y, base + th * k + (k ? fold : -1), base + th]; };
      const g = grid(nu, nv, (u, v) => spot(...where(u, v)), { loop: true, tile, wear: (u, v) => { const [a, y] = where(u, v); return .95 * step(-.1, .7, noise(sin(a) * 2.2 + ph, y * .013, cos(a) * 2.2)) * step(-.2, .4, noise(ph * 5)) + .3 * step(.6, 1, (y - y0) / (y1 - y0)); }, shade: (u, v) => { const [a, y, , h] = where(u, v), x = abs(ROW[round(v * nv)][0]); return dirt(a, y) * sunk(a, y, h) * (x === 1 ? .6 : x > .9 ? .9 : 1) * (1 + .05 * noise(a * 3, x * 4, ph)); } });
      const I = g.index.array, W = nu + 1, keep = [], gone = k => { const [a, y, , h] = where(k % W / nu, floor(k / W) / nv); return y < y0 - 1 || y > y1 + 1 || hid(a, y, h); }, dead = Array.from({ length: W * (nv + 1) }, (_, k) => gone(k)); for (let k = 0; k < I.length; k += 3) if (!(dead[I[k]] && dead[I[k + 1]] && dead[I[k + 2]])) keep.push(I[k], I[k + 1], I[k + 2]); g.setIndex(keep);
      { const N = g.attributes.normal; let turnd = 0; for (let k = (nv >> 1) * W; k < ((nv >> 1) + 1) * W; k += 4) { const [a, y, h] = where(k % W / nu, .5); turnd += spot(a, y, h + 9).sub(spot(a, y, h)).dot(V(N.getX(k), N.getY(k), N.getZ(k))) > 0 ? 1 : -1; } if (turnd < 0) { for (let k = 0; k < keep.length; k += 3) [keep[k], keep[k + 1]] = [keep[k + 1], keep[k]]; g.setIndex(keep); for (let k = 0; k < N.array.length; k++) N.array[k] *= -1; } }
      add('cloth', cutout(g));
      // the cut edge: short ends of thread, side by side
      const n = round(2 * PI * f(clamp(mid(0), y0, y1))[0] / 3.6 * many); if (!far) for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
        const a = (i + rnd(-.2, .2)) / n * 2 * PI, q = wide(a), y = mid(a) + s * q, h = read(H, a, clamp(y, y0, y1)); if (y < y0 + 3 || y > y1 - 3 || hid(a, y, h + th)) continue;
        const long = rnd() < .04 ? rnd(7, 13) : rnd(1.5, 4), sl = rnd(-.012, .012) + .01, p = spot(a, y - s * 5, h + th * 1.35), e = spot(a + sl, y + s * long, h + th * .5); if (hole && hole(p)) continue; const c = spot(a, y, h + 9).sub(spot(a, y, h)).normalize(); hem.push([p, e, c, 1.25 / sqrt(many), dirt(a, y) * rnd(.66, 1.02)]);
      }
    }
    add('thread', threads(hem));
    return { spot, top: (a, y) => spot(a, y, read(F, a, y)), f };
  }
  /** A limb wrapped the same way, from a to b. */
  const limb = (a, b, radii, w, o = {}) => {
    const L = a.distanceTo(b), d = b.clone().sub(a).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), d), n = o.n ?? round(L / (w * .72)), dir = o.dir ?? 1;
    const S = Array.from({ length: n }, (_, i) => { const y = (i + .6) / n * L, k = (o.tilt ?? .55) * w; return [y + k * dir, y - k * dir, w]; });
    return wrap(radii.map(([t, r]) => [t * L, r]), S, { x: 0, z: 0, local: true, flat: 1, slim: 2, tone: .9, nu: 40, th: 3.4, wander: 1.5, place: p => p.applyQuaternion(q).add(a), ...o });
  };
  /** A loose thread, hung on a bone of its own so that it can stir. */
  let loose = 0; const stray = (parent, pts, r = .9) => { on(`Loose${++loose}`, parent, pts[0]); add('thread', wisp(pts, r)); };
  /** A free strip of bandage along points, w px wide, turning by twist(t), its end a tassel. */
  const ribbon = (pts, w, twist = () => 0, o = {}) => {
    const c = new THREE.CatmullRomCurve3(pts), nu = 10, nv = cut(o.seg ?? 40, 10), wd = typeof w === 'function' ? w : () => w;
    const P = (x, t, s) => { const p = c.getPointAt(t), d = c.getTangentAt(t), a = twist(t), e = V(cos(a), 0, sin(a)); if (o.flat) e.set(-d.y, d.x, 0).multiplyScalar(cos(a)).add(V(0, 0, sin(a))); e.addScaledVector(d, -e.dot(d)).normalize(); const n = d.clone().cross(e).normalize(); return { p: p.addScaledVector(e, x * wd(t) / 2).addScaledVector(n, 2.5 * noise(x * 1.5, t * 7, 3) + s), n, e, d }; };
    for (const s of [1, -1]) add('cloth', grid(nu, nv, (u, v) => P(u * 2 - 1, v, s * 1.3 * sqrt(max(0, 1 - abs(u * 2 - 1) ** 6))).p, { tile: 330, flip: s > 0, shade: (u, v) => (o.tone ?? 1) * mix(.82, 1, step(0, .15, v)) * (1 + .1 * noise(u * 3, v * 9, 1)) }));
    const rows = [], n = round(c.getLength() / 3.4 * many); for (let i = 0; i < n; i++) for (const x of [-1, 1]) { const q = P(x, (i + rnd()) / n, 1.2); rows.push([q.p.clone().addScaledVector(q.e, -x * 4), q.p.clone().addScaledVector(q.e, x * rnd(2, 5)).addScaledVector(q.d, 2), q.n, 1.2, rnd(.9, 1.1)]); }
    if (o.end !== false) for (let i = 0; i < 26; i++) { const x = rnd(-1, 1), q = P(x, 1, rnd(-1, 1)); rows.push([q.p.clone().addScaledVector(q.d, -4), q.p.clone().addScaledVector(q.d, rnd(8, 26)).addScaledVector(q.e, x * rnd(0, 5)), q.n, 1.1, rnd(.9, 1.1)]); }
    add('thread', threads(rows)); return P;
  };

  /* ---------- stag beetle: the horn stands out of the wrapping ---------- */
  if (wanted('beetle')) { enter('beetle'); spine(567, 960, 62);
    const C = 567, b = wrap([[560, 1], [563, 28], [575, 48], [600, 64], [650, 74], [700, 94], [750, 114], [800, 130], [850, 150], [900, 164], [960, 171], [1010, 173], [1060, 170], [1110, 165], [1160, 155], [1210, 143], [1255, 124], [1295, 98], [1325, 72], [1355, 56], [1378, 34], [1389, 1]],
      [[1368, 1372, 44], [1330, 1350, 48], [1345, 1318, 46], [600, 566, 46], [560, 620, 48], [690, 650, 62], [655, 730, 58], [722, 700, 66, -14], [1235, 1205, 90], [1190, 1310, 78], [800, 900, 78], [930, 1010, 70], [1100, 1010, 72], [830, 772, 66, -26], [1060, 872, 92], [870, 1042, 88], [1120, 1262, 86], [1296, 1100, 74]], { x: C, flat: .86, wander: 6 });
    on('Horn', '', at(577, 570, 0)); const q = (x, y, z = 6) => at(x, y, z);
    add('horn', tube([q(571, 590), q(572, 540), q(581, 480), q(583, 440)], turned([[0, 36], [.2, 33], [.5, 26], [.8, 24], [1, 21]]), { seg: 40, sides: 26, wear: (t, u, p) => .85 * step(.2, .7, noise(p.x * .12, p.y * .02, p.z * .1)) }));
    for (const s of [-1, 1]) { const x = v => 583 + s * v; add('horn', tube([q(x(1), 476), q(x(5), 442, 6), q(x(25), 406, 9), q(x(47), 383, 12), q(x(63), 363, 14)], turned([[0, 22], [.35, 21.5], [.6, 16], [.82, 12], [1, 6.5]]), { seg: 26, sides: 18, round: 1 }), tube([q(x(38), 392, 12), q(x(35), 380, 16), q(x(33), 371, 18)], turned([[0, 11], [.6, 7.5], [1, 5]]), { seg: 14, sides: 14, round: 1 })); if (s < 0) add('horn', ball(q(583, 434), [21, 25, 21], { nu: 30, nv: 20 })); add('hornTip', ball(q(x(63.5), 362, 14), [6, 5.5, 6], { nu: 14, nv: 10 }), ball(q(x(33), 370, 18), 4.6, { nu: 12, nv: 8 })); }
    bone(who); pin(b.top(.52, 836).add(V(0, 0, 1)), b.top(.78, 858).add(V(0, 0, 2))); pin(b.top(-.72, 776).add(V(0, 0, 1)), b.top(-.76, 786)); pin(b.top(.6, 990), b.top(.74, 1002));
    for (const s of [-1, 1]) { stray('', [at(C + s * 172, 958, 20), at(C + s * 186, 966, 26), at(C + s * 196, 979, 24)], 1.3); stray('', [at(C + s * 172, 1096, 20), at(C + s * 184, 1104, 24), at(C + s * 197, 1114, 22)], 1.3); }
    stray('', [b.top(.18, 1000), at(608, 1010, 165), at(613, 1020, 166)], 1.8);
  }

  /* ---------- cricket: long feelers, folded hind legs ---------- */
  if (wanted('cricket')) { enter('cricket'); spine(1178, 900, 40);
    const C = 1178, S = [[1335, 1345, 44], [1300, 1318, 50], [1318, 1290, 46], [600, 575, 60], [585, 640, 54]];
    for (const [m, A, w] of [[655, 62, 60], [775, 84, 66], [905, 88, 66], [1045, 88, 64], [1180, 72, 58]]) S.push([m + 58, m + 58, w * .9, -22], [m - A * .9 + 16, m + A + 16, w], [m + A, m - A, w]);
    S.splice(5, 0, [1262, 1255, 52]);
    const b = wrap([[556, 1], [560, 28], [572, 48], [600, 64], [650, 67], [700, 76], [750, 87], [800, 91], [900, 92], [1000, 90], [1100, 86], [1150, 82], [1200, 74], [1250, 62], [1300, 44], [1335, 35], [1350, 22], [1358, 1]], S, { x: C, wander: 3 });
    for (const s of [-1, 1]) {
      const k = s < 0 ? 'L' : 'R', X = v => C + s * v, knee = at(X(207), 726, 18), hip = at(X(92), 1090, -34);
      on(`Thigh${k}`, 'Bend2', hip); limb(hip, at(X(196), 716, -12), [[0, 1], [.01, 8], [.05, 15], [.3, 27], [.7, 33], [.93, 30], [.99, 14], [1, 1]], 62, { dir: s, n: 9 });
      on(`Shin${k}`, `Thigh${k}`, knee); limb(at(X(209), 698, 20), at(X(92), 1354, 48), [[0, 1], [.006, 16], [.03, 28], [.08, 29], [.3, 25], [.7, 17.5], [.97, 14], [.992, 9], [1, 1]], 46, { dir: -s, n: 17, tilt: .36 });
      const q = (s < 0 ? [[1145, 584, 38], [1120, 495, 44], [1083, 375, 46], [1038, 285, 40], [973, 196, 28]] : [[1211, 584, 38], [1244, 490, 44], [1300, 375, 46], [1364, 280, 40], [1453, 196, 28]]).map(([x, y, z]) => at(x, y, z)), c = new THREE.CatmullRomCurve3(q), J = [0, .07, .235, .32, .405, .53, .62, .7, .77, .85, .92, 1]; let last = '';
      J.slice(0, -1).forEach((t0, i) => {      // jointed like a fishing rod
        const t1 = J[i + 1], n = i < 5 ? 'Feeler' : 'Whip'; on(`${n}${k}`, n === 'Whip' ? `Feeler${k}` : '', c.getPointAt(i < 5 ? 0 : J[5])); const r = t => mix(9.5, 2.1, t ** .8);
        add(i > 6 ? 'hornTip' : 'horn', tube(Array.from({ length: 6 }, (_, j) => c.getPointAt(mix(t0, t1, j / 5))), t => r(mix(t0, t1, t)) * (i ? mix(.86, 1.06, t) : 1.15), { seg: 14, sides: 12, wear: t => .4 * step(.75, 1, t) })); if (i < 10) add('hornTip', ball(c.getPointAt(t1), r(t1) * 1.12, { nu: 12, nv: 8 }));
        for (let j = 0; j < 2; j++) { const o = c.getPointAt(mix(t0, t1, rnd(.3, 1))), d = V(rnd(-1, 1), rnd(-.2, 1), rnd(0, .6)).normalize(); add('thread', wisp([o, o.clone().addScaledVector(d, 12), o.clone().addScaledVector(d, 22).add(V(0, 4, 0))], .4)); }
      });
      stray(`Shin${k}`, [at(X(180), 926, 40), at(X(196), 938, 46), at(X(205), 954, 46)], 1.2); stray(`Shin${k}`, [at(X(112), 1306, 54), at(X(124), 1322, 58), at(X(133), 1348 - 20 * (s < 0), 56)], 1.2);
    }
    stray('ShinR', [at(1404, 722, 30), at(1418, 718, 34), at(1430, 713, 34)], 1.6);
  }

  /* ---------- moth: wings and feathers left out of the wrapping ---------- */
  if (wanted('moth')) { enter('moth'); spine(1783, 900, 50);
    const C = 1783;
    wrap([[555, 1], [559, 28], [570, 46], [600, 67], [650, 73], [690, 92], [740, 109], [800, 118], [860, 123], [920, 124], [1000, 121], [1060, 116], [1110, 107], [1160, 92], [1210, 76], [1260, 60], [1310, 48], [1340, 36], [1352, 22], [1359, 1]],
      [[1335, 1345, 44], [1318, 1300, 46], [1270, 1322, 52], [575, 600, 60], [622, 600, 58], [600, 655, 56], [690, 662, 66], [900, 860, 90], [1140, 1100, 76], [690, 830, 80], [822, 690, 88], [800, 886, 84], [985, 1035, 72], [955, 832, 88], [1150, 1190, 60], [985, 1062, 60], [1096, 972, 84], [1240, 1108, 72], [1200, 1282, 50], [1292, 1215, 54]], { x: C, wander: 5 });
    for (const s of [-1, 1]) {
      const k = s < 0 ? 'L' : 'R', X = x => C - s * (x - C) * 1;      // written for the left side
      const wing = (n, mat, box, outline, root, z, lean) => {
        const O = outline.map(([x, y]) => V(x, y)), len = O.length, c = V(...root), nu = cut(116, 50), nv = cut(12, 8), along = u => { const t = (u * len) % len, i = floor(t); return O[i].clone().lerp(O[(i + 1) % len], t - i); };
        on(`${n}${k}`, 'Bend1', at(X(root[0]), root[1], z));
        const Z = p => z + lean * (p.y - root[1]) + 6 * sin((p.x - root[0]) * .03) + 4 * noise(p.x * .02, p.y * .02, 2);
        for (const sd of [1, -1]) { const g = grid(nu, nv, (u, v) => { const e = along(u), w = 1 - (1 - v) ** 1.6, p = c.clone().lerp(e, w), d = e.distanceTo(c) * (1 - w); return at(X(p.x), p.y, Z(p) + sd * 2.4 * sqrt(1 - max(0, 1 - d / 5) ** 2)); }, { flip: (sd > 0) === (s < 0), shade: (u, v) => mix(.7, 1, step(.1, .4, v)) });
          const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = -s * p.getX(i) + C, y = GUESTS.moth.y - p.getY(i), xx = s < 0 ? p.getX(i) + C : C - p.getX(i); uv.setXY(i, (xx - box[0]) / (box[2] - box[0]), 1 - (y - box[1]) / (box[3] - box[1])); }
          const N = g.attributes.normal; let sum = 0; for (let i = 0; i < N.count; i++) sum += N.getZ(i); if (sum * sd < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; } add(mat, g); }
        const rows = []; for (let i = 0; i < 420 * many; i++) { const u = n === 'Fore' ? rnd(.29, .86) : rnd(.24, .78), e = along(u), q = along(u + .004); const d = V(q.y - e.y, e.x - q.x).normalize(); if (d.dot(e.clone().sub(c)) < 0) d.negate(); const z = Z(e) + rnd(-1.5, 1.5), l = rnd(4, 9); rows.push([at(X(e.x - d.x * 3), e.y - d.y * 3, z), at(X(e.x + d.x * l), e.y + d.y * l + 1, z), V(0, 0, rnd() < .5 ? 1 : -1), .8, n === 'Fore' ? rnd(.3, .55) : rnd(.5, .75), .3]); } add('thread', threads(rows));
      };
      wing('Fore', 'fore', [1412, 825, 1712, 1481], [[1660, 838], [1640, 868], [1600, 957], [1560, 1048], [1515, 1138], [1475, 1228], [1441, 1318], [1424, 1398], [1421, 1455], [1431, 1469], [1455, 1465], [1470, 1448], [1482, 1438], [1495, 1423], [1515, 1413], [1529, 1394], [1532, 1360], [1535, 1332], [1539, 1360], [1545, 1391], [1560, 1368], [1580, 1343], [1600, 1328], [1612, 1313], [1628, 1299], [1650, 1270], [1690, 1160], [1705, 1000], [1700, 860]], [1672, 880], -34, .02);
      wing('Hind', 'hind', [1565, 880, 1721, 1295], [[1660, 890], [1628, 958], [1607, 1040], [1592, 1120], [1577, 1230], [1579, 1268], [1600, 1279], [1625, 1279], [1650, 1262], [1672, 1250], [1692, 1227], [1712, 1190], [1716, 1000], [1700, 900]], [1684, 930], -18, .03);
      const q = (s < 0 ? [[1757, 582, 42], [1738, 545, 46], [1700, 482, 48], [1650, 437, 44], [1583, 393, 34]] : [[1820, 580, 42], [1852, 543, 46], [1913, 482, 48], [1980, 437, 44], [2058, 400, 34]]).map(([x, y, z]) => at(x, y, z)), c = new THREE.CatmullRomCurve3(q), len = table([[0, 6], [.1, 18], [.3, 40], [.55, 38], [.8, 24], [1, 5]]); on(`Feeler${k}`, '', q[0]);
      add('feather', tube(q, t => mix(6, 1.2, t ** .8) * (t < .12 ? 1.35 : 1), { seg: 40, sides: 10, tile: 50 })); const n = far ? 20 : 44; for (let i = 0; i < n; i++) for (const j of [-1, 1]) { const t = .1 + .9 * (i + .5) / n, o = c.getPointAt(t), d = c.getTangentAt(t), w = V(-d.y, d.x, 0).multiplyScalar(j).normalize(), l = len(t) * rnd(.93, 1.05) * (j * s > 0 ? .85 : 1), e = d.clone().multiplyScalar(.55).addScaledVector(w, .83).normalize(); add('feather', tube([o, o.clone().addScaledVector(e, l * .5), o.clone().addScaledVector(e, l).addScaledVector(d, l * .12).add(V(0, 0, -4))], p => (far ? 2.5 : 1.15) * mix(1, .5, p), { seg: 8, sides: 4, cap: false, shade: () => 1.1 })); }
    }
    stray('', [at(1662, 925, 30), at(1654, 916, 40), at(1648, 915, 40)], 1.5); stray('', [at(1848, 920, 105), at(1845, 935, 112), at(1841, 950, 112)], 1);
  }

  /* ---------- snail: eyes on stalks, and a shell that still shows its spiral ---------- */
  if (wanted('snail')) { enter('snail'); spine(388, 900, 50);
    const X = 388, b = wrap([[414, 1, 398], [420, 24, 398], [440, 44, 397], [470, 58, 395], [510, 71, 392], [560, 81, 390], [620, 90, 390], [700, 107, 389], [780, 123, 389], [860, 130, 388], [940, 128, 387], [1010, 121, 387], [1080, 112, 387], [1150, 101, 387], [1220, 90, 387], [1290, 74, 388], [1340, 60, 391], [1370, 42, 391], [1387, 22, 391], [1394, 1, 391]],
      [[1375, 1350, 46], [1330, 1366, 52], [1345, 1312, 46], [450, 480, 48], [500, 440, 46], [465, 530, 52], [650, 620, 80], [845, 800, 90], [1120, 1060, 100], [610, 710, 62], [575, 530, 62, 4], [730, 850, 70], [760, 645, 70], [955, 905, 60], [1000, 760, 76], [1130, 1220, 78], [830, 925, 76, 4], [1080, 985, 80, 10], [1235, 1200, 66, 18]], { x: X, wander: 5, flat: .9 });
    for (const [k, a, e, ball0] of [['L', [377, 452, 14], [344, 312, 22], [340, 293, 23]], ['R', [424, 448, 14], [484, 314, 22], [492, 293, 23]]]) { on(`Eye${k}`, '', at(...a)); limb(at(...a), at(...e), [[0, 1], [.02, 18], [.2, 20], [.6, 15.5], [.97, 14.5], [1, 1]], 30, { n: 7, dir: k === 'L' ? 1 : -1, nu: 30, tilt: .25 }); add('eye', ball(at(...ball0), 23, { nu: 40, nv: 28, tile: 200 })); }
    on('Shell', 'Bend2', at(500, 900, -40));
    const T = [[520, 815, -56, 60], [585, 787, -48, 62], [650, 802, -44, 60], [697, 850, -42, 53], [715, 915, -42, 45], [712, 985, -42, 44], [682, 1045, -42, 48], [625, 1084, -42, 52], [568, 1070, -40, 50], [545, 1012, -34, 46], [543, 945, -24, 42], [568, 893, -12, 39], [612, 878, -2, 35], [655, 898, 4, 31], [676, 938, 8, 27], [672, 982, 12, 25], [642, 1008, 15, 23], [610, 992, 18, 21], [605, 958, 20, 19], [628, 937, 23, 16], [654, 948, 25, 14], [656, 972, 27, 12], [638, 980, 29, 10], [630, 966, 30, 8], [640, 960, 31, 7]];
    const c = new THREE.CatmullRomCurve3(T.map(([x, y, z]) => at(x, y, z)), false, 'centripetal'), L = c.getLength(), rad = table(T.map((r, i) => [i / (T.length - 1), r[3]])), par = u => c.getUtoTmapping(u);
    const edges = [0]; while (edges[edges.length - 1] < 1) { const u = edges[edges.length - 1]; edges.push(min(1, u + rad(par(u)) * rnd(.82, 1.12) / L)); }      // each strip starts over the end of the last
    const fr = c.computeFrenetFrames(8, false), rows = []; edges.slice(0, -1).forEach((u0, i) => {
      const u1 = min(1, edges[i + 1] + .016), nv = 8, nu = cut(44, 14), slant = rnd(-.08, .08), S = (a, v, extra = 0) => { const n = V(0, 0, 1), u = clamp(mix(u0, u1, v) + slant * (u1 - u0) * sin(a)), p = c.getPointAt(u), d = c.getTangentAt(u), e = d.clone().cross(n).normalize(), m = e.clone().cross(d).normalize(), r = rad(par(u)), k = r * (.93 + .035 * noise(a * 2, i, v)) + (1 - v) * r * .085 * (v < .001 ? .75 : 1) + (v > .001 && v < .2 ? .8 : 0) + extra; return { p: p.addScaledVector(e, cos(a) * k).addScaledVector(m, sin(a) * k), n: e.multiplyScalar(cos(a)).addScaledVector(m, sin(a)), d }; };
      const g = grid(nu, nv, (u, v) => S(u * 2 * PI, v).p, { loop: true, tile: 330, spin: true, shade: (u, v) => { const a = u * 2 * PI, front = sin(a); return mix(.42, .8, step(-.25, .75, front)) * mix(1, .5, step(.45, .75, v)) * mix(1, .9, step(.3, 1, u0)); } });
      const P0 = S(0, .5), P1 = g.attributes.position, N = g.attributes.normal; if (V(N.getX(4 * (nu + 1)), N.getY(4 * (nu + 1)), N.getZ(4 * (nu + 1))).dot(P0.n) < 0) { const I = g.index.array; for (let q = 0; q < I.length; q += 3) [I[q], I[q + 1]] = [I[q + 1], I[q]]; for (let q = 0; q < N.array.length; q++) N.array[q] *= -1; } add('cloth', g);
      const n = round(rad(par(u0)) * 2 * PI / 3.8 * many); for (let j = 0; j < n; j++) { const a = j / n * 2 * PI, s = S(a, .06, 1); if (s.n.z < -.7) continue; rows.push([s.p, s.p.clone().addScaledVector(s.d, -rnd(5, 8)).addScaledVector(s.n, -1.5), s.n, 1.2, rnd(.86, 1.05) * mix(.5, .88, step(-.25, .75, s.n.z)), .6]); }
    }); add('thread', threads(rows)); add('cloth', ball(at(637, 962, 30), [11, 11, 9], { nu: 16, nv: 12, tile: 330 }), ball(at(612, 950, -40), [90, 100, 44], { nu: 30, nv: 20, tile: 330, shade: .4 }));
    bone(who); pin(b.top(.44, 626).add(V(0, 0, 3)), b.top(.32, 636)); pin(b.top(-.33, 740), b.top(-.02, 742)); pin(b.top(-.12, 838), b.top(-.1, 808)); pin(b.top(.55, 806), b.top(.42, 814));
    stray('', [at(262, 903, 20), at(244, 918, 26), at(230, 941, 24)], 1.4); stray('', [b.top(-.6, 566), at(318, 566, 60), at(295, 562, 62)], 1.3); stray('', [b.top(.18, 618), b.top(.12, 645).add(V(0, 0, 3)), b.top(.06, 672).add(V(0, 0, 2))], 1.5); stray('', [at(296, 1262, 24), at(294, 1282, 30), at(293, 1296, 28)], .8);
  }

  /* ---------- nobody in particular ---------- */
  if (wanted('plain')) { enter('plain'); spine(1177, 860, 60);
    const C = 1177, S = [[1375, 1360, 48], [1345, 1370, 52], [415, 440, 60], [450, 405, 58], [480, 484, 74, -14], [1292, 1296, 72, 14], [1215, 1222, 66, 12]];
    for (const [m, A, w] of [[592, 72, 84], [762, 84, 92], [930, 86, 92], [1118, 82, 84]]) S.push([m - A + 14, m + A + 26, w], [m + A, m - A, w]);
    const b = wrap([[384, 1], [387, 30], [398, 54], [425, 82], [465, 100], [510, 109], [560, 122], [620, 135], [700, 144], [780, 150], [860, 152], [940, 151], [1000, 148], [1060, 138], [1120, 129], [1180, 118], [1230, 98], [1280, 80], [1325, 73], [1350, 60], [1375, 44], [1390, 24], [1398, 1]], S, { x: C, wander: 5 });
    for (const m of [516, 676, 845, 1046]) for (const j of [0, 1]) add('cord', tube(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 2 * PI, y = m + 44 * (1 - cos(a)) * (cos(a) > 0 ? 1 : .6) + 8 * sin(a), q = a * 22 + j * PI, p = b.top(a, y), n = b.spot(a, y, 10).sub(b.spot(a, y, 0)).normalize(); return p.addScaledVector(n, 3 + 1.7 * sin(q)).add(V(0, 2.1 * cos(q), 0)); }), 3, { ring: true, seg: 150, sides: 6, tile: 16 }));
    stray('', [at(1040, 655, 30), at(1016, 668, 36), at(999, 702, 34)], 1.4); stray('', [at(1296, 542, 30), at(1316, 556, 38), at(1336, 571, 38)], 1.3); stray('', [at(1322, 935, 30), at(1336, 944, 36), at(1348, 951, 34)], 1.6); stray('', [at(1300, 1192, 30), at(1314, 1216, 38), at(1329, 1246, 38)], 1.3); stray('', [at(1092, 1276, 30), at(1078, 1298, 36), at(1072, 1326, 34)], 1.2); stray('', [b.top(.2, 1262), at(1201, 1272, 100), at(1206, 1286, 100)], 2);
  }

  /* ---------- the empty one: split down the front, nobody home ---------- */
  if (wanted('empty')) { enter('empty');
    const C = 1918, gap = table([[566, 0], [575, 7], [640, 12], [700, 22], [780, 44], [860, 72], [940, 92], [1000, 96], [1050, 88], [1100, 62], [1140, 28], [1166, 0]]), X = p => p.x + C, Yy = p => GUESTS.empty.y - p.y, open = (p, k = 0) => p.z > -10 && Yy(p) > 566 - k && Yy(p) < 1166 + k && abs(X(p) - C - 3) < gap(clamp(Yy(p), 566, 1166)) + k;
    on('Sack', '', at(C, 378, 0)); const body = [[402, 1], [406, 24], [418, 40], [450, 50], [490, 60], [520, 74], [560, 104], [600, 128], [660, 140], [760, 146], [880, 140], [960, 122], [1040, 106], [1100, 98], [1150, 86], [1200, 66], [1235, 44], [1258, 22], [1266, 1]];
    wrap(body, [[1240, 1225, 60], [1235, 1165, 58], [1130, 1190, 66], [1060, 1040, 90], [960, 980, 90], [860, 850, 100], [750, 760, 100], [640, 660, 90], [560, 548, 70], [548, 572, 50, -22], [430, 445, 40], [495, 440, 52], [455, 410, 34], [540, 505, 40, -10]], { x: C, z: -46, flat: .74, hole: p => open(p), wander: 4 });
    // the lining: dark velvet, drawn in folds
    const inn = table(body.map(([y, r]) => [y, max(.5, r - 7)])); const lining = grid(cut(110, 30), cut(60, 16), (u, v) => { const a = u * 2 * PI, y = mix(520, 1258, v), r = inn(y), fold = 5 * sin(a * 7 + 2 * noise(a, y * .01)) * step(520, 640, y); return at(C + sin(a) * (r - fold - 3), y, -46 + cos(a) * (r - fold - 3) * .74); }, { loop: true, tile: 160, shade: (u, v) => mix(.25, 1.1, step(.35, .85, v)) }); punch(lining, p => open(p, -2)); { const I = lining.index.array, N = lining.attributes.normal, p = lining.attributes.position, k = (cut(110, 30) + 1) * (cut(60, 16) >> 1); if (N.getZ(k) * (p.getZ(k) + 46) > 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; } } add('lining', lining);
    // its torn lips: a rolled edge of cloth with threads hanging out
    const face = (x, y) => { const [r] = [table(body)(y)]; return -46 + .74 * sqrt(max(0, r * r - (x - C) ** 2)); }, lip = s => Array.from({ length: 22 }, (_, i) => { const y = mix(566, 1166, i / 21), x = C + 3 + s * (gap(y) + 2 + 3 * noise(y * .05, s)); return at(x, y, face(x, y) + 5); }), fr = [];
    for (const s of [-1, 1]) { const q = lip(s), c = new THREE.CatmullRomCurve3(q); add('cloth', tube(q, t => 5.5 + 1.5 * noise(t * 20, s), { seg: 60, sides: 10, tile: 330, shade: () => .9 })); for (let i = 0; i < 150 * many; i++) { const o = c.getPointAt(rnd()), l = rnd() < .08 ? 16 : rnd(3, 7); fr.push([o.clone().add(V(s * 4, 0, 4)), o.clone().add(V(-s * l, rnd(-7, 2), 0)), V(0, 0, 1), 1.2, rnd(.6, .95)]); } } add('thread', threads(fr));
    // two sides that hang open like empty sleeves, each with a hole worn through
    for (const s of [-1, 1]) {
      const k = s < 0 ? 'L' : 'R', x = v => C + s * v, hx = 154 - (s > 0 ? 6 : 0), hy = s < 0 ? 850 : 862, hw = s < 0 ? 24 : 31, hh = s < 0 ? 66 : 50, hole = p => p.z > 10 && ((X(p) - x(hx) - (Yy(p) - hy) * -.12 * s) / hw) ** 2 + ((Yy(p) - hy) / hh) ** 2 < 1 + .25 * noise(p.x * .12, p.y * .12);
      on(`Side${k}`, 'Sack', at(x(80), 560, 0)); const R = [[546, 1, x(74), 6], [550, 22, x(76), 6], [566, 46, x(80), 8], [600, 68, x(88), 12], [660, 82, x(97), 16], [740, 88, x(112), 20], [820, 88, x(133), 20], [890, 80, x(146), 20], [960, 65, x(152), 18], [1030, 50, x(157), 16], [1090, 40, x(160), 14], [1140, 33, x(163), 14], [1175, 22, x(164), 14], [1194, 1, x(164), 14]], tilt = (o, i, w, g) => s < 0 ? [o, i, w, g] : [i, o, w, g];
      const lobe = wrap(R, [tilt(1170, 1160, 44), tilt(1130, 1150, 50), tilt(1100, 1070, 60), tilt(580, 590, 70), tilt(660, 640, 80), tilt(800, 800, 100), tilt(890, 900, 90), tilt(985, 1000, 80), tilt(640, 560, 60), tilt(760, 640, 84), tilt(1060, 880, 78), tilt(815, 735, 56), tilt(1110, 1010, 56)], { x: C, flat: .62, hole, wander: 5, nu: 80 });
      add('hollow', solid(40, 40, (v, a) => { const y = mix(1180, 565, v), [r, xx, z] = table(R)(y); return at(xx + sin(a) * max(1, r - 13), y, z + cos(a) * max(1, r - 13) * .5); }, { tile: 120, shade: (u, v) => mix(.55, .85, v) }));
      const ring = []; for (let i = 0; i < 90 * many; i++) { const a = rnd(0, 2 * PI), px = x(hx) + cos(a) * hw + sin(a) * hh * -.12 * s, py = hy + sin(a) * hh, l = rnd() < .12 ? 13 : rnd(2, 6), [r, xx, z] = table(R)(py), zz = q => z + 14 + .62 * sqrt(max(0, r * r - (q - xx) ** 2)); ring.push([at(px + cos(a) * 5, py + sin(a) * 4, zz(px)), at(px - cos(a) * l + rnd(-5, 5), py - sin(a) * l * .6 + rnd(0, 6), zz(px) - 5), V(0, 0, 1), 1.2, rnd(.6, .95)]); } add('thread', threads(ring));
      // the loose end, long enough to swing
      const e = s < 0 ? [[1788, 1085, 44], [1802, 1160, 48], [1778, 1240, 40], [1755, 1318, 34], [1748, 1392, 30]] : [[2036, 1072, 44], [2026, 1130, 48], [2046, 1200, 42], [2064, 1290, 34], [2070, 1362, 30]], q = e.map(p => at(...p)), wide = t => mix(34, 30, t) * (1 - .62 * exp(-(((t - .76) / .1) ** 2))) * (t > .8 ? 1.15 : 1);
      on(`End${k}`, `Side${k}`, q[0]); ribbon(q, wide, t => s * (.35 + 1.1 * step(.35, .8, t))); add('thread', wisp([q[4], q[4].clone().add(V(s < 0 ? -8 : -16, -24, 3)), q[4].clone().add(V(s < 0 ? -24 : -34, -56, 2))], 1.2));
      stray(`Side${k}`, [at(x(218), s < 0 ? 1030 : 960, 20), at(x(238), s < 0 ? 1050 : 985, 26), at(x(248), s < 0 ? 1082 : 1046, 24)], 1.3);
    }
    // a last strip tied across the split, and the threads it left
    on('Tie', 'Sack', at(C, 696, 96)); ribbon([at(1822, 700, 78), at(1850, 712, 100), at(1890, 708, 108), at(1925, 694, 110), at(1970, 676, 106), at(2026, 672, 76)], t => mix(34, 30, t) * (1 - .55 * exp(-(((t - .5) / .12) ** 2))), t => .25 * sin(t * 6), { flat: true, end: false }); add('cloth', ball(at(1822, 700, 80), [8, 14, 7], { nu: 16, nv: 12 }), ball(at(2026, 672, 78), [8, 13, 7], { nu: 16, nv: 12 }));
    add('thread', wisp([at(1935, 690, 112), at(1912, 716, 116), at(1893, 723, 114)], 1.2), wisp([at(1905, 700, 112), at(1938, 728, 114), at(1970, 738, 104)], 1.2)); stray('Sack', [at(1862, 800, 60), at(1876, 835, 70), at(1846, 880, 66)], 1.2); stray('Sack', [at(1968, 770, 60), at(1958, 800, 70), at(1951, 845, 70)], 1.4); stray('Sack', [at(1832, 1085, 40), at(1845, 1135, 50), at(1898, 1146, 48)], 1.1); stray('Sack', [at(2005, 1000, 40), at(2004, 1100, 48), at(1945, 1140, 48)], 1.1);
    // the rope it hangs by
    bone(who); const strand = (y, j) => { const q = y / 46 * 2 * PI + j * 2 * PI / 3; return at(C + 5.6 * cos(q), y, 5.6 * sin(q)); }; for (let j = 0; j < 3; j++) add('rope', tube(Array.from({ length: 130 }, (_, i) => strand(i / 129 * 372, j)), 5.6, { seg: 260, sides: 8, tile: 34, shade: () => 1 }));
    on('Knot', '', at(C, 372, 0)); bone(`${who}Sack`); for (const [r, h, t] of [[13, 368, .35], [14, 380, -.35], [10, 391, .2]]) add('rope', tube(Array.from({ length: 20 }, (_, i) => { const a = i / 20 * 2 * PI; return at(C + cos(a) * r, h + t * r * cos(a) * 1.1, sin(a) * r); }), 7.2, { ring: true, seg: 40, sides: 8, tile: 34 })); add('rope', tube([at(C - 8, 388, 12), at(C - 5, 405, 22), at(C + 2, 424, 26)], 6, { seg: 14, sides: 8, tile: 30 }), ball(at(C, 382, 0), 13, { nu: 16, nv: 12 }));
  }
  P.finish(); setState(root, only ?? 'beetle'); return root;
}
export function setState(root, state) { const { bones } = root.userData; for (const id of states) if (bones[id]) bones[id].visible = id === state; }
/** They sway from the top; what is loose follows late. */
export const flex = [...states.flatMap((s, i) => [[s, 'z', .045, 1.1 + i * .07], [s, 'x', .03, .8 + i * .05], [s, 'y', .16, .5 + i * .04]]),
  ['beetleHorn', 'z', .03, 1.9], ['cricketFeelerL', 'z', .06, 1.6], ['cricketFeelerR', 'z', -.06, 1.8], ['cricketWhipL', 'z', .1, 2.1], ['cricketWhipR', 'z', -.1, 2.3], ['cricketThighL', 'z', .04, 1.3], ['cricketThighR', 'z', -.04, 1.4], ['cricketShinL', 'z', .05, 1.7], ['cricketShinR', 'z', -.05, 1.8],
  ['mothForeL', 'y', .16, 1.5], ['mothForeR', 'y', -.16, 1.5], ['mothHindL', 'y', .1, 1.7], ['mothHindR', 'y', -.1, 1.7], ['mothFeelerL', 'z', .06, 1.8], ['mothFeelerR', 'z', -.06, 2], ['snailEyeL', 'z', .09, 1.4], ['snailEyeR', 'z', -.09, 1.7], ['snailShell', 'z', .03, 1.2], ['emptySack', 'z', .06, 1.4], ['emptySideL', 'z', .05, 1.6], ['emptySideR', 'z', -.05, 1.7], ['emptyEndL', 'z', .16, 2.2], ['emptyEndR', 'z', .16, 2.4], ['emptyTie', 'x', .05, 2]];
