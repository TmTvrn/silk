// What is in the way, in pieces: beams, their track, her barbed thread, the lift and its works. A piece is one shape in
// world units, put by one point of it, facing the viewer; whoever lays them out uses as many as it takes.
// The colours are cut out of the pictures (make-wreckage.py). Round things and works are turned and cut here in the solid.
import * as THREE from 'three';
import { PIECES, TURNS } from './wreckage-map.js';

export { TURNS };
const { sin, cos, sqrt, PI, hypot } = Math;
/** World units to a pixel of each picture. */
const BEAM = 1 / 127, TRACK = 1 / 106.5, TROLLEY = 1 / 163, WEB = 1 / 118, LIFT = 1 / 72, WORKS = 1 / 190, PACKED = 1 / 124, SHUTTLE = 1 / 157;

/** What each beam is, seen from the end: [height, how far it stands out] in pixels, top to bottom, for each of its bars. */
const bar = (y, r) => Array.from({ length: 7 }, (_, i) => [y + r * cos(i / 6 * PI), r * sin(i / 6 * PI)]);
const BARS = {
  lobby: [[[43, 4], [38, 12], [24, 12], [20, 19], [11, 26], [1, 29], [-10, 26], [-20, 19], [-24, 12], [-38, 12], [-43, 4]]],
  linen: [bar(0, 28)],
  kitchens: [bar(17, 18), bar(-23, 11)],
  ballroom: [bar(0, 21)],
  garden: [bar(-2, 30)],
  nursery: [bar(36, 13), bar(-35, 13)],
};

/* ---------- shapes ---------- */
/** Rows of points across, joined up into a skin. */
function skin(rows) {
  const g = new THREE.BufferGeometry(), p = [], uv = [], index = [], n = rows[0].length;
  for (const row of rows) for (const [x, y, z, u, v] of row) { p.push(x, y, z); uv.push(u, v); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; index.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
const spot = name => { const { px, uv } = PIECES[name]; return { px, uv, u: x => uv[0] + (x - px[0]) / (px[2] - px[0]) * (uv[2] - uv[0]), v: y => uv[1] + (y - px[1]) / (px[3] - px[1]) * (uv[3] - uv[1]) }; };
/** The picture itself, on a card. `far`: how far out of the page, by height across it, 0 at the bottom to 1. */
function card(name, unit, { swell = 0, rows = 1, mirror = false } = {}) {
  const { px, u, v } = spot(name), o = mirror ? -1 : 1, xs = mirror ? [px[2], px[0]] : [px[0], px[2]];
  return skin(Array.from({ length: rows + 1 }, (_, j) => { const k = j / rows, y = px[3] + (px[1] - px[3]) * k, z = swell * sqrt(1 - (k * 2 - 1) ** 2); return xs.map(x => [o * x * unit, y * unit, z, u(x), v(y)]); }));
}
/** One thorn's worth of a beam, 1 long; the picture has TURNS of them. */
function length(name, bars) {
  const { px, u, v } = spot(`${name}.body`), end = px[0] + (px[2] - px[0]) / TURNS, across = rows => skin(rows.map(([y, z]) => [[0, y * BEAM, z * BEAM, u(px[0]), v(y)], [1, y * BEAM, z * BEAM, u(end), v(y)]]));
  return [across([[px[3], 0], [px[1], 0]]), ...bars.map(across)];
}
/** Something round lying along x from 0 to 1, its skin wrapped from edge to edge over the front and again over the back. Each ring of it: [how far along, how wide, how far along the picture if that is not the same]. */
function rod(name, radii, sides, bend = () => 0) {
  const { uv } = PIECES[name];
  return skin(Array.from({ length: sides + 1 }, (_, j) => { const a = -j / sides * 2 * PI; return radii.map(([t, r, along = t]) => [t, r * cos(a) + bend(t), -r * sin(a), uv[0] + along * (uv[2] - uv[0]), uv[1] + (.5 + .5 * cos(a)) * (uv[3] - uv[1])]); }));
}
/** Cut out of plate, with the picture on its face. Angles in turns. */
function plate(name, unit, outline, holes, thick) {
  const at = ([r, a]) => new THREE.Vector2(r * cos(a * 2 * PI), r * sin(a * 2 * PI)), shape = new THREE.Shape(outline.map(at)), { u, v } = spot(name), bevel = 4;
  shape.holes = holes.map(h => new THREE.Path(h.map(at)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelSegments: 1, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel }), p = g.attributes.position, uv = [];
  for (let i = 0; i < p.count; i++) uv.push(u(p.getX(i)), v(p.getY(i)));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(Array.from({ length: p.count }, (_, i) => i)); g.clearGroups();
  return g.scale(unit, unit, unit);
}
/** The openings between `n` spokes, `half` wide each way, the first of them at `from`. */
const between = (n, from, r0, r1, half, steps) => Array.from({ length: n }, (_, i) => {
  const a = from + i / n, d = r => half / r / (2 * PI), arc = (r, s) => Array.from({ length: s + 1 }, (_, k) => [r, a + d(r) + (1 / n - 2 * d(r)) * k / s]);
  return [...arc(r1, steps), ...arc(r0, 1).reverse()];
});
const circle = (r, n) => Array.from({ length: n }, (_, i) => [r, i / n]);
const cog = (n, r0, r1, foot, tip) => Array.from({ length: n }, (_, i) => { const a = i / n, d = (r, w) => w / r / (2 * PI); return [[r0, a - d(r0, foot)], [r1, a - d(r1, tip)], [r1, a + d(r1, tip)], [r0, a + d(r0, foot)], [r0, a + .5 / n]]; }).flat();
/** Half a ring round a pole that lies along x. */
const hoop = (name, R, r) => { const { uv } = PIECES[name]; return skin(Array.from({ length: 5 }, (_, j) => { const b = -j / 4 * PI + PI; return Array.from({ length: 9 }, (_, i) => { const a = i / 8 * PI, d = R + r * sin(b); return [r * cos(b), d * cos(a), d * sin(a), uv[0] + i / 8 * (uv[2] - uv[0]), uv[1] + j / 4 * (uv[3] - uv[1])]; }); })); };

/* ---------- the pieces ---------- */
/** How far the tip of a thorn is bent aside, for one of length 1 lying along x. Rolled over, it is bent less, or the other way. */
export const BEND = .36;
const straight = r => [[0, r], [1, r]];
/** name: [shapes, which paint, how many at first]. */
const pieces = () => ({
  ...Object.fromEntries(Object.entries(BARS).flatMap(([n, bars]) => [
    [`${n}.body`, [length(n, bars), n, 64]], [`${n}.end`, [[card(`${n}.end`, BEAM)], n, 8]], [`${n}.endL`, [[card(`${n}.end`, BEAM, { mirror: true })], n, 8]], [`${n}.curl`, [[card(`${n}.curl`, BEAM)], n, 8]],
  ])),
  'lobby.velvet': [[rod('lobby.velvet', straight(.075), 8)], 'lobby', 48], 'lobby.ball': [[card('lobby.ball', BEAM)], 'lobby', 16],
  'linen.towel0': [[card('linen.towel0', BEAM)], 'linen', 16], 'linen.towel1': [[card('linen.towel1', BEAM)], 'linen', 16], 'linen.ring': [[hoop('linen.ring', .27, .045)], 'linen', 48],
  ...Object.fromEntries(['ballroom.cup', 'ballroom.drop0', 'ballroom.drop1', 'garden.twig0', 'garden.twig1', 'nursery.star', 'nursery.moon'].map(n => [n, [[card(n, BEAM)], n.split('.')[0], 24]])),
  ...Object.fromEntries(['hook', 'pan', 'ladle'].map(n => [`kitchens.${n}`, [[card(`kitchens.${n}`, BEAM)], 'kitchens', 16]])),

  thorn: [[rod('thorn', [[0, .125], [.25, .106], [.45, .084], [.75, .042], [1, .006]], 7, t => BEND * Math.max(0, t - .45) / .55)], 'thorn', 160],
  knife: [[card('knife', LIFT)], 'thorn', 9],
  bracket: [[card('bracket', TRACK)], 'wreck', 8], track: [[card('track', TRACK, { swell: 0 })], 'wreck', 45], cable: [[card('cable', TRACK)], 'wreck', 45], clip: [[card('clip', TRACK)], 'wreck', 27],
  foot: [[card('foot', TROLLEY)], 'wreck', 6], knob: [[card('knob', TROLLEY)], 'wreck', 6], post: [[card('post', TROLLEY)], 'wreck', 6], rod: [[card('rod', TROLLEY)], 'wreck', 3],
  wheel: [[plate('wheel', 1 / 105, circle(105, 24), between(6, 76 / 360, 32, 78, 10, 3), 30)], 'wreck', 12],

  rope: [[rod('rope', straight(1), 7)], 'wreck', 160], bundle: [[card('bundle', WEB, { swell: .12, rows: 6 })], 'wreck', 6], knot: [[card('knot', .5 / 210)], 'wreck', 64],

  gear: [[plate('gear', WORKS, cog(10, 143, 188, 21, 13), between(5, 18 / 360, 46, 110, 17, 5), 44)], 'wreck', 2],
  rack: [[card('rack', 1 / 95)], 'wreck', 28], pawl: [[card('pawl', WORKS)], 'wreck', 2],
  deck: [[card('deck', LIFT, { swell: .3, rows: 4 })], 'wreck', 1], side: [[card('side', LIFT)], 'wreck', 2], slat: [[slat()], 'wreck', 9],
  bar: [[card('bar', LIFT)], 'wreck', 110], beam: [[card('foot-beam', LIFT)], 'wreck', 1], stud: [[card('stud', LIFT)], 'wreck', 48],
  mount: [[card('mount', PACKED)], 'wreck', 1], lamp: [[card('lamp', PACKED, { swell: 0 })], 'lamp', 1],
  trunk: [[card('trunk', PACKED)], 'wreck', 2], case: [[card('case', 1 / 145)], 'wreck', 1], hatbox: [[card('hatbox', 1 / 105)], 'wreck', 1],

  prow: [[card('prow', SHUTTLE, { swell: .3, rows: 6, mirror: true })], 'wreck', 3], prowL: [[card('prow', SHUTTLE, { swell: .3, rows: 6 })], 'wreck', 3], hollow: [[hollow()], 'wreck', 24],
  bobbin: [[rod('bobbin', [[0, .06], [.06, .11, .08], [.065, .17, .1], [.2, .25, .5], [.355, .29, .9], [.5, .31, .5], [.645, .29, .1], [.8, .25, .5], [.935, .17, .9], [.94, .11, .92], [1, .06]], 12)], 'wreck', 3], string: [[card('string', SHUTTLE)], 'wreck', 60],
});
/** The pieces of the shuttle that is shot across, which has its own of each: `fly.` and the name. */
const FLYING = ['prow', 'prowL', 'hollow', 'bobbin', 'thorn', 'string'];
/** One slat of nine, a little proud in the middle. They are one below the other in the picture. */
function slat() {
  const { px, u, v } = spot('slats'), h = (px[3] - px[1]) / SLATS, [a, b] = [px[0], px[2]];
  return skin(Array.from({ length: 6 }, (_, j) => { const k = j / 5, y = -k * h, z = .22 * sin(k * PI); return [a, b].map(x => [x * LIFT, y * LIFT, z, u(x), v(y)]); }));
}
export const SLATS = 9;
/** From one slat's place on its sheet to the next, and from one thorn's worth of a beam to the next. */
export const slatStep = (PIECES.slats.uv[3] - PIECES.slats.uv[1]) / SLATS;
export const turnStep = name => (PIECES[`${name}.body`].uv[2] - PIECES[`${name}.body`].uv[0]) / TURNS;
/** How long the pieces are that are laid end to end. */
export const LONG = { track: 142 * TRACK, cable: 128 * TRACK, prow: 342 * SHUTTLE, hollow: 130 * SHUTTLE, rod: 343 * TROLLEY, bar: 538 * LIFT };
function hollow() { const g = card('hollow', SHUTTLE), p = g.attributes.position; g.translate(-p.getX(0), 0, 0); return g.scale(1 / (130 * SHUTTLE), 1, 1); }

/* ---------- the paint ---------- */
export const SHEETS = ['wreck', ...Object.keys(BARS).map(n => `wreck-${n}`)];
/** Moves where a copy finds itself on the sheet. */
function shifted(m) {
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '// What glows is what is bright and red in the picture.\ntotalEmissiveRadiance *= diffuseColor.rgb * smoothstep(0.03, 0.3, diffuseColor.r);');
     shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 shift;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv += shift;\nvNormalMapUv += shift;'); };
  m.customProgramCacheKey = () => 'shifted';
  return m;
}
/** The same paint, with nothing of it past the walls of the shaft: what flies out of the brick is not seen until it is out. */
function walled(m) {
  const n = m.clone();
  // Wood is brown: what stands still in the shaft is lifted, and this would come up as pale as iron.
  if (m.emissive.r === 0) n.color.setRGB(1.35, 1.05, .82);
  // Its thorns have the light on them already, and more would wash the dark root out of them.
  else n.emissive.multiplyScalar(.55);
  n.onBeforeCompile = shader => {
    m.onBeforeCompile(shader);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAcross;').replace('#include <project_vertex>', '#include <project_vertex>\nvAcross = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).x;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAcross;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (abs(vAcross) > 10.0) discard;');
  };
  n.customProgramCacheKey = () => 'walled';
  return n;
}
/** `maps(sheet)` gives its [colour, relief]. */
export function build(maps) {
  const paint = (sheet, o = {}) => { const [map, normalMap] = maps(sheet); return shifted(new THREE.MeshStandardMaterial({ map, normalMap, roughness: .62, metalness: .25, alphaTest: .45, side: THREE.DoubleSide, normalScale: new THREE.Vector2(1.2, 1.2), ...o })); };
  const wreck = paint('wreck', { color: new THREE.Color(1.7, 1.7, 1.75) });
  const paints = {
    wreck, thorn: paint('wreck', { color: new THREE.Color(.75, .7, .72), emissive: new THREE.Color(2.4, 1.1, .7), roughness: .5, metalness: 0 }), lamp: paint('wreck', { emissive: new THREE.Color(1, .74, .46), metalness: 0 }),
    ...Object.fromEntries(Object.keys(BARS).map(n => [n, paint(`wreck-${n}`, { color: new THREE.Color(1.8, 1.8, 1.85) })])),
  };
  const all = pieces(), shut = new Map();
  const behind = p => shut.get(p) ?? shut.set(p, walled(paints[p])).get(p);
  const flying = Object.entries(pieces()).filter(([name]) => FLYING.includes(name)).map(([name, [shapes, p, room]]) => ({ name: `fly.${name}`, shapes, material: behind(p), room }));
  return [...Object.entries(all).map(([name, [shapes, p, room]]) => ({ name, shapes, material: paints[p], room })), ...flying];
}
