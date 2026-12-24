// How it ends: the last leg, and what you do then.
//
// Her line has parted and her legs have gone. What she held you by is all that holds her: it runs up out of sight to you, and she hangs from it
// by the two little arms, with her silk swung round underneath. The game turns her face over as well; here she keeps it the right way up, to be looked at.
//
// She is moved from here and not by the game: run(s, dt) is the weight of her, act(a, s) what she thinks about it, and dress(s) the silk, once she is posed.
import * as THREE from 'three';
import { FACE, clamp, during, ease, keys, lerp, over, shiver, SHOTS } from '../acting.js';

const { PI, sin, cos, min, max, exp, abs } = Math;
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
/** The two little arms: which is which, where the points of them are, and where they start. */
const LEFT = 0, RIGHT = 1, POINT = s => [-.14 * s, -2.12, .945 + .022 * s], LIPS = [0, -1.66, .985];
/** How far in front of the middle of her head the thread runs. */
const FRONT = 1.22;

// ---------------------------------------------------------------- silk

/** A soft way through a few places. */
const curve = (places, n = 24) => new THREE.CatmullRomCurve3(places, false, 'centripetal').getPoints(n);
/** A length of silk to lay through any places: one ply, or two laid round each other like her line. */
function cord(mat, { r, plies = 1, seg = 90, sides = 7, thin = 0 }) {
  const n = (seg + 1) * (sides + 1) * plies, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = [], col = [], idx = [];
  for (let k = 0; k < plies; k++) for (let i = 0; i <= seg; i++) for (let j = 0; j <= sides; j++) {
    uv.push(0, (k * 6 + j / sides * 2) / 57); const c = plies > 1 ? .8 + .1 * sin(i * .6 + k) : 1; col.push(c, c * .96, c * .88);
    if (i < seg && j < sides) { const q = k * (seg + 1) * (sides + 1) + i * (sides + 1) + j, m = q + sides + 1; idx.push(q, q + 1, m, q + 1, m + 1, m); }
  }
  const g = new THREE.BufferGeometry(), at = (a, w) => new THREE.BufferAttribute(a, w).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', at(pos, 3)); g.setAttribute('normal', at(nor, 3)); g.setAttribute('uv', at(new Float32Array(uv), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  const T = V(), N = V(0, 0, 1), B = V(), p = V(), q = V(), c = V(), o = V();
  /** `from` is how far along it the first place is, so that the twist stays with the silk. */
  m.lay = (places, from = 0) => {
    const far = [0]; for (let i = 1; i < places.length; i++) far.push(far[i - 1] + places[i].distanceTo(places[i - 1]));
    const long = far.at(-1), where = (d, to) => { let k = 1; while (k < far.length - 1 && far[k] < d) k++; return to.copy(places[k - 1]).lerp(places[k], clamp((d - far[k - 1]) / (far[k] - far[k - 1] || 1))); }; N.set(0, 0, 1);
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, h = from + u * long; where(u * long, p); where(min(long, u * long + .03), q); where(max(0, u * long - .03), c); T.copy(q).sub(c).normalize();
      N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-4) N.set(1, 0, 0).addScaledVector(T, -T.x); N.normalize(); B.crossVectors(T, N);
      const w = r * (1 - thin * u);
      for (let k = 0; k < plies; k++) {
        const a = h * 11.22 + k * PI; c.copy(p); if (plies > 1) c.addScaledVector(N, cos(a) * w * .82).addScaledVector(B, sin(a) * w * .82);
        for (let j = 0; j <= sides; j++) {
          const b = j / sides * 2 * PI, v = (k * (seg + 1) + i) * (sides + 1) + j; o.copy(N).multiplyScalar(cos(b)).addScaledVector(B, sin(b));
          pos.set([c.x + o.x * w, c.y + o.y * w, c.z + o.z * w], v * 3); nor.set([o.x, o.y, o.z], v * 3); g.attributes.uv.array[v * 2] = h * 1.25;
        }
      }
    }
    for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true;
  };
  return m;
}

/** A loose end: beads on a string, that only know how far apart they are. */
function strand(places, link) {
  const now = places.map(p => p.clone()), was = places.map(p => p.clone()), d = V();
  return {
    now, was,
    step(dt, { pin, pull = 14, keep = .985, off }) {
      const n = Math.ceil(dt * 120), h = dt / n;
      for (let k = 0; k < n; k++) {
        now.forEach((p, i) => { d.copy(p).sub(was[i]).multiplyScalar(keep); was[i].copy(p); p.add(d); p.y -= pull * h * h; });
        for (let r = 0; r < 10; r++) {
          for (const i in pin) now[i].copy(pin[i]);
          for (let i = 1; i < now.length; i++) { d.copy(now[i]).sub(now[i - 1]); const l = d.length() || 1; d.multiplyScalar((l - link) / l / 2); now[i].sub(d); now[i - 1].add(d); }
          if (off) for (const p of now) { d.copy(p).sub(off.at); const l = d.length(); if (l < off.r) p.addScaledVector(d, off.r / (l || 1) - 1); }
        }
        for (const i in pin) now[i].copy(pin[i]);
      }
    },
  };
}

/** The end of a rope, come undone. */
function frays(mat, r, long) {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) { const c = cord(mat, { r: r * (1 - i % 3 * .25), seg: 8, sides: 5, thin: .8 }), a = i * 2.4, w = long * (.3 + .12 * (i % 4)), l = long * (.6 + .1 * (i * 7 % 5)); c.lay(curve([V(cos(a) * .03, .05, sin(a) * .03), V(cos(a) * w * .35, -l * .45, sin(a) * w * .35), V(cos(a) * w, -l * (i % 3 ? 1 : .8), sin(a) * w)], 8)); g.add(c); }
  return g;
}

// ---------------------------------------------------------------- her weight

const spring = (o, k, to, dt, w, z) => { const v = `${k}V`; o[v] = (o[v] ?? 0) + ((to - o[k]) * w * w - 2 * z * w * (o[v] ?? 0)) * dt; o[k] += o[v] * dt; };

/** What every one of these begins with: nothing left but her head, her thimble and her silk. */
function begin(s, keep) {
  s.line = false; s.done = {}; s.sim.scrollV = 0; for (const i of ALL) if (i !== keep) s.lose(i);
  // y: how high the middle of her head is; th: how far round she has swung; turn: which way her silk is, PI is under her; top: where you are
  s.her = { y: 0, th: 0, turn: PI, loll: 0, bob: 0, x: 0, z: 0, yaw: 0, side: 0, top: 13 };
  s.sim.larva.y = -99;
  s.thread = cord(s.mats.fuzz, { r: .016, seg: 200 }); s.stage.add(s.thread);
  s.knots = [0, 1, 2].map(i => { const k = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), s.mats.fuzz); k.scale.set(1, 1.5 - i * .2, 1); k.castShadow = true; s.stage.add(k); return k; });
  s.tail = cord(s.mats.silk, { r: .05, plies: 2, seg: 60, thin: .35 }); s.stage.add(s.tail); s.end = frays(s.mats.fuzz, .016, .34); s.stage.add(s.end);
}
function finish(s) {
  for (const i of ALL) s.grow(i);
  s.stage.traverse(m => m.geometry?.dispose());
}
/** Once, when its time comes. */
const once = (s, t, f) => { if (s.time >= t && !s.done[t]) { s.done[t] = true; f(); } };

/** Swinging on the end of it. `side` is how far off to one side of the thread her head hangs: one arm is enough to hold her, and that keeps it clear of her eyes. */
function sway(s, dt, { y = s.her.y, still = .16, turn = PI, side = 0 } = {}) {
  const h = s.her, w = 2.3; h.y = y;
  h.thV = (h.thV ?? 0) + (-w * w * sin(h.th) - 2 * still * w * (h.thV ?? 0)) * dt; h.th += h.thV * dt;
  spring(h, 'bob', 0, dt, 15, .22); spring(h, 'side', side, dt, 6, .5); spring(h, 'turn', turn + h.th * 1.5 + h.side * .30, dt, 5.2, .24); spring(h, 'loll', clamp(-(h.turnV ?? 0) * .09, -.5, .5), dt, 9, .3);
}
/** A place on the thread, by how high it was when it hung straight. */
const onThread = ({ th, top, x }, y) => V(x + sin(th) * (top - y), top - cos(th) * (top - y), FRONT);
/** Where that has her. */
function hang(h) { const p = onThread(h, h.y + h.bob); return { at: [p.x - h.side * cos(h.th * .8), p.y - h.side * sin(h.th * .8), h.z], roll: h.th * .8, yaw: h.yaw, under: h.turn - h.th * .8, loll: h.loll }; }

// ---------------------------------------------------------------- her hands and eyes

/** Little arms: each has hold of the thread so high above her head's middle (a number), or is somewhere on her head (a place): at her heart, or holding on to her hat. */
const HIGH = .92, LOW = .70, ASIDE = .44, HEART = [-.10, -2.10, 1.48], BRIM = [-1.02, -.86, 1.30];
/** Where the thread has been mended, by height. */
const KNOTS = [1.75, 3.3, 5.1];
function arms(a, s, left, right) {
  [left, right].forEach((p, i) => { if (typeof p === 'number') { p = s.into('head', onThread(s.her, p).toArray()).toArray(); p[2] = max(p[2], 1.72); } a.palp[i] = p; });   // never through the brim of her hat
}
/** Shuts them, quickly, at each of these times. */
const blink = (a, t, times, long = .22) => { for (const at of times) for (const i of ALL) a.each[i] += during(t, at + i % 4 * .025, at + i % 4 * .025 + long, long * .45); };
const both = (a, x) => { a[0] += x; a[1] += x; };
/** One face into another. */
const mix = (a, t, list) => { for (const [from, to, face, k = 1, rise = .25, fall = .35] of list) { const w = during(t, from, to, rise, fall); if (w > .01) face(a, w * k); } };

/** The thread, from her lips and through whichever hands have it, up to you; or up to wherever else. `loop` is how much of it hangs slack by her cheek. */
function string(s, { held = [LEFT, RIGHT], up, loop = 1 } = {}) {
  const lips = s.at('head', LIPS), hands = held.map(i => s.at(`palp${i ? 1 : -1}`, POINT(i ? 1 : -1))).sort((p, q) => p.y - q.y);
  const slack = loop > .05 ? [[.08, -1.86, 1.30], [.36, -2.00, 1.40], [.74, -1.80, 1.40], [.68, -1.20, 1.50]].map(p => s.at('head', p.map((x, i) => lerp([.05, -1.8, 1.25][i], x, loop)))) : [];
  s.thread.lay([...(hands.length ? curve([lips, ...slack, hands[0]], 40) : [lips]), ...hands.slice(1), ...(up ? curve([hands.at(-1), ...up]) : [onThread(s.her, s.her.top)])]);
  s.knots.forEach((k, i) => { const y = KNOTS[i], hand = hands.at(-1) ?? lips; k.position.copy(hand).lerp(onThread(s.her, s.her.top), clamp((y - hand.y) / (s.her.top - hand.y))); k.visible = !up && y > hand.y + .1; });
}
/** What is left of her line, trailing from her silk. */
function trail(s, dt) {
  const tip = s.at('tip', [0, 4.25, 0]), mid = s.at('spool', [0, 1.96, 0]);
  s.loose ??= strand(Array.from({ length: 12 }, (_, i) => tip.clone().add(V(.02 * i, -.16 * i, .02 * i))), .16);
  if (dt > 0) s.loose.step(min(dt, .05), { pin: { 0: tip }, off: { at: mid, r: 1.22 } });
  s.tail.lay(curve(s.loose.now)); const [p, q] = s.loose.now.slice(-2); s.end.position.copy(q); s.end.quaternion.setFromUnitVectors(V(0, -1), q.clone().sub(p).normalize());
}

// ---------------------------------------------------------------- what she looks like

const HANG = { at: [0, -1.0, .3], on: 'stage', tall: 8.6, wide: 5.2, yaw: -.3, pitch: 0 }, NEAR = { at: [0, .18, .7], on: 'stage', tall: 3.1, wide: 2.5, yaw: -.24, pitch: -.02 };
/** Closer, and going most of the way with her as she swings. */
const along = (shot, { at: [x] }) => ({ ...shot, at: [shot.at[0] + x * .8 - .1, shot.at[1], shot.at[2]] });
const at = (shot, y, more) => ({ ...shot, at: [shot.at[0], shot.at[1] + y, shot.at[2]], ...more });
/** Us, and you. */
const US = [-.35, .1], YOU = [.02, .47];
const { sorry, cross, startled, pleased, weary, doubt } = FACE;
const wonder = (a, k = 1) => { both(a.browY, .13 * k); both(a.browTilt, -.32 * k); a.pupil += (.74 - a.pupil) * k; both(a.jaw, .09 * k); a.whisk += .35 * k; };
const clench = (a, k = 1) => { both(a.lid, 1 * k); both(a.low, .34 * k); both(a.browY, -.06 * k); both(a.browTilt, .18 * k); a.browIn += .9 * k; a.whisk -= .6 * k; };
/** Eyes closing for good, one by one: which, and when. */
const close = (a, t, list, rise = .5) => list.forEach(([i, when]) => { if (t > when) a.each[i] = max(a.each[i], over(t, when, when + rise)); });

// ---------------------------------------------------------------- the last leg

/** The one she has left, how far below its grip her hip hangs, and where that is on her. */
const LEG = 7, REACH = 5.2, HIP = [.67, .49], GONE = 7.15, HELD = 7.76, LEAVES = 6.72, JOKE = 2.92, FINDS = 7.48, FROM = 9.5, DOWN = -4;
/** How far her foot has slid down the line, and how far over that leaves her. */
const SLID = [[1.9, 0], [2.0, .36, 'in'], [3.85, .36], [3.97, .86, 'in'], [5.2, .86], [6.5, 1.0], [6.78, 1.0], [6.84, 1.16]];
const OVER = [[1.9, .10], [2.0, .24], [3.85, .24], [3.95, .62], [6.78, .62], [6.84, .78]];
/** Where the end of the line is, before it goes. */
const END = FROM - 1.28;

const last = {
  straight: true, over: s => s.time > 14.3, end: finish,
  start(s) {
    begin(s, LEG); Object.assign(s.her, { turn: .1, y: FROM - 7, top: DOWN + 13, th: .05 }); s.claw = [0, FROM, .08];
    s.rope = cord(s.mats.silk, { r: .056, plies: 2, seg: 260 }); s.rope.lay([V(0, FROM + 3), V(0, FROM)]); s.torn = frays(s.mats.fuzz, .02, .5); s.stage.add(s.rope, s.torn);
  },
  run(s, dt) {
    const h = s.her, t = s.time;
    if (t < GONE) {                                        // from her own line, by one foot
      h.th = .06 * sin(t * 1.9) * exp(-max(0, t) * .2) + .05 * shiver(t, 2.0, 3, 1.4) + .10 * shiver(t, 3.95, 3, 1.8); spring(h, 'turn', keys(t, OVER), dt, 9, .3);
      once(s, 2.0, () => { h.bobV = -2.2; }); once(s, 3.97, () => { h.bobV = -3.4; }); once(s, 6.84, () => { h.bobV = -1.6; }); spring(h, 'bob', 0, dt, 17, .22); spring(h, 'loll', -(h.turnV ?? 0) * .06, dt, 9, .3);
      s.claw[1] = FROM - keys(t, SLID);
      const c = cos(h.turn), n = sin(h.turn), long = REACH - h.bob, d = 1.2 + .07 * ease(h.turn / PI);
      const x = long * sin(h.th) - (HIP[0] * c - HIP[1] * n), y = s.claw[1] - long * cos(h.th) - (HIP[0] * n + HIP[1] * c);
      h.x = x + n * d; h.y = y - c * d; h.vy = 0;
    } else if (t < HELD) {                                 // for a moment nothing has hold of her at all
      const fall = ease((t - GONE - .07) / .08); h.vy -= 40 * fall * dt; h.y += h.vy * dt; h.x += (0 - h.x) * 1.5 * dt; h.turn += (.4 + 2.2 * fall) * dt; h.bob = 0;
    } else {
      once(s, HELD, () => { s.off = s.leave(LEG); s.pin = s.at(`leg${LEG}.thigh`, [HIP[0], 2, .6]); Object.assign(h, { th: h.x / 13 + .13, thV: -.34, x: 0, bob: h.y - DOWN, bobV: -9, turnV: 6.5 }); });
      sway(s, dt, { y: DOWN, still: .17, side: ASIDE * over(t, 8.35, 8.9) });
      const u = t - HELD, { x, y, z } = s.pin; s.off.makeTranslation(x - 8 * u, y - 3 * u - 17 * u * u, z - 4 * u).multiply(new THREE.Matrix4().makeRotationZ(4.2 * u)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z));   // the jolt has it
    }
  },
  act(a, s) {
    const t = s.time, h = s.her, foot = [.28, .66]; a.thread = false; a.blink = false;
    a.hang = t < HELD ? { at: [h.x, h.y, .3 * (1 - over(t, GONE, HELD))], roll: h.turn * .3 * (1 - over(t, GONE, HELD)), under: h.turn * (1 - .3 * (1 - over(t, GONE, HELD))), loll: h.loll } : hang(h);
    a.hand[LEG] = t < GONE ? { to: s.claw, point: [-.25, .9, -.2], rate: 60, damp: 1 } : { to: [h.x + 1.5 + .5 * sin(t * 23), h.y + 5.6, .5], point: [-.2, .9, .1], rate: 30, damp: .8 };   // it still tries
    a.shot = t > JOKE && t < 3.88 ? { ...LAST, at: [.35, 2.15, .5], tall: 3.5, wide: 2.6 } : t < 1.95 ? { ...LAST, at: [.15, 2.62, .5], tall: 3.7, wide: 2.8 } : t < FINDS ? (t > 5.35 && t < LEAVES ? { ...LAST, at: [.65, 1.85, .5], tall: 4.2, wide: 3.2 } : LAST) : t < 8.9 ? at(HANG, DOWN) : along(at(NEAR, DOWN - .05, { tall: 3.5, wide: 2.7 }), a.hang);
   
    // nothing is the matter
    a.look = keys(t, [[.35, [.1, .12]], [.5, US], [1.15, US], [1.3, [.45, .3]], [2.02, [.45, .3]], [2.1, foot], [2.85, foot], [3.05, US], [3.45, US], [3.6, [.5, .35]], [3.98, [.5, .35]], [4.06, foot],
      [5.35, foot], [5.7, US], [GONE, US], [GONE + .05, [0, .3]], [HELD, [0, .5]], [10.35, [0, .1]], [10.5, [.05, -.6]], [11.15, [.05, -.6]], [11.7, YOU], [15, YOU]]);
    a.head.pitch = keys(t, [[.3, .24], [.58, .05], [1.0, .10], [1.35, .30], [2.0, .30], [2.12, .12], [2.3, .34], [2.9, .34], [3.15, .04], [3.45, .04], [3.62, .32], [3.98, .32], [4.1, -.05], [4.3, .36], [5.4, .36], [6.0, -.04], [6.45, -.04], [6.75, .20], [GONE, .20], [GONE + .15, .4], [HELD, .1], [HELD + .1, -.30], [9.6, -.24], [10.4, -.1], [10.6, -.34], [11.3, -.34], [12.0, .26], [15, .26]]);
    a.head.yaw = keys(t, [[.32, .20], [.62, -.18], [1.1, -.16], [1.35, .28], [2.0, .28], [2.15, .16], [2.9, .16], [3.1, -.18], [3.45, -.18], [3.65, .30], [4, .30], [4.2, .18], [5.45, .18], [6.0, -.20], [GONE, -.20], [HELD, 0], [15, 0]]);
    a.head.roll = keys(t, [[4.0, 0], [4.2, -.10], [5.5, -.10], [6.1, .10], [6.9, .02], [HELD, 0], [12.7, 0], [13.2, .13], [15, .13]]);
    const prim = max(during(t, -1, 2.02, .1, .04), during(t, 3.4, 4.0, .25, .04), during(t, 6.45, GONE + .02, .3, .04) * .7);
    both(a.lid, .46 * prim); both(a.browY, .07 * prim); a.whisk += .5 * prim; a.browTilt[0] -= .1 * prim; a.browTilt[1] += .1 * prim;
    mix(a, t, [[2.02, 2.9, startled, 1, .06, .4], [2.95, 3.55, doubt, .8, .2, .2], [4.0, 5.5, startled, 1, .06, .5], [5.4, 6.75, sorry, .75, .5, .4], [6.84, 7.0, startled, .5, .05, .1], [GONE, HELD, startled, 1, .05, .04],
      [HELD, 10.0, clench, 1, .05, .3], [9.85, 12.2, startled, .8, .2, .8], [9.9, 12.6, sorry, .7, .2, .7], [12.1, 15, wonder, 1, .9, .3]]);
    a.cut = [JOKE, 3.88, LEAVES, FINDS].some(c => abs(t - c) < .03);     // she drops out of one picture and into the next
    a.pupil = lerp(a.pupil, .62, during(t, 5.6, 6.9, .6, .2)); both(a.jaw, .14 * during(t, 4.0, 4.7, .08, .4));
    a.mood = t < GONE ? ['calm', 'sorrow', .55 * over(t, 5.5, 6.2)] : t < 12 ? ['sorrow', 'fear', over(t, GONE, GONE + .1)] : ['fear', 'hope', over(t, 12.1, 13.1)]; a.glow = .10 * over(t, HELD, 9.6) + .08 * over(t, 12.2, 13);
    // she does not want to look. A small one goes first
    if (t > HELD) [[7, 9.0, 1.4], [4, 9.3, .8]].forEach(([i, when, wide]) => { a.each[i] -= wide * over(t, when, when + .12) * (1 - over(t, 9.75, 10.0)); });
    blink(a, t, [.95, 3.2, 12.75], .24); blink(a, t, [6.12], .5);
    // the little arms: one goes for the foot, as if it could; then both for the only thing there is
    if (t > 4.35 && t < 5.4) a.palp[RIGHT] = [.62 + .05 * sin(t * 17), -.22 + .06 * sin(t * 13), 1.7];
    if (t > 2.02 && t < 2.6) a.palp = [[-1.15, -2.05, 1.6], [1.2, -1.9, 1.6]]; if (t > 3.98 && t < 4.35) a.palp = [[-1.35, -1.5, 1.7], [1.4, -1.35, 1.7]];
    if (t > GONE && t < HELD - .1) a.palp = [[-1.1 + .3 * sin(t * 31), -.7, 1.7], [1.1 + .3 * sin(t * 27), -.7, 1.7]];
    if (t >= HELD - .1) arms(a, s, t > 13.27 ? [-.86, -.72, 1.95] : t > 13.1 ? [-1.25, -1.75, 1.75] : t > 11.5 ? HEART : t > 8.75 ? BRIM : h.y + (t < HELD ? .6 : HIGH), h.y + (t < HELD ? .45 : LOW)); a.brisk = t > GONE && t < HELD + .3 ? 2.2 : 1;
  },
  dress(s) {
    const t = s.time, h = s.her, foot = s.claw[1];
    if (t < GONE) {                                        // the foot slides, and the line does not
      const x = p => .05 * sin(p * 2 + t * 1.6), low = END - .1; s.rope.lay([V(0, 16, .05), V(0, foot + 1.4, .05), V(0, foot, .07), ...(foot - low > .3 ? [V(x(1) * .4, (foot + low) / 2, .09)] : []), V(x(2) * .6, low, .10)], 16 - foot);
      s.torn.position.set(x(2) * .6, low, .10); s.torn.quaternion.identity();
    } else {                                               // and goes back up like something let go of
      const u = t - GONE, y = END + u * 5 + u * u * 30; s.rope.visible = s.torn.visible = y < 15;
      const p = Array.from({ length: 12 }, (_, i) => { const k = i / 11; return V(sin(k * 9 + u * 24) * .85 * (1 - k) * min(1, u * 7), lerp(y, 17, k), .05); }); if (s.rope.visible) { s.rope.lay(curve(p, 80)); s.torn.position.copy(p[0]); s.torn.quaternion.setFromUnitVectors(V(0, -1), p[0].clone().sub(p[1]).normalize()); }
    }
    const you = over(t, GONE + .08, HELD - .04) * PI, far = [.9 * cos(you / 2), h.y];     // she goes past you on the way down
    if (t < HELD) {
      const lips = s.at('head', LIPS), e = V(far[0] + 13 * sin(you), h.y - 14 * cos(you), 1.1), slack = sin(you) * 2.4;
      s.thread.lay(curve(Array.from({ length: 9 }, (_, i) => { const k = i / 8; return lips.clone().lerp(e, k).add(V(sin(k * 7 + t * 9) * slack * .25 * sin(k * PI), -sin(k * PI) * slack, 0)); }), 60)); s.knots.forEach(k => { k.visible = false; });
    } else if (t < HELD + .2) { s.thread.lay([s.at('head', LIPS), s.at('head', [.2, -1.05, 1.6]), onThread(h, h.top)]); s.knots.forEach(k => { k.visible = false; }); }
    else string(s, { held: t > 8.75 ? [RIGHT] : [LEFT, RIGHT], loop: .4 + .6 * over(t, HELD + .1, HELD + .5) });
    trail(s, s.dt);
  },
};
const LAST = { at: [.1, 5.4, .3], on: 'stage', tall: 10.4, wide: 5.2, yaw: -.3, pitch: 0 };

// ---------------------------------------------------------------- let go

const FELT = 7.9, PARTS = 10.7, FALLS = 12.9;

const letGo = {
  straight: true, over: s => s.time > 15.9, end: finish,
  start(s) { begin(s); s.her.th = .07; s.her.thV = .16; },
  run(s, dt) {
    const t = s.time, h = s.her;
    once(s, 1.45, () => { h.bobV = -1.1; }); once(s, 1.85, () => { h.bobV = -1.1; }); once(s, 3.0, () => { h.bobV = 1.2; });
    once(s, FELT, () => { h.bobV = -2.4; }); once(s, FELT + .34, () => { h.bobV = -1.3; });
    if (t < PARTS) { sway(s, dt, { y: 0, side: ASIDE * over(t, .3, 1.1) }); return; }
    // down as if through water, and then down
    once(s, PARTS, () => { h.from = onThread(h, h.y + h.bob).x; h.off = h.side; h.lean = h.th; });
    const u = t - PARTS, v = max(0, t - FALLS); h.th = 0; h.x = h.from - h.off; h.bob = 0;
    h.y = -.42 * ease(u / 1.8) * u - 14 * v * v; h.z = -34 * v * v; h.x = h.from - h.off + 10.5 * v * v; h.yaw = .03 * u + 1.9 * v * v; h.turn += (PI + .10 * u + .9 * v * v - h.turn) * 3 * dt; spring(h, 'loll', 0, dt, 6, .3);
  },
  act(a, s) {
    const t = s.time, h = s.her; a.thread = false; a.blink = false;
    a.hang = t < PARTS ? hang(h) : { at: [h.x, h.y, h.z], roll: h.lean * exp(-(t - PARTS)) + .16 * over(t, PARTS, FALLS + 1), yaw: h.yaw, under: h.turn, loll: h.loll };
    a.shot = t < 1.2 ? HANG : t < 5.3 ? along(at(NEAR, -.1, { tall: 3.6, wide: 2.9 }), a.hang) : t < PARTS + .4 ? along(at(NEAR, 0, { tall: 2.8, wide: 2.3 }), a.hang) : t < FALLS - .25 ? along(at(NEAR, -.45, { tall: 3.3, wide: 2.6 }), a.hang) : t < FALLS + 1.0 ? HANG : at(HANG, 2.6, { tall: 6.4, wide: 4 });
    // please; now listen; please
    a.look = keys(t, [[1.0, YOU], [2.7, YOU], [2.9, [0, -.1]], [3.05, [0, -.1]], [3.15, YOU], [4.7, YOU], [4.95, [-.1, -.35]], [5.5, [-.1, -.35]], [5.9, [0, .5]], [FELT + .04, [0, .5]], [FELT + .1, [.05, .72]], [FELT + .85, [.05, .72]], [FELT + 1.1, YOU], [PARTS + .9, YOU], [FALLS, [0, .75]], [20, [0, .75]]]);
    a.head.pitch = keys(t, [[1.1, .24], [1.9, .32], [2.7, .30], [2.95, -.06], [3.2, .02], [3.35, .14], [4.6, .14], [5.2, -.16], [5.6, -.16], [6.1, .16], [FELT, .16], [FELT + .1, .3], [FELT + 1, .22], [9.95, .22], [10.12, .08], [10.36, .30], [PARTS, .28], [FALLS, .12], [20, .1]]);
    a.head.roll = keys(t, [[.2, 0], [1.2, .10], [2.7, .10], [3.0, 0], [4.9, 0], [6.0, -.19], [FELT, -.19], [FELT + .1, 0], [9.0, 0], [9.6, .07], [FALLS, .2], [20, .2]]);
    a.head.yaw = keys(t, [[2.8, 0], [3.0, -.12], [4.6, -.10], [5.2, .10], [6, 0], [20, 0]]) + .09 * shiver(t, 3.35, 3, 1.05);
    mix(a, t, [[-1, 2.9, sorry, .95, .1, .3], [2.95, 4.95, cross, .95, .22, .5], [4.7, 5.9, weary, .55, .4, .5], [5.5, FELT, sorry, .85, .6, .05], [FELT, 9.0, startled, 1, .05, .9], [8.7, PARTS + 1.6, sorry, .34, .6, .8], [9.3, PARTS + 1.8, pleased, .85, .8, .8]]);
    // one brow gives in before the other
    a.browTilt[0] -= .42 * during(t, 4.4, 5.2, .25, .4); a.pupil = lerp(a.pupil, .70, during(t, 5.8, FELT, .8, .05)); both(a.lid, .32 * during(t, 3.0, 4.6, .2, .4)); both(a.browY, .05 * during(t, 9.4, 10.6, .5, .3));
    a.mood = t < 2.9 ? ['calm', 'sorrow', .45 * over(t, .2, 1.2)] : t < 4.4 ? [['calm', 'sorrow', .45], ['calm', 'anger', .92], over(t, 2.95, 3.3)] : t < FELT ? [['calm', 'anger', .92], ['calm', 'sorrow', .8], over(t, 4.5, 5.7)]
      : t < 9 ? [['calm', 'sorrow', .8], 'fear', over(t, FELT, FELT + .1)] : ['fear', 'fond', .85 * over(t, 9.0, 10.1)]; a.glow = .14 * over(t, 9.2, 10.4) * (1 - over(t, 12, 13));
    blink(a, t, [.55, 2.05, 5.05], .24); blink(a, t, [7.0, 9.15], .5);
    both(a.jaw, .10 * during(t, FELT, 8.6, .08, .4) + .05 * max(0, sin((t - 1.3) * 9)) * during(t, 1.3, 2.2) + .07 * max(0, sin((t - 3.3) * 15)) * during(t, 3.3, 4.4));
    // and then to bed. One of them wants another look at you
    close(a, t, [[7, PARTS + .30], [2, PARTS + .48], [5, PARTS + .62], [1, PARTS + .78], [6, PARTS + .90], [4, PARTS + 1.08], [0, PARTS + 1.38], [3, PARTS + .7]], .42);
    a.each[3] -= .75 * during(t, PARTS + 1.5, PARTS + 2.05, .18, .22);
    // her free hand does the talking
    const high = h.y + HIGH, low = h.y + LOW, say = keys(t, [[.35, 0], [.36, 1], [2.75, 1], [2.76, 2], [4.75, 2], [4.76, 3], [5.6, 3], [5.61, 4], [FELT, 4]]);
    const wag = .62 * sin((t - 3.35) * 9.5) * during(t, 3.35, 4.5, .1, .5);
    const free = t < FELT + .06 || t > 8.8 ? [null, [-1.42, -1.30 + .30 * (during(t, 1.3, 1.62, .14) + during(t, 1.75, 2.1, .14)), 1.9], [-1.12 + wag, -.74 + .1 * abs(wag), 1.75], [-.82, -2.35, 1.6], HEART][t < FELT + .06 ? say : 4] : BRIM;
    if (t < PARTS) arms(a, s, free ?? low, high); else a.palp = t < PARTS + .6 ? [[-.12, -2.08, 1.5], keys(t, [[PARTS + .1, [.45, -.3, 1.5]], [PARTS + .5, [1.15, -.95, 1.6]]])] : [[.02, -2.14, 1.42], [.16, -2.04, 1.52]];
    a.brisk = during(t, FELT, FELT + .5, .02, .3) > .1 ? 2 : t > PARTS ? .7 : 1;
  },
  dress(s) {
    const t = s.time, h = s.her; trail(s, s.dt);
    const say = t > .36;
    if (t < PARTS) { string(s, { held: say ? [RIGHT] : [LEFT, RIGHT] }); return; }
    // what she had hold of goes with her, and what you had hold of stays
    const u = t - PARTS, k = over(u, .05, .8), LET = [[.36, -2.0, 1.40], [.74, -1.80, 1.40], [.72, -1.20, 1.50], [.46, -.35, 1.50], [.50, .10, 1.50]], SIDE = [[.22, -1.92, 1.36], [.64, -1.98, 1.50], [1.02, -1.62, 1.52], [1.12, -1.0, 1.50], [1.16, -.30, 1.45]];
    s.thread.lay(curve([LIPS, ...LET.map((p, i) => p.map((x, j) => lerp(x, SIDE[i][j], k) + (j ? 0 : .05 * i * sin(u * 4 - i) + .22 * sin(k * PI) * (i > 2))))].map(p => s.at('head', p)), 60)); s.knots.forEach(m => { m.visible = false; });
    if (!s.yours) {
      const y0 = HIGH + .22, n = 34, link = (h.top - y0) / n, places = Array.from({ length: n + 1 }, (_, i) => V(h.from, y0 + i * link, FRONT));
      s.yours = strand(places, link); s.yours.was.forEach((p, i) => { const k = max(0, 1 - i / 14); p.y -= .034 * k; p.x += .010 * k; });
      s.empty = cord(s.mats.fuzz, { r: .016, seg: 200 }); s.stage.add(s.empty); s.wisp = frays(s.mats.fuzz, .008, .16); s.stage.add(s.wisp);
    }
    if (s.dt > 0) s.yours.step(min(s.dt, .05), { pin: { 34: V(h.from * .4, h.top, FRONT) }, pull: 7, keep: .990 });
    const bent = s.yours.now.map((p, i) => { const k = max(0, 1 - i / 4.5); return p.clone().add(V(.16 * k * k, .10 * k * k, .12 * k)); });   // it remembers her hand
    s.empty.lay(curve(bent, 120)); s.wisp.position.copy(bent[0]); s.wisp.quaternion.setFromUnitVectors(V(0, -1), bent[0].clone().sub(bent[1]).normalize());
  },
};

// ---------------------------------------------------------------- hold on

/** Hand over hand: when each one lets go of the thread to reach, where it takes hold again, and how she comes up after it. */
const LOWEST = -1.5, up = x => LOWEST + x;
const REACHES = { [LEFT]: [[-9, up(LOW)], [5.55, up(1.12), .42], [7.6, up(2.25), .42], [8.42, up(1.75), .01], [9.5, up(1.95), .36], [10.95, up(3.22), .26]], [RIGHT]: [[-9, up(HIGH)], [6.55, up(1.72), .44], [10.25, up(2.6), .32], [11.75, up(3.45), .34]] };
/** The reach is slow, and the pull is not. */
const RISES = [[6.02, 0], [6.28, .60, 'out'], [7.06, .60], [7.32, 1.20, 'out'], [8.10, 1.20], [8.32, 1.52, 'out'], [8.42, 1.52], [8.62, .82, 'in'], [9.92, .82], [10.14, 1.5, 'out'], [10.60, 1.5], [10.82, 2.15, 'out'], [11.25, 2.15], [11.48, 2.7, 'out']];
const PULLS = [[6.02, 6.28], [7.06, 7.32], [8.10, 8.32], [9.92, 10.14], [10.60, 10.82], [11.25, 11.48]];
const TOP = up(2.7);

const holdOn = {
  straight: true, over: s => s.time > 16.3, end: finish,
  start(s) { begin(s); s.her.y = LOWEST; s.her.th = .07; s.her.thV = .16; s.her.top = LOWEST + 13; },
  run(s, dt) {
    const h = s.her, t = s.time;
    once(s, 1.62, () => { h.bobV = -2.0; }); once(s, 3.35, () => { h.bobV = -1.2; }); once(s, 3.75, () => { h.bobV = -1.6; });
    PULLS.forEach(([from, to], i) => { const way = i % 2 ? .10 : -.10; once(s, from, () => { h.thV += way; h.lollV = (h.lollV ?? 0) + way * 14; }); once(s, to, () => { h.bobV = -1.5; h.turnV = (h.turnV ?? 0) - way * 6; }); });   // all that silk comes after her
    once(s, 8.62, () => { h.bobV = -4.2; h.thV = -.30; h.turnV = (h.turnV ?? 0) + 2.4; });
    once(s, 15.05, () => { h.bobV = 1.7; });                // and a little tug, to be sure of you
    sway(s, dt, { y: up(keys(t, RISES)), still: .2, side: ASIDE * (over(t, .3, 1.0) * (1 - over(t, 5.3, 5.9)) + over(t, 11.45, 11.95)) });
  },
  act(a, s) {
    const t = s.time, h = s.her; a.thread = false; a.blink = false; a.hang = hang(h);
    a.shot = t < .9 ? at(HANG, LOWEST + .9) : t < 5.3 ? along(at(NEAR, LOWEST), a.hang) : t < 11.7 ? { ...HANG, at: [0, LOWEST + .35 + .62 * keys(t, RISES), .5], tall: 5.4, wide: 3.7 } : along(at(NEAR, TOP, { tall: 2.8, wide: 2.3 }), a.hang);
    a.look = keys(t, [[1.6, YOU], [1.66, [.05, .72]], [2.95, [.05, .72]], [3.0, [-.1, .1]], [3.12, [.02, .7]], [3.9, [.02, .7]], [4.15, US], [4.6, US], [4.85, YOU], [8.44, YOU], [8.52, [0, -.6]], [9.0, [0, -.5]], [9.15, [-.15, .5]], [9.5, YOU], [14.75, YOU], [14.85, US], [20, US]]);
    a.head.pitch = keys(t, [[1.6, .24], [1.7, -.14], [2.9, -.14], [3.3, .12], [3.9, .2], [4.15, .02], [4.6, .02], [4.95, .28], [5.95, .3], [6.2, .1], [6.75, .3], [7.15, .3], [7.4, .1], [7.85, .3], [8.42, .3], [8.55, -.24], [9.0, -.2], [9.4, .26], [11.7, .30], [12.9, .36], [13.5, .24], [14.2, .12], [14.95, .06], [20, -.02]]);
    a.head.roll = keys(t, [[0, 0], [1.0, -.12], [1.6, -.12], [1.7, 0], [2.5, 0], [2.8, .10], [3.3, 0], [5.55, 0], [5.8, .12], [6.75, .10], [7.0, -.12], [7.85, -.10], [8.1, .12], [8.45, .1], [8.55, 0], [9.6, .10], [10.3, -.10], [11.0, .10], [11.6, 0], [13.4, 0], [14.3, -.16], [20, -.16]]);
    a.head.y = .10 * during(t, 12.0, 13.2, .8, .4);
    const pull = PULLS.reduce((k, [p, q]) => max(k, during(t, p - .12, q + .22, .12, .2)), 0);
    mix(a, t, [[-1, 1.62, sorry, .95, .1, .05], [1.62, 1.95, startled, 1, .05, .15], [1.85, 2.95, clench, 1, .16, .16], [2.9, 4.2, startled, .55, .12, .4], [3.5, 5.4, wonder, .9, .5, .4], [8.44, 9.15, startled, 1, .05, .3], [9.1, 9.6, cross, .8, .15, .2], [13.1, 20, pleased, 1, .9]]);
    cross(a, .5 * during(t, 5.3, 8.4, .3, .05) + .55 * during(t, 9.5, 11.7, .2, .3)); both(a.lid, .30 * pull); both(a.low, .22 * pull); a.browIn += .4 * pull; a.squash = .16 * pull; both(a.jaw, .08 * pull + .18 * during(t, 8.44, 9.0, .06, .3));
    // two of them will not wait to be told
    if (t > 1.8) [[6, 2.3, 1.4], [0, 2.52, .85]].forEach(([i, when, wide]) => { a.each[i] -= wide * over(t, when, when + .1) * (1 - over(t, 2.9, 3.05)); });
    // so near. It looks like hunger, and it is not that
    const near = during(t, 11.8, 13.3, .7, .6); a.pupil = lerp(a.pupil, .86, near); both(a.jaw, .26 * near); a.whisk += .9 * near; both(a.browY, .05 * near);
    const amber = [0, 1, 2, 3, 4, 5, 6, 7].map(i => over(t, [13.55, 13.0, 13.85, 13.3, 12.75, 14.0, 13.15, 13.7][i], [13.55, 13.0, 13.85, 13.3, 12.75, 14.0, 13.15, 13.7][i] + .3));
    const was = t < 1.62 ? ['calm', 'sorrow', .45 * over(t, .2, 1.2)] : t < 3.4 ? [['calm', 'sorrow', .45], 'fear', over(t, 1.62, 1.72)] : t < 8.44 ? ['fear', ['calm', 'hope', .4], over(t, 3.6, 4.9)] : t < 9.2 ? ['calm', 'fear', over(t, 8.44, 8.5)] : t < 11.6 ? ['fear', 'calm', over(t, 9.2, 9.6)] : ['calm', 'hollow', over(t, 11.8, 12.6)];
    a.tints = amber.map(k => [was, 'fond', k]); a.glow = .24 * over(t, 12.9, 14.2);
    const rest = over(t, 13.9, 14.7); both(a.lid, .38 * rest); a.whisk -= .3 * rest; a.pupil = lerp(a.pupil, .6, rest);
    blink(a, t, [.55, 4.0, 4.75, 9.3], .24); blink(a, t, [13.6], .6);
    // content. And then not quite asleep
    close(a, t, [[7, 14.40], [3, 14.46], [5, 14.52], [2, 14.56], [6, 14.62], [1, 14.66], [4, 14.62], [0, 14.74]], .28); const wake = over(t, 15.0, 15.14); a.each[0] -= 1.02 * wake; a.browY[0] += .08 * wake; a.browY[1] -= .03 * wake;
    const grip = i => { let g = REACHES[i][0][1]; for (const [when, y, long] of REACHES[i].slice(1)) if (t >= when) g = lerp(g, y, over(t, when, when + long)); return g; };
    const spare = t > .5 && t < 5.5 ? t > 1.62 && t < 3.3 ? BRIM : HEART : t > 11.7 ? t > 13.45 ? HEART : t > 12.05 ? [-.84 + .02 * sin(t * 23), -.34, 1.95] : BRIM : null;   // her other hand, where it is not in the way: her hat, her heart, and once, nearly, you
    arms(a, s, spare ?? max(grip(LEFT), h.y + .50), max(grip(RIGHT), h.y + .56));   // and what she has climbed runs down through them
    if (!spare) for (const i of [LEFT, RIGHT]) for (const [when, , long] of REACHES[i].slice(1)) if (long > .1) { const k = during(t, when, when + long, long * .45); a.palp[i] = a.palp[i].map((x, j) => x + [i ? .34 : -.34, 0, .30][j] * k); }
    // there, there
    if (t > 13.9) { const pat = max(during(t, 13.95, 14.2, .1), during(t, 14.32, 14.57, .1)); a.palp[LEFT] = a.palp[LEFT].map((x, j) => x + [-.06 * pat, -.10 * pat, .42 * pat][j]); }
    a.brisk = during(t, 8.42, 8.9, .02, .2) > .1 || t > 1.6 && t < 1.8 ? 2 : 1;
  },
  dress(s) { trail(s, s.dt); string(s, { held: s.time > .5 && s.time < 5.75 || s.time > 11.7 ? [RIGHT] : [LEFT, RIGHT] }); },
};

export const MOVES = { 'The last leg': last, 'Let go': letGo, 'Hold on': holdOn };
