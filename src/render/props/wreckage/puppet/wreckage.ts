/** What is in the way, as real things: beams, slides, webs and the lift. */
import * as THREE from "three";
import { SHEETS, build } from "../../../../../assets/puppets/wreckage.js";
import { picture } from "../../../finale/puppet/picture.ts";
import type { Cast, Player } from "../../../stage/cast.ts";
import type { Stage } from "../../../stage/stage.ts";
import type { Company, Now } from "../../../stage/troupe.ts";
import { bonesOf, joint, unshadowed } from "../../puppet/joints.ts";
import type { Residents } from "../../residents.ts";
import type { Fitter } from "../barriers.ts";
import { eachEnd, giveWay } from "../barriers.ts";
import type { Stance } from "../lift.ts";
import { layBeam, layBracket, layBreak, laySlide, layWeb } from "./layBarriers.ts";
import { layLift } from "./layLift.ts";
import { layPinned } from "./layPinned.ts";
import { layShuttles } from "./layShuttle.ts";
import { Stock } from "./stock.ts";

const ART = import.meta.glob<string>("../../../../../assets/puppets/textures/art/wreck*.webp", { query: "?url", import: "default", eager: true });
const sheet = (name: string, colour: boolean): Promise<THREE.Texture> => {
  const url = ART[`../../../../../assets/puppets/textures/art/${name}.webp`];
  if (!url) throw new Error(`There is no ${name}.`);
  return picture(new URL(url, document.baseURI), colour);
};
/** How tall the boy in the lift is, his cap included. */
const TALL = 4.4;

export class Wreckage implements Company {
  private readonly residents: Residents;
  private readonly stock: Stock;
  private boy: { root: THREE.Object3D; size: number; foot: number; live: () => void; lever: THREE.Object3D; body: THREE.Object3D } | null = null;
  private readonly fitter: Fitter;

  static async hire(stage: Stage, cast: Cast, residents: Residents): Promise<Wreckage> {
    const sheets = new Map(await Promise.all(SHEETS.map(async (name) => [name, await Promise.all([sheet(`${name}-c`, true), sheet(`${name}-n`, false)])] as const)));
    await stage.calm();
    const stock = new Stock(build((name) => sheets.get(name) as [THREE.Texture, THREE.Texture]));
    await stage.rehearse(stock.root);
    const wreckage = new Wreckage(stage, residents, stock);
    // He is only wanted at the very top, and is drawn if he is late.
    void cast.hire("liftboy", { detail: 0.1 }).then((player) => {
      wreckage.man(player);
    }, () => undefined);
    return wreckage;
  }

  private constructor(stage: Stage, residents: Residents, stock: Stock) {
    this.residents = residents;
    this.stock = stock;
    stock.root.visible = false;
    stage.at("shaft").world.add(stock.root);
    const { barriers, lift } = residents;
    barriers.modelled = lift.modelled = residents.shuttles.modelled = true;
    barriers.follow = lift.follow = (lag) => {
      stock.root.position.y = lag;
    };
    this.fitter = {
      barrier(w, n, m, floor) {
        if (n.kind === "web") layWeb(stock, n, m);
        else if (n.kind === "slide") laySlide(stock, w, n, m, floor);
        else {
          giveWay(w, n, m);
          layBeam(stock, w, floor);
          eachEnd(w, n, (d) => {
            layBracket(stock, d, n.y);
          }, (d, x, y) => {
            layBreak(stock, x, y, w.at.angle, d, n.id, m.clock, floor);
          });
        }
      },
      // It is drawn up into itself, and then there is none of it left.
      torn(x0, y0, x1, y1, left) {
        if (left > 0) stock.span("rope", x0, y0, x1, y1, -1.8, 0.05 * left);
      }
    };
  }

  private man({ next, script }: Player<"liftboy">): void {
    const root = next();
    unshadowed(root);
    const box = new THREE.Box3().setFromObject(root);
    const size = TALL / (box.max.y - box.min.y);
    const bones = bonesOf(root);
    root.visible = false;
    this.stock.root.add(root);
    this.boy = {
      root, size, foot: -box.min.y * size, lever: joint(bones, "throw"), body: joint(bones, "body"),
      live() {
        script.live(root, 0);
      }
    };
    this.residents.lift.manned = this.residents.lift.modelled;
  }

  update({ camera, sim }: Now): void {
    const { boy, fitter, residents, stock } = this;
    // What shows is what will show this time, even if everything has just been moved.
    residents.look(camera);
    residents.barriers.pose(sim.barriers, residents.view, fitter);
    if (boy) boy.root.visible = false;
    if (sim.lift) {
      residents.lift.pose(sim.lift, residents.view, (stance) => {
        layLift(stock, stance);
        if (stance.real) this.stand(stance);
      }, (weight) => {
        layPinned(stock, weight, residents.view.high);
      });
    }
    layShuttles(stock, residents.shuttles, residents.view);
    stock.settle();
  }

  /** Put to bed at his post, with his cap on, and one hand still on the lever. */
  private stand({ clock, lever, swing, y }: Stance): void {
    const { boy } = this;
    if (!boy) return;
    boy.root.visible = true;
    boy.root.position.set(2.6, y - 9.05 + boy.foot, -6.4);
    boy.root.rotation.z = swing * 0.1;
    boy.root.scale.setScalar(boy.size);
    boy.lever.rotation.z = 1 - lever;
    boy.body.rotation.set(Math.sin(clock * 1.1) * 0.012, 0, swing * 0.08 - 0.08 * (lever - 0.7));
    boy.live();
  }

  dismiss(): void {
    this.residents.barriers.unmodel();
    this.residents.lift.unmodel();
    this.residents.shuttles.unmodel();
    this.stock.dispose();
  }
}
