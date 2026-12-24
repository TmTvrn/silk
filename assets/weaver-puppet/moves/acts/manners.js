// How she plays the rest: asleep, talking, and the small business she has with herself.
// Each move: start(s), tick(s), over(s) and end(s) work the game; act(a, s) is the performance (see moves/acting.js).
import { FACE, clamp, color, during, ease, keys, lerp, over, shiver, SHOTS } from '../acting.js';
import { MANNERS, setWeaverMode, washes } from '../game.js';

const manner = (i, length) => ({
  start(s) { setWeaverMode(s.sim, 'perch'); s.manner = i < 0 ? washes : MANNERS[i]; s.wait = .9; }, over: s => s.time > (length ?? s.manner.length) + 1.7,
  tick(s) { if (s.time > s.wait && s.manner) { s.rig.temper.manner = s.manner; s.rig.temper.mannerTime = 0; s.wait = 1e9; } },
});

export const MOVES = {
  'Sleep and wake': {
    start: s => setWeaverMode(s.sim, 'sleep'), over: s => s.time > 6.2,
    tick(s) { const w = s.sim.weaver; if (w.mode === 'sleep' && w.modeTime > 3.6) setWeaverMode(s.sim, 'wake', 1.9); else if (w.mode === 'wake' && w.modeTime > 1.85) setWeaverMode(s.sim, 'prowl', 1e9); },
  },
  Talk: { start(s) { setWeaverMode(s.sim, 'perch'); s.rig.temper.talk = 3.6; }, over: s => s.time > 4.4, tick(s) { s.rig.temper.nextManner = 9; } },
  'Pat the wall': manner(0),
  'Fold a sheet': manner(1),
  'About so big': manner(2),
  Waltz: manner(3),
  'Stroke her leg': manner(4),
  'Count the beds': manner(5),
  'Pluck her line': manner(6),
  'Count the days': manner(7),
  'Wash her face': manner(-1),
};
