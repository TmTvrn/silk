/** A Grabber: one of her young, as the brood are played, in gloves and up to no good. */
import type * as THREE from "three";
import type { Grabber } from "../../../../sim/types.ts";
import { Spiderling } from "../../brood/puppet/spiderling.ts";
import { takeDown } from "../../brood/puppet/stances.ts";
import type { Senses } from "../../senses.ts";
import { grabbing } from "../draw/grabber.ts";
import type { GuestMind } from "../mind.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

export class GrabberPuppet implements GuestPuppet<"grabber"> {
  readonly root: THREE.Group;
  private readonly young: Spiderling;

  constructor(root: THREE.Group, setState: (root: THREE.Object3D, state: string) => void) {
    this.root = root;
    this.young = new Spiderling(root, takeDown(root, setState));
  }

  pose(g: Grabber, m: GuestMind, now: Senses): void {
    const { bearing, hung } = grabbing(g, m, now);
    this.young.pose(hung, bearing, m.left * 6);
  }
}
