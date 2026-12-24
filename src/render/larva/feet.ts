/** Four pairs of soft feet under the stomach. They take hold one after another, and one after another they lose it. */
import { clamp01, ease } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA, LANTERN } from "../../sim/tuning.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { mix3 } from "../engine/colour.ts";
import type { Pose } from "./anatomy.ts";
import { aside, facing, radiusAt } from "./anatomy.ts";

/** Which segments have them. */
const ON = [3, 4, 5, 6] as const;
/** How far round from the middle of the stomach each row is. */
const ROW = 0.55;
/** How far a planted foot can be left behind before it has to come too, and how long that takes. */
const STRIDE = 0.15;
const STEP_TIME = 0.12;

export class Feet {
  /** How far up from its hip each is planted. */
  private readonly plant = new Float64Array(ON.length);
  private readonly hip = new Float64Array(ON.length);
  /** 1 as it lifts, 0 when it is down. */
  private readonly lift = new Float64Array(ON.length).fill(1);
  held = false;
  private loose = 0;

  update(sim: Sim, pose: Pose, effort: number, dt: number): void {
    const l = sim.larva;
    const holding = l.state === "cling" || l.state === "anchor";
    if (holding && !this.held) for (let j = 0; j < ON.length; j++) this.lift[j] = 1 + j * 0.55;
    this.held = holding;
    // The front ones go first.
    this.loose = l.state === "cling" ? effort * 1.5 + l.strainTime * 0.7 : 0;
    if (!holding) {
      for (let j = 0; j < ON.length; j++) this.lift[j] = Math.min(1, (this.lift[j] as number) + dt / STEP_TIME);
      return;
    }
    const wall = l.lanternId ? l.vy : -sim.scrollV;
    ON.forEach((i, j) => {
      const y = (pose.segments[i] as Point).y;
      // The wall goes by, and the body with it, but not always as fast.
      const slid = dt > 0 ? wall * dt - (y - (this.hip[j] as number)) : 0;
      this.hip[j] = y;
      const lifted = this.lift[j] as number;
      if (lifted > 0) {
        this.lift[j] = Math.max(0, lifted - dt / STEP_TIME);
        this.plant[j] = 0.05;
        return;
      }
      this.plant[j] = (this.plant[j] as number) + (Math.abs(slid) < 0.5 ? slid : 0);
      if (Math.abs(this.plant[j] as number) > STRIDE) this.lift[j] = 1;
    });
  }

  /** Under the edge of the body where they show past it, and as two rows of soft pads when it is its stomach you are looking at. */
  draw(s: ShapeBatch, sim: Sim, pose: Pose, near: boolean, t: number): void {
    const { skin, segments, across } = pose;
    const colour = mix3(skin.tint, skin.dusk, near ? 0.42 : 0.3);
    for (const row of ROWS) {
      const toward = facing(pose, row);
      const out = aside(pose, row);
      if (toward > 0.45 !== near || toward < -0.75) continue;
      // One row is all you see of it side on.
      if (this.held && near) continue;
      for (let j = 0; j < ON.length; j++) {
        const i = ON[j] as number;
        const p = segments[i] as Point;
        const nx = across[i * 2] as number;
        const ny = across[i * 2 + 1] as number;
        const r = radiusAt(pose, i);
        if (near) {
          s.ball(p.x + nx * out * r * 0.9, p.y + ny * out * r * 0.9, 0.075 * skin.fat, colour, 0.2, 0, 0.04, 0.7);
          continue;
        }
        const root = out * r * 0.78;
        const paddle = 0.03 * Math.sin(t * 5 - j * 1.2 + row);
        let x = p.x + nx * out * (r + 0.09) + ny * paddle;
        let y = p.y + ny * out * (r + 0.09) - nx * paddle;
        if (this.held) [x, y] = this.stand(sim, p, j, t, x, y);
        s.limb(p.x + nx * root, p.y + ny * root, x, y, 0.115 * skin.fat, 0.085 * skin.fat, colour, 0.35, 0, 0.05);
      }
    }
  }

  /** The same for the puppet: where the foot on its `j`th pair would put its sole. Only while it is holding on to something. */
  sole(sim: Sim, pose: Pose, j: number, t: number): readonly [number, number] {
    const p = pose.segments[ON[j] as number] as Point;
    return this.stand(sim, p, j, t, p.x, p.y);
  }

  /** Where a foot is that has hold of something, or has just lost it. */
  private stand(sim: Sim, p: Point, j: number, t: number, x: number, y: number): [number, number] {
    const l = sim.larva;
    const lost = ease((this.loose - 0.95 - j * 0.42) / 0.3);
    const up = Math.sin(clamp01(this.lift[j] as number) * Math.PI) * 0.12 + lost * (0.09 + 0.07 * Math.sin(t * 23 + j * 2));
    if (l.state === "anchor") return [x, y - up];
    const on = l.lanternId ? onLantern(sim, p) : l.side * (ARENA.HALF_WIDTH - 0.03);
    return [on - l.side * up, p.y + (this.plant[j] as number) * (1 - lost)];
  }
}

const ROWS = [-ROW, ROW] as const;

/** Where its belly is, at that height. */
function onLantern({ larva: l }: Sim, p: Point): number {
  const cx = l.x + l.side * (LANTERN.RADIUS + 0.26);
  const h = clamp01(Math.abs(p.y - l.y) / LANTERN.RADIUS);
  return cx - l.side * LANTERN.RADIUS * Math.sqrt(1 - h * h * 0.96);
}
