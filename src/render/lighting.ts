import { damp } from "../shared/math.ts";
import type { Sim } from "../sim/sim.ts";
import { DROP } from "../sim/tuning.ts";
import { onThree } from "../sim/weaver/moves.ts";
import type { Rgb } from "./engine/colour.ts";
import { mix3 } from "./engine/colour.ts";
import type { Danger } from "./engine/compositor.ts";
import type { Light } from "./engine/lights.ts";
import { MAX_LIGHTS } from "./engine/lights.ts";
import type { Mood } from "./engine/mood.ts";
import { easeMood } from "./engine/mood.ts";
import { FLOOR_MOODS, GOLD, MOODS, RED } from "./palette.ts";

/**
 * The hour, the floor, and how it is going: the mood of the place, the flashes,
 * the shadow she throws before she drops, and the colour going out of things
 * when you are nearly done for.
 */
function moodOf(sim: Sim): Mood {
  if (sim.act === "lost" || sim.larva.state === "dead") return MOODS.lost;
  if (sim.kept) return MOODS.kept;
  if (sim.act === "won" || sim.weaver.mode === "fall") return MOODS.dawn;
  if (sim.act === "finale") return MOODS.hush;
  if (sim.act === "sleep") return MOODS.sleep;
  return FLOOR_MOODS[sim.floor] ?? MOODS.sleep;
}

export class Lighting {
  /** What the options leave of flashes, 0 to 1. */
  glare = 1;
  mood: Mood = { ...MOODS.sleep };
  /** How much of the colour has gone, 0 to 1. */
  drained = 0;
  private burst: Light = { x: 0, y: 0, radius: 5, strength: 0, colour: [1, 1, 1] };
  /** The lamps flinch as she changes her mind. */
  private flinch = 0;
  private danger = 0;
  private dangerX = 0;

  reset(sim: Sim): void {
    this.flinch = this.danger = this.drained = this.burst.strength = 0;
    this.mood = { ...moodOf(sim) };
  }

  flash(x: number, y: number, radius: number, strength: number, colour: Rgb): void {
    // Full-screen flashes are the first thing to go for anyone who asked for less motion.
    this.burst = { x, y, radius, strength: strength * this.glare, colour };
  }
  gutter(): void {
    this.flinch = 1;
  }
  drain(): void {
    this.drained = 1;
  }

  update(sim: Sim, dt: number): void {
    const { larva: l, weaver: w } = sim;
    this.flinch *= Math.exp(-0.9 * dt);
    this.burst.strength *= Math.exp(-(sim.freeze > 0 ? 2 : 7) * dt);
    easeMood(this.mood, moodOf(sim), damp(sim.act === "won" || w.mode === "fall" ? 0.7 : 1.5, dt));

    const low = l.hp === 1 && sim.act === "fight" ? 0.42 : sim.act === "lost" || l.state === "dead" ? 0.75 : 0;
    this.drained += (low - this.drained) * damp(this.drained > low ? 2.6 : 3, dt);

    const falling = w.mode === "drop";
    const winding = w.mode === "dropWindup";
    const want = winding ? 0.25 + 0.75 * Math.pow(w.modeTime / w.modeLength, 1.4) : falling ? 1 : 0;
    this.danger += (want - this.danger) * damp(want > this.danger ? 16 : 7, dt);
    if (winding || falling) this.dangerX += ((falling ? w.x : w.aimX) - this.dangerX) * damp(22, dt);
    else if (this.danger < 0.02) this.dangerX = w.x;
  }

  /** The mood as it is this instant. */
  now(t: number): Mood {
    const mood = { ...this.mood };
    if (this.flinch > 0.01) {
      // Half her leg gone: every lamp on the floor gutters.
      mood.lamps *= 1 - this.flinch * (0.42 + 0.12 * Math.sin(t * 31));
      mood.exposure *= 1 - this.flinch * 0.14;
    }
    return mood;
  }

  /** Where she will land, for the shadow on the walls. */
  shadow(sim: Sim): Danger {
    return { x: this.dangerX, halfWidth: DROP.HALF_WIDTH, strength: this.danger * 0.9, top: sim.weaver.y };
  }

  /** What is giving light, most important first; `gold` is how ready your line is. The rest are whoever's there is room for. */
  lights(sim: Sim, gold: number, ...rest: readonly (Light | null)[]): Light[] {
    const { larva: l, weaver: w, mouth: m, windingUp } = sim;
    const lights: Light[] = [{
      x: l.x, y: l.y, radius: 2.6 + gold * 1.4, strength: (0.2 + gold * 0.75) * (l.state === "dead" ? 0.3 : 1), colour: mix3([0.9, 0.86, 0.8], GOLD, gold)
    }];
    if (this.burst.strength > 0.01) lights.push(this.burst);
    if (windingUp === "spit") lights.push({ x: m.x, y: m.y, radius: 3.5, strength: (w.modeTime / w.modeLength) * 0.8, colour: GOLD });
    else if (onThree(sim)) lights.push({ x: m.x, y: m.y, radius: 5, strength: 0.7, colour: GOLD });
    else if ((windingUp && windingUp !== "weave" && windingUp !== "waltz") || w.mode === "drop" || sim.clawing) lights.push({ x: m.x, y: m.y, radius: 4, strength: 0.5, colour: RED });
    const lamp = sim.lanterns[0];
    if (lamp) lights.push({ x: lamp.x, y: lamp.y, radius: 4, strength: 0.5 + (l.lanternId === lamp.id ? 0.5 * l.tension : 0), colour: GOLD });
    for (const light of rest) if (light) lights.push(light);
    return lights.slice(0, MAX_LIGHTS);
  }
}
