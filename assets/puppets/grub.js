// The lantern grub: a paper lantern with a worried face. Front view round x 440, three-quarter view round x 1224.
// armoured.js is the same grub in half a suit of armour: it asks for its own brows and adds the rest through `dress`.
import * as THREE from 'three';
import { V, PI, sin, cos, abs, max, min, hypot, floor, sqrt, round, clamp, step, mix, noise, rnd, reseed, solid, grid, cut, tube as pipe, turned, ball, spots, punch, rim, puppet, setDetail } from './workshop.js';

/** Whether tubes are left open at the ends: more than half of a thin one is the turning in of its ends, and in a crowd nobody can see them. */
let open = false;
const tube = (pts, r, o = {}) => pipe(pts, r, open && !o.round && o.cap === undefined ? { ...o, cap: false } : o);

export const sheet = { file: 'lantern-grub', cx: 440, cy: 860, three: 1224, turn: 33, back: 1908, strips: [850, 1500], sets: ['grub', 'helpers'] };
// the wings' own artwork, cut from the picture sheet: name → color and relief; they fill in as they load
const art = {};
if (typeof document !== 'undefined') for (const n of ['fore', 'foreback', 'hind']) for (const k of ['c', 'n']) { const t = art[n + k] = new THREE.TextureLoader().load(new URL(`./textures/art/grub-${n}-${k}.avif`, import.meta.url).href); t.anisotropy = 8; if (k === 'c') t.colorSpace = THREE.SRGBColorSpace; }
const painted = (n, color) => { const m = new THREE.MeshPhysicalMaterial({ map: art[n + 'c'], normalMap: art[n + 'n'], roughness: .92, specularIntensity: .4, vertexColors: true, color }); m.normalScale.setScalar(n === 'fore' ? 1 : .6); m.name = n; return m; };
const wool = { bump: .8, sheen: .12, sheenRoughness: .5, sheenColor: '#8a857c' };
/** Paper round a flame: the light gathers where you look past the flame itself, and paper seen edge on goes dull. The flame hangs at the lantern bone, and `fire` in the material's userData says how well it burns and where. */
const lamp = (m, core, halo) => {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.userData.fire = { lit: { value: 1 }, flame: { value: V(.1, -.12, 0) } };
  m.onBeforeCompile = function (s, r) { was(s, r); s.uniforms.lit = this.userData.fire.lit; s.uniforms.flame = this.userData.fire.flame;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 flame;varying vec3 vFlame;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\nvFlame=(modelViewMatrix*bindMatrixInverse*boneMatX*vec4(flame,1.)).xyz;\n#else\nvFlame=(modelViewMatrix*vec4(flame,1.)).xyz;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float lit;varying vec3 vFlame;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.5,.41,.24),vec3(1.),smoothstep(.0,.7,abs(dot(normalize(vNormal),normalize(vViewPosition)))));')
      .replace(/(#include <emissivemap_fragment>|vec3 totalEmissiveRadiance = emissive;)/, `$1\nfloat past=length(cross(vFlame,normalize(vViewPosition)));totalEmissiveRadiance+=lit*diffuseColor.rgb*(vec3(1.,.54,.12)*${core.toFixed(3)}*exp(-past*past*5.)+vec3(1.,.55,.2)*${halo.toFixed(3)}*exp(-past*past*.36));`);
  };
  m.customProgramCacheKey = () => key + 'lamp' + core + halo; return m;
};
/** A flame of its own for one of several that share their paint. Returns what burns: set `lit.value` and `flame.value`. */
export function kindle(root) {
  const fire = { lit: { value: 1 }, flame: { value: V(.1, -.12, 0) } }, had = new Map();
  root.traverse(o => {
    const m = o.isMesh && o.material; if (!m?.userData.fire) return;
    if (!had.has(m)) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.userData.fire = fire; had.set(m, c); }
    o.material = had.get(m);
  });
  return fire;
}
const over = (r, g, b) => new THREE.Color(r, g, b);
export const surfacesFor = ({ make, eyes }) => ({
  ...eyes, worm: make('grub.cloth', { bump: .6, color: '#f6e6cc', glow: .35 }), paper: lamp(make('grub.paper', { worn: 'grub.scorched', bump: 1.2, color: '#f1cfa2', specularIntensity: .3 }), 1.15, .4), patch: lamp(make('grub.patch', { bump: 1, color: '#e6c4a4', specularIntensity: .4 }), .6, .15), scorched: lamp(make('grub.scorched', { bump: .8, color: '#a8907c', specularIntensity: .4 }), .7, .25), rib: lamp(make('grub.paper', { bump: .5, color: '#bda58c', specularIntensity: .3 }), .4, .14), thread: make('grub.wound', { color: over(2.6, 1.7, 1.2) }),
  fore: painted('fore', '#efdcc3'), foreback: painted('foreback', '#f4e4cd'), hind: painted('hind', '#efdcc3'),
  pale: make('grub.cloth', { bump: 0, color: '#eadcc8' }), ruff: make('grub.ruff', { color: '#8f7c6c' }), hair: make('grub.ruff', { bump: 0, color: over(1.1, .9, .72) }), mahogany: make('grub.mahogany', { worn: 'grub.mahoganyWorn', bump: 1.3, clearcoat: .12, clearcoatRoughness: .5, color: over(.75, .98, .75), specularIntensity: .6 }),
  tassel: make('grub.tassel', { strand: true, vary: .8, color: '#d6cabf' }), limbs: make('grub.limbs', { worn: 'grub.mahoganyWorn', bump: 1.5, roughness: 1.35, specularIntensity: .6, color: over(2, 1.45, 1.15) }), wound: make('grub.wound', { color: '#b8a090' }), claw: make('grub.mahoganyWorn', { color: '#a08468' }), felt: make('helpers.felt', { ...wool, bump: 1.3, color: '#857a74', sheen: .05 }), fuzz: make('helpers.felt', { bump: 0, vary: 0, color: '#d8c8bc' }),
});

/** The lantern's hoops: [y, radius]. */
export const HOOPS = [[730, 100], [752, 138], [788, 177], [830, 204], [877, 219], [925, 225], [972, 218], [1019, 197], [1055, 165], [1083, 128], [1104, 86]];
/** Radius of the lantern at a height, and how far down between two hoops that is. */
export const bare = y => { let i = 0; while (i < HOOPS.length - 2 && y > HOOPS[i + 1][0]) i++; const [a, r] = HOOPS[i], [b, q] = HOOPS[i + 1], t = clamp((y - a) / (b - a)); return [mix(r, q, t), t]; };

// Wing outlines, from the root along the front edge, round the scallops and back: how far out from the middle, and y.
const FORE = [[55, 675], [68, 645], [78, 618], [88, 595], [102, 570], [115, 547], [135, 521], [155, 497], [178, 470], [200, 447], [220, 427], [240, 411], [265, 392], [290, 376], [320, 358], [350, 342], [383, 344], [374, 357], [367, 370], [365, 381], [369, 392], [358, 402], [348, 413], [339, 427], [336, 439], [343, 449], [334, 459], [331, 470], [335, 481], [346, 488], [338, 499], [333, 511], [333, 524], [341, 534], [332, 546], [325, 558], [322, 571], [327, 581], [317, 592], [310, 605], [306, 618], [307, 628], [297, 638], [289, 649], [285, 660], [287, 671], [278, 680], [269, 694], [240, 700], [200, 707], [160, 713], [110, 721]];
const HIND = [[77, 711], [118, 718], [160, 726], [201, 736], [234, 745], [258, 751], [276.5, 779], [270, 796], [269.4, 812], [276, 834], [265, 847.5], [256, 865], [253, 886], [234, 893], [220, 899], [203, 915], [187, 907.5], [160, 906.7], [139, 878.5], [122.5, 841], [98, 808], [77, 777], [56, 752]];

/** Many fine hairs as one piece: at() gives { p, n }, lie(n) which way they are combed. Three-sided, three bends and a point. */
function fur(n, at, len, r, lie, o = {}) {
  const pos = [], nor = [], uv = [], col = [], we = [], idx = [], T = [0, .38, .72, 1];
  for (let i = 0; i < n; i++) {
    const { p, n: out } = at(), d = lie(out).normalize(), l = len * rnd(.5, 1.1), q = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(l * (o.curl ?? .16)), drop = l * (o.drop ?? .25), e = d.clone().cross(V(.3, .5, .81)).normalize(), f = d.clone().cross(e), u = rnd(), v = rnd(), c = (o.shade ?? 1) * rnd(.45, 1.35), k = pos.length / 3;
    T.forEach((t, j) => { const c0 = p.clone().addScaledVector(d, l * t - 1).addScaledVector(q, sin(t * 2.6)).add(V(0, -drop * t * t, 0)), w = r * (1 - t * .75), m = c * mix(.45, 1.35, t); o.keep?.(c0);
      for (let s = 0; s < (j < 3 ? 3 : 1); s++) { const a = s * 2.094, x = e.clone().multiplyScalar(cos(a)).addScaledVector(f, sin(a)), g = j < 3 ? c0.clone().addScaledVector(x, w) : c0, h = j < 3 ? x : d; pos.push(g.x, g.y, g.z); nor.push(h.x, h.y, h.z); uv.push(u + s * .004, v + t * .05); col.push(m, m, m); we.push(0); } });
    for (let j = 0; j < 2; j++) for (let s = 0; s < 3; s++) { const a = k + j * 3 + s, b = k + j * 3 + (s + 1) % 3; idx.push(a, b, a + 3, b, b + 3, a + 3); }
    for (let s = 0; s < 3; s++) idx.push(k + 6 + s, k + 6 + (s + 1) % 3, k + 9);
  }
  const g = new THREE.BufferGeometry(); for (const [name, a, size] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3], ['_wear', we, 1], ['normal', nor, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, size)); g.setIndex(idx); return g;
}

/** opts.cross: lowered brows. opts.armR: how far that arm is lifted toward the viewer, shoulder to fingers. opts.drapeR: how far its hind wing stands off the paper. opts.dress(tools): adds to the puppet before it is put together. */
export function build(mats, detail = 1, opts = {}) {
  setDetail(detail); open = detail < .25; reseed(67);
  const kit = puppet(opts.name ?? 'grub', sheet.cx, sheet.cy, mats), { at, bone, add, finish } = kit, C = sheet.cx, w = PI / 6, plain = detail < .25, some = n => round(n * min(1, detail * 1.4) * (plain ? .5 : 1)), thick = plain ? 1.8 : 1;      // plain: one of the crowd in the shaft, with fewer and stouter hairs

  /* ---------- lantern: twelve ribs, paper drawn flat between them and over them ---------- */
  bone('lantern', 'root', at(C, 920)); bone('paper', 'lantern', at(C, 920));
  const skinAt = (a, y, out = 0) => { const [r, t] = bare(y), q = ((a % w) + w) % w - w / 2, k = r * cos(w / 2) / cos(q) - 4.5 * sin(t * PI) * mix(.6, 1, cos(q * 6)) + out; return at(C + sin(a) * k, y, cos(a) * k); };
  const crease = (a, y) => 3.4 * (1 - abs(noise(sin(a) * 9, y * .035, cos(a) * 9))) ** 5 + 1.5 * noise(sin(a) * 14, y * .06, cos(a) * 14);
  const hoopY = v => { const f = min(9.9999, v * 10), i = floor(f); return mix(HOOPS[i][0], HOOPS[i + 1][0], f - i); }, burn = (x, y, z) => step(-.1, .7, noise(x * .02, y * .02, z * .02));
  add('paper', solid(132, 90, (v, a) => { const y = hoopY(1 - v); return skinAt(a, y, crease(a, y) * sin(PI * bare(y)[1])); }, { tile: 300, shade: (u, v) => mix(.72, 1, step(0, .3, v)), wear: (u, v, p) => .5 * step(.4, 0, v) * burn(p.x, p.y, p.z) }));
  const ribs = p => mix(.62, 1.25, step(-150, 90, p.y));
  for (let i = 0; i < 12; i++) add('rib', tube(Array.from({ length: 41 }, (_, k) => { const y = hoopY(k / 40); return skinAt(i * w, y, -1.3); }), t => 4.1 + .5 * sin(t * 40 + i), { seg: 80, sides: 7, tile: 90, shade: (t, u, p) => ribs(p) }));
  for (const [y] of HOOPS.slice(1, -1)) { const p = []; for (let i = 0; i < 12; i++) for (const t of [0, .33, .67]) p.push(skinAt((i + t) * w, y, -.3)); add('rib', tube(p, 2.3, { ring: true, seg: 108, sides: 6, tile: 90, shade: (t, u, q) => ribs(q) * 1.05 })); }
  for (const [a, y, h, u, mat] of [[-.885, 878, 27, .11, 'patch'], [-.76, 832, 17, .07, 'patch'], [-.93, 978, 25, .11, 'patch'], [.10, 991, 20, .11, 'scorched'], [-.42, 1062, 17, .13, 'scorched'], [1.02, 1040, 18, .09, 'scorched']]) {
    const edge = (x, z) => 1 + .16 * noise(x * 5 + y, z * 5) + .1 * noise(x * 17, z * 17 + y), on = (x, z, o) => { const q = V(x * edge(z * .5, 3 + x * .4), z * edge(x * .5, 7 + z * .4)); return skinAt(a + q.x * u + z * .012, y + q.y * h, o); };
    add(mat, grid(cut(18), cut(18), (s, t) => { const x = s * 2 - 1, z = t * 2 - 1; return on(x, z, 3.2 - 3 * max(abs(x), abs(z)) ** 14 + crease(a + x * u, y + z * h) * .6); }, { tile: 110, shade: (s, t) => mix(1, .6, max(abs(s * 2 - 1), abs(t * 2 - 1)) ** 10) }));
    for (let k = 0; k < 20; k++) { const q = k % 5 / 2.5 - .8 + rnd(-.12, .12), e = k < 10 ? 1 : -1, [x, z] = k % 10 < 5 ? [q, e] : [e, q], f = rnd(.76, .9); if (rnd() < .3 || plain) continue; add('thread', tube([on(x * f, z * f, 3.4), on(x * 1.02, z * 1.02, 2.2)], .6, { seg: 3, sides: 4 })); }
  }
  add('mahogany', solid(72, 26, (v, a) => { const y = mix(1144, 1100, v), k = (1 - abs(v * 2 - 1) ** 5) ** .3; return at(C + sin(a) * max(.1, 86 * k), y, cos(a) * max(.1, 86 * k)); }, { wear: (u, v, p) => .55 * step(.25, .6, noise(p.x * .03, p.y * .05, p.z * .03)) }));

  /* ---------- tassel ---------- */
  bone('tassel', 'paper', at(C, 1143)); for (const s of [-1, 1]) add('tassel', tube([at(C + s * 4, 1138), at(C + s * 3, 1184)], 2.4, { seg: 8, sides: 7, tile: 40, shade: () => .7 })); add('mahogany', ball(at(C, 1192), 12.8, { wear: .4 }));
  bone('skirt', 'tassel', at(C, 1246)); bone('tassel'); add('tassel', ball(at(C, 1219), [14, 14, 14], { shade: .6 }));
  if (!plain) for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI, q = [[4, 1206], [12.5, 1211], [15.5, 1221], [12.5, 1235]].map(([r, y]) => at(C + sin(a) * r, y, cos(a) * r)); add('tassel', tube(q, 1.9, { seg: 8, sides: 5, tile: 34 })); }
  for (let i = 0; i < 6; i += plain ? 3 : 1) add('tassel', tube(Array.from({ length: 10 }, (_, k) => { const a = k / 10 * 2 * PI; return at(C + cos(a) * 12.4, 1232 + i * 2.9, sin(a) * 12.4); }), 1.7, { ring: true, seg: 24, sides: 5, tile: 40, shade: () => 1.15 }));
  bone('skirt'); const strands = plain ? 18 : 64; for (let i = 0; i < strands; i++) { const a = i * 2.4, r = sqrt((i + .5) / strands), x = cos(a) * r, z = sin(a) * r, e = 1373 + rnd(-6, 5), c = mix(.7, 1.05, r) * rnd(.85, 1.1); add('tassel', tube([at(C + x * 12, 1244, z * 12), at(C + x * 20, 1272, z * 20), at(C + x * 24 + rnd(-2, 2), 1320, z * 24), at(C + x * 30 + rnd(-4, 4), e, z * 30)], t => (2.3 + 1.1 * step(.955, 1, t)) * (plain ? 1.9 : 1), { seg: 18, sides: 5, tile: 30, cap: !plain, shade: t => c * (1 + .35 * step(.95, 1, t)) })); }

  /* ---------- four little legs ---------- */
  for (const s of [-1, 1]) for (const [n, z0, p] of [['Out', 6, [[88, 1114], [118, 1165], [103, 1203], [88, 1227], [91, 1255]]], ['In', 77, [[41, 1120], [49, 1171], [43, 1207], [37, 1230], [37, 1257]]]]) {
    const [a, b, c, d, e] = p.map(([x, y], i) => at(C + s * x, y, z0 + [0, 10, 8, 4, 8][i])), k = n + (s < 0 ? 'L' : 'R'), seg = (q, r, g, h) => tube([q, r], turned([[0, g * .8], [.05, g * .98], [.12, g], [.8, h], [.9, h * 1.13], [1, h]]), { seg: 22, sides: 16, tile: 70, wear: (t, u) => (.24 + .24 * sin(u * 6.3 + a.x)) * step(.84, .93, t) + .2 * step(.12, 0, t) }), out = V(a.x - at(C, 0).x, 0, a.z).normalize();
    bone('paper'); add('mahogany', rim(t => a.clone().addScaledVector(out, n === 'Out' ? 0 : 5).add(V(-out.z, 0, out.x).multiplyScalar(sin(t) * 14)).add(V(0, cos(t) * 14, 0)), 3.4, { seg: 28, sides: 7, shade: () => .6 }));
    bone(`thigh${k}`, 'paper', a); add('limbs', ball(a, 13), seg(a, b, 12, 10.5), ball(b, 8)); bone(`shin${k}`, `thigh${k}`, b); add('limbs', seg(b.clone().lerp(c, .12), c, 10, 9.4), ball(c, 7));
    if (!plain) for (let i = 0; i < 3; i++) { const q = b.clone().lerp(c, .55 + i * .17).add(V(s * 7, 0, 2)); add('claw', tube([q, q.clone().add(V(s * 4, -11, 1))], t => mix(.9, .3, t), { seg: 3, sides: 4, shade: () => .5 })); }
    bone(`foot${k}`, `shin${k}`, c); add('limbs', seg(c, d, 6.5, 6.8)); for (let i = 0; i < 4; i++) add('limbs', ball(d.clone().lerp(e, .1 + i * .28), [6.2 - i * .4, 5, 6.2 - i * .4], { nu: 14, nv: 9 })); for (const j of [-1, 1]) add('claw', tube([e, e.clone().add(V(j * 5.5, -6, 3)), e.clone().add(V(j * 5, -14, 5))], t => mix(2.8, .5, t), { seg: 10, sides: 7 }));
  }

  /* ---------- collar, ruff, head ---------- */
  bone('paper'); add('mahogany', solid(60, 24, (v, a) => { const k = max(.002, (1 - abs(v * 2 - 1) ** 3.2) ** .4), c = V(sin(a), 0, cos(a)), q = 1 / (abs(c.x) ** 3 + abs(c.z) ** 3) ** (1 / 3); return at(C + c.x * q * 74 * k, mix(740, 689, v), -54 + c.z * q * 48 * k); }, { wear: (u, v, p) => .6 * step(.1, .6, noise(p.x * .04, p.y * .06, p.z * .04)) }));
  bone('neck', 'lantern', at(C, 722, -20)); const ruff = ball(at(C, 699, 12), [92, 37, 74], { nu: 48, nv: 24, tile: 130, bend: p => p.multiplyScalar(1 + .07 * noise(p.x * .05, p.y * .05, p.z * .05)), shade: .55 }); add('ruff', ruff);
  { const c = at(C, 699, 12), comb = n => V(n.x * .9, n.y * .55 - .42 * step(-.2, .5, n.z + .3), n.z * .9), any = spots(ruff); add('hair', fur(some(5000), () => { for (;;) { const s = any(); if (s.n.y > (s.p.z < c.z - 40 ? .25 : -.75) && !(s.n.y > .8 && hypot(s.p.x - c.x, s.p.z - c.z) < 45)) return s; } }, 35, .66 * thick, comb, { drop: .34, curl: .34, keep: p => { const y = sheet.cy - p.y, r = hypot(p.x, p.z), m = y > 722 ? bare(y)[0] + 2 + (y - 722) * .1 : 0; if (r < m) { p.x *= m / r; p.z *= m / r; } } })); }
  bone('head', 'neck', at(C, 690, 30)); const hc = at(C, 617, 48), HR = [79, 72, 79], on = (x, y, o = 0) => { const Y = 617 - y, k = 1 + o / 79; return hc.clone().add(V(x, Y, 79 * sqrt(max(.01, 1 - (x / 79) ** 2 - (Y / 72) ** 2))).multiplyScalar(k)); };
  const skull = ball(hc, HR, { nu: 80, nv: 54, tile: 150, bend: p => p.multiplyScalar(1 + .018 * noise(p.x * .04, p.y * .04, p.z * .04)), shade: (u, v, p) => mix(.4, 1, step(-70, -30, p.y)) }); punch(skull, p => p.z > 0 && [-1, 1].some(s => hypot(p.x - s * 38.5, p.y - 242) < 22)); add('felt', skull);
  add('fuzz', fur(some(1100), spots(skull), 14, .3 * thick, n => n.clone().multiplyScalar(.45).add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(n)), { drop: 0, curl: .3, shade: 1.7 }));
  add('felt', tube([on(-19, 663, -1), on(-8, 657, 0), on(8, 657, 0), on(19, 663, -1)], 3.4, { seg: 24, sides: 10, round: 1, shade: () => 1.5 }), tube([on(-17, 666, 0), on(0, 661, 0), on(17, 666, 0)], 1.6, { seg: 20, sides: 6, shade: () => .1 }));
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', e = at(C + s * 38.5, 618, 110); bone(`eye${k}`, 'head', e); add('glass', ball(e, 24.5, { nu: 40, nv: 26, shade: (u, v, p) => mix(.5, 1.02, step(0, 14, p.z)) })); add('pupil', grid(cut(30, 10), cut(8, 4), (u, v) => { const a = -u * 2 * PI, r = max(.002, v) * .55; return V(sin(a) * sin(r), cos(a) * sin(r), cos(r)).multiplyScalar(24.8).add(e); }, { loop: true }));
    // a lid that turns down over it from inside the skull: turned back it is up there out of sight, and at 1.5 it is shut
    bone(`lid${k}`, 'head', e).rotation.x = -.95; { const lid = ball(e, 26.6, { nu: 40, nv: 26, tile: 90, shade: 1.25 }); punch(lid, p => p.y - e.y < -1); add('felt', lid); }
    bone('head'); add('felt', rim(a => on(s * 38.5 + sin(a) * 23.5, 618 - cos(a) * 23.5, -2), 3.2, { shade: () => 1.2 })); bone(`brow${k}`, 'head', on(s * 36, 590)); if (opts.cross) add('brow', tube([at(C + s * 11, 604, 127), at(C + s * 24, 600, 131), at(C + s * 42, 594, 128), at(C + s * 59, 591, 113)], turned([[0, 8.6], [.4, 9.6], [1, 8.4]]), { seg: 30, sides: 16, round: .9, tile: 60 }));
    else add('felt', tube([on(s * 12, 582, 1), on(s * 28, 584, 3), on(s * 46, 592, 3), on(s * 62, 604, 0)], turned([[0, 5], [.4, 7.5], [1, 3.5]]), { seg: 30, sides: 14, round: .8, shade: () => 1.5 }));
    // feathered feelers
    const root = at(C + s * 34, 562, 62), path = [root, at(C + s * 52, 521, 66), at(C + s * 92, 483, 62), at(C + s * 140, 467, 54), at(C + s * 199, 464, 44)]; bone(`feeler${k}`, 'head', root); add('wound', tube(path, t => mix(3, 1.3, t), { seg: 60, sides: 8, tile: 30 }));
    for (let i = 0; i < 25; i += plain ? 2 : 1) { const f = (.14 + i / 25 * .84) * 4, j = min(3, Math.floor(f)), a = path[j].clone().lerp(path[j + 1], f - j), d = path[j + 1].clone().sub(path[j]).normalize(), len = 31 * sin(PI * mix(.12, .93, i / 24)) ** .6; const cat = (g) => { const p = path[max(0, j - 1)], q = path[min(4, j + 2)], t = f - j; return .5 * (2 * path[j][g] + (path[j + 1][g] - p[g]) * t + (2 * p[g] - 5 * path[j][g] + 4 * path[j + 1][g] - q[g]) * t * t + (3 * path[j][g] - p[g] - 3 * path[j + 1][g] + q[g]) * t ** 3); }; a.set(cat('x'), cat('y'), cat('z')); const n = V(-d.y * s, d.x * s, 0); for (const [o, l] of [[1, len], [-1, len * .75]]) add('wound', tube([a, a.clone().addScaledVector(n, o * l * .95).addScaledVector(d, l * .5)], t => (mix(1.35, 1.1, t) + .22 * sin(t * 30)) * (plain ? 1.7 : 1), { seg: 8, sides: 5, tile: 30, cap: !plain })); }

    /* arms, resting on the paper */
    const up = s > 0 ? opts.armR ?? [0, 0, 0] : [0, 0, 0], A = (x, y, z) => at(C + s * x, y, z + (y < 700 ? up[0] : y < 750 ? up[1] : up[2])), sh = A(50, 694, 84), el = A(104, 742, 112), wr = A(55, 767, 160), pm = A(38, 779, 170), arm = (q, r, g, h) => tube([q, r], turned([[0, g * .8], [.1, g], [.82, h], [.93, h * 1.12], [1, h * .8]]), { seg: 30, sides: 18, wear: t => .56 * step(.8, .97, t) });
    bone(`arm${k}`, 'neck', sh); add('limbs', ball(sh, 11), arm(sh, el, 11, 10), ball(el, 9.5, { wear: .3 })); bone(`fore${k}`, `arm${k}`, el); add('limbs', arm(el, wr, 9.5, 7.5), ball(wr, 6.5));
    bone(`hand${k}`, `fore${k}`, wr); add('limbs', tube([wr, pm], 5.6, { seg: 6, sides: 12 }), ball(pm, [16, 11, 8], { turn: [.5, 0, s * .55] })); [[10, 802, 184], [17, 809, 185], [27, 811, 186], [14, 784, 182]].forEach(([x, y, z], i) => { const b = i === 3 ? A(36, 773, 176) : A(31 + i * 6, 787 + i * 2, 175), t = A(x, y, z), m = b.clone().lerp(t, .5).add(V(0, 2, 3)); bone(`finger${i}${k}`, `hand${k}`, b); add('limbs', tube([b, m], turned([[0, 3.8], [.8, 4], [1, 3.4]]), { seg: 10, sides: 12, wear: () => .3 }), tube([m, t], turned([[0, 3.6], [.5, 3.6], [1, 1.4]]), { seg: 12, sides: 12 })); });

    /* ---------- cloth wings: the picture's own artwork, front and back, on a thin quilted sheet ---------- */
    const wing = (name, edge, [rd, ry], n, [z0, z1], faces, drape) => {
      const len = [0]; for (let i = 1; i < edge.length; i++) len.push(len[i - 1] + hypot(edge[i][0] - edge[i - 1][0], edge[i][1] - edge[i - 1][1]));
      const along = v => { const q = v * len.at(-1); let i = 0; while (i < edge.length - 2 && q > len[i + 1]) i++; const t = (q - len[i]) / (len[i + 1] - len[i]); return [mix(edge[i][0], edge[i + 1][0], t), mix(edge[i][1], edge[i + 1][1], t)]; };
      const lift = (d, y) => { const r = hypot(d - rd, y - ry) / 460, a = Math.atan2(ry - y, d - rd); const back = mix(z0, z1, min(1, r)) + 26 * r * (1 - r), q = drape ? -sqrt(max(0, (bare(y)[0] + mix(13, drape, step(0, .07, r))) ** 2 - d * d)) : 0, k = clamp(.5 + (back - q) / 40);
        return mix(back, q, k) - 10 * k * (1 - k) + 3.2 * sin(a * 26) * step(.05, .4, r) + 5 * noise(d * .012, y * .012); };
      const point = (u, v, side) => { const [ed, ey] = along(v), d = mix(rd, ed, u), y = mix(ry, ey, u); return at(C + s * d, y, lift(d, y) + side * 1.9 * sqrt(max(0, 1 - max(0, (u - .975) / .025) ** 2))); };
      bone(name + k, 'neck', at(C + s * rd, ry, z0));
      for (const side of [1, -1]) {
        const [mat, x0, y0, w0, h0, off] = faces[side > 0 ? 0 : 1], rows = t => t < 1 ? mix(.02, .985, t * 1.06 > 1 ? 1 : t * 1.06) : 1;
        const g = grid(cut(n, 24), cut(18, 6), (v, t) => point(rows(t), v, side), { flip: (side > 0) === (s > 0), shade: (v, t) => mix(.5, 1, step(0, .3, t)) }), P = g.attributes.position, U = g.attributes.uv;
        for (let i = 0; i < P.count; i++) { const d = s * P.getX(i), y = sheet.cy - P.getY(i); U.setXY(i, (off[0] - d - x0) / w0, 1 - (y + off[1] - y0) / h0); }
        add(mat, g);
      }
      const e0 = len.findIndex((_, i) => edge[i][0] > (name === 'wing' ? 380 : 257)) / 1, a = len[e0] / len.at(-1), z = name === 'wing' ? .8 : .72;
      add('pale', fur(some(name === 'wing' ? 420 : 240), () => { const v = rnd(a, z), p = point(.995, v, 0), q = point(.9, v, 0); return { p, n: p.clone().sub(q).normalize() }; }, 5, .5 * thick, q => q.clone().add(V(rnd(-.7, .7), rnd(-.7, .7), rnd(-.5, .5))), { drop: 0, curl: .3, shade: 1.1 }));
    };
    wing('wing', FORE, [50, 712], 150, [-92, -88], [['fore', 50, 336, 350, 394, [440, 0]], ['foreback', 1518, 340, 364, 390, [1904, 3]]]);
    wing('hind', HIND, [48, 726], 90, [-98, -150], [['hind', 1624, 704, 250, 218, [1908, 0]], ['hind', 1624, 704, 250, 218, [1908, 0]]], s > 0 ? opts.drapeR ?? 13 : 13);
  }
  /* ---------- what there is of it under the paper: only seen when it has got out ---------- */
  for (let i = 0; i < 5; i++) { const y = 742 + i * 34, r = 46 - i * 7.5; bone(`worm${i}`, i ? `worm${i - 1}` : 'lantern', at(C, y - 17, 0)); add('worm', ball(at(C, y, 0), [r, r * .82, r], { nu: 40, nv: 26, tile: 90, shade: (u, v, p) => mix(.6, 1.05, step(-1, .6, (p.y - (sheet.cy - y)) / r)) })); }
  kit.bones.worm0.visible = false;
  opts.dress?.({ ...kit, C, skinAt, plain });
  return finish();
}
export const flex = [['lantern', 'z', .05, 1.1], ['head', 'y', .35, .9], ['head', 'z', .12, 1.3], ['wingL', 'y', .45, 6], ['wingR', 'y', -.45, 6], ['hindL', 'y', .2, 6, -.2], ['hindR', 'y', -.2, 6, .2], ['feelerL', 'z', .12, 2.3], ['feelerR', 'z', -.12, 2.3], ['tassel', 'z', .12, 1.7], ['skirt', 'z', .1, 1.7], ['browL', 'z', .12, 2], ['browR', 'z', -.12, 2], ['armL', 'z', -.12, 1.8], ['armR', 'z', .12, 1.8], ['thighOutL', 'z', .2, 3], ['thighOutR', 'z', -.2, 3], ['thighInL', 'z', .12, 3.3], ['thighInR', 'z', -.12, 3.3], ['shinOutL', 'z', .2, 3.4], ['shinOutR', 'z', -.2, 3.4]];
