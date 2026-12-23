/** Something on a spring: it goes where it is wanted, by way of a little too far. */
export class Spring {
  x = 0;
  v = 0;
  want = 0;
  private readonly stiff: number;
  private readonly drag: number;

  constructor(stiff: number, drag: number) {
    this.stiff = stiff;
    this.drag = drag;
  }
  /** There, at once and at rest. */
  set(x: number): void {
    this.x = this.want = x;
    this.v = 0;
  }
  rest(): void {
    this.set(this.want);
  }
  /** Returns whether it is still moving. Short steps, so that a slow machine sees the same swing. */
  step(dt: number): boolean {
    const n = Math.ceil(dt / 0.006);
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((this.want - this.x) * this.stiff - this.v * this.drag) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.v) > 1.5 || Math.abs(this.want - this.x) > 0.06) return true;
    this.rest();
    return false;
  }
}
