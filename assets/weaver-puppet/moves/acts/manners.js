// How she plays the rest: asleep, talking, and the small business she has with herself.
// Each move: start(s), tick(s), over(s) and end(s) work the game; act(a, s) is the performance (see moves/acting.js).
import * as THREE from 'three';
import { FACE, clamp, during, ease, keys, lerp, over, shiver, SHOTS } from '../acting.js';
import { setWeaverMode } from '../game.js';

const { sin, cos, exp, PI, abs, sign, floor, min, max } = Math;
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), X = V(0, 0);

// ---------------------------------------------------------------- how a performance is written down
//
// As a list of beats: [when, { what changes }]. Whatever a beat does not mention stays as it was, so a thought, a brow and a hand can each
// come in on a time of their own. The puppet eases from one to the next, so a beat is a pose and not a movement.
//   face    a face from FACE, or several by strength: { doubt: .6, weary: .3 }. A new face wipes off whatever was drawn on the last one:
//   brow, knit, tilt, lid, low, in, small, each, jaw, pupil, whisk, eyes (one mood for each)    on top of it, one number or [left, right]
//   look    where her eyes go; 'you' is the little one below, 'us' the audience, wherever her head is turned
//   head, body    the whole pose of each; what is left out is 0
//   shot    where the camera goes; with cut, at once: for a shock, or to be on her face at the turn
//   l, r    her hands, left and right as you see them: at(x, y, z), or null to let the game have them. leg: { 1: at(..) } is any other
const DRAWN = ['brow', 'knit', 'tilt', 'lid', 'low', 'in', 'small', 'each', 'jaw', 'pupil', 'whisk', 'eyes'];
const both = x => (Array.isArray(x) ? x : [x, x]);
const add = (to, x) => { const [l, r] = both(x); to[0] += l; to[1] += r; };
const at = (x, y, z, more) => ({ to: [x, y, z], on: 'body', ...more });

/** Her eyes are glass and a long way off, so her head and her brows always go a little of the way with them. */
function lean(a) { const [x, y] = a.look; a.head.yaw += x * .3; a.head.pitch += y * .16; a.look = [x * .8, y * .85]; add(a.browY, y * .05); }

function play(a, s, beats) {
  a.browTilt = [0, 0]; a.browY = [0, 0]; a.browIn = 0; a.lid = [0, 0]; a.glow = 0; a.mood = 'calm'; a.blink = false;   // the face is all ours
  const n = {};
  for (const [when, b] of beats) { if (when > s.time) break; if ('face' in b) for (const k of DRAWN) delete n[k]; Object.assign(n, b); if (b.shot) n.since = b.cut ? when : -9; }
  const faces = typeof n.face === 'string' ? { [n.face]: 1 } : n.face ?? {}; for (const f in faces) FACE[f](a, faces[f]);
  if (n.brow) add(a.browY, n.brow); if (n.knit) add(a.browTilt, n.knit); if (n.tilt) add(a.lidTilt, n.tilt); if (n.lid) add(a.lid, n.lid); if (n.low) add(a.low, n.low); if (n.jaw) add(a.jaw, n.jaw);
  a.browIn += n.in ?? 0; a.small += n.small ?? 0; a.whisk += n.whisk ?? 0; a.pupil = n.pupil ?? min(a.pupil, .5); if (n.each) a.each = [...n.each]; if (n.eyes) a.tints = n.eyes;
  if (n.mood) a.mood = n.mood; if (n.glow !== undefined) a.glow = n.glow; if (n.blink !== undefined) a.blink = n.blink;
  Object.assign(a.head, n.head); Object.assign(a.body, n.body); a.squash = n.squash ?? 0;
  if (n.shot) a.shot = n.shot; a.cut = s.time - n.since < .05; if (n.brisk) a.brisk = n.brisk; if (n.palp) a.palp = n.palp;
  const { yaw } = typeof a.shot === 'string' ? SHOTS[a.shot] : a.shot, eye = l => (l === 'us' ? [clamp(yaw - a.head.yaw - a.body.yaw, -.7, .7), .06 - a.head.pitch - a.body.pitch] : l === 'you' ? [-a.head.yaw * .7, -.62 - a.head.pitch * .6] : l);
  if (n.look) a.look = [...eye(n.look)]; if (n.lookSmall) a.lookSmall = [...eye(n.lookSmall)];
  lean(a);
  for (const [i, h] of [[0, n.l], [4, n.r], ...Object.entries(n.leg ?? {})]) a.hand[i] = h ? { ...h, to: [...h.to] } : null;
  return n;
}
/** Lids down at these times, the eyes not quite together. */
function blinks(a, t, times, long = .16) { for (const at of times) for (let i = 0; i < 8; i++) { const u = (t - at - (i % 4) * .025 - (i > 3 ? .02 : 0)) / long; if (u > 0 && u < 1) a.each[i] = max(a.each[i], sin(u * PI) ** .4); } }
/** Up and down again once, from time a: for a nod, a tap, a hop. */
const once = (t, a, long) => { const u = (t - a) / long; return u > 0 && u < 1 ? sin(u * PI) : 0; };
/** Her jaws and whiskers when she talks. */
const chatter = (a, t, k) => { const j = max(0, sin(t * 21) * .6 + sin(t * 13.3 + 1) * .6) * k; a.jaw[0] += j * .2; a.jaw[1] += j * .16; a.whisk += j * .5; a.head.y += j * .025; };

// one eye alone: great, then three small, on the left and on the right
const ONE = i => Array.from({ length: 8 }, (_, j) => (j === i ? 0 : 1));

// Her eyes sit a little above the middle, and her hands have the room below. Wide when the hands tell it, close when the face does.
const NEAR = { ...SHOTS.bust, at: [.16, -1.12, .6], tall: 4.1, wide: 3.35, yaw: -.26 };
const CLOSE = { ...SHOTS.face, at: [0, -1.24, .8], tall: 2.4, wide: 2.05 };
const MID = { ...SHOTS.bust, at: [.1, -1.15, .5], tall: 5.4, wide: 4.6 };

/** She hangs quite still, does nothing of the game's, and performs for so long. */
const mime = (length, act, more = {}) => ({
  start(s) { setWeaverMode(s.sim, 'perch'); more.start?.(s); }, over: s => s.time > length,
  tick(s) { s.rig.temper.nextManner = 9; }, act,
});

// ---------------------------------------------------------------- asleep

// Seven eyes sleep and one small one keeps watch. Her own snore wakes her.
const WATCH = 3, SNORT = 5.5;
const SLEEP = [
  [0, { shot: { ...MID, at: [0, -.7, .4] }, face: 'weary', blink: false, mood: 'hope', brisk: .7, each: ONE(WATCH), look: [0, 0], head: { pitch: -.12, roll: .1 } }],
  [.7, { look: [-.6, .1], brisk: 1 }], [1.4, { look: [.65, .15] }], [1.5, { shot: CLOSE }], [2.1, { look: [0, .2] }],
  [2.7, { each: ONE(WATCH).map(x => x || .55), look: [0, -.5] }], [3.1, { each: ONE(WATCH), look: 'us', pupil: .3 }],                    // nods off on duty, and did anyone see
  [3.6, { each: ONE(9), brow: [.1, .13], knit: -.2, mood: 'joy', head: { roll: -.22, yaw: .2, pitch: -.1 }, whisk: .5, jaw: [.05, .1] }],      // a dream
  [SNORT - .7, { head: { roll: .05, pitch: .18 }, brow: .12, whisk: .9, jaw: .3 }],                                                         // the snore that does it
  [SNORT, { face: 'startled', each: ONE(9), brow: .02, brisk: 3, head: { pitch: .1, y: .12 }, mood: 'fear', pupil: .2, look: [0, .1] }],
  [SNORT + .28, { each: ONE(WATCH) }], [SNORT + .5, { each: [1, 1, 1, 0, 0, 1, 1, 1], brow: [.02, .17] }],
  [SNORT + .74, { each: [1, 1, 0, 0, 0, 0, 1, 1] }], [SNORT + .81, { each: [1, 0, 0, 0, 0, 0, 0, 1] }], [SNORT + .88, { each: [1, 0, 0, 0, 0, 0, 0, 0] }], [SNORT + 1, { each: ONE(9).fill(0), brow: .1 }],
  [SNORT + 1.12, { jaw: .3, head: { pitch: .15, y: .15, z: -.1 }, body: { y: .22, pitch: -.1 }, look: [-.65, 0], l: at(-1.5, -1, 1.7, { point: [-.3, 1, .2], rate: 24 }), r: at(1.5, -1.1, 1.7, { point: [.3, 1, .2], rate: 24 }) }],
  [SNORT + 1.42, { look: [.65, 0], head: { yaw: .2, pitch: .1, y: .15, z: -.1 } }], [SNORT + 1.68, { look: [-.5, -.1], head: { yaw: -.2, pitch: .1, y: .15, z: -.1 } }],
  [SNORT + 1.95, { shot: NEAR, look: 'us', head: { pitch: .05, y: .1, z: -.08 }, brisk: 2 }],                                                              // you have been there the whole time
  [SNORT + 2.75, { face: {}, brisk: 1, mood: 'shame', lid: .3, brow: .07, look: [.55, .3], head: { pitch: .22, roll: .08, yaw: .12 }, body: {}, l: null, r: at(.95, -2.0, 1.7, { point: [-.6, .6, -.3] }) }],
  [SNORT + 3.3, { r: at(.3, -1.95, 1.5, { point: [-.6, .5, -.5] }), look: [.5, .1] }],                                                        // wipes her mouth
  [SNORT + 3.95, { r: at(1.15, -1.0, 1.3, { point: [-.5, .6, -.4] }), mood: 'calm' }], [SNORT + 4.5, { look: 'us', lid: [.38, .3], brow: [.02, .14], head: { pitch: .16, roll: -.06 } }],
  [SNORT + 5.2, { r: null, look: [-.2, 0], lid: .12, brow: .03, head: {} }],
];

// ---------------------------------------------------------------- gossip

const TALK = [
  [0, { shot: NEAR, look: 'you', head: { pitch: -.1 } }],
  [.35, { look: 'us', brow: [.14, .03], low: .12 }], [.75, { head: { yaw: -.42, pitch: -.03 }, look: [-.5, .1], brisk: 1.6 }], [1.3, { head: { yaw: .45, pitch: -.03 }, look: [.5, .1] }],    // nobody about
  [1.85, { face: { pleased: .5 }, mood: 'spite', brisk: 1, look: 'us', brow: [.05, .13], lid: .16, head: { roll: .2, pitch: -.12, yaw: -.12, z: .2 }, body: { pitch: .2, yaw: -.1 }, r: at(.62, -2.35, 1.75, { point: [-.45, 1, 0] }) }],
  [2.6, { l: at(-.55, -2.95, 1.5, { point: [.75, -.7, 0] }), look: 'you' }], [2.95, { look: 'us', knit: [-.1, .15] }], [3.3, { l: at(-.9, -2.35, 1.7, { point: [-.3, .7, .4] }) }],
  [3.85, { face: 'startled', mood: 'fear', brisk: 2.4, l: at(-.12, -1.98, 1.62, { point: [.7, .55, -.3], rate: 26 }), r: at(1.3, -1.6, 1.7, { point: [.4, 1, .2] }), look: 'us', body: { pitch: -.05 }, head: { pitch: .06, y: .06 } }],   // did I say that
  [4.45, { look: [-.55, 0], brisk: 1.4 }], [4.75, { look: [.55, 0] }], [5.05, { look: 'us', brow: .06, low: .32, mood: 'joy' }],
  [5.4, { face: 'pleased', low: .1, lid: .12, mood: 'joy', brisk: 1, body: { pitch: .24, yaw: -.12 }, head: { roll: -.2, pitch: -.12, yaw: -.1, z: .25 }, l: at(-.72, -2.3, 1.75, { point: [.45, 1, 0] }), r: at(1.15, -2.2, 1.9, { point: [.2, 1, .3] }) }],
  [6.9, { shot: CLOSE, cut: true, face: 'startled', brisk: 2.4, mood: 'shame', look: 'you', head: { pitch: -.18, roll: -.05 }, body: { pitch: .1 } }],                    // you heard
  [7.8, { shot: NEAR, brisk: 1, l: null, face: 'pleased', low: .14, brow: .05, mood: 'fond', head: { pitch: -.15, roll: .24 }, r: at(1.0, -2.45, 1.8, { point: [.1, 1, .2] }) }],
  [8.9, { look: 'us', lid: [.35, .2], brow: [-.05, .12], head: { pitch: -.08, roll: .12 } }], [9.6, { r: null, face: {}, mood: 'calm', head: {} , body: {} }],
];

// ---------------------------------------------------------------- the wall

// A pane of glass, seen at an angle: glass(u, y, d) is a place on it, u along and y up, and d short of it.
const TURN = .32, flat = (u, y, d = 0, more) => ({ to: [-.1 + u * cos(TURN) - d * sin(TURN), y, 2.8 - u * sin(TURN) - d * cos(TURN)], on: 'stage', point: [sin(TURN) * .55, .8, cos(TURN) * .55], rate: 26, damp: .85, ...more });
/** One pat: up to it, a dead stop, a little back off it, and there it stays. */
const pat = (t, hand, u, y) => [[t - .2, { [hand]: flat(u, y, .9) }], [t, { [hand]: flat(u, y, 0, { rate: 40 }) }], [t + .11, { [hand]: flat(u, y, .2, { rate: 34 }) }], [t + .22, { [hand]: flat(u, y) }]];
const inOrder = list => list.sort((a, b) => a[0] - b[0]), KNOCK = [4.5, 4.72, 4.94], ON = [sin(TURN), .12, cos(TURN)], GLASS = { ...MID, on: 'stage', at: [.12, -1.2, .8], wide: 4.9, yaw: -.46 };
const TUCKED = { 1: { to: [-2.9, .9, -1.8], on: 'stage', point: [-.2, 1, -.3], rate: 8 }, 5: { to: [2.7, 1.3, -2.2], on: 'stage', point: [.2, 1, -.3], rate: 8 } };   // out of the way of her hands
const WALL = inOrder([
  [0, { shot: GLASS, leg: TUCKED, look: [.3, .1], brow: .03, body: { yaw: .1 } }], [.3, { look: 'us', head: { z: -.08 } }],
  [.55, { head: { z: .5, y: -.02, pitch: -.05 }, body: { pitch: .16, yaw: .16 }, brisk: 1.3 }],                                                       // comes over to say something
  [.8, { brisk: 3, face: 'startled', lid: .5, whisk: .4, head: { z: .05, pitch: .18, y: .1 }, body: { pitch: -.08, yaw: .16 } }],                       // with her nose
  [1.0, { lid: 0, look: [0, .1] }], [1.2, { brisk: 1.2, face: 'doubt', head: { roll: .16, z: -.05 }, body: { yaw: .2 }, look: [.45, -.05] }],
  ...pat(1.55, 'r', 1.75, -1.3), ...pat(2.0, 'r', 1.75, -1.3), [2.02, { brow: .05 }],
  [2.15, { look: [-.45, -.1], head: { roll: -.12 } }], ...pat(2.45, 'l', -2.7, -1.6),
  [2.75, { look: [.6, .2], head: { yaw: .1, roll: .08 }, body: { x: .15, yaw: .2, y: .06 } }], ...pat(2.95, 'r', 2.2, -.5), ...pat(3.35, 'l', -2.3, -2.6),
  [3.55, { look: [-.6, .3], head: { yaw: -.15, roll: -.08, pitch: .08 }, body: { x: -.15, yaw: .12, y: .08 }, mood: 'hope' }], ...pat(3.75, 'l', -3.2, -.9),            // all the way along, and up
  [4.1, { brisk: 1.4, l: null, face: { doubt: .6 }, look: [.4, -.2], head: { roll: .06 }, body: { yaw: .18 }, r: flat(1.15, -1.9, .6, { point: ON, rate: 34 }) }],
  [5.2, { brisk: 1, r: flat(1.55, -1.1), head: { yaw: .5, roll: .3, z: .42, x: -.1 }, body: { pitch: .1, yaw: .16 }, look: [-.3, .5], lid: [.3, .1], brow: [.02, .12], small: .5 }],       // is anyone in
  [6.1, { shot: { ...CLOSE, on: 'stage', at: [.2, -1.25, 1], tall: 3, wide: 2.9 }, face: { startled: .4 }, pupil: .66, low: .2, mood: 'joy', look: 'us', head: { z: .55, pitch: -.02 }, body: { pitch: .14 }, r: flat(.95, -1.5), l: flat(-1.75, -1.5) }],              // you are
  [7.0, { shot: GLASS, face: 'pleased', mood: 'fond', low: .1, brow: [.12, 0], lid: [.2, .3], body: { pitch: .2, roll: .1, x: -.1 }, head: { roll: -.3, z: .25, pitch: -.1 }, r: flat(1.55, -1.2), l: { to: [-1.0, -2.75, 1.5], on: 'body', point: [.85, .2, 0] } }],   // she always wanted a wall
  [8.1, { r: flat(1.55, -1.34, -.14), look: [.55, 0], brow: [0, .1], lid: 0 }], [8.4, { look: 'us', low: .25, brow: [.12, .12] }],
  [8.7, { face: 'startled', jaw: .25, mood: 'fear', brisk: 2.2, body: { pitch: .54, z: .6, y: -.36, roll: .14 }, head: { pitch: -.2, z: .3 }, look: 'us', r: flat(1.7, -.9, -1.6, { point: [.3, .6, .8] }), l: { to: [-1.9, -.7, 2.6], on: 'body', point: [-.3, 1, .4] } }],
  [9.35, { brisk: 1.4, face: 'doubt', mood: 'calm', body: { pitch: -.06, yaw: .15 }, head: { z: -.1, roll: .1 }, look: [.35, 0], l: null, r: flat(1.15, -1.8, .6, { point: ON }) }],
  [9.75, { r: flat(1.15, -1.8, -.6, { point: ON, rate: 12 }), brow: .06 }], [10.05, { r: flat(1.15, -1.8, .4, { point: ON }) }], [10.25, { r: flat(1.15, -1.8, -.6, { point: ON }) }],
  [10.6, { shot: CLOSE, face: 'weary', look: 'us', lookSmall: 'us', head: { pitch: -.04 }, body: {}, brisk: .8, r: flat(1.15, -1.8, -.3, { point: ON }) }], [11.7, { r: null }],
]);

// ---------------------------------------------------------------- the sheet

const hold = (x, y, z, more) => ({ to: [x, y, z], on: 'body', point: [x < 0 ? .8 : -.8, -.6, .1], rate: 17, damp: .7, ...more });
const LINEN = { ...NEAR, tall: 5.2, wide: 3.9, at: [.1, -1.75, .6] };
const pairOf = (x, y, z, more) => ({ l: hold(-x, y, z, more), r: hold(x, y, z, more) });
const FOLD = [
  [0, { shot: LINEN, ...pairOf(.3, -2.7, 1.5), look: [0, -.6], head: { pitch: -.1 } }],
  [.55, { ...pairOf(.5, -1.9, 1.7), head: { pitch: .12 }, body: { y: .15 } }], [.85, { ...pairOf(1.35, -2.65, 1.8, { rate: 26, damp: .5 }), brisk: 1.8, head: { pitch: -.12 }, body: { y: -.1 } }],                    // shaken out
  [1.35, { brisk: 1, face: 'pleased', mood: 'fond', look: 'us', head: { pitch: .06, roll: .08 }, body: {} }],
  [2.1, { face: { doubt: .3 }, mood: 'calm', look: [0, -.5], head: { pitch: -.12 }, ...pairOf(.16, -2.65, 1.8) }], [2.75, { ...pairOf(.72, -2.65, 1.8) }],                        // edge to edge
  [3.25, { face: 'doubt', look: [.3, -.6], head: { roll: .16, pitch: -.15 } }],                                                                                    // that corner
  [3.75, { ...pairOf(.72, -2.4, 1.8, { rate: 30 }), brisk: 1.6 }], [3.9, { ...pairOf(.76, -2.75, 1.8, { rate: 30 }) }], [4.2, { look: [-.3, -.6], head: { roll: -.18, pitch: -.15 }, brow: [.1, .1] }],   // now this one
  [4.65, { face: 'cross', mood: ['calm', 'anger', .7], look: [0, -.6], head: { pitch: -.1 } }], [4.8, { ...pairOf(.72, -2.3, 1.8, { rate: 32 }) }], [4.94, { ...pairOf(.8, -2.8, 1.8, { rate: 32 }) }], [5.08, { ...pairOf(.72, -2.3, 1.8, { rate: 32 }) }], [5.22, { ...pairOf(.78, -2.75, 1.8, { rate: 32 }) }],
  [5.5, { ...pairOf(.14, -2.6, 1.8) }], [5.95, { ...pairOf(.5, -2.6, 1.8) }],
  [6.5, { brisk: .9, face: {}, mood: 'calm', ...pairOf(.55, -2.35, 2.5), body: { pitch: -.12 }, head: { pitch: -.05, z: -.12, roll: .1 }, look: [0, -.45] }], [7.0, { shot: { ...CLOSE, tall: 2.7, wide: 2.4, at: [0, -1.4, .8] }, brow: [.17, -.05], lid: [0, .3], head: { pitch: -.05, z: -.12, roll: .2 } }],   // arm's length
  [7.75, { look: 'us' }],
  [8.4, { shot: LINEN, brisk: 1.8, face: 'cross', mood: 'anger', look: [0, -.5], body: {}, head: { pitch: -.15 } }],
  [9.45, { face: 'startled', mood: 'calm', brow: -.08, look: [-.6, 0], ...pairOf(.13, -2.5, 1.7) }], [9.72, { look: [.6, 0] }],
  [9.95, { shot: NEAR, brisk: 1, face: 'pleased', mood: 'fond', look: 'us', low: .1, brow: .05, head: { roll: .24, pitch: -.03 }, r: { to: [1.55, .1, -1.0], on: 'body', rate: 15, point: [-.5, .4, -.7] }, l: at(-.45, -2.35, 1.6, { point: [.6, .6, 0] }) }],
  [11.05, { look: [.45, -.65], brow: .12, low: -.1 }], [11.55, { look: 'us', brow: .05, low: .16 }],
];
const FOLDED = 2.55, FOLDED2 = 5.8, LET_GO = 10.9;
function linen(s) {
  const g = new THREE.PlaneGeometry(1, 1, 28, 20), m = new THREE.Mesh(g, s.mats.linen), p = g.attributes.position, ball = V(0, 0), put = V(0, 0), rnd = i => { const x = sin(i * 12.9898) * 43758.5; return x - floor(x); };
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; s.stage.add(m); let fall = 0, speed = 0;
  s.props = ({ feet }, dt) => {
    const t = s.time, a = feet[0], b = feet[4], far = a.distanceTo(b); m.visible = t > .45;
    // how long it hangs, how much smaller it has been made, which corner will not lie down, and how crumpled it is
    const tall = keys(t, [[.4, .1], [.85, .5], [1.05, 2.1, 'out'], [FOLDED2 - .3, 2.1], [FOLDED2 + .3, 1.15]]), wide = t < FOLDED ? 2.8 : t < FOLDED2 ? 1.5 : 1.1, snap = shiver(t, .9, 2, .7) + .6 * shiver(t, 3.9, 2, .5) + .8 * shiver(t, 4.9, 4, .8);
    const corner = keys(t, [[2.7, 0], [3.0, .55, 'over'], [3.78, .55], [3.95, -.6, 'over'], [4.8, -.6], [5.1, .5], [5.5, .5], [6.2, .75, 'over']]), both2 = over(t, 5.9, 6.3), ball1 = over(t, 8.45, 9.25), slack = max(0, 1 - far / wide);
    ball.copy(a).lerp(b, t < 9.8 ? .5 : 1); ball.y -= .1; if (t > LET_GO) { speed += 26 * dt; fall += speed * dt; ball.y -= fall; }
    if (t > LET_GO && !s.fell) s.fell = ball.clone(); if (s.fell) ball.set(s.fell.x, s.fell.y - fall, s.fell.z);
    for (let j = 0; j <= 20; j++) for (let i = 0; i <= 28; i++) {
      const u = i / 28, v = j / 20, k = j * 29 + i, sag = sin(u * PI) * slack * .75, flop = corner > 0 ? u ** 4 * corner : (1 - u) ** 4 * -corner, flop2 = both2 * (.35 * (1 - u) ** 5 + .2 * sin(u * 9));
      put.set(a.x + (b.x - a.x) * u + (flop * sign(corner) * .5 - flop2 * .4) * v * v, a.y + (b.y - a.y) * u - sag * (1 - v * .3) - v * (tall + flop + flop2),
        a.z + (b.z - a.z) * u + sin(u * PI * (3 + slack * 4) + t * 1.5) * (.03 + slack * .14) * (.3 + v) + sin(v * 6 - t * 24) * .3 * snap * v + (flop + flop2) * .5 * v);
      if (ball1) { const q = v * PI, w = u * 2 * PI, r = .27 * (1 + .22 * sin(w * 2 + q * 5) * sin(q * 3 + 1) + .16 * sin(w * 5 - q * 7) + .3 * (rnd((i % 28 >> 2) + (j >> 2) * 40) - .5)); put.lerp(X.set(ball.x + sin(q) * cos(w) * r, ball.y + cos(q) * r, ball.z + sin(q) * sin(w) * r), ball1); }
      p.setXYZ(k, put.x, put.y, put.z);
    }
    p.needsUpdate = true; g.computeVertexNormals();
  };
}

// ---------------------------------------------------------------- about so big

const gap = (x, y = -2.55, z = 1.5, more) => ({ l: at(-x, y, z, { point: [.95, .1, .1], rate: 18, damp: .6, ...more }), r: at(x, y, z, { point: [-.95, .1, .1], rate: 18, damp: .6, ...more }) });
const BIGGER = [
  [0, { shot: NEAR, look: 'you', head: { pitch: -.12 } }], [.45, { look: 'us', face: { pleased: .5 }, brow: [.1, .02] }],
  [.8, { ...gap(.8, -2.2) }], [1.05, { ...gap(.42), look: 'us', head: { roll: .1, pitch: -.05 } }],                                                    // so big
  [2.0, { look: [0, -.4], brow: [-.02, .1] }],
  [2.45, { ...gap(.3) }], [2.62, { shot: MID, ...gap(1.05), look: 'us', face: 'pleased', head: { roll: -.12, pitch: .02 }, body: { y: .05 }, mood: 'joy' }],      // no: so big
  [3.75, { brow: .1 }], [3.9, { ...gap(.8, -2.7), body: { y: -.12 } }],
  [4.12, { shot: { ...SHOTS.body, at: [0, -1.7, .3], tall: 6.6, wide: 8.6 }, brisk: 1.6, l: at(-4.0, -3.7, 1.5, { point: [-.8, -.45, .1], rate: 20, damp: .5 }), r: at(4.0, -3.7, 1.5, { point: [.8, -.45, .1], rate: 20, damp: .5 }), face: 'startled', jaw: .16, low: .2, pupil: .62, mood: 'hope', body: { y: .25, pitch: -.1 }, head: { pitch: .24 }, look: 'us' }],                                      // it was enormous, and will not go in the picture
  [5.55, { brisk: 1, look: 'you', head: { pitch: .1 }, jaw: 0 }], [6.0, { shot: MID, face: 'doubt', mood: 'calm', head: { pitch: -.15, yaw: -.1 }, look: [-.65, .1], body: {} }], [6.35, { look: [.65, .1], head: { pitch: -.1, yaw: .15 } }], [6.7, { look: 'you', head: { pitch: -.2 } }],
  [6.95, { ...gap(1.3, -2.2) }], [7.35, { ...gap(1.0) }], [7.7, { shot: NEAR, ...gap(.6) }], [8.05, { ...gap(.26, -2.65), head: { pitch: -.3, z: .12 }, lid: [0, .5], low: [0, .3] }],                       // ah
  [9.0, { shot: { ...CLOSE, tall: 3.5, wide: 2.9, at: [.2, -1.5, .8] }, face: { sorry: .45, pleased: .6 }, brisk: .7, mood: 'fond', look: 'you', head: { pitch: -.24, roll: .2 }, l: at(-.42, -2.75, 1.5, { point: [.8, .4, .3], rate: 8 }), r: at(.42, -2.75, 1.5, { point: [-.8, .4, .3], rate: 8 }) }],
  [10.9, { l: null, r: null, face: {}, mood: 'calm', head: {} }],
];

// ---------------------------------------------------------------- the waltz

// Her two front legs do the steps, with everything else tucked up out of the way. Then they are arms, and there is somebody in them.
const toe = (x, y, z, more) => ({ to: [x, y, z], on: 'stage', rate: 30, damp: .85, point: [0, -1, .05], ...more }), TUCK = { 1: toe(-2.1, 1.2, -2.2, { point: [.2, 1, -.3], rate: 9 }), 5: toe(2.1, 1.2, -2.2, { point: [-.2, 1, -.3], rate: 9 }), 2: toe(-2.5, 3, -1.6, { point: [.2, 1, 0], rate: 9 }), 6: toe(2.5, 3, -1.6, { point: [-.2, 1, 0], rate: 9 }) };
// where each foot goes, and when it gets there
const LEFT = [[0, -1.05], [.85, -2.1], [1.65, -1.05], [2.55, .8]], RIGHT = [[0, 1.05], [1.25, .1], [2.1, 2.1], [3.0, -.4]], FEET = -4.35, TREAD = 3.0, SHUT = 4.75, EMPTY = 8.4;
const step = (t, list) => { let i = 0; while (i < list.length - 1 && t > list[i + 1][0]) i++; const [, x] = list[i], next = list[i + 1]; if (!next) return [x, 0]; const k = clamp((t - next[0] + .3) / .3); return [lerp(x, next[1], ease(k)), sin(k * PI) * .55]; };
const BALL = { ...MID, on: 'stage', at: [.1, -2.0, .4], tall: 6.6, wide: 4.9 }, HELD = { ...MID, on: 'stage', at: [-.1, -1.25, .4], tall: 6, wide: 5.7 };
const WALTZ = [
  [0, { shot: BALL, look: [-.3, -.62], face: { doubt: .35, cross: .25 }, head: { pitch: -.12 }, leg: TUCK }],
  [.55, { body: { x: -.3, roll: .1 }, look: [-.5, -.5], head: { pitch: -.12, roll: .06 } }], [.95, { body: { x: -.18 }, look: [0, -.6] }], [1.35, { body: { x: -.05, roll: .03 }, look: [-.3, -.55] }],
  [1.8, { body: { x: .3, roll: -.1 }, look: [.5, -.5], face: { pleased: .5 }, head: { pitch: -.1, roll: -.06 } }], [2.25, { body: { x: .2 }, brow: .08 }], [2.6, { look: 'us', head: { pitch: .04 }, low: .15 }],   // she has got it
  [TREAD, { brisk: 3, face: 'startled', mood: 'fear', jaw: .25, body: { y: -.4, roll: .16, x: .12 }, head: { pitch: .16, y: .12, roll: -.12 }, look: [0, .2], squash: .5 }],                                    // on her own foot
  [TREAD + .2, { brisk: 1.8, face: 'sorry', lid: [1, .3], body: { y: .12, roll: -.08 }, head: { roll: -.2 }, squash: -.15 }],
  [TREAD + .6, { brisk: 1.2, face: 'doubt', mood: 'calm', look: [.2, -.65], head: { pitch: -.2 }, squash: 0, body: {} }],                                                                                      // and why will it not come up
  [TREAD + 1.12, { brisk: 2, face: 'cross', mood: ['calm', 'anger', .7] }],
  [SHUT - .35, { brisk: .8, face: 'weary', mood: 'calm', look: [0, -.3], head: {}, body: { y: -.05 } }],
  [SHUT, { shot: HELD, brisk: .8, face: { sorry: .35 }, lid: 1, mood: 'fond', brow: .08, head: { roll: .4, yaw: -.05, pitch: -.08, x: .08 } }],                                                         // a head on a shoulder
  [SHUT + .1, { l: at(-3.3, -.4, 1.5, { point: [-.5, 1, .1], rate: 7 }), r: at(.75, -2.35, 1.8, { point: [-1, .2, .1], rate: 7 }) }],
  [EMPTY - .7, { shot: CLOSE }],
  [EMPTY, { brisk: 1.3, face: { sorry: .2 }, brow: .1, each: [0, 1, 1, 1, 1, 1, 1, 1], look: [.1, .25], body: {}, head: { roll: .3, yaw: .08 } }],
  [EMPTY + .55, { each: ONE(9).fill(0), brow: .16, look: [.1, .3], pupil: .34, head: { roll: .1, pitch: .06 } }],                                                                                            // nobody
  [EMPTY + 1.0, { look: [-.55, .3], head: { yaw: -.12 } }], [EMPTY + 1.4, { look: [.3, -.5], head: { yaw: .06, pitch: -.1 } }],
  [EMPTY + 1.75, { brisk: .6, face: 'sorry', mood: 'sorrow', look: [0, -.5], head: { pitch: -.14 }, l: at(-1.1, -1.9, 1.7, { point: [.2, 1, 0], rate: 4 }), r: at(.4, -2.5, 1.6, { point: [-1, .3, 0], rate: 4 }) }],
  [EMPTY + 2.3, { lid: .84, tilt: 0, brisk: 1, head: { roll: .34, pitch: .04 } }],                                                                                                                              // tries to go back
  [EMPTY + 3.0, { lid: .1, brisk: .6, look: 'you', head: { pitch: -.24, roll: .04 }, l: at(-.2, -2.5, 1.6, { point: [.85, .25, 0], rate: 4 }), r: at(.3, -2.45, 1.6, { point: [-.85, .15, 0], rate: 4 }) }],
];

// ---------------------------------------------------------------- her best leg

const LEG = (x, y, z, more) => ({ l: at(x, y, z, { point: [.35, -1, .1], rate: 9, ...more }) });
const VAIN = [
  [0, { shot: { ...NEAR, tall: 4.6, wide: 3.7, at: [-.1, -1.4, .6] }, look: [-.4, -.5], head: { yaw: -.1, pitch: -.08 } }], [.2, { ...LEG(-1.0, -3.1, 1.9), face: { pleased: .7 }, brow: [.1, .02] }],
  [.85, { ...LEG(-1.5, -2.9, 1.8, { point: [0, -1, .3] }), head: { roll: .22, yaw: -.15 }, look: [-.5, -.45], mood: 'joy' }], [1.5, { ...LEG(-.8, -3.05, 2.0, { point: [.6, -1, 0] }), head: { roll: -.2, yaw: -.05 }, look: [-.35, -.6] }],
  [2.1, { look: 'us', lid: [.2, .35], brow: [.03, .13], head: { roll: -.08, pitch: .05 } }],                                                          // well, look at it
  [2.75, { shot: { ...CLOSE, tall: 3.6, wide: 3, at: [-.4, -1.7, .9] }, brisk: 2, face: 'doubt', mood: 'calm', pupil: .24, ...LEG(-.85, -3.6, 1.9, { point: [.6, -1, .1] }), look: [-.4, -.62], head: { pitch: -.2, yaw: -.12, x: .1 } }],     // what is that
  [3.2, { brisk: 1.4, head: { pitch: -.34, yaw: -.18, z: .2, x: .12 }, face: 'cross', lid: .1, mood: 'spite', look: [-.3, -.5] }],
  [3.65, { jaw: .3, brow: .06, r: at(.3, -3.0, 3.3, { point: [-.9, .1, -.2] }) }],                                                                              // breathes on it
  [4.0, { jaw: 0, r: at(-1.3, -3.1, 3.1, { point: [-1, .1, -.3], rate: 26 }) }],
  [5.1, { shot: { ...NEAR, tall: 4.6, wide: 3.7, at: [-.1, -1.4, .6] }, brisk: 1, face: 'pleased', pupil: .7, mood: 'hope', ...LEG(-1.6, -2.9, 1.8, { point: [0, -1, .2] }), r: at(.5, -2.6, 2.9, { point: [-.8, .4, 0] }), look: [-.6, -.45], head: { roll: .16, yaw: -.15, z: -.05 } }],
  [5.8, { ...LEG(-.55, -3.15, 1.9, { point: [.5, -1, 0] }), brisk: .8, mood: 'fond', face: { sorry: .2 }, lid: 1, brow: .06, head: { roll: -.18, pitch: -.05 } }],
  [7.7, { shot: CLOSE }], [8.0, { brisk: 1.3, each: [0, 1, 1, 1, 1, 1, 1, 1], lid: 0, look: 'us' }], [8.9, { brow: [.18, .02], pupil: .4 }],                              // yes?
  [10.6, { each: ONE(9), brisk: .6, brow: .06, head: { roll: -.28, pitch: .06 } }],
  [11.6, { l: null, r: null, face: {}, head: {}, mood: 'calm', shot: NEAR }],
];

// ---------------------------------------------------------------- the beds

const BED = i => -1.35 + i * .52, BEDS = 6, ROW = -2.95, FIRST = 1.45, EACH = .45, MISS = 4.45, AGAIN = 6.55, QUICK = .18, THIRD = 8.15, reach = x => [-.75 + .25 * x, -.5, .05];   // her elbow stays under her chin
const COUNT = [
  [0, { shot: NEAR, look: [-.4, -.5] }], [.25, { look: 'us', face: { pleased: .5 }, mood: 'fond', l: at(-.1, -2.0, 1.62, { point: [.25, 1, 0] }), head: { roll: .1 } }], [1.05, { shot: { ...MID, at: [.1, -1.35, .5], tall: 5, wide: 4.2 }, l: at(-1.6, -2.3, 1.2) }],     // hush
  [FIRST + 3 * EACH, { shot: { ...MID, at: [.75, -1.45, .5], tall: 5.2, wide: 4.4 } }],
  [FIRST + BEDS * EACH + .12, { brow: [.1, .1] }],
  [MISS + .15, { brisk: 1.6, face: 'startled', pupil: .3, jaw: -.1, mood: 'calm', look: [.35, -.5], head: { yaw: .15, pitch: -.12 } }], [MISS + .7, { shot: CLOSE, cut: true, face: 'doubt', look: [.55, -.3] }],
  [MISS + 1.75, { shot: { ...MID, at: [.1, -1.35, .5], tall: 5, wide: 4.2 }, look: [-.55, -.45], head: { yaw: -.25, pitch: -.12 }, brisk: 1.4 }],
  [AGAIN, { face: { sorry: .5, startled: .3 }, mood: ['calm', 'fear', .4] }],
  [AGAIN + BEDS * QUICK + .1, { brisk: 2, face: { startled: 1, sorry: .7 }, mood: 'fear', head: { yaw: .2, y: .06, pitch: -.05 } }],
  [THIRD, { shot: CLOSE, r: at(.55, -2.1, 1.6, { point: [-.5, .8, 0] }), l: at(-.55, -2.1, 1.6, { point: [.5, .8, 0] }) }],
  [THIRD + 1.3, { brisk: .5, face: { sorry: .8 }, pupil: .26, look: [0, 0], mood: ['fear', 'hollow', .6], head: { y: .04 } }],
  [THIRD + 2.0, { look: 'you', brisk: .45, head: { pitch: -.3 } }], [THIRD + 2.7, { face: { weary: .5 }, pupil: .6, mood: 'fond', brisk: .5, head: { pitch: -.34, roll: .12 } }], [THIRD + 3.55, { l: null, r: null }],
];

// ---------------------------------------------------------------- one string

const note = [[1.25, -.45], [5.05, .16], [6.75, 0], [8.1, 0], [9.1, 0]];   // when she lets go of it, and how far out of tune
const grip = (x, y = -2.75, more) => at(x, y, 1.25, { point: [-1, .15, -.1], rate: 24, ...more }), STOP = at(-.16, -3.35, 1.2, { point: [1, .1, -.05] });
const PLAY = { ...NEAR, tall: 4.9, wide: 3.7, at: [.15, -1.5, .6] };
const TUNE = [
  [0, { shot: PLAY, look: [.1, -.6], face: { pleased: .3 }, l: STOP, head: { pitch: -.1 } }], [.3, { r: at(1.3, -1.7, 1.7, { point: [-.2, 1, .2] }), brow: .08, lid: .2, head: { pitch: .12 } }],
  [.75, { r: grip(.12), look: [.1, -.6], head: { pitch: -.08 } }], [1.0, { r: grip(.62) }], [1.25, { r: at(1.25, -2.5, 1.4, { point: [-.6, .8, 0], rate: 30 }) }],
  [1.4, { look: [.45, .5], head: { roll: .38, yaw: .1 }, brow: [.1, .04], small: .7 }],                                                                              // and listens
  [2.05, { shot: CLOSE, brisk: 1.8, face: 'cross', lid: [.95, 0], jaw: [.2, .05], mood: 'spite', head: { roll: -.12, x: -.1 } }],                             // oh dear
  [2.95, { shot: PLAY, brisk: 1.2, face: 'doubt', mood: 'calm', look: [.65, -.2], head: { roll: -.1, yaw: -.1 }, r: { to: [1.0, -1.75, 1.5], on: 'body', point: [-.6, .5, -.5], rate: 20 } }],
  [4.6, { look: [.1, -.6], r: grip(.12), head: { pitch: -.05 }, face: { doubt: .4 } }], [4.85, { r: grip(.6) }], [5.05, { r: at(1.25, -2.5, 1.4, { point: [-.6, .8, 0], rate: 30 }), look: [.45, .5], head: { roll: .3 } }],
  [5.6, { lid: [.1, .55], brow: [.13, -.02], look: [.65, .1] }], [5.95, { r: { to: [1.0, -1.75, 1.5], on: 'body', point: [-.6, .5, -.5], rate: 20 } }],                                                   // the least bit more
  [6.35, { r: grip(.12), look: [.1, -.6], head: {}, face: {} }], [6.55, { r: grip(.66) }], [6.75, { r: at(1.4, -1.9, 1.6, { point: [-.2, 1, .1], rate: 16 }), brow: .13, look: [0, .2] }],
  [6.95, { face: { sorry: .3 }, lid: .12, brow: .1, low: .2, pupil: .42, look: [0, .25], mood: 'joy', brisk: .7, l: at(-1.5, -1.7, 1.7, { point: [-.1, 1, .2], rate: 8 }) }],                                                       // there
  [7.5, { r: grip(.12, -2.75, { rate: 15 }) }], [7.95, { r: grip(.6) }], [8.1, { r: at(1.4, -1.9, 1.6, { point: [-.2, 1, .1], rate: 10 }) }], [8.5, { r: grip(.12, -2.75, { rate: 15 }) }], [8.95, { r: grip(.6) }], [9.1, { r: at(1.6, -1.2, 1.6, { point: [.1, 1, .1], rate: 10 }) }],
  [9.75, { shot: CLOSE, lid: 1 }], [10.25, { brisk: 1.3, r: grip(.02), head: { pitch: -.1 }, l: at(-1.5, -1.9, 1.7, { point: [-.2, 1, .2] }) }],                                                                             // enough
  [10.7, { each: [0, 1, 1, 1, 1, 1, 1, 1], lid: 0, look: 'us' }], [11.3, { shot: NEAR, brisk: 1, face: 'pleased', each: [0, 0, 0, 0, 0, 0, 0, 0], look: 'us', head: { pitch: -.3 }, body: { pitch: .1 } }], [11.75, { l: null, r: null, head: {}, body: {}, mood: 'calm' }],
];
function string(s) {
  const N = 60, R = .011, S = 6, g = new THREE.CylinderGeometry(R, R, 1, S, N, true), p = g.attributes.position, rest = p.array.slice(), m = new THREE.Mesh(g, s.mats.fuzz);
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(p.count * 3).fill(1.15), 3)); m.castShadow = true; m.frustumCulled = false; s.stage.add(m);
  s.props = ({ feet, mouth, end }) => {
    const t = s.time, far = mouth.y - end.y, h = feet[4], held = note.some(([n]) => t > n - .27 && t < n), at = (mouth.y - h.y) / far, last = note.filter(([n]) => t >= n).pop(), age = last ? t - last[0] : 9;
    const ring = last && t < 10.3 ? .26 * exp(-age * 1.3) * cos(age * 2 * PI * (13 + last[1] * 9)) : 0;
    for (let i = 0; i < p.count; i++) {
      // most of the rows go where it is seen to move
      const u = (.5 - rest[i * 3 + 1]) ** 2, deep = u * far, pull = held ? (u < at ? u / at : max(0, 1 - (deep - at * far) / 5)) * max(0, h.x - .04 - lerp(mouth.x, end.x, at)) : 0, wave = deep < 8.8 ? sin(deep / 2.2 * PI) * ring : 0;
      p.setXYZ(i, lerp(mouth.x, end.x, u) + pull + wave + rest[i * 3], mouth.y - deep, lerp(mouth.z, end.z, u) + rest[i * 3 + 2]);
    }
    p.needsUpdate = true;
  };
}

// ---------------------------------------------------------------- six days

const DAY = [1.7, 2.75, 3.8, 4.95, 6.25], ORDER = [1, 5, 2, 6, 3, 7], DARK = '#33373b';   // each of her small eyes is a day
const tally = (n, off = 0) => at(-1.05 + off * .9, -2.5 + n * .17 - off * .1, 1.75 + off * .3, { point: [-1, .1, -.1], rate: 13, damp: .8 });
const DAYS = [
  [0, { shot: NEAR, brisk: .7, look: [-.45, -.4], head: { pitch: -.1 }, face: { weary: .25 } }],
  [.5, { l: at(-1.3, -2.1, 1.75, { point: [-.05, 1, .1], rate: 8 }), head: { pitch: -.12, roll: -.08, yaw: -.1 } }], [1.1, { r: tally(0, 1) }],
  ...DAY.flatMap((t, i) => [[t - .14, { r: tally(-i) }], [t + .3, { r: tally(-i, .5 - i * .06) }], [t + .12, { lid: i * .055, brow: -.012 * i, knit: -.07 * i, tilt: -.06 * i }]]).sort((a, b) => a[0] - b[0]),
  [2.0, { shot: { ...CLOSE, tall: 3.4, wide: 3, at: [-.15, -1.5, .8] } }],
  [7.0, { r: tally(-5, .28), look: [-.4, -.35] }],                                                                                                            // the last
  [7.8, { shot: { ...CLOSE, tall: 2.6, wide: 2.3 }, face: 'sorry', look: [.45, -.05], lookSmall: [.45, .05] }], [8.4, { look: [-.3, -.45], lookSmall: null }],
  [8.95, { brisk: .5, r: at(.12, -2.3, 1.75, { point: [-.9, .3, 0], rate: 4 }), l: at(-.22, -2.4, 1.6, { point: [.6, .5, -.1], rate: 4 }), lid: .25, head: { pitch: -.25, roll: .08 } }],         // folds the hand shut
  [10.1, { look: 'you' }], [11.6, { l: null, r: null, face: { weary: .4 }, mood: 'calm', head: { pitch: -.1 } }],
];

// ---------------------------------------------------------------- a cat

const paw = (x, y, z, more) => ({ to: [x, y, z], on: 'head', rate: 18, damp: .8, point: [-.55, .55, -.6], ...more });
const LICK = paw(.12, -1.95, 1.4, { point: [-.6, .7, -.2] });
const WASH = [
  [0, { shot: NEAR, look: [.2, -.4] }], [.25, { r: paw(.6, -2.2, 1.8), look: [.2, -.5], face: { weary: .3 } }], [.55, { r: LICK, jaw: .22, lid: .1, head: { pitch: -.1 } }],
  [1.65, { face: {}, lid: [.1, 1], low: [0, .3], knit: [0, .2], brow: [.05, -.05], head: { roll: .16, yaw: .1 }, r: paw(.75, -.95, 1.55) }],
  [3.55, { r: LICK, jaw: .2, lid: .15, knit: 0, brow: 0, low: 0, head: { pitch: -.1 }, look: 'us' }],
  [4.2, { face: { pleased: .4 }, lid: .7, r: paw(1.15, -.75, 1.0, { point: [-.5, .3, -.75] }), head: { roll: .42, pitch: -.05 }, mood: 'fond', whisk: .6 }],                   // behind the ear
  [5.4, { brisk: 1.5, face: 'doubt', mood: 'calm', r: paw(.85, -1.75, 2.1, { point: [-.1, 1, .1] }), look: [.55, -.3], head: { roll: -.05 } }],                         // what has she got there
  [6.15, { shot: { ...CLOSE, tall: 2.6, wide: 2.25, at: [.1, -1.3, .8] }, brow: .05, head: { pitch: -.12, z: .1, yaw: .14 } }], [6.5, { face: 'cross', look: [0, -.4], r: paw(.5, -1.72, 1.45, { rate: 26 }), head: { roll: .1 } }],     // and goes back for it
  [7.5, { r: paw(.7, -1.9, 1.9) }], [7.66, { r: paw(.26, -1.42, 1.42, { rate: 34 }) }],
  [7.74, { brisk: 2.6, face: { startled: .8 }, lid: [0, 1], low: [0, .4], knit: [-.1, .4], jaw: .3, head: { yaw: -.2, pitch: .1, x: -.15, y: .08 }, look: [.2, 0], r: paw(1.3, -1.9, 2.0, { point: [.2, 1, .3] }), eyes: ['calm', 'calm', 'calm', 'calm', '#c4574a', 'calm', 'calm', 'calm'].map(m => (m[0] === '#' ? [.55, .09, .07] : m)) }],
  [8.5, { brisk: 1, face: { sorry: .8 }, lid: [0, .55], look: 'us', head: { roll: -.12 } }],
  [9.35, { shot: NEAR, r: null, face: {}, brow: .1, look: [-.1, .25], head: { pitch: .16 }, low: .16, mood: 'hope' }], [9.9, { look: 'us', head: { pitch: .12, roll: .1 } }], [10.9, { head: {}, face: {}, mood: 'calm' }],
];

// ----------------------------------------------------------------

export const MOVES = {
  'Sleep and wake': {
    start: s => setWeaverMode(s.sim, 'sleep'), over: s => s.time > SNORT + 5.7,
    tick(s) { s.rig.temper.nextManner = 9; const w = s.sim.weaver; if (w.mode === 'sleep' && s.time > SNORT) setWeaverMode(s.sim, 'wake', 1.9); else if (w.mode === 'wake' && w.modeTime > 1.85) setWeaverMode(s.sim, 'perch'); },
    act(a, s) {
      const t = s.time; play(a, s, SLEEP);
      if (t < SNORT) {                                       // in, a catch at the top, and out through the whiskers
        const u = (t % 1.8) / 1.8, last = t > SNORT - .7, air = last ? over(t, SNORT - .7, SNORT - .1) * 1.6 : u < .42 ? ease(u / .42) : u < .5 ? 1 : 1 - ease((u - .5) / .4), out = !last && u > .5 ? sin((u - .5) * 2 * PI) : 0;
        a.squash += .1 - .3 * air; a.body.y += .16 * air; a.head.pitch += .14 * air; a.head.y += .05 * air; add(a.browY, .05 * air); a.whisk += out * (.6 + .6 * sin(t * 60)) + (last ? .4 * sin(t * 70) : 0); add(a.jaw, out * (.13 + .07 * sin(t * 44)) + (last ? .05 * sin(t * 50) : 0));
        const kick = max(shiver(t, 3.9, 3, .55), shiver(t, 4.4, 2, .3)); a.head.x += kick * .04; if (t > 3.7 && t < SNORT) a.hand[4] = at(.9 + kick * .25, -2.6 + kick * .3, 1.2, { w: .6, rate: 26 });
      }
      blinks(a, t, [SNORT + 2.35, SNORT + 4.3, SNORT + 5.3]); const pat = t > SNORT + 4 && t < SNORT + 4.6 ? abs(sin((t - SNORT - 4) * 10)) : 0;
      if (pat) a.hand[4] = at(1.15 + pat * .16, -1.0 + pat * .1, 1.3 + pat * .12, { point: [-.5, .6, -.4], rate: 26 });
    },
  },
  Talk: mime(10.2, (a, s) => {
    const t = s.time; play(a, s, TALK);
    const say = during(t, 2.05, 3.75, .15, .05) + 1.25 * during(t, 5.6, 6.85, .1, .05); chatter(a, t * (t > 5 ? 1.25 : 1), say);
    if (t > 5.6 && t < 6.85) { a.head.pitch += .07 * sin(t * 15); a.hand[4].to[1] += .3 * abs(sin(t * 7)); a.hand[4].to[0] += .25 * sin(t * 7); } else if (t > 2.05 && t < 3.75) a.head.roll += .05 * sin(t * 7);
    if (t > 7.9 && t < 8.9) a.hand[4].to[0] += .3 * sin((t - 7.9) * 4 * PI);
    a.squash += .1 * shiver(t, 4.95, 6, .9); a.head.y += .035 * shiver(t, 4.95, 6, .9);                                                            // a giggle
    blinks(a, t, [.2, 2.4, 5.2, 7.35, 7.55, 9.5]);
  }),
  'Pat the wall': mime(12, (a, s) => {
    const t = s.time; play(a, s, WALL);
    if (t > 4.3 && t < 5.2) { const k = KNOCK.reduce((m, at) => max(m, once(t, at - .1, .2)), 0); a.hand[4].to = flat(1.15, -1.9, .6 - .6 * k).to; a.head.y += .03 * k; a.head.z -= .04 * k; }
    blinks(a, t, [.85, 1.15, 5.75, 7.6, 9.3, 11.2], .2);
  }),
  'Fold a sheet': mime(12.2, (a, s) => {
    const t = s.time; play(a, s, FOLD);
    if (t > 8.45 && t < 9.4) { const w = (t - 8.45) * 19, r = .42 - .3 * over(t, 8.45, 9.3); for (const [i, k] of [[0, 0], [4, PI]]) a.hand[i] = hold(cos(w + k) * r + (i ? .12 : -.12), -2.5 + sin(w + k) * r * .8, 1.75, { rate: 40, point: [i ? -.8 : .8, -.6, .1] }); a.head.roll += .06 * sin(w); a.body.x += .05 * sin(w); }
    blinks(a, t, [1.55, 3.2, 6.9, 8.2, 10.3, 10.55, 11.75]);
  }, { start: linen }),
  'About so big': mime(11.4, (a, s) => {
    const t = s.time; play(a, s, BIGGER);
    a.head.pitch -= .12 * (once(t, 1.3, .22) + once(t, 1.58, .22) + once(t, 2.95, .22) + once(t, 3.22, .22)); a.head.yaw += .2 * shiver(t, 2.05, 2, .5) + .18 * shiver(t, 3.45, 2, .4);
    if (t > 4.4 && t < 5.5) { const q = sin(t * 34) * .04; a.hand[0].to[0] -= q; a.hand[4].to[0] += q; }
    if (t > 9.2 && t < 10.9) { const r = sin((t - 9.2) * 3.4) * .14; a.hand[0].to[0] += r; a.hand[4].to[0] += r; a.head.roll += r * .5; }
    blinks(a, t, [.3, 2.3, 5.45, 6.55, 9.3]); if (t > 9.8 && t < 10.5) add(a.lid, .75 * during(t, 9.8, 10.5, .25));
  }),
  Waltz: mime(EMPTY + 3.7, (a, s) => {
    const t = s.time; play(a, s, WALTZ);
    if (t < SHUT + .1) {
      const [lx, ly] = step(t, LEFT), [rx, ry] = step(t, RIGHT), tug = max(once(t, TREAD + .62, .2), once(t, TREAD + .86, .24)), free = t > TREAD + 1.15, sore = shiver(t, TREAD + 1.2, 5, .6);
      const X = during(t, TREAD - .2, TREAD + 1.05, .2, .1) * .9;                                   // the legs cross, in a great X
      a.hand[0] = toe(free ? -1.2 + sore * .3 : lx, FEET + ly + (free ? 1.1 * during(t, TREAD + 1.15, SHUT + .1, .1, .4) : tug * .06), .9, { point: [X, -1, .05] }); a.hand[4] = toe(t > TREAD + 1.02 ? 1.1 : rx, FEET + ry + (t > TREAD - .02 && t < TREAD + 1.02 ? .2 : 0), t > TREAD - .3 && t < TREAD + 1.02 ? 1.3 : .9, { point: [-X, -1, .05] });
      a.body.y += .26 * tug + .1 * (ly + ry); a.head.y += .08 * tug; a.squash -= .12 * tug;                                                                // stands on it, and pulls
    }
    const k = during(t, SHUT + .2, EMPTY - .15, .8, .6);
    if (k) {                                               // two long bars of it
      const w = (t - SHUT - .2) / 1.75 * 2 * PI, side = sin(w);
      a.body.x += k * .75 * side; a.body.y += k * (.12 - .2 * cos(w * 2)); a.body.roll -= k * .15 * sin(w - .35); a.body.yaw += k * .25 * sin(w * .5); a.head.roll += k * .1 * sin(w - .35); a.spin = (t - SHUT) * .5;
      if (a.hand[0]) { a.hand[0].to[0] += k * .3 * sin(w - .7); a.hand[0].to[1] += k * .25 * cos(w - .7); } if (a.hand[4]) a.hand[4].to[0] += k * .15 * sin(w - .7);
      if (t < EMPTY - .7) a.shot = { ...a.shot, yaw: lerp(-.42, .2, over(t, SHUT + .2, EMPTY)) };
    }
    blinks(a, t, [.3, 2.35, EMPTY + .9]); blinks(a, t, [EMPTY + 1.65], .35);
  }),
  'Stroke her leg': mime(12, (a, s) => {
    const t = s.time; play(a, s, VAIN);
    if (t > 4.05 && t < 5.05) { const w = sin(t * 36); a.hand[4].to[0] += w * .16; a.hand[4].to[1] += w * .14; a.head.x += w * .018; }
    if (t > 5.9 && t < 11.5) {                                // down along the shin of it, and back round for the next
      const v = ((t - 5.9) * .62) % 1, k = v < .72 ? ease(v / .72) : 1 - ease((v - .72) / .28), lift = v < .72 ? 0 : sin((v - .72) / .28 * PI) * .5;
      a.hand[4] = at(lerp(-1.25, -.85, k) + lift * .8, lerp(-2.5, -3.1, k), 2.65 + lift * .5, { point: [-1, -.15, -.3], rate: 16 }); a.head.pitch -= .05 * k; a.whisk += .35 * sin(t * 46); a.squash += .022 * sin(t * 46);
    }
    blinks(a, t, [2.0, 2.65, 5.25, 9.6]); if (t > 8) for (let i = 1; i < 8; i++) if (t < 11.6) a.each[i] = 1;
  }),
  'Count the beds': mime(THIRD + 3.95, (a, s) => {
    const t = s.time; play(a, s, COUNT);
    const row = (from, each) => {
      const n = (t - from) / each, i = min(BEDS, floor(n)), u = clamp((n - i) * 1.5), x = BED(max(0, i - 1)) + (BED(i) - BED(max(0, i - 1))) * ease(u), gone = i === BEDS;
      const y = ROW + sin(u * PI) * .42 * (i ? 1 : .3) - (gone ? .75 * ease((n - BEDS - .45 / each * .5) * each * 5) : 0);
      a.hand[4] = at(x, y, 1.5, { point: reach(x), rate: 28, damp: .8 }); a.look = [clamp(x * .5 + .08, -.62, .62), -.5]; a.head = { ...a.head, yaw: x * .2, pitch: -.1 - .07 * (u >= 1 && !gone ? once(n, i + .66, .34) : 0), roll: x * .06 }; lean(a);
      return { i, u, n };
    };
    if (t > FIRST - .4 && t < MISS + .3) { const { i, n } = row(FIRST, EACH); if (i < BEDS && n > 0) add(a.lid, .3 * once(n, i + .6, .5)); }
    else if (t > MISS + .3 && t < MISS + 1.75) { const w = t - MISS - .3; a.hand[4] = at(BED(6) + (w < .3 ? -.3 : w < .6 ? .25 : 0), ROW - .35 - .2 * abs(sin(w * 10)), 1.5, { point: reach(1.6), rate: 24 }); }     // it must be here somewhere
    else if (t > MISS + 1.75 && t < AGAIN) a.hand[4] = at(BED(0) - .1, ROW + .4, 1.6, { point: reach(-1.4), rate: 15 });
    else if (t >= AGAIN && t < THIRD) { row(AGAIN, QUICK); a.jaw = [.06 * abs(sin(t * 16)), .06 * abs(sin(t * 16))]; if (t > AGAIN + (BEDS + 1) * QUICK) a.hand[4].to[0] += .035 * sin(t * 50); }
    else if (t >= THIRD && t < THIRD + 1.2) { const n = (t - THIRD) / .15; a.look = [lerp(-.6, .6, (floor(n) % 7) / 6), -.45]; lean(a); a.brisk = 2; for (const i of [0, 4]) a.hand[i].to[1] += .025 * sin(t * 48 + i); }       // with only her eyes
    blinks(a, t, [.15, 1.25, MISS + 1.7, THIRD + 1.4, THIRD + 2.6], t > THIRD ? .3 : .16);
  }),
  'Pluck her line': mime(12.1, (a, s) => {
    const t = s.time; play(a, s, TUNE); a.blink = false; a.thread = false;
    for (const from of [3.25, 3.65, 4.05, 6.05]) { const k = over(t, from, from + .22) * (1 - over(t, from + .24, from + .4)); if (k && a.hand[4]) { a.hand[4].point = [-.6, .5 - k * .9, -.5]; a.hand[4].to[1] += .16 * k; a.head.roll += .07 * k; add(a.lid, .3 * k); add(a.jaw, -.06 * k); } }   // a crank at a time
    const sweet = during(t, 7.0, 10.55, .8, .4);
    if (sweet) {
      const w = (t - 6.75) / 1.6 * 2 * PI; a.head.roll += .2 * sin(w * .5) * sweet; a.head.yaw += .1 * sin(w * .5 + 1) * sweet; a.body.x += .16 * sin(w * .5) * sweet; a.glow = .1 * sweet; if (t < 9.9) add(a.lid, .55 * max(0, sin(w * .5 - .6)) ** 2 * sweet);
      if (a.hand[0]) { a.hand[0].to[0] += -.45 * sin(w) * sweet; a.hand[0].to[1] += .55 * cos(w) * sweet; }
      const seen = [3, 2, 1, 0, 4, 5, 6, 7]; a.tints = seen.map((_, i) => ['joy', 'hope', .5 + .5 * sin(w - seen.indexOf(i) * .7)]);                            // the note goes through them
    }
    a.head.y += .03 * shiver(t, 2.15, 5, .6); blinks(a, t, [1.1, 4.5, 6.3, 11.55]);
  }, { start: string }),
  'Count the days': mime(12.1, (a, s) => {
    const t = s.time; play(a, s, DAYS); const gone = DAY.filter(d => t > d).length;
    a.each = [0, 0, 0, 0, 0, 0, 0, 0]; a.tints = new Array(8).fill(['fond', 'sorrow', clamp(gone / 5) * over(t, 1, 7)]);
    ORDER.forEach((e, i) => { a.tints[e] = i < gone ? 'hollow' : 'hope'; if (i < gone) a.each[e] = over(t, DAY[i], DAY[i] + .5); });
    const n = DAY.findIndex(d => t > d - .5 && t < d + .5); if (n >= 0) { a.body.y -= .06 * once(t, DAY[n], .7); a.squash += .06 * once(t, DAY[n], .8); a.head.pitch -= .06 * once(t, DAY[n] + .05, .6); a.whisk -= .3; }
    if (t > 7 && t < 8.9) { const q = .022 * sin(t * 37) * over(t, 7.1, 8.2); a.hand[4].to[0] += q; a.hand[4].to[1] += q * .7; }
    if (t > 11.6) { const k = over(t, 11.6, 12.1); a.each = a.each.map(x => x * (1 - k)); }
    blinks(a, t, [.9, 7.6, 9.8], .32);
  }),
  'Wash her face': mime(11.4, (a, s) => {
    const t = s.time; play(a, s, WASH);
    if ((t > .75 && t < 1.65) || (t > 3.7 && t < 4.2)) { const w = sin(t * 17); a.hand[4].to[1] += w * .11; add(a.jaw, .08 * w); a.head.pitch += .06 * w; a.whisk += .3 * w; }
    if (t > 1.7 && t < 3.5) { const v = ((t - 1.7) / .6) % 1, k = v < .62 ? ease(v / .62) : 1 - ease((v - .62) / .38), o = v < .62 ? 0 : sin((v - .62) / .38 * PI) * .35; a.hand[4] = paw(.68 - .3 * k + o, -.95 - .85 * k, 1.5 + o); a.head.pitch -= .1 * k; a.head.roll += .08 * (1 - k); }
    if (t > 4.45 && t < 5.35) { const w = sin(t * 30); a.hand[4].to[1] += .12 * w; a.hand[4].to[0] += .05 * w; a.head.roll += .05 * w; }
    if (t > 6.7 && t < 7.45) { const w = t * 32; a.hand[4].to[0] += .09 * sin(w); a.hand[4].to[1] += .09 * cos(w); a.head.x += .015 * sin(w); }
    if (t > 8.5) a.each[4] = max(a.each[4], t < 9.35 ? .3 * abs(sin(t * 14)) : 0, once(t, 10.35, .14), once(t, 10.56, .14)); blinks(a, t, [.4, 5.9, 9.0, 9.7, 9.9]);
  }),
};
