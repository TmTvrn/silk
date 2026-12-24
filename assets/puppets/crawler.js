// The thorn crawler: hammered black plates over a woodlouse's body, thorns dipped in hot wax. The glow in the thorns is the warning.
// Its nose points to image right and the ground is at 0; the sheet looks down on it a little. It walks, or curls up into a ball of thorns.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { calm } from './spiderling.js';
import { V, PI, UNIT, sin, cos, abs, max, min, exp, sqrt, step, mix, clamp, table, noise, rnd, reseed, solid, shell, tube as pipe, turned, ball, rim, puppet, setDetail } from './workshop.js';

/** Whether tubes are left open at the ends: more than half of a thin one is the turning in of its ends, and in a crowd nobody can see them. */
let open = false;
const tube = (pts, r, o = {}) => pipe(pts, r, open && !o.round && o.cap === undefined ? { ...o, cap: false } : o);

export const sheet = { file: 'thorn-crawler', sets: ['minions', 'helpers', 'silkworm'], cells: [{ x: 449, y: 1040, deg: -32, state: 'walking@sheet', box: [0, 0, 890, 1568] }, { x: 1262, y: 1050, deg: -130, state: 'walking@sheet', box: [890, 0, 1590, 1568] }, { x: 1950, y: 1060, deg: -17, state: 'rolled', box: [1590, 0, 2353, 1568] }] };
export const surfacesFor = ({ make, eyes }) => {
  const part = (m, k) => { m.metalness = k; return m; }, skinny = { specularIntensity: .45 };
  // the wax has dark streaks in it, so the tips are lit from inside, whatever the map says there
  const lit = m => { const own = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = s => { own(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance+=mix(vec3(.2,.006,.001),vec3(.5,.135,.036),smoothstep(1.7,3.4,vColor.g))*smoothstep(1.,1.7,vColor.g);\n#include <lights_physical_fragment>'); }; m.customProgramCacheKey = () => key + 'tip'; return m; };
  return {
    ...eyes, plate: calm(part(make('minions.armourWorn', { bump: .7, roughness: 1.05, color: '#ffffff', specularIntensity: .8 }), .6), .2, .75), belly: calm(part(make('minions.armour', { bump: .5, roughness: 1.3, color: '#8f7c6c' }), .6), .1, .8), rivet: part(make('minions.armourWorn', { roughness: .9, bump: .4, color: '#ffffff' }), .6),
    limb: calm(part(make('helpers.lacquer', { worn: 'helpers.copper', bump: .5, roughness: 1.6, ...skinny }), 0), .12, .85), claw: make('helpers.copper', { roughness: 1.1, color: '#94908a' }),
    thorn: calm(lit(make('minions.ember', { worn: 'minions.thorn', bump: .5, roughness: 1.5, specularIntensity: .4, glow: .7 })), .25, .7), hair: make('silkworm.thread', { bump: 0, vary: 0, color: '#fff4ea', glow: .12 }),
    ember: new THREE.MeshPhysicalMaterial({ color: '#7a1604', emissive: '#ffffff', emissiveIntensity: 1, roughness: .1, clearcoat: 1, clearcoatRoughness: .05, vertexColors: true, onBeforeCompile(s) { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'float hot=pow(abs(dot(normalize(vViewPosition),normal)),3.);totalEmissiveRadiance=mix(vec3(.5,.008,.002),vec3(1.1,.12,.014),hot);'); } }),
  };
};

/* ---------- the body, nose to tail: how far along, height of the back, half-width, height of the plates' lower edge ---------- */
const FORM = table([[-352, 158, 30, 112], [-330, 190, 58, 112], [-300, 232, 82, 118], [-240, 298, 116, 134], [-164, 344, 142, 150], [-80, 362, 151, 158], [10, 372, 153, 163], [100, 366, 149, 166], [180, 352, 138, 168], [250, 312, 122, 172], [300, 272, 104, 180], [330, 240, 88, 190]]);
/** Seven plates: rear edge, front edge (tucked under the one before). */
const PLATES = [[172, 292], [66, 214], [-28, 112], [-122, 14], [-210, -78], [-284, -166], [-350, -240]];
const THORNS = [[252, 40, 128, 15, [59, 104, 36]], [137, 40, 168, 17.5, [23, 150, 62]], [4, 38, 186, 18.5, [-46, 158, 84]], [-98, 36, 182, 18.5, [-92, 146, 82]], [-190, 38, 172, 17, [-127, 112, 56]], [-262, 42, 150, 15.5, [-150, 72, 36]], [-322, 44, 128, 14, [-140, 70, 40]]];
const BALL = 222, DEEP = 172, TURN = 2 * PI / 7, HOLE = .17;
/** A leaf of the ball is widest over the top. */
const LEAF = u => max(112, 1.22 * BALL * sin(mix(HOLE, PI - HOLE, u)));
/** On the ball with its middle at 0: u over the top from one hole to the other, x px along the rim; n gets the way out. */
function ballAt(u, x, n) { const w = mix(HOLE, PI - HOLE, u), r = BALL * sin(w), k = 1 / max(r, 120), a = x * k; n.set(sin(a) * sin(w), cos(a) * sin(w), -cos(w) * 1.25).normalize(); return V(sin(a) / k, r - (1 - cos(a)) / k, -cos(w) * DEEP); }
const LIFT = v => mix(-13, 17, v ** .7);
const LOW = 1.86;                     // how far round a plate reaches, in radians from the top

export function build(mats, detail = 1) {
  setDetail(detail); open = detail < .25; reseed(91); const plain = detail < .25;      // one of several: fewer hairs, each a little stouter
  const { root, bone, add, finish } = puppet('crawler', 0, 0, mats), pose = {};
  /** On the back, out at angle a from the top. */
  const back = (x, a, out = 0) => { const [T, W, L] = FORM(clamp(x, -352, 330)), c = L + (T - L) * .3, k = abs(a) > PI / 2 ? c - L : T - c, dip = abs(a) > PI / 2 ? min(1, -cos(a) / -cos(LOW)) : 0; return V(x, abs(a) > PI / 2 ? c - k * dip : c + k * cos(a), sin(a) * W).add(V(0, max(0, cos(a)), sin(a)).normalize().multiplyScalar(out)); };
  // hammered: every blow leaves a flat, and flats meet in ridges, so a point goes out only as far as the nearest flat lets it
  const hammered = (f, across, along) => {
    const e = .004, way = (u, v) => { const a = clamp(u, e, 1 - e), b = clamp(v, e, 1 - e); return f(a, b + e).sub(f(a, b - e)).cross(f(a + e, b).sub(f(a - e, b))).normalize(); }, flats = [];
    for (let i = 0; i < across; i++) for (let j = 0; j < along; j++) { const u = clamp((i + .5 + rnd(-.36, .36) + (j % 2) * .3) / across), v = clamp((j + .5 + rnd(-.36, .36)) / along), c = f(u, v), n = way(u, v); flats.push({ c: c.addScaledVector(n, rnd(-3.4, .6)), n: n.add(V(rnd(-.16, .16), rnd(-.1, .1), rnd(-.1, .1))).normalize(), s: rnd(.72, 1.3) }); }
    // how far to the nearest flat, how far on to the next one, and how rubbed the nearest is
    const hit = (p, n) => { let d = 9, e = 9, s = 1; for (const q of flats) { const k = n.dot(q.n); if (k <= .5) continue; const h = ((q.c.x - p.x) * q.n.x + (q.c.y - p.y) * q.n.y + (q.c.z - p.z) * q.n.z) / k; if (h < d) { e = d; d = h; s = q.s; } else if (h < e) e = h; } return [d, e - d, s]; };
    const at = (u, v) => { const p = f(u, v), n = way(u, v), rim = min((1 - v) * 9, u * 30, (1 - u) * 30, 1); return p.addScaledVector(n, mix(1, max(-7, hit(p, n)[0]), rim)); };
    at.tone = (u, v) => { const [, gap, s] = hit(f(u, v), way(u, v)); return s * (1 + .5 * exp(-((gap / .5) ** 2))); };
    return at;
  };
  bone('body', 'root', V(0, 160, 0)); const leaves = [], beads = [];
  PLATES.forEach(([x0, x1], i) => {
    const X = (x0 + x1) / 2, low = FORM(X)[2], last = i === 6; bone(`plate${i}`, 'body', V(X, low, 0)); bone(`shell${i}`, `plate${i}`, V(X, low, 0));
    // u from one lower edge over the back to the other, v from the front, tucked under, to the free edge behind, which stands well clear of the next
    const L = x1 - x0, before = i ? PLATES[i - 1][0] : 999, lobe = v => sqrt(max(0, 1 - max(0, 1 - min(v / .3, (1 - v) / .26)) ** 2)), spot = hammered((u, v) => {
      const a = (u * 2 - 1) * LOW * (1 - .13 * (1 - lobe(v)) * step(.55, 1, abs(u * 2 - 1))), x = mix(x1, x0, v); return back(x, a, LIFT(v)); }, 7, 2.6);
    // the same plate as a blade of the shutter: its free edge runs in to a point beside the hole, and the slanting end goes under the next
    const leaf = hammered((u, v) => { const n = V(0, 0, 0), w = clamp(v * 1.02), h = mix(.13, -.03, step(-.2, .85, v)) + .1 * step(.86, 1, v) ** 2, q = ballAt(mix(h, 1 - h, u), (.5 - w) * LEAF(u), n); return q.addScaledVector(n, mix(-13, 15, v ** .8)); }, 6, 2);
    const edge = (u, v) => min((1 - v) * L, u * 430, (1 - u) * 430);
    leaves.push(shell(110, 44, leaf, 9, { lip: .03 }));
    const [face1, face2] = shell(110, 44, spot, 9, { tile: 420, lip: .03, inside: .3, shade: (u, v, p) => 1.55 * spot.tone(u, v) * mix(.8, 1.1, .5 + .5 * noise(p.x * .02, p.y * .02, p.z * .02 + i)) * mix(.05, 1, step(-4, 24, before - p.x)) * mix(1, 1.5, exp(-((edge(u, v) / 9) ** 2))) });
    for (const g of [face1, face2]) { const c = g.attributes.color, P = g.attributes.position; for (let k = 0; k < c.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), rust = clamp(.95 * step(low + 50, low - 4, y) * (.6 + .6 * noise(x * .05, y * .05, z * .05)) + .7 * step(.35, .8, noise(x * .045, y * .07, z * .045 + 4))); c.setXYZ(k, c.getX(k) * mix(1, 1.05, rust), c.getY(k) * mix(1, .7, rust), c.getZ(k) * mix(1, .5, rust)); } }
    add('plate', face1, face2);
    // rubbed bright along the free edge
    const bead = f => tube(Array.from({ length: 60 }, (_, k) => { const t = k / 59 * 3; return t < 1 ? f(.006, mix(.45, .97, t)) : t < 2 ? f(mix(.012, .988, t - 1), .992) : f(.994, mix(.97, .45, t - 2)); }), t => (4.4 + 1.1 * noise(t * 40, i)) * step(0, .1, min(t, 1 - t)) + .3, { seg: 170, sides: 9, tile: 90 });
    bone(`edge${i}`, `plate${i}`, V(X, low, 0)); beads.push(bead(leaf)); const worn = bead(spot), wc = worn.attributes.color, wp = worn.attributes.position; for (let k = 0; k < wc.count; k++) { const h = step(-.45, .45, noise(wp.getX(k) * .03, wp.getY(k) * .03, wp.getZ(k) * .03 + i) + .35 * step(low, low + 110, wp.getY(k)) - .2); wc.setXYZ(k, mix(1.1, 2.9, h), mix(.7, 2.65, h), mix(.48, 2.4, h)); } add('rivet', worn);
    for (const s of [-1, 1]) { const q = spot(.5 + s * .425, .8), n = V(0, .1, s).normalize(); bone(`rivet${i}${s < 0 ? 'L' : 'R'}`, `plate${i}`, q); add('rivet', ball(q.addScaledVector(n, 3), [8.5, 8.5, 6.5], { nu: 18, nv: 12, shade: 1.6 })); }
    // its ring of belly
    bone(`belly${i}`, `plate${i}`, V(X, low + 30, 0)); add('belly', solid(44, 16, (v, a) => { const t = v * 2 - 1, x = X - t * (last ? 48 : 60), [T, W, Lo] = FORM(clamp(x, -350, 300)), k = (1 - abs(t) ** 4) ** .5 * .93 + .02; return V(x, Lo + 14 + cos(a) * (a > PI / 2 && a < PI * 1.5 ? 62 : 60) * k, sin(a) * W * .86 * k); }, { tile: 200, shade: (u, v) => mix(.45, 1, step(0, .35, min(v, 1 - v))), wear: (u, v, p) => .55 * step(.2, .7, noise(p.x * .04, p.y * .04, p.z * .04)) }));

    /* thorns, in a collar each, dark at the root and hot at the tip */
    if (THORNS[i]) for (const s of [-1, 1]) {
      const [x, deg, len, r, dir] = THORNS[i], a = deg * PI / 180 * s, t = (PLATES[i][1] - x) / (PLATES[i][1] - PLATES[i][0]), p = back(x, a, LIFT(t) + 1), d = V(dir[0], dir[1], dir[2] * s).normalize(), up = back(x, a, 30).sub(back(x, a, 0)).normalize(); bone(`thorn${i}${s < 0 ? 'L' : 'R'}`, `plate${i}`, p);
      const side = d.clone().setY(0), m = p.clone().addScaledVector(d, len * .5).addScaledVector(side, len * .15).add(V(0, -len * .035, 0)), g = tube([p.clone().addScaledVector(up, -10).addScaledVector(d, -4), p.clone().addScaledVector(d, len * .2).addScaledVector(side, len * .1), m, p.clone().addScaledVector(d, len)], turned([[0, r], [.12, r * 1.02], [.45, r * .84], [.75, r * .5], [.95, r * .17], [1, r * .07]]), { seg: 60, sides: 22, tile: 120 });
      const P = g.attributes.position, c = g.attributes.color, root1 = g.attributes._wear, o = V(); for (let k = 0; k < c.count; k++) { o.fromBufferAttribute(P, k); const t = clamp(o.sub(p).dot(d) / len), w = t + .05 * noise(o.x * .06, o.y * .06, o.z * .06), hot = step(.16, .8, w), tip = step(.55, .97, w); c.setXYZ(k, mix(mix(.8, 1.05, hot), 1.9, tip), mix(mix(.8, 1.4, hot), 3.4, tip), mix(mix(.8, 1.5, hot), 3.4, tip)); root1.setX(k, 1.15 * (1 - hot) ** 1.4); }
      add('thorn', g); const e = V(1, 0, 0).cross(up).normalize(), f = up.clone().cross(e); add('plate', rim(q => p.clone().addScaledVector(up, -1).addScaledVector(e, cos(q) * (r + 4.5)).addScaledVector(f, sin(q) * (r + 4.5)), 5.6, { shade: () => 1.1, tile: 90 }), rim(q => p.clone().addScaledVector(up, -7).addScaledVector(e, cos(q) * (r + 9)).addScaledVector(f, sin(q) * (r + 9)), 7, { shade: () => .85, tile: 90 }));
    }
  });

  /* ---------- six legs: hip, knee, shin and a clawed foot ---------- */
  [[1, [150, 128, 62], [182, 84, 96], [214, 104, 136], [240, 36, 156], [274, 12, 184]], [2, [0, 126, 66], [-2, 84, 96], [-22, 102, 142], [-24, 34, 160], [-34, 10, 196]], [3, [-104, 124, 62], [-128, 88, 92], [-196, 102, 124], [-214, 34, 138], [-268, 12, 158]]].forEach(([on, ...P], i) => { for (const s of [-1, 1]) {
    const id = `${i}${s < 0 ? 'L' : 'R'}`, [hip, turnp, knee, ankle, toe] = P.map(([x, y, z]) => V(x, y, z * s)), way = (a, b) => b.clone().sub(a).normalize();
    // turned like a chair leg: a flare at both ends, rubbed to the copper-brown wood
    const bar = (a, b, r0, r1) => tube([a, b], turned([[0, r0 * .82], [.1, r0], [.22, r0 * .88], [.6, r1 * .84], [.86, r1 * 1.06], [.96, r1 * 1.1], [1, r1 * .9]]), { seg: 34, sides: 22, tile: 150, shade: () => 1, wear: (t, u, p) => .85 * max(exp(-(((t - .97) / .05) ** 2)), exp(-(((t - .06) / .04) ** 2))) + .5 * step(.2, .8, noise(p.x * .06, p.y * .06, p.z * .06)) });
    const knob = (p, r) => ball(p, r, { nu: 20, nv: 14, wear: .28, shade: .8 }), d0 = way(hip, turnp), d1 = way(turnp, knee), d2 = way(knee, ankle);
    bone(`hip${id}`, `plate${on}`, hip); add('belly', ball(hip.clone().add(V(0, 2, 0)), [30, 20, 28], { shade: .7, wear: .3 })); add('limb', bar(hip.clone().addScaledVector(d0, -4), turnp, 21, 18), knob(turnp.clone().addScaledVector(d1, 2), 17)); add('limb', bar(turnp.clone().addScaledVector(d1, 9), knee.clone().addScaledVector(d1, -8), 17, 17.5), knob(knee, 14.5));
    bone(`shin${id}`, `hip${id}`, knee); add('limb', bar(knee.clone().addScaledVector(d2, 9), ankle, 15, 18.5));
    bone(`foot${id}`, `shin${id}`, ankle); const f = way(ankle.clone().setY(0), toe.clone().setY(0)), w = V(-f.z, 0, f.x), end = toe.clone().addScaledVector(f, -6); add('limb', knob(ankle.clone().add(V(0, -5, 0)), 13.5), tube([ankle.clone().add(V(0, -8, 0)), ankle.clone().lerp(end, .55).add(V(0, -2, 0)), end], turned([[0, 13], [.2, 14], [.3, 12], [.5, 13], [.6, 11], [.85, 12], [1, 9]]), { seg: 40, sides: 18, round: .7, tile: 110, wear: (t, u, p) => .4 * step(.1, .7, noise(p.x * .08, p.y * .08, p.z * .08)) }));
    for (const j of [-1, 0, 1]) { const o = end.clone().addScaledVector(w, j * 6).add(V(0, j ? 0 : 3, 0)), dd = f.clone().addScaledVector(w, j * .4).normalize(); add('claw', tube([o, o.clone().addScaledVector(dd, 12).add(V(0, 3, 0)), o.clone().addScaledVector(dd, 24).add(V(0, -7, 0))], t => 4.6 * (1 - t) ** .7 + .5, { seg: 14, sides: 9, shade: t => mix(.7, 1.9, t) })); }
  } });

  /* ---------- head ---------- */
  const hc = V(290, 198, 0), R = 74; bone('head', 'plate0', V(250, 208, 0));
  const face = (yaw, pitch, out = 0) => V(cos(yaw) * cos(pitch), sin(pitch), sin(yaw) * cos(pitch)).multiplyScalar(R + out).add(hc);
  add('plate', solid(70, 50, (v, a) => { const q = sin(v * PI) || 1e-4, d = V(sin(a) * q, -cos(v * PI), cos(a) * q), lip = d.x > 0 ? exp(-(((d.y + .52 - .16 * d.z * d.z) / .06) ** 2)) * step(.2, .5, d.x) : 0; return hc.clone().addScaledVector(d, R * (1 - .07 * lip)  + (d.y < -.5 && d.x > .2 ? 2 : 0)); }, { tile: 260, shade: (u, v, p) => 1.25 * (() => { const y = (p.y - hc.y) / R, z = p.z / R; return (p.x > hc.x + 15 ? 1 - .8 * exp(-(((y + .52 - .16 * z * z) / .06) ** 2)) : 1) * .8; })(), wear: (u, v, p) => .5 * step(.3, .8, noise(p.x * .04, p.y * .04, p.z * .04)) }));
  add('rivet', tube(Array.from({ length: 15 }, (_, i) => { const y = (i / 7 - 1) * .72; return face(y, -.36 - .3 * y * y, 1.5); }), t => 3.4 * sin(PI * mix(.08, .92, t)) ** .5, { seg: 40, sides: 9, tile: 90, shade: (t, u, p) => mix(.35, .75, step(-.3, .4, noise(p.x * .06, p.y * .06, p.z * .06))) }));
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', e = face(s * .9, .02, -4); bone(`eye${k}`, 'head', e); add('ember', ball(e, 16.5, { nu: 30, nv: 20 })); bone('head'); const n = face(s * .9, .02).sub(hc).normalize(), a = V(0, 1, 0).cross(n).normalize(), b = n.clone().cross(a); add('plate', rim(q => face(s * .9, .02, 0).addScaledVector(a, cos(q) * 17).addScaledVector(b, sin(q) * 17), 3, { shade: () => .15, seg: 40 }));
    const j = face(s * .36, -.72, -4); bone(`jaw${k}`, 'head', j); add('claw', tube([j, j.clone().add(V(9, -16, s * 2)), j.clone().add(V(16, -31, s * -5))], turned([[0, 8], [.3, 8], [.4, 6.5], [1, .8]]), { seg: 22, sides: 12, shade: t => mix(.5, 1.7, t) }));
    // feelers: a stalk of horsehair, tied, and a whisk
    const f0 = face(s * .5, .52, -3), f1 = f0.clone().add(V(40, 27, s * 26)), f2 = f1.clone().add(V(40, -20, s * 44)); bone(`feeler${k}`, 'head', f0); add('plate', ball(f0, 8.5, { nu: 16, nv: 12, shade: .2 })); for (let i = 0; i < (plain ? 2 : 9); i++) { const o = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(2.6); add('hair', tube([f0.clone().add(o), f1.clone().addScaledVector(o, .7)], plain ? 3 : 1.35, { seg: 5, sides: 5, shade: () => rnd(.75, 1) })); }
    bone(`whisk${k}`, `feeler${k}`, f1); add('claw', ball(f1, 4.4, { nu: 12, nv: 8, shade: .6 })); for (let i = 0; i < (plain ? 6 : 20); i++) add('hair', tube([f1, f2.clone().add(V(rnd(-10, 10), rnd(-9, 9), rnd(-10, 10)))], t => (plain ? 1.8 : .95) * (1 - .55 * t), { seg: 6, sides: 4, shade: () => rnd(.8, 1.05) }));
  }
  finish();
  PLATES.forEach((_, i) => { for (const [n, m] of [['shell', mergeGeometries(leaves[i])], ['edge', beads[i]]]) { const o = root.userData.bones[`${n}${i}`].children[0], g = o.geometry; m.scale(1 / UNIT, 1 / UNIT, 1 / UNIT); g.morphAttributes.position = [m.attributes.position]; g.morphAttributes.normal = [m.attributes.normal]; o.updateMorphTargets(); } });
  // where each thorn ends, from its own root: that is where it hurts
  root.userData.tips = Object.fromEntries(THORNS.flatMap(([, , len, , dir], i) => [-1, 1].map(s => [`thorn${i}${s < 0 ? 'L' : 'R'}`, V(dir[0], dir[1], dir[2] * s).normalize().multiplyScalar(len / UNIT)])));
  root.userData.flat = Object.fromEntries(Object.entries(root.userData.bones).filter(([n]) => n !== 'root').map(([n, b]) => [n, b.position.clone()])); setState(root, 'walking'); return root;
}

export const states = ['walking', 'rolled'], stateNames = { walking: 'Walking', rolled: 'Rolled up' };
/** How far it has curled up: 0 walks, 1 is a ball. */
export function curl(root, k) {
  const { bones: b, flat } = root.userData, set = (n, p, r = [0, 0, 0], s = 1) => { b[n].position.copy(flat[n]).lerp(p ?? flat[n], k); b[n].rotation.set(...r.map(x => x * k)); b[n].scale.setScalar(mix(1, s, k)); }, n = V(), q = new THREE.Quaternion();
  set('body', V(0, (BALL + 8) / UNIT, 0));
  PLATES.forEach((_, i) => {
    set(`plate${i}`, V(0, 0, 0), [0, 0, (i - 1) * TURN - 1.35]); for (const n of ['shell', 'edge']) { set(n + i, V(0, 0, 0)); b[n + i].children[0].morphTargetInfluences[0] = k; } set(`belly${i}`, V(0, .8, 0), undefined, .5);
    for (const [s, o] of [['L', -1], ['R', 1]]) {
      set(`rivet${i}${s}`, ballAt(o > 0 ? .885 : .115, -30, n).addScaledVector(n, 15).divideScalar(UNIT));
      if (THORNS[i]) { set(`thorn${i}${s}`, ballAt(o > 0 ? .76 : .24, -30, n).addScaledVector(n, 8).divideScalar(UNIT)); const d = THORNS[i][4]; q.setFromUnitVectors(V(d[0], d[1], d[2] * o).normalize(), V(-.5, .85, o * .3).normalize()); b[`thorn${i}${s}`].quaternion.identity().slerp(q, k); if (i === 6) b[`thorn${i}${s}`].scale.setScalar(mix(.5, 1.15, k)); }
    }
  });
  for (let i = 0; i < 3; i++) for (const s of ['L', 'R']) { const o = s === 'R' ? 1 : -1; set(`hip${i}${s}`, V(0, .75, o * .75), [o * 1.9, 0, 0], .62); set(`shin${i}${s}`, null, [o * .5, 0, 0]); set(`foot${i}${s}`, null, [o * .4, 0, 0]); }
  set('head', V(.1, .95, 0), [0, 0, -.9], .55); for (const s of ['L', 'R']) { const o = s === 'R' ? 1 : -1; set(`feeler${s}`, null, [0, o * 1.2, 1.1], .6); set(`whisk${s}`, null, [0, o * .5, 1]); }
}
/** walking or rolled. '@sheet' after the name looks down on it as its sheet does. */
export function setState(root, name) { const [s, on] = name.split('@'); root.rotation.x = on ? .22 : 0; curl(root, s === 'rolled' ? 1 : 0); }
export const flex = [['body', 'z', .03, 3], ['head', 'y', .3, 1.3], ['head', 'z', .1, 1.9], ['feelerL', 'y', .3, 3], ['feelerR', 'y', .3, 3.6], ['whiskL', 'z', .3, 4], ['whiskR', 'z', .3, 4.4], ['jawL', 'x', .2, 5], ['jawR', 'x', -.2, 5], ...[1, 2, 3, 4, 5].map(i => [`plate${i}`, 'z', .05, 3, 0]), ...['L', 'R'].flatMap((s, j) => [0, 1, 2].flatMap(i => [[`hip${i}${s}`, 'y', (j ? 1 : -1) * ((i + j) % 2 ? -.32 : .32), 5], [`shin${i}${s}`, 'z', .14, 5]]))];
