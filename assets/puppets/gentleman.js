// The gentleman, a beetle in a bowler hat. Measured from his sheet: front view round x 445, three-quarter view round x 1140.
// His flight wings are cut from the sheet gentleman-wings, back view, drawn there at .68 of the size.
import * as THREE from 'three';
import { V, PI, sin, cos, abs, max, min, exp, sqrt, sign, step, mix, clamp, rnd, reseed, solid, shell, grid, cut, tube, turned, ball, block, pins, hairs, spots, punch, puppet, setDetail } from './workshop.js';
import { noise, table } from './quick.js';

export const sheet = { file: 'gentleman', cx: 445, cy: 860, three: 1140, turn: 40, back: 1747, sets: ['gentleman'] };
export const states = ['closed', 'open'];

/** The wings' artwork. It fills in when it has loaded; until then he can stand about with them put away. */
const art = (n, srgb) => { const t = new THREE.TextureLoader().load(new URL(`./textures/art/gentleman-wing-${n}.avif`, import.meta.url).href); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Takes the glare off where a surface turns away: only `least` of the shine is left right at the edge. */
const calm = (m, least, by = .75) => {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nfloat calm=mix(${least.toFixed(3)},1.,smoothstep(.1,${by.toFixed(3)},saturate(dot(geometryNormal,geometryViewDir))));reflectedLight.directSpecular*=calm;reflectedLight.indirectSpecular*=calm;`); };
  m.customProgramCacheKey = () => `${key.call(m)},calm${least},${by}`; return m;
};
const much = (r, g, b) => new THREE.Color(r, g, b);          // painted dark: these squares are lifted a little
export const surfacesFor = ({ make, eyes }, silkC = art('c', true), silkN = art('n')) => ({
  ...eyes,
  glass: Object.assign(eyes.glass.clone(), { color: new THREE.Color('#b6b8b6'), name: 'glass' }),
  lacquer: calm(make('gentleman.lacquer', { worn: 'gentleman.lacquerWorn', roughness: .95, ior: 2.3, specularIntensity: .3, bump: 1.2 }), .1, .95),
  head: calm(make('gentleman.head', { color: much(.95, .85, .8), roughness: 1, specularIntensity: .28, clearcoat: .08, clearcoatRoughness: .36, bump: .7 }), .3),
  limbs: calm(make('gentleman.limbs', { worn: 'gentleman.leatherWorn', color: '#94827a', roughness: 1.05, specularIntensity: .45, clearcoat: .05, clearcoatRoughness: .35, bump: .8 }), .4),
  linen: make('gentleman.linen', { color: '#e9ceac' }), hat: make('gentleman.hat', { worn: 'gentleman.hatWorn', color: '#cfcfd4', sheen: .06, sheenRoughness: .6 }), band: make('gentleman.band', { color: '#c2ada0' }),
  satin: make('gentleman.linen', { color: much(.88, .63, .39), bump: .2, roughness: .5, sheen: .8, sheenColor: '#e8cfa0', sheenRoughness: .35 }),
  wing: new THREE.MeshPhysicalMaterial({ map: silkC, normalMap: silkN, color: '#efe5d4', emissiveMap: silkC, emissive: '#ffe6c0', emissiveIntensity: .05, roughness: .8, specularIntensity: .5, vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: .93, depthWrite: true }),
  brass: make('gentleman.brass', { color: much(1, 1, 1.55), roughness: 1 }), leather: make('gentleman.leather', { worn: 'gentleman.leatherWorn', color: much(.88, .74, .22), bump: .35, clearcoat: .12, clearcoatRoughness: .4 }), label: make('gentleman.label', { color: '#e6c596' }),
});

// Half-width, depth forward and depth back at each height
const TORSO = table([[585, 30, 25, 40], [610, 62, 45, 80], [650, 95, 74, 110], [700, 120, 102, 130], [750, 130, 122, 145], [800, 140, 139, 155], [850, 148, 153, 165], [900, 156, 166, 172], [950, 165, 176, 175], [1000, 168, 180, 175], [1050, 158, 171, 165], [1090, 132, 146, 135], [1120, 95, 106, 95], [1142, 50, 58, 50], [1153, .5, .5, .5]]);
const CASE = table([[545, 12, 14], [562, 62, 55], [585, 97, 85], [610, 122, 112], [640, 140, 142], [668, 149, 158], [700, 153, 174], [750, 163, 197], [850, 182, 218], [950, 194, 232], [1000, 193, 236], [1050, 178, 228], [1100, 143, 188], [1140, 85, 125], [1163, 14, 30]]);
const VEST = table([[655, 58], [675, 82], [700, 95], [750, 103], [800, 110], [850, 116], [900, 124], [950, 132], [1000, 135], [1040, 128], [1070, 112], [1095, 86], [1112, 48], [1120, 2]]);
const Z = -70;                                              // the middle of his body, behind the middle of his head

/* ---------- the flight wings, in pixels of the sheet gentleman-wings ---------- */
const ROOT = [1846, 757], CREASE = 172;                      // where they grow from; how far out they fold in half
// Five vanes, top to bottom. `top`: the wire from the root to the tip. `end`: on round the tip and in under the next vane.
const VANES = [
  { top: [[1847, 740], [1803, 728.5], [1756, 703], [1689, 668.5], [1640, 645], [1600, 626.5], [1552.7, 608], [1537, 606.5], [1518, 615], [1505.7, 628.5], [1500, 644]], end: [[1502, 661], [1509, 674], [1517.6, 681.8], [1530, 688], [1546, 693]] },
  { top: [[1845, 744], [1803, 741], [1747, 723], [1678, 704], [1615, 688], [1552.7, 671.7], [1537, 670.8], [1523, 677], [1509, 691], [1503, 704]], end: [[1503, 719], [1509, 735], [1520, 746], [1531, 751.6], [1546, 752.5], [1560, 751]] },
  { top: [[1844, 751], [1803, 749], [1740.7, 744.4], [1659, 741], [1600, 738], [1556, 736], [1543, 741], [1530.7, 751.6], [1523, 766], [1520.7, 780.5]], end: [[1523, 794.6], [1530.7, 805.5], [1543, 815], [1556, 818], [1570, 816], [1583, 809]] },
  { top: [[1842, 760], [1803, 759.5], [1759.5, 766], [1709, 777], [1659, 785], [1615, 793], [1581, 799], [1568, 807], [1556, 818], [1551, 832], [1552, 848]], end: [[1557, 860], [1568, 870], [1581, 875.4], [1592, 877], [1608, 873], [1622, 864]] },
  { top: [[1840, 769], [1803, 772.6], [1766, 788], [1709, 812], [1659, 834], [1621.6, 851], [1603, 863.5], [1592, 877], [1588, 892], [1592, 907]], end: [[1603, 920.5], [1618.5, 927], [1637, 926], [1650, 918], [1682.7, 896.5], [1715.7, 873], [1748.7, 847], [1777, 816.5], [1796, 790.5], [1807.7, 780], [1822, 777], [1839, 777]] },
];
const HEM = [[1650, 918], [1709, 859], [1766, 807], [1791, 787], [1812, 776]];      // the last wire, inside the lowest vane

/** `who`: 'plain' for one who will never open his cases, and leaves the wings and the lining out. */
export function build(mats, detail = 1, who = 'winged') {
  setDetail(detail); reseed(11);
  const P = puppet('gentleman', sheet.cx, sheet.cy, mats), { at, bone, finish, bones, root } = P, plain = who === 'plain', far = detail < .12;       // far: across the shaft
  const add = (mat, ...gs) => { if (!plain || !/satin|wing/.test(mat)) P.add(mat, ...gs); }, C = sheet.cx, X = V(1, 0, 0);
  // His own back, under the cases: full in the middle and at the sides, with a pocket on each side where the folded wings lie
  const rear = (g, y) => {                                    // g: how far round from the middle of the back
    const t = TORSO(y)[2], x = sin(g) * TORSO(y)[0], lie = step(.1, .42, g) * step(1.5, 1.15, g) * step(690, 730, y) * step(1050, 940, y), tri = step(2, -4, abs(x) - 50 * (709 - y) / 43) * step(664, 672, y);
    return mix(t, max(t, CASE(y)[1] - mix(mix(17, 25, step(660, 674, y)), 18, tri)), step(1110, 1060, y) * (1 - lie));
  };
  const front = (x, y) => { const [a, b] = TORSO(y); return at(C + x, y, Z + b * sqrt(max(0, 1 - (x / a) ** 2))); };

  bone('body', 'root', at(C, 1130, Z));
  /* ---------- torso, with a groove round the waistcoat ---------- */
  const vestEdge = (x, y) => y < 655 || y > 1120 ? 99 : abs(abs(x) - VEST(y));
  add('lacquer', solid(130, 120, (v, a) => { const y = mix(1153, 585, .5 - .5 * cos(v * PI)), [w, f, b] = TORSO(y); return at(C + sin(a) * w, y, Z + cos(a) * (cos(a) > 0 ? f : rear(abs(PI - a), y))); }, { tile: 200,
    shade: (u, v, p) => { const x = p.x, y = sheet.cy - p.y; return (p.z > Z ? mix(.45, 1, step(2, 16, vestEdge(x, y))) : 1) * mix(.35, 1, step(640, 730, y + abs(x) * .4)); },
    wear: (u, v, p) => { const x = p.x, y = sheet.cy - p.y; return p.z > Z ? exp(-(((vestEdge(x, y) - 9) / 5) ** 2)) * (.45 + .6 * noise(x * .05, y * .05, 3)) : 0; } }));
  // the rolled edge he is laced into
  const rim = []; for (let i = 0; i <= 60; i++) { const y = mix(664, 1119, sin(i / 60 * PI / 2)); rim.push([VEST(y) + 3, y]); }
  const loop = [...rim.map(([x, y]) => front(-x, y)), ...rim.slice(0, -1).reverse().map(([x, y]) => front(x, y))];
  add('lacquer', tube(loop, 6.5, { seg: 160, sides: 10, wear: (t, u, p) => .5 + .5 * noise(p.x * .06, p.y * .06, p.z * .06) }));

  // down his own back the same seam as on the cases, seen when they are up
  for (const s of [-1, 1]) add('lacquer', tube(Array.from({ length: 24 }, (_, i) => { const y = mix(700, 1120, i / 23); return at(C + s * 3.4, y, Z - rear(0, y) + 1.5); }), 3.6, { seg: 90, sides: 8, wear: (t, u, p) => .55 + .4 * noise(p.x, p.y * .05, 2) }));
  add('dark', tube(Array.from({ length: 24 }, (_, i) => { const y = mix(700, 1120, i / 23); return at(C, y, Z - rear(0, y) - .6); }), 1.4, { seg: 90, sides: 6 }));

  /* ---------- waistcoat ---------- */
  const cloth = (x, y) => { const p = front(x, y), s = x / max(1, VEST(y)), n = V(x / 165 * .8, 0, 1).normalize(); return p.addScaledVector(n, 6 * (1 - min(1, abs(s)) ** 10) + .5 + 1.6 * noise(x * .02, y * .035, 1) + 2.2 * exp(-(((y - 997 + (x + 100) * .12) / 7) ** 2)) * step(-60, -110, x) + 2 * exp(-(((y - 992 - (x - 100) * .1) / 6) ** 2)) * step(80, 125, x)); };
  for (const s of [-1, 1]) add('linen', grid(cut(46, 8), cut(120, 14), (u, v) => { const y = mix(656, 1119.6, v), w = VEST(y), x = s < 0 ? mix(-w, 6, u) : mix(-6, w, u), p = cloth(x, y); if (s < 0) p.z += 3.5 * step(-20, 2, x); else p.z -= 3 * step(14, -4, x); return p; }, { tile: 95, shade: (u, v, p) => mix(.55, 1, step(0, .07, s < 0 ? u : 1 - u)) * mix(.45, 1, step(668, 705, sheet.cy - p.y)) * (s < 0 ? 1 : mix(.72, 1, step(6, 20, p.x))) }));
  // the running stitch that closes it, and five horn buttons
  const seam = y => { const p = cloth(6.5, y); p.z += 1.5; return p; };
  for (let y = 668; y < 1096; y += 13.4) { const a = seam(y), b = seam(y + 11.5), m = a.clone().lerp(b, .5); m.z += 4; m.x += 2.2; add('black', tube([a, m, b], 1.9, { seg: 8, sides: 6 })); }
  for (const y of [717, 784, 853, 923, 997]) {
    const c = cloth(23, y); c.z += 2; const g = solid(24, 14, (v, a) => { const r = [0.01, 10, 10.6, 10, 7.6, 6.6, 0.01], z = [0, 0, 2.5, 5, 5, 3.4, 3.2], k = v * 6, i = min(5, Math.floor(k)); const q = mix(r[i], r[i + 1], k - i); return V(sin(a) * q, cos(a) * q, mix(z[i], z[i + 1], k - i)); }, { tile: 40, flip: true, wear: () => .3 });
    add('limbs', g.rotateX(y < 800 ? -.22 : y > 950 ? .12 : 0).translate(c.x, c.y, c.z)); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add('dark', ball(V(c.x + i * 2.4, c.y + j * 2.4, c.z + 3.2), [1.3, 1.3, .8], { nu: 8, nv: 5 }));
  }

  /* ---------- shield behind the neck, and the two wing cases, hinged to it ---------- */
  const lump = (x, y, z) => .9 * noise(x * .035, y * .02, z * .035) + .5 * noise(x * .09, y * .05, z * .09) + .22 * noise(x * .2, y * .12, z * .2);      // lacquer over papier-mache is never quite even
  const back = (a, y, out = 0) => { const [w, b] = CASE(y); out += lump(sin(a) * w, y, cos(a) * b); return at(C + sin(a) * (w + out), y, Z - cos(a) * (b + out)); };   // a: 0 is the middle of his back
  const rub = (k, f = .035) => (u, v, p) => { const e = min(u, 1 - u) * k, d = min(v, 1 - v) * k * 1.5; return exp(-((min(e, d) / .9) ** 2)) * (.8 + .7 * noise(p.x * f, p.y * f, p.z * f)); };
  add('lacquer', shell(90, 40, (u, v) => { const y = mix(550, 664, v); return back((u - .5) * 2 * 1.62, y, -5 - 3 * step(.8, 1, v) + .8 * noise(u * 9, v * 5)); }, 13, { tile: 200, lip: .06, inside: .5, wear: rub(26) }));
  add('lacquer', shell(24, 16, (u, v) => back((u - .5) * .6 * (1 - v * .97), mix(666, 709, v), -7), 10, { lip: .2, tile: 200, wear: () => .15 }));   // the small triangle between them
  for (const s of [-1, 1]) {
    const h = back(s * .62, 650, 5);
    bone(`case${s < 0 ? 'L' : 'R'}`, 'body', back(s * .55, 660, 8));
    add('lacquer', shell(56, 105, (u, v) => { const y = mix(668, 1161, v), k = .3 * (1 - step(668, 710, y)), a0 = .012 + k, a1 = 1.72 - .4 * step(.8, 1, v); const a = mix(a0, a1, u); return back(s * a, y, -9 + 4 * sin(PI * clamp(u)) ** .6); }, 14, { tile: 210, lip: .045, inside: .5, wear: rub(30) }));
    // quilted satin inside, sewn down in rows
    const row = (u, v) => v * 5.2 - .9 * (u - .5) ** 2 * 2 + .3 * u, lineA = u => mix(.1, 1.36, u), lineY = v => mix(706, 1116, v), bed = (u, v, out) => { const y = lineY(v), k = .2 * (1 - step(690, 735, y)) + .3 * step(1030, 1116, y) ** 1.5, a = mix(lineA(0) + k, lineA(1) - k * 1.4, u); return back(s * a, y, out - 9 + 4 * sin(PI * clamp((a - .012) / 1.6)) ** .6); };
    add('satin', shell(40, 90, (u, v) => { const q = abs(sin(row(u, v) * PI)), e = min(1, 9 * min(u, 1 - u), 9 * min(v, 1 - v)); return bed(u, v, -8.5 - e * (1.5 + 4.5 * q ** .5 + 1.4 * noise(u * 5, v * 14, s) + .7 * noise(u * 14, v * 30))); }, 3, { lip: .03, tile: 70, shade: (u, v) => mix(.55, 1, step(0, .35, abs(sin(row(u, v) * PI)))) * mix(.6, 1, step(0, .06, min(u, 1 - u, v, 1 - v))) * (1 + .16 * noise(u * 3, v * 7, 4)) * (1 - .35 * step(.35, .8, noise(u * 2.4, v * 4, 9))) }));
    if (!plain && !far) for (let n = 1; n < 6; n++) for (let u = .05; u < .93; u += .055) { const on = u => { const v = (n + .9 * (u - .5) ** 2 * 2 - .3 * u) / 5.2; return v > .97 ? null : bed(u, v, -13); }, a = on(u), b = on(u + .034); if (a && b) add('satin', tube([a, b], 1.2, { seg: 5, sides: 5, cap: false, tile: 40, shade: () => .55 })); }
    // the hinge: two brass leaves, a barrel, four screws
    const n = V(sin(s * .62) * .9, .22, -cos(.62)).normalize(), side = V(-n.z, 0, n.x).normalize(), up = n.clone().cross(side).normalize();
    const put = (i, j, k = 0) => h.clone().addScaledVector(side, i).addScaledVector(up, j).addScaledVector(n, k), turn = [0, Math.atan2(n.x, n.z), 0];
    for (const j of [-1, 1]) { if (j === -1) bone(`case${s < 0 ? 'L' : 'R'}`); else bone('body'); add('brass', block(put(0, j * 12.5, -3), [21, 11, 2.2], 1.6, { n: 8, tile: 60, turn })); for (const i of [-1, 1]) add('brass', ball(put(i * 13, j * 14, -.5), [4, 4, 2.4], { nu: 12, nv: 8, turn, wear: 1 })); }
    bone('body'); add('brass', tube([put(-22, 0, 1), put(22, 0, 1)], turned([[0, 4.5], [.32, 4.5], [.33, 3.8], [.35, 4.6], [.65, 4.6], [.66, 3.8], [.68, 4.5], [1, 4.5]]), { seg: 40, sides: 12, tile: 60 }));
  }

  /* ---------- flight wings: silk on wire, five vanes a side, each folding in half; identity is spread flat ---------- */
  const flight = root.userData.flight = { wings: [] };
  if (!plain) for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', K = .68, lies = (x, y) => { const [w, b] = CASE(y); return at(C + s * x, y, Z - (b - 34) * sqrt(max(0, 1 - (x / (w - 34)) ** 2))); }, P = lies(88, 714);
    const put = ([x, y], z = 0) => P.clone().add(V(s * (ROOT[0] - x) / K, (ROOT[1] - y) / K, z));
    const paint = g => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (ROOT[0] - (p.getX(i) - P.x) * s * K - 1494) / 360, 1 - (ROOT[1] - (p.getY(i) - P.y) * K - 600) / 336); return g; };
    const line = pts => new THREE.CatmullRomCurve3(pts.map(q => put(q)), false, 'centripetal'), far = p => Math.hypot(p.x - P.x, p.y - P.y) * K;
    // a line of the vane, cut where it creases: [root to crease, crease to end]
    const halves = pts => { const c = line(pts); let t = 0; while (t < 1 && far(c.getPointAt(t)) < CREASE) t += .004; return [v => c.getPointAt(clamp(v) * t), v => c.getPointAt(mix(t, 1, clamp(v)))]; };
    const wire = (f, r0, r1, seg) => paint(tube(Array.from({ length: 14 }, (_, i) => f(i / 13)), t => mix(r0, r1, t) * (1 + .1 * noise(t * 40, r0)), { seg, sides: 8 }));
    bone(`wing${k}`, 'body', P);
    // where they are gathered and bound
    add('wing', paint(tube([put([1852, 758], 90), put([1838, 758], 12), put([1812, 757])], (t, a) => mix(17, 21, t) * (1 + .1 * sin(a * 9)) * (1 - .12 * exp(-(((t - .55) / .1) ** 2))), { seg: 24, sides: 40, shade: (t, u) => .72 + .25 * abs(sin(u * PI * 9)) }).translate(0, -P.y, -P.z).applyMatrix4(new THREE.Matrix4().makeScale(1, 1, .4)).translate(0, P.y, P.z)));
    const vanes = VANES.map((vane, i) => {
      const next = VANES[i + 1]?.top.filter(q => q[0] > 1620).map(([x, y]) => [x, y + 3.5]) ?? [], n = vane.end.length, tip = vane.top.at(-1);
      const under = i < 4 ? [...next, ...[...vane.end].reverse(), tip] : [...[...vane.end].reverse(), tip], up = halves(vane.top), low = halves(under), a = up[0](1), b = low[0](1), mid = a.clone().lerp(b, .5), z = (i - 2) * 1.2;
      const pleat = (u, v) => 7 * (1 - abs(2 * u - 1)) * sin(PI * clamp(v * .92 + .08)) ** .7 + 1.4 * noise(u * 3, v * 5, i * 7 + 1);
      const silk = (f, g, r0, r1) => paint(grid(cut(18, 6), cut(34, 8), (u, v) => { const p = f(v).lerp(g(v), u); p.z += z + pleat(u, mix(r0, r1, v)); return p; }, { shade: (u, v) => mix(.8, 1, step(0, .12, min(u, 1 - u))) * (r0 ? 1 : mix(.8, 1, step(0, .3, v))) }));
      const off = f => v => { const p = f(v); p.z += z; return p; };
      bone(`vane${i}${k}`, `wing${k}`, P); add('wing', silk(up[0], low[0], 0, .5), wire(off(up[0]), 2.4, 3.2, 40));
      if (i === 4) { const h = halves([...HEM].reverse()); add('wing', wire(off(low[0]), 2.2, 2.6, 40), wire(off(h[0]), 1.8, 2.2, 30)); vane.hem = h[1]; }
      bone(`tip${i}${k}`, `vane${i}${k}`, mid); const edge = halves([...vane.top, ...(i < 4 ? vane.end : [...vane.end.slice(0, 5), [1684, 895], [1700, 884]])])[1]; add('wing', silk(up[1], low[1], .5, 1), wire(off(edge), 3.2, i < 4 ? 2.2 : 2.8, 80)); if (i === 4) { const e = low[1]; add('wing', wire(off(v => e(v * .5)), 2.6, 2.8, 30), wire(off(vane.hem), 2.2, 2.4, 14)); delete vane.hem; }
      const c = b.clone().sub(a).normalize(), out = mid.clone().sub(P), turn = -PI / 2 - Math.atan2(out.y, out.x), sg = V().crossVectors(c, out).z > 0 ? -1 : 1;
      return { vane: bones[`vane${i}${k}`], tip: bones[`tip${i}${k}`], at: bones[`tip${i}${k}`].position.clone(), turn: s < 0 ? turn + (turn < -PI ? 2 * PI : 0) : turn, c, fold: sg * PI * .995, z: (i - 2) * 3 / 117.65 };
    });
    // how it lies when it is put away: along his back, under the case
    const D = lies(88, 962).sub(P).normalize(), T = lies(124, 840).sub(lies(52, 840)), up = D.clone().negate(), zz = V().crossVectors(D, T).normalize(); if (zz.z < 0) zz.negate();
    const xx = V().crossVectors(up, zz).normalize(), away = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, up, zz));
    const kase = bones[`case${k}`], dir = V(s * sin(LIFT.swing), -cos(LIFT.swing), 0), lean = new THREE.Quaternion().setFromAxisAngle(V().crossVectors(dir, V(0, 0, -1)).normalize(), LIFT.lean);
    flight.wings.push({ s, wing: bones[`wing${k}`], root: bones[`wing${k}`].position.clone(), vanes, away, spread: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -s * .1, 0)), kase, home: kase.position.clone(), lift: lean, swing: s * LIFT.swing, roll: s * LIFT.roll });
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
    add('limbs', tube([H(6, 0), H(50, 0)], (t, a) => mix(11, 21, step(0, .5, t)) * mix(1, .8, step(.8, 1, t)), { seg: 18, sides: 24, tile: 90, wear: (t, u, p) => .5 + .35 * noise(p.x * .09, p.y * .09, p.z * .09) }).applyMatrix4(squash(wr, f, .62)));
    const finger = (name, base, dir, lens, r, curl) => {
      let p = base, d = dir.clone(), parent = `hand${k}`;
      lens.forEach((l, i) => { const b = `${name}${i}${k}`; bone(b, parent, p); const q = p.clone().addScaledVector(d, l), R = r * (1 - i * .08), last = i === lens.length - 1;
        add('limbs', tube([p, q], turned(last ? [[0, R * .8], [.1, R], [.6, R * .92], [.88, R * .6], [1, R * .15]] : [[0, R * .8], [.1, R], [.9, R * .95], [1, R * .75]]), { seg: 14, sides: 12, tile: 70, wear: (t, u, p) => .42 + .2 * i + .3 * worn([.05, .95])(t, u, p) }));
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
      add('limbs', ball(base, [20, 17.5, 35], { nu: 28, nv: 18, tile: 100, turn: [0, Math.atan2(T.x, T.z), 0], bend: p => { if (p.y < 0) p.y *= .94; if (p.y < -11) p.y = -11 + (p.y + 11) * .3; p.y -= 2; p.y *= 1 - .22 * step(5, 30, p.z); }, wear: (u, v, p) => step(0, 28, p.z) * .72 + .3 * noise(p.x * .1, p.y * .1, p.z * .1) }));
    }
  }

  /* ---------- head ---------- */
  const hd = at(C, 565, 0), R = [111, 103, 108];
  bone('head', 'body', at(C, 640, -30));
  const jawAt = (x, y) => abs(x) < 33 && y > 617;
  const skull = punch(solid(134, 96, (v, a) => { const q = sin(v * PI) || 1e-4; const p = V(sin(a) * q * R[0], -cos(v * PI) * R[1], cos(a) * q * R[2]); const y = 565 - p.y;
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
    add('pupil', grid(cut(30, 12), cut(10, 4), (u, v) => { const a = -u * 2 * PI, r = max(.002, v) * .42; return V(sin(a) * sin(r), cos(a) * sin(r), cos(r)).multiplyScalar(32.7).add(c); }, { loop: true, flip: false }));
  }
  // whiskers of twisted cord, two a side
  bone('head'); for (const s of [-1, 1]) for (const [x, y, z] of [[111, 630, 118], [100, 664, 112]]) {
    const a = at(C + s * 33, 597, 98), b = at(C + s * x, y, z), m = a.clone().lerp(b, .5).add(V(0, 4, 5));
    if (far) { add('black', tube([a, m, b], t => 3.8 - 1.6 * t, { seg: 30, sides: 7, shade: () => 2.4 })); continue; }
    const n = 34, P = [0, 1].map(j => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t), w = t * 30 + j * PI; return p.add(V(0, cos(w) * 1.7, sin(w) * 1.7)); }));
    for (const p of P) add('black', tube(p, 2.1, { seg: 90, sides: 7, shade: () => 2.4 }));
  }

  /* ---------- bowler hat ---------- */
  bone('hat', 'head', at(C, 470, 0));
  const crown = table([[0, .5, 343], [.1, 32, 344], [.24, 56, 349], [.38, 77, 361], [.52, 92, 380], [.68, 101, 405], [.84, 103, 430], [1, 104, 462]]);
  const fell = (x, y, z) => 1 + .012 * noise(x * .03, y * .03, z * .03);
  const crownG = solid(90, 50, (v, a) => { const [r, y] = crown(1 - v), k = fell(sin(a) * r, y, cos(a) * r); return at(C + sin(a) * r * k, y, cos(a) * r * k); }, { tile: 170, shade: (u, v) => mix(.55, 1, step(0, .2, v)), wear: (u, v, p) => .25 * noise(p.x * .02, p.y * .02, p.z * .02) }); add('hat', crownG);
  add('hat', ball(at(C, 456, 0), [99, 9, 99], { nu: 40, nv: 12, tile: 170, shade: () => .3 }));      // the crown is closed below, for whoever looks up at him
  // brim: in and out along the top, round the lip, back along the bottom; it dips front and back and curls up at the sides
  const brim = solid(110, 40, (v, a) => { const w = v * 2 * PI, side = sin(a) ** 2, t = (1 - cos(w)) / 2, r = mix(92, 154, t), th = 8.5 * sign(sin(w)) * abs(sin(w)) ** .45, dip = mix(33, 12, side), curl = 12 * step(.55, 1, t); return at(C + sin(a) * r, 461 + dip * t ** 1.2 - curl * mix(.6, 1, side) - th + noise(sin(a) * 2, cos(a) * 2, 5) * 1.5, cos(a) * r); }, { tile: 170, flip: false, shade: (u, v) => v > .5 ? .8 : mix(.55, 1, step(0, .12, v)), wear: (u, v, p) => exp(-(((abs(v - .5)) / .07) ** 2)) * (.7 + .5 * noise(p.x * .06, p.y * .06, p.z * .06)) }); add('hat', brim);
  const fray = u => 1.6 * noise(u * 60, 1) + .8 * noise(u * 160, 2);
  add('band', solid(120, 14, (v, a) => { const y = mix(462, 427 + fray(a), v), r = 106.5 + .8 * noise(a * 3, v * 2) - 3 * step(.9, 1, v); return at(C + sin(a) * r, y, cos(a) * r); }, { tile: 110, shade: (u, v) => mix(.5, 1, step(0, .25, v)) }));
  add('band', shell(14, 14, (u, v) => { const a = 1.12 + u * .2, r = 110.5 + 2 * sin(u * PI); return at(C + sin(a) * r, mix(425 + fray(u * 5), 461, v), cos(a) * r); }, 4, { lip: .12, tile: 110 }));
  if (!far) add('hat', hairs(420, spots(crownG, brim), 7, { r: .35 }).flat());
  // antennae, through the brim
  for (const s of [-1, 1]) { const a = at(C + s * 74, 470, 80), m = at(C + s * 95, 394, 82), b = at(C + s * 134, 344, 74); bone(s < 0 ? 'feelerL' : 'feelerR', 'hat', a);
    add('limbs', tube([a, m, b], t => t > .6 ? mix(3.6, 6.8, step(.6, .82, t)) * mix(1, .7, step(.92, 1, t)) : 3.9 + 1.3 * exp(-((((t * 9) % 1 - .5) / .16) ** 2)), { seg: 80, sides: 12, wear: t => t > .9 ? .7 : .2 })); }

  /* ---------- his suitcase, a thing of its own ---------- */
  const sx = C + 407, K = (x, y, z = 0) => at(sx + x - 2154, y, -30 + z);    // measured in the back view, where it stands round x 2154
  bone('suitcase', 'root', K(2154, 1022)); const scuff = (u, v, p) => { const q = p.clone().sub(K(2154, 1177)); return max(step(146, 163, abs(q.x)), step(95, 111, abs(q.y))) * (.5 + .4 * noise(p.x * .06, p.y * .06, p.z * .06)); };
  add('leather', block(K(2154, 1177), [163, 111, 50], 13, { n: 30, tile: 170, bend: p => { p.z += sign(p.z) * 5 * cos(p.x / 163 * 1.4) * cos(p.y / 111 * 1.4); }, shade: (u, v, p) => mix(.5, 1, step(1, 5, abs(p.z + 30))), wear: scuff }));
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
  finish(); for (const w of flight.wings) w.lining = w.kase.getObjectByName(`${w.kase.name}.satin`); fly(root, 0); return root;
}

/** How the cases stand when they are up: swung out from the shoulder, leaning back, rolled, and moved, px. */
const LIFT = { swing: 2.3, lean: -.08, roll: .1, by: [14, 26, 0], size: .7 };
const X1 = V(1, 0, 0), Y1 = V(0, 1, 0), Z1 = V(0, 0, 1), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
/** His wings. open: 0 put away, 1 spread; between, the cases lift, the wings swing out from under them, then the vanes fan and unfold. beat: -1 to 1, one stroke back and forward. */
export function fly(root, open, beat = 0) {
  const lift = step(0, .5, open), out = step(.22, .75, open), fan = step(.45, 1, open);
  root.userData.open = open;
  for (const w of root.userData.flight.wings) {
    qa.setFromAxisAngle(Z1, w.swing).multiply(qb.setFromAxisAngle(Y1, w.roll)).premultiply(w.lift);
    w.kase.quaternion.identity().slerp(qa, lift); w.kase.rotateOnAxis(X1, -beat * .06 * lift);
    w.kase.position.copy(w.home).add(V(w.s * LIFT.by[0], LIFT.by[1], LIFT.by[2]).multiplyScalar(lift / 117.65)); w.kase.scale.setScalar(mix(1, LIFT.size, lift));
    w.wing.visible = w.lining.visible = open > .02; w.wing.quaternion.copy(w.away).slerp(w.spread, out).premultiply(qb.setFromAxisAngle(Y1, -w.s * beat * .7 * fan));
    w.wing.position.copy(w.root).add(V(w.s * 34, 0, -46).multiplyScalar(sin(PI * out)).add(V(-w.s * 5, 0, 15).multiplyScalar(out)).divideScalar(117.65));      // clear of his back on the way round
    for (const v of w.vanes) { v.vane.quaternion.setFromAxisAngle(Z1, v.turn * (1 - fan)); v.vane.position.z = v.z * (1 - fan); v.tip.quaternion.setFromAxisAngle(v.c, v.fold * (1 - fan)); v.tip.position.z = v.at.z + .013 * (1 - fan); }
  }
}
export const setState = (root, state) => fly(root, state === 'open' ? 1 : 0);
/** On the bench the open wings stir a little. */
export const live = (root, t) => { if (root.userData.open) fly(root, root.userData.open, .16 * sin(t * 2.2) * step(0, 1, t)); };

/** Flattens something across `n`, about `p`. */
function squash(p, n, k) { const q = new THREE.Quaternion().setFromUnitVectors(n, V(0, 0, 1)), m = new THREE.Matrix4().makeRotationFromQuaternion(q), r = m.clone().invert(); return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(r).multiply(new THREE.Matrix4().makeScale(1, 1, k)).multiply(m).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); }

/** What moves, for the joints test: bone, axis, how far, how fast. */
export const flex = [['head', 'y', .5, .8], ['head', 'z', .1, 1.3], ['jaw', 'x', .16, 7, .16], ['caseL', 'y', .45, .7, -.45], ['caseR', 'y', -.45, .7, .45], ['armL', 'z', .45, 1.1], ['armR', 'z', -.45, 1.1], ['foreL', 'z', .5, 1.7, -.4], ['foreR', 'z', -.5, 1.7, .4], ['handL', 'z', .3, 2.3], ['handR', 'z', -.3, 2.3], ['thighInL', 'x', .3, 3], ['thighInR', 'x', -.3, 3], ['thighOutL', 'x', -.3, 3], ['thighOutR', 'x', .3, 3], ['shinInL', 'x', .3, 3, .3], ['shinInR', 'x', -.3, 3, .3], ['feelerL', 'z', .15, 2.1], ['feelerR', 'z', .15, 2.6], ['hat', 'y', .06, 1.5]];
