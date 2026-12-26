/**
 * Lights out. She hums to them, and while she hums she hears nothing else.
 * Then the tune breaks off, and she listens. A line drawn tight rings; so does
 * anybody thrown by one.
 */
import { chargeOf } from "./larva/charge.ts";
import { hurt } from "./larva/harm.ts";
import type { Sim } from "./sim.ts";
import { HUSH } from "./tuning.ts";
import { setWeaverMode } from "./weaver/state.ts";

export const isDark = (sim: Sim): boolean => sim.phase === "climb" && sim.way.hush === true;
export const isListening = (sim: Sim): boolean => sim.weaver.mode === "listens";
/** Seconds before she does, or 0. */
export function quietIn({ weaver: w }: Sim): number {
  return w.mode === "stops" ? w.modeLength - w.modeTime : w.mode === "hums" ? w.modeLength - w.modeTime + HUSH.STOPS : 0;
}

/** Anything she would hear. */
function loud({ larva: l }: Sim): boolean {
  if (l.state === "cling") return chargeOf(l.tension + l.overfill) >= 1;
  return l.state === "soar" && l.stateTime < 0.12 && chargeOf(l.power) >= 1;
}

export function stepHush(sim: Sim): void {
  const { weaver: w, larva: l } = sim;
  if (!isDark(sim) || sim.rescue || l.state === "dead") return;
  const done = w.modeTime >= w.modeLength;
  switch (w.mode) {
    case "hums":
      if (!done || -sim.landing < HUSH.STARTS) return;
      setWeaverMode(sim, "stops", HUSH.STOPS * sim.patience);
      sim.emit({ type: "stops" });
      return;
    case "stops":
      if (!done) return;
      setWeaverMode(sim, "listens", HUSH.LISTENS);
      sim.emit({ type: "listens" });
      return;
    case "listens":
      if (w.modeTime > HUSH.FORGIVES && loud(sim)) {
        sim.emit({ type: "heard", x: l.x, y: l.y });
        hurt(sim, "claws");
        hum(sim, HUSH.HUMS * 0.7);
      } else if (done) hum(sim, HUSH.HUMS * sim.rng.range(0.75, 1.2));
      return;
    default:
      hum(sim, HUSH.HUMS);
  }
}

/** The further up they are the lighter they sleep, and the less of the tune there is before she stops to listen. */
function hum(sim: Sim, whole: number): void {
  const time = whole * (1 - HUSH.FRETS * sim.climbed);
  setWeaverMode(sim, "hums", time);
  sim.emit({ type: "hums", time });
}
