import * as BABYLON from "@babylonjs/core";
import { GlowRibbon } from "./GlowRibbon";

const RING_POINTS = 49;

/**
 * Shock rings with a constant, crisp band width at any radius (a texture-based ring sprite
 * thickens as it grows). Each ring is a closed additive GlowRibbon; the pool size bounds the
 * number of simultaneous rings and draw calls.
 */
export class GlowRings {
  private readonly ribbons: GlowRibbon[] = [];
  private used = 0;

  constructor(name: string, scene: BABYLON.Scene, poolSize: number) {
    for (let i = 0; i < poolSize; i++) {
      this.ribbons.push(new GlowRibbon(`${name}_${i}`, scene, RING_POINTS, 5.0, true));
    }
  }

  public begin(): void {
    this.used = 0;
  }

  public pushRing(
    x: number,
    y: number,
    z: number,
    radius: number,
    halfWidth: number,
    r: number,
    g: number,
    b: number
  ): void {
    if (this.used >= this.ribbons.length || radius <= 0.01) return;
    const ribbon = this.ribbons[this.used++];
    ribbon.begin();
    for (let i = 0; i < RING_POINTS; i++) {
      const a = (i / (RING_POINTS - 1)) * Math.PI * 2;
      ribbon.addPoint(x + Math.cos(a) * radius, y + Math.sin(a) * radius, z, halfWidth, r, g, b);
    }
    ribbon.end(true);
  }

  public end(): void {
    for (let i = this.used; i < this.ribbons.length; i++) this.ribbons[i].clear();
  }

  public clear(): void {
    this.used = 0;
    for (let i = 0; i < this.ribbons.length; i++) this.ribbons[i].clear();
  }

  public dispose(): void {
    for (let i = 0; i < this.ribbons.length; i++) this.ribbons[i].dispose();
    this.ribbons.length = 0;
  }
}
