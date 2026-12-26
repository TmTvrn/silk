/** Everybody in the back wall who is modelled: as many of each as are in sight, posed afresh every frame by whoever they are. */
import type * as THREE from "three";
import type { Cast, Role } from "../../stage/cast.ts";
import type { Stage } from "../../stage/stage.ts";
import type { Company } from "../../stage/troupe.ts";
import { Crowd } from "../../props/puppet/crowd.ts";
import type { Bed, Kind } from "../guests/wrapped.ts";
import type { LiftBoy } from "../liftBoy.ts";
import type { Modelled } from "../staff/cargo.ts";
import type { Clutch } from "../staff/clutch.ts";
import type { Crawl } from "../staff/crawler.ts";
import type { Hatchling } from "../staff/hatchling.ts";
import type { Tenants } from "../tenants.ts";
import type { Traveller } from "../traveller/traveller.ts";
import type { Watch } from "../watch.ts";
import { Bellhop, hangGate } from "./bellhop.ts";
import type { Bearing, Thing } from "./gentleman.ts";
import { Gentleman } from "./gentleman.ts";
import { Hauled } from "./hauled.ts";
import { Heap } from "./heap.ts";
import { px } from "./joints.ts";
import { Little } from "./little.ts";
import { dim } from "./paint.ts";
import { Servant } from "./servant.ts";
import { thin } from "./thin.ts";
import { EmptyBed, WHO, Wrapped } from "./wrapped.ts";

const DETAIL = 0.1;
const LOADS: readonly Modelled[] = ["linen", "spoon", "wing", "leaf", "egg", "blanket", "bobbin"];
const KINDS: readonly Kind[] = ["beetle", "cricket", "moth", "snail", "grub"];
/** They are dark all over, and small, and would be lost against the wall. */
const STAFF = 4.5;
/** Those that are only ever seen small are made as plain as their models go, and then thinned to about half a pixel: in pixels of their sheets. */
const FAR = 0.05;
const THIN = { staff: 18, loads: 10, eggs: 8, hatchling: 6, liftboy: 6 } as const;
/** Pale, so that nobody could take them for the ones on the threads. */
const PALE = 30;
const SHELL = 1.15;
/** There is no light in his car but what comes past him. */
const GLOOM = 0.56;
/** How many of the staff are made before anybody asks for one, since they come in crowds. */
const READY = 14;
/** The first to stand is this far back, and each is in front of the one before. */
const BACK = -16;
const APART = 1.1;

/** What a tenant may ask for. Everything is measured from its own ledge, which is at `up`. */
export interface Crew {
  up: number;
  servant(c: Crawl, w: Watch, load?: Modelled, late?: number): void;
  /** `yaw` is how far round they are, and `bald` for one who has been given a hat. */
  guest(kind: Kind, b: Bed, w: Watch, size?: number, yaw?: number, bald?: boolean): void;
  husk(x: number, y: number, size: number, swing: number, late: number, w: Watch): void;
  gentleman(me: Traveller, w: Watch, bearing?: Bearing): void;
  belongings(hat: Thing, luggage: Thing): void;
  clutch(c: Clutch, w: Watch): void;
  hatchling(h: Hatchling, w: Watch): void;
  liftBoy(b: LiftBoy, w: Watch): void;
}

interface Crowds {
  staff: Crowd<Servant>;
  gentlemen: Crowd<Gentleman>;
  guests: Record<Kind, Crowd<Wrapped>>;
  husks: Crowd<EmptyBed>;
  loads: Record<Modelled, Crowd<Hauled>>;
  heaps: Crowd<Heap>;
  littles: Crowd<Little>;
  liftBoys: Crowd<Bellhop>;
}

export class TenantPuppets implements Company, Crew {
  up = 0;
  private z = BACK;
  private readonly tenants: Tenants;
  private readonly crowds: Crowds;
  private readonly all: readonly { settle(): void; dismiss(): void }[];

  /** They come when the last of them has: a floor with half of its people drawn and half not would be worse than either. */
  static async hire(stage: Stage, cast: Cast, tenants: Tenants): Promise<TenantPuppets> {
    const hire = async (role: Role, who?: string): Promise<() => THREE.Group> => {
      const { next } = await cast.hire(role, who ? { detail: DETAIL, who } : { detail: DETAIL });
      // The model itself keeps still, or the next one would be copied in the middle of something.
      dim(next());
      return next;
    };
    /** Makes one over for the far side of the room, and the card ready for it. The model itself keeps still. */
    const plain = async (model: THREE.Group, cell: number, k: number): Promise<void> => {
      dim(model, k);
      await stage.calm();
      thin(model, px(cell));
      await stage.rehearse(model);
    };
    const some = async <K extends string, P extends { readonly root: THREE.Object3D }>(role: Role, names: readonly K[], as: (k: K) => string, make: (root: THREE.Group, k: K) => P): Promise<Record<K, Crowd<P>>> => {
      const made: Partial<Record<K, Crowd<P>>> = {};
      for (const k of names) {
        const next = await hire(role, as(k));
        made[k] = new Crowd(stage, "rooms", () => make(next(), k));
      }
      return made as Record<K, Crowd<P>>;
    };
    const him = await Gentleman.hire(cast);
    const staff = await cast.hire("staff", { detail: FAR });
    await plain(staff.next(), THIN.staff, STAFF);
    const loads: Partial<Record<Modelled, Crowd<Hauled>>> = {};
    for (const k of LOADS) {
      const { next } = await cast.hire("loads", { detail: DETAIL, who: k });
      const model = next();
      // A wing and a leaf are cut out of a picture, and nothing without it.
      if (k === "wing" || k === "leaf") dim(model);
      else await plain(model, THIN.loads, 1);
      loads[k] = new Crowd(stage, "rooms", () => new Hauled(next(), staff.script.holding(k)));
    }
    const eggs = await cast.hire("eggs", { detail: FAR });
    await plain(eggs.next(), THIN.eggs, SHELL);
    const little = await cast.hire("hatchling", { detail: FAR });
    await plain(little.next(), THIN.hatchling, PALE);
    const [boy, gate] = await Promise.all([cast.hire("liftboy", { detail: FAR }), hangGate()]);
    await plain(boy.next(), THIN.liftboy, GLOOM);
    await stage.rehearse(gate);
    const guests = await some("guests", KINDS, (k) => WHO[k], (root, k) => new Wrapped(root, k));
    const empty = await hire("guests", "empty");
    const crowds: Crowds = {
      gentlemen: new Crowd(stage, "rooms", () => {
        const one = him();
        dim(one.root, 1.4);
        return one;
      }),
      staff: new Crowd(stage, "rooms", () => new Servant(staff.next(), staff.script)), guests, loads: loads as Record<Modelled, Crowd<Hauled>>,
      heaps: new Crowd(stage, "rooms", () => new Heap(eggs.next())), littles: new Crowd(stage, "rooms", () => new Little(little.next(), little.script)),
      liftBoys: new Crowd(stage, "rooms", () => new Bellhop(boy.next(), gate.clone(), boy.script)), husks: new Crowd(stage, "rooms", () => new EmptyBed(empty()))
    };
    // A few to each quiet moment.
    for (const [crowd, many] of [[crowds.staff, READY], [crowds.littles, 5], [crowds.heaps, 3], [crowds.liftBoys, 1]] as const) {
      for (let i = 0; i < many; i += 2) {
        await stage.calm();
        for (let j = 0; j < Math.min(many, i + 2); j++) crowd.take();
        crowd.settle();
        crowd.settle();
      }
    }
    return new TenantPuppets(tenants, crowds);
  }

  private constructor(tenants: Tenants, crowds: Crowds) {
    this.tenants = tenants;
    this.crowds = crowds;
    this.all = [crowds.staff, crowds.gentlemen, crowds.husks, crowds.heaps, crowds.littles, crowds.liftBoys, ...Object.values(crowds.guests), ...Object.values(crowds.loads)];
    tenants.crew = this;
  }

  update(): void {
    this.z = BACK;
    this.tenants.stand(this);
    for (const crowd of this.all) crowd.settle();
  }
  dismiss(): void {
    this.tenants.crew = null;
    for (const crowd of this.all) crowd.dismiss();
  }

  /** Whoever comes later stands in front. */
  private next(): number {
    return (this.z += APART);
  }

  servant(c: Crawl, w: Watch, load?: Modelled, late = 0): void {
    if (c.size * (c.seen ?? 1) < 0.08 || !w.shows(c.x, c.y, 2.6 * c.size)) return;
    const one = this.crowds.staff.take();
    one.pose(c, w, this.up, load, late);
    one.root.position.z = this.next();
    if (load) this.crowds.loads[load].take().hang(one.load, one.root);
  }
  guest(kind: Kind, b: Bed, w: Watch, size = b.size, yaw = Math.sin(b.x * 1.7) * 0.4, bald = false): void {
    if (w.shows(b.x, b.y - size, 2.6 * size)) this.crowds.guests[kind].take().pose(b, this.up, size, yaw, this.next(), bald);
  }
  husk(x: number, y: number, size: number, swing: number, late: number, w: Watch): void {
    if (!w.shows(x, y - size, 2.6 * size)) return;
    const one = this.crowds.husks.take();
    one.pose(x, this.up + y, size, swing, late, Math.sin(x * 2.3) * 0.35);
    one.root.position.z = this.next();
  }
  gentleman(me: Traveller, w: Watch, bearing: Bearing = {}): void {
    if (!w.shows(me.x, me.y + me.size, 5)) return;
    const one = this.crowds.gentlemen.take();
    one.pose(me, w, { ...bearing, up: this.up });
    one.root.position.z = this.next();
  }
  belongings(hat: Thing, luggage: Thing): void {
    const one = this.crowds.gentlemen.take();
    one.leave(hat, luggage, this.up);
    one.root.position.z = this.next();
  }  clutch(c: Clutch, w: Watch): void {
    if (w.shows(c.at.x, c.at.y, 2.5 * c.at.r)) this.crowds.heaps.take().pose(c, w, this.up, this.next());
  }
  hatchling(h: Hatchling, w: Watch): void {
    if (w.shows(h.x, h.y, 3 * h.size)) this.crowds.littles.take().pose(h, w, this.up, this.next());
  }
  liftBoy(b: LiftBoy, w: Watch): void {
    if (!w.shows(b.x, b.y + 2.5, 3.2)) return;
    this.crowds.liftBoys.take().pose(b, this.up, this.next());
    // His gate is as far in front of him as somebody else would be.
    this.next();
  }
}
