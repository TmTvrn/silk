/** Small things that several of the guests' posers do the same way. */
import * as THREE from "three";
import { clamp } from "../../../../shared/math.ts";
import type { Senses } from "../../senses.ts";

/** Those modelled at 100 px to a unit of the shaft are this much too small as they come. */
export const LIFE = 1.1765;
/** A lid: open, and shut. Less than nothing is a smile, pushed up from below. */
export const SHUT_LID = 2.75;

const off = new THREE.Vector3();
const lean = new THREE.Euler();

/** Stands `root` so that the spot (cx, cy) of it, in units of the shaft, is at (x, y), whichever way it is turned. */
export function stand(root: THREE.Object3D, x: number, y: number, cx: number, cy: number, angle: number, yaw = 0, pitch = 0, wide = 1, tall = wide): void {
  root.scale.set(LIFE * wide, LIFE * tall, LIFE * wide);
  root.rotation.copy(lean.set(pitch, yaw, angle, "ZYX"));
  off.set(cx * wide, cy * tall, 0).applyEuler(lean);
  root.position.set(x - off.x, y - off.y, 0);
}
/** Turns an eye at (x, y) on you. */
export function lookAtYou(eye: THREE.Object3D, now: Senses, x: number, y: number, keen = 1): void {
  eye.rotation.set(clamp((y - now.youY) / 6, -1, 1) * 0.42 * keen, clamp((now.youX - x) / 6, -1, 1) * 0.5 * keen, 0);
}
/** 1 for the blink of an eye, now and then, and 0 the rest of the time. */
export function blink(clock: number, every = 3.7): number {
  const t = clock % every;
  return t < 0.16 ? Math.sin((t / 0.16) * Math.PI) : 0;
}
/** Straight up, and dying away: what is left `t` seconds after a knock. */
export const kick = (t: number, fades: number): number => Math.exp(-t * fades);
