/**
 * Whoever is only there at the end: the last guest, you with wings, and what you
 * make of her if you do not let go. They are sent for on the floor below, so that
 * they are waiting; if they are not here in time, the drawing goes on without them.
 */
import type * as THREE from "three";
import { FLOORS } from "../../../sim/floors.ts";
import { lerp } from "../../../shared/math.ts";
import type { Cast } from "../../stage/cast.ts";
import type { Stage } from "../../stage/stage.ts";
import type { Company, Now } from "../../stage/troupe.ts";
import { Gentleman } from "../../tenants/puppet/gentleman.ts";
import type { FinaleView } from "../finaleView.ts";
import { TOP as BEAM_TOP } from "../lastGuest.ts";
import { firstFlight } from "../morning.ts";
import { shrouded, woundAt } from "../shroud.ts";
import { beamAt } from "../skylight.ts";
import { Bundle, FOOT, TOP, girthAt, slantAt } from "./bundle.ts";
import { Roof } from "./roof.ts";
import { Star } from "./star.ts";

const SENT_FOR = FLOORS.length - 2;
/** One of the colours he is dressed in, and what it is in the light. */
interface Suit {
  colour: THREE.Color;
  own: THREE.Color;
}

export class Ending implements Company {
  private readonly stage: Stage;
  private readonly cast: Cast;
  private readonly finale: FinaleView;
  private asked = false;
  private gone = false;
  private clock = 0;
  private star: Star | null = null;
  private bundle: Bundle | null = null;
  private roof: Roof | null = null;
  private he: Gentleman | null = null;
  private suit: Suit[] = [];

  constructor(stage: Stage, cast: Cast, finale: FinaleView) {
    this.stage = stage;
    this.cast = cast;
    this.finale = finale;
  }

  update({ dt, sim }: Now): void {
    this.clock += dt;
    const { bundle, finale, he, roof, star } = this;
    if (!this.asked && sim.act === "fight" && sim.floor >= SENT_FOR) {
      this.asked = true;
      void this.send();
    }
    // Nobody changes places once it has begun.
    if (sim.act !== "finale" && sim.act !== "won") {
      finale.modelled.you = star !== null;
      finale.modelled.shroud = bundle && { foot: FOOT, top: TOP, at: girthAt, slant: slantAt };
      finale.modelled.roof = roof !== null;
      finale.guest.modelled = he !== null;
    }
    if (star) {
      const you = sim.act === "won" && !sim.kept && finale.modelled.you ? firstFlight(finale.morning) : null;
      star.root.visible = you !== null;
      if (you) star.pose(you, finale.morning);
    }
    if (roof) {
      roof.show(finale.open);
      roof.root.visible &&= finale.modelled.roof;
    }
    if (he) this.showHim(he);
    if (bundle) {
      const w = woundAt(finale.kept, this.clock, sim.weaver.x, sim.weaver.y, finale.calm);
      const { root } = bundle;
      root.visible = sim.kept && w.k > 0 && finale.modelled.shroud !== null;
      if (!root.visible) return;
      // Back a little, or the lamp she carried burns a hole in the front of it.
      root.position.set(w.x, w.y + TOP * w.size, -2.2);
      root.rotation.set(0, 0, -w.swing);
      root.scale.setScalar(w.size * (1 + Math.sin(this.clock * 1.1) * 0.006));
      // The last turns go on a little before she is taken for wound.
      bundle.wind(shrouded(finale.kept) ? TOP + 2 : lerp(FOOT, TOP, w.k));
    }
  }

  dismiss(): void {
    this.gone = true;
    const { modelled, guest } = this.finale;
    modelled.you = modelled.roof = guest.modelled = false;
    modelled.shroud = null;
    for (const root of [this.star?.root, this.he?.root, this.bundle?.root, this.roof?.root]) root?.removeFromParent();
    this.star = this.he = this.bundle = this.roof = null;
  }

  private async send(): Promise<void> {
    const { cast, stage } = this;
    try {
      const [bundle, roof] = await Promise.all([Bundle.make(), Roof.make()]);
      await stage.calm();
      await Promise.all([stage.rehearse(bundle.root), stage.rehearse(roof.root)]);
      this.bundle = this.join("front", bundle);
      this.roof = this.join("shaft", roof);
      this.he = this.join("shaft", (await Gentleman.hire(cast, true))());
      this.he.root.traverse((o) => {
        const { material } = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
        if (material && !this.suit.some((s) => s.colour === material.color)) this.suit.push({ colour: material.color, own: material.color.clone() });
      });
      this.star = this.join("air", await Star.hire(cast));
    } catch (err) {
      console.warn("Some of the ending stays as drawn.", err);
    }
  }
  private join<T extends { root: THREE.Group }>(depth: "shaft" | "front" | "air", who: T): T {
    who.root.visible = false;
    if (!this.gone) this.stage.at(depth).world.add(who.root);
    return who;
  }

  private showHim(he: Gentleman): void {
    const { finale } = this;
    const { beat, lit, me, modelled, open, watch } = finale.guest;
    he.root.visible = modelled && lit > 0 && finale.open > 0.6;
    if (!he.root.visible) return;
    he.pose(me, watch, { up: beamAt(finale.open) + BEAM_TOP, open, beat: Math.sin(beat) });
    // It is dark in there, and he is a dark man.
    for (const { colour, own } of this.suit) colour.copy(own).multiplyScalar(lit);
  }
}
