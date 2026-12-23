/**
 * One number on a spring, solved exactly, so that it settles the same way however
 * long the frame was and can never be shaken apart. `rate` is how quick it is in
 * radians a second; `give` is 1 for no overshoot at all, and less for some.
 */
export class Spring {
  at = 0;
  speed = 0;
  rate: number;
  private readonly give: number;

  /** Leave both out for one that is told each time. */
  constructor(rate = 1, give = 1) {
    this.rate = rate;
    this.give = give;
  }

  /** One that starts somewhere else. */
  static from(at: number): Spring {
    const s = new Spring();
    s.at = at;
    return s;
  }

  /** Straight there, and still. */
  set(at: number): void {
    this.at = at;
    this.speed = 0;
  }

  /** Knocked, so that it swings out as far as `far` before it comes back. Only for one that does not overshoot. */
  knock(far: number): void {
    this.speed += far * this.rate * Math.E;
  }

  /** On toward `target` for `dt` seconds. Returns where that leaves it. */
  to(target: number, dt: number, w = this.rate, z = this.give): number {
    const { speed: v } = this;
    const d = this.at - target;
    if (z >= 1) {
      const k = Math.exp(-w * dt);
      const j = (v + w * d) * dt;
      this.at = target + (d + j) * k;
      this.speed = (v - w * j) * k;
      return this.at;
    }
    const k = Math.exp(-z * w * dt);
    const f = w * Math.sqrt(1 - z * z);
    const cos = Math.cos(f * dt) * k;
    const sin = (Math.sin(f * dt) * k) / f;
    this.at = target + d * cos + (v + z * w * d) * sin;
    this.speed = v * cos - (w * w * d + z * w * v) * sin;
    return this.at;
  }
}
