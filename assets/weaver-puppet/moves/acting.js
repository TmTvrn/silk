// What the Weaver has to act with. A move in moves/acts/ sets these every frame, on top of what the game has her do;
// here they are eased into place, so that a move only says where things should go and how briskly.
//
// Angles are radians, places are in the units she is modelled in, and x is to the right as you face her.
import * as THREE from 'three';

const { min, max, sin, exp, PI, abs } = Math;
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, k) => a + (b - a) * k;
/** 0 to 1 between two times, eased. */
export const over = (t, a, b) => ease((t - a) / (b - a));
/** Up over `rise` from time a, and down again over `fall` to time b. */
export const during = (t, a, b, rise = .2, fall = rise) => min(over(t, a, a + rise), 1 - over(t, b - fall, b));
/** A few shakes that die away, from time a. */
export const shiver = (t, a, times = 3, long = .5) => t < a || t > a + long ? 0 : sin((t - a) / long * times * 2 * PI) * (1 - (t - a) / long);
/** Pose to pose: [[time, value, ease?], ...]. Values are numbers or arrays of them. ease: 'in', 'out', 'snap' (hold, then go at the end), 'over' (past it and back), or smooth. */
export function keys(t, list) {
  let i = 0; while (i < list.length - 1 && t >= list[i + 1][0]) i++;
  const [ta, a] = list[i], next = list[i + 1]; if (!next || t <= ta) return a;
  const [tb, b, how] = next; let k = clamp((t - ta) / (tb - ta || 1));
  k = how === 'in' ? k * k : how === 'out' ? 1 - (1 - k) ** 2 : how === 'snap' ? ease((k - .75) * 4) : how === 'over' ? 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 : ease(k);
  return Array.isArray(a) ? a.map((x, j) => lerp(x, b[j], k)) : lerp(a, b, k);
}

/** What her eyes are the color of. */
export const MOODS = {
  calm: '#b9bfc2', fond: '#e8b070', anger: '#8e0f0a', fear: '#f3f0c8', sorrow: '#5f7fc4', spite: '#93994a', shame: '#9a6f9e', hope: '#ffd58a', hollow: '#4d5358', joy: '#ffc4a8',
};
const COLOR = Object.fromEntries(Object.entries(MOODS).map(([k, v]) => [k, new THREE.Color(v).toArray()]));
/** A mood by name, a color of three numbers, or [mood, mood, how far between]. */
export function color(m) { return typeof m === 'string' ? COLOR[m] : typeof m[0] === 'number' ? m : color(m[0]).map((x, i) => lerp(x, color(m[1])[i], m[2])); }

/** Where the camera can be asked to go. `at` is a place on the still pose, `on` what it goes along with, `tall` and `wide` what has to fit. */
export const SHOTS = {
  whole: { at: [0, -.2, 0], on: 'stage', tall: 14.6, wide: 7.2, yaw: -.42, pitch: 0 },
  body: { at: [0, -1.4, .3], on: 'body', tall: 9, wide: 6.4, yaw: -.36, pitch: 0 },
  bust: { at: [0, -1.5, .5], on: 'body', tall: 5.6, wide: 4.4, yaw: -.3, pitch: -.02 },
  face: { at: [0, -1.45, .8], on: 'head', tall: 2.7, wide: 2.3, yaw: -.24, pitch: -.03 },
};

/** Nothing on her mind. Pairs are [her part on the left as you see it, the one on the right]. */
const blank = () => ({
  // eyes
  look: [0, 0],                // where all eight point: across (+ right), up (+). About .7 is as far as they go. 0,0 is straight out of her face
  lookSmall: null,             // the six small ones, if they are looking somewhere else
  strayX: [0, 0, 0, 0, 0, 0, 0, 0], strayY: [0, 0, 0, 0, 0, 0, 0, 0], // how far any one eye wanders off from where the rest look
  pupil: .44,                  // .2 pinned with fright, .44 easy, .75 wide with love or in the dark
  lid: [0, 0],                 // upper lids: 0 open, .5 half, 1 shut
  low: [0, 0],                 // lower lids: .15 a smile, .3 a squint
  lidTilt: [0, 0],             // + inner corners down, angry; - outer corners down, sorry
  small: 0,                    // how much further shut the small ones are
  each: [0, 0, 0, 0, 0, 0, 0, 0], // and any one of them alone (0-3 left: great, then three small; 4-7 right)
  mood: null, tints: null,     // a mood for all of them (see color()); or eight, one for each
  glow: 0,                     // lit from inside, 0 to 1
  blink: true,                 // false: she does not blink of her own accord
  // face
  browY: [0, 0],               // + up. .16 is startled, -.1 low
  browTilt: [0, 0],            // + inner ends down, cross; - inner ends up, pleading. About .5 either way
  browIn: 0,                   // knotted together, 0 to 1
  jaw: [0, 0],                 // each fang swung out, on top of the game: .1 parted, .35 wide
  palp: [null, null],          // where the point of each little arm goes, on her head, as [x, y, z]; null is with the thread. Rest is [-+.14, -2.12, .95]
  whisk: 0,                    // whiskers: + bristling forward, - drooping
  // carriage, on top of the game's
  head: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 },   // yaw + to the right, pitch + up, roll + tips her crown to the right. .5 is a lot
  body: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 },   // turns about her waist; the feet stay where they are planted
  hang: null,                  // { at: [x,y,z] the middle of her head on the stage, roll, yaw, under, loll }: she is hung there and not on her line. `under` swings her body round her head, PI is right below it; `loll` is her silk on its waist. Not eased
  squash: 0, spin: 0,          // her silk: + squeezed, and turned round
  // legs by number: 0-3 on the left, 4-7 on the right; 0 and 4 are her hands. null leaves a leg to the game.
  // on 'thread' y is 0 at her mouth and runs down it: [.1, -2, 0] has hold of it two along
  // { to: [x,y,z], on: 'stage' | 'body' | 'head' | 'thread', w: 0..1, point: [x,y,z] the way the last joint points, rate: 14 how brisk, damp: .75 }
  hand: [null, null, null, null, null, null, null, null],
  thread: true,                // the silk from her mouth
  brisk: 1,                    // everything above gets there this much faster (3 snaps)
  shot: 'whole',               // a name from SHOTS, or one of them changed: { ...SHOTS.face, yaw: .3 }
  cut: false,                  // go to the shot at once
});

/** How soon each thing gets where it is going, per second. */
const RATE = { look: 34, lookSmall: 22, strayX: 26, strayY: 26, pupil: 11, lid: 26, low: 18, lidTilt: 16, small: 18, each: 26, glow: 9, browY: 17, browTilt: 17, browIn: 14, jaw: 20, whisk: 14, squash: 12, spin: 10, tint: 9 };
/** Heavy things go past and settle: how quick, how soon still. */
const HEAVY = { head: [15, .62], body: [10, .66] };
const spring = (s, to, dt, w, z) => { const n = max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { s.v += ((to - s.x) * w * w - 2 * z * w * s.v) * h; s.x += s.v * h; } return s.x; };

export function actor() {
  const now = blank(), heavy = { head: {}, body: {} }, hands = Array.from({ length: 8 }, () => ({ w: { x: 0, v: 0 }, at: [0, 1, 2].map(() => ({ x: 0, v: 0 })), point: null, on: 'stage', fresh: true }));
  for (const p of ['head', 'body']) for (const k in now[p]) heavy[p][k] = { x: 0, v: 0 };
  now.shot = SHOTS.whole; now.tint = Array.from({ length: 8 }, () => color('calm')); now.lookSmall = [0, 0]; now.palps = [0, 1].map(() => ({ w: 0, at: [0, 0, 0] })); now.hands = hands;
  return {
    now, blank,
    /** Takes her a little nearer to what is wanted. */
    follow(want, dt) {
      const near = (a, b, r) => a + (b - a) * (1 - exp(-r * want.brisk * dt));
      for (const k in RATE) {
        const to = k === 'lookSmall' ? want.lookSmall ?? want.look : k === 'tint' ? Array.from({ length: 8 }, (_, i) => color(want.tints?.[i] ?? want.mood ?? 'calm')) : want[k], r = RATE[k];
        if (k === 'tint') to.forEach((c, i) => { now.tint[i] = c.map((x, j) => near(now.tint[i][j], x, r)); });
        else now[k] = Array.isArray(to) ? to.map((x, i) => near(now[k][i], x, r)) : near(now[k], to, r);
      }
      for (const p of ['head', 'body']) for (const k in now[p]) now[p][k] = spring(heavy[p][k], want[p][k] ?? 0, dt, HEAVY[p][0] * want.brisk, HEAVY[p][1]);
      want.palp.forEach((p, i) => { const q = now.palps[i]; if (p) { if (q.w < .02) q.at = [...p]; q.at = q.at.map((x, j) => near(x, p[j], 22)); } q.w = near(q.w, p ? 1 : 0, 16); });
      want.hand.forEach((h, i) => {
        const g = hands[i]; g.w.x = near(g.w.x, h ? h.w ?? 1 : 0, 12); if (g.w.x < .004 && !h) { g.w.x = 0; g.fresh = true; }
        if (!h) return;
        if (g.fresh || g.on !== (h.on ?? 'stage')) { h.to.forEach((x, j) => { g.at[j].x = x; g.at[j].v = 0; }); g.fresh = false; }
        g.on = h.on ?? 'stage'; h.to.forEach((x, j) => spring(g.at[j], x, dt, (h.rate ?? 14) * want.brisk, h.damp ?? .75));
        g.point = h.point ? (g.point ?? [...h.point]).map((x, j) => near(x, h.point[j], 14)) : null;
      });
      now.blink = want.blink; now.thread = want.thread; now.shot = typeof want.shot === 'string' ? SHOTS[want.shot] : want.shot; now.cut = want.cut;
    },
  };
}

// Faces to start from. Each takes `k`, how strongly, and only touches what it needs; put them on top of one another.
const pair = (a, x, k = 1) => { const [l, r] = Array.isArray(x) ? x : [x, x]; a[0] += l * k; a[1] += r * k; };
export const FACE = {
  cross: (a, k = 1) => { pair(a.browTilt, .30, k); pair(a.browY, .045, k); a.browIn += .8 * k; pair(a.lidTilt, .35, k); pair(a.low, .14, k); pair(a.lid, .12, k); },
  sorry: (a, k = 1) => { pair(a.browTilt, -.45, k); pair(a.browY, .05, k); a.browIn += .5 * k; pair(a.lidTilt, -.35, k); pair(a.lid, .16, k); a.whisk -= .5 * k; },
  startled: (a, k = 1) => { pair(a.browY, .17, k); a.pupil += (.22 - a.pupil) * k; pair(a.jaw, .12, k); a.whisk += .8 * k; if (k > .3) a.blink = false; },
  pleased: (a, k = 1) => { pair(a.browY, .06, k); pair(a.browTilt, -.12, k); pair(a.low, .26, k); pair(a.lid, .06, k); a.pupil += (.6 - a.pupil) * k; },
  doubt: (a, k = 1) => { pair(a.browY, [.15, -.05], k); pair(a.browTilt, [-.1, .25], k); pair(a.lid, [0, .3], k); pair(a.low, [0, .14], k); },
  weary: (a, k = 1) => { pair(a.lid, .42, k); pair(a.browTilt, -.2, k); pair(a.browY, -.03, k); a.whisk -= .6 * k; },
};
