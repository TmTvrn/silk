// How she plays her work: the climb, her attacks, and what is done to her.
// Each move: start(s), tick(s), over(s) and end(s) work the game; act(a, s) is the performance (see moves/acting.js).
import { FACE, clamp, color, during, ease, keys, lerp, over, shiver, SHOTS } from '../acting.js';
import { setWeaverMode, startReel, windUp } from '../game.js';

const attack = name => ({ start: s => windUp(s.sim, name), over: s => s.sim.weaver.mode === 'prowl' });

export const MOVES = {
  Climb: { start(s) { s.post = 0; }, over: s => s.time > 6, tick(s) { const n = Math.floor(s.time / 1.5); if (n !== s.post) { s.post = n; s.sim.mind.post = [1.6, -3.2, 3.2, 0][n % 4]; s.sim.weaver.modeTime = 0; } } },
  Spit: attack('spit'),
  Drop: attack('drop'),
  Yank: {
    start(s) { s.larva = 'air'; windUp(s.sim, 'yank'); }, over: s => s.sim.weaver.mode === 'prowl',
    tick(s) { if (s.sim.weaver.mode === 'yank') { s.reel += s.dt * 52; if (s.sim.weaver.modeTime > .45) setWeaverMode(s.sim, 'prowl', 1e9); } },
  },
  'Yank, held': { start(s) { s.larva = 'cling'; windUp(s.sim, 'yank'); }, over: s => s.sim.weaver.mode === 'prowl' },
  Web: attack('weave'),
  'Reel in': { start(s) { s.larva = 'air'; s.sim.larva.slime = 3; startReel(s.sim); }, over: s => s.sim.weaver.mode === 'prowl', tick(s) { s.reel += s.dt * 5; } },
  Bitten: {
    start(s) { s.bite = true; setWeaverMode(s.sim, 'bitten', 1.9); }, over: s => s.sim.weaver.mode === 'prowl',
    tick(s) { if (s.sim.weaver.mode === 'bitten' && s.sim.weaver.modeTime > 1.93) { s.sim.stats.hurts++; setWeaverMode(s.sim, 'prowl', 1e9); s.bite = false; } },
  },
  Stagger: { start(s) { setWeaverMode(s.sim, 'stagger', 1.7); s.rig.posture.jolt(5, 5); s.rig.crack(1); }, over: s => s.sim.weaver.mode === 'prowl' },
  'Lose a leg': {
    start(s) { s.cut(1); s.rig.temper.noticeLeg(1); setWeaverMode(s.sim, 'stagger', 1.5); }, over: s => s.time > 3.6,
    end(s) { s.grow(1); },
  },
};
