// You, at last: the silk moth. Wings of printed silk, cream fur, feathered antennae. Front view round x 511, wings folded round x 1177, back view round x 1839.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, PI, UNIT, sin, cos, abs, max, min, exp, sqrt, floor, round, step, mix, clamp, table, noise, rnd, reseed, solid, tube, turned, ball, spots, cut, puppet, setDetail } from './workshop.js';

const FOLD = 5;       // the folded one hangs this much lower on the sheet
export const sheet = { file: 'silk-moth', cx: 511, cy: 790, three: 1177, turn: 0, back: 1839, strips: [975, 1371], views: [[511, 0, 'spread'], [1177, 0, 'folded'], [1839, 180, 'spread']], sets: ['minions', 'silkworm'] };

/* ---------- what the wings are printed with: cut from the sheet ---------- */
const ART = {}, loader = new THREE.TextureLoader();
if (globalThis.document) for (const n of ['fore', 'hind', 'fore-back', 'hind-back', 'fore-n', 'hind-n']) { const t = ART[n] = loader.load(new URL(`./textures/art/moth-${n}.avif`, import.meta.url).href); t.anisotropy = 8; if (!n.endsWith('-n')) t.colorSpace = THREE.SRGBColorSpace; }
/** Printed silk. `other` is the print that shows through as the wings fold: the bright side, once the moth has closed them over itself. */
function print(map, bump, other) {
  const m = new THREE.MeshPhysicalMaterial({ map, normalMap: bump, roughness: .82, vertexColors: true, sheen: .25, sheenRoughness: .5, sheenColor: '#fff1dc', color: '#ffffff' }); m.normalScale.setScalar(.8);
  const u = m.userData.fold = { value: 0 };
  m.onBeforeCompile = s => {
    if (other) { Object.assign(s.uniforms, { other: { value: other }, folded: u }); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D other;uniform float folded;').replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;', 'sampledDiffuseColor=mix(sampledDiffuseColor,texture2D(other,vMapUv)*vec4(.93,.915,.9,1.),folded);diffuseColor*=sampledDiffuseColor;')); }
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.45))*vec3(1.04,.995,.925);\n#include <color_fragment>');
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.05;');      // a little light comes through the silk
  };
  m.customProgramCacheKey = () => `print${!!other}`; m.name = 'print'; return m;
}
/** Hairs are flat ribbons, lit the same from both sides. */
function twoSided(m) {
  m.side = THREE.DoubleSide; const f = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${key}hair`;
  m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.;')); }; return m;
}
export const surfacesFor = ({ make, eyes }) => {
  const f = ART.fore, h = ART.hind, fn = ART['fore-n'], hn = ART['hind-n'];
  return {
    ...eyes, foreFront: print(f, fn), foreBack: print(ART['fore-back'], fn, f), hindFront: print(h, hn), hindBack: print(ART['hind-back'], hn, h),
    fur: twoSided(make('minions.mothFur', { bump: 0, roughness: 1.1, glow: .06, sheen: .25, sheenRoughness: .5, sheenColor: '#fff4e2', color: '#eaddcc' })), felt: make('minions.mothFur', { bump: 1.1, roughness: 1.05, color: '#e8dac8' }),
    thread: make('silkworm.thread', { strand: true, vary: .8, bump: 1.4, color: '#eae0e0' }), stitch: make('silkworm.threadOld', { strand: true, vary: .8, color: '#9a7762' }), quill: make('silkworm.polished', { bump: .15, color: '#e6c3a2', roughness: .85 }), rail: make('silkworm.polished', { bump: .5, color: '#eee0cc' }), horn: make('silkworm.polished', { bump: .3, color: '#a88060', roughness: .7 }), claw: make('silkworm.polished', { bump: .1, color: '#643a28', roughness: .5, clearcoat: .3 }),
  };
};

/* ---------- the wings, traced from the sheet (the left ones; the right are their mirror image) ---------- */
const pts = s => s.split(' ').map(p => p.split(',').map(Number)), lines = s => s.split('|').map(pts);
const WINGS = {
  fore: {
    box: [40, 436, 440, 800], root: [436, 716], tip: [60, 480], z: 0, thick: 5, veinR: 1.35, edge: [0, 66],
    outline: pts('114,448 104,449 94,451 85,453 76,456 67,460 58,465 52,472 48,481 48,490 52,499 59,506 67,512 75,518 81,526 87,534 93,542 98,550 103,558 105,568 107,577 111,586 113,595 113,606 112,616 115,625 118,634 120,644 119,654 117,664 118,674 122,683 126,691 129,700 131,710 133,720 136,729 140,737 147,744 154,751 160,759 166,767 173,774 181,780 190,783 199,785 209,787 218,789 228,789 238,790 248,791 258,791 269,791 279,791 289,791 300,790 310,790 320,790 330,789 340,788 350,788 360,787 370,785 380,784 390,782 399,781 409,779 419,777 428,775 438,773 439,765 439,754 439,744 439,733 439,723 439,713 439,702 439,692 439,682 439,671 434,667 425,663 418,656 411,649 404,641 397,634 390,627 383,620 376,613 369,605 361,599 354,591 347,584 340,576 332,569 325,562 318,555 310,548 303,541 296,534 288,527 281,521 273,514 265,507 257,501 249,495 241,490 233,484 225,479 217,475 208,470 199,466 190,462 181,459 172,456 163,453 154,451 144,449 134,448 124,448'),
    veins: lines('415,700 385,655 355,620 320,583 285,545 250,508 215,488 180,473 140,459 105,457 75,466|62,497 80,493 110,490 150,492 190,502 225,517 262,534 285,545|92,533 115,529 150,532 190,541 230,554 270,570 295,582 330,598 350,617|107,571 140,568 180,573 220,580 260,586 290,587|113,614 140,611 180,612 215,619 250,630 275,646 293,661 330,678 360,690 395,702 412,711|117,667 160,664 220,662 293,660|138,729 180,721 230,712 290,700 352,688|190,774 230,766 280,756 330,747 380,744 418,743'),
    // where each spot of it lies once folded: sheet pixels round 1177, and how far forward
    folded: [[439, 773, 1085, 760, -40], [436, 672, 1095, 712, 14], [430, 720, 1086, 715, 0], [376, 613, 1099, 790, 76], [318, 555, 1115, 860, 98], [265, 507, 1131, 930, 104], [208, 470, 1141, 990, 98], [144, 449, 1146, 1060, 86], [94, 451, 1141, 1110, 74], [67, 460, 1128, 1145, 64], [48, 485, 1100, 1176, 50], [59, 506, 1088, 1168, 44], [93, 542, 1080, 1130, 36], [107, 577, 1067, 1106, 26], [115, 625, 1050, 1086, 10], [119, 660, 1026, 1077, -2], [133, 720, 1005, 1060, -16], [154, 751, 990, 1040, -32], [181, 780, 978, 1003, -50], [250, 765, 990, 950, -62], [340, 750, 1015, 880, -66], [400, 742, 1054, 790, -50], [240, 790, 1006, 955, -95], [320, 790, 1030, 890, -100], [390, 782, 1066, 800, -85], [276, 612, 1074, 921, 58], [255, 612, 1074, 944, 56], [298, 612, 1075, 899, 60], [276, 590, 1091, 921, 72], [276, 635, 1058, 921, 40], [180, 612, 1052, 1015, 36], [180, 573, 1072, 1015, 52]],
  },
  hind: {
    box: [155, 770, 440, 1070], root: [424, 800], tip: [195, 985], z: -9, thick: 5, veinR: 1.3, edge: [23, 92],
    outline: pts('424,778 416,779 408,779 400,780 392,781 385,781 377,782 369,783 361,784 353,784 345,785 338,785 330,786 322,786 314,786 306,787 298,787 290,787 282,787 274,787 266,787 258,787 249,787 241,787 238,794 233,799 227,804 220,807 214,811 208,816 202,821 196,826 190,832 185,838 181,844 177,851 173,857 170,864 166,870 164,877 163,885 163,893 165,901 168,908 169,915 169,923 170,931 172,938 175,945 181,951 186,957 189,963 191,970 193,978 196,985 201,991 207,996 213,999 220,1003 224,1010 228,1016 231,1023 236,1029 243,1032 249,1036 257,1038 264,1040 271,1042 277,1047 283,1052 290,1056 296,1060 304,1060 312,1061 319,1059 327,1058 335,1058 342,1059 350,1058 357,1055 362,1051 370,1050 375,1045 383,1043 387,1037 391,1031 397,1027 399,1020 403,1013 404,1005 408,999 409,992 410,984 413,977 416,970 417,963 419,955 421,948 424,941 426,934 429,922 428,915 426,907 426,900 426,891 427,884 427,876 428,868 428,860 429,852 429,844 429,836 430,828 430,820 430,812 431,804 431,796 430,788 430,780'),
    veins: lines('200,829 230,812 270,800 300,792|174,878 200,861 235,842 280,823 320,813 345,808 380,795 420,787|180,931 220,905 260,876 300,850 322,836 345,808|203,981 230,955 270,915 310,888 332,893 365,874 395,842 420,815|322,836 318,860 310,888|247,1024 270,985 300,940 332,893|304,1050 325,995 345,940 360,900 371,872|382,1030 390,970 400,915 415,860 426,830'),
    folded: [[431, 790, 1097, 795, -35], [430, 860, 1120, 860, -78], [426, 930, 1150, 930, -90], [404, 1013, 1165, 1010, -80], [335, 1058, 1135, 1056, -72], [243, 1032, 1085, 1062, -68], [193, 978, 1050, 1036, -66], [163, 890, 1024, 985, -66], [190, 832, 1026, 930, -72], [241, 787, 1034, 890, -76], [335, 785, 1058, 840, -66]],
  },
};
/** A smooth map of the plane that carries every [x, y] to its [X, Y, Z], bending as little as it can. */
function spread(rows) {
  const n = rows.length, N = n + 3, U = (a, b) => { const r = a * a + b * b; return r ? r * Math.log(r) : 0; }, k = 100, P = rows.map(r => [r[0] / k, r[1] / k]);
  const A = Array.from({ length: N }, (_, i) => Array.from({ length: N + 3 }, (_, j) => i < n ? j < n ? U(P[i][0] - P[j][0], P[i][1] - P[j][1]) + (i === j ? .02 : 0) : j < N ? [1, ...P[i]][j - n] : rows[i][j - N + 2] : j < n ? [1, ...P[j]][i - n] : 0));
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (abs(A[r][c]) > abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < N; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let j = c; j < N + 3; j++) A[r][j] -= f * A[c][j]; } }
  const W = A.map((r, i) => [0, 1, 2].map(j => r[N + j] / r[i]));
  return (x, y) => { x /= k; y /= k; const o = [0, 0, 0]; for (let i = 0; i < N; i++) { const b = i < n ? U(x - P[i][0], y - P[i][1]) : [1, x, y][i - n]; for (let j = 0; j < 3; j++) o[j] += W[i][j] * b; } return o; };
}

/* ---------- fur: thousands of tapering hairs, shaded like the soft mass they make ---------- */
let thick = 1, many = 1, small = false;
/** at() gives { p, n, d, len }: a root, the way out, the way it is combed. Hairs come in locks that share a tip. */
function fur(n, at, o = {}) {
  const pos = [], nor = [], col = [], uv = [], idx = [], { r = .62, lock = 6, lift = .34, loose = .25, seg = small ? 1 : 3, tone = 1, round: rd = .35, dark = .62 } = o; n = round(n * many / lock);
  const a = V(), b = V(), q = V(), m = V();
  for (let i = 0; i < n; i++) {
    const s = at(); if (!s) continue; const L = s.len * rnd(.75, 1.15), side = s.n.clone().cross(s.d).normalize(), sway = rnd(-loose, loose), t0 = tone * (s.tone ?? 1) * rnd(.86, 1.08) * (1 + .15 * noise(s.p.x * .07, s.p.y * .035, s.p.z * .07)), warm = rnd(.9, 1), tipP = s.p.clone().addScaledVector(s.d, L).addScaledVector(side, sway * L).addScaledVector(s.n, L * lift * rnd(.3, 1));
    for (let j = 0; j < lock; j++) {
      const p0 = s.p.clone().addScaledVector(side, rnd(-1, 1) * (s.wide ?? 5)).addScaledVector(s.d, rnd(-.25, .25) * L).addScaledVector(s.n, -1.5), e = tipP.clone().addScaledVector(side, rnd(-1.6, 1.6)).addScaledVector(s.d, rnd(-.22, .12) * L).addScaledVector(s.n, rnd(-1.2, 1.2)), mid = p0.clone().lerp(e, .5).addScaledVector(s.n, L * lift * .55), k = pos.length / 3, w = r * thick * rnd(.75, 1.25), tt = t0 * rnd(.94, 1.05);
      const an = rnd(-1.1, 1.1); a.copy(side).multiplyScalar(cos(an)).addScaledVector(s.n, sin(an));
      for (let g = 0; g <= seg; g++) {
        const t = g / seg, wr = w * (1 - t * .55), c = tt * mix(dark, 1.04, sqrt(t)); q.copy(p0).multiplyScalar((1 - t) ** 2).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(e, t * t);
        for (const h of g === seg ? [0] : [-1, 1]) { pos.push(q.x + a.x * wr * h, q.y + a.y * wr * h, q.z + a.z * wr * h); m.copy(s.n).addScaledVector(side, h * rd).normalize(); nor.push(m.x, m.y, m.z); const w2 = min(1, mix(.8, 1.02, c)); col.push(c, c * mix(warm, 1, t) * (.5 + .5 * w2), c * mix(warm * .96, 1, t) * w2); uv.push(i * .137 % 1, i * .071 % 1 + t * .05); }
        if (g < seg) { const A = k + g * 2; idx.push(A, A + 1, A + 2); if (g < seg - 1) idx.push(A + 1, A + 3, A + 2); }
      }
    }
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setAttribute('_wear', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setIndex(idx); return G;
}
/** Hairs over a surface, combed along way(p). */
const coat = (g, len, way, o = {}) => { const at = spots(g), L = typeof len === 'function' ? len : () => len; return fur(o.n, () => { const { p, n } = at(), l = L(p, n); if (!l) return null; const d = way(p, n); d.addScaledVector(n, -d.dot(n)); if (d.lengthSq() < 1e-4) return null; return { p, n, d: d.normalize(), len: l, wide: o.wide ?? 5, tone: o.shade?.(p, n) ?? 1 }; }, o); };

/** who: 'far' is one of a flock, a tenth of the size. What is left of it is in userData.flier, for fliers(). */
export function build(mats, detail = 1, who) {
  small = who === 'far'; setDetail(detail); reseed(41); many = small ? .07 : min(1, .12 + detail * .88); thick = 1 / many ** .5;
  const { root, at, bone, add: put_, finish, bones } = puppet('moth', sheet.cx, sheet.cy, mats), add = (mat, ...g) => { if (!small || !/stitch|horn|claw/.test(mat)) put_(mat, ...g); }, C = sheet.cx, Y = p => sheet.cy - p.y;
  const down = (x = .35) => p => V(p.x / 90 * x, -1, 0).add(V(rnd(-.12, .12), 0, 0));

  /* ---------- chest and belly ---------- */
  bone('body', 'root', at(C, 760, 0));
  const form = (rows, zc, flat, o = {}) => { const slant = o.slant ?? 0, f = table(rows), y0 = rows[0][0], y1 = rows[rows.length - 1][0]; return solid(o.nu ?? 72, o.nv ?? 40, (v, a) => { const y = mix(y1, y0, v), r = f(y); return at(C + sin(a) * r, y + slant * (1 - v) ** 2 * (.5 + .5 * cos(a)) + (o.wavy ? o.wavy * noise(sin(a) * 2.2, cos(a) * 2.2, y0) * step(0, .3, 1 - v) : 0), zc + cos(a) * r * flat); }, { tile: 190, ...o }); };
  const chest = form([[664, 1], [668, 34], [684, 60], [708, 74], [745, 78], [785, 76], [808, 68], [818, 48], [822, 1]], -6, .92, { slant: 42, shade: () => .8 }); add('felt', chest);
  add('fur', coat(chest, (p, n) => p.y > at(0, 712).y && n.z > .2 ? 0 : p.z > 0 ? 42 : p.y < at(0, 796).y ? 0 : 34, p => down(p.z > 0 ? .8 : .3)(p).add(V(.5 * noise(p.x * .04, p.y * .02, 5), 0, 0)), { n: 8000, wide: 6, lift: .3, lock: 9, r: .5, loose: .42, dark: .66, shade: p => mix(.78, 1.04, step(-62, 20, p.y)) * mix(1, .8, step(58, 84, abs(p.x))) * (p.z > 0 ? mix(.8, 1, step(at(0, 716).y, at(0, 742).y, p.y)) : 1) * (p.z < 0 ? mix(.72, 1, step(at(0, 676).y, at(0, 698).y, p.y)) : 1) }));
  const TIERS = [[834, 66, 22], [878, 70, 18], [931, 71, 0], [975, 66, -4], [1011, 53, -5], [1050, 34, -7]];
  TIERS.forEach(([y, r, sl], i) => {
    bone(`tail${i}`, i ? `tail${i - 1}` : 'body', at(C, y - 34, -8));
    const g = form([[y - 56, 1], [y - 52, r * .6], [y - 30, r * .88], [y - 8, r], [y - 2, r * .9], [y, 1]], -8, .95, { nv: 26, slant: sl, wavy: 5, shade: (u, v) => mix(.62, .85, step(.02, .22, v)) }); add('felt', g); const low = p => y + sl * (.5 + .5 * clamp(p.z / r, -1, 1));
    add('fur', coat(g, (p, n) => { const q = Y(p) - low(p); return q < -42 || q > 0 ? 0 : 21; }, down(.12), { n: [1900, 2000, 2000, 1900, 1500, 1000][i], wide: 4.5, lift: .3, lock: 6, loose: .24, r: .5, dark: .66, shade: p => mix(.74, 1.02, step(-42, -14, Y(p) - low(p))) * mix(1, .82, step(.6, 1, p.z / r) * (i < 3 ? 1 : .4)) }));
    add('fur', fur(900, () => { const a = rnd(0, 2 * PI), n = V(sin(a), -.15, cos(a)).normalize(); return { p: at(C + sin(a) * r * .97, y - 5 + sl * (.5 + .5 * cos(a)) + 5 * noise(sin(a) * 2.2, cos(a) * 2.2, y - 56) + rnd(-5, 3), -8 + cos(a) * r * .93), n, d: V(sin(a) * .22, -1, cos(a) * .22).normalize(), len: 14, wide: 4, tone: i < 3 && cos(a) > .5 ? .86 : .98 }; }, { lift: .1, lock: 6, loose: .25, r: .5, dark: .8 }));
    if (i === 5) add('fur', fur(500, () => { const a = rnd(0, 2 * PI), k = sqrt(rnd()) * 26; return { p: at(C + sin(a) * k, y - 3, -8 + cos(a) * k), n: V(sin(a) * .7, -.7, cos(a) * .7).normalize(), d: V(sin(a) * .25, -1, cos(a) * .25).normalize(), len: 15 }; }, { lift: .1 }));
  });

  /* ---------- head ---------- */
  bone('head', 'body', at(C, 704, -4));
  const skull = ball(at(C, 666, -2), [60, 51, 54], { nu: 60, nv: 44, tile: 190, shade: .8 }), brow = ball(at(C, 658, 30), [27, 42, 38], { nu: 40, nv: 28, tile: 190, shade: .85 }), snout = ball(at(C, 684, 38), [28, 34, 39], { nu: 44, nv: 28, tile: 190, shade: .8 }), cheeks = [-1, 1].map(s => ball(at(C + s * 13, 700, 55), [19, 14, 23], { nu: 32, nv: 22, tile: 190, shade: .85, turn: [0, 0, s * .22] }));
  add('felt', skull, brow, snout, cheeks);
  const E = s => at(C + s * 35.5, 672, 37), clear = p => Math.min(E(-1).distanceTo(p), E(1).distanceTo(p)) > 24, nose = at(C, 692, 90);
  const away = p => p.clone().sub(nose);
  add('fur', coat(skull, (p, n) => !clear(p) && p.z > 10 ? 0 : p.z > 25 ? 13 : 20, p => p.z > 0 ? away(p) : V(p.x * .012, p.y > 118 ? .3 : -1, -.2), { n: 4600, wide: 3.5, lift: .32, lock: 6, loose: .34, r: .42, dark: .8 }));
  add('fur', coat(brow, (p, n) => n.z < -.1 ? 0 : 11, p => V(p.x * .03, 1, 0), { n: 1700, wide: 3, lift: .2, r: .38, lock: 5, dark: .8 }));
  for (const c of cheeks) add('fur', coat(c, (p, n) => n.z < -.1 || abs(p.x) < 1.5 ? 0 : 8, p => V(p.x * .05, -.35, 0), { n: 1100, wide: 2.5, lift: .16, r: .38, lock: 5, dark: .8 }));
  add('fur', coat(snout, (p, n) => n.z < 0 || Y(p) > 700 ? 0 : 8, p => V(p.x * .04, 1, 0), { n: 900, wide: 2.5, lift: .16, r: .38, lock: 5, dark: .8 }));
  // the ruff that closes the neck
  add('fur', fur(3200, () => { const a = rnd(0, 2 * PI), bk = cos(a) < 0; return { p: at(C + sin(a) * 60, bk ? 668 + rnd(-10, 10) : 718 + rnd(-8, 12) - 42 * abs(sin(a)) ** 1.5, -6 + cos(a) * (bk ? 54 : 60)), n: V(sin(a), .2, cos(a)).normalize(), d: V(sin(a) * .5, -1, cos(a) * .3).normalize(), len: bk ? 24 : 34, wide: 5 }; }, { lift: .24, lock: 7, loose: .35, r: .44, dark: .8 }));
  // mouth: a drawn stitch
  const mouth = [[-31, 702, 58], [-19, 711, 71], [-8, 716, 77], [0, 714, 78], [8, 716, 77], [19, 711, 71], [31, 702, 58]].map(([x, y, z]) => at(C + x, y - 1, z)); add('stitch', tube(mouth, .8, { seg: 40, sides: 5 }), tube([at(C, 698, 77), at(C, 706, 78), at(C, 714, 78)], .8, { seg: 8, sides: 5 }));
  for (const s of [-1, 1]) {
    bone(s < 0 ? 'eyeL' : 'eyeR', 'head', E(s)); add('jet', ball(E(s), [21, 23, 22], { nu: 44, nv: 30 }));
    /* a feather: a bent quill with two combs of barbs, each barb a thread with knots */
    const k = s < 0 ? 'L' : 'R', a0 = at(C + s * 25, 632, 18); bone(`feeler${k}`, 'head', a0);
    const path = [[25, 632, 18], [38, 606, 22], [57, 582, 24], [84, 565, 22], [114, 553, 16], [140, 543, 8], [160, 531, 0]].map(([x, y, z]) => at(C + s * x, y, z)), curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
    const put = (t0, t1, p) => { add('quill', tube(Array.from({ length: 9 }, (_, i) => curve.getPointAt(mix(t0, t1, i / 8))), t => mix(3.6, .8, mix(t0, t1, t) ** .8), { seg: 22, sides: 8, tile: 60, cap: t1 === 1 }));
      const n = round((t1 - t0) * 29), len = table([[0, 8], [.12, 23], [.4, 33], [.7, 23], [.9, 11], [1, 5]]);
      for (let i = 0; i < n; i++) for (const j of [-1, 1]) {
        const t = mix(t0, t1, (i + .5) / n); if (t < .05) continue; const o = curve.getPointAt(t), d = curve.getTangentAt(t), w = V(-d.y, d.x, 0).multiplyScalar(j).normalize(), l = len(t) * (j * s > 0 ? .8 : 1.06) * rnd(.94, 1.05), e = d.clone().multiplyScalar(.62).addScaledVector(w, .8).normalize();
        add('quill', small ? barb(o, o.clone().addScaledVector(e, l), d) : tube([o, o.clone().addScaledVector(e, l * .5).add(V(0, 0, -1.5)), o.clone().addScaledVector(e, l).addScaledVector(d, l * .14).add(V(0, 0, -5))], q => 1.05 * mix(1, .45, q) * (1 + .3 * abs(sin(q * l * .55))), { seg: 14, sides: 4, tile: 40, cap: false, shade: q => mix(.85, 1.05, q) }));
      } };
    put(0, .52); bone(`plume${k}`, `feeler${k}`, curve.getPointAt(.52)); put(.52, 1);
  }

  /* ---------- legs: a furry thigh out of a stitched cuff, three-jointed foot, two claws ---------- */
  const LEGS = [[[67, 762, 62], [37, 808, 88], [22, 836, 90]], [[82, 820, 50], [43, 862, 82], [25, 893, 86]], [[83, 878, 40], [44, 926, 74], [31, 960, 78]]];
  for (const s of [-1, 1]) LEGS.forEach((L, i) => {
    const k = `${i}${s < 0 ? 'L' : 'R'}`, [a, b, c] = L.map(([x, y, z]) => at(C + s * x, y, z)), d = b.clone().sub(a).normalize(), e = c.clone().sub(b).normalize();
    bone('body'); const cuff = ball(a.clone().addScaledVector(d, -7).add(V(0, 0, -8)), [14, 11, 15], { nu: 24, nv: 16, tile: 150, shade: .85 }); add('felt', cuff); add('fur', coat(cuff, 11, p => p.clone().sub(a).add(V(0, 8, 0)), { n: 300, wide: 3, lift: .5, r: .38, dark: .8 }));
    bone(`leg${k}`, 'body', a); const th = tube([a.clone().addScaledVector(d, -5), a.clone().lerp(b, .5), b], turned([[0, 7], [.2, 10], [.7, 11.5], [1, 9]]), { seg: 24, sides: 18, tile: 150, shade: () => .85 }); add('felt', th);
    add('fur', coat(th, p => 17, p => d.clone().add(V(rnd(-.1, .1), 0, 0)), { n: 800, wide: 3.5, lift: .2, r: .4, loose: .2, dark: .8 }));
    const x = d.clone().cross(V(0, 0, 1)).normalize(), z = x.clone().cross(d).normalize(), loop = (o, r, dd) => Array.from({ length: 14 }, (_, j) => { const q = j / 14 * 2 * PI; return o.clone().addScaledVector(x, cos(q) * r).addScaledVector(z, sin(q) * r); });
    add('stitch', tube(loop(a.clone().addScaledVector(d, -1), 9.2), 1.1, { ring: true, seg: 30, sides: 6 }), tube(loop(a.clone().addScaledVector(d, 1.6), 9.2), .9, { ring: true, seg: 30, sides: 6 }));
    bone(`foot${k}`, `leg${k}`, b); const f0 = b.clone().addScaledVector(e, -3), P = t => f0.clone().lerp(c, t);
    for (let j = 0; j < 3; j++) { const g = tube([P(j / 3 - .02), P((j + 1) / 3 + .04)], turned([[0, 4.2 - j * .4], [.75, 4.9 - j * .4], [.92, 6.2 - j * .5], [1, 5 - j * .4]]), { seg: 14, sides: 14, tile: 60, shade: t => mix(1.12, .62, step(.72, .95, t)) }); add(j === 2 ? 'horn' : 'quill', g); }
    add('stitch', tube(loop(b.clone().addScaledVector(e, -1), 6), 1.1, { ring: true, seg: 24, sides: 5 }));
    for (const q of [[-1, 9, 2], [.15, -1.5, 11]].map(([o, sx, dy], j) => j ? [c, c.clone().add(V(-s * 1, -6, 3)), c.clone().add(V(-s * 4.5, -11, 1))] : [c, c.clone().add(V(-s * 6.5, -3, 3)), c.clone().add(V(-s * 13, .5, 1))])) add('claw', tube(q, t => 2.4 * (1 - t) ** .7 + .35, { seg: 12, sides: 8 }));
  });

  /* ---------- wings ---------- */
  const late = [];
  for (const [kind, W] of Object.entries(WINGS)) for (const s of [-1, 1]) {
    const id = `${kind === 'fore' ? 'wing' : 'hind'}${s < 0 ? 'L' : 'R'}`, [x0, y0, x1, y1] = W.box, z0 = -14 + W.z;
    // everything here is built as the left wing, then mirrored
    const O = W.outline.map(([x, y]) => at(x, y)), R = at(...W.root), len = O.length, along = t => { t = ((t % 1) + 1) % 1 * len; const i = floor(t); return O[i].clone().lerp(O[(i + 1) % len], t - i); };
    const span = at(...W.tip).sub(R), reach = span.length(); span.normalize(); const far = (x, y) => clamp(((x - R.x) * span.x + (y - R.y) * span.y) / reach, 0, 1.1);
    const Z = (x, y) => { const t = far(x, y); return z0 + 16 * sin(t * PI * .9) - 10 * t * t + t * (3.2 * noise(x * .021, y * .026, 3) + 1.4 * noise(x * .06, y * .06, 9)); };
    const face = sd => { const nu = small ? 48 : cut(150, 60), nv = small ? 5 : cut(20, 10), g = { p: [], uv: [], c: [], i: [] };
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = 1 - (1 - j / nv) ** 1.7, e = along(i / nu), p = R.clone().lerp(e, v), d = e.distanceTo(R) * (1 - v), h = W.thick / 2 * sqrt(1 - max(0, 1 - d / 5) ** 2); g.p.push(p.x, p.y, Z(p.x, p.y) + sd * h); const px = p.x + C, py = sheet.cy - p.y; g.uv.push((px - x0) / (x1 - x0), 1 - (py - y0) / (y1 - y0)); const c = mix(.72, 1, step(6, 46, p.distanceTo(R))) * mix(.9, 1, step(0, 5, d)); g.c.push(c, c, c); if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; g.i.push(...(sd < 0 ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1])); } }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2)); G.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); G.setAttribute('_wear', new THREE.Float32BufferAttribute(new Float32Array(g.p.length / 3), 1)); G.setIndex(g.i); G.computeVertexNormals();
      const N = G.attributes.normal; if (N.getZ(nu * nv >> 1) * sd < 0) { const I = G.index.array; for (let k = 0; k < I.length; k += 3) [I[k], I[k + 1]] = [I[k + 1], I[k]]; G.computeVertexNormals(); } 
      for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; const n = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); } return G; };
    const parts = { [`${kind}Front`]: [face(1)], [`${kind}Back`]: [face(-1)], thread: [], fur: [], rail: [] };
    if (small) parts[`${kind}Back`] = []; else for (const sd of [1, -1]) for (const l of W.veins) { const q = l.map(([x, y]) => { const p = at(x, y); p.z = Z(p.x, p.y) + sd * (W.thick / 2 + .3); return p; }); let L = 0; for (let i = 1; i < q.length; i++) L += q[i].distanceTo(q[i - 1]); parts.thread.push(tube(q, t => W.veinR * mix(.85, 1.25, step(0, 1, far(q[0].x, q[0].y) > .5 ? t : 1 - t)), { seg: round(L / 7), sides: 6, tile: 12, shade: () => 1 })); }
    if (kind === 'fore') {     // the rolled front edge
      const q = [at(441, 700), at(438, 682)].concat(O.slice(82, 120)).concat(O.slice(0, 7)).filter((_, i) => i < 2 || i % 2 === 0).map(p => { const e = p.clone(); e.z = Z(p.x, p.y); return e; }); parts.rail.push(tube(q, t => mix(5, 2.6, t ** .8) * mix(.25, 1, step(0, .09, t)), { seg: 70, sides: 12, tile: 70, shade: t => mix(.95, 1.08, t) }));
    }
    // fringe, longer toward the body
    const [e0, e1] = W.edge, inner = kind === 'fore' ? t => step(.52, .75, t) : t => step(.62, .8, t);
    parts.fur.push(fur(kind === 'fore' ? 1300 : 1500, () => { const t = rnd(), f = mix(e0 + 6, kind === 'fore' ? 78 : 115, t) / len, p = along(f), q = along(f + .004), d = V(-(q.y - p.y), q.x - p.x, 0).normalize(); if (d.dot(p.clone().sub(R)) < 0) d.negate(); const k = inner(t), h = rnd(-1, 1); p.addScaledVector(d, -3); p.z = Z(p.x, p.y) + h; d.addScaledVector(V(q.x - p.x, q.y - p.y, 0).normalize(), (kind === 'fore' ? -.7 : .8) * k).normalize(); return { p, n: V(d.x * .3, d.y * .3, h > 0 ? 1 : -1).normalize(), d, len: mix(7.5, 16, k), wide: 1.3, tone: mix(.97, .9, k) }; }, { lift: .05, lock: 2, loose: .16, r: .42, dark: .85 }));
    // down over the root, on both faces
    const beds = kind === 'fore' ? [[430, 725, 300, 712, 1], [430, 758, 300, 768, 1], [432, 690, 330, 580, .6]] : [[425, 806, 335, 862, 1], [424, 815, 372, 925, 1]];
    for (const sd of [1, -1]) for (const [ax, ay, bx, by, k] of beds) parts.fur.push(fur(620 * k, () => { const t = rnd() ** 1.5, A = at(ax, ay), B = at(bx, by), d = B.clone().sub(A), L = d.length(); d.normalize(); const p = A.lerp(B, t * .72).addScaledVector(V(-d.y, d.x, 0), rnd(-1, 1) * mix(16, 13, t)); p.z = Z(p.x, p.y) + sd * W.thick / 2; return { p, n: V(0, 0, sd), d, len: mix(44, 24, t) * (k < 1 ? .6 : 1), wide: 5 }; }, { lift: .1, lock: 6, loose: .34, r: .36, dark: .92, tone: 1.03 }));

    /* how it folds */
    const F = spread(W.folded.map(([x, y, X, Y1, z]) => [x - C, sheet.cy - y, X - 1177, sheet.cy + FOLD - Y1, z])), G = (x, y) => V(...F(x, y));
    const frame = (o, a, b) => { const e = a.clone().sub(o).normalize(), f = b.clone().sub(o); f.addScaledVector(e, -f.dot(e)).normalize(); return new THREE.Matrix4().makeBasis(e, f, e.clone().cross(f)); };
    const T = at(...W.tip), Lp = kind === 'fore' ? at(276, 530) : at(190, 850), Q = new THREE.Quaternion().setFromRotationMatrix(frame(G(R.x, R.y), G(T.x, T.y), G(Lp.x, Lp.y)).multiply(frame(V(R.x, R.y), V(T.x, T.y), V(Lp.x, Lp.y)).transpose())), Qi = Q.clone().invert();
    const hinge = R.clone().setZ(z0), bend = R.clone().lerp(T, .46); bend.z = Z(bend.x, bend.y); const M = p => V(p.x * -s, p.y, p.z);
    bone(`fold-${id}`, 'body', M(hinge)); bone(id, `fold-${id}`, M(hinge)); bone(`${id}Tip`, id, M(bend));
    const move = g => {
      const P = g.attributes.position, N = g.attributes.normal, n = P.count, dp = new Float32Array(n * 3), dn = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), J = new THREE.Matrix3(), p = V(), m = V(), had = new Map();
      for (let i = 0; i < n; i++) {
        p.fromBufferAttribute(P, i); m.fromBufferAttribute(N, i); const e = 1.5, o = G(p.x, p.y), tx = G(p.x + e, p.y).sub(o).divideScalar(e), ty = G(p.x, p.y + e).sub(o).divideScalar(e), nn = tx.clone().cross(ty).normalize();
        J.set(tx.x, ty.x, nn.x, tx.y, ty.y, nn.y, tx.z, ty.z, nn.z).invert().transpose(); const q = o.addScaledVector(nn, (p.z - Z(p.x, p.y))).sub(hinge).applyQuaternion(Qi).add(hinge).sub(p), r = m.clone().applyMatrix3(J).normalize().applyQuaternion(Qi).sub(m); q.toArray(dp, i * 3); r.toArray(dn, i * 3);
        const w = step(.26, .7, far(p.x, p.y)); si[i * 4 + 1] = 1; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w;
      }
      for (let i = 0; i < n * 3; i++) dp[i] /= UNIT; g.scale(1 / UNIT, 1 / UNIT, 1 / UNIT);
      if (s > 0) { for (const a of [P.array, N.array, dp, dn]) for (let i = 0; i < a.length; i += 3) a[i] *= -1; const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.morphAttributes.position = [new THREE.Float32BufferAttribute(dp, 3)]; g.morphAttributes.normal = [new THREE.Float32BufferAttribute(dn, 3)]; g.morphTargetsRelative = true; return g;
    };
    late.push(() => { const sk = new THREE.Skeleton([bones[id], bones[`${id}Tip`]]); let c = 0; for (const [mat, gs] of Object.entries(parts)) if (gs.length) { const g = move(gs.length > 1 ? mergeGeometries(gs) : gs[0]), m = new THREE.SkinnedMesh(g, mats[mat]); m.name = `${id}.${mat}`; m.receiveShadow = true; m.castShadow = mat !== 'fur'; m.frustumCulled = false; root.add(m); m.bind(sk, new THREE.Matrix4()); c += g.index.count / 3; root.userData.meshes++; } root.userData.triangles += c; return { id, Q: s < 0 ? Q : new THREE.Quaternion(Q.x, -Q.y, -Q.z, Q.w) }; });
  }
  finish(); root.updateMatrixWorld(true);
  for (const b of Object.values(bones)) for (const m of b.children) if (m.name.endsWith('.fur')) m.castShadow = false;      // soft fur: only the body under it throws a shadow
  const wings = late.map(f => { const w = f(), b = bones[`fold-${w.id}`]; delete bones[`fold-${w.id}`]; return { ...w, bone: b, meshes: root.children.filter(m => m.name.startsWith(`${w.id}.`)) }; });
  root.userData.mats = mats; root.userData.wings = wings; root.userData.prints = [mats.foreBack, mats.hindBack]; if (small) root.userData.flier = reduce(root); return root;
}

/* ---------- one of many: three pieces for the lot of them ---------- */
/** A barb of a feeler with one flat side to it. */
const barb = (a, b, d) => { const G = new THREE.BufferGeometry(), q = a.clone().addScaledVector(d, 3.4), set = (n, k, v) => G.setAttribute(n, new THREE.Float32BufferAttribute(v, k)); set('position', 3, [a, q, b].flatMap(p => p.toArray())); set('normal', 3, [0, 0, 1, 0, 0, 1, 0, 0, 1]); set('uv', 2, [0, 0, 0, 0, 0, 0]); set('color', 3, Array(9).fill(1)); set('_wear', 1, [0, 0, 0]); G.setIndex([0, 1, 2]); return G; };
/** Its paint, for something too small to have a grain. */
const PLAIN = { fur: [.8, .71, .59], felt: [.72, .63, .52], jet: [.006, .005, .006], quill: [.62, .42, .27], rail: [.82, .72, .59] };
/** The body in one piece, and one wing of each pair with the way it folds. */
function reduce(root) {
  const { bones, wings } = root.userData, bodies = [], keep = g => { for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv', 'sway'].includes(n)) g.deleteAttribute(n); return g; };
  const paint = (g, c) => { const a = g.attributes.color.array; for (let i = 0; i < a.length; i++) a[i] *= c[i % 3]; return g; };
  root.traverse(m => {
    if (!m.isMesh || m.isSkinnedMesh) return; const mat = m.name.split('.')[1], bone = m.name.split('.')[0], g = paint(m.geometry.clone().applyMatrix4(m.matrixWorld), PLAIN[mat] ?? PLAIN.felt), P = g.attributes.position, sway = new Float32Array(P.count * 2), plume = /feeler|plume/.test(bone);
    for (let i = 0; i < P.count; i++) { if (bone.startsWith('tail')) sway[i * 2] = clamp(-P.getY(i) / 2.4); if (plume) sway[i * 2 + 1] = clamp((abs(P.getX(i)) - .2) / 1.2) * Math.sign(P.getX(i)); }
    g.setAttribute('sway', new THREE.BufferAttribute(sway, 2)); bodies.push(keep(g));
  });
  const wing = id => {
    const w = wings.find(q => q.id === id), hinge = bones[id].getWorldPosition(V()), bend = bones[`${id}Tip`].getWorldPosition(V()), all = w.meshes.map(m => {
      const g = m.geometry.clone(), mat = m.name.split('.')[1], W = g.attributes.skinWeight, n = g.attributes.position.count, tip = new Float32Array(n), to = g.morphAttributes.position[0].array, toN = g.morphAttributes.normal[0].array; for (let i = 0; i < n; i++) tip[i] = W.getY(i);
      const cloth = mat.endsWith('Front'); if (!cloth) { paint(g, PLAIN[mat]); g.attributes.uv.array.fill(-1); }      // no print on it, only the color
      g.morphAttributes = {}; for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(a)) g.deleteAttribute(a);
      g.setAttribute('tip', new THREE.BufferAttribute(tip, 1)); g.setAttribute('foldTo', new THREE.BufferAttribute(to.slice(), 3)); g.setAttribute('foldTurn', new THREE.BufferAttribute(toN.slice(), 3)); return g;
    });
    return { g: mergeGeometries(all).translate(-hinge.x, -hinge.y, -hinge.z), hinge, bend: bend.sub(hinge), Q: w.Q.clone() };
  };
  return { body: mergeGeometries(bodies), fore: wing('wingL'), hind: wing('hindL') };
}
/** Meshes for up to `most` of them. Each instance has a matrix, a color and, in `pose`: how far folded, how far the tips bend, the tail, the feelers. A wing's middle is its hinge, and the right ones are the left ones mirrored. */
export function fliers({ body, fore, hind }, most) {
  const turned = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection=vNormal.z<0.?-1.:1.;')); };
  const crowd = (geometry, material, n) => { const g = geometry.clone(), pose = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('pose', pose); const m = new THREE.InstancedMesh(g, material, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; m.frustumCulled = m.castShadow = m.receiveShadow = false; m.name = material.name; return m; };
  const soft = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); soft.name = 'flierBody'; soft.customProgramCacheKey = () => 'flierBody';
  soft.onBeforeCompile = s => { turned(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pose;attribute vec2 sway;').replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.x+=pose.z*sway.x*sway.x*.55;transformed.z+=abs(pose.z)*sway.x*sway.x*.3;transformed.y+=pose.w*abs(sway.y)*.22;'); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.09;'); };
  const cloth = ({ g, bend }, map, bump) => {
    const m = new THREE.MeshStandardMaterial({ map, normalMap: bump, vertexColors: true, roughness: .85, side: THREE.DoubleSide }); m.name = 'flierWing'; m.customProgramCacheKey = () => 'flierWing';
    m.onBeforeCompile = s => {
      turned(s); s.uniforms.bend = { value: bend.x };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pose;attribute float tip;attribute vec3 foldTo;attribute vec3 foldTurn;uniform float bend;').replace('#include <beginnormal_vertex>', 'float t_=pose.y*tip;mat2 r_=mat2(cos(t_),-sin(t_),sin(t_),cos(t_));vec3 objectNormal=normalize(normal+foldTurn*pose.x);objectNormal.xz=r_*objectNormal.xz;').replace('#include <begin_vertex>', 'vec3 transformed=position+foldTo*pose.x;transformed.xz=r_*(transformed.xz-vec2(bend,0.))+vec2(bend,0.);');
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec3 print_=vMapUv.x<-.5?vec3(1.):pow(max(texture2D(map,vMapUv).rgb,vec3(0.)),vec3(1.35))*vec3(1.04,.995,.925);diffuseColor.rgb*=print_;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.12;');      // light comes through them
    }; return crowd(g, m, most * 2);
  };
  return { body: crowd(body, soft, most), fore: cloth(fore, ART.fore, ART['fore-n']), hind: cloth(hind, ART.hind, ART['hind-n']) };
}

export const states = ['spread', 'folded'];
/** Closes the wings: 0 spread, 1 folded, and anywhere between, for landing and taking off. */
export function fold(root, k) {
  const e = new THREE.Quaternion(); for (const w of root.userData.wings) { w.bone.quaternion.copy(e).slerp(w.Q, k); for (const m of w.meshes) m.morphTargetInfluences[0] = k; }
  for (const m of root.userData.prints) m.userData.fold.value = k; root.userData.folded = k;
}
const BEAT = [['wingL', 'y', .55, 5], ['wingR', 'y', -.55, 5], ['hindL', 'y', .42, 5], ['hindR', 'y', -.42, 5], ['wingLTip', 'y', -.3, 5], ['wingRTip', 'y', .3, 5], ['hindLTip', 'y', -.22, 5], ['hindRTip', 'y', .22, 5]];
export const flex = [...BEAT.map(b => [...b]), ['body', 'x', .04, 5], ['head', 'y', .16, .9], ['head', 'z', .06, 1.3], ['feelerL', 'z', .1, 1.9], ['feelerR', 'z', -.1, 2.2], ['plumeL', 'z', .1, 2.6], ['plumeR', 'z', -.1, 2.9], ...[0, 1, 2, 3, 4, 5].map(i => [`tail${i}`, 'x', .06, 2.5]), ...[0, 1, 2].flatMap(i => [[`leg${i}L`, 'z', .1, 2 + i * .3], [`leg${i}R`, 'z', -.1, 2.1 + i * .3], [`foot${i}L`, 'z', .15, 2.6 + i * .3], [`foot${i}R`, 'z', -.15, 2.7 + i * .3]])];
export function setState(root, state) { fold(root, state === 'folded' ? 1 : 0); BEAT.forEach((b, i) => { flex[i][2] = b[2] * (state === 'folded' ? .06 : 1); }); }      // closed wings only tremble
