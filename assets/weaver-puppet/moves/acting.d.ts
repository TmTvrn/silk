type Both = [number, number];
type Place = [number, number, number];
/** One of MOODS by name, or a color. */
type Mood = string | Place;
interface Carriage {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
}

/** What is wanted of her in one picture. What each means is beside it in acting.js. */
export interface Want {
  look: Both;
  lookSmall: Both | null;
  pupil: number;
  lid: Both;
  low: Both;
  lidTilt: Both;
  small: number;
  mood: Mood | [Mood, Mood, number] | null;
  glow: number;
  blink: boolean;
  browY: Both;
  browTilt: Both;
  browIn: number;
  jaw: Both;
  palp: [Place | null, Place | null];
  whisk: number;
  head: Carriage;
  body: Carriage;
  squash: number;
  brisk: number;
}

/** Faces to start from, each as strong as `k`. */
export const FACE: Readonly<Record<"cross" | "sorry" | "startled" | "pleased" | "doubt" | "weary", (want: Want, k?: number) => void>>;
