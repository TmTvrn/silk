/**
 * The Weaver as a thing of wood, brass and silk. She is the puppet from
 * assets/weaver-puppet, posed by the same rig that has always moved her, and she
 * stands on the stage with everyone else who is modelled (stage/stage.ts).
 *
 * Loaded after everything else. Until it is here, or if it cannot be had, she
 * is drawn with a pen instead (weaverRig.ts).
 */
import * as THREE from "three";
import { materials } from "../../../../assets/weaver-puppet/materials.js";
import { build } from "../../../../assets/weaver-puppet/model.js";
import type { Body } from "../../../../assets/weaver-puppet/moves/body.js";
import { G, embody } from "../../../../assets/weaver-puppet/moves/body.js";
import type { Point } from "../../../shared/point.ts";
import type { Sim } from "../../../sim/sim.ts";
import { WEAVER } from "../../../sim/tuning.ts";
import type { Stage } from "../../stage/stage.ts";
import { LEG_COUNT, isHung } from "../anatomy.ts";
import { gapeOf } from "../head.ts";
import type { WeaverRig } from "../weaverRig.ts";
import { express } from "./face.ts";
import type { Figure, Limb } from "./figure.ts";

const MAPS = import.meta.glob<string>("../../../../assets/weaver-puppet/textures/small/*.jpg", { query: "?url", import: "default", eager: true });
const mapAt = (name: string): string => MAPS[`../../../../assets/weaver-puppet/textures/small/${name}.jpg`] as string;

/** How finely she is turned: enough for a dense desktop screen. */
const DETAIL = 0.36;
/** Too fine, or too close to what is under it, for anyone to miss its shadow; and drawing her for the shadows costs as much as drawing her. */
const SHADOWLESS: readonly string[] = ["thimble", "brows", "bristles", "creases", "fingers"];
/** Her head is bigger than the drawing's. She is carried this much higher, so that her mouth is where your line goes. */
const LIFT = 0.42;
/** Seconds to come in over the drawing. */
const ARRIVES = 0.5;
export class Puppet implements Figure {
  readonly mouth: Point = { x: 0, y: 0 };
  readonly tip: Point = { x: 0, y: 0 };
  readonly face: Point = { x: 0, y: 0 };
  readonly limbs: readonly Limb[] = Array.from({ length: LEG_COUNT }, () => ({ hip: [0, 0], knee: [0, 0], ankle: [0, 0], foot: [0, 0] }));
  /** How much of her has arrived, 0 to 1. */
  there = 0;
  private readonly body: Body;
  private readonly stage: Stage;
  private rig: WeaverRig | null = null;

  static async hire(stage: Stage): Promise<Puppet> {
    const surfaces = await materials(mapAt);
    await stage.calm();
    const root = build(surfaces, DETAIL);
    for (const name of SHADOWLESS) {
      const part = root.getObjectByName(name);
      part?.traverse((o) => (o.castShadow = false));
    }
    const body = embody(root, surfaces, { WEAVER, gapeOf, braced: true, lift: LIFT, plies: 420 });
    body.props.visible = true;
    body.still.visible = false;
    await stage.rehearse(root);
    stage.at("her").hers.add(root);
    return new Puppet(stage, body);
  }

  private constructor(stage: Stage, body: Body) {
    this.stage = stage;
    this.body = body;
    stage.at("her").there = 0;
  }

  /** Puts her where the rig says she is. `dt` is time in the room, and `simDt` time in the fight. */
  update(sim: Sim, rig: WeaverRig, dt: number, simDt: number): void {
    const { body, limbs } = this;
    const fresh = rig !== this.rig;
    this.rig = rig;
    this.there = this.stage.at("her").there = Math.min(1, this.there + dt / ARRIVES);
    if (fresh) body.forget();
    else if (simDt <= 0) return;
    this.countLegs(sim, rig, fresh);
    body.pose(sim, rig, { dt: Math.max(simDt, 1e-3), line: !isHung(sim.weaver.mode), cut: fresh, act: (want) => express(want, sim, rig.temper, sim.time) });
    place(this.mouth, body.mouth);
    place(this.tip, body.tip);
    this.face.x = this.mouth.x;
    this.face.y = this.mouth.y + 0.6;
    body.legs.forEach(({ now }, i) => {
      if (!now) return;
      const limb = limbs[i] as Limb;
      limb.hip = flat(now.hip);
      limb.knee = flat(now.knee);
      limb.ankle = flat(now.ankle);
      limb.foot = flat(now.foot);
    });
  }

  /** Whatever the game says is gone comes off; if we did not see it go, it went before we came in. */
  private countLegs(sim: Sim, rig: WeaverRig, fresh: boolean): void {
    this.body.legs.forEach((leg, i) => {
      if ((sim.weaver.legHp[i] as number) > 0) leg.cut = null;
      else if (!leg.cut) {
        if (!fresh && leg.now && rig.isFalling(i)) this.body.sever(i);
        else leg.cut = { gone: true };
      }
    });
  }
}

const flat = ({ x, y }: THREE.Vector3): [number, number] => [x / G, y / G];
const place = (p: Point, { x, y }: THREE.Vector3): void => {
  p.x = x / G;
  p.y = y / G;
};
