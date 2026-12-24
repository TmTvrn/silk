// A brother or sister asleep in a cocoon: the plain one (asleep, awake and gone, three front views round x 434, 1174 and 1911)
// and the twenty-four of siblings.js, each a build of its own with the same bones and the same three moods.
import * as THREE from 'three';
import { V, PI, sin, cos, abs, max, min, exp, sqrt, floor, sign, hypot, round, step, mix, clamp, table, noise, rnd, reseed, solid, shell, grid, cut, tube, turned, ball, puppet, setDetail, UNIT } from './workshop.js';
import { WHO as KIN, cells, SMALL, LEAF, TICKET } from './siblings.js';

export const sheet = { file: 'sleeping-sibling', cx: 434, cy: 800, views: [[434, 0, 'asleep'], [1174, 0, 'awake'], [1911, 0, 'gone']], strips: [805, 1545], sets: ['silkworm', 'gentleman', 'guests', 'grub', 'minions'] };
export const sheets = Object.fromEntries([1, 2, 3].map(n => [n, { file: `siblings-${n}`, cells: cells(n) }]));
export const moods = ['asleep', 'awake', 'gone'];
/** Everybody: { id, name, cocoon }, cocoon being the number the game knows it by; the plain one has none. */
export const WHO = [{ id: 'sibling', name: 'Any sibling' }, ...KIN];
export const states = [...moods, ...WHO.map(w => w.id)];
export const stateNames = Object.fromEntries(WHO.map(w => [w.id, w.name]));

/* ---------- maps drawn here: loose yarn, the haze of fibers over it, woven cloth ---------- */
const T = THREE, made = {};
function texture(w, h, f, srgb) { const d = new Uint8Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = f(i, j), k = (j * w + i) * 4; for (let c = 0; c < 4; c++) d[k + c] = 255 * clamp(p[c] ?? 1); } const t = new T.DataTexture(d, w, h); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; }
/** Color, normal and roughness from a height (0 to 1) and a light and dark. */
function maps(w, h, height, paint, deep) {
  const H = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[j * w + i] = height(i / w, j / h); const at = (i, j) => H[((j + h) % h) * w + (i + w) % w];
  const map = texture(w, h, (i, j) => { const v = paint(at(i, j), i / w, j / h); return [v, v * (.955 + .045 * v), v * (.9 + .1 * v)]; }, true), m = texture(w, h, (i, j) => [mix(.55, 1, at(i, j)), .92, 0]);
  return { map, normalMap: texture(w, h, (i, j) => { const x = (at(i - 1, j) - at(i + 1, j)) * deep, y = (at(i, j - 1) - at(i, j + 1)) * deep, l = hypot(x, y, 1); return [x / l / 2 + .5, y / l / 2 + .5, 1 / l / 2 + .5]; }), roughnessMap: m, aoMap: m };
}
const lattice = (x, y, px, py, s) => { const a = floor(x), b = floor(y), f = t => t * t * (3 - 2 * t), u = f(x - a), v = f(y - b), q = (i, j) => { const n = sin((((i % px) + px) % px) * 127.1 + (((j % py) + py) % py) * 311.7 + s * 74.7) * 43758.5453; return n - floor(n); }; return mix(mix(q(a, b), q(a + 1, b), u), mix(q(a, b + 1), q(a + 1, b + 1), u), v); };
const cloths = {
  // three soft plies, a loose twist, and hundreds of fibers lying nearly along them. u goes round the yarn, v along it
  yarn: () => {
    const w = 256, h = 512, F = new Float32Array(w * h).fill(.5); reseed(23); for (let k = 0; k < 1500; k++) { let x = rnd(0, w), y = rnd(0, h), a = -.44 + rnd(-.32, .32); const L = rnd(40, 260), t = rnd() < .56 ? 1 : 0, q = rnd(.15, .6), bend = rnd(-.004, .004); for (let i = 0; i < L; i++) { a += bend; x += sin(a); y += cos(a); const e = q * min(1, i / 14, (L - i) / 14), Y = ((floor(y) % h) + h) % h; for (const [d, o] of [[0, 1], [1, .55]]) { const n = Y * w + ((floor(x) + d) % w + w) % w; F[n] += (t - F[n]) * e * o; } } }
    const fiber = (u, v) => F[floor(v * h) * w + floor(u * w)], ply = (u, v) => abs(sin(3 * PI * (u + v))) ** .55; return maps(w, h, (u, v) => .5 * ply(u, v) + .5 * fiber(u, v), (_, u, v) => .5 + .2 * ply(u, v) + .52 * (fiber(u, v) - .3), 2.4);
  },
  weave: () => maps(128, 128, (u, v) => { const x = u * 8, y = v * 8, o = (floor(x) + floor(y)) % 2, a = sin(PI * (x % 1)) ** .5, b = sin(PI * (y % 1)) ** .5; return (o ? a * (.55 + .45 * b) : b * (.55 + .45 * a)) * (.8 + .2 * lattice(o ? x * 5 : x, o ? y : y * 5, o ? 40 : 8, o ? 8 : 40, 4)); }, h => .72 + .28 * h, 3),
  // one stitch: two fat drops of yarn leaning together
  haze: () => { const w = 128, h = 512, A = new Float32Array(w * h); reseed(97); for (let k = 0; k < 150; k++) { let x = w / 2 + (rnd() + rnd() + rnd() - 1.5) * 62, y = rnd(0, h), a = rnd(-.45, .45); const bend = rnd(-.012, .012), L = rnd(60, 260), dark = rnd(.35, 1); for (let i = 0; i < L; i++) { a += bend + rnd(-.03, .03); x += sin(a); y += cos(a); const e = min(1, i / 20, (L - i) / 30) * dark * step(0, 12, x) * step(w, w - 12, x), X = floor(x), Y = floor(y); for (const [d, q] of [[0, 1], [1, .45], [-1, .45]]) if (X + d >= 0 && X + d < w) { const n = ((Y % h + h) % h) * w + X + d; A[n] = max(A[n], e * q); } } } return texture(w, h, (i, j) => [1, 1, 1, A[j * w + i]], true); },
};
const art = {}; if (typeof document !== 'undefined') for (const n of ['leaf', 'ticket']) { art[n] = new T.TextureLoader().load(new URL(`./textures/art/sibling-${n}.avif`, import.meta.url).href); art[n].colorSpace = T.SRGBColorSpace; art[n].anisotropy = 8; }

/** Dark on the inside, where nothing gets in but through the tear. */
const hollow = m => { const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { was(s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb*=vec3(.2,.16,.13);'); }; m.customProgramCacheKey = () => key + 'hollow'; return m; };

const soft = { sheen: .35, sheenRoughness: .6, sheenColor: '#efe0c2' };
export function surfacesFor({ make, eyes }) {
  // scorched yarn has no pale bloom
  const dull = m => { const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = s => { was(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', 'diffuseColor.rgb=max(diffuseColor.rgb,vec3(0.));\n' + T.ShaderChunk.lights_physical_fragment + '\nmaterial.sheenColor*=min(vec3(1.),max(vec3(0.),vColor.rgb)*1.3);material.specularColor*=min(vec3(1.),max(vec3(0.),vColor.rgb)*1.3);material.specularF90*=min(1.,max(0.,vColor.r)*1.2);'); }; m.customProgramCacheKey = () => key + 'dull'; return m; };
  const drawn = (key, cloth, o = {}) => Object.assign(make(key, { strand: true, ...o }), made[cloth] ??= cloths[cloth]()), plain = (o, k = 'MeshPhysicalMaterial') => new T[k]({ vertexColors: true, ...o }), bright = (r, g, b) => new T.Color().setRGB(r, g, b);
  const haze = made.haze ??= cloths.haze();
  return {
    ...eyes, jet: Object.assign(eyes.jet.clone(), { name: 'jet', color: new T.Color('#0c0706'), envMapIntensity: .35 }),
    thread: dull(drawn('silkworm.thread', 'yarn', { ...soft, vary: 1, bump: .7, color: bright(1.17, 1.11, 1.13), glow: .04 })), under: hollow(make('silkworm.threadOld', { side: 2, color: bright(.95, .8, .64) })), cord: drawn('silkworm.cord', 'yarn', { ...soft, vary: 1, bump: .8, color: bright(1.17, 1.11, 1.13) }), twine: drawn('silkworm.threadOld', 'yarn', { vary: 1 }),
    haze: plain({ map: haze, transparent: true, depthWrite: false, side: 2, color: '#dabf96', roughness: 1, opacity: .5 }, 'MeshStandardMaterial'), fuzz: plain({ color: '#e2cdab', roughness: 1, side: 2 }, 'MeshStandardMaterial'),
    floss: make('silkworm.floss', { ...soft, glow: .06, side: 2, color: bright(.98, .9, .82) }), ring: make('silkworm.ring', { sheen: .5, sheenRoughness: .4, sheenColor: '#8f8280', bump: 1.6, color: bright(.86, .84, .82) }), inside: make('silkworm.inside', { side: 2 }), amber: Object.assign(make('silkworm.amber', { side: 2, glow: 1, color: bright(.95, .85, .7) }), { sheen: 0, specularIntensity: .15, clearcoat: 0, roughness: 1 }),
    face: dull(make('silkworm.felt', { worn: 'silkworm.blush', bump: .5, sheen: .2, sheenRoughness: .55, sheenColor: '#fff3df', color: bright(1.2, 1.06, .92) })), felt: make('silkworm.felt', { ...soft, color: bright(.86, .72, .56) }), lash: make('silkworm.ring', { color: bright(.75, .62, .56) }), mouth: plain({ color: '#1d0f0c', roughness: .8 }), wet: plain({ color: '#2b0808', roughness: .35 }),
    brass: make('gentleman.brass', { worn: 'guests.brassOld' }), steel: make('guests.ironWorn'), wood: make('grub.bamboo', { color: bright(1.02, .84, .68) }), bone: make('minions.egg', { bump: .3, vary: .25, color: bright(1.02, .87, .62), clearcoat: .25, clearcoatRoughness: .4 }), claw: make('silkworm.polished', { clearcoat: .4 }),
    sash: drawn('guests.crimson', 'yarn', { vary: 1, sheen: .4, sheenRoughness: .4, sheenColor: '#a04058', color: bright(1.2, 1.12, 1.12) }), satin: drawn('guests.crimson', 'weave', { vary: 1, sheen: .5, sheenRoughness: .4, sheenColor: '#a04058', color: bright(1.12, 1.04, 1.04), side: 2 }), linen: make('gentleman.linen', { color: bright(1.16, 1.09, .98), side: 2 }), knit: make('minions.knit', { bump: 1.1, color: bright(.84, .78, .7) }),
    paper: make('minions.egg', { bump: .25, vary: .15, color: bright(.93, .92, .9), side: 2 }), ticket: plain({ map: art.ticket, roughness: 1, specularIntensity: .2, color: bright(.72, .62, .46) }), leaf: plain({ map: art.leaf, roughness: .6, color: bright(1.5, 1.5, 1.4) }), stem: plain({ color: '#7d9440', roughness: .6 }),
    down: plain({ color: '#d9d5cf', roughness: .9, side: 2, emissive: '#ffffff', emissiveIntensity: .03 }, 'MeshStandardMaterial'), quill: plain({ color: '#f3efe6', roughness: .45 }),
    drop: plain({ color: '#cdb89a', transparent: true, opacity: .82, roughness: .02, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false }), spark: plain({ color: '#ffffff', transparent: true, opacity: 1 }, 'MeshBasicMaterial'), light: plain({ color: bright(1.6, 1.32, .88), side: 2 }, 'MeshBasicMaterial'), halo: plain({ color: '#ffcf8a', transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: 2 }, 'MeshBasicMaterial'),
  };
}

/* ---------- the plain one, in the same words as the others ---------- */
const PLAIN = { id: 'sibling', neck: [330, 'full'], end: 'knot', rows: [[388, 62], [396, 88], [420, 136], [455, 176], [500, 215], [560, 250], [620, 272], [700, 281], [800, 279], [900, 274], [1000, 262], [1060, 245], [1120, 208], [1175, 156], [1212, 110], [1244, 84]], brows: [[95, 666], [78, 655], [52, 648]], thin: true, eye: 'plain', mouth: { line: [[-28, 788], [-14, 795], [0, 797], [14, 795], [28, 788]] }, asleep: { line: [[-28, 788], [-14, 795], [0, 797], [14, 795], [28, 788]] } };
const TORN = table([[538, .1], [552, 48], [580, 92], [620, 128], [670, 150], [715, 153], [770, 128], [830, 100], [900, 66], [980, 32], [1048, .1]]);
const Y0 = 703, HOLE = 170, CY = 800, dummy = Object.fromEntries([['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['_wear', 1]]);
const geometry = (a, idx) => { const g = new T.BufferGeometry(); for (const k in dummy) g.setAttribute(k, new T.Float32BufferAttribute(a[k], dummy[k])); g.setIndex(idx); return g; };

/** Joints of soft silk, all hung from the same point: the belly, the tail, and three places on either side where somebody may push from inside. */
const SHOVES = [897, 1004, 1133], SOFT = ['belly', 'tail', ...SHOVES.flatMap((_, i) => [`shove${i}L`, `shove${i}R`])];
/** who: an entry of WHO, its id, or the game's number for a cocoon; 'husk' is what the plain one leaves behind. */
export function build(mats, detail = 1, who) {
  const work = making(mats, detail, who === 'husk' ? 'sibling' : who, who === 'husk' ? 'gone' : undefined); let it = work.next(); while (!it.done) it = work.next(); return it.value;
}
/** The same a little at a time, for a game that cannot stop for it: call next() until it is done. only: 'full' leaves out the torn one, and 'gone' everything else. */
export function* making(mats, detail = 1, who, only) {
  const full = only !== 'gone', torn = only !== 'full'; let turns = 1;
  /** Somebody else may have used the tools since. */
  const back = () => { setDetail(detail); reseed(41 + 7 * (w.cocoon ?? -1) + 97 * turns++); };
  who = typeof who === 'number' ? KIN[who % KIN.length] : typeof who === 'string' ? WHO.find(w => w.id === who) : who; const id = who?.id ?? 'sibling', w = who?.rows ? who : PLAIN;
  setDetail(detail); reseed(41 + 7 * (w.cocoon ?? -1));
  const kit = puppet('sibling', 0, CY, mats), { at, bone, add, finish, root, bones } = kit;
  bone('hang', 'root', at(0, 330));
  // these all turn about the same point, so that soften() can share a spot of silk among them
  for (const n of ['whole', 'gone', 'worn', ...SOFT, 'halfL', 'halfR']) bone(n, 'hang', at(0, 330));
  const rough = table(w.rows), top = w.rows[0][0], end = w.rows[w.rows.length - 1][0], widths = Float32Array.from({ length: 1500 }, (_, y) => rough(y)), half = y => { const i = floor(y); return mix(widths[i], widths[i + 1], y - i); }, R = y => half(clamp(y, top, end)) - 6;
  const skin = (a, y, out = 0) => { const r = R(y) + out; return at(sin(a) * r, y, cos(a) * r); }, on = (x, y, out = 0) => { const r = R(y); return at(x, y, sqrt(max(1, r * r - x * x)) + out); };
  const soot = w.scorch ? p => { const y = CY - p.y, n = noise(p.x * .022, y * .013, p.z * .022) + .5 * noise(p.x * .06, y * .05, p.z * .06); return mix(1, .035, step(985, 1180, y + 120 * n)); } : () => 1;

  /* ---------- pieces ---------- */
  /** A flat hair or barb along points, thinned to its tip. */
  const strip = (p, r, up, shade = 1) => {
    const a = { position: [], normal: [], uv: [], color: [], _wear: [] }, idx = [], n = p.length - 1; for (let i = 0; i <= n; i++) { const d = p[min(n, i + 1)].clone().sub(p[max(0, i - 1)]), s = d.cross(up).normalize().multiplyScalar(r * (1 - .8 * (i / n) ** 2)); for (const q of [-1, 1]) { const c = p[i]; a.position.push(c.x + s.x * q, c.y + s.y * q, c.z + s.z * q); a.normal.push(up.x, up.y, up.z); a.uv.push(q / 2 + .5, i / n); a.color.push(shade, shade, shade); a._wear.push(0); } if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } return geometry(a, idx);
  };
  const hair = (p, n, len, r = .6, up = .5) => { const t = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(n).normalize(), l = len * rnd(.35, 1) / 5, d = t.clone().addScaledVector(n, up * 1.6).normalize(), c = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(.55), q = [p.clone().addScaledVector(n, -1)]; for (let i = 0; i < 5; i++) { q.push(q[i].clone().addScaledVector(d, l)); d.addScaledVector(c, .5).addScaledVector(n, -up * .32).add(V(rnd(-.3, .3), rnd(-.3, .3), rnd(-.3, .3))).normalize(); } return strip(q, r, n.clone().add(V(rnd(-.6, .6), rnd(-.6, .6), rnd(.1, .6))).normalize(), soot(p)); };
  const some = n => round(n * min(1, max(.25, detail * 1.2)));
  const fuzz = (p, r, n) => { for (let i = 0; i < some(n); i++) { const d = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); add('fuzz', hair(p.clone().addScaledVector(d, r), d, r)); } };
  // how a turn climbs: straight across the front and past both edges, and back again behind
  const sway = (a, turn) => { a -= PI * 2 * round(a / PI / 2); const q = abs(a) / PI, f = q < .7 ? sin(q * PI * .74) : mix(sin(.7 * PI * .74), 0, step(.7, 1, q)); return (a < 0 ? -f : f) + turn * .3 * cos(a); };
  /** Yarn round a form, only the half you can see: loops that slope one way, and bundles over them that slope the other. `which` names the bones a spot belongs to. */
  function* winding({ x0 = 0, z0 = 0, R, top, end, r, gap, tilt, over, which = () => null, spots = [] }) {
    const M = cut(5, 3), S = [0], Y = [top], N0 = 160; for (let i = 1; i <= N0; i++) { const y = mix(top, end, i / N0); S.push(S[i - 1] + hypot(y - Y[i - 1], R(y) - R(Y[i - 1]))); Y.push(y); } const all = S[N0], find = (A, B, v) => { let a = 0, b = N0; while (b - a > 1) { const m = (a + b) >> 1; A[m] > v ? b = m : a = m; } return mix(B[a], B[b], clamp((v - A[a]) / (A[b] - A[a] || 1))); }, yOf = s => find(S, Y, s), sOf = y => find(Y, S, y);
    const loop = (s0, lean, out, thick, dim, seedling) => {
      const room = min(1, (s0 + 12) / 100, (all - s0 + 12) / 90), girth = R(yOf(s0)), N = cut(round(clamp(76 * sqrt(girth / 250), 26, 80)), 12), pts = [], turn = noise(seedling * 5.7) * .45;
      for (let i = 0; i <= N; i++) { const a = PI + i / N * 2 * PI, s = clamp(s0 + room * (lean * sway(a, turn) + 8 * noise(cos(a) * 1.4 + seedling * 9, sin(a) * 1.4)), 1, all - 1), y = yOf(s), rr = R(y), dr = (R(min(end, y + 4)) - R(max(top, y - 4))) / 8, k = 1 / hypot(1, dr), n = V(sin(a) * k, dr * k, cos(a) * k); pts.push({ c: at(x0 + sin(a) * rr, y, z0 + cos(a) * rr).addScaledVector(n, out), n, y, x: sin(a) * rr, z: cos(a) }); }
      let len = rnd(0, 100); const ph = rnd(); for (let i = 0; i <= N; i++) { const p = pts[i], q = pts[min(N, i + 1)].c.clone().sub(pts[max(0, i - 1)].c); if (i === 0 || i === N) q.copy(pts[1].c).sub(pts[N - 1].c); q.normalize(); p.b = q.clone().cross(p.n).normalize(); p.n = p.b.clone().cross(q).normalize(); if (i) len += p.c.distanceTo(pts[i - 1].c); p.len = len; p.r = thick * (1 + .11 * noise(len * .02, seedling)); }
      const kind = i => { const a = pts[i], b = pts[i + 1]; return a.z + b.z > 0 ? which((a.x + b.x) / 2, (a.y + b.y) / 2) : which(0, 0); };
      for (let i = 0; i < N;) {
        const k = kind(i); let j = i + 1; while (j < N && kind(j) === k) j++; if (k !== '' && !(k === 'whole' && !full) && !(k === 'gone' && !torn)) {
          if (k) bone(k); const a = { position: [], normal: [], uv: [], color: [], _wear: [] }, idx = [], h = { position: [], normal: [], uv: [], color: [], _wear: [] }, hi = [];
          for (let q = i; q <= j; q++) { const p = pts[q], burnt = soot(p.c) * mix(1, .74, step(820, 1260, CY - p.c.y)); for (let m = 0; m <= M; m++) { const f = (m / M * 2 - 1) * 1.9, cs = cos(f), sn = sin(f), nx = p.n.x * cs + p.b.x * sn, ny = p.n.y * cs + p.b.y * sn, nz = p.n.z * cs + p.b.z * sn, c = mix(.2, 1, step(-.35, .8, cs)), l = dim * burnt; a.position.push(p.c.x + nx * p.r, p.c.y + ny * p.r, p.c.z + nz * p.r); a.normal.push(nx, ny, nz); a.uv.push(ph + f / 2 / PI, p.len / 165); a.color.push(l * c, l * c ** 1.14 * mix(.82, 1, burnt), l * c ** 1.32 * mix(.62, 1, burnt)); a._wear.push(0); if (m < M && q < j) { const g = (q - i) * (M + 1) + m; idx.push(g, g + M + 1, g + 1, g + 1, g + M + 1, g + M + 2); } }
            for (const m of [-1, 1]) { h.position.push(p.c.x + p.n.x * p.r * 1.06 + p.b.x * m * p.r * 1.7, p.c.y + p.n.y * p.r * 1.06 + p.b.y * m * p.r * 1.7, p.c.z + p.n.z * p.r * 1.06 + p.b.z * m * p.r * 1.7); h.normal.push(p.n.x, p.n.y, p.n.z); h.uv.push(m / 2 + .5, p.len / 190 + ph); h.color.push(dim * burnt, dim * burnt, dim * burnt); h._wear.push(0); } if (q < j) { const g = (q - i) * 2; hi.push(g, g + 2, g + 1, g + 1, g + 2, g + 3); }
            if (rnd() < .5) spots.push({ p: p.c.clone().addScaledVector(p.n, p.r), n: p.n, k }); }
          // wind each piece the right way round
          const P = a.position, p0 = V(P[0], P[1], P[2]), p1 = V(P[(M + 1) * 3], P[(M + 1) * 3 + 1], P[(M + 1) * 3 + 2]), p2 = V(P[3], P[4], P[5]); if (p1.sub(p0).cross(p2.sub(p0)).dot(V(a.normal[0], a.normal[1], a.normal[2])) < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
          add('thread', geometry(a, idx)); add('haze', geometry(h, hi));
        } i = j;
      }
    };
    const n = round(all / gap); for (let i = 0; i < n; i++) { if (i % 6 === 5) yield; loop((i + .5) / n * all, tilt * (1 + .35 * noise(i * .31)), -r * 2.05 + rnd(-1, 1), r * rnd(.94, 1.08), .86 + .08 * noise(i * 2.3), i * 1.37); }
    for (const [i, [y, lean]] of over.entries()) { if (i % 6 === 5) yield; loop(sOf(y), -lean, -r * .9 + rnd(-1.5, 1.5), r * rnd(.96, 1.08), .95 + .06 * noise(i * 3.1), 100 + i * .21); } return spots;
  }
  const wound = o => { const work = winding(o); let it = work.next(); while (!it.done) it = work.next(); return it.value; };

  /* ---------- cord, top knot, tail: the same in every mood ---------- */
  bone('cord', 'hang', at(0, top - 30)); const small = w.neck[1] === 'small', cordEnd = top - (small ? 18 : 46);
  for (const j of [0, 1, 2]) add('cord', tube(Array.from({ length: 44 }, (_, i) => { const y = mix(cordEnd, 0, i / 43), a = y * .062 + j * 2.094; return at(cos(a) * 7.2, y, sin(a) * 7.2); }), 8.8, { seg: 100, sides: 7, tile: 165 }));
  bone('hang');
  const coil = (y0, y1, r0, r1, turns, th, tip = 5) => add('thread', tube(Array.from({ length: turns * 10 + 1 }, (_, i) => { const t = i / (turns * 10), a = t * turns * 2 * PI + 2, r = mix(r0, r1, t) + 2 * sin(a * 3.3); return at(sin(a) * r, mix(y0, y1, t) + tip * sin(a + 1), cos(a) * r); }), th, { seg: turns * 18, sides: 7, tile: 165, shade: (t, u, p) => .9 * soot(p) }));
  if (small) { add('under', ball(at(0, top - 8), [36, 24, 36], { nu: 20, nv: 12, tile: 110 })); coil(top + 4, top - 22, 40, 19, 3, 9.5, 4); }
  else { add('under', ball(at(0, top - 26), [46, 36, 46], { nu: 20, nv: 12, tile: 110 })); coil(top + 14, top - 44, 62, 34, 5, 10, 7); coil(top - 40, top - 62, 27, 16, 2, 9, 3);
    for (const [a, b] of [[-.5, .9], [.4, -.7]]) add('thread', tube([[a - .9, 4, 58], [a - .3, -22, 54], [a + .2, -44, 42], [b, -62, 22]].map(([q, y, r]) => at(sin(q) * r, top + y, cos(q) * r)), 9.5, { seg: 22, sides: 7, tile: 165 })); }
  const rosette = (y, r) => { add('under', ball(at(0, y), r - 8, { nu: 16, nv: 12, tile: 90, shade: .6 })); wound({ R: q => sqrt(max(30, (r + 7) ** 2 - (q - y) ** 2)), top: y - r, end: y + r + 5, r: 9.6, gap: 13, tilt: 22, over: [[y - r * .4, 26], [y, 34], [y + r * .4, 30]] }); };
  if (w.end === 'knot') { const d = w.down ?? 0, r = half(end); add('under', ball(at(0, end + 14), [r - 22, 40, r - 22], { nu: 24, nv: 12, tile: 110 })); coil(end - 8, end + 38, r - 6, 48 - d * .3, 4, 10, 7); rosette(1311 + d, 36, 9.4); }
  if (w.end === 'nub') { coil(end - 6, end + 10, half(end) - 10, 44, 2, 10, 5); rosette(end + 26, 32, 9.4); }
  if (w.end === 'cone') { add('under', ball(at(0, end - 14), [half(end) + 2, 24, half(end) + 2], { nu: 16, nv: 10, shade: (u, v, p) => .7 })); const burnt = (t, u, p) => soot(p); for (const [q, s, y] of [[.2, 1, 66], [1.7, -1, 60], [-.5, 1, 40], [.9, 1, 26]]) { const e = [y, y * .55, y * .2].map(d => [d, R(end - d) + 2]); add('thread', tube([...e.map(([d, r], i) => at(sin(q - s * .35 * (2 - i)) * r, end - d, cos(q - s * .35 * (2 - i)) * r)), at(0, end + 8 - y * .08, 4 * s), ...[...e].reverse().map(([d, r], i) => at(-sin(q + s * .35 * i) * r, end - d, -cos(q + s * .35 * i) * r))], 10, { seg: 34, sides: 7, tile: 165, shade: burnt })); } }

  yield; back();

  /* ---------- the winding: shared where neither opening cuts it ---------- */
  const inTorn = (x, y, k = 0) => y > 538 && y < 1048 && abs(x) < TORN(y) + k, inRound = (x, y, k = 0) => hypot(x, y - Y0) < HOLE + k;
  const which = k => (x, y) => { const a = !(inRound(x, y, k) || w.slit?.(x, y)), b = !inTorn(x, y, k + 14); return a ? b ? 'hang' : 'whole' : b ? 'gone' : ''; };
  const core = solid(56, 60, (v, a) => { const y = mix(end - 4, top + 4, v); const d = (R(min(end, y + 4)) - R(max(top, y - 4))) / 8, k = 23 / hypot(1, d); return at(sin(a) * (R(y) - k), clamp(y + sign(d) * min(22, abs(d) * k), top + 4, end - 4), cos(a) * (R(y) - k)); }, { tile: 130, shade: (u, v, p) => .62 * soot(p) }), sides = { hang: [], whole: [], gone: [], '': [] }, sorted = which(0), I = core.index.array, P = core.attributes.position;
  for (let k = 0; k < I.length; k += 3) { const m = [0, 1, 2].reduce((q, j) => { q[0] += P.getX(I[k + j]) / 3; q[1] += P.getY(I[k + j]) / 3; q[2] += P.getZ(I[k + j]); return q; }, [0, 0, 0]); sides[m[2] > 0 ? sorted(m[0], CY - m[1]) : 'hang'].push(I[k], I[k + 1], I[k + 2]); }
  for (const b of ['hang', full && 'whole', torn && 'gone']) if (sides[b]?.length) { const g = core.clone(); g.setIndex(sides[b]); bone(b); add('under', g); }
  const over = [], bend = (y, a, b) => mix(a, b, clamp(y)), up = clamp(top - 372, 0, 80); for (let y = top + 34, i = 0; y < 600; y += 17 + (i++ % 4 === 3 ? 9 : 0)) over.push([y, bend((y - 420) / 150, 46, 84)]);
  const last = min(1110, end - 110); for (let y = 905, i = 0; y < last; y += 18 + (i++ % 3 === 2 ? 13 : 0)) over.push([y, bend((y - 905) / 200, 72, 190) + 14 * noise(y)]); if (w.end === 'cone') for (let y = last + 30; y < end - 18; y += 27) over.push([y, 34]);
  yield; back(); const work = winding({ R, top, end, r: 10.5, gap: 16.4, tilt: 88, over, which: which(-2) }); let it = work.next(); while (!it.done) { yield; back(); it = work.next(); } const spots = it.value; yield; back();
  for (let i = 0, n = some(760); i < n; i++) { const { p, n: d, k } = spots[floor(rnd() * spots.length)]; if (k === '' || (k === 'whole' && !full) || (k === 'gone' && !torn)) continue; bone(k); add('fuzz', hair(p, d, i % 4 ? 26 : 74, i % 4 ? .6 : .7, i % 4 ? .35 : .7)); }

  /* ---------- the porthole: bound ring, lit lining, the sleeper ---------- */
  if (full) {
  yield; back(); bone('whole'); const flat = mix(R(Y0), 262, .55), rim = (x, y, out = 0) => at(x, y, R(clamp(y, 560, 1000)) * .4 + R(Y0) * .6 - flat + sqrt(max(1, flat * flat - x * x)) + out);
  add('ring', tube(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 2 * PI; return rim(sin(a) * 167, Y0 + cos(a) * 167, 7); }), t => 16.6 + .7 * noise(t * 40), { ring: true, seg: 150, sides: 12, tile: 330 }));
  add('amber', grid(cut(48, 16), cut(14, 6), (u, v) => { const a = u * 2 * PI + PI, k = mix(157, 148, sin(v * PI * .5)) * sqrt(max(0, 1 - max(0, v - .55) ** 2 / .2025)), p = rim(sin(a) * 160, Y0 - cos(a) * 160); return V(sin(a) * k, CY - Y0 + cos(a) * k, p.z - 170 * v); }, { loop: true, tile: 140, shade: (u, v) => { const a = u * 2 * PI + PI; return (w.dim ?? 1) * mix(.4, 1.3, step(-.5, .9, cos(a))) * (1 + .5 * noise(a * 6, v * 2)) * mix(1, .3, step(.15, .8, v)); } }));
  const fz = R(Y0) - 128, fc = at(0, 722, fz), FR = [143, 143, 116]; bone('sleeper', 'whole', fc); bone('asleep', 'sleeper', fc); bone('awake', 'sleeper', fc); bone('sleeper');
  const [erx, ery, ex, ey] = { plain: [34, 38, 65, 720], wide: [37, 38, 66, 717] }[w.eye] ?? [27, 32, 58, 709], cheek = (x, y) => exp(-(((abs(x) - 90) / 33) ** 2 + ((y - 772) / 27) ** 2));
  const face = solid(60, 44, (v, a) => { const q = sin(v * PI) || 1e-4, p = V(sin(a) * q * FR[0], -cos(v * PI) * FR[1], cos(a) * q * FR[2]); p.multiplyScalar(1 + .012 * noise(p.x * .03, p.y * .03, p.z * .03) + .03 * exp(-((p.x / 22) ** 2 + ((p.y + 28) / 20) ** 2)) * (p.z > 0)); return p.add(fc); }, { tile: 190, wear: (u, v, p) => p.z > fc.z ? cheek(p.x, CY - p.y) * .74 : 0, shade: (u, v, p) => mix(.03, 1, step(144, 102, hypot(p.x, p.y - fc.y))) });
  add('face', face); const onFace = (x, y, out = 0) => { const Y = 722 - y; return fc.clone().add(V(x, Y, FR[2] * sqrt(max(.01, 1 - (x / FR[0]) ** 2 - (Y / FR[1]) ** 2)) + out)); };
  for (let i = 0; i < some(190); i++) { const a = rnd(0, 2 * PI), r = sqrt(rnd(0, .92)) * 140, p = onFace(sin(a) * r, 722 + cos(a) * r), n = p.clone().sub(fc).normalize(); add('fuzz', hair(p, n, 17, .42, .22)); }
  const bold = detail < .2 ? 1.6 : 1;      // small, a face is mostly its lines
  const line = (pts, r, mat = 'lash', out = .5) => tube(pts.map(([x, y, o = 0]) => onFace(x, y, out + o)), t => r * bold * (.55 + .45 * sin(PI * clamp(t, .08, .92))), { seg: 20, sides: 7, tile: 50 });
  /** A mouth is a line of thread, or a dark opening between two lips. */
  const mouth = m => { if (m.line) return add('lash', line(m.line, w.thin ? 2.1 : 2.9)); const mat = w.wet ? 'wet' : 'mouth'; add(mat, shell(14, 10, (u, v) => { const t = u * 2 - 1; return onFace(t * m.w, mix(m.top(t), m.low(t) + .6, v), .2); }, 4, { lip: .2 })); };
  const crease = () => { for (const s of [-1, 1]) for (const [a, b] of [[[60, 751], [112, 742]], [[64, 760], [112, 768]], [[58, 768], [96, 792]]]) add('face', line([[s * a[0], a[1], -2.6], [s * (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 3, -.6], [s * b[0], b[1], -3]], 4.4, 'face', 0)); for (const s of [-1, 1]) add('face', line([[s * 7, 640, -2.6], [s * 6, 656, -.4], [s * 9, 672, -2.6]], 4, 'face', 0)); };
  yield; back();
  // the two moods, in pieces, so that one eye can open before the other
  bone('mouth0', 'asleep', fc); mouth(w.shut ? w.mouth : w.asleep); for (const s of [-1, 1]) { bone(s < 0 ? 'lidL' : 'lidR', 'asleep', fc); const q = ex / 65, bulge = w.id === 'hum' ? .72 : 1; if (bulge === 1) add('face', ball(onFace(s * 64 * q, 708, -14), [36 * bulge, 34 * bulge, 25 * bulge], { nu: 26, nv: 18, tile: 120, shade: (u, v, p) => mix(.7, 1, step(-26, -4, p.y)) })); add('lash', line([[100, 724, 2], [87, 737, 5], [66, 743, 6.5], [46, 738, 5], [33, 725, 2]].map(([x, y, o]) => [s * x * q, y, bulge < 1 ? .5 : o]), 3.6)); if (w.shut && w.brows) add('lash', line(w.brows.map(([x, y]) => [s * x, y]), 2.6)); }
  bone('mouth1', 'awake', fc); mouth(w.shut ? w.asleep : w.mouth); if (w.creased) crease();
  // frightened, or left behind
  bone('wobble', 'sleeper', fc); add('lash', line([[-28, 789], [-9, 776], [10, 786], [28, 790]], 2.9));
  for (const s of [-1, 1]) {
    const e = onFace(s * ex, ey, w.eye === 'plain' || w.eye === 'wide' ? -17 : -6), k = s < 0 ? 'L' : 'R'; bone(`eye${k}`, 'awake', e); add('spark', ball(onFace(s * ex + 9, ey - 12, 9), [8.5, 9.5, 5], { nu: 10, nv: 8 }));
    if (w.eye === 'up') { const c = onFace(s * 58, 706, -9); add('glass', ball(c, [27, 31, 24], { nu: 30, nv: 20 })); add('jet', ball(c.clone().add(V(-s * 1.5, 11, 9)), [18, 18.5, 17.5], { nu: 24, nv: 16 })); }
    else add('jet', ball(e, w.eye === 'plain' || w.eye === 'wide' ? [erx, ery, 33] : [erx, ery, 24], { nu: 30, nv: 20 }));
    bone(`tear${k}`, 'sleeper', onFace(s * ex, ey + 30, 6)); add('drop', ball(onFace(s * ex, ey + 34, 5), [13, 16, 9], { nu: 14, nv: 10, shade: 1.6 }));
    bone(`screw${k}`, 'sleeper', e); add('lash', line([[s * (ex + 26), 690], [s * (ex - 4), 706], [s * (ex - 20), 713, 1], [s * (ex - 4), 720], [s * (ex + 26), 736]], 4.4));
    bone(`brow${k}`, 'awake', onFace(s * ex, 655));
    if (w.eye === 'heavy') { const c = onFace(s * ex, ey, -10); add('face', solid(28, 10, (v, a) => { const q = max(1e-4, cos((1 - v) * PI / 2)), h = 1 - v; return c.clone().add(V(sin(a) * q * 31, 1 + 34 * sin((v) * PI / 2) * 1 - 0 * h, cos(a) * cos(v * PI / 2) * 31).sub(V(sin(a) * q * 31, 0, 0)).add(V(sin(a) * cos(v * PI / 2) * 31, 0, 0))); }, { tile: 120 })); add('lash', tube([-1, -.8, -.4, 0, .4, .8, 1].map(t => c.clone().add(V(t * 22.5, -1 - 2 * t * t, 31.5 * sqrt(max(0, 1 - t * t * .72)) + .5))), 2, { seg: 18, sides: 6 })); }
    if (w.brows) add('lash', line(w.brows.map(([x, y]) => [s * x, y]), w.thin ? 2 : 2.7));
  }
  yield; back(); bone('whole'); for (const p of [[[-171, 770, 26], [-20, 812, 26], [108, 848, 30]], [[175, 764, 26], [0, 832, 34], [-112, 884, 36], [-min(206, R(934) - 12), 934, 14]]]) add('cord', tube(p.map(q => rim(...q)), 6.4, { seg: 40, sides: 8, tile: 165 }), ball(rim(...p[0]), 7.6, { nu: 12, nv: 8 }));
  /* a hand, for waving: out of a sleeve it has made of the silk, on whichever side has nothing hanging off it */
  yield; back(); { const o = ['key', 'tassel', 'twin', 'leaf'].includes(id) ? -1 : 1, k = o < 0 ? 'L' : 'R', y = 892, x = o * (R(y) - 26), p = (d, dy = 0, dz = 0) => at(x + o * d, y - dy, 92 + dz);
    root.userData.hand = k; bone(`sleeve${k}`, 'hang', p(-20)); const q = d => [d * .86, d * .5]; [[-6, 66], [10, 60], [26, 52], [41, 43]].forEach(([d, r], i) => add('thread', tube(Array.from({ length: 16 }, (_, j) => { const a = j / 16 * 2 * PI + i; return p(q(d)[0] - sin(a) * r * .5, q(d)[1] + sin(a) * r * .86, cos(a) * r * .8); }), 10.5, { ring: true, seg: 30, sides: 7, tile: 165, shade: () => 1 - i * .04 })));
    add('under', ball(p(4, 4), [44, 50, 40], { nu: 14, nv: 10, shade: .5 }));
    const skinned = (a, b, r0, r1) => { const g = tube([a, b], turned([[0, r0], [.5, mix(r0, r1, .4)], [1, r1]]), { seg: 14, sides: 12, tile: 150, round: true, shade: () => .95 }); add('face', g); return g; };
    bone(`arm${k}`, 'hang', p(0)); skinned(p(-14), p(150), 35, 27);
    bone(`palm${k}`, `arm${k}`, p(146)); skinned(p(146), p(212), 27, 32); add('face', ball(p(232), [41, 41, 30], { nu: 18, nv: 12, tile: 150 }));
    for (const f of [-.62, 0, .62]) skinned(p(232 + cos(f) * 26, sin(f) * 26, 3), p(232 + cos(f) * 78, sin(f) * 78, 5), 20, 14);
    for (let i = 0; i < some(46); i++) { const a = rnd(0, 2 * PI), d = rnd(0, 230), n = V(0, cos(a), sin(a)); add('fuzz', hair(p(d).addScaledVector(n, 28), n, 15, .42, .22)); } }
  }

  if (torn) {
  yield; back();
  /* ---------- gone: torn open, two lips of floss curled back, loose ends ---------- */
  bone('gone'); add('inside', grid(cut(52, 18), cut(26, 8), (u, v) => { const a = mix(PI * .1, PI * 1.9, u), y = mix(500, 1080, v), r = R(y) - 27; return at(sin(a) * r, y, cos(a) * r); }, { tile: 170, flip: true }));
  const wide = min(1, R(760) / 262);
  for (const s of [-1, 1]) {
    const lip = shell(16, 52, (u, v) => {                   // u: 0 inside the opening, 1 folded back over the winding
      const y = mix(541, 1046, v), q = TORN(y), W = mix(16, 92, sin(PI * clamp(v * .92 + .02)) ** .8) * (1 + .4 * noise(v * 7, s) + .25 * noise(v * 19, s)) * wide, x = s * (q - 9 + W * u), z = sqrt(max(1, R(y) ** 2 - x * x));
      return at(x, y + 7 * noise(u * 3, v * 9, s) - 24 * u * step(.2, .5, v) * step(.9, .5, v), z + 22 * sin(PI * clamp(u * .8 + .1)) + 6 * noise(u * 2.5, v * 8, s + 3) - 12 * (1 - u) ** 3 + 2);
    }, 11, { tile: 150, lip: .25, inside: .8, shade: (u, v) => mix(.72, 1, step(0, .35, u)) }); add('floss', lip);
    // combed fibers all over it, and past its edge
    const G = lip.find(g => g.attributes.normal.getZ(300) > 0) ?? lip[0], n = G.attributes.position.count; for (let i = 0; i < some(520); i++) { const j = floor(rnd() * n), p = V().fromBufferAttribute(G.attributes.position, j), d = V().fromBufferAttribute(G.attributes.normal, j); add('fuzz', hair(p, d, i % 4 ? 34 : 60, .6, .12)); }
    // the corner that has come away
    const c = s < 0 ? [[-215, 752, 165], [-272, 765, 105], [-306, 776, 60]] : [[238, 772, 165], [288, 742, 105], [322, 750, 60]], g = tube(c.map(([x, y, z]) => at(x * wide, y, z + 6)), t => mix(24, 4, t ** .7), { seg: 16, sides: 10, tile: 120 }); add('floss', g); for (let i = 0; i < some(110); i++) { const j = floor(rnd() * g.attributes.position.count); add('fuzz', hair(V().fromBufferAttribute(g.attributes.position, j), V().fromBufferAttribute(g.attributes.normal, j), 40, .6, .15)); }
  }
  for (const [p, n] of [[[[-236, 706, 120], [-300, 716, 60], [-318, 790, 50], [-306, 850, 55], [-298, 905, 55], [-326, 990, 55]], 'loose0'], [[[142, 868, 236], [128, 905, 252], [122, 990, 256], [128, 1060, 246], [96, 1120, 230], [66, 1166, 214]], 'loose1'], [[[312, 748, 40], [332, 775, 38], [345, 812, 38]], 'loose2']]) {
    const q = p.map(([x, y, z]) => at(x * wide, y, z * (n === 'loose1' ? wide : 1))); bone(n, 'gone', q[0]); add('cord', tube(q, 6.4, { seg: 46, sides: 7, tile: 165 })); const e = q[q.length - 1], d = e.clone().sub(q[q.length - 2]).normalize();
    for (let i = 0; i < 12; i++) add('fuzz', tube([e, e.clone().addScaledVector(d, 13).add(V(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)))], t => 1.5 * (1 - t * .6), { seg: 4, sides: 3 }));
  }
  }

  /* ---------- what was not taken from it ---------- */
  const s = SMALL, tools = { at, on, worn: () => bone('worn'), skin, half: y => R(y), add, strip, fuzz, wound: o => wound({ which: () => null, ...o }), P: (x, y) => [(x - w.cx) / s, Y0 + (y - w.cy) / s],
    hang: (n, p) => { if (n === 'keep') return bone(n, 'hang', p); if (!bones.keep) bone('keep', 'hang', at(0, 940)); return bone(n, 'keep', p); }, art: (g, [x0, y0, x1, y1]) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (w.cx + p.getX(i) * s - x0) / (x1 - x0), 1 - (w.cy + (CY - p.getY(i) - Y0) * s - y0) / (y1 - y0)); return g; } };
  yield; back(); if (w.keep && (full || ['stitches', 'loose'].includes(id))) w.keep(tools); if (!bones.keep) bone('keep', 'hang', at(0, 940)); bone('keepL', 'keep', skin(-PI / 2, 1040)); bone('keepR', 'keep', skin(PI / 2, 1040));
  if (only) for (const n of torn ? ['halfL', 'halfR'] : SOFT) { bone(n); add('under', geometry(Object.fromEntries(Object.entries(dummy).map(([k, d]) => [k, Array.from({ length: d * 3 }, () => k === 'position' ? 0 : 1).map((q, i) => k === 'position' && i % 3 === 1 ? CY - 330 : q)])), [0, 1, 2])); }      // nothing to see: a joint must hold something to be one
  yield; finish(); root.traverse(o => { if (/haze|fuzz|halo|light|drop|spark/.test(o.name)) o.castShadow = false; });
  Object.assign(root.userData, { mats, detail, who: id, mood: 'asleep', stays: ['stitches', 'loose'].includes(id) }); setMood(root, only === 'gone' ? 'gone' : w === PLAIN || w.shut ? 'asleep' : 'awake'); return root;
}

/** asleep, awake or gone. Whoever has gone took the keepsake along, unless it was sewn in. */
export function setMood(root, m) { const u = root.userData, b = u.bones; u.mood = m; b.whole.visible = m !== 'gone'; b.gone.visible = m === 'gone'; if (b.asleep) { b.asleep.visible = m === 'asleep'; b.awake.visible = m === 'awake'; } b.keep.visible = b.worn.visible = m !== 'gone' || u.stays; for (const k of ['wobble', 'tearL', 'tearR', 'screwL', 'screwR', 'armL', 'armR', 'sleeveL', 'sleeveR']) if (b[k]) b[k].visible = false; }
/** Once it is welded: lets the silk of a whole one give in the middle and at the end and bulge where it is pushed, and has a torn one come apart down the middle. */
export function soften(root) {
  const { bones: b } = root.userData, scale = v => v * UNIT, bump = (v, m, k) => exp(-(((v - m) / k) ** 2));
  root.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return; const at = n => mesh.skeleton.bones.indexOf(b[n]), same = ['hang', 'whole', 'gone', 'worn'].map(at).filter(i => i >= 0), g = mesh.geometry;
    const index = g.attributes.skinIndex, weight = g.attributes.skinWeight, P = g.attributes.position;
    if (at('halfL') >= 0) {
      const I = g.index.array, L = at('halfL'), Rr = at('halfR'), side = new Int8Array(P.count), more = [], twins = new Map();
      for (let i = 0; i < I.length; i += 3) {
        if (!same.includes(index.getX(I[i]))) continue; const s = P.getX(I[i]) + P.getX(I[i + 1]) + P.getX(I[i + 2]) < 0 ? -1 : 1;
        for (let k = i; k < i + 3; k++) { const v = I[k]; if (!side[v]) side[v] = s; else if (side[v] !== s) { if (!twins.has(v)) { twins.set(v, P.count + more.length); more.push(v); } I[k] = twins.get(v); } }
      }
      if (more.length) for (const [n, a] of Object.entries(g.attributes)) { const was = a.array, q = new was.constructor(was.length + more.length * a.itemSize); q.set(was); more.forEach((v, i) => q.set(was.subarray(v * a.itemSize, (v + 1) * a.itemSize), was.length + i * a.itemSize)); g.setAttribute(n, new T.BufferAttribute(q, a.itemSize, a.normalized)); }
      const X = g.attributes.skinIndex; for (let v = 0; v < side.length; v++) if (side[v]) X.setX(v, side[v] < 0 ? L : Rr); more.forEach((v, i) => X.setX(side.length + i, side[v] < 0 ? Rr : L)); return;
    }
    const belly = at('belly'), tail = at('tail'), shoves = SHOVES.flatMap((y, i) => [-1, 1].map(s => [at(`shove${i}${s < 0 ? 'L' : 'R'}`), y, s])); if (belly < 0) return;
    for (let v = 0; v < P.count; v++) {
      const own = index.getX(v); if (!same.includes(own)) continue; const x = scale(P.getX(v)), y = 330 - scale(P.getY(v)), z = scale(P.getZ(v)), t = step(1010, 1270, y), m = step(740, 940, y) * (1 - t);
      let best = null, near = .04; for (const q of shoves) { const e = bump(y, q[1], 92) * step(40, 190, x * q[2]) * step(-160, 60, z); if (e > near) { near = e; best = q; } } const e = best ? near : 0, w = [1 - m - t, m, t].map(q => 255 * q * (1 - e));
      index.setXYZW(v, own, belly, tail, best?.[0] ?? 0); const a = weight.array, k = v * 4; a[k + 1] = w[1]; a[k + 2] = w[2]; a[k + 3] = 255 * e; a[k] = 255 - a[k + 1] - a[k + 2] - a[k + 3];
    }
  }); return root;
}
/** A mood, or anyone in WHO by id: that one takes this one's place, in the same bones. */
export function setState(root, s) {
  if (moods.includes(s)) return setMood(root, s); const u = root.userData; if (u.who === s) return setMood(root, s === 'sibling' || WHO.find(w => w.id === s).shut ? 'asleep' : 'awake');
  const next = build(u.mats, u.detail, s), n = next.userData; for (const k in n.bones) { const old = u.bones[k], b = n.bones[k]; if (!old) { u.bones[b.parent.name].add(u.bones[k] = b); continue; } for (const c of [...old.children]) if (c.isMesh) { c.geometry.dispose(); old.remove(c); } for (const c of [...b.children]) if (c.isMesh) old.add(c); if (k !== 'root') old.position.copy(b.position); }
  Object.assign(u, n, { bones: u.bones }); setMood(root, n.mood);
}
export const flex = [['hang', 'z', .09, 1.3], ['hang', 'y', .25, .7], ['sleeper', 'z', .06, 1.7], ['sleeper', 'x', .05, 2.1], ['loose0', 'z', .15, 2], ['loose1', 'z', .15, 1.7], ['loose2', 'z', .3, 2.4], ['keep', 'z', .07, 2.2], ['keepL', 'z', .08, 5], ['keepR', 'z', .08, 5.6]];
