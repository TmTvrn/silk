/**
 * Everybody modelled but her, in companies: each takes over from what is drawn
 * of its own people, and is asked every frame to put them where they belong.
 * They are sent for in this order, which is the order in which you meet them.
 */
import type { Sim } from "../../sim/sim.ts";
import type { Camera } from "../camera.ts";
import type { FallingThorns } from "../effects/fallingThorns.ts";
import type { FreedMoths } from "../effects/freedMoths.ts";
import type { FinaleView } from "../finale/finaleView.ts";
import { Ending } from "../finale/puppet/ending.ts";
import { Flock } from "../finale/puppet/flock.ts";
import { LarvaPuppet } from "../larva/puppet/larvaPuppet.ts";
import type { LarvaRig } from "../larva/larvaRig.ts";
import { BroodPuppets } from "../props/brood/puppet/broodPuppets.ts";
import { GuestPuppets } from "../props/guests/puppet/guestPuppets.ts";
import { PARTS } from "../props/guests/puppet/parts.ts";
import { Siblings } from "../props/cocoons/puppet/siblings.ts";
import { LanternPuppets } from "../props/lanterns/puppet/lanternPuppets.ts";
import type { Residents } from "../props/residents.ts";
import { ThornPuppets } from "../props/thorns/puppet/thornPuppets.ts";
import { SlimePuppet } from "../props/slime/puppet/slimePuppet.ts";
import { Wreckage } from "../props/wreckage/puppet/wreckage.ts";
import { TenantPuppets } from "../tenants/puppet/crew.ts";
import type { Tenants } from "../tenants/tenants.ts";
import { Cast } from "./cast.ts";
import type { Stage } from "./stage.ts";

/** What each of them was drawn by, which knows how they stand. */
export interface Rigs {
  larva: LarvaRig;
  residents: Residents;
  tenants: Tenants;
  freedMoths: FreedMoths;
  fallingThorns: FallingThorns;
  finale: FinaleView;
}

/** Everything a company may need to know in a frame. `dt` is time in the room and `simDt` time in the fight. */
export interface Now {
  sim: Sim;
  camera: Camera;
  dt: number;
  simDt: number;
}
export interface Company {
  update(now: Now): void;
  /** The machine cannot carry them: go back to being drawn. */
  dismiss(): void;
}

export class Troupe {
  private readonly companies: Company[] = [];
  private readonly all: Promise<void>[] = [];
  private gone = false;

  constructor(stage: Stage, rigs: Rigs) {
    const cast = new Cast(stage);
    this.send("the silkworm", LarvaPuppet.hire(stage, cast, rigs.larva, rigs.finale));
    this.send("her young", BroodPuppets.hire(stage, cast, rigs.residents));
    this.send("the lantern grubs", LanternPuppets.hire(stage, cast, rigs.residents));
    this.send("the thorn crawlers", ThornPuppets.hire(stage, cast, rigs.residents, rigs.fallingThorns));
    this.send("the slime", SlimePuppet.hire(stage, rigs.residents));
    this.send("the wreckage", Wreckage.hire(stage, cast, rigs.residents));
    this.send("the siblings", Siblings.hire(stage, cast, rigs.residents.cocoons));
    this.send("the guests", GuestPuppets.hire(stage, cast, rigs.residents, PARTS));
    this.send("the freed moths", Flock.hire(stage, cast, rigs.freedMoths, rigs.finale));
    this.send("the ending", Promise.resolve(new Ending(stage, cast, rigs.finale)));
    this.send("the tenants", TenantPuppets.hire(stage, cast, rigs.tenants));
  }

  /** Whoever cannot come stays as drawn, and holds up nobody else. */
  private send(who: string, company: Promise<Company>): void {
    this.all.push(company.then((c) => void (this.gone ? c.dismiss() : this.companies.push(c)), (err: unknown) => console.warn(`Still drawn: ${who}.`, err)));
  }
  /** Settled when everybody has come or is known not to be coming. */
  get here(): Promise<unknown> {
    return Promise.all(this.all);
  }

  update(sim: Sim, camera: Camera, dt: number, simDt: number): void {
    for (const company of this.companies) company.update({ sim, camera, dt, simDt });
  }
  dismiss(): void {
    this.gone = true;
    for (const company of this.companies) company.dismiss();
    this.companies.length = 0;
  }
}
