/**
 * Her lines, set in the world. They arrive a word at a time beside her, one
 * after another, and give way the moment you have something better to do.
 */
import { confine, damp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Utterance, Word } from "../../story/speech.ts";
import { utter } from "../../story/speech.ts";
import { node, standAt } from "../dom.ts";

interface Waiting {
  text: string;
  /** Seconds after the one before has gone. */
  wait: number;
}
interface Spoken {
  el: HTMLElement;
  words: HTMLElement[];
  u: Utterance;
  t: number;
  /** Seconds it is left up after its last word. */
  stay: number;
  /** Its size, in pixels, and which side of her it stands. */
  w: number;
  h: number;
  side: number;
}

/** Where she and everything else is this frame. */
export interface Staging {
  /** Where the line goes in a narrow window: over her, or under her. In fractions of the window. */
  at: Point;
  /** Her own height in the window, for when a line may stand next to her. */
  beside: number | null;
  /** How much of the window's top is taken, and where the gold word is, in pixels. */
  top: number;
  word: number | null;
}

/** Wide enough for a line to stand beside her. */
const roomy = (): boolean => innerWidth > innerHeight * 1.3;

export class Subtitles {
  /** Sounds a line as it starts, and stops it if it is cut off. */
  onSpeak: (u: Utterance) => void = () => undefined;
  onHush: () => void = () => undefined;
  private readonly box: HTMLElement;
  private queue: Waiting[] = [];
  private now: Spoken | null = null;
  private gap = 0;
  /** Where the line is drawn, in pixels: she moves faster than anyone can read, so it follows at its own pace. */
  private place: Point | null = null;

  constructor(box: HTMLElement) {
    this.box = box;
  }

  get speaking(): boolean {
    return this.now !== null || this.queue.length > 0;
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
    this.place = null;
    this.box.classList.remove("end");
  }
  /** Set for the last conversation. */
  setForEnding(): void {
    this.box.classList.add("end");
  }

  update(dt: number, staging: Staging): void {
    if (!this.now) {
      const next = this.queue[0];
      if (!next || (this.gap -= dt) > 0) return;
      this.queue.shift();
      this.start(next.text);
    }
    const n = this.now;
    if (!n) return;
    n.t += dt;
    n.words.forEach((s, i) => {
      if (n.t >= (n.u.words[i] as Word).at) s.classList.add("on");
    });
    if (n.t > n.u.dur + n.stay) this.drop();
    this.follow(n, dt, staging);
  }

  /** Clear of her legs, on the side that had the room when she began; over her in a narrow window. */
  private follow(n: Spoken, dt: number, { at, beside, top, word }: Staging): void {
    const W = innerWidth;
    const H = innerHeight;
    const next = beside !== null && roomy();
    if (!n.side) n.side = at.x < 0.5 ? 1 : -1;
    const x = confine(at.x * W + (next ? n.side * (n.w / 2 + H * 0.17) : 0), n.w / 2 + 18, W - n.w / 2 - 18);
    let y = confine((next ? beside : at.y) * H, top + n.h / 2, H - n.h / 2 - 24);
    // Whatever she is saying, what your hands need to know comes first.
    const room = n.h / 2 + 26;
    if (word !== null && Math.abs(y - word) < room) y = word - room < top + n.h / 2 ? word + room : word - room;
    this.place ??= { x, y };
    const k = damp(3.2, dt);
    this.place.x += (x - this.place.x) * k;
    this.place.y += (y - this.place.y) * k;
    standAt(n.el, confine(this.place.x, n.w / 2 + 14, W - n.w / 2 - 14), this.place.y);
  }

  private start(text: string): void {
    const el = node("p", "hers");
    this.box.append(el);
    // Narrow enough to stand between her and the edge of the window.
    if (roomy()) el.style.maxWidth = `${Math.round(innerWidth / 2 - innerHeight * 0.24)}px`;
    // The whole line is there for a screen reader; only its look arrives by the word.
    const u = utter(text);
    const words = u.words.map((w, i) => {
      const s = node("span", "", w.text);
      if (i) el.append(" ");
      el.append(s);
      return s;
    });
    this.now = { el, words, u, t: 0, stay: 0.9 + text.length * 0.022, w: el.offsetWidth, h: el.offsetHeight, side: 0 };
    this.place = null;
    this.onSpeak(u);
  }

  private drop(): void {
    const n = this.now;
    if (!n) return;
    this.now = null;
    n.el.classList.add("gone");
    setTimeout(() => n.el.remove(), 600);
    this.gap = this.queue[0]?.wait ?? 0;
  }
}
