// You, just hatched: a needle-felted silkworm. Also the body every later stage is made from: biter.js, spinner.js and amber.js
// give worm() their own measures and get the same bones back, so one animation drives all four.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { UNIT, V, PI, sin, cos, abs, max, min, exp, sqrt, step, mix, clamp, table, noise, rnd, reseed, solid, tube, turned, ball, spots, rim, cut, puppet, setDetail } from './workshop.js';

export const sheet = { file: 'silkworm-1-hatchling', cx: 443, cy: 810, three: 1177, turn: 30, back: 1916, strips: [835, 1555], sets: ['silkworm'] };

/* ---------- measures, in pixels of the sheet ---------- */
/** The first stage, and with a few additions the second and the fourth. */
export const SHAPE = {
  name: 'silkworm', cx: 443, cy: 810, seed: 23, head: [311, 1],
  // the seams between the rings, neck to tail: height, depth, tilt in degrees, radius, and how much further it dips in front than behind
  seams: [[665, -36, 15, 170], [777, -27, 9, 172], [886, -36, 5.5, 180], [983, -42, 5.5, 174], [1071, -56, 10, 159], [1157, -98, 21, 136], [1224, -165, 31, 104], [1241, -256, 49, 90], [1257, -322, 66, 64]],
  feet: [[91, 840], [88, 942], [77, 1040], [62, 1136]], foot: 31, off: -4,
  tail: [[1238, -352], [1212, -424], [1188, -474], [1165, -508]],
  arm: { shoulder: [172, 742, 6], elbow: [230, 798, 4], wrist: [290, 855, 6], r: [44, 41, 27] },
  hand: { palm: [308, 872, 8], thumb: [[300, 878, 24], [300, 904, 34]], tips: [[343, 915, 24], [351, 917, 7], [351, 912, -11]] },
  feeler: { root: [163, 480, 80], joint: [258, 531, 104], tip: [336, 615, 102], r: [37, 33, 27, 21] },
};
const HEAD = table([[311, .5], [313, 32], [320, 66], [330, 93], [340, 111], [350, 126], [375, 154], [400, 173], [430, 189], [460, 200], [500, 208], [540, 209], [580, 204], [610, 193], [635, 177], [660, 151], [680, 118], [692, 82], [699, 46], [702, .5]]);

/* ---------- what it is made of ---------- */
/** A picture of the silkworm's own, from textures/art/. */
export const art = async (n, repeat) => { if (typeof document === 'undefined') return null; const t = await new THREE.TextureLoader().loadAsync(new URL(`./textures/art/silkworm-${n}.avif`, import.meta.url).href); t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
/** Adds to what a material does when it is compiled. `key` keeps its program apart from the others. */
export const also = (m, key, fn) => { const was = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { was.call(m, s, r); fn(s); }; m.customProgramCacheKey = () => k.call(m) + key; return m; };
/** Single hairs, lit as the felt they grow from. */
export const down = color => also(new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide, vertexColors: true, name: 'down' }), 'down', s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); });
export const horn = o => new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: .24, specularIntensity: .22, specularColor: '#ffd9b0', name: 'horn', ...o });
/** Black glass that always holds a window: the light in the eyes is painted on, so they stay alive in a dark room. */
export const bead = also(new THREE.MeshPhysicalMaterial({ color: '#040404', roughness: .1, specularIntensity: .03, name: 'bead' }), 'bead', s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `
  { vec2 n=normalize(vNormal).xy,p=mat2(.97,.24,-.24,.97)*(n-vec2(-.2,.37)); float l=length(n);
    float win=smoothstep(.3,.18,abs(p.x))*smoothstep(.24,.13,abs(p.y))*(.12+.55*smoothstep(.3,-.25,p.x-p.y*.6)),spot=exp(-dot(p+vec2(.03,-.02),p+vec2(.03,-.02))/.006);
    float arc=exp(-pow((l-.9)/.03,2.))*smoothstep(.9,.99,dot(n/max(l,.01),vec2(.95,.31))),low=.03*smoothstep(.45,1.,dot(n,vec2(.35,-.93)))+.035*smoothstep(.84,.95,l);
    totalEmissiveRadiance+=vec3(.93,.97,1.)*(win*.75+spot*.6+arc*.6+low); }
  #include <lights_physical_fragment>`); });
/** The painted felt with its needle marks and dark hairs taken out, combed into swirls and warmed to the sheet. */
const [FELT, NAP] = await Promise.all([art('felt-c', true), art('felt-n', true)]); if (FELT) FELT.colorSpace = THREE.SRGBColorSpace;
/** Dresses a surface in that felt. `pink` colors the cheeks. */
const felted = (m, pink) => { m.map = FELT; m.normalMap = NAP; m.roughnessMap = m.aoMap = m.metalnessMap = null; m.metalness = 0; return also(m, `felted${!!pink}`, s => { if (!pink) return; s.uniforms.wC.value = FELT; s.uniforms.wN.value = NAP;
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb*=mix(vec3(1.),vec3(1.02,.5,.44),smoothstep(.02,.4,vWear));'); }); };
/** How far to either side there is a wall: soft as it is, it is squeezed flat against that and never goes through it. Nowhere, unless the game says so. */
export const wall = { value: 1e6 };
const walled = s => { s.uniforms.uWall = wall; if (s.vertexShader.includes('uWall')) return; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWall;').replace('#include <project_vertex>', '#include <project_vertex>\n{ float give=uWall*.022,past=abs(mvPosition.x)-uWall+give; if(past>0.) { mvPosition.x=sign(mvPosition.x)*(uWall-give+give*tanh(past/give)); gl_Position=projectionMatrix*mvPosition; } }'); };
also(bead, 'walled', walled);
/** What the game does to all of its wool at once: `uTint` colors what the light makes of it, and `uShine` is light of its own. Both are in `body.userData.mood`. */
export const moody = m => {
  const u = { uTint: { value: new THREE.Color(1, 1, 1) }, uShine: { value: new THREE.Color(0, 0, 0) } };
  for (const k of ['head', 'body', 'firm', 'tail', 'seam', 'down']) also(m[k], 'moody', s => { Object.assign(s.uniforms, u); walled(s); if (s.fragmentShader.includes('uTint')) return;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint,uShine;').replace('#include <opaque_fragment>', 'outgoingLight=outgoingLight*uTint+uShine*max(diffuseColor.rgb,vec3(.2));\n  // pale wool under a full moon would burn out, and take the face with it\n  { float most=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); outgoingLight/=1.+max(0.,most-.58)*.65; }\n#include <opaque_fragment>'); });
  m.body.userData.mood = u; return m;
};
/** The skin it leaves behind: the same felt gone thin as paper, slit down the front as far as `userData.slit.value` says, 0 to 1. */
export const slough = () => { const slit = { value: 0 }, m = also(new THREE.MeshStandardMaterial({ map: FELT, normalMap: NAP, color: '#b9b2ab', roughness: .8, side: THREE.DoubleSide, vertexColors: true, transparent: true, opacity: .8, name: 'slough' }), 'slough', s => {
  s.uniforms.uSlit = slit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;varying float vOutward;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=position;vOutward=normal.z;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;varying float vOutward;uniform float uSlit;').replace('#include <map_fragment>', '#include <map_fragment>\n  { float w=uSlit*(.62+.1*sin(vAt.y*9.)+.06*sin(vAt.y*23.))*smoothstep(-4.2,-1.,vAt.y); if(vOutward>0.&&abs(vAt.x)<w) discard; diffuseColor.rgb*=mix(.55,1.,smoothstep(w,w+.12,abs(vAt.x))); }'); }); m.userData.slit = slit; return m; };
const wool = { color: new THREE.Color().setRGB(.91, .8, .63), roughness: 1, sheen: .3, sheenRoughness: .6, sheenColor: '#fff0dc', glow: .05 };
export const surfacesFor = ({ make, eyes }) => moody({
  ...eyes, head: felted(make('silkworm.felt', { worn: 'silkworm.blush', ...wool, bump: .55 }), true), body: felted(make('silkworm.felt', { ...wool, bump: .6 })), firm: felted(make('silkworm.felt', { ...wool, bump: .5 })),
  tail: make('silkworm.polished', { ...wool, color: new THREE.Color().setRGB(1.1, .88, .62), bump: .6 }), seam: make('silkworm.thread', { strand: true, bump: .5, vary: .5, color: new THREE.Color().setRGB(1.12, 1.04, 1) }), down: down('#e8cda8'), horn: horn(), ring: make('silkworm.thread', { strand: true, vary: .5, color: '#6b4330', bump: .5 }), jet: bead,
});


/* ---------- tools ---------- */
/** Colors a part by hand: f gives [r, g, b] at a point. */
export const dye = (g, f) => { const c = g.attributes.color, P = g.attributes.position, p = V(0, 0, 0); for (let i = 0; i < c.count; i++) c.setXYZ(i, ...f(p.fromBufferAttribute(P, i), i)); return g; };
/** Loose hairs as flat ribbons, two triangles a joint less one: short down to soften the edge, and some long strays. */
export function wisps(n, at, len, o = {}) {
  n = Math.round(n * min(1, cut(100, 1) / 60)); const S = o.joints ?? 4, pos = [], nor = [], uv = [], col = [], we = [], idx = [];
  for (let i = 0; i < n; i++) {
    const { p, n: d } = at(), t = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(d).normalize(), side = t.clone().cross(d), l = len * rnd(.45, 1), up = (o.up ?? .5) * rnd(.4, 1.3), curl = rnd(-1, 1) * (o.curl ?? .5), turn = rnd(0, PI), w = (o.w ?? .55) * rnd(.7, 1.2), c = rnd(.86, 1.08) * (o.light ?? 1), b0 = pos.length / 3;
    if (o.skip?.(p)) continue;
    const wide = side.clone().multiplyScalar(cos(turn)).addScaledVector(d, sin(turn));
    for (let j = 0; j <= S; j++) {
      const s = j / S, q = p.clone().addScaledVector(d, l * up * sin(s * 2.2) - .6).addScaledVector(t, l * s * .8).addScaledVector(side, l * curl * s * s);
      for (const e of j === S ? [0] : [-1, 1]) { const r = q.clone().addScaledVector(wide, e * w * (1 - s * .6)); pos.push(r.x, r.y, r.z); nor.push(d.x, d.y, d.z); uv.push(0, s); col.push(c, c, c); we.push(0); }
      if (j < S) { const k = b0 + j * 2; j < S - 1 ? idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) : idx.push(k, k + 1, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k);
  g.setAttribute('position', F(pos, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('color', F(col, 3)); g.setAttribute('_wear', F(we, 1)); g.setAttribute('normal', F(nor, 3)); g.setIndex(idx); return g;
}

/* ---------- the body ---------- */
/** Builds a silkworm. o: SHAPE with changes, and `jaws`, `holes`, `sides` (a seam down each flank), `fluff` (0 to 1), `lumps`, `bind` (surfaces that need to know where on the sheet they are). */
export function worm(o, mats, detail = 1, supple = false) {
  setDetail(detail); reseed(o.seed);
  const { root, at, bone, add, finish, bones } = puppet(o.name, o.cx, o.cy, mats), C = o.cx, fluff = (o.fluff ?? 1) * (supple ? .45 : 1), lumps = o.lumps ?? 1;
  const lump = (p, k = 2.2) => lumps * k * (noise(p.x * .022, p.y * .022, p.z * .022) + .45 * noise(p.x * .06, p.y * .06, p.z * .06));
  const hair = (gs, short, long, skip) => { if (!fluff) return; const s = spots(...[gs].flat()); if (supple) return void (short && add('down', wisps(short * fluff, s, 9, { up: .6, curl: .8, w: .7, joints: 2, skip })));      // from across the shaft, a stray hair is only a jagged edge
    if (short) add('down', wisps(short * 1.35 * fluff, s, o.nap ?? 10, { up: .6, curl: .8, w: .55, joints: 2, skip }), wisps(short * .5 * fluff, s, 25, { up: .2, curl: 1.4, w: .42, light: 1.1, joints: 3, skip })); if (long) add('down', wisps(long * fluff, s, 32, { up: .75, curl: 1.1, w: .5, skip })); };
  const stitch = (p, n, along, w, r = 1.9) => { const b = p.clone().addScaledVector(n, -2); return tube([b.clone().addScaledVector(along, -w), p.clone().addScaledVector(n, 2.4), b.clone().addScaledVector(along, w)], r, { seg: 8, sides: 6, tile: 14 }); };

  const feet = {};
  /* stuffed rings, each from one seam to the next, their ends tucked into their neighbours */
  const S = o.seams.map(([y, z, t, R, dip = 0]) => ({ c: at(C + (o.off ?? 0) * .6, y, z), t: t * PI / 180, R, dip }));
  const ring = i => {
    const a = S[i], b = S[i + 1], last = i === S.length - 2;
    return (h, q, out = 0) => {      // h runs from -1 at the upper seam to 1 at the lower
      const w = (h + 1) / 2, t = mix(a.t, b.t, w), end = last && h > 0, e = end ? 1.3 : 1.2, k = max(0, 1 - min(1, abs(h) / e) ** (end ? 2.2 : 2.6)) ** (end ? .5 : .085) * (end ? 1 : 1 - .03 * h * h), R = max(8, mix(a.R, b.R, clamp(w, -.05, 1.05)));
      const f = V(0, -sin(t), cos(t)), n = V(sin(q), 0, 0).addScaledVector(f, cos(q)); const p = a.c.clone().lerp(b.c, w).addScaledVector(n, R * k + out); p.y -= mix(a.dip, b.dip, w) * R * k * cos(q) ** 2; return { p, n, e };
    };
  };
  for (let i = 0; i < S.length - 1; i++) {
    const at0 = ring(i), last = i === S.length - 2; bone(`ring${i}`, i ? `ring${i - 1}` : 'root', S[i].c);
    const H = v => { const h = -cos(v * PI); return h * (last && h > 0 ? 1.3 : 1.2); };
    const g = solid(100, 40, (v, q) => { const { p, n } = at0(H(v), q); return p.addScaledVector(n, lump(p) * step(0, .12, min(v, 1 - v)) - 4 * exp(-((abs(q - PI) / .045) ** 2)) - (o.sides ? 2.5 * exp(-((abs(min(q, 2 * PI - q) - 1.24) / .03) ** 2)) : 0)); }, { tile: o.tile ?? 420 });
    const nu = cut(100, 10) + 1, nv = cut(40, 6), deep = o.crease ?? [.66, .52, .42]; { const c = g.attributes.color; for (let k = 0; k < c.count; k++) { const h = abs(H((k / nu | 0) / nv)), s = last && H((k / nu | 0) / nv) > 0 ? 1 : step(1.08, .8, h); const d = i > 4 ? mix(s, 1, .45) : s; c.setXYZ(k, mix(deep[0], 1, d), mix(deep[1], 1, d), mix(deep[2], 1, d)); g.attributes._wear.setX(k, .36 * (1 - s)); } }
    add('body', g); hair(g, 1250, 36);
    if (!last) add('seam', rim(q => { const { p, n } = at0(1.02, q); return p.addScaledVector(n, 1 + noise(q * 3, i)); }, 1.7, { sides: 6, tile: 14, shade: () => .72 }));
    if (i < S.length - 2) for (let h = -.72; h < .8; h += .36) { const { p, n } = at0(h, PI, 0); add('seam', stitch(p, n, V(1, .12 * rnd(-1, 1), 0).normalize(), 12, 2.2)); }
    if (o.sides) for (const s of [-1, 1]) for (let h = -.7; h < .8; h += .35) { const { p, n } = at0(h, s * 1.24, -2); add('seam', stitch(p, n, V(0, .35, 1).cross(n).cross(n).normalize(), 5.5, 1.3)); }
    if (i > 0 && i < 5) for (const s of [-1, 1]) {           // two soft feet on each of the four middle rings
      const [x, y] = o.feet[i - 1], want = at(C + (o.off ?? 0) + s * x, y); let best, d = 1e9; for (let h = -.9; h <= .9; h += .05) for (let q = 0; q < 1; q += .02) { const { p, n } = at0(h, s * q), e = Math.hypot(p.x + n.x * o.foot * .66 - want.x, p.y + n.y * o.foot * .66 - want.y); if (e < d) { d = e; best = p.addScaledVector(n, o.foot * .66); best.n = n; } }
      const n = best.n; bone(`foot${i}${s < 0 ? 'L' : 'R'}`, `ring${i}`, best.clone().addScaledVector(n, -o.foot * .6)); feet[`foot${i}${s < 0 ? 'L' : 'R'}`] = n.clone();
      const b = ball(best, o.foot, { nu: 36, nv: 26, tile: 195, bend: p => p.multiplyScalar(1 + .025 * lumps * noise(p.x * .05 + i, p.y * .05, p.z * .05)), shade: (u, v, p) => mix(.55, 1, step(-.75, -.1, p.dot(n) / o.foot)) }); add('firm', b); hair(b, 260, 3); bone(`ring${i}`);
    }
    if (o.holes?.rings.includes(i)) for (const s of [-1, 1]) {      // breathing holes, bound round with brown thread
      const { p, n } = at0(o.holes.h ?? -.1, s * 1.42), r = o.holes.r, a = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), b = n.clone().cross(a), spot = (t, k, out) => p.clone().addScaledVector(n, out).addScaledVector(a, cos(t) * k * 1.2).addScaledVector(b, sin(t) * k).addScaledVector(n, -.6);
      add('dark', solid(16, 8, (v, t) => spot(t, sin(v * PI) * r * .62 + .01, -cos(v * PI) * 2.6 + 1.4)));
      if (o.holes.bound) for (let k = 0; k < 15; k++) { const t = k / 15 * 2 * PI + rnd(-.08, .08); add('ring', tube([spot(t, r * .5, -.5), spot(t, r * .8, 3), spot(t, r * rnd(1.02, 1.2), -1)], 1.25, { seg: 5, sides: 5, shade: () => rnd(.7, 1.3) })); }
      else add('ring', rim(t => spot(t, r * .72, 1), r * .3, { seg: 24, sides: 8 }));
    }
    if (last) { const T = o.tail.map(([y, z]) => at(C, y, z)); bone('tail', `ring${i}`, T[0]); const g = tube(T, t => mix(26, 8, t ** .85), { seg: 40, sides: 24, tile: 160, round: 1, shade: t => mix(.6, 1, step(0, .25, t)) }); add('tail', g); hair(g, 200, 3); }
  }

  /* arms: one soft sleeve, bent at the elbow, and a mitten of three fingers and a thumb */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', A = ([x, y, z]) => at(C + s * x, y, z), { shoulder, elbow, wrist, r } = o.arm, sh = A(shoulder), el = A(elbow), wr = A(wrist);
    const limb = (a, b, r0, r1, dark) => { const g = tube([a, a.clone().lerp(b, .5).add(V(s * 1.5, 2, 0)), b], t => mix(r0, r1, t) * (dark ? mix(.45, 1, step(0, .36, t)) : 1), { seg: 28, sides: 28, tile: 240, round: 1, shade: t => dark ? mix(.9, 1, step(.1, .3, t)) : 1 }); add('firm', g); hair(g, 700, 12); };
    bone(`arm${k}`, 'ring0', sh); limb(sh.clone().lerp(el, -.6), el, r[0], r[1], true);
    bone(`fore${k}`, `arm${k}`, el); limb(el, wr, r[1], r[2]);
    bone(`hand${k}`, `fore${k}`, wr); const { palm, thumb, tips } = o.hand, P = A(palm), h = [ball(P, [25, 25, 21], { nu: 28, nv: 20, tile: 170 }), tube([A(thumb[0]), A(thumb[1])], t => mix(14, 11, t), { seg: 14, sides: 18, tile: 80, round: 1 })];
    for (const t of tips) { const e = A(t), a = P.clone().lerp(e, .3).add(V(0, 0, (t[2] - palm[2]) * .45)); h.push(tube([a, a.clone().lerp(e, .55).add(V(s * 3, 3, 0)), e], u => mix(14.5, 10.5, u), { seg: 18, sides: 18, tile: 90, round: 1 })); }
    for (const g of h) dye(g, () => o.hand.pink ?? [1.02, .93, .87]); add('firm', h); hair(h, 420, 6);
  }

  /* head */
  const [y0, k0] = o.head, L = (x, y, z) => at(C + x * k0, y0 + (y - 311) * k0, z * k0), top = o.cy - y0, back = p => 311 + (top - p.y) / k0;
  bone('head', 'ring0', at(C, y0 + 372 * k0, -14));
  const lift = (y, c) => .05 * max(0, y - 480) * (1 - c) / 2, face = y => .9 + .07 * step(520, 600, y);      // the chin hangs a little lower than the nape, and the face is a little flat
  const cheek = (x, y) => exp(-(((abs(x) - 146) / 48) ** 2 + ((y - 592) / 42) ** 2));
  const eyes = [-1, 1].map(s => { const n = V(s * .42, .02, .9).normalize(), r = HEAD(498), p = V(s * 87, 0, sqrt(r * r - 87 * 87) * .88 - 2); return { s, n, p }; });
  const lip = o.jaws && (x => o.jaws.y + 11 * exp(-((x / 40) ** 4)) - 9 * step(o.jaws.x - 12, o.jaws.x + 14, abs(x)));
  const skull = solid(176, 116, (v, u) => {
    const a = u - .42 * sin(u), y = mix(702, 311, .5 - .5 * cos(v * PI)), r = HEAD(y), q = V(sin(a) * r, 498 - y, cos(a) * r), n = V(sin(a) * r, max(-190, 520 - y) * .9, cos(a) * r).normalize();
    let out = lump(q, 2.6) - 5 * exp(-((abs(a - PI) / .032) ** 2)) + (q.z > 0 ? 5 * exp(-((q.x / 60) ** 2 + ((y - 585) / 42) ** 2)) : 0);
    if (q.z > 0) for (const e of eyes) { const d = V((q.x - e.p.x) / .93, q.y / 1.04, 0).length(); out += 4.5 * exp(-(((d - 63) / 10) ** 2)) - 34 * step(51, 38, d) - 4 * exp(-(((d - 51) / 5) ** 2)); }
    if (lip && q.z > 0) { const w = o.jaws.x + 14, x = q.x, d = y - lip(x), m = step(w, w - 12, abs(x)); out += m * (mix(5, 10, step(o.jaws.x - 34, o.jaws.x - 14, abs(x))) * exp(-(((d + 11) / 9) ** 2)) - 9 * exp(-((d / 4.5) ** 2))); }
    q.addScaledVector(n, out); q.y += lift(y, cos(a)); if (q.z > 0) q.z *= face(y); return at(C, y0 + 187 * k0).add(q.multiplyScalar(k0));
  }, { tile: (o.tile ?? 420) * k0, wear: (u, v, p) => p.z > 0 ? cheek((p.x) / k0, back(p)) * (o.blush ?? .36) : 0, shade: (u, v, p) => {
    const y = back(p), x = p.x / k0; let s = mix(.5, 1, step(701, 660, y)); if (p.z > 0) { for (const e of eyes) { const d = V((x - e.p.x) / .93, (498 - y) / 1.04, 0).length(); s *= mix(o.socket ?? .35, 1, step(48, 58, d)); } if (lip) { const w = o.jaws.x + 14; const d = y - lip(x), side = step(o.jaws.x - 34, o.jaws.x - 16, abs(x)); s *= 1 - mix(.7, .93, side) * step(w, w - 8, abs(x)) * exp(-(((d - 3 * side) / mix(4, 8, side)) ** 2)); } } return s; } });
  add('head', skull); const inEye = p => p.z > 0 && eyes.some(e => Math.hypot((p.x / k0 - e.p.x) / 50, (498 - back(p)) / 54) < 1.02);
  hair(skull, 7200, 210, inEye);
  for (let y = 330; y < 650; y += 20) { const r = HEAD(y), p = L(0, y, -r); p.y += k0 * lift(y, -1); add('seam', stitch(p, V(0, 0, -1), V(1, .12 * rnd(-1, 1), 0).normalize(), 13 * k0, 2.2)); }
  if (o.sides) for (const s of [-1, 1]) for (let y = 360; y < 600; y += 14) { const r = HEAD(y) + 1, a = s * 2.55; add('seam', stitch(L(sin(a) * r, y, cos(a) * r), V(sin(a), 0, cos(a)), V(cos(a), 0, -sin(a)), 4, 1)); }
  for (const e of eyes) {
    const c = L(e.p.x, 498, e.p.z); bone(e.s < 0 ? 'eyeL' : 'eyeR', 'head', c); const g = ball(V(0, 0, 0), [52 * k0, 54.5 * k0, 38 * k0], { nu: 50, nv: 36 });
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), e.n)).translate(c.x, c.y, c.z); add('jet', g); bone('head');
    if (fluff) { const a = V(1, 0, 0).addScaledVector(e.n, -e.n.x).normalize(), b = e.n.clone().cross(a); add('down', wisps(190 * fluff, () => { const t = rnd(0, 2 * PI), i = a.clone().multiplyScalar(cos(t)).addScaledVector(b, sin(t)); return { p: c.clone().addScaledVector(i, 53 * k0).addScaledVector(e.n, 1), n: e.n.clone().addScaledVector(i, -.55).normalize() }; }, 9, { up: .7, curl: .8, w: .4 })); }
  }

  /* lids, asleep inside the head until they are wanted: a felt cap over each eye and one under it, each with a dark thread along its edge */
  const lids = [];
  for (const e of eyes) {
    const k = e.s < 0 ? 'L' : 'R', c = L(e.p.x, 498, e.p.z), R = 55 * k0, on = (a, th) => V(sin(a) * sin(th), cos(th), cos(a) * sin(th)).multiplyScalar(R);
    bone(`lids${k}`, 'head', c); lids.push([`lids${k}`, e.n]);
    for (const [n, up] of [['lidU', 1], ['lidD', -1]]) {
      const flip = p => V(p.x, p.y * up, p.z); bone(n + k, `lids${k}`, c);
      const cap = solid(44, 20, (v, a) => flip(on(a, v * PI / 2)), { tile: 200 }).translate(c.x, c.y, c.z); dye(cap, () => [.9, .84, .78]); add('head', cap);
      add('dark', tube(Array.from({ length: 9 }, (_, i) => flip(on((i / 4 - 1) * 1.35, PI / 2)).add(V(0, 0, 1.5))), t => 11.5 * k0 * (.4 + .6 * sin(t * PI)), { seg: 28, sides: 12 }).translate(c.x, c.y, c.z));
    }
  }
  bone('head');

  /* mouth: every stage has the bones, some have jaws to hang on them */
  bone('mouth', 'head', L(0, 632, 175));
  for (const s of [-1, 1]) {
    const J = o.jaws, X = J?.x ?? 54, Y = J?.y ?? 622, b = L(s * X, Y - 9, sqrt(max(1, HEAD(Y - 6) ** 2 - X * X)) - 20); bone(s < 0 ? 'jawL' : 'jawR', 'mouth', b);
    if (J) { const g = tube([b, ...J.curve.map(([x, y, z]) => L(s * x, y, z))], turned(J.r.map(([t, r]) => [t, r * k0])), { seg: 40, sides: 24, tile: 60, round: 1 }), P = g.attributes.position, sides = cut(24, 5) + 1, rows = P.count / sides; dye(g, (p, i) => J.color(clamp(((i / sides | 0) - 6) / (rows - 13)), noise(p.x * .3, p.y * .05, p.z * .3))); add('horn', g); }
  }

  /* the two long feelers, jointed once */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', F = o.feeler, A = ([x, y, z]) => at(C + s * x, y, z), a = A(F.root), b = A(F.joint), c = A(F.tip), [r0, r1, r2, r3] = F.r, m = V(s * 4, 6, 0);
    bone(`feeler${k}`, 'head', a); const one = tube([a.clone().lerp(b, -.22), a.clone().lerp(b, .5).add(m), b], turned([[0, r0 * .6], [.16, r0 * .86], [.36, r0], [.75, r1], [.94, r1 * .9], [1, r1 * .72]]), { seg: 40, sides: 32, tile: 230, shade: t => mix(.66, 1, step(.1, .3, t)) * mix(1, .6, step(.95, 1, t)) }); add('firm', one); hair(one, 700, 12);
    bone(`tip${k}`, `feeler${k}`, b); const two = tube([b.clone().lerp(a, .03), b.clone().lerp(c, .5).add(m), c], turned([[0, r2 * .8], [.08, r2], [.6, mix(r2, r3, .5)], [1, r3]]), { seg: 40, sides: 32, tile: 200, round: 1, shade: t => mix(.6, 1, step(0, .08, t)) }); add('firm', two); hair(two, 560, 10);
  }
  finish();
  for (const [k, n] of lids) { bones[k].quaternion.setFromUnitVectors(V(0, 0, 1), n); bones[k].scale.set(.98, 1.03, .78); bones[k.replace('lids', 'lidU')].rotation.x = -1.3; bones[k.replace('lids', 'lidD')].rotation.x = 1.3; }
  root.updateMatrixWorld(true); root.userData.skinOf = mats.body; const p = V(0, 0, 0);
  root.traverse(m => {
    if (!m.isMesh) return; const mat = m.name.split('.')[1]; if (mat === 'down' || mat === 'seam') m.castShadow = false;
    // the belly is turned from the lamp and shaded by the head, and felt goes warm where it goes dark
    if (['body', 'firm', 'tail', 'down', 'head'].includes(mat)) { const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, c = m.geometry.attributes.color; for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).multiplyScalar(UNIT); const y = (top - p.y) / k0, k = (o.dim ?? .47) * step(-.5, .8, N.getZ(i)) * step(250, 420, y) * mix(.5, 1, step(390, 1000, y)), s = 1 - k; c.setXYZ(i, c.getX(i) * s ** .88, c.getY(i) * s, c.getZ(i) * s ** 1.1); } }
    if (o.bind?.includes(mat)) { const P = m.geometry.attributes.position, B = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) p.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).multiplyScalar(UNIT).toArray(B, i * 3); m.geometry.setAttribute('_bind', new THREE.BufferAttribute(B, 3)); }
  });
  const of = p => p.clone().divideScalar(UNIT);
  root.userData.measure = { seams: S.map(s => ({ at: of(s.c), r: s.R / UNIT })), head: { at: of(L(0, 498, 0)), r: 209 * k0 / UNIT }, feet, foot: o.foot / UNIT };
  if (supple) soften(root, root.userData.measure.seams);
  return root;
}
/** Which way up it is at each seam: x across, y toward the head, z out of the stomach. */
const frames = seams => seams.map((s, i) => {
  const a = seams[max(0, i - 1)].at, b = seams[min(seams.length - 1, i + 1)].at, y = a.clone().sub(b).setX(0).normalize(), x = V(1, 0, 0);
  return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(s.at);
});
/**
 * For the game: the rings become one soft skin over nine joints, `userData.nodes`, one at each seam, so that it can curl
 * without coming apart. Whatever is on a ring goes with the two seams it is between. The ring joints stay, but move nothing.
 */
function soften(root, seams) {
  const bind = frames(seams), nodes = bind.map((m, i) => { const b = new THREE.Bone(); b.name = `node${i}`; b.matrixAutoUpdate = false; b.matrix.copy(m); root.add(b); return b; }), heaps = new Map(), old = [];
  root.traverse(m => { if (m.isMesh && /^ring\d/.test(m.name)) old.push(m); });
  const p = V(0, 0, 0), d = V(0, 0, 0);
  for (const m of old) {
    const i = +m.name[4], a = seams[i].at, b = seams[i + 1].at, L = d.copy(b).sub(a).lengthSq(), g = m.geometry.applyMatrix4(m.matrixWorld), P = g.attributes.position, at = new Uint16Array(P.count * 4), w = new Float32Array(P.count * 4);
    for (let k = 0; k < P.count; k++) { const t = clamp(p.fromBufferAttribute(P, k).sub(a).dot(d) / L); at[k * 4] = i; at[k * 4 + 1] = i + 1; w[k * 4] = 1 - t; w[k * 4 + 1] = t; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(at, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
    if (!heaps.has(m.material)) heaps.set(m.material, []); heaps.get(m.material).push(g); m.removeFromParent();
  }
  const skeleton = new THREE.Skeleton(nodes, bind.map(m => m.clone().invert()));
  for (const [mat, gs] of heaps) {
    const m = new THREE.SkinnedMesh(mergeGeometries(gs), mat); m.name = `skin.${mat.name}`; m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !['down', 'silkworm.thread'].includes(mat.name); root.add(m);
    if (mat === root.userData.skinOf) root.userData.skin = m;
  }
  Object.assign(root.userData, { nodes, bind });
}
/** For shaders that look below the surface: where on the sheet a point is (`vBind`), the way to the eye (`vRay`) and the way out (`vOut`), all in the bone's own space. */
export const beneath = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _bind;varying vec3 vBind,vRay,vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind=_bind;vOut=normal;\n#ifdef USE_SKINNING\n  mat4 carried=bindMatrixInverse*(skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW)*bindMatrix;\n  vRay=normalize((inverse(modelViewMatrix*carried)*vec4(0.,0.,1.,0.)).xyz);\n#else\n  vRay=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position;\n#endif\n'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind,vRay,vOut;'); };

/** `who` 'supple' is the one the game moves; the bench has the jointed rings. */
export const build = (mats, detail = 1, who) => worm(SHAPE, mats, detail, who === 'supple');
export const flex = [['head', 'y', .3, .9], ['head', 'z', .08, 1.4], ['ring1', 'z', .06, 1.8], ['ring2', 'z', .08, 1.8], ['ring3', 'x', .12, 1.6], ['ring4', 'x', .14, 1.6], ['ring5', 'x', .14, 1.6], ['ring6', 'x', .12, 1.6], ['tail', 'x', .25, 3], ['armL', 'z', .35, 2], ['armR', 'z', -.35, 2], ['foreL', 'z', .3, 2.4], ['foreR', 'z', -.3, 2.4], ['feelerL', 'z', .2, 1.7], ['feelerR', 'z', .2, 2.1], ['tipL', 'z', .25, 2.3], ['tipR', 'z', -.25, 2.7]];
