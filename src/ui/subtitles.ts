/**
 * Her lines and theirs, set in the world. Hers arrive a word at a time beside
 * her, one line after another, and give way the moment you have something better
 * to do. The freed say theirs once, small, on the way up.
 */
import type { Utterance } from "../story/speech.ts";
import { utter } from "../story/speech.ts";

export interface Spot {
  x: number;
  y: number;
}
interface Line {
  text: string;
  wait: number;
}

const make = (parent: HTMLElement, cls: string): HTMLElement => {
  const n = document.createElement("p");
  n.className = cls;
  parent.append(n);
  return n;
};
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(Math.max(lo, hi), v));

export class Voice {
  /** Sounds a line as it starts, and stops it if it is cut off. */
  onSpeak: (u: Utterance) => void = () => undefined;
  onHush: () => void = () => undefined;
  private box: HTMLElement;
  private queue: Line[] = [];
  private now: { el: HTMLElement; spans: HTMLElement[]; u: Utterance; t: number; stay: number; w: number; h: number; side: number } | null = null;
  private gap = 0;
  private small: { el: HTMLElement; t: number; x: number; y: number; w: number; phase: number }[] = [];
  private seen: Spot | null = null;

  constructor(box: HTMLElement) {
    this.box = box;
  }

  /** Lines to come, each `wait` seconds after the one before has gone. */
  say(lines: readonly string[], first = 0, wait = 0.35): void {
    this.queue.push(...lines.map((text, i) => ({ text, wait: i ? wait : first })));
    if (!this.now) this.gap = this.queue[0]?.wait ?? 0;
  }

  /** Stops her where she is. A line that is nearly out is allowed to be. */
  hush(soft = true): void {
    this.queue = [];
    const n = this.now;
    if (!n) return;
    if (soft && n.t > n.u.dur) {
      n.stay = Math.min(n.stay, 0.5);
      return;
    }
    this.onHush();
    this.drop();
  }

  /** You have set off. She finishes what she is saying, or says the first of it, and leaves it there. */
  trail(): void {
    this.queue.length = this.now ? 0 : Math.min(1, this.queue.length);
    this.gap = Math.min(this.gap, 0.35);
  }

  /** Everything goes at once: a new start. */
  clear(): void {
    this.hush(false);
    for (const s of this.small) s.el.remove();
    this.small = [];
    this.seen = null;
  }

  get speaking(): boolean {
    return this.now !== null || this.queue.length > 0;
  }

  /** One of the freed, from where they were hanging (fractions of the window). */
  free(text: string, at: Spot): void {
    const el = make(this.box, "freed");
    el.textContent = text;
    // They all rise at one pace, so lines that start apart stay apart.
    const H = innerHeight;
    let y = at.y;
    for (const s of [...this.small].sort((a, b) => a.y - a.t * 0.055 - b.y + b.t * 0.055)) {
      const up = s.y - s.t * 0.055;
      if (Math.abs(up - y) * H < 30) y = up + 30 / H;
    }
    this.small.push({ el, t: 0, x: at.x, y, w: el.offsetWidth, phase: at.x * 9 });
  }

  private drop(): void {
    const n = this.now;
    if (!n) return;
    this.now = null;
    n.el.classList.add("gone");
    setTimeout(() => n.el.remove(), 600);
    this.gap = this.queue[0]?.wait ?? 0;
  }

  /** `beside` is her own height in the window, for when a line may stand next to her. `at` is where she is, `top` how much of the window's top is taken, and `word` where the gold word is, in pixels. */
  frame(dt: number, at: Spot, top: number, word: number | null, beside: number | null): void {
    const W = innerWidth;
    const H = innerHeight;
    for (const s of this.small) {
      s.t += dt;
      const y = s.y * H - 26 - s.t * H * 0.055;
      const x = clamp(s.x * W + Math.sin(s.t * 1.3 + s.phase) * 7, s.w / 2 + 14, W - s.w / 2 - 14);
      s.el.style.transform = `translate(${x.toFixed(1)}px, ${Math.max(top + 12, y).toFixed(1)}px) translate(-50%, -50%)`;
      s.el.style.opacity = String(Math.min(1, s.t * 4) * Math.min(1, Math.max(0, (3.6 - s.t) / 1.1)));
    }
    if (this.small.some((s) => s.t > 3.6)) {
      for (const s of this.small) if (s.t > 3.6) s.el.remove();
      this.small = this.small.filter((s) => s.t <= 3.6);
    }

    if (!this.now) {
      const next = this.queue[0];
      if (!next || (this.gap -= dt) > 0) return;
      this.queue.shift();
      this.start(next.text);
    }
    const n = this.now;
    if (!n) return;
    n.t += dt;
    n.spans.forEach((s, i) => {
      if (n.t >= (n.u.words[i] as { at: number }).at) s.classList.add("on");
    });
    if (n.t > n.u.dur + n.stay) this.drop();
    // She moves faster than anyone can read, so the words follow at their own pace.
    // Clear of her legs, on the side that had the room when she began; over her in a narrow window.
    const next = beside !== null && W > H * 1.3;
    if (!n.side) n.side = at.x < 0.5 ? 1 : -1;
    const x = clamp(at.x * W + (next ? n.side * (n.w / 2 + H * 0.17) : 0), n.w / 2 + 18, W - n.w / 2 - 18);
    let y = clamp((next ? beside : at.y) * H, top + n.h / 2, H - n.h / 2 - 24);
    // Whatever she is saying, what your hands need to know comes first.
    const room = n.h / 2 + 26;
    if (word !== null && Math.abs(y - word) < room) y = word - room < top + n.h / 2 ? word + room : word - room;
    if (!this.seen) this.seen = { x, y };
    const k = 1 - Math.exp(-3.2 * dt);
    this.seen.x += (x - this.seen.x) * k;
    this.seen.y += (y - this.seen.y) * k;
    n.el.style.transform = `translate(${clamp(this.seen.x, n.w / 2 + 14, W - n.w / 2 - 14).toFixed(1)}px, ${this.seen.y.toFixed(1)}px) translate(-50%, -50%)`;
  }

  private start(text: string): void {
    const el = make(this.box, "hers");
    // Narrow enough to stand between her and the edge of the window.
    if (innerWidth > innerHeight * 1.3) el.style.maxWidth = `${Math.round(innerWidth / 2 - innerHeight * 0.24)}px`;
    // The whole line is there for a screen reader; only its look arrives by the word.
    const u = utter(text);
    const spans = u.words.map((w, i) => {
      const s = document.createElement("span");
      s.textContent = w.text;
      if (i) el.append(" ");
      el.append(s);
      return s;
    });
    this.now = { el, spans, u, t: 0, stay: 0.9 + text.length * 0.022, w: el.offsetWidth, h: el.offsetHeight, side: 0 };
    this.seen = null;
    this.onSpeak(u);
  }
}
