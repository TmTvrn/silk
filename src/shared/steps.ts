const STEP = 1 / 120;
/** More than this at once is a hitch, not a movement. */
const MOST = 0.05;

/**
 * Cuts uneven frames into even steps, so that a spring is the same spring at 15
 * frames a second and at 144. What is drawn falls between two steps: `into` says
 * how far.
 */
export class Steps {
  private owed = 0;

  /** How far this moment is from the last step to the next, 0 to 1. */
  get into(): number {
    return this.owed / STEP;
  }

  /** Runs as many steps as fit. Each is told how far through this frame it falls, 0 to 1. */
  run(dt: number, step: (at: number, dt: number) => void): void {
    const before = this.owed;
    this.owed = Math.min(before + dt, MOST);
    for (let k = 1; this.owed >= STEP; k++) {
      this.owed -= STEP;
      step(dt > 0 ? Math.min(1, (k * STEP - before) / dt) : 1, STEP);
    }
  }
}
