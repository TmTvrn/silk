// How she plays her work: the climb, her attacks, and what is done to her.
// Each move: start(s), tick(s), over(s) and end(s) work the game; act(a, s) is the performance (see moves/acting.js).
//
// A performance here is a list of beats: [seconds, what changes]. Whatever a beat does not name stays as it was. A `face` (how much of
// which, from FACE) clears the one before it. Any value may be a function of the seconds since it began, and of s.
// `blink` is one blink there, or how long it takes. `climb` 0 has her stop where she is; `speed` is how fast the game runs under her.
import * as THREE from 'three';
import { FACE, SHOTS, clamp, during, keys, lerp, over, shiver } from '../acting.js';
import { WEAVER, setWeaverMode, startReel, windUp } from '../game.js';

const { sin, cos, max, min, abs, exp, floor, PI } = Math;
/** A thought is in her eyes first, then her lids and brows, then it turns her head, and her hands and her weight come last: seconds behind. */
const LATE = { lookSmall: .07, lid: .04, low: .06, lidTilt: .05, small: .1, pupil: .03, browY: .06, browTilt: .09, browIn: .09, mood: .1, tints: .1, glow: .12, jaw: .1, whisk: .14, palp: .14, head: .11, body: .2, squash: .16, spin: .16, hand: .18 };
const ONFACE = { pupil: .44, lid: [0, 0], low: [0, 0], lidTilt: [0, 0], small: 0, browY: [0, 0], browTilt: [0, 0], browIn: 0, jaw: [0, 0], whisk: 0 };
const REST = { mood: null, tints: null, glow: 0, lookSmall: null, each: [0, 0, 0, 0, 0, 0, 0, 0], strayX: [0, 0, 0, 0, 0, 0, 0, 0], strayY: [0, 0, 0, 0, 0, 0, 0, 0], palp: [null, null], squash: 0, spin: 0, thread: true, shot: 'whole', cut: false };
/** Puppet units to one of the game's, and where she hangs in it (see moves/puppet.js). */
const G = .42, HOME = WEAVER.HOME_Y;
const CLIMB = 6, two = x => Array.isArray(x) ? x : [x, x];

function perform(a, s, beats) {
  const t = s.time, value = (k, i) => { const v = beats[i][1][k]; return typeof v === 'function' ? v(t - beats[i][0], s) : v; };
  const last = (k, has = b => k in b) => { let i = -1; beats.forEach(([from, b], j) => { if (has(b) && t >= from + (b.now ? 0 : LATE[k] ?? 0)) i = j; }); return i; };
  const now = max(0, beats.findLastIndex(([from]) => t >= from));
  const faces = {}, faceOf = i => faces[i] ??= Object.entries(i < 0 ? {} : value('face', i)).reduce((f, [name, k]) => { FACE[name](f, k); return f; }, structuredClone(ONFACE));
  for (const k in ONFACE) {
    const f = last(k, b => 'face' in b), i = last(k), was = faceOf(f)[k], own = i >= f && i >= 0 ? value(k, i) : null;
    a[k] = own === null ? was : k === 'pupil' ? own : Array.isArray(was) ? was.map((x, j) => x + two(own)[j]) : was + own;
  }
  for (const k in REST) { const i = last(k); a[k] = i < 0 ? structuredClone(REST[k]) : value(k, i); if (Array.isArray(a[k])) a[k] = [...a[k]]; }
  for (const k of ['head', 'body']) { const i = last(k); if (i >= 0) Object.assign(a[k], value(k, i)); }
  const look = last('look'); if (look >= 0) a.look = value('look', look) ?? a.look;
  for (let n = 0; n < 8; n++) { const i = last('hand', b => b.hand && n in b.hand); if (i >= 0) { const h = beats[i][1].hand[n]; a.hand[n] = typeof h === 'function' ? h(t - beats[i][0], s) : h; } }
  a.blink = false;                                         // these are placed, and go down the row
  for (const [from, b] of beats) if (b.blink) for (let i = 0; i < 8; i++) { const u = (t - from - (i % 4) * .03) / (b.blink === true ? .19 : b.blink); if (u > 0 && u < 1) a.each[i] += 1.1 * sin(PI * u) ** .5; }
  a.brisk = beats[now][1].brisk ?? 1;
  const speed = last('speed'), climb = last('climb');
  s.speed = speed < 0 ? 1 : value('speed', speed); s.sim.plan.climbSpeed = CLIMB * (climb < 0 ? 0 : value('climb', climb));
}
/** A whole move. `cues` are what the game does and when, on her clock. */
const play = (length, cues, beats, more = {}) => ({
  start(s) { s.cue = 0; more.start?.(s); }, over: s => s.time > length,
  tick(s) {
    s.sim.mind.post = 0; s.rig.attention.nextAway = 9;     // she stays put, and her mind is on what she is doing
    while (s.cue < cues.length && s.time >= cues[s.cue][0]) cues[s.cue++][1](s);
    const { larva: l, weaver: w } = s.sim; l.x = w.x + (l.x - w.x) * clamp((w.y - l.y) / 30);   // a short thread does not swing so wide
    more.tick?.(s);
  },
  end(s) { s.sim.plan.climbSpeed = CLIMB; s.speed = 1; more.end?.(s); },
  act(a, s) { perform(a, s, beats); more.act?.(a, s); },
});

const mode = (name, length) => s => setWeaverMode(s.sim, name, length);
const attack = (name, length) => s => { windUp(s.sim, name); s.sim.mind.chain = 0; s.sim.weaver.modeLength = length; };
const rest = mode('prowl', 1e9);

// places for a hand
const head = (x, y, z, more) => ({ to: [x, y, z], on: 'head', ...more }), body = (x, y, z, more) => ({ to: [x, y, z], on: 'body', ...more }), stage = (x, y, z, more) => ({ to: [x, y, z], on: 'stage', ...more });
/** The game rolls her this way or that as she winds up, and her silk hangs straight: this much of it back, or a hip goes into it. */
const level = s => .85 * s.rig.posture.roll;
/** Round her thread, so far along it from her mouth. */
const hold = (side, far, more) => ({ to: [side * .1, -far, .02], on: 'thread', point: [-side * .8, -.35, .3], rate: 18, ...more });
/** Where her eyes find the camera, if her head is turned this far. */
const you = (yaw = 0, up = .04) => [-.33 - yaw, up];
const bust = { ...SHOTS.bust, tall: 5.6, wide: 3.7 }, near = { ...SHOTS.face, tall: 3.3, wide: 2.5 };

// ---------------------------------------------------------------- the climb: a long shift

/** One haul: she settles, gathers herself, pulls, and gets her breath. This long; and how far she is into it. */
const HAUL = 1.55, into = u => (u % HAUL) / HAUL;
const gather = u => during(into(u), .12, .5, .22, .1), heave = u => during(into(u), .42, .82, .12, .22), puff = u => during(into(u), .76, 1, .1, .12);
const heft = {
  climb: u => 2.1 * during(into(u), .4, .78, .06, .1),
  body: u => ({ y: .34 * heave(u) - .3 * gather(u), roll: .07 * heave(u) * (floor(u / HAUL) % 2 ? -1 : 1) }), squash: u => .42 * gather(u) - .32 * heave(u) + .14 * puff(u),
  head: u => ({ pitch: .08 + .24 * heave(u) - .16 * gather(u) - .06 * puff(u), y: -.07 * gather(u), roll: .05 }), jaw: u => .03 + .16 * puff(u),
};
const climb = play(11.2, [], [
  [0, { ...heft, shot: { ...SHOTS.whole, tall: 13.4, wide: 6.8 }, face: { weary: .5 }, browY: .05, look: [.08, .24] }],
  [4.0, { shot: near, lookSmall: you(0, .02), browY: [.09, .05] }],          // the small ones have found somebody
  [4.65, { climb: 0, look: you(-.1), lid: [-.05, .12], browY: [.17, .0], jaw: 0, body: {}, squash: 0, head: { pitch: .12, roll: .13, yaw: -.12 } }],
  [5.4, { now: true, speed: 0, face: { startled: .75 }, mood: 'shame', glow: .1, head: { pitch: .1, roll: .05, yaw: -.1 }, look: you(-.1), lookSmall: null }],
  [6.1, { blink: true, speed: 1, look: [.22, .16], head: { yaw: .3, pitch: .2, roll: -.08 }, face: { weary: .8 }, browY: .17, mood: ['shame', 'calm', .5] }],
  [6.9, { speed: .18, blink: .3, face: { weary: 1.05, sorry: .35 }, look: [0, -.3], head: { pitch: -.12, y: -.08, roll: .04 }, body: { y: -.14 }, squash: .22, mood: 'calm', glow: 0, jaw: u => .12 * during(u, .25, .8) }],
  [8.0, { ...heft, speed: 1, shot: { ...SHOTS.whole, tall: 13.4, wide: 6.8 }, face: { weary: .5 }, browY: .05, look: [.08, .24] }],
]);

// ---------------------------------------------------------------- spit: naughty

const chew = u => [.16 * max(0, sin(u * 11)), .16 * max(0, sin(u * 11 + 2.2))];
const spit = play(9.6, [[3.5, attack('spit', 1.5)], [5.6, rest]], [
  [0, { climb: u => u < .5 ? .6 : 0, shot: bust, face: {}, look: [.1, .1] }],
  [.7, { shot: near, look: [.05, -.62], lookSmall: [.05, -.62] }],     // a thought, about you
  [1.15, { face: { doubt: .8 }, lid: .1, mood: ['calm', 'spite', .6], head: { roll: .14, pitch: -.04 } }],
  [1.85, { look: [.4, .06], lookSmall: null, face: { startled: .25 }, lid: .22, head: { yaw: .3, pitch: .02 } }],
  [2.4, { blink: true, look: [-.5, .06], head: { yaw: -.55, pitch: .02 } }],
  [2.95, { look: [.05, -.42], head: { yaw: 0, pitch: .04, roll: -.12 }, face: { cross: .5, pleased: 1.2 }, mood: 'spite', glow: .2, whisk: .5, jaw: chew, hand: { 0: head(-1.0, -2.25, 1.55, { point: [.35, .9, .1] }) }, palp: [[-.42, -2.0, 1.25], [.42, -2.0, 1.25]] }],
  [3.6, { head: u => ({ pitch: .1 + .2 * over(u, 0, 1.2), y: .12 * over(u, 0, 1.2), roll: .05 * sin(u * 19) }), body: (u, s) => ({ y: .25 * over(u, 0, 1.2), roll: level(s) }), squash: u => -.16 * over(u, .1, 1.3),
    face: { startled: .7 }, pupil: .3, low: .22, small: .9, look: u => [0, lerp(-.3, .1, over(u, .4, 1.2))], jaw: u => [.05 + .1 * max(0, sin(u * 17)), .05 + .1 * max(0, sin(u * 17 + 2))], glow: u => .2 + .4 * u / 1.4 }],
  [4.9, { now: true, brisk: 2.6, hand: { 0: null }, head: { pitch: -.12, y: -.2, z: .12 }, body: (u, s) => ({ y: .1, roll: level(s) }), squash: -.16, face: { cross: .6 }, lid: .55, jaw: .4, whisk: 1.2, small: .4, palp: [[-.8, -1.7, 1.5], [.8, -1.7, 1.5]], look: [0, -.4], glow: .1 }],
  [5.2, { face: {}, browY: .13, pupil: .3, look: [0, -.55], lookSmall: [0, -.55], head: { pitch: -.12, roll: .1 }, body: (u, s) => ({ y: .1 * (1 - over(u, .3, .9)), roll: level(s) }), squash: 0, jaw: .06, palp: [null, null], mood: ['calm', 'spite', .5] }],
  [6.1, { now: true, brisk: 1.8, face: { sorry: .35 }, lid: [.95, .3], low: [.3, .3], browY: [-.1, .1], browIn: .7, head: { yaw: .16, pitch: .06, roll: -.2 }, jaw: [.2, .02] }],   // that landed
  [6.7, { brisk: 1.6, face: { pleased: 1.15 }, look: [0, -.42], low: .1, mood: 'joy', glow: .25, head: u => ({ roll: .2 * shiver(u, 0, 3, .8), y: .05 }), body: u => ({ yaw: .22 * shiver(u, 0, 3, .8) }), spin: u => .5 * shiver(u, .1, 3, .8), palp: u => [[-.3, -1.95 + .05 * sin(u * 25), 1.3], [.3, -1.95 - .05 * sin(u * 25), 1.3]] }],
  [7.5, { look: you(), lookSmall: you(), head: { yaw: -.08, pitch: .06, roll: .08 }, body: {}, spin: 0 }],                // oh. Good evening
  [7.95, { now: true, face: { startled: .35 }, mood: 'calm', glow: 0, head: { yaw: -.1 }, body: {}, spin: 0, palp: [null, null] }],
  [8.35, { blink: .3, look: [.1, .12], lookSmall: null, face: { weary: 1.3 }, browY: .2, head: { yaw: .22, pitch: .2, roll: -.06 }, palp: u => [null, u > .25 && u < 1 ? [.1, -1.9 + .08 * sin(u * 22), 1.25] : null] }],
  [9.0, { look: you(.2, 0), lookSmall: you(.2, 0) }], [9.35, { blink: true, look: [.1, .12] }],
]);

// ---------------------------------------------------------------- drop: glee, and then the look down

/** A cat's behind before a jump: slow, slow, quick quick, and quite still. She swings from the neck, so her head never moves. */
const wiggle = u => keys(u, [[.1, 0], [.5, -1], [.62, -1], [1.02, 1], [1.14, 1], [1.32, -.85], [1.5, .85], [1.66, 0]]);
const sway = .45, paw = s => stage(s * 2.75, -2.5, 1.0, { point: [s * .25, -1, .1] });
const reel8 = (r, w, i = 0) => u => [r * cos(u * w + i), r * sin(u * w + i)];
const drop = play(11.8, [
  [.7, attack('drop', 2.5)],
  [4.9, s => { s.sim.weaver.modeLength = 9; }],           // she stays down there until she has her face straight
  [9.6, mode('climbBack', 1.7)], [11.35, rest],
], [
  [0, { climb: 0, shot: SHOTS.body, look: [0, -.55], face: {} }],
  [.45, { face: { cross: .7 }, pupil: .3, lid: .2, low: .25, mood: ['calm', 'anger', .8], glow: .15, head: { pitch: -.05, roll: .08 } }],
  [.8, { hand: { 0: paw(-1), 4: paw(1) } }],
  [.95, { shot: { ...SHOTS.body, at: [0, -.5, .3], tall: 9, wide: 6.6 }, face: { cross: .6, pleased: .5 }, pupil: .62, mood: 'anger', glow: .5, whisk: .8, jaw: .12, brisk: 2, body: (u, s) => ({ y: -.1, x: 1.4 * sin(sway * wiggle(u)) + .24 * wiggle(u), roll: sway * wiggle(u) + level(s) }), head: u => ({ x: -.22 * wiggle(u), roll: -sway * wiggle(u), pitch: .02 }), spin: u => .5 * wiggle(u), squash: -.1 }],
  [2.95, { body: { y: .12 }, head: { pitch: .05 }, spin: 0 }],
  // she lets go, and nothing happens for a moment
  [3.22, { speed: .035, shot: bust, face: { pleased: 1.1, cross: .25 }, mood: ['anger', 'joy', .8], squash: -.1, hand: { 0: body(-2.3, -1.0, 1.3, { point: [-.3, 1, .2] }), 4: body(2.3, -1.0, 1.3, { point: [.3, 1, .2] }) } }],
  [3.72, { look: [0, -.58], lookSmall: [0, -.58], face: {}, pupil: .35, mood: 'calm', glow: 0 }],
  [4.02, { look: you(), lookSmall: you(), now: true, face: { startled: 1.25, sorry: .5 }, pupil: .15, mood: 'fear', glow: .5, head: { y: .08 }, hand: { 0: head(-.98, -1.95, 1.75, { point: [.35, 1, .1] }), 4: head(.98, -1.95, 1.75, { point: [-.35, 1, .1] }) } }],
  [4.55, { speed: 1, brisk: 2, shot: SHOTS.whole, look: [0, .5], head: { pitch: .2 }, jaw: .3, hand: { 0: null, 4: null } }],
  [4.8, { now: true, brisk: 2.5, shot: SHOTS.body, face: { cross: .4 }, lid: 1, low: .4, whisk: 1, head: { pitch: -.3, y: -.25 }, body: { y: -.3 }, squash: .5, mood: 'hollow', glow: 0, look: [0, 0], lookSmall: null }],
  [5.4, { shot: near, mood: ['calm', 'hope', .7], face: { sorry: .4 }, lid: [0, .3], small: .3, jaw: [.05, .2], pupil: .3, whisk: -.8, squash: 0, body: {}, look: u => reel8(.4, 8)(u), lookSmall: u => reel8(.5, -9, 1)(u), strayX: u => [0, 0, 0, 0, .5 * cos(u * 8 + 2), 0, 0, 0], strayY: u => [0, 0, 0, 0, -.6 * sin(u * 8), 0, 0, 0], head: u => ({ roll: .26 * sin(u * 4.2), pitch: .1 * cos(u * 4.2), yaw: .12 * cos(u * 4.2) }) }],
  [6.9, { brisk: 1.8, blink: true, head: u => ({ yaw: .4 * shiver(u, 0, 3, .45) }), strayX: [0, 0, 0, 0, 0, 0, 0, 0], strayY: [0, 0, 0, 0, 0, 0, 0, 0], look: [0, 0], lookSmall: null, face: {}, mood: 'calm' }],
  [7.35, { look: you(), blink: true, face: { startled: .5 }, mood: 'shame' }],
  [7.8, { look: [.12, .1], face: { weary: 1.1 }, browY: .2, head: { yaw: .22, pitch: .2 }, mood: 'calm', hand: { 4: u => body(1.0 + .13 * sin(u * 16), -.62, 1.3, { point: [-.6, .5, -.3] }) } }],  // dust on her shoulder; that is what that was
  [8.85, { look: you(.15), head: u => ({ yaw: .15, pitch: .1 - .16 * max(0, sin(u * 9)) * (u < .7 ? 1 : 0) }), hand: { 4: null }, lid: .1 }],
  [9.5, { shot: SHOTS.whole, look: [.1, .12], head: { yaw: .1, pitch: .16 }, face: { weary: .7 }, browY: .14 }],
  [11.3, { look: [0, 0], head: {}, face: {} }],
]);

// ---------------------------------------------------------------- yank: she does not know her own strength

const rub = (u, s) => ({ to: [s * (.14 + .05 * sin(u * 17)), -2.75 + s * .2 * sin(u * 17), 1.75], on: 'head', point: [-s * .5, .8, .1], rate: 24 });
const pull = play(10, [
  [3.15, attack('yank', 1.55)], [5.3, rest],
], [
  [0, { climb: 0, shot: bust, look: [0, -.6], face: {}, hand: { 4: hold(1, 2.4) } }],
  [.7, { hand: { 4: u => hold(1, 2.4 - .3 * (during(u, 0, .3, .1) + during(u, .4, .7, .1)), { rate: 26 }) }, head: u => ({ roll: .16, pitch: -.1 + .05 * (during(u, 0, .3, .1) + during(u, .4, .7, .1)) }), face: { doubt: .8 }, mood: ['calm', 'spite', .3] }],
  [1.6, { look: you(0, .02), face: { cross: .35 }, low: .15, head: { pitch: 0, yaw: -.08 }, hand: { 4: head(.75, -2.55, 1.75, { point: [-.2, 1, .2] }), 0: head(-.75, -2.55, 1.75, { point: [.2, 1, .2] }) } }],   // very well
  [2.05, { look: [-.3, -.5], head: u => ({ roll: -.12, yaw: -.22, pitch: -.05 - .22 * during(u, .08, .3, .07) }), jaw: u => .25 * during(u, .1, .3, .05) }],
  [2.42, { look: [.3, -.5], head: u => ({ roll: .12, yaw: .22, pitch: -.05 - .22 * during(u, .08, .3, .07) }), jaw: u => .25 * during(u, .1, .3, .05) }],
  [2.78, { look: [0, -.55], head: { pitch: -.06 }, jaw: 0, hand: { 0: u => rub(u, -1), 4: u => rub(u, 1) } }],
  [3.45, { shot: SHOTS.body, face: { cross: .8 }, mood: 'anger', glow: .15, hand: { 0: hold(-1, 3.3), 4: hold(1, 2.4) }, look: [0, -.5], body: { y: -.22, pitch: .1 } }],
  [4.05, { head: u => ({ pitch: -.1, roll: .02 * sin(u * 60) }), face: { cross: 1.2 }, lid: .5, low: .3, small: .6, glow: .4, squash: .35, jaw: .1, body: { y: -.32, pitch: .14 } }],
  // and there is nothing on the other end of all that
  [4.72, { now: true, brisk: 2.2, body: u => ({ y: .5, pitch: -.4 * during(u, 0, 1, .06, .5) }), head: { pitch: .4, y: .1 }, squash: -.3, face: { startled: 1 }, lid: 1, mood: 'calm', glow: 0, jaw: .3,
    hand: { 0: stage(-2.7, 1.1, 1.6, { point: [-.4, 1, .1], rate: 24, damp: .5 }), 4: stage(2.7, 1.4, 1.6, { point: [.4, 1, .1], rate: 24, damp: .5 }) } }],
  [5.6, { shot: bust, face: { startled: .5 }, lid: [0, 1], small: 1, look: [0, .1], body: {}, head: { pitch: .05 }, squash: 0 }],
  [6.0, { blink: true, face: { startled: .8 }, look: [0, -.66] }],
  [6.45, { look: [-.55, 0], head: { yaw: -.25 }, hand: { 0: head(-1.5, -1.5, 1.7, { point: [.1, 1, .2] }), 4: head(1.5, -1.7, 1.7, { point: [-.1, 1, .2] }) } }],
  [6.85, { look: [.55, -.05], head: { yaw: .25 } }],
  [7.3, { blink: true, look: [-.6, .05], face: { pleased: .9 }, browY: .1, mood: 'joy', glow: .3, head: { yaw: -.3, roll: -.1 } }],
  [7.75, { shot: { ...SHOTS.body, tall: 7.4, wide: 5.6 }, hand: { 0: u => stage(-2.35, -.85 + .8 * (during(u, .15, .5, .1) + during(u, .7, 1.05, .1)), 1.45, { point: [.55, .85, .1], rate: 20 }), 4: null }, head: u => ({ yaw: -.38, roll: -.14, pitch: .06 }), low: .1 }],   // well, look at that
  [8.8, { look: you(-.1), face: { pleased: 1 }, browY: u => { const b = .12 * (during(u, .15, .35, .08) + during(u, .45, .65, .08)); return [b, b]; }, head: { yaw: -.12, roll: .12 } }],
  [9.6, { hand: { 0: null }, face: {}, mood: 'calm', glow: 0, head: {}, look: [0, -.2] }],
], { start(s) { s.larva = 'air'; }, tick(s) { if (s.time > 4.7) s.reel = s.time < 9.3 ? min(26.5, s.reel + s.dt * 75) : max(0, s.reel - s.dt * 60); } });

// ---------------------------------------------------------------- yank, held: three pulls

const tremble = (u, much, quick = 57) => much * (sin(u * quick) * .6 + sin(u * quick * 1.7 + 1) * .4);
const hips = { 0: body(-1.02, -.5, .95, { point: [.7, -.3, -.4] }), 4: body(1.02, -.5, .95, { point: [-.7, -.3, -.4] }) };
/** Three heaves, each bigger than the last: how far up she has got. Her hands stay where they are on it, for it does not give. */
const HEAVES = [[.45, .95, .4], [1.2, 1.8, .7], [2.1, 9, 1]];
const heaved = u => HEAVES.reduce((k, [a, b, much]) => k + much * during(u, a, b, .2, .16), 0), dip = u => HEAVES.reduce((k, [a]) => k + during(u, a - .27, a + .1, .16, .12), 0);
const up = u => .85 * heaved(u) - .3 * dip(u);
const grip = (side, far) => u => hold(side, far + up(u) + tremble(u, .02 * heaved(u)), { rate: 30 });
const brace = { 1: stage(-3.05, 1.0, .1, { rate: 9 }), 5: stage(3.05, 1.0, .1, { rate: 9 }), 2: stage(-3.0, -1.5, .2, { rate: 9 }), 6: stage(3.0, -1.5, .2, { rate: 9 }) };
const rage = u => over(u, -.6, .7);
const held = play(12.8, [
  [4.4, attack('yank', 3.95)], [8.3, s => s.rig.posture.jolt(-3, 4)], [10, rest],
], [
  // one: please
  [0, { climb: 0, shot: bust, look: [0, -.55], face: { pleased: .4 }, hand: { 4: hold(1, 2.5) } }],
  [.5, { head: { pitch: .08, y: .06, roll: .08 }, body: { y: .08 }, hand: { 4: hold(1, 2.2) }, low: .1 }],
  [.95, { face: { doubt: .9 }, look: [0, -.62], head: { pitch: -.08, roll: .16 }, blink: true, mood: ['calm', 'spite', .4] }],
  // two: now
  [1.5, { hand: { 4: hold(1, 2.3), 0: hold(-1, 3.1) }, face: { cross: .6 }, head: { pitch: -.12 }, mood: 'spite' }],
  [1.85, { brisk: 1.5, head: u => ({ pitch: .1, y: .14, roll: tremble(u, .02) }), body: { y: .22, pitch: -.1 }, face: { cross: .9 }, low: .15, jaw: .08, squash: .2, glow: .15 }],
  [2.5, { head: { pitch: -.1, y: -.05 }, body: { y: -.08 }, squash: 0, jaw: 0 }],
  [2.75, { hand: hips, look: you(.1), face: { cross: .5 }, lid: .25, glow: .05, head: { yaw: .1, pitch: .02 } }],                  // are you seeing this
  [3.45, { look: [0, -.6], lookSmall: [0, -.6], face: { cross: .9 }, head: { pitch: -.1, roll: -.14 }, hand: { 4: u => head(1.05, -2.6 + .22 * abs(sin(u * 11)), 1.5, { point: [-.1, -1, .15], rate: 28 }) } }],
  // three: all of her
  [4.15, { shot: { ...SHOTS.body, on: 'stage', at: [0, -.9, .3], tall: 11, wide: 6.9 }, mood: 'anger', glow: .4, face: { cross: 1 }, look: [0, -.4], lookSmall: null, hand: { 0: hold(-1, 2.5), 4: hold(1, 1.75), ...brace } }],
  [4.45, { brisk: 1.5, body: u => ({ y: up(u), pitch: -.22 * dip(u) + .16 * heaved(u), roll: tremble(u, .035 * heaved(u), 38) }), head: u => ({ pitch: -.2 * dip(u) + .1 * heaved(u), roll: tremble(u, .07 * heaved(u)), yaw: tremble(u, .05 * heaved(u), 43) }), hand: { 0: grip(-1, 2.5), 4: grip(1, 1.75) },
    squash: u => .4 * dip(u) - .3 * heaved(u) + tremble(u, .16 * heaved(u), 41), spin: u => tremble(u, .14 * heaved(u), 47), jaw: u => .05 + .25 * heaved(u), glow: u => .3 + .5 * heaved(u), whisk: u => 1.2 * heaved(u) }],
  [7.1, { shot: near, face: { cross: .85 }, body: u => ({ y: .85, pitch: .04, roll: tremble(u, .02, 38) }), head: u => ({ pitch: .06, y: .1, roll: tremble(u, .05 * rage(u)), yaw: tremble(u, .04 * rage(u), 43) }), hand: { 0: hold(-1, 2.2), 4: hold(1, 1.45) },
    glow: u => .5 + .5 * rage(u), browTilt: u => [.1 + tremble(u, .14 * rage(u), 61), .1 + tremble(u, .14 * rage(u), 71)], browY: u => [.05 + tremble(u, .04 * rage(u), 49), .05 + tremble(u, .04 * rage(u), 66)], jaw: u => [.18 + tremble(u, .05), .18 + tremble(u, .05, 50)],
    pupil: u => .4 - .22 * rage(u), whisk: 1.3, low: .1, lid: -.08, lidTilt: -.1, look: [0, -.1], each: u => [0, over(u, .3, .45), over(u, .85, 1), 0, 0, 0, over(u, .6, .75), over(u, .95, 1.1)] }],
  // and she is the one that gives
  [8.3, { now: true, brisk: 2.2, shot: SHOTS.body, face: { startled: 1.1 }, lid: 0, mood: 'fear', glow: .3, each: [0, 0, 0, 0, 0, 0, 0, 0], look: [0, .4], head: { pitch: .45, y: .15, roll: -.2 }, body: { pitch: -.3, y: .3 }, squash: -.35, spin: 0, jaw: .3,
    hand: { 0: stage(-3, .3, 1.6, { point: [-.6, 1, 0], damp: .45 }), 4: stage(3, .8, 1.4, { point: [.6, 1, 0], damp: .45 }), 1: null, 2: null, 5: null, 6: null } }],
  [8.95, { shot: bust, face: { weary: 1.6, sorry: .3 }, mood: 'hollow', glow: 0, head: { pitch: -.3, y: -.12, roll: .12 }, body: { y: -.3, pitch: .1 }, squash: .3, look: [0, -.4], jaw: .12, hand: { 0: head(-1.5, -3.6, 1.0, { point: [.1, -1, 0], rate: 6, damp: .4 }), 4: head(1.6, -3.8, 1.0, { point: [-.1, -1, 0], rate: 5.5, damp: .4 }) } }],
  // slowly, to whoever is watching
  [9.75, { speed: .5, shot: near, mood: 'calm', body: { y: -.2 }, look: u => [lerp(0, -.12, over(u, 0, .9)), 0], lookSmall: you(-.3), head: u => ({ yaw: -.32 * over(u, .1, 1.1), pitch: lerp(-.12, .02, over(u, .1, 1.1)), roll: -.06 }), face: {}, lid: .42, browY: -.05, jaw: .02, squash: 0 }],
  [10.6, { mood: u => ['calm', 'anger', .55 * over(u, 0, 1.2)], browTilt: u => { const b = .2 * over(u, 0, 1.2); return [b, b]; } }],
  [11.2, { blink: .4, hand: { 4: hold(1, .95, { rate: 12 }) } }],
  // one more, for spite, and she does not even look at it
  [11.85, { hand: { 4: u => hold(1, .95 - .3 * during(u, 0, .16, .05, .08) - .38 * during(u, .3, .48, .05, .08), { rate: 34 }) }, head: u => ({ yaw: -.32, pitch: .02 + .05 * (during(u, 0, .16, .05) + during(u, .3, .48, .05)), roll: -.06 }), browY: u => [-.05 + .17 * max(0, sin((u - .5) * 42)) * (u > .5 && u < .8 ? 1 : 0), -.05] }],
], { start(s) { s.larva = 'cling'; } });

// ---------------------------------------------------------------- web: an artist at work

/** The line she has strung, so that we can see what is wrong with it. It hangs crooked until she says otherwise. */
const web = play(12.4, [
  [2.0, attack('weave', 1.7)], [4.5, rest],
  [3.7, s => { const m = s.strung = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, 7.6, 8).rotateZ(PI / 2), s.mats.fuzz); m.position.set(0, -3.05, 1.15); m.rotation.z = .16; m.castShadow = true; s.stage.add(m); }],
].sort((a, b) => a[0] - b[0]), [
  [0, { climb: 0, shot: SHOTS.body, face: {}, look: [0, -.2], head: { roll: .1 } }],
  // measured against her thumb, with one eye and then with the other
  [.45, { shot: bust, look: [-.12, -.22], hand: { 0: head(-.8, -2.3, 2.3, { point: [0, 1, .1] }) }, lid: [0, .95], low: [.05, .3], browY: [.1, -.06], head: { roll: .16, yaw: -.06, pitch: .02 } }],
  [1.15, { head: { roll: -.16, yaw: -.06, pitch: .02 }, lid: [.95, 0], low: [.3, .05], browY: [-.06, .1] }],
  [1.8, { shot: SHOTS.whole, hand: { 0: null }, head: { pitch: .1 }, face: { pleased: .5 }, look: [.2, .45], mood: ['calm', 'hope', .6], jaw: [0, .12], palp: [null, [.35, -1.95, 1.4]], body: (u, s) => ({ roll: level(s) }) }],
  [2.8, { look: [-.35, .45] }],
  [3.75, { shot: bust, body: {}, face: {}, look: [0, -.45], jaw: 0, palp: [null, null], head: { pitch: .06, y: .05 } }],
  [4.4, { look: u => [lerp(-.55, .45, over(u, .1, .9)), -.42], face: { doubt: .5 }, head: u => ({ yaw: lerp(-.22, .16, over(u, .2, 1)), pitch: .02 }), hand: { 4: head(.62, -2.3, 1.75, { point: [-.45, 1, .1] }) } }],
  [5.6, { look: [.02, -.4], head: { roll: -.3, pitch: .02 }, face: { doubt: 1.2 }, mood: ['calm', 'spite', .9] }],   // it is not she who is crooked
  [6.5, { blink: true, look: you(.02), face: { weary: .8, cross: .35 }, head: { roll: -.1, yaw: .02, pitch: .04 } }],
  [7.3, { look: [.38, -.42], face: { cross: .35 }, pupil: .3, low: .12, mood: 'calm', head: { yaw: .1, pitch: -.02, roll: .05 }, hand: { 4: u => head(1.15 + .04 * sin(u * 23), -2.66 + .1 * max(0, sin(u * 11)), 1.25, { point: [-.15, -1, .1], rate: 26 }) }, jaw: [.05, 0], palp: [null, [.3, -1.95, 1.4]] }],
  [8.35, { brisk: 1.8, jaw: 0, palp: [null, null], hand: { 4: head(1.35, -1.85, 1.7, { point: [.1, 1, .1] }) }, head: { pitch: .08, y: .06 }, face: { startled: .4 } }],
  [8.9, { look: [-.3, -.42], face: {}, browY: .06, head: { roll: -.12, yaw: -.1 } }], [9.3, { look: [.3, -.42], head: { roll: .1, yaw: .08 } }],
  // yes
  [9.8, { blink: .35, look: [0, -.36], face: { pleased: 1.2 }, mood: 'fond', glow: .25, head: { roll: .18, pitch: .03 }, hand: { 4: null } }],
  [10.7, { look: you(.05), head: { roll: .08, yaw: .05, pitch: .1 }, face: { pleased: .8 }, lid: .15, browY: .08 }],
  [11.5, { shot: SHOTS.body, climb: 1, look: [.05, .15], face: { pleased: .4 }, mood: 'calm', glow: 0, head: {} }],
], {
  tick(s) { const m = s.strung; if (m && s.time > 3.7) { const u = s.time - 8.35; m.rotation.z = u < 0 ? .16 + (s.time > 7.3 ? .02 * sin(s.time * 23) : 0) : -.12 * sin(u * 38) * exp(-u * 6); m.position.y -= s.sim.scrollV * s.dt * G; } },
});

// ---------------------------------------------------------------- reel in: supper, or company

/** You, as she sees you: something small, done up in silk. */
function parcel({ mats }) {
  const g = new THREE.Group(), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(new THREE.CapsuleGeometry(.15, .3, 8, 24), mats.bead); add(new THREE.SphereGeometry(.112, 24, 16), mats.bead).position.y = .28;
  for (const [turns, from, way] of [[5, 0, 1], [3.5, 2, -1]]) {               // round and round, and back over
    const c = Array.from({ length: 60 }, (_, i) => { const k = i / 59, a = from + way * k * turns * 2 * PI, y = lerp(-.24, .2, k), r = y < -.15 ? .157 * cos(((-.15 - y) / .15)) : .157; return new THREE.Vector3(r * cos(a), y, r * sin(a)); });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 200, .0095, 6), mats.fuzz);
  }
  g.eyes = [-1, 1].map(x => { const m = add(new THREE.SphereGeometry(.026, 12, 10), mats.thread); m.position.set(x * .046, .295, .102); return m; });
  return g;
}
const lick = u => { const w = i => .5 - .5 * cos(u * 9 + i * PI); return [[-.36, lerp(-2.15, -1.8, w(0)), 1.22], [.36, lerp(-2.15, -1.8, w(1)), 1.22]]; };
/** When it gets away from her. */
const SLIP = 8.7;
const hum = u => ({ roll: .13 * sin(u * 3.9), y: .04 * abs(sin(u * 3.9)), pitch: .04 });
const reelIn = play(11.6, [[.5, s => startReel(s.sim)], [6.7, rest]], [
  [0, { climb: 0, shot: SHOTS.body, look: [0, -.45], face: { pleased: .4 } }],
  [.8, { shot: bust, head: hum, body: u => ({ y: .06 * sin(u * 7.8) }), face: { pleased: .9 }, mood: ['calm', 'fond', .7], jaw: u => .07 * max(0, sin(u * 7.8)) }],
  [2.6, { shot: near, look: you(), lid: .1, browY: [.1, 0] }],   // it is nearly supper
  [3.4, { blink: true, look: [0, -.45], face: { pleased: 1.1 }, pupil: u => lerp(.5, .78, over(u, 0, 2)), mood: 'fond', glow: u => .1 + .25 * over(u, 0, 2) }],
  [4.2, { palp: lick, jaw: u => .1 + .06 * sin(u * 9), head: u => ({ pitch: -.02, roll: .06 * sin(u * 3.9) }) }],
  [6.2, { shot: { ...near, tall: 3.8, wide: 2.9, at: [0, -1.85, .8] }, palp: [null, null], jaw: 0, face: { startled: .35 }, pupil: .8, look: [0, -.5], head: { pitch: .06, y: .05 }, hand: { 0: head(-.42, -3.1, 1.15, { point: [.5, .75, .1] }), 4: head(.42, -3.1, 1.15, { point: [-.5, .75, .1] }) } }],
  // there you are
  [6.95, { face: { pleased: 1, sorry: .45 }, pupil: .8, mood: 'fond', glow: .35, look: [0, -.48], head: u => ({ roll: .2 * over(u, 0, .5), pitch: -.04 }) }],
  [8.15, { thread: false, hand: { 0: head(-.4, -2.62, 1.25, { point: [.5, .75, .1] }), 4: head(.4, -2.62, 1.25, { point: [-.5, .75, .1] }) }, face: { cross: .35, pleased: .5 }, pupil: .5, jaw: u => .34 * over(u, .1, .5), mood: ['fond', 'anger', .7], head: { pitch: .16, y: .12 }, whisk: .8 }],
  [8.8, { now: true, thread: true, brisk: 2.8, jaw: -.04, head: { pitch: -.16, y: -.2, z: .1 }, lid: .95, low: .3, squash: .2, hand: { 0: head(-.25, -2.75, 1.3, { point: [.5, .75, .1] }), 4: head(.25, -2.75, 1.3, { point: [-.5, .75, .1] }) } }],
  [9.2, { face: { pleased: 1 }, lid: .85, mood: 'joy', glow: .2, squash: 0, head: u => ({ roll: .08 * sin(u * 8), pitch: .08 }), jaw: chew }],
  [10.0, { now: true, jaw: .05, head: { pitch: .06 }, face: {}, lid: [0, .8], mood: 'calm', glow: 0, look: [0, -.45] }],     // there is nothing in her mouth
  [10.45, { blink: true, face: { sorry: .9 }, look: [0, -.55], head: { pitch: -.08, roll: -.12 }, hand: { 0: null, 4: null } }],
], {
  start(s) { s.larva = 'air'; s.sim.plan.reelTime = 20; s.stage.add(s.you = parcel(s)); s.you.visible = false; },
  tick(s) {
    const t = s.time, { larva: l } = s.sim; if (t < .5) return;
    s.reel = t < 8.72 ? min(28.8, s.reel + s.dt * 4.9 * (1 + .8 * sin(t * 7.8))) : max(0, s.reel - s.dt * lerp(10, 90, over(t, 8.85, 9.2)));   // in by pulls, and out like a shot
    const y = s.you, u = t - SLIP, { posture: p } = s.rig; y.visible = u < .75;
    if (u < 0) {
      const k = over(t, 8.1, 8.55);
      y.position.set(lerp(G * l.x - .27 * over(t, 7.05, 7.5), p.x * G, k), lerp(G * (l.y - HOME) - .98, -2.3 + G * (p.y - HOME), k), lerp(.97, 1.15, k)); y.rotation.set(0, .5 * sin(t * 2.1), .12 * sin(t * 3.1)); y.was = y.position.clone();
    } else {                                               // up out of her hands like soap, a look at what is behind it, and down
      y.position.set(y.was.x + keys(u, [[0, 0], [.24, .95, 'out'], [.75, 1.25]]), y.was.y + keys(u, [[0, 0], [.24, .95, 'out'], [.36, .95], [.75, -3.4, 'in']]), y.was.z + .5 * over(u, 0, .2));
      y.rotation.set(-.25 * over(u, .15, .3), -.75 * over(u, .12, .28), -.5 * over(u, 0, .2) + .35 * over(u, .2, .36)); y.scale.set(1, 1 + .3 * during(u, 0, .22, .06, .12), 1);
      for (const e of y.eyes) e.scale.setScalar(1 + .7 * over(u, .1, .2));
    }
  },
  end(s) { s.sim.plan.reelTime = 2.4; },
});

// ---------------------------------------------------------------- bitten: and by whom

const sore = (x, y, more) => body(1.02 + x, -.5 + y, 1.0, { point: [-.7, .4, -.4], ...more });
const flap = (side, w) => u => stage(side * (2.1 + .7 * sin(u * w)), -1.6 + 1.3 * cos(u * w), 1.5, { point: [side * .3, -1, .2], rate: 24, damp: .6 });
const bitten = play(9.6, [[.1, mode('bitten', 1.9)], [2.9, s => { s.bite = false; rest(s); }]], [
  [0, { climb: 0, shot: bust, look: [.05, -.1], face: {} }],
  // nothing at all, for a moment
  [.12, { now: true, brisk: 2.6, speed: .02, face: { startled: 1.35 }, pupil: .14, mood: 'fear', glow: .5, look: [-.2, .03], head: { pitch: .12, y: .12 }, body: { y: .1 }, jaw: 0, squash: .3 }],
  [.72, { look: [.42, .25], lookSmall: [.42, .25], browY: [0, .16], head: { pitch: .12, y: .12, yaw: .12 } }],
  [1.0, { now: true, brisk: 2, speed: 1, shot: SHOTS.body, face: { sorry: .9 }, lid: .95, low: .45, jaw: .4, whisk: 1.2, mood: 'anger', glow: .5, look: [0, 0], lookSmall: null, body: u => ({ yaw: .3 * sin(u * 15), y: .1 * sin(u * 19) }), head: u => ({ pitch: .3, roll: .22 * sin(u * 17) }), squash: u => .3 * sin(u * 13), hand: { 0: flap(-1, 13), 4: flap(1, 11.5) } }],
  [1.8, { lid: [0, .95], pupil: .16, low: .1, mood: 'fear' }], [2.25, { lid: [.95, 0], mood: 'anger' }],
  [2.95, { shot: bust, face: { startled: .4 }, look: [.1, -.4], mood: ['calm', 'sorrow', .3], glow: 0, squash: 0, body: u => ({ y: .07 * sin(u * 10) * (1 - u / 2) }), head: u => ({ y: .05 * sin(u * 10 - .8) }), jaw: u => .1 + .06 * sin(u * 10), hand: { 0: null, 4: body(1.6, -1.1, 1.5, { point: [-.5, .7, 0] }) } }],
  // where does it hurt? There
  [3.4, { shot: { ...bust, at: [.5, -1.05, .6], wide: 4.5, yaw: -.12 } }],
  [3.7, { jaw: 0, body: {}, look: [.42, .22], head: { yaw: .16, roll: -.16, pitch: .02 }, face: { sorry: .5 }, hand: { 4: sore(.3, -.15, { rate: 8 }) } }],
  [4.3, { now: true, brisk: 2, hand: { 4: sore(.75, -.4, { rate: 26 }) }, lid: .9, low: .4, jaw: [.02, .22], head: { yaw: -.05, roll: .1, y: .08 } }],
  [4.65, { hand: { 4: u => sore(.08 + .05 * sin(u * 7), -.05 + .07 * cos(u * 7), { rate: 12 }) }, lid: 0, low: 0, jaw: 0, look: [.4, .18], head: { yaw: .1, roll: -.14 } }],
  // you
  [5.3, { blink: .28, shot: near, look: [0, -.45], face: { sorry: 1.15 }, mood: 'sorrow', glow: .2, pupil: .62, head: { roll: .16, pitch: .03 }, jaw: u => { const q = .035 * max(0, sin(u * 24)) * during(u, .5, 1.3); return [q, q]; } }],
  [6.9, { face: { sorry: .2 }, pupil: .4, mood: ['sorrow', 'anger', .4], look: [0, -.42] }],
  [7.2, { face: { cross: 1 }, lid: .06, pupil: .28, mood: 'anger', glow: .3, head: { pitch: .02, z: .25, y: -.1, roll: -.05 }, body: { z: .2 } }],
  [8.2, { blink: .3, shot: bust, face: { weary: 1.5 }, browY: .2, look: [.1, .05], mood: 'calm', glow: 0, body: { z: 0 }, head: { yaw: .24, pitch: .22, roll: -.08 }, jaw: 0 }],     // she is not speaking to you
  [9.0, { lid: [-.55, 0], look: [-.35, -.4], lookSmall: [-.35, -.4] }],
]);

// ---------------------------------------------------------------- stagger: stars

/** Eight eyes, eight ideas of which way is up. */
const swim = (r, f) => u => Array.from({ length: 8 }, (_, i) => r * (i % 4 ? 1.1 : 1) * f(u * (3.4 + (i * 5 % 7) * .5) * (i % 2 ? -1 : 1) + i * 1.9));
const COLORS = ['hope', 'fear', 'sorrow', 'joy', 'fear', 'spite', 'hope', 'shame'];
/** They come back one at a time, and there is always one. */
const WAKES = [.75, .35, 1.3, 0, 9, 1.05, .15, .55];
const TAP = 6.75, WALL = 3.1;
const stagger = play(9.4, [[.02, mode('stagger', 4.6)], [4.1, rest]], [
  [0, { climb: 0, shot: bust, now: true, face: { sorry: .5 }, lid: [0, .42], small: .1, pupil: .28, tints: COLORS.map(c => ['calm', c, .85]), look: [0, 0], strayX: swim(.38, cos), strayY: swim(.36, sin), jaw: u => [.04 + .04 * sin(u * 3), .2 + .06 * sin(u * 2.3)], whisk: -1, browY: [.12, -.04], palp: u => [[-.55, -2.35 + .06 * sin(u * 3), 1.1], [.62, -2.3 + .06 * sin(u * 3.7), 1.1]], head: u => ({ roll: .1 * sin(u * 2.4), yaw: .1 * sin(u * 1.7), pitch: .05 }) }],
  // there was a wall here
  [.8, { shot: { ...SHOTS.body, on: 'stage', at: [1.05, -1.5, .3], tall: 8, wide: 5.7, yaw: -.1 }, body: { yaw: .3 }, head: u => ({ yaw: .3, roll: .1 * sin(u * 2.4), pitch: .05 }),
    hand: { 3: stage(-2.4, 1.5, -.3, { rate: 9 }), 5: stage(2.8, 1.3, -.5, { rate: 9 }), 6: stage(2.5, 2.2, -.5, { rate: 9 }), 4: u => stage(WALL - .6 * max(0, sin(u * 10)), -1.5 + .6 * sin(u * 3.4), 1.5, { point: [1, .3, .05], rate: 24 }) } }],
  [2.4, { body: { yaw: .3, x: .32, roll: -.12 }, head: { yaw: .25, roll: -.1, pitch: .05 }, low: .25, lid: [.3, .5], hand: { 4: stage(WALL, -1.35, 1.5, { point: [1, .3, .05] }) } }],  // here it is
  [3.05, { now: true, brisk: 1.7, body: { x: .7, y: -.4, roll: -.35 }, head: { roll: -.3 }, face: { startled: .9 }, hand: { 4: stage(4.1, -3.7, 1.4, { point: [.5, -.8, .1], damp: .5 }) } }],   // no
  [3.65, { brisk: 1, body: {}, head: { pitch: -.05 }, face: { weary: 1 }, hand: { 3: null, 4: null, 5: null, 6: null } }],
  [4.2, { shot: near, brisk: 1.6, face: { cross: .4 }, lid: 1, small: 1, tints: null, strayX: REST.strayX, strayY: REST.strayY, jaw: 0, whisk: 0, palp: [null, null], head: u => ({ yaw: .42 * shiver(u, 0, 4, .75), pitch: -.02 }) }],
  [5.0, { face: {}, lid: 0, small: 0, each: u => WAKES.map((w, i) => i === 4 ? 1 : 1 - over(u, w, w + .1)), pupil: .4, look: [-.24, 0], lookSmall: [-.24, 0], head: {} }],
  [6.35, { look: [.35, 0], lookSmall: [.35, 0], browY: [0, .1], head: { roll: -.1 } }],
  [TAP, { hand: { 4: u => head(.72 + .16 * max(0, cos(u * 12)), -1.42, 1.62 + .12 * max(0, cos(u * 12)), { point: [-.75, .5, -.4], rate: 28 }) } }],
  [TAP + .95, { now: true, brisk: 2, each: REST.each, face: { startled: .8 }, look: you(), lookSmall: you(), head: { y: .06 }, hand: { 4: head(1.3, -2.2, 1.7, { point: [-.2, 1, 0] }) } }],
  [8.3, { blink: .3, face: { pleased: .4 }, lid: .2, browY: .05, look: [.05, .05], lookSmall: null, head: { pitch: .1, yaw: .05 }, hand: { 4: null } }],
], { start(s) { s.rig.posture.jolt(5, 5); s.rig.crack(1); } });

// ---------------------------------------------------------------- lose a leg

const loss = play(14, [[.9, s => { s.cut(1); s.rig.posture.jolt(1.5, 1.2); }]], [
  [0, { climb: u => u < .9 ? 1 : 0, speed: .8, shot: { ...SHOTS.body, tall: 10, wide: 7.4 }, face: { weary: .4 }, look: [.05, .15] }],
  // she does not make a sound
  [.92, { now: true, speed: .3, face: { startled: .5 }, pupil: .26, look: u => [lerp(-.42, -.3, over(u, .3, 2)), lerp(.08, -.5, over(u, .15, 1.7))], head: u => ({ yaw: -.38 * over(u, .25, .8), roll: .1 * over(u, .4, 1), pitch: lerp(.04, -.14, over(u, .5, 1.8)) }) }],
  [2.6, { shot: near, face: {}, browY: .08, pupil: .3 }],
  [3.7, { blink: .3 }],
  // where it was
  [4.4, { speed: .5, look: [-.36, .2], face: { sorry: .35 }, mood: ['calm', 'hollow', .5], pupil: .4 }],
  [4.75, { shot: { ...SHOTS.bust, wide: 4.8, yaw: -.16 }, head: { yaw: -.5, roll: .2, pitch: .08 }, hand: { 0: body(-1.75, -.55, 1.2, { point: [.6, .7, -.4], rate: 3.6, damp: 1 }) } }],
  [6.2, { hand: { 0: body(-1.95, -.95, 1.35, { point: [.3, .8, -.2], rate: 2.6, damp: 1 }) }, mood: ['hollow', 'sorrow', .5], low: .1 }],     // and does not touch it
  [7.0, { shot: near, look: [-.2, -.46], face: { sorry: 1.1 }, mood: 'sorrow', glow: .1, pupil: .6, head: { yaw: -.16, pitch: -.02, roll: .16 }, hand: { 0: null } }],
  [9.1, { blink: 1.3, head: { yaw: -.06, pitch: -.16, roll: .1, y: -.06 }, body: { y: -.08 }, look: [0, -.3] }],
  // very well. Seven
  [10.5, { face: { sorry: .55 }, lid: .06, browY: .06, look: [.02, .12], mood: ['sorrow', 'calm', .45], glow: 0, pupil: .44, head: { pitch: .13, y: .06 }, body: { y: .1 }, whisk: .3 }],
  [11.7, { shot: SHOTS.whole, climb: 1, speed: u => lerp(.35, .7, over(u, 0, 1.5)), body: {} }],
], { end(s) { s.grow(1); } });

export const MOVES = {
  Climb: climb, Spit: spit, Drop: drop, Yank: pull, 'Yank, held': held, Web: web, 'Reel in': reelIn, Bitten: bitten, Stagger: stagger, 'Lose a leg': loss,
};
