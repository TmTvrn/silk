import type { EventHandlers, SimEvent } from "../../sim/events.ts";
import { dispatch } from "../../sim/events.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Camera } from "../camera.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BroodLife } from "./brood/brood.ts";
import { CocoonLife } from "./cocoons/cocoons.ts";
import { GuestLife } from "./guests/guests.ts";
import { LanternLife } from "./lanterns/lanterns.ts";
import { Senses } from "./senses.ts";
import { SlimeLife } from "./slime/slime.ts";
import { Aim } from "./slime/spitting.ts";
import { ThornLife } from "./thorns/thorns.ts";
import { View } from "./view.ts";
import { BarrierLife } from "./wreckage/barriers.ts";
import { LiftLife } from "./wreckage/lift.ts";
import { ShuttleLife } from "./wreckage/shuttles.ts";

/** What shakes the building, and what frightens everybody in it. */
const SHOCKS: EventHandlers<[now: Senses]> = {
  haul: (_e, now) => now.shake(0.1),
  climb: (_e, now) => now.shake(0.3),
  duel: (_e, now) => now.shake(0.7),
  lift: (_e, now) => now.shake(0.5),
  notch: (_e, now) => now.shake(1),
  crush: (_e, now) => now.shake(0.4),
  half: (_e, now) => now.shake(0.5),
  yank: (_e, now) => now.shake(0.35),
  land(e, now) {
    now.shake(1);
    now.scare(e.x, e.y, 1);
  },
  hit(e, now) {
    now.shake(0.08 * e.damage);
    now.scare(e.x, e.y, 0.2 * e.damage);
  },
  leg(_e, now) {
    now.shake(0.9);
    now.scare(now.herX, now.herY, 1.4);
  },
  hurt: (e, now) => now.scare(e.x, e.y, 0.7),
  tear: (e, now) => now.scare(e.x, e.y, 0.6),
  burst: (e, now) => now.scare(e.x, e.y, 0.5)
};

/**
 * Everyone and everything that lives in the shaft or has been left in it, and
 * what each of them has on its mind. The game says where they are, and none of
 * this changes that: here is how they take it.
 */
export class Residents {
  private readonly now = new Senses();
  readonly view = new View();
  readonly barriers = new BarrierLife(this.now);
  readonly lift = new LiftLife(this.now);
  readonly shuttles = new ShuttleLife(this.now);
  readonly brood = new BroodLife(this.now);
  readonly cocoons = new CocoonLife(this.now);
  readonly lanterns = new LanternLife(this.now);
  private readonly aim = new Aim();
  readonly slime = new SlimeLife(this.now);
  readonly thorns = new ThornLife(this.now);
  readonly guests = new GuestLife(this.now);

  clear(): void {
    this.now.clear();
    this.barriers.clear();
    this.lift.clear();
    this.shuttles.clear();
    this.brood.clear();
    this.cocoons.clear();
    this.lanterns.clear();
    this.slime.clear();
    this.thorns.clear();
    this.guests.clear();
  }

  on(event: SimEvent): void {
    dispatch(SHOCKS, event, this.now);
    this.guests.on(event);
    if (event.type === "burst") this.lanterns.burst(event.fed);
    else if (event.type === "notch") this.lift.notch(event.left);
    else if (event.type === "tear") this.barriers.tear(event.x, event.y);
    else if (event.type === "tore") this.slime.tear(event.x, event.y);
  }

  /** `dt` is time in the fight. */
  update(sim: Sim, reduced: boolean, dt: number): void {
    this.now.update(sim, reduced, dt);
    this.barriers.update(sim.barriers, sim.scrollV);
    this.lift.update(sim.lift);
    this.shuttles.update(sim.shuttles);
    this.brood.update(sim.brood, sim.scrollV);
    this.thorns.update(sim.thorns, sim.scrollV);
    this.guests.update(sim.guests, sim.scrollV);
    this.lanterns.update(sim);
    this.cocoons.update(sim.cocoons, sim.scrollV);
    this.slime.update(sim.patches, sim.scrollV);
    this.aim.update(sim, dt);
  }

  /** Call before drawing any of them. */
  look(camera: Camera): void {
    this.view.frame(camera);
  }
  drawSlime(s: ShapeBatch, sim: Sim): void {
    this.slime.draw(s, sim.patches, this.view);
  }
  drawAim(s: ShapeBatch, sim: Sim): void {
    this.aim.draw(s, sim);
  }
  drawWreckage(s: ShapeBatch, sim: Sim): void {
    if (sim.lift) this.lift.draw(s, sim.lift, this.view);
    this.barriers.draw(s, sim.barriers, this.view);
    this.shuttles.draw(s, this.view);
  }
  drawCocoons(s: ShapeBatch, sim: Sim): void {
    this.cocoons.draw(s, sim.cocoons, this.view);
  }
  drawBrood(s: ShapeBatch, sim: Sim): void {
    this.brood.draw(s, sim.brood, this.view);
  }
  drawThorns(s: ShapeBatch, sim: Sim): void {
    this.thorns.draw(s, sim.thorns, this.view);
  }
  drawGuests(s: ShapeBatch, sim: Sim): void {
    this.guests.draw(s, sim.guests, this.view);
  }
  /** What shines on or hangs from those who are modelled, once they are in the picture. */
  drawOverShaft(s: ShapeBatch, sim: Sim): void {
    if (sim.lift) this.lift.drawOver(s, sim.lift, this.view);
    this.barriers.drawOver(sim.barriers, this.view);
    this.shuttles.drawOver(s, this.view);
    this.cocoons.drawOver(s);
    this.guests.drawOver(s, sim.guests, this.view);
    this.brood.drawOver(s, sim.brood, this.view);
    this.thorns.drawOver(s, sim.thorns, this.view);
  }
  drawOverFront(s: ShapeBatch, sim: Sim, lag: number): void {
    this.thorns.shineFalling(s);
    this.lanterns.drawOver(s, sim, this.view, lag);
  }
  /** `lag` is how far the shaft is from where the game has it. */
  drawLanterns(s: ShapeBatch, sim: Sim, lag: number): void {
    this.lanterns.draw(s, sim, this.view, lag);
  }
  /** Whoever has lost their hold. */
  drawFalling(s: ShapeBatch): void {
    this.brood.drawFalling(s);
    this.lanterns.drawEscaped(s);
  }
}
