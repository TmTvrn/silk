/**
 * You, as a thing of felt and thread. There is a puppet for each of your four
 * skins, and the same rig that moves the drawing moves whichever you are in.
 * They are sent for one skin ahead. Until the right one is here you are drawn.
 */
import { SkinnedMesh } from "three";
import { slough } from "../../../../assets/puppets/silkworm.js";
import type { Point } from "../../../shared/point.ts";
import { MOULT_FLOORS } from "../../../sim/floors.ts";
import type { Sim } from "../../../sim/sim.ts";
import type { FinaleView } from "../../finale/finaleView.ts";
import type { Cast } from "../../stage/cast.ts";
import type { Stage } from "../../stage/stage.ts";
import type { Company, Now } from "../../stage/troupe.ts";
import { shedding } from "../anatomy.ts";
import type { Husk } from "../husk.ts";
import type { LarvaRig } from "../larvaRig.ts";
import { BIG, Doll } from "./doll.ts";
import { Slough } from "./slough.ts";

/** Fine enough for a dense screen: it is what you look at most, and it is small. */
const DETAIL = 0.34;
const SKINS = ["silkworm", "biter", "spinner", "amber"] as const;
/** Seconds to come in over the drawing. */
const ARRIVES = 0.35;
/** Room round it for its hands, its feelers and the shadow it throws. */
const ROOM = 1.25;
const LEAST = 4;

/** One skin, and what will be left of it. */
interface Wardrobe {
  doll: Doll;
  old: Slough | null;
}

export class LarvaPuppet implements Company {
  private readonly stage: Stage;
  private readonly cast: Cast;
  private readonly rig: LarvaRig;
  private readonly finale: FinaleView;
  private readonly skins = new Map<number, Wardrobe | "sent for">();
  private worn: Wardrobe | null = null;
  /** The one that is coming off, and what the rig knows of it. */
  private shed: Slough | null = null;
  private husk: Husk | null = null;
  private there = 0;
  private gone = false;
  private time = 0;
  private readonly frame = { x: 0, y: 0, width: LEAST, height: LEAST };

  static async hire(stage: Stage, cast: Cast, rig: LarvaRig, finale: FinaleView): Promise<LarvaPuppet> {
    const company = new LarvaPuppet(stage, cast, rig, finale);
    await company.send(rig.instar);
    return company;
  }

  private constructor(stage: Stage, cast: Cast, rig: LarvaRig, finale: FinaleView) {
    this.stage = stage;
    this.cast = cast;
    this.rig = rig;
    this.finale = finale;
    rig.big = BIG;
    stage.at("you").frame = this.frame;
    stage.at("you").there = 0;
  }

  private async send(instar: number): Promise<void> {
    this.skins.set(instar, "sent for");
    try {
      const { next } = await this.cast.hire(SKINS[instar] as (typeof SKINS)[number], { detail: DETAIL, who: "supple" });
      const doll = new Doll(next());
      doll.root.visible = false;
      let old: Slough | null = null;
      if (instar < SKINS.length - 1) {
        old = new Slough(doll.parts, slough());
        await this.stage.rehearse(old.root);
        old.root.visible = false;
      }
      if (this.gone) return;
      this.stage.at("you").world.add(doll.root);
      this.skins.set(instar, { doll, old });
    } catch (err) {
      // It stays on the list, so nobody asks again: you are drawn in this one.
      console.warn(`No puppet for your ${SKINS[instar]} skin.`, err);
    }
  }

  update({ sim, dt, simDt }: Now): void {
    const { finale, rig, stage } = this;
    this.time += simDt;
    this.sendAhead(sim);
    this.dress();
    this.outgrow();
    const { worn } = this;
    this.there = worn ? Math.min(1, this.there + dt / ARRIVES) : 0;
    rig.modelled = this.there >= 1;
    const c = rig.complete(sim, this.time);
    stage.at("you").there = this.there * c.faint;
    this.shedSkin(sim);
    if (!worn) return;
    const shows = !finale.hidesLarva(sim);
    worn.doll.root.visible = shows;
    if (!shows) return;
    worn.doll.pose(rig, sim, c, this.time, simDt);
    this.look();
  }

  /** The next skin comes while there is still a floor to go before it is needed. */
  private sendAhead(sim: Sim): void {
    const { instar } = this.rig;
    if (!this.skins.has(instar)) void this.send(instar);
    const next = MOULT_FLOORS[instar];
    if (next !== undefined && sim.floor >= next - 1 && !this.skins.has(instar + 1) && this.skins.get(instar) !== "sent for") void this.send(instar + 1);
  }

  /** Into whichever it should be in. If that is late, the one before will do for now; anything else is better drawn. */
  private dress(): void {
    const { instar } = this.rig;
    const right = this.skins.get(instar);
    const before = this.skins.get(instar - 1);
    const worn = typeof right === "object" ? right : typeof before === "object" && before === this.worn ? before : null;
    if (worn === this.worn) return;
    if (this.worn) this.worn.doll.root.visible = false;
    this.worn = worn;
    worn?.doll.forget();
  }

  /** Nobody goes back into an old skin. If you start all over, it is made again. */
  private outgrow(): void {
    if (this.rig.growth.husk) return;
    for (const [instar, skin] of this.skins) {
      if (instar >= this.rig.instar || typeof skin !== "object" || skin === this.worn) continue;
      const { root } = skin.doll;
      root.removeFromParent();
      root.traverse((o) => {
        if (o instanceof SkinnedMesh) (o as SkinnedMesh).geometry.dispose();
      });
      this.skins.delete(instar);
    }
  }

  /** While it is coming off it is on you; after that it belongs to the shaft. */
  private shedSkin(sim: Sim): void {
    const { husk } = this.rig.growth;
    if (husk !== this.husk) {
      this.husk = husk;
      this.shed?.root.removeFromParent();
      const left = husk ? this.skins.get(this.rig.instar - 1) : null;
      this.shed = left && typeof left === "object" ? left.old : null;
    }
    const { shed } = this;
    if (!shed || !husk) return;
    const far = shedding(sim.larva);
    const { world } = this.stage.at(Slough.fallen(far) ? "front" : "you");
    if (shed.root.parent !== world) world.add(shed.root);
    shed.root.visible = this.there > 0;
    shed.pose(this.rig, husk, far);
  }

  /** The picture is only as large as it is long. */
  private look(): void {
    const { frame, rig } = this;
    const { hold, segments } = rig;
    const all: Point[] = [...segments, hold];
    if (this.shed && this.husk && this.shed.root.parent === this.stage.at("you").world) all.push(...this.shed.points);
    let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const { x, y } of all) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
    frame.x = (left + right) / 2;
    frame.y = (low + high) / 2;
    frame.width = Math.max(LEAST, right - left + ROOM * 2);
    frame.height = Math.max(LEAST, high - low + ROOM * 2);
  }

  dismiss(): void {
    this.gone = true;
    this.rig.modelled = false;
    this.stage.at("you").there = 0;
    for (const skin of this.skins.values()) if (typeof skin === "object") skin.doll.root.removeFromParent();
    this.shed?.root.removeFromParent();
  }
}

