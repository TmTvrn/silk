/**
 * The others: what each of them looks like through the little window, and
 * what she forgot to take off them before she put them to bed. What they say
 * when you let them out is in story/story.ts, in the same order.
 */
export type Keepsake =
  | "none" | "key" | "tassel" | "napkin" | "peg" | "bubble" | "scarf" | "smoke" | "ticket" | "frill" | "bow" | "beat" | "feet"
  | "leaf" | "rain" | "hum" | "twin" | "loose" | "stitches" | "needle" | "feather" | "split";
export type Mouth = "line" | "smile" | "open" | "small" | "frown" | "wobble";

export interface Guest {
  /** Stout, and long; 1 is usual. */
  fat: number;
  long: number;
  /** Asleep, and once it has seen you. */
  asleep: Mouth;
  awake: Mouth;
  /** -1 worried, 1 cross. */
  brow: number;
  /** How hard it is trying to get out, 0 to 1. */
  fight: number;
  /** Has not slept at all. */
  wakeful?: boolean;
  keep: Keepsake;
}

const guest = (fat: number, long: number, asleep: Mouth, awake: Mouth, brow: number, fight: number, keep: Keepsake, wakeful = false): Guest => ({
  fat, long, asleep, awake, brow, fight, keep, wakeful
});

const GUESTS: readonly Guest[] = [
  // Lobby. They had only just arrived.
  guest(1, 1, "open", "small", -0.2, 0.3, "key"),
  guest(0.92, 1.12, "smile", "line", 0, 0.15, "tassel"),
  guest(1.14, 0.94, "small", "open", -0.6, 0.7, "napkin"),
  // Linen.
  guest(0.96, 1, "line", "smile", 0, 0.1, "peg"),
  guest(1.12, 0.96, "open", "line", -0.3, 0.25, "bubble"),
  guest(1.06, 0.92, "line", "wobble", -0.7, 0.3, "scarf"),
  // Kitchens.
  guest(0.98, 0.98, "line", "small", -0.8, 0.6, "smoke"),
  guest(1.04, 1, "frown", "frown", 1, 1, "ticket"),
  guest(1.18, 1, "small", "wobble", -0.7, 0.8, "frill"),
  // Ballroom.
  guest(0.94, 1.06, "smile", "smile", 0, 0.35, "bow"),
  guest(1, 1, "smile", "small", 0, 0.2, "beat"),
  guest(1.02, 1.14, "line", "wobble", -0.4, 0.5, "feet"),
  // Winter Garden.
  guest(0.98, 1.04, "smile", "smile", -0.1, 0.25, "leaf"),
  guest(1.08, 0.96, "open", "open", 0.5, 1, "none"),
  guest(0.96, 1.04, "line", "smile", -0.2, 0.2, "rain"),
  // Nursery.
  guest(0.94, 1, "small", "line", -0.2, 0.15, "hum"),
  guest(1, 1, "line", "small", -0.4, 0.2, "twin"),
  guest(1, 0.98, "small", "small", -0.5, 0.45, "none", true),
  // Loom. Getting thinner.
  guest(0.78, 1.2, "line", "line", -0.3, 0.2, "loose"),
  guest(0.9, 1.1, "line", "smile", 0, 0.15, "stitches"),
  guest(0.9, 1.06, "frown", "frown", 0.9, 0.7, "needle"),
  // Roof.
  guest(0.96, 1, "small", "wobble", -1, 0.4, "feather", true),
  guest(1, 1.02, "smile", "smile", 0, 0.1, "none", true),
  guest(0.94, 1.04, "smile", "smile", 0, 0, "split"),
  // Found later: Linen, Kitchens, Ballroom.
  guest(0.9, 0.9, "small", "open", -0.4, 0.3, "tassel"),
  guest(1.1, 0.98, "frown", "line", 0.4, 0.5, "key"),
  guest(0.96, 1.1, "smile", "small", -0.1, 0.2, "bow"),
  // On their way down past you. The first has it the wrong way up.
  guest(0.92, 1.08, "open", "smile", -0.3, 0.9, "feather"),
  guest(1.16, 0.92, "open", "small", 0, 0.05, "bubble"),
  guest(1, 1.02, "small", "open", -0.1, 0.4, "scarf", true),
  // Off the loom, and still coming undone.
  guest(0.76, 1.24, "line", "small", -0.2, 0.3, "loose"),
  guest(0.86, 1.1, "small", "wobble", -1, 0.6, "stitches"),
  guest(1.06, 0.94, "smile", "smile", 0.3, 0.8, "needle")
];

export const guestOf = (id: number): Guest => GUESTS[id % GUESTS.length] as Guest;
