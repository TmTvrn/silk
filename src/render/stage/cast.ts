/** Fetches the puppets from assets/puppets as they are wanted, one at a time and at a quiet moment, and keeps one of each to copy. */
import * as THREE from "three";
import type { Paints } from "../../../assets/puppets/surfaces.js";
import { SHEETS, surfaces } from "../../../assets/puppets/surfaces.js";
import type { Stage } from "./stage.ts";
import { another, weld } from "./weld.ts";

const PUPPETS = {
  silkworm: () => import("../../../assets/puppets/silkworm.js"),
  biter: () => import("../../../assets/puppets/biter.js"),
  spinner: () => import("../../../assets/puppets/spinner.js"),
  amber: () => import("../../../assets/puppets/amber.js"),
  sibling: () => import("../../../assets/puppets/sibling.js"),
  moth: () => import("../../../assets/puppets/moth.js"),
  spiderling: () => import("../../../assets/puppets/spiderling.js"),
  hatchling: () => import("../../../assets/puppets/hatchling.js"),
  crawler: () => import("../../../assets/puppets/crawler.js"),
  eggs: () => import("../../../assets/puppets/eggs.js"),
  snail: () => import("../../../assets/puppets/snail.js"),
  kettle: () => import("../../../assets/puppets/kettle.js"),
  sleeper: () => import("../../../assets/puppets/sleeper.js"),
  riser: () => import("../../../assets/puppets/riser.js"),
  cradles: () => import("../../../assets/puppets/cradles.js"),
  bellhop: () => import("../../../assets/puppets/bellhop.js"),
  grub: () => import("../../../assets/puppets/grub.js"),
  armoured: () => import("../../../assets/puppets/armoured.js"),
  gentleman: () => import("../../../assets/puppets/gentleman.js"),
  guests: () => import("../../../assets/puppets/guests.js"),
  liftboy: () => import("../../../assets/puppets/liftboy.js"),
  staff: () => import("../../../assets/puppets/staff.js"),
  loads: () => import("../../../assets/puppets/loads.js"),
  silverfish: () => import("../../../assets/puppets/silverfish.js"),
  shears: () => import("../../../assets/puppets/shears.js"),
  lodger: () => import("../../../assets/puppets/lodger.js"),
  maitre: () => import("../../../assets/puppets/maitre.js"),
  longguest: () => import("../../../assets/puppets/longguest.js"),
  grabber: () => import("../../../assets/puppets/grabber.js"),
  gate: () => import("../../../assets/puppets/gate.js"),
  sheet: () => import("../../../assets/puppets/sheet.js"),
  cloth: () => import("../../../assets/puppets/cloth.js"),
  chandelier: () => import("../../../assets/puppets/chandelier.js"),
  letter: () => import("../../../assets/puppets/letter.js"),
  draught: () => import("../../../assets/puppets/draught.js")
} as const;
type Files = typeof PUPPETS;
export type Role = keyof Files;
/** Its file: `setState`, `live` and whatever else it can do. */
export type Script<R extends Role> = Awaited<ReturnType<Files[R]>>;

export interface Player<R extends Role> {
  script: Script<R>;
  /** One of them, ready to stand on the stage: the first is the model itself, and the rest share its shape. */
  next: () => THREE.Group;
}
export interface Part {
  detail: number;
  /** For those that come in versions. */
  who?: string | number;
  /** Meshes that change their own shape, and must not be welded. */
  loose?: (mesh: THREE.Mesh) => boolean;
}

/** Twelve squares to a sheet, four across. */
const SHEET = import.meta.glob<string>("../../../assets/puppets/textures/small/*.avif", { query: "?url", import: "default", eager: true });
const SQUARE = 256;

export class Cast {
  private readonly stage: Stage;
  private readonly sheets = new Map<string, Promise<Blob>>();
  private readonly paints = new Map<string, Promise<Paints>>();
  /** One at a time: whoever is asked for first comes first. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(stage: Stage) {
    this.stage = stage;
  }

  /** Resolves when there is one to be had, with its shaders ready. Asking twice builds two. */
  hire<R extends Role>(role: R, { detail, loose, who }: Part): Promise<Player<R>> {
    const hired = this.queue.then(async () => {
      const script = (await PUPPETS[role]()) as Script<R>;
      const mats = await script.surfacesFor(await this.paint(script.sheet.sets));
      await this.stage.calm();
      const model = script.build(mats, detail, who);
      await this.stage.calm();
      weld(model, loose);
      await this.stage.rehearse(model);
      let first = true;
      const next = (): THREE.Group => {
        if (!first) return another(model);
        first = false;
        return model;
      };
      return { script, next };
    });
    this.queue = hired.catch(() => undefined);
    return hired;
  }

  /** Puppets with the same sheets share them. */
  private paint(sets: readonly string[]): Promise<Paints> {
    const key = [...sets].sort().join();
    const had = this.paints.get(key);
    if (had) return had;
    const paint = surfaces(sets, (set, square, kind) => this.square(set, square, kind));
    this.paints.set(key, paint);
    return paint;
  }
  private readonly squares = new Map<string, Promise<THREE.Texture>>();
  private square(set: string, square: string, kind: string): Promise<THREE.Texture> {
    const key = `${set}/${square}-${kind}`;
    const had = this.squares.get(key);
    if (had) return had;
    const cut = this.cutOut(set, square, kind);
    this.squares.set(key, cut);
    return cut;
  }
  private async cutOut(set: string, square: string, kind: string): Promise<THREE.Texture> {
    const url = SHEET[`../../../assets/puppets/textures/small/${set}-${kind}.avif`];
    const n = Object.keys(SHEETS[set] ?? {}).indexOf(square);
    if (!url || n < 0) throw new Error(`There is no ${square} on ${set}.`);
    let sheet = this.sheets.get(url);
    if (!sheet) this.sheets.set(url, (sheet = fetch(url).then((r) => r.blob())));
    const picture = await createImageBitmap(await sheet, (n % 4) * SQUARE, Math.floor(n / 4) * SQUARE, SQUARE, SQUARE, { imageOrientation: "flipY", colorSpaceConversion: "none" });
    const texture = new THREE.Texture(picture);
    texture.flipY = false;
    texture.needsUpdate = true;
    return texture;
  }
}
