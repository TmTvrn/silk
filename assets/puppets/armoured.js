// The lantern grub in half a suit of armour: everything of grub.js, lowered brows, and on one side five iron plates with seven thorns.
// The side toward image right in the front view (+x) hurts; the other is bare paper and safe. The whole suit hangs on the bone `armour`.
import * as THREE from 'three';
import { V, PI, UNIT, sin, cos, abs, max, min, sqrt, clamp, step, mix, table, noise, shell, tube, turned, ball, rim } from './workshop.js';
import { build as grub, surfacesFor as its, flex as moves, sheet as bareSheet, bare } from './grub.js';

export const sheet = { ...bareSheet, file: 'lantern-grub-armoured', strips: [850, 1534], sets: ['grub', 'helpers', 'minions'] };

/** Hot at the point: the color painted on the corners also shines, far more the brighter it is. */
const hot = (m, by) => {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { was(s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*vColor.r*(.75+.25*dot(normal,normalize(vViewPosition)))*mix(.7,1.25,smoothstep(.2,.6,sampledDiffuseColor.r))*' + by.toFixed(2) + ';'); };
  m.customProgramCacheKey = () => key + 'hot' + by; return m;
};
const grey = (r, g, b) => new THREE.Color(r, g, b);
/** Painted iron comes fully metallic; this much of it is. */
const partly = (m, metal) => { m.metalness = metal; return m; };
export const surfacesFor = s => ({
  ...its(s),
  brow: s.make('helpers.glove', { bump: .7, roughness: 1.1 }),
  armour: partly(s.make('minions.armour', { worn: 'minions.armourWorn', bump: .34, roughness: 1.35, specularIntensity: .7, color: grey(.8, .7, .6) }), .22), worn: s.make('minions.armourWorn', { bump: .8 }), thorn: s.make('minions.thorn', { bump: .7, roughness: 1.2 }),
  ember: hot(s.make('minions.ember', { bump: .5, roughness: 1.5, specularIntensity: .5 }), .85), strap: s.make('helpers.gloveWorn', { bump: 1, color: grey(2.7, 1.45, .85), roughness: 1.1 }),
});

// how far the iron stands from the middle at each height, and the five plates: top, bottom, first and last angle round the lantern
const OUT = table([[704, 66], [712, 105], [725, 140], [745, 166], [765, 183], [797, 197], [830, 213], [870, 227], [925, 233], [972, 227], [1019, 214], [1050, 200], [1070, 188], [1085, 168], [1097, 140], [1107, 108]]);
const PLATES = [[707, 798, .15, 2.96], [785, 876, .19, 2.90], [863, 955, .21, 2.87], [938, 1028, .20, 2.88], [1011, 1106, .16, 2.90]];
/** Middle of the iron at an angle and height, for the plate k. */
const iron = (k, a, y) => { const [t, b, a0, a1] = PLATES[k], w = step(0, .8, min(a - a0, a1 - a)) * (k ? 1 : mix(1, .15, step(1.8, 2.5, a))); return mix(max(OUT(y) - 4, bare(y)[0] + 5) * .25 + (bare(y)[0] + 6) * .75, OUT(y), w) + 9.5 * clamp(1 - (y - t) / (b - t)) ** 1.5; };
// root on the iron, tip: [x from the middle, y, z]
const THORNS = [[[105, 716, 4], [140, 563, 20]], [[158, 744, 16], [268, 620, 5]], [[206, 818, 28], [355, 741, 6]], [[226, 908, 38], [390, 907, 16]], [[208, 996, 52], [362, 1071, 45]], [[160, 1074, 78], [273, 1209, 104]], [[82, 1090, 128], [140, 1270, 186]]];
const FIRE = table([[0, .13, .04, .028], [.2, .20, .035, .02], [.5, .68, .05, .01], [.74, 1.08, .16, .012], [.91, 1.3, .36, .035], [1, 1.35, .5, .07]]);

function dress({ at, bone, add, C, bones, plain }) {
  const spot = (a, y, r) => at(C + sin(a) * r, y, cos(a) * r);
  bone('armour', 'paper', at(C, 920));

  /* ---------- plates, each lapping over the one above ---------- */
  PLATES.forEach(([t, b, a0, a1], k) => {
    const H = (b - t) / 2, long = (a1 - a0) * 190, R = 44, mid = bare((t + b) / 2)[0], x0 = sin(a0) * mid, x1 = sin(a1) * mid;      // the ends stand upright, however the lantern narrows
   
    const f = (u, v) => { let e = min(u, 1 - u) * long, round = e < R ? max(0, 1 - (1 - e / R) ** 2.5) ** .42 : 1, y = (t + b) / 2 + (v * 2 - 1) * H * max(.02, round), r = max(bare(y)[0] * (y < 730 ? 1 - (730 - y) * .012 : 1), 60), a = mix(Math.asin(min(.9, x0 / r)), PI - Math.asin(min(.9, x1 / r)), u); if (!k) y += 34 * (1 - v) * step(1.8, 2.4, a);      // the top one dips under the wing
      const dent = 2.6 * noise(a * 7, y * .045, k * 9) + 1.3 * noise(a * 17, y * .1, k * 5); return spot(a, y, iron(k, a, clamp(y, t, b)) + dent); };
    const edge = (u, v) => max(step(.09, .015, min(v, 1 - v)), step(16, 3, min(u, 1 - u) * long));
    const two = shell(64, 20, f, 6, { tile: 430, lip: .035, inside: .35, wear: (u, v, p) => .1 + .62 * edge(u, v) * step(-.5, .5, noise(p.x * .04, p.y * .04, p.z * .04)) + .45 * step(.45, .8, noise(p.x * .03 + 9, p.y * .05, p.z * .03)), shade: (u, v) => mix(.72, 1.1, step(1, .75, v)) * mix(.7, 1, step(0, .08, v)) * (1 + .8 * edge(u, v)) });
    for (const g of two) { const c = g.attributes.color, w = g.attributes._wear; for (let i = 0; i < c.count; i++) { const q = step(.3, .75, w.getX(i)), l = c.getX(i); c.setXYZ(i, l * (1 + .7 * q), l * (1 + .2 * q), l * (1 - .2 * q)); } }      // rubbed edges go brown
    add('armour', two);
  });
  const stud = (k, a, y, r = 7.6) => { const p = spot(a, y, iron(k, a, y) + 3), n = V(sin(a), 0, cos(a)); add('worn', ball(p, [r, r, r * .62], { nu: 18, nv: 12, turn: [0, a, 0], shade: (u, v, q) => 2.4 })); add('thorn', rim(t => p.clone().addScaledVector(n, -.6).add(V(cos(a) * cos(t) * (r + 1), sin(t) * (r + 1), -sin(a) * cos(t) * (r + 1))), 1.2, { seg: 20, sides: 5, shade: () => .5 })); };
  for (const [k, x, y] of [[0, 59, 746], [1, 89, 817], [2, 198, 884], [3, 94, 1010]]) stud(k, Math.asin(x / iron(k, Math.asin(min(.9, x / 215)), y)), y, k === 2 ? 5.5 : 8);

  /* ---------- thorns: a ring, an iron cuff, and glowing horn ---------- */
  THORNS.forEach(([r, q], i) => {
    const a = at(C + r[0], r[1], r[2]), z = at(C + q[0], q[1], q[2]), d = z.clone().sub(a).normalize(), long = a.distanceTo(z), pt = t => a.clone().addScaledVector(d, long * t), s = V(0, 0, 1).cross(d).normalize(), e = d.clone().cross(s), big = long / 165;
    bone(`thorn${i}`, 'armour', a); bones[`thorn${i}`].userData.tip = z.clone().sub(a).divideScalar(UNIT);
    add('armour', tube([pt(-.07), pt(.35)], turned([[0, 23], [.1, 22], [.85, 16.5], [.96, 17], [1, 15.6]].map(([t, w]) => [t, w * big])), { seg: 14, sides: 20, tile: 260, shade: () => .62, wear: (t, u) => .5 * step(.9, .97, t) }));
    add('worn', rim(t => pt(.03).addScaledVector(s, cos(t) * 22.5 * big).addScaledVector(e, sin(t) * 22.5 * big), 4, { seg: 40, sides: 9, shade: () => .62 }));
    const w = turned([[0, 13.4], [.05, 15.2], [.25, 15.4], [.6, 9.8], [.9, 4.2], [1, 2.2]].map(([t, w]) => [t, w * big])), bend = s.clone().multiplyScalar(3 * noise(i * 3.7)), n = 26, g = tube([pt(.345), pt(.56).add(bend), pt(.8).add(bend), z], t => w(t) * (1 + .035 * noise(t * 9, i * 5)), { seg: n, sides: 16, tile: 80, round: 1 });
    const c = g.attributes.color, P = g.attributes.position, p = V();        // red to amber, uneven like coal
    for (let k = 0; k < P.count; k++) { p.fromBufferAttribute(P, k); const t = clamp((p.clone().sub(a).dot(d) / long - .345) / .655), m = clamp(t + .09 * noise(p.x * .07, p.y * .07, p.z * .07 + i) * (1 - t)), f = FIRE(m); c.setXYZ(k, ...f); }
    add('ember', g);
  });

  /* ---------- straps and buckles at the back ---------- */
  bone('armour'); if (plain) return;      // in the shaft it never turns its back
  [[768, 63, 31, -25, 0], [836, 85, 48, -18, 1], [917, 95, 58, -15, 2], [997, 90, 54, -15, 3], [1069, 77, 42, -24, 4]].forEach(([y, x0, xb, x1, k]) => {
    const R = bare(y)[0], ang = x => PI - Math.asin(clamp(x / (R + 6), -1, 1)), a0 = ang(x0), a1 = ang(x1), end = PLATES[k][3], tilt = k > 2 ? 9 : k ? 2 : -4;
    const lie = (a, y) => mix(iron(k, min(a, end - .02), y) + 6.5, bare(y)[0] + 5, step(end - .03, end + .12, a)), line = a => y - tilt * (a - a0) / (a1 - a0), over = (a, dy, o) => spot(a, line(a) + dy, lie(a, line(a)) + o);
    const wide = u => 10.5 * (u > .88 ? mix(1, .06, ((u - .88) / .12) ** 1.1) : u < .06 ? sqrt(max(.02, 1 - (1 - u / .06) ** 2)) : 1);
    add('strap', shell(44, 8, (u, v) => { const a = mix(a0 - .05, a1, u); return over(a, (v * 2 - 1) * wide(u), .8 * noise(u * 9, v * 3, k)); }, 4.6, { tile: 70, lip: .12, shade: (u, v) => mix(.6, 1.1, step(0, .2, min(v, 1 - v))) }));
    const ab = ang(xb), sq = 16.5, half = 14 / R, ring = Array.from({ length: 24 }, (_, i) => { const t = i / 24 * 2 * PI, q = 1 / (abs(cos(t)) ** 7 + abs(sin(t)) ** 7) ** (1 / 7); return over(ab + cos(t) * q * half * 1.05, sin(t) * q * sq, 5.5); });
    add('worn', tube(ring, 2.3, { ring: true, seg: 56, sides: 8, shade: () => 1.35 }), tube([over(ab - half * 1.15, 0, 7.5), over(ab, 0, 9), over(ab + half * .6, 0, 7)], 1.7, { seg: 10, sides: 7, shade: () => 1.35 }));
    add('strap', shell(12, 8, (u, v) => { const t = mix(-half * .55, half * .75, u); return over(ab + t, (v * 2 - 1) * 9.6, 3 + 3.4 * sin(u * PI)); }, 3.4, { tile: 70, lip: .12, shade: () => .9 }));
    const hole = a1 - (a1 - ab) * .52; add('dark', ball(over(hole, 0, 1.7), [1.8, 1.8, 1.4], { nu: 10, nv: 6, turn: [0, hole, 0] }));
    const s = over(a0, 0, 3), n = [0, a0, 0]; add('worn', ball(s, [5.6, 5.6, 3.6], { nu: 16, nv: 10, turn: n, shade: 1.3 }));
  });
  // a leather tab that ties the suit to the wooden cap
  add('strap', shell(10, 26, (u, v) => { const a = 2.58 + (u - .5) * .22, y = mix(1086, 1146, v), r = v < .35 ? mix(bare(1086)[0] + 14, 91, step(0, .35, v)) : 91 - 6 * step(.8, 1, v); return spot(a, y, r); }, 4.5, { tile: 70, lip: .1 })); add('worn', ball(spot(2.58, 1112, 93.5), [4.4, 4.4, 3], { nu: 14, nv: 8, turn: [0, 2.58, 0], shade: 1.2 }));
}

export const build = (mats, detail = 1) => grub(mats, detail, { name: 'armoured', cross: true, armR: [18, 56, 24], drapeR: 36, dress });
// its wings beat backward only, clear of the thorns
export { kindle } from './grub.js';
export const flex = [...moves.map(m => /^wing/.test(m[0]) ? [m[0], m[1], m[2] / 2, m[3], -m[2] / 2] : m), ...THORNS.map((_, i) => [`thorn${i}`, 'z', .03, 2.1 + i * .23])];
