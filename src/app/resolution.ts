/**
 * How many pixels to draw. If the machine cannot keep up, trade sharpness for
 * smoothness, but only while that helps: a phone capped at 30 frames a second is
 * not slow, and should stay sharp.
 */
/** More pixels than this are spent on nothing the eye can find in fog. */
const MOST = 3.4e6;
const STEP = 0.78;
/** Seconds a frame may take, on average, before it counts as slow. */
const SLOW = 0.0215;
/** And before it is too slow to play, whatever the size of the picture: under 24 frames a second. */
const STRUGGLING = 1 / 24;

export class Resolution {
  /** Called once, if fewer pixels were not enough. */
  onStruggle: (() => void) | null = null;
  private readonly canvas: HTMLCanvasElement;
  private readonly onResize: (w: number, h: number) => void;
  private scale = Math.min(2, devicePixelRatio);
  /** Frames counted, starting late: the first second is loading, not playing. */
  private count = -60;
  private spent = 0;
  /** The average before the last step down, or 0. */
  private before = 0;
  /** The scale before that step. */
  private was = this.scale;
  private settled = false;

  constructor(canvas: HTMLCanvasElement, onResize: (w: number, h: number) => void) {
    this.canvas = canvas;
    this.onResize = onResize;
    this.fit();
    addEventListener("resize", () => this.fit());
  }

  /** Pixels drawn to one of the page's: what was asked for, or as many as are any use. */
  private get drawn(): number {
    return Math.min(this.scale, Math.sqrt(MOST / Math.max(1, innerWidth * innerHeight)));
  }

  private fit(): void {
    const k = this.drawn;
    const w = Math.max(1, Math.round(innerWidth * k));
    const h = Math.max(1, Math.round(innerHeight * k));
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.onResize(w, h);
  }

  /** Takes note of how long a frame took, in seconds. */
  measure(frame: number): void {
    if (frame > 0.25) return;
    if (this.count++ < 0) return;
    this.spent += frame;
    if (this.count < 60) return;
    const mean = this.spent / this.count;
    this.count = this.spent = 0;
    if (mean > STRUGGLING && (this.settled || this.drawn <= 0.6)) {
      this.onStruggle?.();
      this.onStruggle = null;
    }
    if (this.settled) return;
    if (this.before && mean > this.before * 0.88) {
      // It did not help. Put it back, and leave it.
      this.scale = this.was;
      this.settled = true;
    } else if (mean > SLOW && this.drawn > 0.6) {
      this.before = mean;
      this.was = this.scale;
      // From what is drawn: on a dense screen the scale asked for is further up than that, and stepping it down would change nothing.
      this.scale = this.drawn * STEP;
    } else {
      this.before = 0;
      return;
    }
    this.fit();
  }
}
