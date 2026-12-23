import type { Dir } from "../sim/types.ts";

/** The game stopped for the menu, and then waiting until you have hold of things again. */
export class Pause {
  /** Nothing moves at all. */
  stopped = false;
  /** What you were holding as it stopped, until you hold it again. */
  private grip: Dir | null = null;
  private waited = 0;

  /** `side` is the way you were holding. */
  begin(side: Dir): void {
    this.stopped = true;
    this.grip = side;
    this.waited = 0;
  }
  /** The menu has gone. The world may be seen again, but not yet move. */
  end(): void {
    this.stopped = false;
  }
  clear(): void {
    this.stopped = false;
    this.grip = null;
  }

  /** Which wall you are being waited for on, if you are. */
  get awaited(): Dir {
    return this.grip ?? 0;
  }
  /** Whether the world must stand still for this frame. Any direction will do to go on. */
  holds(dir: Dir, dt: number): boolean {
    if (this.grip === null) return false;
    this.waited += dt;
    if (dir !== 0 || (this.grip === 0 && this.waited > 0.4)) this.grip = null;
    return true;
  }
}
